import { z } from "zod";
import { runAlternatives } from "@/agent/alternatives/flow";
import {
  alternativesStateSchema,
  limitsSchema,
} from "@/agent/alternatives/state-schema";
import type { AlternativesEvent } from "@/agent/events";
import { agentStateSchema } from "@/agent/state-schema";
import { modelRequest, streamRun } from "@/lib/agent-stream";
import { readJson } from "@/lib/api";

const alternativesRequest = z.object({
  problemStatement: z.string().trim().min(1, "Describe the problem first."),
  /** The finished discovery that the options are based on. */
  discovery: agentStateSchema,
  limits: limitsSchema,
  ...modelRequest,
  state: alternativesStateSchema,
});

/** Proposes, assesses and compares the options for a finished discovery, and streams every step. */
export async function POST(request: Request) {
  const body = await readJson(request, alternativesRequest);
  if ("response" in body) return body.response;
  const { model, connection, problemStatement, discovery, limits, state } =
    body.data;
  if (discovery.conclusions.length === 0) {
    return Response.json(
      { error: "This discovery has no conclusions yet." },
      { status: 400 },
    );
  }

  return streamRun<AlternativesEvent>(
    { model, connection },
    async (llm, send) => {
      const { status, reply } = await runAlternatives({
        model: llm,
        problemStatement,
        brief: {
          discoveries: discovery.discoveries,
          conclusions: discovery.conclusions,
          limits,
        },
        initialState: state,
        onEvent: send,
      });
      return { type: "runEnded", status, reply };
    },
    (error) => ({ type: "runFailed", error }),
  );
}
