/**
 * Searches the seeded case database (cases.sqlite) with ragall: by meaning, by keywords and by
 * metadata, with the similar cases of the graph. Used by the MCP server (mcp.ts) and the app's
 * /cases page. Server only.
 */
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { tokenize } from "ragall/ingestion";
import { Pipe, StepCatalog, type SerializedStep } from "ragall/libraries/pipe";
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
};

export type RelatedCase = {
  id: string;
  title: string;
  company: string;
  industry: string;
  /** Similarity from 0 to 1. */
  weight: number;
  /** similar-problem, similar-solution, similar-technology or similar-context. */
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
  /** The most similar cases, from the graph, most similar first. */
  related: RelatedCase[];
};

export type CaseSearchResult = {
  /** The query as searched: unknown keywords and filter values are left out. */
  query: CaseQuery & { keywords: string[]; filters: CaseFilters };
  hits: CaseHit[];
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
const RELATED_PER_CASE = 3;
/** How many each search returns before the results are cut to the limit. */
const CANDIDATES = 50;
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
    const applied = { ...query, text, keywords, filters, limit };
    const notices: string[] = [];

    const filterSteps = await this.filterSteps(filters);
    if (filterSteps === null) {
      return {
        query: applied,
        hits: [],
        notices: ["No case is from those years."],
      };
    }
    let found = await this.run(text, keywords, filterSteps, notices);
    if (found.anchorIds.length === 0 && filterSteps.length > 0) {
      notices.push(
        "No case matches every filter, so these results leave the filters out.",
      );
      found = await this.run(text, keywords, [], notices);
    }
    const ids = found.anchorIds.slice(0, limit);
    return {
      query: applied,
      hits: await this.describe(ids, found.chronologicalRetrievalMap),
      notices,
    };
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
  ) {
    const basedOnPrevious = filterSteps.length > 0;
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

    const steps = [...filterSteps, ...searchSteps(true)];
    try {
      return await runSteps(steps);
    } catch (error) {
      if (!text) throw error;
      // the meaning needs Ollama: keep the keywords and filters
      notices.push(
        `Searching by meaning failed, so only keywords were searched: ${(error as Error).message}. ` +
          `It needs Ollama at ${this.options.ollamaUrl} with ${this.options.embedModel}.`,
      );
      return runSteps([...filterSteps, ...searchSteps(false)]);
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
        context: anchor.enrichedSource,
        sections: {
          problem: item.sections["Problem statement"] ?? "",
          initiative: item.sections["Initiative"] ?? "",
          impact: item.sections["Impact"] ?? "",
          sources: item.sections["Sources"] ?? "",
        },
        match: matchOf(retrievals[anchor.anchorId] ?? []),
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
        const vertices = (itself?.structure.vertices ?? []).filter((vertex) =>
          vertex.tag.startsWith("similar-"),
        );
        return [anchorId, vertices.slice(0, RELATED_PER_CASE)] as const;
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
