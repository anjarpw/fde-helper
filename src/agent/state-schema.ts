import { z } from "zod";
import type { AgentState, Answer } from "./state";

// The browser stores the state and sends it back, so the server checks it on every request.

const weights = z.record(z.string(), z.number());
const round = z.number().int().min(1);

export const answerSchema: z.ZodType<Answer> = z.object({
  questionId: z.string(),
  answer: z.union([z.string(), z.number()]),
});

export const agentStateSchema: z.ZodType<AgentState> = z.object({
  discoveries: z.array(
    z.object({
      key: z.string(),
      description: z.string(),
      weight: z.number(),
      isCompleted: z.boolean(),
    }),
  ),
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      discoveryKeys: weights,
      round,
    }),
  ),
  answers: z.array(answerSchema),
  conclusions: z.array(
    z.object({
      discoverykey: z.string(),
      questionIds: z.array(z.string()),
      answers: z.array(z.string()),
      conclusion: z.string(),
      weight: z.enum(["high", "medium", "low"]),
      round,
    }),
  ),
  round,
  step: z.enum(["discovery", "questionaire", "analyzer"]),
  isFinished: z.boolean(),
  focusKey: z.string().optional(),
});
