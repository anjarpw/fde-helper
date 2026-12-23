import { generateTool } from "@anjarpw/agentic-persona";
import { z } from "zod";
import { CaseLibrary, type CaseHit } from "@/database/retrieval";
import {
  DURATIONS,
  LEVELS,
  REVERSIBILITIES,
  STAKEHOLDER_ROLES,
  needingTradeOffs,
  type Alternative,
  type AlternativesState,
  type Assessment,
  type CaseRef,
} from "./state";

const MIN_ALTERNATIVES = 3;
// Fewer than asked, but still a comparison: the baseline and one option with AI.
const MIN_USABLE = 2;
const MAX_ALTERNATIVES = 4;
const MAX_ITEMS = 5;
const MAX_CASES = 5;
const CASE_TEXT = 500;

// The schemas become JSON Schema for the model, which can't express transforms. Small models
// write "High" for "high" and "true" for true, so such fields take any text here, and the
// tools read them with a Reader.
const text = z.string().trim().min(1);
const choices = (values: string[]) =>
  values
    .map((v) => JSON.stringify(v))
    .join(", ")
    .replace(/, ([^,]*)$/, " or $1");
const word = (values: string[], meaning?: string) =>
  z
    .string()
    .describe(meaning ? `${meaning}: ${choices(values)}` : choices(values));
const flag = z.union([z.boolean(), z.string()]);

/** Reads loose values, and collects what can't be read. */
class Reader {
  problems: string[] = [];

  oneOf<T extends string>(values: T[], value: string, field: string): T {
    const found = values.find(
      (v) => v.toLowerCase() === value.trim().toLowerCase(),
    );
    if (!found) {
      this.problems.push(
        `${field} is ${JSON.stringify(value)}, but must be one of ${values.join(", ")}`,
      );
    }
    return found ?? values[0];
  }

  flag(
    value: boolean | string | undefined,
    field: string,
    fallback?: boolean,
  ): boolean {
    if (typeof value === "boolean") return value;
    const answer = value?.trim().toLowerCase();
    if (answer === "true" || answer === "false") return answer === "true";
    if (fallback !== undefined) return fallback;
    this.problems.push(`${field} must be true or false`);
    return false;
  }

  /** Throws when something couldn't be read. */
  check() {
    if (this.problems.length > 0)
      throw new Error(`Nothing saved: ${this.problems.join("; ")}.`);
  }
}

const clip = (value: string) => {
  const flat = value.replace(/\s+/g, " ").trim();
  return flat.length > CASE_TEXT ? `${flat.slice(0, CASE_TEXT)}…` : flat;
};

function summariseCase(hit: CaseHit) {
  return {
    id: hit.id,
    title: hit.title,
    company: hit.company,
    industry: hit.industry,
    year: hit.year ?? "not disclosed",
    outcome: hit.outcome,
    caseType: hit.caseType,
    context: hit.context,
    problem: clip(hit.sections.problem),
    initiative: clip(hit.sections.initiative),
    impact: clip(hit.sections.impact),
    sources: clip(hit.sections.sources),
  };
}

/** Looks up real cases in the case library, to ground the ideas. It never changes the state. */
export const MAX_SEARCHES = 3;

/** One per run: a small model may search again and again, so the searches are counted. */
export const findSimilarCases = () => {
  let searches = 0;
  return generateTool(
    "find_similar_cases",
    `Search the library of real industry cases, successes and failures, for cases similar to an idea or a problem. At most ${MAX_SEARCHES} searches, then go on to your answer.`,
    z.object({
      query: text.describe(
        "What to look for, in plain words: the problem, the kind of solution or the industry",
      ),
    }),
    async ({ query }, state: AlternativesState) => {
      if (++searches > MAX_SEARCHES)
        return {
          state,
          output: {
            cases: [],
            note: `No more searches (the limit is ${MAX_SEARCHES}). Use the cases you already have and make your answer call now.`,
          },
        };
      try {
        const { hits } = await CaseLibrary.open().search({
          text: query,
          limit: MAX_CASES,
        });
        return {
          state,
          output: {
            cases: hits.map(summariseCase),
            ...(hits.length === 0 && {
              note: "No case found. Try other words, or go on without a case.",
            }),
          },
        };
      } catch (error) {
        return {
          state,
          output: {
            cases: [],
            note: `The case library is not available (${(error as Error).message}). Go on without cases and do not invent any.`,
          },
        };
      }
    },
  );
};

