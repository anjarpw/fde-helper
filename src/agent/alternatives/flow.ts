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
  assessed,
  initialAlternativesState,
  needingTradeOffs,
  type AlternativesState,
  type Brief,
} from "./state";

// Each run is one agentic loop: a few searches and the proposal, one assessment, or the comparison,
// with a handover or two between them.
const MAX_LOOP = 20;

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

type Outcome = {
  status: AlternativesStatus;
  state: AlternativesState;
  reply: string;
};

async function run(
  { model, problemStatement, brief, onEvent }: AlternativesOptions,
  state: AlternativesState,
  targetId: string,
  isDone: (state: AlternativesState) => boolean,
): Promise<Outcome> {
  const result = await runLoop({
    model,
    personas: createAlternativesPersonas(brief, targetId),
    problemStatement,
    initialState: state,
    maxLoop: MAX_LOOP,
    isDone,
    roundOf: () => 1,
    ownCall: () => null,
    nextStep: describeAlternativesStep(brief, targetId),
    retryTemplate: alternativesRetryTemplate,
    onEvent,
  });
  const done = isDone(result.state);
  const status = result.isStuck ? "stuck" : done ? "completed" : "stopped";
  return { status, state: result.state, reply: result.reply };
}

/** The proposer: looks for similar cases, then proposes the options. Nothing is assessed. */
export function runAlternatives(options: AlternativesOptions) {
  return run(
    options,
    { ...(options.initialState ?? initialAlternativesState), step: "proposer" },
    "",
    (state) => state.alternatives.length > 0,
  );
}

/** The assessor: checks one option, when asked to. */
export function runAssessment(
  options: AlternativesOptions & { alternativeId: string },
) {
  const { alternativeId } = options;
  const state = options.initialState ?? initialAlternativesState;
  if (!state.alternatives.some((a) => a.id === alternativeId)) {
    throw new Error(`There is no option ${alternativeId}.`);
  }
  return run(
    options,
    {
      ...state,
      step: "assessor",
      // Asking again means a new assessment, so the old one doesn't count as done.
      alternatives: state.alternatives.map((a) =>
        a.id === alternativeId ? { ...a, assessment: undefined } : a,
      ),
    },
    alternativeId,
    (s) => s.alternatives.some((a) => a.id === alternativeId && a.assessment),
  );
}

/** The comparer: weighs the assessed options against each other, from scratch. */
export function runComparison(options: AlternativesOptions) {
  const state = options.initialState ?? initialAlternativesState;
  if (assessed(state).length < 2) {
    throw new Error("Assess at least two options before comparing them.");
  }
  // What an option gives up depends on the others, so earlier trade-offs are dropped.
  const fresh: AlternativesState = {
    ...state,
    step: "comparer",
    isFinished: false,
    alternatives: state.alternatives.map((a) => ({
      ...a,
      tradeOffs: undefined,
    })),
  };
  return run(options, fresh, "", (s) => needingTradeOffs(s).length === 0);
}
