import type { LLModelWrapper } from "@anjarpw/agentic-persona";
import type { LoopEvent, RunEndStatus } from "./events";
import { runLoop } from "./loop";
import {
  createPersonas,
  describeNextStep,
  ownCall,
  retryTemplate,
} from "./personas";
import {
  initialState as emptyState,
  questionsThisRound,
  type AgentState,
  type Answer,
} from "./state";

const LOOPS_PER_ROUND = 25;

export type AgentOptions = {
  model: LLModelWrapper;
  problemStatement: string;
  /** Stops after this many rounds, even with discoveries still open. */
  maxRounds?: number;
  picksPerRound?: number;
  /** Called when a loop starts and when its tools have run, with the state after it. */
  onEvent?: (event: LoopEvent<AgentState>) => void;
  /** Where to continue. The run keeps nothing itself, so the caller has to store the state. */
  initialState?: AgentState;
  /** The answers to the questions in `initialState`, when it stopped to wait for them. */
  answers?: Answer[];
};

export type AgentStatus = RunEndStatus;

export type AgentResult = {
  status: AgentStatus;
  state: AgentState;
  /** The model's last answer in words, or the last error when it got stuck. */
  reply: string;
};

/**
 * Repeats pick, ask, answer and conclude until discovery is complete or the rounds run out.
 * Returns early with "waiting" whenever the person has to answer.
 */
export async function runAgent({
  model,
  problemStatement,
  maxRounds = 5,
  picksPerRound = 8,
  onEvent,
  initialState = emptyState,
  answers,
}: AgentOptions): Promise<AgentResult> {
  let unusedAnswers = answers ?? null;
  const personas = createPersonas(async () => {
    const given = unusedAnswers ?? [];
    unusedAnswers = null;
    return given;
  }, picksPerRound);

  const statusOf = (state: AgentState): AgentStatus => {
    if (state.isFinished) return "completed";
    if (state.round > maxRounds) return "roundLimit";
    const hasQuestions =
      state.step === "questionaire" && questionsThisRound(state).length > 0;
    return hasQuestions && unusedAnswers === null ? "waiting" : "stopped";
  };
  const isDone = (state: AgentState) => statusOf(state) !== "stopped";

  const result = await runLoop({
    model,
    personas,
    problemStatement,
    initialState,
    maxLoop: LOOPS_PER_ROUND * maxRounds,
    isDone,
    roundOf: (state) => state.round,
    ownCall,
    nextStep: describeNextStep,
    retryTemplate,
    // The run first has to stop for the answers. The app makes this call with them.
    appOnlyTools: ["ask_human"],
    onEvent,
  });
  const { state, reply } = result;
  return { status: result.isStuck ? "stuck" : statusOf(state), state, reply };
}
