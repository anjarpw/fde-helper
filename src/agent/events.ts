// What a run reports to the page. The browser imports this too, so import only types here.
import type { AgentState, PersonaName } from "./state";
import type { AgentStatus } from "./flow";

export type ToolCallRecord = {
  id: string;
  name: string;
  args: unknown;
  status: "success" | "failed";
  /** The tool's output, or the error message of a failed call. */
  result: unknown;
};

/** Reported by the agent loop itself. */
export type LoopEvent =
  | { type: "loopStarted"; loop: number; round: number; persona: PersonaName }
  | {
      type: "loopFinished";
      loop: number;
      calls: ToolCallRecord[];
      /** What the model said in words, usually empty. */
      text: string;
      /** The state after this loop. */
      state: AgentState;
    };

/** What the server streams while it works on a run. The last event is one of the last two. */
export type RunEvent =
  | LoopEvent
  | { type: "runEnded"; status: AgentStatus; reply: string }
  | { type: "runFailed"; error: string };
