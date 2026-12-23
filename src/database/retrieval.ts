/**
 * Searches the seeded case database (cases.sqlite) with ragall: by meaning, by keywords and by
 * metadata, with the similar cases of the graph. Used by the MCP server (mcp.ts) and the app's
 * /cases page. Server only.
 */
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { tokenize } from "ragall/ingestion";
import { Pipe, StepCatalog, type SerializedStep } from "ragall/libraries/pipe";
import type { Reranker } from "ragall/contracts";
import { ExcludeMerger, RRFMerger } from "ragall/merger";
import type { AnyRetrievedAnchor, Metadata } from "ragall/models";
import {
  SqliteBM25AnchorRepo,
  SqliteGraphAnchorRepo,
  SqliteMetadataAnchorRepo,
  SqliteSourceAnchorRepo,
  SqliteVectorAnchorRepo,
} from "ragall/repo/sqlite";
import {
  BM25Retrieval,
  DeterminedRetrieval,
  Exclude,
  GraphRetrieval,
  Merge,
  MetadataRetrieval,
  RerankRetrieval,
  SourceRetrieval,
  VectorRetrieval,
} from "ragall/retrieval";
import { CaseFileSourceRepo, parseCase } from "./ingestion/cases";
import { STOP_WORDS } from "./ingestion/enrich";
import { Ollama, OllamaEmbedder } from "./ingestion/ollama";

/** The metadata a search can be narrowed by. Each has few values, unlike sub_industry. */
export const FILTER_KEYS = [
  "industry",
  "region",
  "country",
  "outcome",
  "case_type",
  "initiative_type",
  // from graphify (npm run db:graphify): many values, so for the MCP server and the API, not the search plan
  "community",
  "concepts",
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];

export type CaseFilters = Partial<Record<FilterKey, string[]>> & {
  yearFrom?: number;
  yearTo?: number;
};

export type CaseQuery = {
  /** What to find, in words: searched by meaning. */
  text: string;
  /** Searched as they are written, after the words of text. */
  keywords?: string[];
  filters?: CaseFilters;
  /** How many cases to return, 1 to 50 (10). */
  limit?: number;
  /**
   * For each case found, also take up to this many cases (0 to 5) that the graph connects to it most
   * strongly, over its similar-* and graphify-* connections of 0.4 and up. They join the candidates
   * before reranking and the priorities.
   */
  similar?: number;
  /**
   * Reorder the candidates by how well each case's text answers the text, with a local cross-encoder
   * (ms-marco-MiniLM, downloaded once from Hugging Face). Slower, and more precise than the fused ranks.
   */
  rerank?: boolean;
  /**
   * Priorities: values to put first without leaving the other cases out, unlike filters. A case moves up
   * by how many of these keys it matches; otherwise the order stays.
   */
  prefer?: CaseFilters;
};

export type RelatedCase = {
  id: string;
  title: string;
  company: string;
  industry: string;
  /** Similarity from 0 to 1. */
  weight: number;
  /**
   * similar-problem, similar-solution, similar-technology or similar-context, as the model judged them
   * (db:seed); or graphify-concepts (they share concepts) or graphify-pattern (the same pattern), from graphify.
   */
  tag: string;
  description: string;
};

export type CaseHit = {
  id: string;
  file: string;
  title: string;
  company: string;
  industry: string;
  subIndustry: string;
  region: string;
  country: string;
  year: string | null;
  outcome: string;
  caseType: string;
  initiativeType: string;
  sourceType: string[];
  evidence: string | null;
  keywords: string[];
  /** Technologies, approaches, benefits and failure modes it shares with other cases, from graphify. */
  concepts: string[];
  /** The group of cases graphify put it in, such as "Cyber attacks and manual fallback"; "" without one. */
  community: string;
  /** 2 to 3 sentences on what the case is about, written at seeding. */
  context: string;
  /** Markdown, as in the case file. */
  sections: {
    problem: string;
    initiative: string;
    impact: string;
    sources: string;
  };
  /** Why it was found: the meaning's similarity (-1 to 1) and the keywords it has. */
  match: { similarity?: number; keywords: string[] };
  /**
   * How the pipeline's steps found it, in their order, as ragall reports them: each step's method and
   * scores, and inside a merge, the retrieval of each of its pipes. Empty for a case opened by its id.
   */
  retrieval: unknown[];
  /** The most similar cases, from the graph, most similar first. */
  related: RelatedCase[];
};

