// The file that discoveries are exported to and imported from.
import { z } from "zod";
import {
  alternativesStateSchema,
  limitsSchema,
} from "@/agent/alternatives/state-schema";
import { agentStateSchema } from "@/agent/state-schema";
import type { SavedRun } from "./run-store";

const FORMAT = "fde-helper-discoveries";
const VERSION = 1;

const turnSchema = z.object({
  id: z.number(),
  round: z.number(),
  persona: z.enum([
    "discovery",
    "questionaire",
    "analyzer",
    "proposer",
    "assessor",
    "comparer",
  ]),
  loops: z.array(
    z.object({
      calls: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          args: z.unknown(),
          status: z.enum(["success", "failed"]),
          result: z.unknown(),
        }),
      ),
      text: z.string(),
    }),
  ),
});

const alternativesRunSchema = z.object({
  createdAt: z.number(),
  status: z.enum([
    "running",
    "paused",
    "failed",
    "completed",
    "stopped",
    "stuck",
  ]),
  message: z.string(),
  limits: limitsSchema,
  state: alternativesStateSchema,
  turns: z.array(turnSchema),
});

const savedRunSchema: z.ZodType<SavedRun> = z.object({
  id: z.string().min(1),
  createdAt: z.number(),
  problemStatement: z.string(),
  maxRounds: z.number().int().min(1),
  picksPerRound: z.number().int().min(1),
  status: z.enum([
    "running",
    "waiting",
    "paused",
    "completed",
    "roundLimit",
    "stopped",
    "stuck",
    "failed",
  ]),
  message: z.string(),
  state: agentStateSchema,
  turns: z.array(turnSchema),
  drafts: z.record(z.string(), z.string()),
  alternatives: alternativesRunSchema.optional(),
});

const runFileSchema = z.object({
  format: z.literal(FORMAT, {
    error: "This is not a file exported from FDE Helper.",
  }),
  version: z.literal(VERSION, {
    error: "This file was made by a newer version of FDE Helper.",
  }),
  runs: z.array(savedRunSchema),
});

export function toRunFile(runs: SavedRun[]): string {
  const file = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    runs,
  };
  return JSON.stringify(file, null, 2);
}

/** The runs in an exported file. Throws an error that can be shown when the file is wrong. */
export function fromRunFile(text: string): SavedRun[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("This file is not JSON.");
  }
  const parsed = runFileSchema.safeParse(json);
  if (parsed.success) return parsed.data.runs;
  const [issue] = parsed.error.issues;
  if (issue.path[0] !== "runs") throw new Error(issue.message);
  throw new Error(
    `Discovery ${Number(issue.path[1]) + 1} in this file is damaged or incomplete.`,
  );
}
