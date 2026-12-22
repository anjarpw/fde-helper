import { generateTool } from "@anjarpw/agentic-persona";
import { z } from "zod";
import {
  conclusionFor,
  needingConclusion,
  needingQuestions,
  openDiscoveries,
  questionCount,
  questionTarget,
  questionsThisRound,
  type AgentState,
  type Answer,
  type ConcludeParam,
  type Conclusion,
  type NewQuestionParam,
  type Question,
  type UpsertDiscoveryParam,
} from "./state";

/** Shows the questions to a person. Resolves with the answers, leaving skipped questions out. */
export type AskHuman = (questions: Question[]) => Promise<Answer[]>;

const MAX_KEYS_PER_QUESTION = 4;

const text = z.string().trim().min(1);

const upsertDiscoveryParam: z.ZodType<UpsertDiscoveryParam> = z.object({
  key: text,
  description: text.optional(),
  weight: z.number().min(0).max(1).optional(),
});

const newQuestionParam: z.ZodType<NewQuestionParam> = z.object({
  question: text,
  discoveryKeys: z
    .record(z.string(), z.number().positive())
    .describe("Discovery key -> share of this question, totalling 1"),
});

const concludeParam: z.ZodType<ConcludeParam> = z.object({
  discoverykey: text,
  questionIds: z.array(z.string()),
  conclusion: text,
  weight: z.enum(["high", "medium", "low"]),
  verdict: z.enum(["completed", "open"]),
});

/** Failing with every problem at once lets the model fix them in one retry. */
function failOn(problems: string[]) {
  if (problems.length > 0) throw new Error(problems.join(" "));
}

function duplicates(keys: string[]): string[] {
  const repeated = keys.filter((key, index) => keys.indexOf(key) !== index);
  return [...new Set(repeated)].map((key) => `"${key}" is in the call twice.`);
}

export function upsertDiscoveries(knownKeys: string[], picksPerRound: number) {
  return generateTool(
    "upsert_discoveries",
    "Save the discoveries of this round. A new key needs description and weight. For an open discovery, give the key and only the fields that change.",
    z.object({ discoveries: z.array(upsertDiscoveryParam).min(1) }),
    async ({ discoveries: params }, state: AgentState) => {
      const saved = new Map(state.discoveries.map((d) => [d.key, d]));
      const problems = duplicates(params.map((p) => p.key));

      for (const { key, description, weight } of params) {
        const existing = saved.get(key);
        if (!knownKeys.includes(key)) {
          problems.push(`"${key}" is not a checklist key.`);
        } else if (existing?.isCompleted) {
          problems.push(`"${key}" is already completed.`);
        } else if (existing) {
          saved.set(key, {
            ...existing,
            description: description ?? existing.description,
            weight: weight ?? existing.weight,
          });
        } else if (description === undefined || weight === undefined) {
          problems.push(`"${key}" is new, so it needs a description and a weight.`);
        } else {
          saved.set(key, { key, description, weight, isCompleted: false });
        }
      }

      const next: AgentState = {
        ...state,
        discoveries: [...saved.values()],
        step: "questionaire",
      };
      // Reopened discoveries can already exceed the limit; they just leave no room for new ones.
      const limit = Math.max(picksPerRound, openDiscoveries(state).length);
      const open = openDiscoveries(next).length;
      if (open > limit) {
        problems.push(`That makes ${open} open discoveries, but at most ${limit} are allowed.`);
      }
      failOn(problems);
      return { state: next };
    },
  );
}

export const finishDiscovery = generateTool(
  "finish_discovery",
  "End discovery. Only when no discovery is open and no other checklist item would change the plan.",
  z.object({}),
  async (_params, state: AgentState) => {
    const open = openDiscoveries(state).map((d) => d.key);
    if (open.length > 0) throw new Error(`Still open: ${open.join(", ")}.`);
    if (state.discoveries.length === 0) throw new Error("Nothing has been discovered yet.");
    return { state: { ...state, isFinished: true } };
  },
);

function coverage(state: AgentState) {
  return Object.fromEntries(
    needingQuestions(state).map((d) => [
      d.key,
      questionTarget(state, d) - questionCount(state, d.key),
    ]),
  );
}

/** Keeps the strongest links to open discoveries and rescales them to total 1. */
function sharesOf(discoveryKeys: Record<string, number>, openKeys: string[]) {
  const links = Object.entries(discoveryKeys)
    .filter(([key]) => openKeys.includes(key))
    .sort(([, a], [, b]) => b - a)
    .slice(0, MAX_KEYS_PER_QUESTION);
  const total = links.reduce((sum, [, share]) => sum + share, 0);
  return Object.fromEntries(links.map(([key, share]) => [key, share / total]));
}