export type CaseSearchResult = {
  /** The query as searched: unknown keywords and filter values are left out. */
  query: CaseQuery & { keywords: string[]; filters: CaseFilters };
  hits: CaseHit[];
  /** The ragall steps that were run, as JSON: the filters, then the search by meaning and by keywords. */
  pipeline: SerializedStep[];
  /** What the reader should know about this search, such as a part that could not run. */
  notices: string[];
};

export type FilterOptions = Record<FilterKey | "year", string[]>;

export type CaseLibraryOptions = {
  /** The database seeded by ingestseed.ts. */
  database: string;
  /** The case files that it was seeded from. */
  cases: string;
  ollamaUrl: string;
  /** The model the database was seeded with. */
  embedModel: string;
};

/** The database and case files of this repository, below root. */
export function caseLibraryOptions(
  root: string = process.cwd(),
): CaseLibraryOptions {
  return {
    database: join(root, "src", "database", "cases.sqlite"),
    cases: join(root, "src", "database", "cases"),
    ollamaUrl: process.env.OLLAMA_URL ?? "http://localhost:11434",
    embedModel: process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text",
  };
}

/** Words of a question that say how to search, not what to find. */
const QUESTION_WORDS = new Set(
  `want wants know show find finding look looking give tell need example examples case cases study studies
   working work works worked real please me like any kind kinds way ways good best`.split(
    /\s+/,
  ),
);
/** Keywords found in more than this share of the cases are not searched. */
const MAX_KEYWORD_SHARE = 0.4;
/**
 * ragall's cross-encoder, imported on the first rerank. Importing it with this file would make every
 * route that uses the case library wait for @huggingface/transformers, which Next.js loads as an
 * external ES module: there, the library's exports were undefined.
 */
class LazyReranker implements Reranker {
  private reranker?: Promise<Reranker>;

  async rerank(...args: Parameters<Reranker["rerank"]>) {
    this.reranker ??= import("ragall/libraries/crossEncoder").then(
      ({ CrossEncoderReranker }) => new CrossEncoderReranker(),
    );
    // a failed import is not kept, so the next rerank tries again
    this.reranker.catch(() => (this.reranker = undefined));
    return (await this.reranker).rerank(...args);
  }
}

/** Similar cases shown per case: the model's similar-* first, then those sharing graphify's concepts. */
const RELATED_PER_CASE = 3;
const RELATED_BY_CONCEPTS = 2;
/** How many each search returns before the results are cut to the limit. */
const CANDIDATES = 50;
/** The weakest graph connection that brings in a similar case. */
const SIMILAR_THRESHOLD = 0.4;
/** How many candidates the cross-encoder keeps, at least: the priorities then reorder them. */
const RERANK_CANDIDATES = 20;
const GLOBAL_KEY = Symbol.for("fde-helper.case-library");

export class CaseLibrary {
  private readonly sources: SqliteSourceAnchorRepo;
  private readonly graph: SqliteGraphAnchorRepo;
  readonly bm25: SqliteBM25AnchorRepo;
  readonly metadata: SqliteMetadataAnchorRepo;
  readonly catalog = StepCatalog.instance();
  private filterOptionsCache?: Promise<FilterOptions>;

  private constructor(
    readonly db: DatabaseSync,
    readonly options: CaseLibraryOptions,
  ) {
    const queries = new OllamaEmbedder(
      new Ollama({ url: options.ollamaUrl }),
      options.embedModel,
      "query",
    );
    this.sources = new SqliteSourceAnchorRepo(
      db,
      new CaseFileSourceRepo(options.cases),
      (message) =>
        console.warn(
          `Case database: ${message}. Run npm run db:seed to update it.`,
        ),
    );
    this.metadata = new SqliteMetadataAnchorRepo(db);
    this.bm25 = new SqliteBM25AnchorRepo(db);
    this.graph = new SqliteGraphAnchorRepo(db, queries);
    this.register(queries);
  }