const caseParam = z.object({
  caseId: text.describe(
    "The id of the case, exactly as find_similar_cases gave it",
  ),
  note: text.describe(
    "In one sentence: what the case did or what went wrong there",
  ),
});

/** Keeps the references to cases that exist. The title is the library's, not the model's. */
async function checkCases(
  refs: { caseId: string; note: string }[],
): Promise<{ kept: Map<string, CaseRef>; unknown: string[] }> {
  const kept = new Map<string, CaseRef>();
  const unknown: string[] = [];
  let library: CaseLibrary | undefined;
  try {
    library = CaseLibrary.open();
  } catch {
    // Without the library nothing can be checked, and nothing is linked.
  }
  for (const { caseId, note } of refs) {
    const found = library
      ? await library.getCase(caseId).catch(() => undefined)
      : undefined;
    if (found) kept.set(caseId, { caseId, title: found.title, note });
    else unknown.push(caseId);
  }
  return { kept, unknown };
}

/** A case counts as similar to an option from this score on. */
export const SIMILAR_ENOUGH = 0.5;
/** At most this many cases are given to the model to learn from, per round. */
export const MAX_POSITIVE = 3;

/** A case that worked, found by the app for one option, with its similarity from 0 to 1. */
export type ScoredCase = {
  id: string;
  title: string;
  score: number;
  summary: ReturnType<typeof summariseCase>;
};

/**
 * The cases that worked and are most like an option: at most MAX_POSITIVE, each at least
 * SIMILAR_ENOUGH similar. None when nothing is that similar, or the library can't open.
 */
export async function positiveCases(
  option: Pick<Alternative, "title" | "approach">,
): Promise<ScoredCase[]> {
  try {
    const { hits } = await CaseLibrary.open().search({
      text: `${option.title}. ${option.approach}`,
      limit: 20,
    });
    return hits
      .filter((hit) => hit.outcome === "positive")
      .map((hit) => ({
        id: hit.id,
        title: hit.title,
        score: Math.min(1, Math.max(0, hit.match.similarity ?? 0)),
        summary: summariseCase(hit),
      }))
      .filter((c) => c.score >= SIMILAR_ENOUGH)
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_POSITIVE);
  } catch {
    return [];
  }
}

const refineParam = z.object({
  title: text.describe("The option's name, at most six words, changed or not"),
  approach: text.describe(
    "The option, rewritten in two or three sentences with what it takes from the cases",
  ),
  borrowed: z
    .array(caseParam)
    .describe(
      "The cases whose approach you took, with caseId exactly as listed and, in note, what you took",
    ),
  enough: flag.describe(
    "true when the cases now support the option well enough; false when it still lacks something that other cases could give",
  ),
});

/** Rewrites one option with what worked in the given cases. */
export function refineAlternative(targetId: string, cases: ScoredCase[]) {
  return generateTool(
    "refine_alternative",
    `Save option ${targetId}, changed with approaches from the cases that worked, and say if that is enough.`,
    refineParam,
    async (param, state: AlternativesState) => {
      const target = state.alternatives.find((a) => a.id === targetId);
      if (!target) throw new Error(`There is no option ${targetId}.`);
      const read = new Reader();
      const enough = read.flag(param.enough, "enough");
      read.check();
      const shown = new Map(cases.map((c) => [c.id, c]));
      const unknown = param.borrowed
        .filter((b) => !shown.has(b.caseId))
        .map((b) => b.caseId);
      const borrowed = param.borrowed.flatMap((b): CaseRef[] => {
        const c = shown.get(b.caseId);
        return c
          ? [{ caseId: c.id, title: c.title, score: c.score, note: b.note }]
          : [];
      });
      // Cases from earlier rounds stay, unless taken again with a new note.
      const kept = (target.inspiredBy ?? []).filter(
        (c) => !borrowed.some((b) => b.caseId === c.caseId),
      );
      const inspiredBy = [...kept, ...borrowed];
      const refined: Alternative = {
        ...target,
        title: param.title,
        approach: param.approach,
        revision: (target.revision ?? 0) + 1,
        isFinal: enough,
        ...(inspiredBy.length > 0 && { inspiredBy }),
      };
      return {
        state: {
          ...state,
          alternatives: state.alternatives.map((a) =>
            a.id === targetId ? refined : a,
          ),
        },
        output: {
          saved: `${targetId}: ${refined.title}`,
          ...(unknown.length > 0 && {
            ignored: `not one of the listed cases, so not linked: ${unknown.join(", ")}`,
          }),
        },
      };
    },
  );
}

