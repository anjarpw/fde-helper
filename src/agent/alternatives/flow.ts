// Server only, like the discovery flow.
import type { LLModelWrapper } from "@anjarpw/agentic-persona";
import type { LoopEvent } from "../events";
import { runLoop } from "../loop";
import {
  alternativesRetryTemplate,
  createAlternativesPersonas,
  describeAlternativesStep,
} from "./personas";
import {
  initialAlternativesState,
  type AlternativesState,
  type Brief,
} from "./state";

// Propose, assess at most four, compare, and a handover between each.
const MAX_LOOP = 40;

export type AlternativesOptions = {
  model: LLModelWrapper;
  problemStatement: string;
  brief: Brief;
  /** Where to continue. The run keeps nothing itself, so the caller has to store the state. */
  initialState?: AlternativesState;
  onEvent?: (event: LoopEvent<AlternativesState>) => void;
};

/** "stopped": the model kept answering in words. "stuck": it kept making calls that failed. */
export type AlternativesStatus = "completed" | "stopped" | "stuck";

export async function runAlternatives({
  model,
  problemStatement,
  brief,
  initialState = initialAlternativesState,
  onEvent,
}: AlternativesOptions): Promise<{
  status: AlternativesStatus;
  state: AlternativesState;
  reply: string;
}> {
  const result = await runLoop({
    model,
    personas: createAlternativesPersonas(brief),
    problemStatement,
    initialState,
    maxLoop: MAX_LOOP,
    isDone: (state) => state.isFinished,
    roundOf: () => 1,
    ownCall: () => null,
    nextStep: describeAlternativesStep(brief),
    retryTemplate: alternativesRetryTemplate,
    onEvent,
  });
  const { state, reply } = result;
  const status = result.isStuck
    ? "stuck"
    : state.isFinished
      ? "completed"
      : "stopped";
  return { status, state, reply };
}
