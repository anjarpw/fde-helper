// The agent loop shared by every flow, with what small local models need to get through it.
// Server only: @anjarpw/agentic-persona 0.2.0 can't be bundled for the browser.
import {
  NativeRunner,
  SWITCH_PERSONA,
  generateUUID,
} from "@anjarpw/agentic-persona";
import type {
  FlowControl,
  LLModelWrapper,
  Message,
  Persona,
  ToolCall,
} from "@anjarpw/agentic-persona";
import {
  parseStringArguments,
  toolCallsInText,
} from "@/lib/llm/text-tool-calls";
import type { AnyPersona, LoopEvent } from "./events";

const MAX_REMINDERS = 5;
const MAX_FAILURES_IN_A_ROW = 3;

/**
 * How a server says that the model's tool call was not valid JSON, such as Ollama's 500
 * "invalid character ']' after object key:value pair".
 */
const BROKEN_CALL =
  /invalid character|unexpected end of JSON|error parsing tool call|failed to parse/i;

/** Marks what the model has to fill in. A call that still contains it is not used. */
export const FILL_IN = "FILL_IN";

export type OwnCall = { name: string; args: unknown };

/** A flow's state names whose turn it is. */
type FlowState = { step: AnyPersona };

export type LoopOptions<S extends FlowState> = {
  model: LLModelWrapper;
  personas: Persona<S>[];
  problemStatement: string;
  initialState: S;
  maxLoop: number;
  /** True when the run should stop, for any reason but a failing model. */
  isDone: (state: S) => boolean;
  /** The round that a loop belongs to, for the page. */
  roundOf: (state: S) => number;
  /** A call the app makes itself, because the persona has no other choice. */
  ownCall: (persona: AnyPersona, state: S) => OwnCall | null;
  /** The last message of every request: what to call next. */
  nextStep: (state: S) => string;
  /** Added to the next step after a reply that made no call: the call to fill in. */
  retryTemplate: (state: S) => OwnCall;
  /** Tools that only the app calls, never the model. */
  appOnlyTools?: string[];
  onEvent?: (event: LoopEvent<S>) => void;
};

export type LoopResult<S> = {
  state: S;
  /** The model's last answer in words, or the last error when it got stuck. */
  reply: string;
  /** True when the model kept making calls that failed. */
  isStuck: boolean;
};

/** Runs the personas until `isDone`, the model gets stuck, or it keeps answering in words. */
export async function runLoop<S extends FlowState>(
  options: LoopOptions<S>,
): Promise<LoopResult<S>> {
  const { personas, problemStatement, initialState, maxLoop, isDone } = options;
  const flow = createFlow(options);
  const isOver = (state: S) => flow.stuckOn() !== null || isDone(state);
  if (isOver(initialState))
    return { state: initialState, reply: "", isStuck: false };

  const runner = new NativeRunner<S>({
    personas,
    llModelsByPersona: Object.fromEntries(
      personas.map((p) => [p.name, flow.model]),
    ),
    isTerminatingCondition: (_toolCalls, state) => isOver(state),
    flowControl: flow.flowControl,
  });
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
  if (error !== null)
    return { state: result.state, reply: error, isStuck: true };
  return { state: result.state, reply: result.reply, isStuck: false };
}

