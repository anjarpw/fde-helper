import { describe, expect, it, vi } from "vitest";
import type { LLModelWrapper, ToolCall } from "@anjarpw/agentic-persona";
import type { RunEvent } from "./events";
import { cancelRun, startRun, submitAnswers, subscribe } from "./runs";

/** Picks `metric`, writes three questions, asks, and then never answers again. */
function modelUntilAnalyzer(): LLModelWrapper {
  let questions = 0;
  const respond = (nextStep: string): Omit<ToolCall, "id" | "role"> | null => {
    const handover = nextStep.match(/switch_persona with (\w+)/);
    if (handover) return { name: "switch_persona", args: { persona: handover[1] } };
    if (nextStep.includes("upsert_discoveries")) {
      const discoveries = [{ key: "metric", description: "Find the metric", weight: 0.3 }];
      return { name: "upsert_discoveries", args: { discoveries } };
    }
    if (nextStep.includes("save_questions")) {
      const question = { question: `Question ${++questions}?`, discoveryKeys: { metric: 1 } };
      return { name: "save_questions", args: { questions: [question] } };
    }
    return nextStep.includes("ask_human") ? { name: "ask_human", args: {} } : null;
  };
  return {
    invoke: async (messages) => {
      const last = messages.at(-1);
      const call = respond(last && "content" in last ? last.content : "");
      if (!call) return new Promise(() => {});
      return {
        role: "assistant",
        content: "",
        toolCalls: [{ ...call, id: crypto.randomUUID(), role: "assistant" }],
        id: "",
        persona: "",
        loop: 0,
      };
    },
  };
}

function start() {
  const events: RunEvent[] = [];
  const id = startRun({
    createModel: modelUntilAnalyzer,
    modelName: "scripted",
    problemStatement: "Long waits",
    maxRounds: 1,
    picksPerRound: 1,
  });
  subscribe(id, 0, (event) => events.push(event));
  const until = (type: RunEvent["type"]) =>
    vi.waitFor(() => expect(events.map((e) => e.type)).toContain(type));
  return { id, events, until };
}

const answers = ["q1", "q2", "q3"].map((questionId) => ({ questionId, answer: "Two minutes" }));

describe("runs", () => {
  it("waits for the answers and returns them as the result of ask_human", async () => {
    const { id, events, until } = start();
    await until("questionsAsked");
    expect(submitAnswers(id, [{ questionId: "q9", answer: "stray" }])).toBe("notWaiting");
    expect(submitAnswers(id, [...answers.slice(0, 2), { questionId: "q3", answer: "" }])).toBe(
      "accepted",
    );
    expect(submitAnswers(id, answers)).toBe("notWaiting");

    await vi.waitFor(() => {
      const calls = events.flatMap((e) => (e.type === "loopFinished" ? e.calls : []));
      expect(calls.find((c) => c.name === "ask_human")?.result).toEqual({
        answers: [
          { questionId: "q1", question: "Question 1?", answer: "Two minutes" },
          { questionId: "q2", question: "Question 2?", answer: "Two minutes" },
        ],
        skipped: ["q3"],
      });
    });
    cancelRun(id);
  });

  it("can be cancelled while it waits, and reports nothing after that", async () => {
    const { id, events, until } = start();
    await until("questionsAsked");
    expect(cancelRun(id)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(events.at(-1)).toEqual({ type: "runCancelled" });
    expect(submitAnswers(id, answers)).toBe("notWaiting");
  });

  it("replays from the given event on, and knows when a run is missing", async () => {
    const { id, events, until } = start();
    await until("questionsAsked");
    const replayed: [number, RunEvent][] = [];
    subscribe(id, 2, (event, index) => replayed.push([index, event]))?.();
    expect(replayed[0]).toEqual([2, events[2]]);
    expect(subscribe("missing", 0, () => {})).toBeNull();
    expect(submitAnswers("missing", answers)).toBe("notFound");
    cancelRun(id);
  });
});
