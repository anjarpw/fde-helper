// What a run reports to the page. The browser imports this too, so import only types here.
import type { AlternativesPersona, AlternativesState } from "./alternatives/state";
import type { AgentState, PersonaName } from "./state";

export type ToolCallRecord = {
  id: string;
  name: string;
  args: unknown;
  status: "success" | "failed";
  /** The tool's output, or the error message of a failed call. */
  result: unknown;
};

export type AnyPersona = PersonaName | AlternativesPersona;

/** Reported by the agent loop itself. */
export type LoopEvent<S = AgentState> =
  | { type: "loopStarted"; loop: number; round: number; persona: AnyPersona }
  | {
      type: "loopFinished";
      loop: number;
      calls: ToolCallRecord[];
      /** What the model said in words, usually empty. */
      text: string;
      /** The state after this loop. */
      state: S;
    };

/**
 * What the server streams while it works on a run. The last event is one of the last two.
 * "waiting": the person has to answer. "stopped": the model kept answering in words.
 * "stuck": it kept making calls that failed.
 */
export type RunEvent<S = AgentState> =
  | LoopEvent<S>
  | { type: "runEnded"; status: RunEndStatus; reply: string }
  | { type: "runFailed"; error: string };

export type RunEndStatus = "waiting" | "completed" | "roundLimit" | "stopped" | "stuck";

/** What the server streams while it works on the alternatives. */
export type AlternativesEvent =
  | LoopEvent<AlternativesState>
  | { type: "runEnded"; status: "completed" | "stopped" | "stuck"; reply: string }
  | { type: "runFailed"; error: string };