  /**
   * The library of this process. ragall's StepCatalog is one per process, so the first call's options
   * hold for every later call.
   */
  static open(options: CaseLibraryOptions = caseLibraryOptions()): CaseLibrary {
    const holder = globalThis as { [GLOBAL_KEY]?: CaseLibrary };
    if (!holder[GLOBAL_KEY]) {
      // read-only: ragall's openSqlite switches the file to WAL mode, which writes to it
      let db: DatabaseSync;
      try {
        db = new DatabaseSync(options.database, { readOnly: true });
      } catch (error) {
        throw new Error(
          `The case database ${options.database} cannot be opened (${(error as Error).message}). ` +
            "Seed it with npm run db:seed.",
        );
      }
      holder[GLOBAL_KEY] = new CaseLibrary(db, options);
    }
    return holder[GLOBAL_KEY];
  }

  /** Every step of ragall's guide, over this database. Registered once, also when the app reloads code. */
  private register(queries: OllamaEmbedder) {
    const steps = [
      new VectorRetrieval(
        new SqliteVectorAnchorRepo(this.db, queries),
      ).getStepGenerator(),
      new BM25Retrieval(this.bm25).getStepGenerator(),
      new MetadataRetrieval(this.metadata).getStepGenerator(),
      ...new GraphRetrieval(this.graph).getStepGenerators(),
      new DeterminedRetrieval(this.sources).getStepGenerator(),
      new SourceRetrieval(this.sources).getStepGenerator(),
      // the model loads on the first rerank only
      new RerankRetrieval(new LazyReranker(), this.sources).getStepGenerator(),
      new Merge().getStepGenerator(),
      new Exclude().getStepGenerator(),
    ];
    for (const step of steps) {
      if (!this.catalog.get(step.identifier))
        this.catalog.register("StepGenerator", step);
    }
    const rrf = RRFMerger.getMergerGenerator();
    if (!this.catalog.getMerger(rrf.identifier))
      this.catalog.register("MergerGenerator", rrf);
    const exclude = ExcludeMerger.getMergerGenerator();
    if (!this.catalog.getMerger(exclude.identifier))
      this.catalog.register("MergerGenerator", exclude);
  }

  /** The values each filter can take, as stored. */
  filterOptions(): Promise<FilterOptions> {
    this.filterOptionsCache ??= this.metadata
      .getAvailableMetadata([...FILTER_KEYS, "year"])
      .then(
        (found) =>
          Object.fromEntries(
            [...FILTER_KEYS, "year"].map((key) => [key, found[key] ?? []]),
          ) as FilterOptions,
      );
    return this.filterOptionsCache;
  }

  /**
   * The stored BM25 keywords among the words of texts, which may be phrases. A plural also finds its
   * singular, because keywords are stored as they were written: "insurances" finds "insurance".
   */
  knownKeywords(texts: string[]): string[] {
    const words = texts
      .flatMap((text) => tokenize(text))
      .filter(
        (word) =>
          !STOP_WORDS.has(word) && !QUESTION_WORDS.has(word) && word.length > 1,
      );
    const forms = words.flatMap((word) => [
      word,
      ...(word.endsWith("ies") ? [`${word.slice(0, -3)}y`] : []),
      ...(word.endsWith("es") ? [word.slice(0, -2)] : []),
      ...(word.endsWith("s") ? [word.slice(0, -1)] : []),
    ]);
    // a word that most cases have, such as "ai", finds everything and tells nothing
    const stored = new Set(
      (
        this.db
          .prepare(
            `SELECT keyword FROM bm25_anchors WHERE keyword IN (SELECT value FROM json_each(?))
             GROUP BY keyword HAVING count(*) <= (SELECT count(*) FROM anchors) * ?`,
          )
          .all(JSON.stringify([...new Set(forms)]), MAX_KEYWORD_SHARE) as {
          keyword: string;
        }[]
      ).map((row) => row.keyword),
    );
    return [...new Set(forms.filter((form) => stored.has(form)))];
  }

  /** The filters with only the values that exist, written as stored, whatever their case. */
  async cleanFilters(filters: CaseFilters = {}): Promise<CaseFilters> {
    const options = await this.filterOptions();
    const clean: CaseFilters = {};
    for (const key of FILTER_KEYS) {
      const byLowercase = new Map(
        options[key].map((value) => [value.toLowerCase(), value]),
      );
      const values = [
        ...new Set(
          (filters[key] ?? []).flatMap(
            (value) => byLowercase.get(value.trim().toLowerCase()) ?? [],
          ),
        ),
      ];
      if (values.length) clean[key] = values;
    }
    for (const bound of ["yearFrom", "yearTo"] as const) {
      const year = filters[bound];
      if (
        typeof year === "number" &&
        Number.isInteger(year) &&
        year > 1900 &&
        year < 2100
      )
        clean[bound] = year;
    }
    return clean;
  }

