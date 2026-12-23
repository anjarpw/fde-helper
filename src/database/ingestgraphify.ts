/**
 * Reads the graphify knowledge graph of the cases (src/database/graphify-out/graph.json) into the case
 * database: each case's concepts and community become metadata, and cases that share concepts are
 * connected in the graph, next to the similar-* connections that db:seed makes. See src/database/README.md.
 */
import { readFileSync, existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import type { GraphVertex } from "ragall/models";
import { openSqlite, SqliteGraphAnchorRepo } from "ragall/repo/sqlite";
import { CASE_SOURCE_TYPE } from "./ingestion/cases";
import { vertexIdOf } from "./ingestion/graph";
import { Ollama, OllamaEmbedder } from "./ingestion/ollama";

const HELP = `Reads the graphify graph of the cases into the case database.

  npm run db:graphify -- [options]

  --graph <path>        graphify's graph (default src/database/graphify-out/graph.json)
  --db <path>           (default src/database/cases.sqlite)
  --neighbors <n>       connections to keep for each case, strongest first (default 5)
  --min-weight <w>      keep connections of at least this weight, 0 to 1 (default 0.25)
  --embed-model <name>  embedding model for the connections' descriptions
                        (default nomic-embed-text, or OLLAMA_EMBED_MODEL: the one db:seed used)
  --ollama-url <url>    (default http://localhost:11434, or OLLAMA_URL)
  --dry-run             only report what would be stored
  --help`;

const { values: args } = parseArgs({
  options: {
    graph: { type: "string", default: "src/database/graphify-out/graph.json" },
    db: { type: "string", default: "src/database/cases.sqlite" },
    neighbors: { type: "string", default: "5" },
    "min-weight": { type: "string", default: "0.25" },
    "embed-model": {
      type: "string",
      default: process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text",
    },
    "ollama-url": {
      type: "string",
      default: process.env.OLLAMA_URL ?? "http://localhost:11434",
    },
    "dry-run": { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
});

if (args.help) {
  console.log(HELP);
  process.exit(0);
}

const neighbors = Number(args.neighbors);
const minWeight = Number(args["min-weight"]);
if (!Number.isInteger(neighbors) || neighbors < 1)
  throw new Error("--neighbors must be a whole number of at least 1");
if (!(minWeight >= 0 && minWeight <= 1))
  throw new Error("--min-weight must be from 0 to 1");

/** The tags of the connections this script makes; db:seed's are similar-*. */
export const SHARED_CONCEPTS_TAG = "graphify-concepts";
export const SAME_PATTERN_TAG = "graphify-pattern";
/** The metadata keys this script owns. */
export const CONCEPT_KEY = "concepts";
export const COMMUNITY_KEY = "community";

type GraphifyNode = {
  id: string;
  label?: string;
  source_file?: string;
  community?: number;
  community_name?: string;
};
type GraphifyEdge = {
  source: string;
  target: string;
  relation?: string;
  confidence_score?: number;
};
type GraphifyGraph = {
  nodes: GraphifyNode[];
  links?: GraphifyEdge[];
  edges?: GraphifyEdge[];
};

const isCase = (id: string) => id.startsWith("case_");
const isConcept = (id: string) =>
  id.startsWith("concept_") || id.startsWith("org_");

/** The community names: on the nodes, or in the labels graphify keeps beside the graph. */
function communityNames(graph: GraphifyGraph, graphPath: string) {
  const names = new Map<number, string>();
  const labelsFile = join(dirname(graphPath), ".graphify_labels.json");
  if (existsSync(labelsFile))
    for (const [key, name] of Object.entries(
      JSON.parse(readFileSync(labelsFile, "utf8")) as Record<string, string>,
    ))
      names.set(Number(key), name);
  for (const node of graph.nodes)
    if (node.community !== undefined && node.community_name)
      names.set(node.community, node.community_name);
  return names;
}

export type CaseConcepts = {
  file: string;
  community?: string;
  /** concept id -> how sure the extraction is that the case has it, 0 to 1 */
  concepts: Map<string, number>;
};

/** Each case, by its file name, with its concepts and community. */
export function casesOf(graph: GraphifyGraph, names: Map<number, string>) {
  const nodeOf = new Map(graph.nodes.map((node) => [node.id, node]));
  const cases = new Map<string, CaseConcepts>();
  for (const node of graph.nodes) {
    if (!isCase(node.id) || !node.source_file) continue;
    cases.set(node.id, {
      file: basename(node.source_file.replace(/\\/g, "/")),
      community:
        node.community === undefined ? undefined : names.get(node.community),
      concepts: new Map(),
    });
  }
  const patterns: [string, string, number][] = [];
  for (const edge of graph.links ?? graph.edges ?? []) {
    const score = edge.confidence_score ?? 1;
    for (const [from, to] of [
      [edge.source, edge.target],
      [edge.target, edge.source],
    ]) {
      const item = cases.get(from);
      if (item && isConcept(to) && nodeOf.has(to))
        item.concepts.set(to, Math.max(item.concepts.get(to) ?? 0, score));
    }
    if (
      edge.relation === "semantically_similar_to" &&
      cases.has(edge.source) &&
      cases.has(edge.target)
    )
      patterns.push([edge.source, edge.target, score]);
  }
  return { cases, patterns, labelOf: (id: string) => nodeOf.get(id)?.label ?? id };
}

/**
 * How much two cases share, 0 to 1: the concepts they share over all the concepts they have, rare
 * concepts counting more (IDF) and each concept as sure as the less sure of the two cases.
 */
export function sharedWeight(
  a: Map<string, number>,
  b: Map<string, number>,
  idf: Map<string, number>,
): { weight: number; shared: string[] } {
  let shared = 0;
  let union = 0;
  const sharedIds: string[] = [];
  for (const id of new Set([...a.keys(), ...b.keys()])) {
    const rarity = idf.get(id) ?? 0;
    union += rarity * Math.max(a.get(id) ?? 0, b.get(id) ?? 0);
    if (a.has(id) && b.has(id)) {
      shared += rarity * Math.min(a.get(id)!, b.get(id)!);
      sharedIds.push(id);
    }
  }
  sharedIds.sort((x, y) => (idf.get(y) ?? 0) - (idf.get(x) ?? 0));
  return {
    weight: union ? Math.round((shared / union) * 100) / 100 : 0,
    shared: sharedIds,
  };
}

type Connection = {
  from: string;
  to: string;
  weight: number;
  tag: string;
  description: string;
};

const log = (message: string) => console.log(`  ${message}`);

async function main() {
  const graph = JSON.parse(readFileSync(args.graph!, "utf8")) as GraphifyGraph;
  const { cases, patterns, labelOf } = casesOf(
    graph,
    communityNames(graph, args.graph!),
  );
  log(`${args.graph}: ${graph.nodes.length} nodes, ${cases.size} cases`);

  const db = openSqlite(args.db!);
  const anchorOf = new Map(
    (
      db
        .prepare(
          "SELECT id, source_key FROM anchors WHERE source_type_key = ?",
        )
        .all(CASE_SOURCE_TYPE) as { id: string; source_key: string }[]
    ).map((row) => [row.source_key, row.id]),
  );
  const known = [...cases.entries()].filter(([, item]) =>
    anchorOf.has(item.file),
  );
  const missing = cases.size - known.length;
  if (missing)
    log(
      `${missing} cases of the graph are not in ${args.db} (run npm run db:seed first); left out`,
    );

  // rare concepts say more about a pair than common ones
  const idf = new Map<string, number>();
  for (const [, item] of known)
    for (const id of item.concepts.keys())
      idf.set(id, (idf.get(id) ?? 0) + 1);
  for (const [id, count] of idf)
    idf.set(id, Math.log(1 + known.length / count));

  // the strongest connections of each case, kept both ways
  const best = new Map<string, Connection[]>();
  const keep = (connection: Connection) =>
    best.set(connection.from, [...(best.get(connection.from) ?? []), connection]);
  for (let i = 0; i < known.length; i++)
    for (let j = i + 1; j < known.length; j++) {
      const [, a] = known[i];
      const [, b] = known[j];
      const { weight, shared } = sharedWeight(a.concepts, b.concepts, idf);
      if (weight < minWeight || shared.length === 0) continue;
      const description = `Both cases involve ${shared
        .slice(0, 4)
        .map((id) => labelOf(id).toLowerCase())
        .join(", ")}.`;
      for (const [from, to] of [
        [a.file, b.file],
        [b.file, a.file],
      ])
        keep({ from, to, weight, tag: SHARED_CONCEPTS_TAG, description });
    }
  const fileOf = new Map(known.map(([id, item]) => [id, item.file]));
  for (const [a, b, score] of patterns) {
    const [fileA, fileB] = [fileOf.get(a), fileOf.get(b)];
    if (!fileA || !fileB) continue;
    for (const [from, to] of [
      [fileA, fileB],
      [fileB, fileA],
    ])
      keep({
        from,
        to,
        weight: score,
        tag: SAME_PATTERN_TAG,
        description: "Both cases follow the same pattern.",
      });
  }
  const connections = [...best.values()].flatMap((list) =>
    list.sort((x, y) => y.weight - x.weight).slice(0, neighbors),
  );
  const concepts = new Set(known.flatMap(([, item]) => [...item.concepts.keys()]));
  log(
    `${concepts.size} concepts; ${connections.length} connections kept ` +
      `(at most ${neighbors} per case, weight at least ${minWeight})`,
  );
  if (args["dry-run"]) {
    for (const connection of connections.slice(0, 10))
      log(`${connection.from} -> ${connection.to}: ${connection.weight} ${connection.description}`);
    db.close();
    return;
  }

  // the descriptions repeat, so each is embedded once
  const ollama = new Ollama({ url: args["ollama-url"]! });
  const embedder = new OllamaEmbedder(ollama, args["embed-model"]!, "document");
  const vectors = new Map<string, number[]>();
  for (const description of new Set(connections.map((item) => item.description)))
    vectors.set(description, await embedder.embed(description));
  log(`Embedded ${vectors.size} descriptions with ${args["embed-model"]}`);

  const repo = new SqliteGraphAnchorRepo(db, embedder);
  const byAnchor = new Map<string, GraphVertex[]>();
  for (const connection of connections) {
    const from = anchorOf.get(connection.from)!;
    const to = anchorOf.get(connection.to)!;
    byAnchor.set(from, [
      ...(byAnchor.get(from) ?? []),
      {
        vertexId: vertexIdOf(from, to, connection.tag),
        toAnchorId: to,
        weight: connection.weight,
        tag: connection.tag,
        description: connection.description,
        descriptionVector: vectors.get(connection.description)!,
      },
    ]);
  }

  // replace everything this script stored before, at once
  const insertMetadata = db.prepare(
    "INSERT OR IGNORE INTO metadata_anchors (anchor_id, key, value) VALUES (?, ?, ?)",
  );
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM graph_vertex_anchors WHERE tag LIKE 'graphify-%'").run();
    db.prepare("DELETE FROM metadata_anchors WHERE key IN (?, ?)").run(
      CONCEPT_KEY,
      COMMUNITY_KEY,
    );
    for (const [, item] of known) {
      const anchorId = anchorOf.get(item.file)!;
      for (const id of item.concepts.keys())
        insertMetadata.run(anchorId, CONCEPT_KEY, labelOf(id).toLowerCase());
      if (item.community)
        insertMetadata.run(anchorId, COMMUNITY_KEY, item.community);
    }
    for (const [anchorId, vertices] of byAnchor)
      await repo.appendNewConnections(anchorId, vertices);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  log(
    `Stored concepts and communities of ${known.length} cases, and ${count(
      "SELECT count(*) AS n FROM graph_vertex_anchors WHERE tag LIKE 'graphify-%'",
    )} graphify connections (${count(
      "SELECT count(*) AS n FROM graph_vertex_anchors WHERE tag LIKE 'similar-%'",
    )} similar-* connections from db:seed kept)`,
  );
  // one self-contained file, ready to commit, as db:seed leaves it
  db.exec("PRAGMA journal_mode = DELETE; VACUUM");
  db.close();
  log(`${args.db} is ready to commit`);
}

main().catch((error) => {
  console.error(`\nImport failed: ${(error as Error).message}`);
  process.exit(1);
});
