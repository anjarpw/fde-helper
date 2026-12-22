import { describe, expect, it } from "vitest";
import type { RunEvent, ToolCallRecord } from "@/agent/events";
import { applyEvent, emptyRunView, summarize } from "./run-view";

const call = (name: string, extra: Partial<ToolCallRecord> = {}): ToolCallRecord => ({
  id: name,
  name,
  args: {},
  status: "success",
  result: undefined,
  ...extra,
});
const finished = (loop: number, ...calls: ToolCallRecord[]): RunEvent => ({
  type: "loopFinished",
  loop,
  calls,
  text: "",
  discoveries: [],
  conclusions: [],
});
const replay = (events: RunEvent[]) =>
  events.reduce((view, event, index) => applyEvent(view, { index, event }), emptyRunView);

describe("applyEvent", () => {
  it("groups loops by persona and keeps the analyzer's handover in its own round", () => {
    const view = replay([
      { type: "loopStarted", loop: 1, round: 1, persona: "analyzer" },
      finished(1, call("conclude")),
      { type: "loopStarted", loop: 2, round: 2, persona: "analyzer" },
      finished(2, call("switch_persona")),
      { type: "loopStarted", loop: 3, round: 2, persona: "discovery" },
    ]);
    expect(view.turns.map((t) => [t.round, t.persona, t.loops.length])).toEqual([
      [1, "analyzer", 2],
      [2, "discovery", 0],
    ]);
  });

  it("shows questions until they are answered or the run ends", () => {
    const asked: RunEvent = { type: "questionsAsked", questions: [] };
    expect(replay([asked]).questions).toEqual([]);
    expect(replay([asked, { type: "answersReceived" }]).questions).toBeNull();
    expect(replay([asked, { type: "runCancelled" }])).toMatchObject({
      questions: null,
      end: { type: "runCancelled" },
    });
  });

  it("skips events that were already applied", () => {
    const view = replay([
      { type: "loopStarted", loop: 1, round: 1, persona: "discovery" },
      finished(1),
    ]);
    expect(applyEvent(view, { index: 1, event: finished(1) })).toBe(view);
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

  it("counts verdicts", () => {
    const conclusions = [{ verdict: "completed" }, { verdict: "open" }, { verdict: "open" }];
    expect(summarize([call("conclude", { args: { conclusions } })])).toBe(
      "1 completed, 2 still open",
    );
  });

  it("survives arguments of the wrong shape", () => {
    expect(summarize([call("conclude", { args: "nonsense" })])).toBe("");
  });
});
