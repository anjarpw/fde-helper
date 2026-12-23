import { generateTool } from "@anjarpw/agentic-persona";
import { z } from "zod";
import {
  conclusionFor,
  allOpenDiscoveries,
  needingConclusion,
  openDiscoveries,
  questionCount,
  questionsThisRound,
  type AgentState,
  type Answer,
  type ConcludeParam,
  type Conclusion,
  type Discovery,
  type NewQuestionParam,
  type Question,
  type UpsertDiscoveryParam,
} from "./state";

/** Shows the questions to a person. Resolves with the answers, leaving skipped questions out. */
export type AskHuman = (questions: Question[]) => Promise<Answer[]>;

const MAX_KEYS_PER_QUESTION = 4;
const MAX_QUESTIONS_PER_DISCOVERY = 5;
/** For a new discovery that the model sent without a weight. */
const DEFAULT_WEIGHT = 0.5;

const text = z.string().trim().min(1);

/** Repeated in the tool, its error and the next step, as small models tend to send only keys. */
export const NEW_DISCOVERY_SHAPE =
  'Every new discovery needs all three fields: {"key": a checklist key, "description": one sentence saying what to find out about this problem, "weight": a number from 0 to 1}.';

// Fields are optional only for open discoveries, which the schema can't express.
const upsertDiscoveryParam: z.ZodType<UpsertDiscoveryParam> = z.object({
  key: text.describe(
    "A checklist key, exactly as written in backticks in the checklist",
  ),
  description: text
    .optional()
    .describe(
      "What to find out, as one sentence about this problem that starts with a verb. Required for a new discovery",
    ),
  weight: z
    .number()
    .min(0)
    .max(1)
    .optional()
    .describe(
      "How important it is to find out now, from 0 to 1. Required for a new discovery",
    ),
});

const newQuestionParam: z.ZodType<NewQuestionParam> = z.object({
  question: text.describe(
    "One open question to ask the client, in one sentence",
  ),
  discoveryKeys: z
    .record(z.string(), z.number().positive())
    .describe(
      'The open discoveries this question informs, 1 to 4 of them. Each key maps to its share of the question, totalling 1, such as {"metric": 0.7, "volume": 0.3}',
    ),
});

const concludeParam: z.ZodType<ConcludeParam> = z.object({
  discoverykey: text.describe("The key of the open discovery"),
  questionIds: z
    .array(z.string())
    .describe(
      'Ids of the questions whose answers support the conclusion, such as ["q1", "q4"]',
    ),
  conclusion: text.describe(
    "What the answers say, then what is still missing, in one to three sentences. Only facts from the answers",
  ),
  weight: z
    .enum(["high", "medium", "low"])
    .describe("How certain the conclusion is"),
  verdict: z
    .enum(["completed", "open"])
    .describe("completed when nothing more needs to be asked, otherwise open"),
});

/**
 * Why parts of a call were left out, by key. Rejecting a whole call for one bad part
 * makes small models resend it unchanged, so the tools keep what they can use.
 */
type Ignored = Record<string, string>;

const reportIgnored = (ignored: Ignored) =>
  Object.keys(ignored).length > 0 ? { ignored } : {};

export function upsertDiscoveries(knownKeys: string[], picksPerRound: number) {
  return generateTool(
    "upsert_discoveries",
    `Save the discoveries of this round, all in one call. ${NEW_DISCOVERY_SHAPE} Only a discovery that is already open may leave out the fields that stay the same.`,
    z.object({
      discoveries: z
        .array(upsertDiscoveryParam)
        .min(1)
        .describe("One object per discovery, not just the keys"),
    }),
    async ({ discoveries: params }, state: AgentState) => {
      const saved = new Map(state.discoveries.map((d) => [d.key, d]));
      const added = new Map<string, Discovery>();
      const picked = new Set<string>();
      const withoutWeight = new Set<string>();
      const ignored: Ignored = {};

      for (const { key, description, weight } of params) {
        const existing = saved.get(key) ?? added.get(key);
        if (!knownKeys.includes(key)) {
          ignored[key] = "not a checklist key";
          continue;
        }
        if (existing?.isCompleted) {
          ignored[key] = "already completed";
          continue;
        }
        const goal = description ?? existing?.description;
        if (goal === undefined) {
          ignored[key] = "new, but without description";
          continue;
        }
        if (weight === undefined && !existing) withoutWeight.add(key);
        (saved.has(key) ? saved : added).set(key, {
          key,
          description: goal,
          weight: weight ?? existing?.weight ?? DEFAULT_WEIGHT,
          isCompleted: false,
        });
        picked.add(key);
      }

      // Open discoveries always stay, so the most important new ones get the places left.
      const places = Math.max(
        0,
        picksPerRound - allOpenDiscoveries(state).length,
      );
      const byWeight = [...added.values()].sort((a, b) => b.weight - a.weight);
      for (const { key } of byWeight.slice(places)) {
        ignored[key] = `over the limit of ${picksPerRound} open discoveries`;
        picked.delete(key);
      }

      if (picked.size === 0) {
        const usable = knownKeys.filter((key) => !saved.get(key)?.isCompleted);
        throw new Error(
          [
            `Nothing saved: ${JSON.stringify(ignored)}.`,
            `Use only these keys: ${usable.join(", ")}.`,
            NEW_DISCOVERY_SHAPE,
          ].join(" "),
        );
      }
      const next: AgentState = {
        ...state,
        discoveries: [...saved.values(), ...byWeight.slice(0, places)],
        step: "questionaire",
      };
      const defaulted = [...withoutWeight].filter((key) => picked.has(key));
      return {
        state: next,
        output: {
          picked: [...picked],
          ...(defaulted.length > 0 && {
            missingWeightSetTo: { weight: DEFAULT_WEIGHT, keys: defaulted },
          }),
          ...reportIgnored(ignored),
        },
      };
    },
  );
}

