// Server only: @anjarpw/agentic-persona 0.2.0 can't be bundled for the browser.
import { NativeRunner, SWITCH_PERSONA, generateUUID } from "@anjarpw/agentic-persona";
import type { FlowControl, LLModelWrapper, Message, ToolCall } from "@anjarpw/agentic-persona";
import { parseStringArguments, toolCallsInText } from "@/lib/llm/text-tool-calls";
import type { LoopEvent } from "./events";
import {
  FILL_IN,
  createPersonas,
  describeNextStep,
  describeRetry,
  onlyPossibleCall,
} from "./personas";
import {
  initialState as emptyState,
  questionsThisRound,
  type AgentState,
  type Answer,
  type PersonaName,
} from "./state";

const LOOPS_PER_ROUND = 25;
const MAX_REMINDERS = 5;
const MAX_FAILURES_IN_A_ROW = 3;

export type AgentOptions = {
  model: LLModelWrapper;
  problemStatement: string;
  /** Stops after this many rounds, even with discoveries still open. */
  maxRounds?: number;
  picksPerRound?: number;
  /** Called when a loop starts and when its tools have run, with the state after it. */
  onEvent?: (event: LoopEvent) => void;
  /** Where to continue. The run keeps nothing itself, so the caller has to store the state. */
  initialState?: AgentState;
  /** The answers to the questions in `initialState`, when it stopped to wait for them. */
  answers?: Answer[];
};

/**
 * "waiting": the person has to answer this round's questions; continue with `answers`.
 * "stopped": the model kept answering in words. "stuck": it kept making calls that failed.
 */
export type AgentStatus = "waiting" | "completed" | "roundLimit" | "stopped" | "stuck";

export type AgentResult = {
  status: AgentStatus;
  state: AgentState;
  /** The model's last answer in words, or the last error when it got stuck. */
  reply: string;
};

/** The flow of the agent, and the model wrapped so that it is only asked when it has a choice. */
function createFlow({ model, onEvent }: Pick<AgentOptions, "model" | "onEvent">) {
  // Set while the messages of a loop are composed, and used by the model call that follows.
  let ownCall: ReturnType<typeof onlyPossibleCall> = null;
  // The errors of the latest loops in which every call failed.
  let failures: string[] = [];
  // What the model said in the previous loop instead of making a call.
  let replyInWords: string | null = null;

  const wrappedModel: LLModelWrapper = {
    invoke: async (messages, tools) => {
      if (!ownCall) {
        const reply = await model.invoke(messages, tools);
        const written =
          reply.toolCalls.length === 0 && !reply.content.includes(FILL_IN)
            ? toolCallsInText(reply.content, tools)
            : [];
        const calls: ToolCall[] = [
          ...reply.toolCalls,
          ...written.map((call) => ({ ...call, id: generateUUID(), role: "assistant" as const })),
        ];
        return {
          ...reply,
          content: written.length > 0 ? "" : reply.content,
          toolCalls: calls
            // The run first has to stop for the answers. The app makes this call with them.
            .filter((call) => call.name !== "ask_human")
            .map((call) => ({ ...call, args: parseStringArguments(call.args) })),
        };
      }
      return {
        role: "assistant",
        content: "",
        toolCalls: [{ ...ownCall, id: generateUUID(), role: "assistant" }],
        id: generateUUID(),
        persona: "", // the runner stamps persona and loop
        loop: 0,
      };
    },
  };

  const flowControl: FlowControl<AgentState> = {
    // The instructions already hold the whole state, so the previous loop is enough
    // history. With more of it, small models start repeating their old calls.
    composeMessages: async ({ firstUserQuery, history, persona, state, currentLoop }) => {
      onEvent?.({
        type: "loopStarted",
        loop: currentLoop,
        round: state.round,
        persona: persona.name as PersonaName,
      });
      ownCall = onlyPossibleCall(persona.name, state);
      if (ownCall) return [];

      const base = { persona: persona.name, loop: currentLoop };
      return [
        {
          ...base,
          id: generateUUID(),
          role: "system",
          content: await persona.longDescription(state),
        },
        firstUserQuery,
        ...history.filter((m) => m.loop >= currentLoop - 1),
        // Last, where small models pay the most attention. Not stored in the history.
        {
          ...base,
          id: generateUUID(),
          role: "user",
          content:
            replyInWords === null
              ? describeNextStep(state)
              : `${describeNextStep(state)}\n\n${describeRetry(replyInWords, state)}`,
        },
      ];
    },

    // During its turn a persona works; after it, it can only hand over to the next one.
    guardrail: async ({ toolCalls, persona, state }) =>
      toolCalls.filter((call) => {
        const isTurn = persona.name === state.step;
        if (call.name !== SWITCH_PERSONA) return isTurn;
        const target = (call.args as { persona?: unknown } | null)?.persona;
        return !isTurn && target === state.step;
      }),

    updateHistory: ({ history, generatedMessagesForThisSingleLoop, state }) => {
      onEvent?.(describeLoop(generatedMessagesForThisSingleLoop, state));
      const results = generatedMessagesForThisSingleLoop.flatMap((m) =>
        m.role === "tool" ? [m.toolResult.result] : [],
      );
      const errors = results.flatMap((r) => (r.status === "failed" ? [r.error] : []));
      const said = generatedMessagesForThisSingleLoop.find((m) => m.role === "assistant");
      replyInWords = results.length === 0 ? (said?.content ?? "") : null;
      if (errors.length < results.length) failures = [];
      else if (errors.length > 0) failures.push(errors.join(" "));
      // A reply in words is not kept: small models would copy it instead of calling a tool.
      return [
        ...history,
        ...generatedMessagesForThisSingleLoop.filter(
          (m) => m.role !== "assistant" || m.toolCalls.length > 0,
        ),
      ];
    },
  };

  /** The last error, once the model has failed too often in a row. */
  const stuckOn = () =>
    failures.length >= MAX_FAILURES_IN_A_ROW ? (failures.at(-1) ?? null) : null;

  return { flowControl, model: wrappedModel, stuckOn };
}