  async search(query: CaseQuery): Promise<CaseSearchResult> {
    const limit = Math.min(50, Math.max(1, Math.round(query.limit ?? 10)));
    const text = query.text.trim();
    const keywords = this.knownKeywords([...(query.keywords ?? []), text]);
    const filters = await this.cleanFilters(query.filters);
    const prefer = await this.cleanFilters(query.prefer);
    delete prefer.yearFrom;
    delete prefer.yearTo;
    const similar = Math.min(5, Math.max(0, Math.round(query.similar ?? 0)));
    const rerank = Boolean(query.rerank) && text !== "";
    const applied = {
      ...query,
      text,
      keywords,
      filters,
      limit,
      similar,
      rerank,
      prefer,
    };
    const extras = { similar, rerank, limit };
    const notices: string[] = [];

    const filterSteps = await this.filterSteps(filters);
    if (filterSteps === null) {
      return {
        query: applied,
        hits: [],
        pipeline: [],
        notices: ["No case is from those years."],
      };
    }
    let { found, pipeline } = await this.run(
      text,
      keywords,
      filterSteps,
      notices,
      extras,
    );
    if (found.anchorIds.length === 0 && filterSteps.length > 0) {
      notices.push(
        "No case matches every filter, so these results leave the filters out.",
      );
      ({ found, pipeline } = await this.run(
        text,
        keywords,
        [],
        notices,
        extras,
      ));
    }
    const ids = (await this.prioritized(found.anchorIds, prefer)).slice(
      0,
      limit,
    );
    return {
      query: applied,
      hits: await this.describe(ids, found.chronologicalRetrievalMap),
      pipeline,
      notices,
    };
  }

  /** The anchors in their order, but those matching more of the preferred keys first. */
  private async prioritized(
    anchorIds: string[],
    prefer: CaseFilters,
  ): Promise<string[]> {
    const keys = FILTER_KEYS.filter((key) => prefer[key]?.length);
    if (keys.length === 0 || anchorIds.length === 0) return anchorIds;
    const score = new Map<string, number>();
    for (const key of keys) {
      const matching = await this.metadata.listByKeyValues(
        (prefer[key] ?? []).map((value) => ({ key, value })),
        "OR",
        anchorIds,
      );
      for (const anchor of new Set(matching.map((item) => item.anchorId)))
        score.set(anchor, (score.get(anchor) ?? 0) + 1);
    }
    // a stable sort: equal scores keep the search's order
    return [...anchorIds].sort(
      (a, b) => (score.get(b) ?? 0) - (score.get(a) ?? 0),
    );
  }

  /** The case with this id, such as "telco-050", or undefined. */
  async getCase(id: string): Promise<CaseHit | undefined> {
    const anchors = await this.metadata.listByKeyValues(
      [{ key: "id", value: id }],
      "AND",
    );
    const [hit] = await this.describe(anchors.map((anchor) => anchor.anchorId));
    return hit;
  }

  /** One metadata step per filter: values of one key are alternatives, and every key must match. Null: no year matches. */
  private async filterSteps(
    filters: CaseFilters,
  ): Promise<SerializedStep[] | null> {
    const tuples: { key: string; value: string }[][] = FILTER_KEYS.flatMap(
      (key) =>
        filters[key]?.length
          ? [filters[key].map((value) => ({ key, value }))]
          : [],
    );
    if (filters.yearFrom !== undefined || filters.yearTo !== undefined) {
      const years = (await this.filterOptions()).year.filter(
        (year) =>
          Number(year) >= (filters.yearFrom ?? 0) &&
          Number(year) <= (filters.yearTo ?? 9999),
      );
      if (years.length === 0) return null;
      tuples.push(years.map((value) => ({ key: "year", value })));
    }
    return tuples.map((metadataTuples, index) =>
      step("metadata", {
        metadataTuples,
        type: "OR",
        basedOnPrevious: index > 0,
      }),
    );
  }