export const finishDiscovery = generateTool(
  "finish_discovery",
  "End discovery. Only when no discovery is open and no other checklist item would change the plan.",
  z.object({}),
  async (_params, state: AgentState) => {
    const open = allOpenDiscoveries(state).map((d) => d.key);
    if (open.length > 0) throw new Error(`Still open: ${open.join(", ")}.`);
    if (state.discoveries.length === 0)
      throw new Error("Nothing has been discovered yet.");
    return { state: { ...state, isFinished: true } };
  },
);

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
  "Save all questions of this round in one call. Call ask_human right after it.",
  z.object({
    questions: z
      .array(newQuestionParam)
      .min(1)
      .describe(
        "Every question of this round, for all open discoveries together",
      ),
  }),
  async ({ questions: params }, state: AgentState) => {
    const openKeys = openDiscoveries(state).map((d) => d.key);
    const ignoredKeys = new Set(
      params
        .flatMap((p) => Object.keys(p.discoveryKeys))
        .filter((key) => !openKeys.includes(key)),
    );

    let next = state;
    const skipped: { question: string; reason: string }[] = [];
    for (const { question, discoveryKeys } of params) {
      const shares = sharesOf(discoveryKeys, openKeys);
      const asked = next.questions.some(
        (q) => q.question.toLowerCase() === question.toLowerCase(),
      );
      if (asked) {
        skipped.push({ question, reason: "already asked" });
        continue;
      }
      if (Object.keys(shares).length === 0) {
        skipped.push({ question, reason: "links no open discovery" });
        continue;
      }
      const counts = Object.keys(shares).map((key) => questionCount(next, key));
      if (counts.every((count) => count >= MAX_QUESTIONS_PER_DISCOVERY)) {
        skipped.push({
          question,
          reason: "its discoveries already have enough questions",
        });
        continue;
      }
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

    // Tells the model why nothing was saved. With anything saved, the round goes on to the person.
    if (next === state) {
      throw new Error(
        `Nothing saved: ${JSON.stringify(skipped)}. Open discoveries: ${openKeys.join(", ")}.`,
      );
    }
    const notCovered = openKeys.filter((key) => questionCount(next, key) === 0);
    return {
      state: next,
      output: {
        saved: next.questions.length - state.questions.length,
        ...(skipped.length > 0 && { skipped }),
        ...(notCovered.length > 0 && { notCovered }),
        ...(ignoredKeys.size > 0 && { ignoredKeysNotOpen: [...ignoredKeys] }),
      },
    };
  },
);

/** Human in the loop: the run waits here until the person has answered. */
export function askHumanTool(askHuman: AskHuman) {
  return generateTool(
    "ask_human",
    "Show this round's saved questions to the client and wait for the answers. Call it right after save_questions.",
    z.object({}),
    async (_params, state: AgentState) => {
      const asked = questionsThisRound(state);
      if (asked.length === 0) throw new Error("Call save_questions first.");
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
            return answer === undefined
              ? []
              : [{ questionId: id, question, answer }];
          }),
          skipped: ids.filter(
            (id) => !answers.some((a) => a.questionId === id),
          ),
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
    const ignored: Ignored = {};
    const accepted = new Map<string, ConcludeParam>();
    for (const param of params) {
      const key = param.discoverykey;
      const discovery = state.discoveries.find((d) => d.key === key);
      if (!discovery) {
        ignored[key] = "not a saved discovery";
      } else if (
        discovery.isCompleted &&
        param.verdict === "completed" &&
        conclusionFor(state, key)?.round !== state.round
      ) {
        ignored[key] = "already completed in an earlier round";
      } else {
        accepted.set(key, param);
      }
    }
    if (accepted.size === 0) {
      const needed = needingConclusion(state).map((d) => d.key);
      throw new Error(
        `Nothing saved: ${JSON.stringify(ignored)}. Conclude these: ${needed.join(", ")}.`,
      );
    }

    const answerTo = new Map(
      state.answers.map((a) => [a.questionId, String(a.answer)]),
    );
    const updated = [...accepted.values()].map((param): Conclusion => {
      const { discoverykey, questionIds, conclusion, weight } = param;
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
    const next: AgentState = {
      ...state,
      conclusions: [
        ...state.conclusions.filter((c) => !accepted.has(c.discoverykey)),
        ...updated,
      ],
      discoveries: state.discoveries.map((d) =>
        accepted.has(d.key)
          ? { ...d, isCompleted: accepted.get(d.key)?.verdict === "completed" }
          : d,
      ),
    };

    const stillNeeded = needingConclusion(next).map((d) => d.key);
    const output = {
      concluded: [...accepted.keys()],
      ...(stillNeeded.length > 0 && { stillNeeded }),
      ...reportIgnored(ignored),
    };
    if (stillNeeded.length > 0) return { state: next, output };
    // A focused run is one round long: the focus ends once its discovery is concluded.
    const nextRound: AgentState = {
      ...next,
      round: next.round + 1,
      step: "discovery",
      focusKey: undefined,
    };
    return { state: nextRound, output };
  },
);
