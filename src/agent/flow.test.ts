import type { LLModelWrapper, Message, ToolCall } from "@anjarpw/agentic-persona";
import { describe, expect, it, vi } from "vitest";
import { runAgent } from "./flow";
import type { AgentState, Question } from "./state";

type Reply = { name: string; args: unknown } | string;

/** A model that picks its reply from the "next step" message, as a real one should. */
function scriptedModel(script: (nextStep: string, system: string) => Reply): LLModelWrapper {
  let id = 0;
  return {
    invoke: async (messages: readonly Readonly<Message>[]) => {
      const contentOf = (m?: Readonly<Message>) => (m && "content" in m ? m.content : "");
      const reply = script(contentOf(messages.at(-1)), contentOf(messages[0]));
      const toolCalls: ToolCall[] =
        typeof reply === "string" ? [] : [{ ...reply, id: `call-${++id}`, role: "assistant" }];
      return {
        role: "assistant",
        content: typeof reply === "string" ? reply : "",
        toolCalls,
        id: `reply-${id}`,
        persona: "",
        loop: 0,
      };
    },
  };
}

/** Works on `metric` alone, and completes it in the given round. */
function metricModel(completedInRound: number): LLModelWrapper {
  let round = 1;
  let questions = 0;
  return scriptedModel((nextStep, system) => {
    const handover = nextStep.match(/switch_persona with (\w+)/);
    if (handover) return { name: "switch_persona", args: { persona: handover[1] } };
    if (nextStep.includes("upsert_discoveries")) {
      if (system.includes("`metric` (completed)")) return { name: "finish_discovery", args: {} };
      const discovery = { key: "metric", description: `Round ${round}`, weight: 0.3 };
      return { name: "upsert_discoveries", args: { discoveries: [discovery] } };
    }
    if (nextStep.includes("save_questions")) {
      const question = { question: `Question ${++questions}?`, discoveryKeys: { metric: 1 } };
      return { name: "save_questions", args: { questions: [question] } };
    }
    if (nextStep.includes("ask_human")) return { name: "ask_human", args: {} };
    const verdict = round++ >= completedInRound ? "completed" : "open";
    return {
      name: "conclude",
      args: {
        conclusions: [
          { discoverykey: "metric", questionIds: ["q1"], conclusion: "Two minutes", weight: "high", verdict },
        ],
      },
    };
  });
}

const answerAll = async (questions: Question[]) =>
  questions.map((q) => ({ questionId: q.id, answer: `Answer to ${q.id}` }));

describe("runAgent", () => {
  it("repeats the round until the open discovery is completed", async () => {
    const askHuman = vi.fn(answerAll);
    const result = await runAgent({ model: metricModel(2), problemStatement: "Long waits", askHuman });

    expect(result.status).toBe("completed");
    expect(askHuman.mock.calls.map(([asked]) => asked.map((q) => q.id))).toEqual([
      ["q1", "q2", "q3"],
      ["q4", "q5", "q6"],
    ]);
    expect(result.state.discoveries).toEqual([
      { key: "metric", description: "Round 2", weight: 0.3, isCompleted: true },
    ]);
    expect(result.state.answers).toHaveLength(6);
  });

  it("stops at the round limit with the discovery still open", async () => {
    const askHuman = vi.fn(answerAll);
    const result = await runAgent({
      model: metricModel(Infinity),
      problemStatement: "Long waits",
      askHuman,
      maxRounds: 2,
    });
    expect(result.status).toBe("roundLimit");
    expect(askHuman).toHaveBeenCalledTimes(2);
    expect(result.state.discoveries[0].isCompleted).toBe(false);
  });

  it("ends when the person can't be reached, and resumes from the saved state", async () => {
    let saved: AgentState | undefined;
    const askHuman = vi.fn().mockRejectedValue(new Error("window closed"));
    await expect(
      runAgent({
        model: metricModel(1),
        problemStatement: "Long waits",
        askHuman,
        onState: (state) => (saved = state),
      }),
    ).rejects.toThrow("window closed");
    expect(askHuman).toHaveBeenCalledTimes(1);

    const result = await runAgent({
      model: metricModel(1),
      problemStatement: "Long waits",
      askHuman: answerAll,
      initialState: saved,
    });
    expect(result.status).toBe("completed");
    expect(result.state.questions).toHaveLength(3);
  });

  it("gives up on a model that only answers in words", async () => {
    const result = await runAgent({
      model: scriptedModel(() => "What is the problem?"),
      problemStatement: "hello",
      askHuman: answerAll,
    });
    expect(result).toMatchObject({ status: "stopped", reply: "What is the problem?" });
  });
});