const proposedParam = z.object({
  title: text.describe("A name for the option, at most six words"),
  approach: text.describe(
    "What gets built or changed, in two or three sentences",
  ),
  isBaseline: flag
    .optional()
    .describe("true only for the option without AI, such as a process change"),
  addresses: z
    .array(
      z.object({
        discoveryKey: text.describe(
          "The key of a discovery, exactly as listed",
        ),
        how: text.describe(
          "How this option acts on that conclusion, in one sentence",
        ),
      }),
    )
    .min(1)
    .describe("The conclusions this option acts on"),
});

export function proposeAlternatives(discoveryKeys: string[]) {
  return generateTool(
    "propose_alternatives",
    `Save ${MIN_ALTERNATIVES} to ${MAX_ALTERNATIVES} options, exactly one of them without AI (isBaseline: true).`,
    z.object({ alternatives: z.array(proposedParam).min(1) }),
    async ({ alternatives: params }, state: AlternativesState) => {
      const read = new Reader();
      const ignored: Record<string, string> = {};
      const proposed = params
        .slice(0, MAX_ALTERNATIVES)
        .flatMap((param): Alternative[] => {
          const addresses = param.addresses.filter((a) => {
            if (discoveryKeys.includes(a.discoveryKey)) return true;
            ignored[a.discoveryKey] = "not a discovery key";
            return false;
          });
          if (addresses.length === 0) return [];
          const { title, approach } = param;
          const isBaseline = read.flag(param.isBaseline, "isBaseline", false);
          return [
            {
              id: "",
              title,
              approach,
              isBaseline,
              addresses,
            },
          ];
        });
      const baselines = proposed.filter((a) => a.isBaseline).length;
      const problems = [
        proposed.length < MIN_USABLE &&
          `${proposed.length} usable options, but ${MIN_ALTERNATIVES} to ${MAX_ALTERNATIVES} are needed. Every option needs "addresses" with a listed discovery key.`,
        baselines !== 1 &&
          `${baselines} options have isBaseline: true, but exactly one must: the option without AI.`,
      ].filter(Boolean);
      if (problems.length > 0) {
        const keys =
          Object.keys(ignored).length > 0
            ? ` Ignored: ${JSON.stringify(ignored)}.`
            : "";
        throw new Error(
          `Nothing saved. ${problems.join(" ")}${keys} Send all options again.`,
        );
      }
      const alternatives = proposed.map((a, i) => ({ ...a, id: `a${i + 1}` }));
      return {
        state: { ...state, alternatives },
        output: {
          saved: alternatives.map((a) => `${a.id}: ${a.title}`),
          ...(alternatives.length < MIN_ALTERNATIVES && {
            note: `Only ${alternatives.length} options were usable. They are saved, so do not propose again.`,
          }),
          ...(Object.keys(ignored).length > 0 && { ignored }),
        },
      };
    },
  );
}

const assessParam = z.object({
  fixesRootCause: flag.describe(
    "true when it removes the cause from the rootCause conclusion, false when it only eases the symptoms",
  ),
  benefit: z.object({
    level: word(LEVELS),
    metric: text.describe(
      "The success metric from the discovery it moves, and in which direction",
    ),
    description: text.describe(
      "What gets better, for whom, in one or two sentences",
    ),
  }),
  cost: z.object({
    build: word(LEVELS, "Cost to build"),
    run: word(LEVELS, "Cost to run each month"),
    description: text.describe("What the cost is made of, in one sentence"),
  }),
  time: z.object({
    firstValue: word(DURATIONS, "Until the first users benefit"),
    fullDeployment: word(DURATIONS, "Until it is fully deployed"),
  }),
  stakeholders: z
    .array(
      z.object({
        who: text.describe("A person or group named in the discovery"),
        role: word(STAKEHOLDER_ROLES),
        change: text.describe("What changes for them, good or bad"),
      }),
    )
    .describe("The people or groups this option touches"),
  risks: z
    .array(
      z.object({
        risk: text.describe("What could go wrong"),
        likelihood: word(LEVELS),
        mitigation: text.describe("How to reduce it"),
        failedCase: caseParam
          .optional()
          .describe(
            "A case from find_similar_cases where something like this option failed, and what happened",
          ),
      }),
    )
    .describe("What could go wrong"),
  assumptions: z
    .array(text)
    .describe("What it relies on that the discovery left open"),
  reversibility: word(REVERSIBILITIES, "How hard it is to undo"),
});

