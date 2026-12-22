import type { LLModelWrapper, ToolCall } from "@anjarpw/agentic-persona";
import { describe, expect, it } from "vitest";
import { scriptedModel } from "@/test/scripted-model";
import type { LoopEvent } from "./events";
import { runAgent, type AgentOptions } from "./flow";
import { questionsThisRound, type AgentState, type Question } from "./state";

/** Works on `metric` alone, and completes it in the given round. Never hands over or asks the person. */
function metricModel(completedInRound: number): LLModelWrapper {
  let round = 1;
  let questions = 0;
  return scriptedModel((nextStep, system) => {
    if (nextStep.includes("upsert_discoveries")) {
      if (system.includes("`metric` (completed)"))
        return { name: "finish_discovery", args: {} };
      const discovery = {
        key: "metric",
        description: `Round ${round}`,
        weight: 0.3,
      };
      return { name: "upsert_discoveries", args: { discoveries: [discovery] } };
    }
    if (nextStep.includes("save_questions")) {
      const list = [1, 2].map(() => ({
        question: `Question ${++questions}?`,
        discoveryKeys: { metric: 1 },
      }));
      return { name: "save_questions", args: { questions: list } };
    }
    const verdict = round++ >= completedInRound ? "completed" : "open";
    return {
      name: "conclude",
      args: {
        conclusions: [
          {
            discoverykey: "metric",
            questionIds: ["q1"],
            conclusion: "Two minutes",
            weight: "high",
            verdict,
          },
        ],
      },
    };
  });
}

const answerAll = (state: AgentState) =>
  questionsThisRound(state).map((q) => ({
    questionId: q.id,
    answer: `Answer to ${q.id}`,
  }));

/** Answers like the browser does: every stop is continued from a stored copy of the state. */
async function runToEnd(options: AgentOptions) {
  const asked: Question[][] = [];
  let result = await runAgent(options);
  while (result.status === "waiting") {
    asked.push(questionsThisRound(result.state));
    const initialState: AgentState = JSON.parse(JSON.stringify(result.state));
    result = await runAgent({
      ...options,
      initialState,
      answers: answerAll(initialState),
    });
  }
  return { result, asked };
}