export const saveQuestions = generateTool(
  "save_questions",
  "Save new questions for the client. Returns how many more questions each discovery needs.",
  z.object({ questions: z.array(newQuestionParam).min(1) }),
  async ({ questions: params }, state: AgentState) => {
    const openKeys = openDiscoveries(state).map((d) => d.key);
    // Rejecting a call for one wrong link makes small models resend it unchanged.
    const ignoredKeys = new Set(
      params.flatMap((p) => Object.keys(p.discoveryKeys)).filter((key) => !openKeys.includes(key)),
    );

    let next = state;
    for (const { question, discoveryKeys } of params) {
      const shares = sharesOf(discoveryKeys, openKeys);
      const needed = needingQuestions(next).some((d) => d.key in shares);
      const asked = next.questions.some(
        (q) => q.question.toLowerCase() === question.toLowerCase(),
      );
      if (!needed || asked) continue;
      next = {
        ...next,
        questions: [
          ...next.questions,
          {
            id: `q${next.questions.length + 1}`,
            question,
            discoveryKeys: shares,
            round: next.round,
          },
        ],
      };
    }

    const stillNeeded = coverage(next);
    // Failing here keeps a small model from repeating the same questions forever.
    if (next === state) {
      throw new Error(
        `Nothing saved: these questions were already asked, or cover only discoveries that are not open or have enough. Still needed: ${JSON.stringify(stillNeeded)}`,
      );
    }
    return {
      state: next,
      output: {
        saved: next.questions.length - state.questions.length,
        stillNeeded,
        ...(ignoredKeys.size > 0 && { ignoredKeysNotOpen: [...ignoredKeys] }),
      },
    };
  },
);

/** Human in the loop: the run waits here until the person has answered. */
export function askHumanTool(askHuman: AskHuman) {
  return generateTool(
    "ask_human",
    "Show this round's saved questions to the client and wait for the answers. Call it once every discovery has enough questions.",
    z.object({}),
    async (_params, state: AgentState) => {
      const missing = needingQuestions(state).map((d) => d.key);
      if (missing.length > 0) {
        throw new Error(`Write more questions first for: ${missing.join(", ")}.`);
      }
      const asked = questionsThisRound(state);
      const ids = asked.map((q) => q.id);
      const answers = (await askHuman(asked)).filter(
        (a) => ids.includes(a.questionId) && String(a.answer).trim() !== "",
      );
      const next: AgentState = {
        ...state,
        answers: [...state.answers, ...answers],
        step: "analyzer",
      };
      return {
        state: next,
        output: {
          answers: asked.flatMap(({ id, question }) => {
            const answer = answers.find((a) => a.questionId === id)?.answer;
            return answer === undefined ? [] : [{ questionId: id, question, answer }];
          }),
          skipped: ids.filter((id) => !answers.some((a) => a.questionId === id)),
        },
      };
    },
  );
}

export const conclude = generateTool(
  "conclude",
  "Save one conclusion per open discovery, with the verdict completed or open.",
  z.object({ conclusions: z.array(concludeParam).min(1) }),
  async ({ conclusions: params }, state: AgentState) => {
    const problems = duplicates(params.map((p) => p.discoverykey));
    for (const { discoverykey, questionIds, verdict } of params) {
      const discovery = state.discoveries.find((d) => d.key === discoverykey);
      if (!discovery) {
        problems.push(`"${discoverykey}" is not a saved discovery.`);
      } else if (
        discovery.isCompleted &&
        verdict === "completed" &&
        conclusionFor(state, discoverykey)?.round !== state.round
      ) {
        problems.push(`"${discoverykey}" was already completed. Leave it out, or reopen it.`);
      }
      const unknown = questionIds.filter((id) => !state.questions.some((q) => q.id === id));
      if (unknown.length > 0) problems.push(`Unknown questions: ${unknown.join(", ")}.`);
    }
    failOn(problems);

    const answerTo = new Map(state.answers.map((a) => [a.questionId, String(a.answer)]));
    const updated = params.map(({ discoverykey, questionIds, conclusion, weight }): Conclusion => {
      const answered = questionIds.filter((id) => answerTo.has(id));
      return {
        discoverykey,
        questionIds: answered,
        answers: answered.map((id) => answerTo.get(id)!),
        conclusion,
        weight,
        round: state.round,
      };
    });
    const verdicts = new Map(params.map((p) => [p.discoverykey, p.verdict]));
    const next: AgentState = {
      ...state,
      conclusions: [
        ...state.conclusions.filter((c) => !verdicts.has(c.discoverykey)),
        ...updated,
      ],
      discoveries: state.discoveries.map((d) =>
        verdicts.has(d.key) ? { ...d, isCompleted: verdicts.get(d.key) === "completed" } : d,
      ),
    };

    const stillNeeded = needingConclusion(next).map((d) => d.key);
    if (stillNeeded.length > 0) return { state: next, output: { stillNeeded } };
    const nextRound: AgentState = { ...next, round: next.round + 1, step: "discovery" };
    return { state: nextRound };
  },
);