  /** By meaning and by keywords, fused, within what the filters let through. */
  private async run(
    text: string,
    keywords: string[],
    filterSteps: SerializedStep[],
    notices: string[],
    extras: { similar: number; rerank: boolean; limit: number },
  ) {
    const basedOnPrevious = filterSteps.length > 0;
    // the graph's similar cases, then the cross-encoder over a short list: it reads each case's text
    const afterSteps = (withRerank: boolean): SerializedStep[] => [
      ...(extras.similar > 0
        ? [
            step("graph:transverse", {
              topK: extras.similar,
              maxDepth: 1,
              threshold: SIMILAR_THRESHOLD,
            }),
          ]
        : []),
      ...(withRerank
        ? [
            step("rerank", {
              query: text,
              minRank: -1,
              topK: Math.max(extras.limit, RERANK_CANDIDATES),
            }),
          ]
        : []),
    ];
    const keywordStep = keywords.length
      ? [
          step("bm25", {
            keywords,
            type: "OR",
            topK: CANDIDATES,
            basedOnPrevious,
          }),
        ]
      : [];
    const searchSteps = (withMeaning: boolean): SerializedStep[] => {
      const pipes: Record<string, SerializedStep[]> = {};
      if (withMeaning && text)
        pipes.meaning = [
          step("vector", { query: text, topK: CANDIDATES, basedOnPrevious }),
        ];
      if (keywordStep.length) pipes.keywords = keywordStep;
      const named = Object.values(pipes);
      if (named.length === 0) return [];
      if (named.length === 1) return named[0];
      return [
        step("merge", {
          pipes,
          merger: { identifier: "rrf", params: {} },
          topK: CANDIDATES,
        }),
      ];
    };
    const runSteps = (steps: SerializedStep[]) =>
      steps.length
        ? new Pipe(...this.catalog.parseSteps(steps)).run()
        : Promise.resolve({ anchorIds: [], chronologicalRetrievalMap: {} });

    const withSearch = (withMeaning: boolean, withRerank: boolean) => {
      const found = [...filterSteps, ...searchSteps(withMeaning)];
      // the graph and the reranker need something found before them
      return found.length ? [...found, ...afterSteps(withRerank)] : [];
    };
    if (extras.rerank) {
      const steps = withSearch(true, true);
      try {
        return { found: await runSteps(steps), pipeline: steps };
      } catch (error) {
        notices.push(
          `Reranking failed, so the cases are in the search's order: ${(error as Error).message}`,
        );
      }
    }
    const steps = withSearch(true, false);
    try {
      return { found: await runSteps(steps), pipeline: steps };
    } catch (error) {
      if (!text) throw error;
      // the meaning needs Ollama: keep the keywords and filters
      notices.push(
        `Searching by meaning failed, so only keywords were searched: ${(error as Error).message}. ` +
          `It needs Ollama at ${this.options.ollamaUrl} with ${this.options.embedModel}.`,
      );
      const fallback = withSearch(false, false);
      return { found: await runSteps(fallback), pipeline: fallback };
    }
  }

  /** The cases of these anchors, in their order, with why they were found and their related cases. */
  private async describe(
    anchorIds: string[],
    retrievals: Record<string, AnyRetrievedAnchor[]> = {},
  ): Promise<CaseHit[]> {
    if (anchorIds.length === 0) return [];
    const [anchors, metadataAnchors] = await Promise.all([
      this.sources.list(anchorIds),
      this.metadata.listByKeyValues([{ key: "id" }], "AND", anchorIds),
    ]);
    const metadataOf = new Map(
      metadataAnchors.map((anchor) => [
        anchor.anchorId,
        anchor.structure.metadata,
      ]),
    );
    const related = await this.relatedOf(
      anchors.map((anchor) => anchor.anchorId),
    );
    return anchors.map((anchor) => {
      const metadata = metadataOf.get(anchor.anchorId) ?? {};
      const item = parseCase(anchor.sourceKey, anchor.structure.source);
      const one = (key: string) => metadata[key]?.[0] ?? "";
      return {
        id: one("id"),
        file: anchor.sourceKey,
        title: one("title"),
        company: one("company"),
        industry: one("industry"),
        subIndustry: one("sub_industry"),
        region: one("region"),
        country: one("country"),
        year: metadata.year?.[0] ?? null,
        outcome: one("outcome"),
        caseType: one("case_type"),
        initiativeType: one("initiative_type"),
        sourceType: metadata.source_type ?? [],
        evidence: metadata.evidence?.[0] ?? null,
        keywords: [
          ...(metadata.keywords ?? []),
          ...(metadata.ai_keywords ?? []),
        ],
        concepts: metadata.concepts ?? [],
        community: one("community"),
        context: anchor.enrichedSource,
        sections: {
          problem: item.sections["Problem statement"] ?? "",
          initiative: item.sections["Initiative"] ?? "",
          impact: item.sections["Impact"] ?? "",
          sources: item.sections["Sources"] ?? "",
        },
        match: matchOf(retrievals[anchor.anchorId] ?? []),
        retrieval: (retrievals[anchor.anchorId] ?? []).map(
          (retrieved) => retrieved.retrieval,
        ),
        related: related.get(anchor.anchorId) ?? [],
      };
    });
  }

