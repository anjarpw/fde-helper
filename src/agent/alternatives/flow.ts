// Server only, like the discovery flow.
import type { LLModelWrapper } from "@anjarpw/agentic-persona";
import type { LoopEvent } from "../events";
import { runLoop } from "../loop";
import {
  alternativesRetryTemplate,
  createAlternativesPersonas,
  describeAlternativesStep,
} from "./personas";
import { positiveCases, type ScoredCase } from "./tools";
import {
  type Alternative,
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
  refining?: ScoredCase[],
  round = 1,
): Promise<Outcome> {
  const result = await runLoop({
    model,
    personas: createAlternativesPersonas(brief, targetId, refining),
    problemStatement,
    initialState: state,
    maxLoop: MAX_LOOP,
    isDone,
    roundOf: () => round,
    ownCall: () => null,
    nextStep: describeAlternativesStep(brief, targetId, refining),
    retryTemplate: (s) => alternativesRetryTemplate(s, refining),
    onEvent,
  });
  const done = isDone(result.state);
  const status = result.isStuck ? "stuck" : done ? "completed" : "stopped";
  return { status, state: result.state, reply: result.reply };
}

/** How many times each option may be improved with cases that worked. */
export const MAX_REFINEMENTS = 3;

const patch = (
  state: AlternativesState,
  id: string,
  change: Partial<Alternative>,
): AlternativesState => ({
  ...state,
  alternatives: state.alternatives.map((a) =>
    a.id === id ? { ...a, ...change } : a,
  ),
});

/**
 * The proposer: proposes fresh options, then improves each with the cases that worked and are most
 * like it, at most MAX_REFINEMENTS times, until the model finds that enough. Nothing is assessed.
 * Given a state with options, it goes on improving those that are not final.
 */
export async function runAlternatives(
  options: AlternativesOptions,
): Promise<Outcome> {
  const start: AlternativesState = {
    ...(options.initialState ?? initialAlternativesState),
    step: "proposer",
  };
  let outcome: Outcome =
    start.alternatives.length > 0
      ? { status: "completed", state: start, reply: "" }
      : await run(options, start, "", (s) => s.alternatives.length > 0);
  if (outcome.status !== "completed") return outcome;
  let state = outcome.state;
  for (let round = 1; round <= MAX_REFINEMENTS; round++) {
    for (const { id } of state.alternatives) {
      const option = state.alternatives.find((a) => a.id === id)!;
      if (option.isFinal || (option.revision ?? 0) >= round) continue;
      const cases = await positiveCases(option);
      // Nothing similar enough worked before, so cases can't add to it.
      if (cases.length === 0) {
        state = patch(state, id, { isFinal: true });
        continue;
      }
      outcome = await run(
        options,
        state,
        id,
        (s) =>
          (s.alternatives.find((a) => a.id === id)?.revision ?? 0) >= round,
        cases,
        round + 1,
      );
      // What is done so far is kept, so a later run goes on from there.
      if (outcome.status !== "completed") return outcome;
      state = outcome.state;
      if (round === MAX_REFINEMENTS)
        state = patch(state, id, { isFinal: true });
    }
    if (state.alternatives.every((a) => a.isFinal)) break;
  }
  return { status: "completed", state, reply: outcome.reply };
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
