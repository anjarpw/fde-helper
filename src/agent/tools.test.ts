import { describe, expect, it } from "vitest";
import { checklistKeys } from "./skills";
import { initialState, type AgentState, type Discovery } from "./state";
import { askHumanTool, conclude, finishDiscovery, saveQuestions, upsertDiscoveries } from "./tools";

const discovery = (key: string, extra: Partial<Discovery> = {}): Discovery => ({
  key,
  description: `Find out ${key}`,
  weight: 0.3,
  isCompleted: false,
  ...extra,
});
const withState = (extra: Partial<AgentState>): AgentState => ({ ...initialState, ...extra });
const upsert = upsertDiscoveries(["metric", "volume", "systems"], 2);

describe("checklistKeys", () => {
  it("reads all 49 unique keys from discovery.md", () => {
    expect(new Set(checklistKeys()).size).toBe(49);
    expect(checklistKeys()).toHaveLength(49);
  });
});

describe("upsert_discoveries", () => {
  it("adds new keys and changes only the given fields of open ones", async () => {
    const state = withState({ discoveries: [discovery("metric", { weight: 0.9 })] });
    const result = await upsert.run(
      {
        discoveries: [
          { key: "metric", description: "Find out who measures the wait" },
          { key: "volume", description: "Count the calls", weight: 0.5 },
        ],
      },
      state,
    );
    expect(result.state.discoveries).toEqual([
      discovery("metric", { weight: 0.9, description: "Find out who measures the wait" }),
      discovery("volume", { weight: 0.5, description: "Count the calls" }),
    ]);
    expect(result.state.step).toBe("questionaire");
  });

  it.each([
    ["unknown keys", [{ key: "nope", description: "x", weight: 1 }], "not a checklist key"],
    ["new keys without a weight", [{ key: "volume", description: "x" }], "needs a description"],
    ["completed keys", [{ key: "systems", weight: 1 }], "already completed"],
    ["the same key twice", [{ key: "metric" }, { key: "metric" }], "twice"],
  ])("rejects %s", async (_name, discoveries, message) => {
    const state = withState({
      discoveries: [discovery("metric"), discovery("systems", { isCompleted: true })],
    });
    await expect(upsert.run({ discoveries }, state)).rejects.toThrow(message);
  });

  it("rejects more open discoveries than the limit", async () => {
    const all = ["metric", "volume", "systems"].map((key) => ({ key, description: "x", weight: 1 }));
    await expect(upsert.run({ discoveries: all }, initialState)).rejects.toThrow("at most 2");
  });
});

describe("save_questions", () => {
  const state = withState({ discoveries: [discovery("metric"), discovery("volume")] });

  it("normalizes the shares and reports what is still needed", async () => {
    const result = await saveQuestions.run(
      { questions: [{ question: "How long?", discoveryKeys: { metric: 3, volume: 1 } }] },
      state,
    );
    expect(result.state.questions).toEqual([
      { id: "q1", question: "How long?", discoveryKeys: { metric: 0.75, volume: 0.25 }, round: 1 },
    ]);
    expect(result.output).toEqual({ saved: 1, stillNeeded: { metric: 2, volume: 2 } });
  });

  it("fails when nothing new is saved", async () => {
    const question = { question: "How long?", discoveryKeys: { metric: 1 } };
    const first = await saveQuestions.run({ questions: [question] }, state);
    await expect(saveQuestions.run({ questions: [question] }, first.state)).rejects.toThrow(
      "Nothing saved",
    );
  });

  it("ignores links to discoveries that are not open", async () => {
    const mixed = { question: "How long?", discoveryKeys: { metric: 0.4, systems: 0.6 } };
    const result = await saveQuestions.run({ questions: [mixed] }, state);
    expect(result.state.questions[0].discoveryKeys).toEqual({ metric: 1 });
    expect(result.output).toMatchObject({ ignoredKeysNotOpen: ["systems"] });

    const unrelated = { question: "Which system?", discoveryKeys: { systems: 1 } };
    await expect(saveQuestions.run({ questions: [unrelated] }, state)).rejects.toThrow(
      "Nothing saved",
    );
  });
});

describe("ask_human", () => {
  const questions = ["q1", "q2", "q3"].map((id) => ({
    id,
    question: id,
    discoveryKeys: { metric: 1 },
    round: 1,
  }));

  it("waits for the person and drops skipped and unknown answers", async () => {
    const tool = askHumanTool(async () => [
      { questionId: "q1", answer: 0 },
      { questionId: "q2", answer: "  " },
      { questionId: "q9", answer: "stray" },
    ]);
    const state = withState({ discoveries: [discovery("metric")], questions, step: "questionaire" });
    const result = await tool.run({}, state);
    expect(result.state.answers).toEqual([{ questionId: "q1", answer: 0 }]);
    expect(result.state.step).toBe("analyzer");
    expect(result.output).toEqual({
      answers: [{ questionId: "q1", question: "q1", answer: 0 }],
      skipped: ["q2", "q3"],
    });
  });

  it("does not bother the person before there are enough questions", async () => {
    const tool = askHumanTool(async () => {
      throw new Error("should not be asked");
    });
    const state = withState({ discoveries: [discovery("metric")], questions: questions.slice(1) });
    await expect(tool.run({}, state)).rejects.toThrow("Write more questions first for: metric");
  });
});

describe("conclude", () => {
  const state = withState({
    discoveries: [discovery("metric"), discovery("volume")],
    questions: [{ id: "q1", question: "How long?", discoveryKeys: { metric: 1 }, round: 1 }],
    answers: [{ questionId: "q1", answer: 12 }],
    step: "analyzer",
  });
  const param = (discoverykey: string, verdict: "completed" | "open") => ({
    discoverykey,
    questionIds: discoverykey === "metric" ? ["q1"] : [],
    conclusion: "Known",
    weight: "high" as const,
    verdict,
  });

  it("starts the next round only when every open discovery has a conclusion", async () => {
    const first = await conclude.run({ conclusions: [param("metric", "completed")] }, state);
    expect(first.output).toEqual({ stillNeeded: ["volume"] });
    expect(first.state).toMatchObject({ round: 1, step: "analyzer" });
    expect(first.state.conclusions[0]).toMatchObject({ questionIds: ["q1"], answers: ["12"] });

    const second = await conclude.run({ conclusions: [param("volume", "open")] }, first.state);
    expect(second.state).toMatchObject({ round: 2, step: "discovery" });
    expect(second.state.discoveries.map((d) => d.isCompleted)).toEqual([true, false]);
  });

  it("can reopen a completed discovery", async () => {
    const later = withState({
      ...state,
      round: 2,
      discoveries: [discovery("metric", { isCompleted: true }), discovery("volume")],
    });
    const result = await conclude.run(
      { conclusions: [param("metric", "open"), param("volume", "completed")] },
      later,
    );
    expect(result.state.discoveries.map((d) => d.isCompleted)).toEqual([false, true]);
  });
});

describe("finish_discovery", () => {
  it("is refused while a discovery is open", async () => {
    const state = withState({ discoveries: [discovery("metric")] });
    await expect(finishDiscovery.run({}, state)).rejects.toThrow("Still open: metric");
  });
});
