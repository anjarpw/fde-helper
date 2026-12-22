import { SWITCH_PERSONA, type Persona } from "@anjarpw/agentic-persona";
import { checklistKeys, readSkill } from "./skills";
import {
  conclusionFor,
  needingConclusion,
  openDiscoveries,
  questionTarget,
  questionsThisRound,
  type AgentState,
  type Discovery,
  type PersonaName,
  type Question,
} from "./state";
import {
  NEW_DISCOVERY_SHAPE,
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

/**
 * Everything asked and known so far, right before the request for new questions. The gaps
 * come last, because small models copy the old questions when those are the last they read.
 */
function describeKnown(state: AgentState): string[] {
  if (state.questions.length === 0) return [];
  const relevant = new Set(earlierQuestions(state));
  const gaps = openDiscoveries(state).flatMap((d) => {
    const conclusion = conclusionFor(state, d.key)?.conclusion;
    return conclusion ? [`- \`${d.key}\`: ${conclusion}`] : [];
  });
  return [
    "Already asked. These are done, so do not write them again, not even in other words:",
    // The answers to the rest are summed up in the completed conclusions.
    ...state.questions.map((q) =>
      relevant.has(q) ? describeQuestion(state, q) : `- ${q.id}: ${q.question}`,
    ),
    "",
    "Completed, so ask nothing about these:",
    ...listOrNone(completedConclusions(state)),
    "",
    "Still open. Ask only for what these conclusions leave unanswered:",
    ...listOrNone(gaps),
    "",
  ];
}

/**
 * The next call when there is only one possible: handing over, or asking the person.
 * The app makes it itself, so the run can't get stuck on a model that doesn't.
 */
export function onlyPossibleCall(
  name: string,
  state: AgentState,
): { name: string; args: unknown } | null {
  if (name !== state.step) return { name: SWITCH_PERSONA, args: { persona: state.step } };
  if (state.step === "questionaire" && questionsThisRound(state).length > 0) {
    return { name: "ask_human", args: {} };
  }
  return null;
}

/** What the model has to do now, sent as the last message of every loop. */
export function describeNextStep(state: AgentState): string {
  switch (state.step) {
    case "discovery": {
      const open = openDiscoveries(state).map((d) => d.key);
      const completed = state.discoveries.filter((d) => d.isCompleted).map((d) => d.key);
      const unused = checklistKeys().filter((key) => !state.discoveries.some((d) => d.key === key));
      return [
        ...(completed.length > 0
          ? [`Completed, never pick these again: ${completed.join(", ")}.`]
          : []),
        ...(open.length > 0 ? [`Still open, pick these again: ${open.join(", ")}.`] : []),
        `New items to choose from: ${unused.join(", ") || "none"}.`,
        "",
        `Next step: call upsert_discoveries with the items for this round, or finish_discovery if nothing is left that would change the plan. ${NEW_DISCOVERY_SHAPE}`,
      ].join("\n");
    }
    case "questionaire": {
      const targets = openDiscoveries(state).map((d) => `${d.key} ${questionTarget(state, d)}`);
      const request = [
        "Next step: call save_questions once, with the questions for all open discoveries in one list, then call ask_human.",
        `Questions that should cover each discovery: ${targets.join(", ")}.`,
        "One question can count for several.",
        ...(state.questions.length > 0
          ? ["Every question must be new and start from a gap in the open conclusions above."]
          : []),
      ].join(" ");
      return [...describeKnown(state), request].join("\n");
    }
    case "analyzer":
      return `Next step: call conclude for: ${needingConclusion(state)
        .map((d) => d.key)
        .join(", ")}.`;
  }
}

/** Marks what the model has to fill in. A call that still contains it is not used. */
export const FILL_IN = "FILL_IN";

/**
 * Sent after a reply that made no call, such as only the tool's name. The same request would
 * get the same reply, so this one shows the call as JSON, which the app also reads as text.
 */
export function describeRetry(lastReply: string, state: AgentState): string {
  const template = {
    discovery: () => ({
      name: "upsert_discoveries",
      arguments: { discoveries: [{ key: FILL_IN, description: FILL_IN, weight: 0.8 }] },
    }),
    questionaire: () => ({
      name: "save_questions",
      arguments: {
        questions: openDiscoveries(state).map((d) => ({
          question: FILL_IN,
          discoveryKeys: { [d.key]: 1 },
        })),
      },
    }),
    analyzer: () => ({
      name: "conclude",
      arguments: {
        conclusions: needingConclusion(state).map((d) => ({
          discoverykey: d.key,
          questionIds: ["q1"],
          conclusion: FILL_IN,
          weight: "medium",
          verdict: "open",
        })),
      },
    }),
  }[state.step]();
  return [
    `Your last reply was ${JSON.stringify(lastReply.slice(0, 200))}. That is not a tool call with arguments, so nothing was saved.`,
    `Reply with this JSON and nothing else. Replace every ${FILL_IN} with real text, and add more items to the list where needed:`,
    JSON.stringify(template),
  ].join("\n");
}

function createPersona(spec: PersonaSpec): Persona<AgentState> {
  return {
    name: spec.name,
    shortDescription: async () => spec.shortDescription,
    longDescription: async (state) =>
      [readSkill(spec.name).trim(), "", "## This round", "", ...spec.context(state)].join("\n"),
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