/** The flow of the agent, and the model wrapped so that it is only asked when it has a choice. */
function createFlow<S extends FlowState>({
  model,
  roundOf,
  ownCall: ownCallFor,
  nextStep,
  retryTemplate,
  appOnlyTools = [],
  onEvent,
}: LoopOptions<S>) {
  // Set while the messages of a loop are composed, and used by the model call that follows.
  let ownCall: OwnCall | null = null;
  // The errors of the latest loops in which every call failed.
  let failures: string[] = [];
  // What the model said in the previous loop instead of making a call.
  let replyInWords: string | null = null;
  // The state of the loop being composed, for the template after a broken call.
  let currentState: S | null = null;

  /**
   * Asks the model. When the server can't read the call the model wrote, asks again without
   * tools, for the call as JSON text, which is read here. At temperature 0 the same request
   * would only break the same way.
   */
  const ask: LLModelWrapper["invoke"] = async (messages, tools) => {
    try {
      return await model.invoke(messages, tools);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!BROKEN_CALL.test(message) || tools.length === 0 || !currentState)
        throw error;
      const template = retryTemplate(currentState);
      const last = messages.at(-1);
      const request = {
        id: generateUUID(),
        role: "user" as const,
        persona: last?.persona ?? "",
        loop: last?.loop ?? 0,
        content: [
          `Your tool call could not be read, because it was not valid JSON. Write the ${template.name} call again as JSON text, and check that every bracket is closed.`,
          `Reply with this JSON and nothing else. Replace every ${FILL_IN} with real text, and add more items to the list where needed:`,
          JSON.stringify({ name: template.name, arguments: template.args }),
        ].join("\n"),
      };
      return model.invoke([...messages, request], []);
    }
  };

  const wrappedModel: LLModelWrapper = {
    invoke: async (messages, tools) => {
      if (!ownCall) {
        const reply = await ask(messages, tools);
        const written =
          reply.toolCalls.length === 0 && !reply.content.includes(FILL_IN)
            ? toolCallsInText(reply.content, tools)
            : [];
        const calls: ToolCall[] = [
          ...reply.toolCalls,
          ...written.map((call) => ({
            ...call,
            id: generateUUID(),
            role: "assistant" as const,
          })),
        ];
        return {
          ...reply,
          content: written.length > 0 ? "" : reply.content,
          toolCalls: calls
            .filter((call) => !appOnlyTools.includes(call.name))
            .map((call) => ({
              ...call,
              args: parseStringArguments(call.args),
            })),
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

  const flowControl: FlowControl<S> = {
    // The instructions already hold the whole state, so the previous loop is enough
    // history. With more of it, small models start repeating their old calls.
    composeMessages: async ({
      firstUserQuery,
      history,
      persona,
      state,
      currentLoop,
    }) => {
      const name = persona.name as AnyPersona;
      currentState = state;
      onEvent?.({
        type: "loopStarted",
        loop: currentLoop,
        round: roundOf(state),
        persona: name,
      });
      ownCall =
        name !== state.step
          ? { name: SWITCH_PERSONA, args: { persona: state.step } }
          : ownCallFor(name, state);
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
              ? nextStep(state)
              : `${nextStep(state)}\n\n${describeRetry(replyInWords, retryTemplate(state))}`,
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
      const errors = results.flatMap((r) =>
        r.status === "failed" ? [r.error] : [],
      );
      const said = generatedMessagesForThisSingleLoop.find(
        (m) => m.role === "assistant",
      );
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

/**
 * Sent after a reply that made no call, such as only the tool's name. The same request would
 * get the same reply, so this one shows the call as JSON, which the app also reads as text.
 */
function describeRetry(lastReply: string, template: OwnCall): string {
  return [
    `Your last reply was ${JSON.stringify(lastReply.slice(0, 200))}. That is not a tool call with arguments, so nothing was saved.`,
    `Reply with this JSON and nothing else. Replace every ${FILL_IN} with real text, and add more items to the list where needed:`,
    JSON.stringify({ name: template.name, arguments: template.args }),
  ].join("\n");
}

function describeLoop<S>(
  messages: readonly Readonly<Message>[],
  state: S,
): LoopEvent<S> {
  return {
    type: "loopFinished",
    loop: messages[0].loop,
    calls: messages.flatMap((m) => {
      if (m.role !== "tool") return [];
      const { toolCallId: id, name, args, result } = m.toolResult;
      const output = result.status === "success" ? result.output : result.error;
      return [{ id, name, args, status: result.status, result: output }];
    }),
    text: messages
      .map((m) => (m.role === "assistant" ? m.content : ""))
      .join(""),
    state,
  };
}
