/**
 * Seeds the case database (src/database/cases/*.md) into SQLite with ragall: one anchor per case, pointing
 * at its file, with an enriched context, metadata, BM25 keywords, a vector, and a graph of similar cases.
 * Every model runs on the local Ollama. See src/database/README.md.
 */
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  AnchorStoreManager,
  BM25StoreManager,
  ContentEnricher,
  MetadataStoreManager,
  RagInitialStoreManager,
  VectorStoreManager,
  type SourceOf,
} from "ragall/ingestion";
import type { GraphVertex } from "ragall/models";
import {
  createSchema,
  openSqlite,
  SqliteBM25AnchorRepo,
  SqliteGraphAnchorRepo,
  SqliteMetadataAnchorRepo,
  SqliteSourceAnchorRepo,
  SqliteVectorAnchorRepo,
} from "ragall/repo/sqlite";
import type { DatabaseSync } from "node:sqlite";
import {
  CASE_SOURCE_TYPE,
  CaseFileSourceRepo,
  listCaseFiles,
  loadCases,
  type Case,
} from "./ingestion/cases";
import {
  enrichmentLlm,
  KeywordExtractor,
  STOP_WORDS,
  surroundingContext,
} from "./ingestion/enrich";
import {
  compare,
  selectCandidates,
  similarityOf,
  verticesOf,
  type GraphNode,
} from "./ingestion/graph";
import {
  bm25Text,
  caseMetadata,
  ReshapedIndexer,
  vectorText,
} from "./ingestion/indexers";
import { AnswerCache, Ollama, OllamaEmbedder } from "./ingestion/ollama";

const HELP = `Seeds the case database into SQLite, using the local Ollama.

  npm run db:seed -- [options]

  --only <step>         seed (anchors and indexes) or graph; both when left out
  --match <text>        only the case files whose name contains text, e.g. telco-05
  --limit <n>           only the first n case files (after --match)
  --model <name>        model for context and keywords        (default granite4.1:3b, or OLLAMA_MODEL)
  --compare-model <n>   model that compares cases for the graph (default the same as --model)
  --embed-model <name>  embedding model                        (default nomic-embed-text, or OLLAMA_EMBED_MODEL)
  --ollama-url <url>    (default http://localhost:11434, or OLLAMA_URL)
  --neighbors <n>       cases to compare each case with        (default 4)
  --same-industry <n>   of which at most n from its own industry (default 2)
  --min-weight <w>      keep connections of at least this similarity, 0 to 1 (default 0.4)
  --parallel <n>        model calls at once                    (default 1)
  --db <path>           (default src/database/cases.sqlite)
  --cache <path>        the model's answers, kept between runs (default src/database/ingest-cache.sqlite)
  --cases <dir>         (default src/database/cases)
  --refresh             ask the model again instead of using its kept answers
  --help`;

const { values: args, positionals } = parseArgs({
  options: {
    only: { type: "string" },
    match: { type: "string" },
    limit: { type: "string" },
    model: {
      type: "string",
      default: process.env.OLLAMA_MODEL ?? "granite4.1:3b",
    },
    "compare-model": { type: "string" },
    "embed-model": {
      type: "string",
      default: process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text",
    },
    "ollama-url": {
      type: "string",
      default: process.env.OLLAMA_URL ?? "http://localhost:11434",
    },
    neighbors: { type: "string", default: "4" },
    "same-industry": { type: "string", default: "2" },
    "min-weight": { type: "string", default: "0.4" },
    parallel: { type: "string", default: "1" },
    db: { type: "string", default: "src/database/cases.sqlite" },
    cache: { type: "string", default: "src/database/ingest-cache.sqlite" },
    cases: { type: "string", default: "src/database/cases" },
    refresh: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
  allowPositionals: true,
});

// Windows PowerShell drops the "--" in "npm run db:seed -- --match x": npm then takes --match as its
// own option, and only its value reaches the script
if (positionals.length > 0) {
  console.error(
    `Unexpected argument "${positionals[0]}": the options before it did not reach the script.\n` +
      "In Windows PowerShell, call npm.cmd instead of npm, which keeps the --:\n\n" +
      "  npm.cmd run db:seed -- --match telco-00 --limit 6\n",
  );
  process.exit(1);
}

if (args.help) {
  console.log(HELP);
  process.exit(0);
}

function whole(name: string, value: string | undefined, min: number): number {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min)
    throw new Error(`--${name} must be a whole number of at least ${min}`);
  return number;
}

