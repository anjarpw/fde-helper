// Server only: @anjarpw/agentic-persona 0.2.0 can't be bundled for the browser.
import { NativeRunner, SWITCH_PERSONA, generateUUID } from "@anjarpw/agentic-persona";
import type { FlowControl, LLModelWrapper, Message } from "@anjarpw/agentic-persona";
import type { LoopEvent } from "./events";
import { createPersonas, describeNextStep } from "./personas";
import { initialState as emptyState, type AgentState, type PersonaName } from "./state";
import type { AskHuman } from "./tools";

const LOOPS_PER_ROUND = 25;
const MAX_REMINDERS = 5;

export type AgentOptions = {
  model: LLModelWrapper;
  problemStatement: string;
  askHuman: AskHuman;
  /** Stops after this many rounds, even with discoveries still open. */
  maxRounds?: number;
  picksPerRound?: number;
  /** Called after every loop. Store the state to resume a failed run with `initialState`. */
  onState?: (state: AgentState) => void;
  /** Called when a loop starts and when its tools have run. */
  onEvent?: (event: LoopEvent) => void;
  initialState?: AgentState;
};

/** "stopped" means the model kept answering in words. */
export type AgentStatus = "completed" | "roundLimit" | "stopped";

export type AgentResult = {
  status: AgentStatus;
  state: AgentState;
  /** The model's last answer in words. */
  reply: string;
};

function createFlowControl({
  onState,
  onEvent,
}: Pick<AgentOptions, "onState" | "onEvent">): FlowControl<AgentState> {
  return {
    // The instructions already hold the whole state, so the previous loop is enough
    // history. With more of it, small models start repeating their old calls.
    composeMessages: async ({ firstUserQuery, history, persona, state, currentLoop }) => {
      onEvent?.({
        type: "loopStarted",
        loop: currentLoop,
        round: state.round,
        persona: persona.name as PersonaName,
      });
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
          content: describeNextStep(persona.name, state),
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
      onState?.(state);
      onEvent?.(describeLoop(generatedMessagesForThisSingleLoop, state));
      // A reply in words is not kept: small models would copy it instead of calling a tool.
      return [
        ...history,
        ...generatedMessagesForThisSingleLoop.filter(
          (m) => m.role !== "assistant" || m.toolCalls.length > 0,
        ),
      ];
    },
  };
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
    discoveries: state.discoveries,
    conclusions: state.conclusions,
  };
}

/** Repeats pick, ask, answer and conclude until discovery is complete or the rounds run out. */
export async function runAgent({
  model,
  problemStatement,
  askHuman,
  maxRounds = 5,
  picksPerRound = 8,
  onState,
  onEvent,
  initialState = emptyState,
}: AgentOptions): Promise<AgentResult> {
  // The runner reports a tool's error to the model, which would only ask again.
  // When the person can't be reached, the run has to end instead.
  let humanFailure: { error: unknown } | null = null;
  const personas = createPersonas(async (questions) => {
    try {
      return await askHuman(questions);
    } catch (error) {
      humanFailure = { error };
      throw error;
    }
  }, picksPerRound);

  const statusOf = (state: AgentState): AgentResult["status"] => {
    if (state.isFinished) return "completed";
    return state.round > maxRounds ? "roundLimit" : "stopped";
  };
  const isOver = (state: AgentState) => humanFailure !== null || statusOf(state) !== "stopped";

  if (isOver(initialState)) {
    return { status: statusOf(initialState), state: initialState, reply: "" };
  }

  const runner = new NativeRunner<AgentState>({
    personas,
    llModelsByPersona: Object.fromEntries(personas.map((p) => [p.name, model])),
    isTerminatingCondition: (_toolCalls, state) => isOver(state),
    flowControl: createFlowControl({ onState, onEvent }),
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

  if (humanFailure) throw (humanFailure as { error: unknown }).error;
  return { status: statusOf(result.state), ...result };
}
