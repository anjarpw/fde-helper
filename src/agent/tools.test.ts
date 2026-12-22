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

  it("keeps the usable items and the most important new ones within the limit", async () => {
    const state = withState({
      discoveries: [discovery("metric"), discovery("systems", { isCompleted: true })],
    });
    const { state: next, output } = await upsertDiscoveries(
      ["metric", "volume", "systems", "scope", "hosting"],
      2,
    ).run(
      {
        discoveries: [
          { key: "currentWorkflow", description: "x", weight: 1 },
          { key: "systems", weight: 1 },
          { key: "hosting", description: "x" },
          { key: "scope", description: "x", weight: 0.4 },
          { key: "volume", description: "x", weight: 0.9 },
          { key: "metric" },
        ],
      },
      state,
    );
    expect(next.discoveries.filter((d) => !d.isCompleted).map((d) => d.key)).toEqual([
      "metric",
      "volume",
    ]);
    expect(output).toEqual({
      picked: ["volume", "metric"],
      ignored: {
        currentWorkflow: "not a checklist key",
        systems: "already completed",
        hosting: "over the limit of 2 open discoveries",
        scope: "over the limit of 2 open discoveries",
      },
    });
  });

  it("keeps a new item without a weight, at medium weight", async () => {
    const { state: next, output } = await upsert.run(
      { discoveries: [{ key: "volume", description: "Count the calls" }] },
      initialState,
    );
    expect(next.discoveries[0].weight).toBe(0.5);
    expect(output).toEqual({
      picked: ["volume"],
      missingWeightSetTo: { weight: 0.5, keys: ["volume"] },
    });
  });

  it("explains the structure when new items are only keys", async () => {
    const keysOnly = { discoveries: [{ key: "metric" }, { key: "volume" }] };
    await expect(upsert.run(keysOnly, initialState)).rejects.toThrow(
      /"metric":"new, but without description".*needs all three fields/,
    );
  });

  it("fails with the valid keys when nothing is usable", async () => {
    const discoveries = [{ key: "constraints", description: "x", weight: 1 }];
    await expect(upsert.run({ discoveries }, initialState)).rejects.toThrow(
      "Use only these keys: metric, volume, systems.",
    );
  });
});

describe("save_questions", () => {
  const state = withState({ discoveries: [discovery("metric"), discovery("volume")] });

  it("normalizes the shares and reports what has no question", async () => {
    const result = await saveQuestions.run(
      { questions: [{ question: "How long?", discoveryKeys: { metric: 3, volume: 1 } }] },
      withState({ discoveries: [...state.discoveries, discovery("scope")] }),
    );
    expect(result.state.questions).toEqual([
      { id: "q1", question: "How long?", discoveryKeys: { metric: 0.75, volume: 0.25 }, round: 1 },
    ]);
    expect(result.output).toEqual({ saved: 1, notCovered: ["scope"] });
  });

  it("says why questions were skipped, and fails when all of them were", async () => {
    const ask = (question: string) => ({ question, discoveryKeys: { metric: 1 } });
    const first = await saveQuestions.run(
      { questions: [ask("A?"), ask("a?"), ...["B?", "C?", "D?", "E?", "F?"].map(ask)] },
      state,
    );
    expect(first.output).toMatchObject({
      saved: 5,
      skipped: [
        { question: "a?", reason: "already asked" },
        { question: "F?", reason: "its discoveries already have enough questions" },
      ],
    });
    await expect(saveQuestions.run({ questions: [ask("A?")] }, first.state)).rejects.toThrow(
      'Nothing saved: [{"question":"A?","reason":"already asked"}]',
    );
  });

  it("ignores links to discoveries that are not open", async () => {
    const mixed = { question: "How long?", discoveryKeys: { metric: 0.4, systems: 0.6 } };
    const result = await saveQuestions.run({ questions: [mixed] }, state);
    expect(result.state.questions[0].discoveryKeys).toEqual({ metric: 1 });
    expect(result.output).toMatchObject({ ignoredKeysNotOpen: ["systems"] });

    const unrelated = { question: "Which system?", discoveryKeys: { systems: 1 } };
    await expect(saveQuestions.run({ questions: [unrelated] }, state)).rejects.toThrow(
      "links no open discovery",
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

  it("does not bother the person before there are questions", async () => {
    const tool = askHumanTool(async () => {
      throw new Error("should not be asked");
    });
    const state = withState({ discoveries: [discovery("metric")], round: 2, questions });
    await expect(tool.run({}, state)).rejects.toThrow("Call save_questions first");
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
    expect(first.output).toEqual({ concluded: ["metric"], stillNeeded: ["volume"] });
    expect(first.state).toMatchObject({ round: 1, step: "analyzer" });
    expect(first.state.conclusions[0]).toMatchObject({ questionIds: ["q1"], answers: ["12"] });

    const second = await conclude.run({ conclusions: [param("volume", "open")] }, first.state);
    expect(second.state).toMatchObject({ round: 2, step: "discovery" });
    expect(second.state.discoveries.map((d) => d.isCompleted)).toEqual([true, false]);
  });

  it("ignores unknown discoveries and questions, but needs one usable conclusion", async () => {
    const known = { ...param("metric", "completed"), questionIds: ["q1", "q99"] };
    const unknown = param("constraints", "completed");
    const result = await conclude.run({ conclusions: [known, unknown] }, state);
    expect(result.state.conclusions[0].questionIds).toEqual(["q1"]);
    expect(result.output).toMatchObject({ ignored: { constraints: "not a saved discovery" } });
    await expect(conclude.run({ conclusions: [unknown] }, state)).rejects.toThrow(
      "Conclude these: metric, volume.",
    );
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