if (args.only !== undefined && !["seed", "graph"].includes(args.only))
  throw new Error("--only must be seed or graph");
const options = {
  steps: args.only ? [args.only] : ["seed", "graph"],
  model: args.model!,
  compareModel: args["compare-model"] ?? args.model!,
  embedModel: args["embed-model"]!,
  neighbors: whole("neighbors", args.neighbors, 1),
  sameIndustry: whole("same-industry", args["same-industry"], 0),
  minWeight: Number(args["min-weight"]),
  parallel: whole("parallel", args.parallel, 1),
  limit: args.limit === undefined ? undefined : whole("limit", args.limit, 1),
  db: resolve(args.db!),
  cache: resolve(args.cache!),
  cases: resolve(args.cases!),
};
if (!(options.minWeight >= 0 && options.minWeight <= 1))
  throw new Error("--min-weight must be from 0 to 1");

const started = Date.now();
const log = (message: string) =>
  console.log(
    `${((Date.now() - started) / 1000).toFixed(0).padStart(5)}s  ${message}`,
  );

/** Runs work on every item, at most parallel at a time, in order of starting. */
async function forEachLimited<T>(
  items: T[],
  parallel: number,
  work: (item: T, index: number) => Promise<void>,
) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(parallel, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        await work(items[index], index);
      }
    }),
  );
}

const ollama = new Ollama({
  url: args["ollama-url"]!,
  cache: new AnswerCache(options.cache),
  refresh: args.refresh,
});

async function checkModels() {
  const installed = await ollama.models();
  const has = (model: string) =>
    installed.some((name) => name === model || name === `${model}:latest`);
  const missing = [
    ...new Set([options.model, options.compareModel, options.embedModel]),
  ].filter((model) => !has(model));
  if (missing.length) {
    throw new Error(
      `Not installed in Ollama: ${missing.join(", ")}. Install with: ollama pull ${missing[0]}`,
    );
  }
}

/** The size of the vectors that the tables already have, or undefined for a new database. */
function storedDimensions(db: DatabaseSync): number | undefined {
  const table = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'vector_anchors'",
    )
    .get();
  if (!table) return undefined;
  const row = db
    .prepare(
      "SELECT length(vector) / 4 AS dimensions FROM vector_anchors LIMIT 1",
    )
    .get() as { dimensions: number } | undefined;
  return row?.dimensions;
}

/** Anchors of case files that no longer exist, with everything that refers to them. */
function removeDeletedCases(db: DatabaseSync, files: string[]): number {
  const result = db
    .prepare(
      "DELETE FROM anchors WHERE source_type_key = ? AND source_key NOT IN (SELECT value FROM json_each(?))",
    )
    .run(CASE_SOURCE_TYPE, JSON.stringify(files));
  return Number(result.changes);
}

