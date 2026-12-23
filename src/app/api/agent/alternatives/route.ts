import { z } from "zod";
import {
  runAlternatives,
  runAssessment,
  runComparison,
} from "@/agent/alternatives/flow";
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
  /** propose: ideas from similar cases. assess: one option. compare: the assessed options. */
  mode: z.enum(["propose", "assess", "compare"]).default("propose"),
  /** The option to assess, in mode "assess". */
  alternativeId: z.string().optional(),
});

/** Proposes, assesses one, or compares the options for a finished discovery, and streams every step. */
export async function POST(request: Request) {
  const body = await readJson(request, alternativesRequest);
  if ("response" in body) return body.response;
  const {
    model,
    connection,
    problemStatement,
    discovery,
    limits,
    state,
    mode,
    alternativeId,
  } = body.data;
  if (discovery.conclusions.length === 0) {
    return Response.json(
      { error: "This discovery has no conclusions yet." },
      { status: 400 },
    );
  }

  if (
    mode === "assess" &&
    !state.alternatives.some((a) => a.id === alternativeId)
  ) {
    return Response.json(
      { error: "Choose an option to assess." },
      { status: 400 },
    );
  }
  if (
    mode === "compare" &&
    state.alternatives.filter((a) => a.assessment).length < 2
  ) {
    return Response.json(
      { error: "Assess at least two options first." },
      { status: 400 },
    );
  }

  return streamRun<AlternativesEvent>(
    { model, connection },
    async (llm, send) => {
      const options = {
        model: llm,
        problemStatement,
        brief: {
          discoveries: discovery.discoveries,
          conclusions: discovery.conclusions,
          limits,
        },
        initialState: state,
        onEvent: send,
      };
      const { status, reply } =
        mode === "assess"
          ? await runAssessment({ ...options, alternativeId: alternativeId! })
          : mode === "compare"
            ? await runComparison(options)
            : await runAlternatives(options);
      return { type: "runEnded", status, reply };
    },
    (error) => ({ type: "runFailed", error }),
  );
}