  private async relatedOf(
    anchorIds: string[],
  ): Promise<Map<string, RelatedCase[]>> {
    const links = await Promise.all(
      anchorIds.map(async (anchorId) => {
        const [itself] = await this.graph.getItselfAndItsNeighbors(anchorId);
        return [anchorId, relatedVertices(itself?.structure.vertices ?? [])] as const;
      }),
    );
    const targets = [
      ...new Set(
        links.flatMap(([, vertices]) =>
          vertices.map((vertex) => vertex.toAnchorId),
        ),
      ),
    ];
    const metadataOf = new Map<string, Metadata>(
      targets.length
        ? (
            await this.metadata.listByKeyValues([{ key: "id" }], "AND", targets)
          ).map((anchor) => [anchor.anchorId, anchor.structure.metadata])
        : [],
    );
    return new Map(
      links.map(([anchorId, vertices]) => [
        anchorId,
        vertices.flatMap((vertex) => {
          const metadata = metadataOf.get(vertex.toAnchorId);
          if (!metadata) return [];
          return [
            {
              id: metadata.id?.[0] ?? "",
              title: metadata.title?.[0] ?? "",
              company: metadata.company?.[0] ?? "",
              industry: metadata.industry?.[0] ?? "",
              weight: vertex.weight,
              tag: vertex.tag,
              description: vertex.description,
            },
          ];
        }),
      ]),
    );
  }
}

/**
 * The connections to show, strongest first: up to RELATED_PER_CASE that the model judged similar, then up to
 * RELATED_BY_CONCEPTS more cases that share graphify's concepts. Each case once, with its strongest connection.
 */
export function relatedVertices<T extends { toAnchorId: string; tag: string; weight: number }>(
  vertices: T[],
): T[] {
  const byWeight = (a: T, b: T) => b.weight - a.weight;
  const shown = new Set<string>();
  const firstOf = (tagPrefix: string, max: number) => {
    const picked: T[] = [];
    for (const vertex of vertices
      .filter((item) => item.tag.startsWith(tagPrefix))
      .sort(byWeight)) {
      if (picked.length === max) break;
      if (shown.has(vertex.toAnchorId)) continue;
      shown.add(vertex.toAnchorId);
      picked.push(vertex);
    }
    return picked;
  };
  const similar = firstOf("similar-", RELATED_PER_CASE);
  const byConcepts = firstOf("graphify-", RELATED_BY_CONCEPTS);
  return [...similar, ...byConcepts];
}

function step(
  identifier: string,
  params: Record<string, unknown>,
): SerializedStep {
  return { identifier, description: "", params };
}

/** What the steps that found an anchor say about it, also inside a merge. */
function matchOf(retrieved: AnyRetrievedAnchor[]): CaseHit["match"] {
  const retrievals = retrieved.flatMap((anchor) => {
    const retrieval = anchor.retrieval as {
      method: string;
      contributions?: { retrieval: unknown }[];
    };
    return retrieval.method === "merge"
      ? (retrieval.contributions ?? []).map((part) => part.retrieval)
      : [retrieval];
  }) as {
    method: string;
    similarity?: number;
    found?: Record<string, number>;
  }[];
  const vector = retrievals.find(
    (retrieval) => retrieval.method === "search:vector",
  );
  const keywords = retrievals.find(
    (retrieval) => retrieval.method === "search:keywords",
  );
  return {
    ...(vector?.similarity !== undefined
      ? { similarity: Math.round(vector.similarity * 100) / 100 }
      : {}),
    keywords: Object.keys(keywords?.found ?? {}),
  };
}