describe("runAgent", () => {
  it("repeats the round until the open discovery is completed", async () => {
    const { result, asked } = await runToEnd({
      model: metricModel(2),
      problemStatement: "Long waits",
    });

    expect(result.status).toBe("completed");
    expect(asked.map((questions) => questions.map((q) => q.id))).toEqual([
      ["q1", "q2"],
      ["q3", "q4"],
    ]);
    expect(result.state.discoveries).toEqual([
      { key: "metric", description: "Round 2", weight: 0.3, isCompleted: true },
    ]);
    expect(result.state.answers).toHaveLength(4);
  });

  it("stops at the round limit with the discovery still open", async () => {
    const { result, asked } = await runToEnd({
      model: metricModel(Infinity),
      problemStatement: "Long waits",
      maxRounds: 2,
    });
    expect(result.status).toBe("roundLimit");
    expect(asked).toHaveLength(2);
    expect(result.state.discoveries[0].isCompleted).toBe(false);
  });

  it("waits without asking the model, until it gets the answers", async () => {
    const options = { model: metricModel(1), problemStatement: "Long waits" };
    const { state } = await runAgent(options);
    const model: LLModelWrapper = {
      invoke: async () => {
        throw new Error("The model should not be asked");
      },
    };
    expect(
      await runAgent({ ...options, model, initialState: state }),
    ).toMatchObject({
      status: "waiting",
      state,
    });
  });

  it("returns the answers as the result of ask_human", async () => {
    const events: LoopEvent[] = [];
    const options = { model: metricModel(1), problemStatement: "Long waits" };
    const { state } = await runAgent(options);
    await runAgent({
      ...options,
      initialState: state,
      answers: [{ questionId: "q1", answer: "Two minutes" }],
      onEvent: (event) => events.push(event),
    });
    const [first] = events.flatMap((e) =>
      e.type === "loopFinished" ? e.calls : [],
    );
    expect(first).toMatchObject({
      name: "ask_human",
      result: {
        answers: [
          { questionId: "q1", question: "Question 1?", answer: "Two minutes" },
        ],
        skipped: ["q2"],
      },
    });
  });

  it("stops for the answers even when the model calls ask_human itself", async () => {
    const working = metricModel(1);
    const model: LLModelWrapper = {
      invoke: async (messages, tools) => {
        const reply = await working.invoke(messages, tools);
        const extra: ToolCall = {
          id: "extra",
          name: "ask_human",
          args: {},
          role: "assistant",
        };
        return { ...reply, toolCalls: [...reply.toolCalls, extra] };
      },
    };
    const result = await runAgent({ model, problemStatement: "Long waits" });
    expect(result.status).toBe("waiting");
    expect(result.state.answers).toEqual([]);
  });

  it("recovers from a model that only names the tool, by showing it the call", async () => {
    const complete = metricModel(1);
    const model: LLModelWrapper = {
      invoke: async (messages, tools) => {
        const reply = await complete.invoke(messages, tools);
        const last = messages.at(-1);
        const request = last && "content" in last ? last.content : "";
        if (reply.toolCalls[0].name !== "save_questions") return reply;
        const template = request.match(/^\{"name":"save_questions".*$/m)?.[0];
        const content =
          template?.replaceAll("FILL_IN", "Who measures it?") ??
          "save_questions";
        return { ...reply, toolCalls: [], content };
      },
    };
    const { result, asked } = await runToEnd({
      model,
      problemStatement: "Long waits",
    });
    expect(result.status).toBe("completed");
    expect(asked[0].map((q) => q.question)).toEqual(["Who measures it?"]);
  });

  it("asks for the call as text when the server can't read the model's call", async () => {
    const complete = metricModel(1);
    let broke = false;
    const model: LLModelWrapper = {
      invoke: async (messages, tools) => {
        const last = messages.at(-1);
        const request = last && "content" in last ? last.content : "";
        if (tools.length === 0) {
          // Without tools, the model writes the template it was given, filled in.
          const template =
            request.match(/^\{"name":"save_questions".*$/m)?.[0] ?? "";
          return {
            ...(await complete.invoke(messages, tools)),
            toolCalls: [],
            content: template.replaceAll("FILL_IN", "Who measures it?"),
          };
        }
        if (request.includes("call save_questions") && !broke) {
          broke = true;
          throw new Error(
            'Ollama answered 500: {"error":"invalid character \']\' after object key:value pair"}',
          );
        }
        return complete.invoke(messages, tools);
      },
    };
    const { result, asked } = await runToEnd({
      model,
      problemStatement: "Long waits",
    });
    expect(broke).toBe(true);
    expect(result.status).toBe("completed");
    expect(asked[0].map((q) => q.question)).toEqual(["Who measures it?"]);
  });

  it("still fails on other errors from the server", async () => {
    const model: LLModelWrapper = {
      invoke: async () => {
        throw new Error("Ollama answered 404: model not found");
      },
    };
    await expect(
      runAgent({ model, problemStatement: "Long waits" }),
    ).rejects.toThrow("404");
  });

  it("ends when the model keeps making calls that fail", async () => {
    let calls = 0;
    const model = scriptedModel(() => {
      calls++;
      return {
        name: "upsert_discoveries",
        args: { discoveries: [{ key: "nope" }] },
      };
    });
    const result = await runAgent({ model, problemStatement: "Long waits" });
    expect(result.status).toBe("stuck");
    expect(result.reply).toContain('"nope":"not a checklist key"');
    expect(calls).toBe(3);
  });

  it("gives up on a model that only answers in words", async () => {
    const result = await runAgent({
      model: scriptedModel(() => "What is the problem?"),
      problemStatement: "hello",
    });
    expect(result).toMatchObject({
      status: "stopped",
      reply: "What is the problem?",
    });
  });
});
