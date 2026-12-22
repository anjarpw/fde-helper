import { describe, expect, it } from "vitest";
import type { LoopEvent, ToolCallRecord } from "@/agent/events";
import { initialState } from "@/agent/state";
import { addEvent, summarize, type Turn } from "./run-view";

const call = (name: string, extra: Partial<ToolCallRecord> = {}): ToolCallRecord => ({
  id: name,
  name,
  args: {},
  status: "success",
  result: undefined,
  ...extra,
});
const finished = (loop: number, ...calls: ToolCallRecord[]): LoopEvent => ({
  type: "loopFinished",
  loop,
  calls,
  text: "",
  state: initialState,
});

describe("addEvent", () => {
  it("groups loops by persona and keeps the analyzer's handover in its own round", () => {
    const events: LoopEvent[] = [
      { type: "loopStarted", loop: 1, round: 1, persona: "analyzer" },
      finished(1, call("conclude")),
      { type: "loopStarted", loop: 2, round: 2, persona: "analyzer" },
      finished(2, call("switch_persona")),
      // A continued run counts its loops from 1 again.
      { type: "loopStarted", loop: 1, round: 2, persona: "discovery" },
    ];
    const turns = events.reduce<Turn[]>(addEvent, []);
    expect(turns.map((t) => [t.id, t.round, t.persona, t.loops.length])).toEqual([
      [1, 1, "analyzer", 2],
      [2, 2, "discovery", 0],
    ]);
  });
});

describe("summarize", () => {
  it("adds up what the calls did", () => {
    expect(
      summarize([
        call("save_questions", { result: { saved: 5 } }),
        call("save_questions", { status: "failed", result: "Nothing saved" }),
        call("save_questions", { result: { saved: 1 } }),
        call("ask_human", { result: { answers: [{}, {}], skipped: ["q3"] } }),
        call("switch_persona"),
      ]),
    ).toBe("6 questions saved, 2 answered, 1 skipped, 1 failed");
  });

  it("counts only what the tool accepted", () => {
    const conclusions = [
      { discoverykey: "a", verdict: "completed" },
      { discoverykey: "b", verdict: "open" },
      { discoverykey: "nope", verdict: "open" },
    ];
    expect(
      summarize([
        call("upsert_discoveries", { result: { picked: ["a", "b"], ignored: { nope: "x" } } }),
        call("conclude", { args: { conclusions }, result: { concluded: ["a", "b"] } }),
      ]),
    ).toBe("2 discoveries picked, 1 completed, 1 still open");
  });

  it("survives arguments of the wrong shape", () => {
    expect(summarize([call("conclude", { args: "nonsense" })])).toBe("");
  });
});
