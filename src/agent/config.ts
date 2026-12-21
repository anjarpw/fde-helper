// Server only: @anjarpw/agentic-persona 0.2.0 can't be bundled for the browser.
import { SWITCH_PERSONA, generateUUID } from "@anjarpw/agentic-persona";
import type {
  FlowControl,
  LLModelWrapper,
  RunnerConfig,
} from "@anjarpw/agentic-persona";
import { describeNextStep, personas } from "./personas";
import {
  nextPersona,
  remainingWork,
  type CaseState,
  type PersonaName,
} from "./state";

const flowControl: FlowControl<CaseState> = {
  // The instructions already contain the whole case, so the previous loop is
  // enough history. With more of it, small models start repeating their old calls.
  composeMessages: async ({
    firstUserQuery,
    history,
    persona,
    state,
    currentLoop,
  }) => [
    {
      role: "system",
      content: await persona.longDescription(state),
      id: generateUUID(),
      persona: persona.name,
      loop: currentLoop,
    },
    firstUserQuery,
    ...history.filter((m) => m.loop >= currentLoop - 1),
    // Last, where small models pay the most attention. Not stored in the history.
    {
      role: "user",
      content: describeNextStep(persona.name as PersonaName, state),
      id: generateUUID(),
      persona: persona.name,
      loop: currentLoop,
    },
  ],

  // The steps run in order: a persona hands over to the next one, and only when
  // its part was already complete before this reply.
  guardrail: async ({ toolCalls, persona, state }) => {
    const name = persona.name as PersonaName;
    const done = remainingWork(name, state).length === 0;
    return toolCalls.filter((call) => {
      if (call.name !== SWITCH_PERSONA) return true;
      const target = (call.args as { persona?: unknown } | null)?.persona;
      return done && target === nextPersona(name);
    });
  },

  updateHistory: ({ history, generatedMessagesForThisSingleLoop }) => [
    ...history,
    ...generatedMessagesForThisSingleLoop,
  ],
};

/** The FDE playbook as a runner config. Every persona uses the given model. */
export function createConfig(model: LLModelWrapper): RunnerConfig<CaseState> {
  return {
    personas,
    llModelsByPersona: Object.fromEntries(personas.map((p) => [p.name, model])),
    isTerminatingCondition: (_toolCalls, state) => state.spokenAnswer !== null,
    flowControl,
  };
}
