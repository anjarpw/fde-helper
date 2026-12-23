/**
 * An MCP server over the case database, on stdio: search_cases and get_case for finding cases,
 * plus ragall's own tools for composing searches step by step (pipe_guide, pipe, bm25_keywords,
 * metadata_keys, metadata_values). See README.md. Logs go to stderr: stdout carries the protocol.
 */
import { resolve } from "node:path";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createMcpServer } from "ragall/libraries/mcp";
import { z } from "zod";
import {
  CaseLibrary,
  caseLibraryOptions,
  FILTER_KEYS,
  type CaseHit,
} from "./retrieval";

// the repository root, wherever the client starts the server from
const library = CaseLibrary.open(
  caseLibraryOptions(resolve(import.meta.dirname, "..", "..")),
);
const options = await library.filterOptions();

const values = (key: keyof typeof options) =>
  options[key].map((value) => `"${value}"`).join(", ");
const FILTERS_GUIDE = `Filters narrow the search; values of one filter are alternatives, and every filter given must match.
Values must be written as stored (case is ignored); unknown values are left out:
- industry: ${values("industry")}. Insurance, payments and lending are under "Banking and finance".
- region: ${values("region")}
- country: ${options.country.length} countries, such as "United States", "Germany", "India"; metadata_values lists them all.
- outcome: "positive" (it worked), "mixed" (gains with a documented downside or reversal), "in-progress" (targets only), "negative" (failed or caused harm).
- case_type: ${values("case_type")}
- initiative_type: ${values("initiative_type")}
- community: the group of similar cases graphify put a case in: ${values("community")}
- concepts: technologies, approaches, benefits and failure modes shared across cases (${options.concepts.length}), such as "ransomware", "human in the loop", "algorithmic bias", "llm chatbot"; metadata_values lists them all.
- yearFrom, yearTo: the year of launch or result, inclusive.`;

const filtersSchema = z
  .object({
    ...Object.fromEntries(
      FILTER_KEYS.map((key) => [key, z.array(z.string()).optional()]),
    ),
    yearFrom: z.number().int().optional(),
    yearTo: z.number().int().optional(),
  })
  .describe(FILTERS_GUIDE);

/** What a caller needs to choose cases: the full text is one get_case away. */
function summary(hit: CaseHit) {
  return {
    id: hit.id,
    title: hit.title,
    company: hit.company,
    industry: hit.industry,
    subIndustry: hit.subIndustry,
    country: hit.country,
    region: hit.region,
    year: hit.year,
    outcome: hit.outcome,
    caseType: hit.caseType,
    initiativeType: hit.initiativeType,
    evidence: hit.evidence,
    context: hit.context,
    community: hit.community,
    concepts: hit.concepts,
    impact: hit.sections.impact,
    match: hit.match,
    retrieval: hit.retrieval,
    related: hit.related.map(({ id, title, weight, description }) => ({
      id,
      title,
      weight,
      description,
    })),
  };
}

const json = (value: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(value) }],
});

serveStdio(() => {
  const server = createMcpServer({
    stepCatalog: library.catalog,
    bm25AnchorRepo: library.bm25,
    metadataAnchorRepo: library.metadata,
    name: "fde-cases",
    version: "1.0.0",
  });

  server.registerTool(
    "search_cases",
    {
      description:
        "Finds real, sourced case studies of AI and business transformation (745 cases across 20 industries), " +
        "each with its problem, initiative and measured impact. Searches by meaning and by keywords together, " +
        "within the filters, best first. Each case comes with a short context, its impact, and its most similar " +
        "cases. Beyond that it can:\n" +
        "- similar: take cases connected in the similarity graph to those found (judged similar in problem, " +
        "solution, technology or setting, or sharing concepts), to widen a short or narrow list;\n" +
        "- rerank: reorder the candidates by how well each case's text answers the question, with a local " +
        "cross-encoder: more precise, a few seconds slower, and it needs a question;\n" +
        "- prefer: priorities, values put first without leaving the other cases out, unlike filters: use them " +
        "for what matters but is not a must, such as a preferred country or outcome.\n" +
        "They run in that order: search, similar cases, rerank, then priorities. The answer gives the pipeline " +
        "that ran and, for each case, how each step found it. Use get_case for the full case with its sources. " +
        "For searches this tool cannot express, compose them with pipe (read pipe_guide first).",
      inputSchema: z.object({
        question: z
          .string()
          .describe(
            'What to find, in plain words, e.g. "insurers using AI to settle claims faster". May be empty when filters are given.',
          ),
        keywords: z
          .array(z.string())
          .optional()
          .describe(
            'Words that a matching case would contain, such as names, terms or synonyms: "insurer", "underwriting". Lowercase; unknown words are left out.',
          ),
        filters: filtersSchema.optional(),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe("How many cases to return (10)."),
        similar: z
          .number()
          .int()
          .min(0)
          .max(5)
          .optional()
          .describe(
            "For each case found, add up to this many cases the similarity graph connects to it most strongly (0, none). 1 or 2 is usually enough.",
          ),
        rerank: z
          .boolean()
          .optional()
          .describe(
            "Reorder the candidates by how well each case answers the question, with a local cross-encoder (false). Ignored without a question.",
          ),
        prefer: filtersSchema
          .optional()
          .describe(
            "Priorities: the same keys as filters (without years), but cases matching them only come first; the others stay. A case moves up by how many keys it matches.",
          ),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ question, keywords, filters, limit, similar, rerank, prefer }) => {
      if (!question.trim() && !keywords?.length && !filters) {
        throw new Error("Give a question, keywords or filters.");
      }
      const result = await library.search({
        text: question,
        keywords,
        filters,
        limit,
        similar,
        rerank,
        prefer,
      });
      return json({
        searched: result.query,
        pipeline: result.pipeline,
        notices: result.notices,
        cases: result.hits.map(summary),
      });
    },
  );

  server.registerTool(
    "get_case",
    {
      description:
        "One case in full: its metadata, problem, initiative, impact and sources (Markdown, with links), and its " +
        "most similar cases with how similar they are (weight, 0 to 1) and what they have in common.",
      inputSchema: z.object({
        id: z.string().min(1).describe('The case id, such as "telco-050".'),
      }),
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const hit = await library.getCase(id.trim());
      if (!hit)
        throw new Error(
          `There is no case "${id}". Case ids look like "telco-050": search_cases gives them.`,
        );
      // match says why a search found it: get_case found it by id
      return json({ ...hit, match: undefined });
    },
  );

  return server;
});
