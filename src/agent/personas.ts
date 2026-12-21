import type { Persona } from "@anjarpw/agentic-persona";
import { checklistKeys, readSkill } from "./skills";
import {
  conclusionFor,
  needingConclusion,
  needingQuestions,
  openDiscoveries,
  questionCount,
  questionTarget,
  questionsThisRound,
  type AgentState,
  type Discovery,
  type PersonaName,
  type Question,
} from "./state";
import {
  askHumanTool,
  conclude,
  finishDiscovery,
  saveQuestions,
  upsertDiscoveries,
  type AskHuman,
} from "./tools";

type PersonaSpec = {
  name: PersonaName;
  shortDescription: string;
  /** The part of the state that the skill says is listed at the end. */
  context: (state: AgentState) => string[];
  tools: Persona<AgentState>["tools"];
};

const listOrNone = (lines: string[]) => (lines.length > 0 ? lines : ["- none"]);

const soFar = (state: AgentState, key: string) => {
  const conclusion = conclusionFor(state, key);
  return conclusion
    ? ` Conclusion so far (${conclusion.weight} certainty): ${conclusion.conclusion}`
    : "";
};

const describeOpen = (state: AgentState, d: Discovery) =>
  `- \`${d.key}\` (open, weight ${d.weight}): ${d.description}${soFar(state, d.key)}`;

function describeQuestion(state: AgentState, q: Question): string {
  const shares = Object.entries(q.discoveryKeys)
    .map(([key, share]) => `\`${key}\` ${Number(share.toFixed(2))}`)
    .join(", ");
  const answer = state.answers.find((a) => a.questionId === q.id);
  const reply = answer ? JSON.stringify(String(answer.answer)) : "(no answer)";
  return `- ${q.id} (${shares}): ${q.question} ${reply}`;
}

/** Older questions matter only for what is still open, which keeps the prompt short. */
function earlierQuestions(state: AgentState): Question[] {
  const open = openDiscoveries(state);
  return state.questions.filter(
    (q) => q.round < state.round && open.some((d) => d.key in q.discoveryKeys),
  );
}

function completedConclusions(state: AgentState): string[] {
  return state.discoveries
    .filter((d) => d.isCompleted)
    .map((d) => `- \`${d.key}\` (completed): ${conclusionFor(state, d.key)?.conclusion}`);
}

/** What to do now, sent as the last message of every loop. */
export function describeNextStep(name: string, state: AgentState): string {
  if (name !== state.step) {
    return `Your part is done. Call switch_persona with ${state.step}.`;
  }
  switch (state.step) {
    case "discovery":
      return "Next step: call upsert_discoveries with the items for this round, or finish_discovery if nothing is left that would change the plan.";
    case "questionaire": {
      const needing = needingQuestions(state).map(
        (d) => `${d.key} (${questionTarget(state, d) - questionCount(state, d.key)} more)`,
      );
      return needing.length > 0
        ? `Next step: call save_questions. Questions still needed: ${needing.join(", ")}.`
        : "Next step: every discovery has enough questions. Call ask_human.";
    }
    case "analyzer":
      return `Next step: call conclude for: ${needingConclusion(state)
        .map((d) => d.key)
        .join(", ")}.`;
  }
}

function createPersona(spec: PersonaSpec): Persona<AgentState> {
  return {
    name: spec.name,
    shortDescription: async () => spec.shortDescription,
    longDescription: async (state) =>
      // After its turn, a persona only has to hand over, so it needs no instructions.
      spec.name === state.step
        ? [readSkill(spec.name).trim(), "", "## This round", "", ...spec.context(state)].join("\n")
        : describeNextStep(spec.name, state),
    tools: spec.tools,
  };
}

export function createPersonas(
  askHuman: AskHuman,
  picksPerRound: number,
): Persona<AgentState>[] {
  const specs: PersonaSpec[] = [
    {
      name: "discovery",
      shortDescription: "switch to me to pick what to find out next",
      context: (state) => [
        `N: ${picksPerRound}`,
        "",
        "Previous discoveries:",
        ...listOrNone([
          ...openDiscoveries(state).map((d) => describeOpen(state, d)),
          ...completedConclusions(state),
        ]),
      ],
      tools: [upsertDiscoveries(checklistKeys(), picksPerRound), finishDiscovery],
    },
    {
      name: "questionaire",
      shortDescription: "switch to me to write the questions and ask the client",
      context: (state) => [
        "Open discoveries:",
        ...listOrNone(openDiscoveries(state).map((d) => describeOpen(state, d))),
        "",
        "Questions saved this round:",
        ...listOrNone(
          questionsThisRound(state).map(
            (q) => `- ${q.id} (${Object.keys(q.discoveryKeys).join(", ")}): ${q.question}`,
          ),
        ),
        "",
        "Earlier questions:",
        ...listOrNone(earlierQuestions(state).map((q) => describeQuestion(state, q))),
      ],
      tools: [saveQuestions, askHumanTool(askHuman)],
    },
    {
      name: "analyzer",
      shortDescription: "switch to me to turn the client's answers into conclusions",
      context: (state) => [
        "Open discoveries:",
        ...listOrNone(needingConclusion(state).map((d) => describeOpen(state, d))),
        "",
        "Questions and answers:",
        ...listOrNone(
          [...earlierQuestions(state), ...questionsThisRound(state)].map((q) =>
            describeQuestion(state, q),
          ),
        ),
        "",
        "Completed discoveries:",
        ...listOrNone(completedConclusions(state)),
      ],
      tools: [conclude],
    },
  ];
  return specs.map(createPersona);
}