async function seed(db: DatabaseSync, cases: Case[]) {
  const documents = new OllamaEmbedder(ollama, options.embedModel, "document");
  const queries = new OllamaEmbedder(ollama, options.embedModel, "query");
  const enricher = new ContentEnricher(enrichmentLlm(ollama, options.model));
  const keywords = new KeywordExtractor(ollama, options.model);

  // 1. ask the model first, several at a time if asked to: storing below then finds the answers kept
  log(
    `Asking ${options.model} for the context and keywords of ${cases.length} cases`,
  );
  let failed = 0;
  await forEachLimited(cases, options.parallel, async (item, index) => {
    const before = Date.now();
    try {
      const [context, words] = await Promise.all([
        enricher.enhance(item.text, surroundingContext(item)),
        keywords.keywordsOf(item),
      ]);
      log(
        `[${index + 1}/${cases.length}] ${item.file}: ${words.length} keywords, ${context.length} characters of context (${Date.now() - before} ms)`,
      );
    } catch (error) {
      failed++;
      log(
        `[${index + 1}/${cases.length}] ${item.file}: FAILED ${(error as Error).message}`,
      );
    }
  });
  if (failed)
    log(`${failed} cases failed: storing asks the model once more for them`);

  // 2. store the anchors and their indexes
  const byFile = new Map(cases.map((item) => [item.file, item]));
  const caseOf = (sourceKey: string) => {
    const item = byFile.get(sourceKey);
    if (!item) throw new Error(`no case file ${sourceKey}`);
    return item;
  };
  const sources = new SqliteSourceAnchorRepo(
    db,
    new CaseFileSourceRepo(options.cases),
  );
  const manager = new RagInitialStoreManager<Case>(
    new AnchorStoreManager<Case>(sources, enricher, async (source) =>
      surroundingContext(source.getRef()),
    ),
    [
      new ReshapedIndexer(
        new BM25StoreManager(new SqliteBM25AnchorRepo(db), {
          stopWords: STOP_WORDS,
        }),
        async (anchor) => {
          const item = caseOf(anchor.sourceKey);
          return bm25Text(
            item,
            anchor.enrichedSource,
            await keywords.keywordsOf(item),
          );
        },
      ),
      new ReshapedIndexer(
        new VectorStoreManager(
          new SqliteVectorAnchorRepo(db, queries),
          documents,
        ),
        async (anchor) => {
          const item = caseOf(anchor.sourceKey);
          return vectorText(
            item,
            anchor.enrichedSource,
            await keywords.keywordsOf(item),
          );
        },
      ),
      new MetadataStoreManager(
        new SqliteMetadataAnchorRepo(db),
        async (_source, anchor) => {
          const item = caseOf(anchor.sourceKey);
          return caseMetadata(item, await keywords.keywordsOf(item));
        },
      ),
    ],
  );
  const items: SourceOf<Case>[] = cases.map((item) => ({
    getKey: () => ({ sourceTypeKey: CASE_SOURCE_TYPE, sourceKey: item.file }),
    getSource: () => item.text,
    getRef: () => item,
  }));
  log(
    `Storing ${items.length} anchors with their BM25 keywords, metadata and vectors`,
  );
  const report = await manager.storeAll(items);
  log(
    `Stored ${report.stored.length} anchors, ${report.failed.length} failures`,
  );
  for (const failure of report.failed) {
    log(
      `  ${failure.key.sourceKey} (${failure.stage}): ${(failure.error as Error)?.message ?? failure.error}`,
    );
  }
}

/** Every case anchor in the database whose file is in cases, with its vector and keywords. */
function graphNodes(db: DatabaseSync, cases: Case[]): GraphNode[] {
  const byFile = new Map(cases.map((item) => [item.file, item]));
  const rows = db
    .prepare(
      `SELECT a.id, a.source_key, v.vector FROM anchors a JOIN vector_anchors v ON v.anchor_id = a.id
       WHERE a.source_type_key = ? ORDER BY a.source_key`,
    )
    .all(CASE_SOURCE_TYPE) as {
    id: string;
    source_key: string;
    vector: Uint8Array;
  }[];
  const keywordRows = db
    .prepare(
      "SELECT anchor_id, value FROM metadata_anchors WHERE key IN ('keywords', 'ai_keywords')",
    )
    .all() as { anchor_id: string; value: string }[];
  const keywordsOf = new Map<string, string[]>();
  for (const row of keywordRows)
    keywordsOf.set(row.anchor_id, [
      ...(keywordsOf.get(row.anchor_id) ?? []),
      row.value,
    ]);
  return rows.flatMap((row) => {
    const item = byFile.get(row.source_key);
    if (!item) return [];
    const floats = new Float32Array(
      row.vector.buffer,
      row.vector.byteOffset,
      row.vector.byteLength / 4,
    );
    return [
      {
        anchorId: row.id,
        item,
        industry: String(item.frontmatter.industry ?? ""),
        keywords: keywordsOf.get(row.id) ?? [],
        vector: Array.from(floats),
      },
    ];
  });
}

