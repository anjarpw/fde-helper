import { z } from "zod";
import type { RunEvent } from "@/agent/events";
import { runAgent } from "@/agent/flow";
import { agentStateSchema, answerSchema } from "@/agent/state-schema";
import { modelRequest, streamRun } from "@/lib/agent-stream";
import { readJson } from "@/lib/api";

const runRequest = z.object({
  problemStatement: z.string().trim().min(1, "Describe the problem first."),
  maxRounds: z.number().int().min(1).max(10),
  picksPerRound: z.number().int().min(1).max(15),
  ...modelRequest,
  state: agentStateSchema,
  /** Given when the state was waiting for them. Skipped questions have an empty answer. */
  answers: z.array(answerSchema).optional(),
});

/** Works on a discovery until it ends or needs the person, and streams every step. */
export async function POST(request: Request) {
  const body = await readJson(request, runRequest);
  if ("response" in body) return body.response;
  const { model, connection, state, ...options } = body.data;

  return streamRun<RunEvent>(
    { model, connection },
    async (llm, send) => {
      const { status, reply } = await runAgent({
        ...options,
        model: llm,
        initialState: state,
        onEvent: send,
      });
      return { type: "runEnded", status, reply };
    },
    (error) => ({ type: "runFailed", error }),
  );
}
