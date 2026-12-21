import { z } from "zod";

// Discovery state: what we need to find out, the questions that find it out,
// and the client's answers. Kept as plain JSON so it can be stored, sent to
// the model and validated with zod.

const id = z.string().trim().min(1);

export const discoverySchema = z.object({
  discoveryId: id,
  detail: z.string().trim().min(1),
  /** How much this discovery matters to the plan; higher is more important. */
  weight: z.number().min(0),
});

/**
 * Discovery id -> how much one answer to the question informs that discovery.
 * A record rather than a Map, so it survives JSON, zod and state copies.
 */
const discoveryLinks = z
  .record(id, z.number().min(0))
  .refine((links) => Object.keys(links).length > 0, {
    message: "A question must inform at least one discovery",
  });

const questionBase = {
  questionId: id,
  question: z.string().trim().min(1),
  discoveryIds: discoveryLinks,
};

export const questionSchema = z.discriminatedUnion("type", [
  z.object({
    ...questionBase,
    type: z.literal("number"),
    params: z.object({
      unit: z.string().optional(),
      min: z.number().optional(),
      max: z.number().optional(),
    }),
  }),
  z.object({
    ...questionBase,
    type: z.literal("mcq"),
    params: z.object({
      choices: z.array(z.string().trim().min(1)).min(2),
      /** True when the client may pick more than one choice. */
      multiple: z.boolean(),
    }),
  }),
  z.object({
    ...questionBase,
    type: z.literal("string"),
    params: z.object({}),
  }),
]);

export const answerSchema = z.object({
  questionId: id,
  /** Always a string: a number as text, an mcq choice (several joined by "; "), or free text. */
  answer: z.string(),
});

export const discoveryStateSchema = z.object({
  discoveries: z.array(discoverySchema),
  questions: z.array(questionSchema),
  answers: z.array(answerSchema),
});

export type Discovery = z.infer<typeof discoverySchema>;
export type Question = z.infer<typeof questionSchema>;
export type QuestionType = Question["type"];
export type Answer = z.infer<typeof answerSchema>;
export type DiscoveryState = z.infer<typeof discoveryStateSchema>;

export const initialDiscoveryState: DiscoveryState = {
  discoveries: [],
  questions: [],
  answers: [],
};

export const MCQ_SEPARATOR = "; ";

export function answerFor(state: DiscoveryState, questionId: string): Answer | undefined {
  return state.answers.find((a) => a.questionId === questionId);
}

export function questionsFor(state: DiscoveryState, discoveryId: string): Question[] {
  return state.questions.filter((q) => discoveryId in q.discoveryIds);
}

/**
 * Share of a discovery's question weight that has been answered, from 0 to 1.
 * 0 when no question covers it yet.
 */
export function coverage(state: DiscoveryState, discoveryId: string): number {
  let total = 0;
  let answered = 0;
  for (const q of questionsFor(state, discoveryId)) {
    const w = q.discoveryIds[discoveryId] ?? 0;
    total += w;
    if (answerFor(state, q.questionId)) answered += w;
  }
  return total === 0 ? 0 : answered / total;
}

/** Why an answer does not fit its question, or null when it fits. */
export function answerProblem(question: Question, answer: string): string | null {
  switch (question.type) {
    case "number": {
      const value = Number(answer.trim());
      if (answer.trim() === "" || Number.isNaN(value)) return "expected a number";
      const { min, max } = question.params;
      if (min !== undefined && value < min) return `below the minimum of ${min}`;
      if (max !== undefined && value > max) return `above the maximum of ${max}`;
      return null;
    }
    case "mcq": {
      const picked = answer.split(MCQ_SEPARATOR).map((s) => s.trim()).filter(Boolean);
      if (picked.length === 0) return "no choice picked";
      if (!question.params.multiple && picked.length > 1) return "only one choice allowed";
      const unknown = picked.filter((p) => !question.params.choices.includes(p));
      return unknown.length ? `not a listed choice: ${unknown.join(", ")}` : null;
    }
    case "string":
      return answer.trim() === "" ? "empty answer" : null;
  }
}

/** Cross-reference problems the zod schema cannot see. Empty when the state is consistent. */
export function stateProblems(state: DiscoveryState): string[] {
  const problems: string[] = [];
  const dupes = (ids: string[], what: string) => {
    const seen = new Set<string>();
    for (const x of ids) {
      if (seen.has(x)) problems.push(`duplicate ${what} id "${x}"`);
      seen.add(x);
    }
    return seen;
  };
  const discoveryIds = dupes(state.discoveries.map((d) => d.discoveryId), "discovery");
  const questions = new Map(state.questions.map((q) => [q.questionId, q]));
  dupes(state.questions.map((q) => q.questionId), "question");
  dupes(state.answers.map((a) => a.questionId), "answer");

  for (const q of state.questions) {
    for (const d of Object.keys(q.discoveryIds)) {
      if (!discoveryIds.has(d)) problems.push(`question "${q.questionId}" links unknown discovery "${d}"`);
    }
  }
  for (const a of state.answers) {
    const q = questions.get(a.questionId);
    if (!q) {
      problems.push(`answer for unknown question "${a.questionId}"`);
      continue;
    }
    const problem = answerProblem(q, a.answer);
    if (problem) problems.push(`answer to "${a.questionId}": ${problem}`);
  }
  return problems;
}