async function buildGraph(db: DatabaseSync, cases: Case[]) {
  const documents = new OllamaEmbedder(ollama, options.embedModel, "document");
  const graph = new SqliteGraphAnchorRepo(
    db,
    new OllamaEmbedder(ollama, options.embedModel, "query"),
  );
  const nodes = graphNodes(db, cases);
  if (nodes.length < 2) {
    log(
      `The graph needs at least 2 seeded cases, and the database has ${nodes.length}: run the seed step first`,
    );
    return;
  }
  const candidates = selectCandidates(nodes, {
    neighbors: options.neighbors,
    sameIndustry: options.sameIndustry,
  });
  log(
    `Asking ${options.compareModel} to compare ${candidates.length} pairs of the ${nodes.length} seeded cases`,
  );

  const connections: { from: string; vertex: GraphVertex }[] = [];
  let failed = 0;
  let weak = 0;
  await forEachLimited(
    candidates,
    options.parallel,
    async (candidate, index) => {
      const pair = `${candidate.a.item.file} ~ ${candidate.b.item.file}`;
      try {
        const comparison = await compare(
          ollama,
          options.compareModel,
          candidate,
        );
        const { similarity, strongest } = similarityOf(comparison);
        if (similarity < options.minWeight) {
          weak++;
          log(
            `[${index + 1}/${candidates.length}] ${pair}: ${similarity} (below --min-weight, left out)`,
          );
          return;
        }
        const descriptionVector = await documents.embed(
          comparison.description || candidate.shared.join(", "),
        );
        connections.push(
          ...verticesOf(candidate, comparison, descriptionVector),
        );
        log(
          `[${index + 1}/${candidates.length}] ${pair}: ${similarity}, ${strongest}`,
        );
      } catch (error) {
        failed++;
        log(
          `[${index + 1}/${candidates.length}] ${pair}: FAILED ${(error as Error).message}`,
        );
      }
    },
  );

  // replace the graph's connections all at once, so that a run that stops halfway leaves the old graph
  const byAnchor = new Map<string, GraphVertex[]>();
  for (const { from, vertex } of connections)
    byAnchor.set(from, [...(byAnchor.get(from) ?? []), vertex]);
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      "DELETE FROM graph_vertex_anchors WHERE tag LIKE 'similar-%'",
    ).run();
    for (const [anchorId, vertices] of byAnchor)
      await graph.appendNewConnections(anchorId, vertices);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  log(
    `Stored ${connections.length} connections (${connections.length / 2} pairs, both ways); ${weak} pairs below --min-weight, ${failed} failed`,
  );
}

async function main() {
  log(
    `Ollama ${args["ollama-url"]}: ${options.model} (context, keywords), ${options.compareModel} (graph), ${options.embedModel} (vectors)`,
  );
  await checkModels();
  const dimensions = (await ollama.embed(options.embedModel, "dimensions"))
    .length;

  const db = openSqlite(options.db);
  const stored = storedDimensions(db);
  if (stored !== undefined && stored !== dimensions) {
    throw new Error(
      `${options.db} has vectors of ${stored} dimensions, and ${options.embedModel} makes ${dimensions}. ` +
        "Use the embedding model it was seeded with, or delete the database to seed it again.",
    );
  }
  createSchema(db, { dimensions });

  const files = listCaseFiles(options.cases);
  const removed = removeDeletedCases(db, files);
  if (removed)
    log(`Removed ${removed} anchors whose case file no longer exists`);

  let cases = loadCases(options.cases);
  if (args.match)
    cases = cases.filter((item) => item.file.includes(args.match!));
  if (options.limit) cases = cases.slice(0, options.limit);
  log(`${cases.length} of ${files.length} case files, into ${options.db}`);

  if (options.steps.includes("seed")) await seed(db, cases);
  // the graph links every seeded case, also those seeded by an earlier run
  if (options.steps.includes("graph"))
    await buildGraph(db, loadCases(options.cases));

  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  log(
    `Database: ${count("SELECT count(*) AS n FROM anchors")} anchors, ` +
      `${count("SELECT count(DISTINCT anchor_id) AS n FROM bm25_anchors")} with BM25 keywords, ` +
      `${count("SELECT count(*) AS n FROM vector_anchors")} vectors, ` +
      `${count("SELECT count(DISTINCT anchor_id) AS n FROM metadata_anchors")} with metadata, ` +
      `${count("SELECT count(*) AS n FROM graph_vertex_anchors")} graph connections`,
  );
  log(
    `Model calls: ${ollama.counts.asked} asked, ${ollama.counts.cached} answered from ${options.cache}`,
  );
  // one self-contained file, ready to commit: the WAL folded in, and the space of removed rows given back
  db.exec("PRAGMA journal_mode = DELETE; VACUUM");
  db.close();
  log(`${options.db} is ready to commit`);
}

main().catch((error) => {
  console.error(`\nIngestion failed: ${(error as Error).message}`);
  process.exit(1);
});
