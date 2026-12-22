// What a run reports to the page. The browser imports this too, so import only types here.
import type { Conclusion, Discovery, PersonaName, Question } from "./state";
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
      discoveries: Discovery[];
      conclusions: Conclusion[];
    };

export type RunEvent =
  | { type: "runStarted"; problemStatement: string; model: string }
  | LoopEvent
  | { type: "questionsAsked"; questions: Question[] }
  | { type: "answersReceived" }
  | { type: "runFinished"; status: AgentStatus; reply: string }
  | { type: "runFailed"; error: string }
  | { type: "runCancelled" };

export function isFinalEvent(event: RunEvent): boolean {
  return ["runFinished", "runFailed", "runCancelled"].includes(event.type);
}