function describeLoop(messages: readonly Readonly<Message>[], state: AgentState): LoopEvent {
  return {
    type: "loopFinished",
    loop: messages[0].loop,
    calls: messages.flatMap((m) => {
      if (m.role !== "tool") return [];
      const { toolCallId: id, name, args, result } = m.toolResult;
      const output = result.status === "success" ? result.output : result.error;
      return [{ id, name, args, status: result.status, result: output }];
    }),
    text: messages.map((m) => (m.role === "assistant" ? m.content : "")).join(""),
    state,
  };
}

/**
 * Repeats pick, ask, answer and conclude until discovery is complete or the rounds run out.
 * Returns early with "waiting" whenever the person has to answer.
 */
export async function runAgent({
  model,
  problemStatement,
  maxRounds = 5,
  picksPerRound = 8,
  onEvent,
  initialState = emptyState,
  answers,
}: AgentOptions): Promise<AgentResult> {
  let unusedAnswers = answers ?? null;
  const personas = createPersonas(async () => {
    const given = unusedAnswers ?? [];
    unusedAnswers = null;
    return given;
  }, picksPerRound);

  const statusOf = (state: AgentState): AgentStatus => {
    if (state.isFinished) return "completed";
    if (state.round > maxRounds) return "roundLimit";
    const hasQuestions = state.step === "questionaire" && questionsThisRound(state).length > 0;
    return hasQuestions && unusedAnswers === null ? "waiting" : "stopped";
  };
  const flow = createFlow({ model, onEvent });
  const isOver = (state: AgentState) =>
    flow.stuckOn() !== null || statusOf(state) !== "stopped";

  if (isOver(initialState)) {
    return { status: statusOf(initialState), state: initialState, reply: "" };
  }

  const runner = new NativeRunner<AgentState>({
    personas,
    llModelsByPersona: Object.fromEntries(personas.map((p) => [p.name, flow.model])),
    isTerminatingCondition: (_toolCalls, state) => isOver(state),
    flowControl: flow.flowControl,
  });
  const maxLoop = LOOPS_PER_ROUND * maxRounds;

  let result = await runner.run({
    personaName: initialState.step,
    initialState,
    firstUserQuery: problemStatement,
    maxLoop,
  });
  // A reply in words ends the run, and small models do that before the work is done.
  for (let i = 0; i < MAX_REMINDERS && !isOver(result.state); i++) {
    result = await runner.followUp({
      userQuery:
        "The work is not finished. Continue by calling a tool. Answer in words only if the problem statement is missing.",
      maxLoop,
    });
  }

  const error = flow.stuckOn();
  if (error !== null) return { status: "stuck", state: result.state, reply: error };
  return { status: statusOf(result.state), ...result };
}