function readAssessment(
  param: z.infer<typeof assessParam>,
  cases: Map<string, CaseRef>,
): Assessment {
  const read = new Reader();
  const assessment: Assessment = {
    fixesRootCause: read.flag(param.fixesRootCause, "fixesRootCause"),
    benefit: {
      ...param.benefit,
      level: read.oneOf(LEVELS, param.benefit.level, "benefit.level"),
    },
    cost: {
      ...param.cost,
      build: read.oneOf(LEVELS, param.cost.build, "cost.build"),
      run: read.oneOf(LEVELS, param.cost.run, "cost.run"),
    },
    time: {
      firstValue: read.oneOf(
        DURATIONS,
        param.time.firstValue,
        "time.firstValue",
      ),
      fullDeployment: read.oneOf(
        DURATIONS,
        param.time.fullDeployment,
        "time.fullDeployment",
      ),
    },
    stakeholders: param.stakeholders.slice(0, MAX_ITEMS).map((s, i) => ({
      ...s,
      role: read.oneOf(STAKEHOLDER_ROLES, s.role, `stakeholders[${i}].role`),
    })),
    risks: param.risks.slice(0, MAX_ITEMS).map(({ failedCase, ...r }, i) => {
      const linked = failedCase && cases.get(failedCase.caseId);
      return {
        ...r,
        likelihood: read.oneOf(LEVELS, r.likelihood, `risks[${i}].likelihood`),
        ...(linked && { failedCase: linked }),
      };
    }),
    assumptions: param.assumptions.slice(0, MAX_ITEMS),
    reversibility: read.oneOf(
      REVERSIBILITIES,
      param.reversibility,
      "reversibility",
    ),
  };
  read.check();
  return assessment;
}

/** Assesses the one option with this id, whatever the others are. */
export function assessAlternative(targetId: string) {
  return generateTool(
    "assess_alternative",
    `Save the assessment of option ${targetId}.`,
    assessParam,
    async (param, state: AlternativesState) => {
      const target = state.alternatives.find((a) => a.id === targetId);
      if (!target) throw new Error(`There is no option ${targetId}.`);
      const cases = await checkCases(
        param.risks.flatMap((r) => (r.failedCase ? [r.failedCase] : [])),
      );
      const assessment = readAssessment(param, cases.kept);
      const alternatives = state.alternatives.map((a) =>
        a === target ? { ...a, assessment } : a,
      );
      return {
        state: { ...state, alternatives },
        output: {
          assessed: target.id,
          ...(cases.unknown.length > 0 && {
            ignored: `not case ids, so not linked: ${cases.unknown.join(", ")}`,
          }),
        },
      };
    },
  );
}

export const compareAlternatives = generateTool(
  "compare",
  "Save, for every assessed option, what you give up with it compared with the other assessed options.",
  z.object({
    tradeOffs: z
      .array(
        z.object({
          alternativeId: text.describe("The id of the option, such as a1"),
          givesUp: z
            .array(text)
            .min(1)
            .describe(
              "What you give up with this option compared with the others, one short sentence each",
            ),
        }),
      )
      .min(1),
  }),
  async ({ tradeOffs }, state: AlternativesState) => {
    const ignored: string[] = [];
    const byId = new Map<string, string[]>();
    for (const { alternativeId, givesUp } of tradeOffs) {
      if (
        state.alternatives.some((a) => a.id === alternativeId && a.assessment)
      ) {
        byId.set(alternativeId, givesUp.slice(0, MAX_ITEMS));
      } else {
        ignored.push(alternativeId);
      }
    }
    if (byId.size === 0) {
      const ids = needingTradeOffs(state)
        .map((a) => a.id)
        .join(", ");
      throw new Error(
        `Nothing saved: no assessed option has the ids ${ignored.join(", ")}. Use these: ${ids}.`,
      );
    }
    const alternatives = state.alternatives.map((a) =>
      byId.has(a.id) ? { ...a, tradeOffs: byId.get(a.id) } : a,
    );
    const next: AlternativesState = { ...state, alternatives };
    const stillNeeded = needingTradeOffs(next).map((a) => a.id);
    return {
      state: stillNeeded.length > 0 ? next : { ...next, isFinished: true },
      output: {
        compared: [...byId.keys()],
        ...(stillNeeded.length > 0 && { stillNeeded }),
        ...(ignored.length > 0 && { ignored }),
      },
    };
  },
);
