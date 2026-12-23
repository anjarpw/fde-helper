import { z } from "zod";
import {
  DURATIONS,
  LEVELS,
  REVERSIBILITIES,
  STAKEHOLDER_ROLES,
  type AlternativesState,
  type Limits,
} from "./state";

// The browser stores the state and sends it back, so the server checks it on every request.

export const limitsSchema: z.ZodType<Limits> = z.object({
  budget: z.string(),
  deadline: z.string(),
  mustKeep: z.string(),
  rules: z.string(),
  other: z.string(),
});

const level = z.enum(LEVELS);
const caseRef = z.object({
  caseId: z.string(),
  title: z.string(),
  note: z.string(),
  score: z.number().optional(),
});

export const alternativesStateSchema: z.ZodType<AlternativesState> = z.object({
  step: z.enum(["proposer", "assessor", "comparer"]),
  isFinished: z.boolean(),
  alternatives: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      approach: z.string(),
      isBaseline: z.boolean(),
      addresses: z.array(
        z.object({ discoveryKey: z.string(), how: z.string() }),
      ),
      inspiredBy: z.array(caseRef).optional(),
      revision: z.number().optional(),
      isFinal: z.boolean().optional(),
      assessment: z
        .object({
          fixesRootCause: z.boolean(),
          benefit: z.object({
            level,
            metric: z.string(),
            description: z.string(),
          }),
          cost: z.object({ build: level, run: level, description: z.string() }),
          time: z.object({
            firstValue: z.enum(DURATIONS),
            fullDeployment: z.enum(DURATIONS),
          }),
          stakeholders: z.array(
            z.object({
              who: z.string(),
              role: z.enum(STAKEHOLDER_ROLES),
              change: z.string(),
            }),
          ),
          risks: z.array(
            z.object({
              risk: z.string(),
              likelihood: level,
              mitigation: z.string(),
              failedCase: caseRef.optional(),
            }),
          ),
          assumptions: z.array(z.string()),
          reversibility: z.enum(REVERSIBILITIES),
        })
        .optional(),
      tradeOffs: z.array(z.string()).optional(),
    }),
  ),
});
