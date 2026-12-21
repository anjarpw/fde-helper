import type { Persona } from "@anjarpw/agentic-persona";
import {
  DELIVERY_ROWS,
  DISCOVERY_ROWS,
  QUALITY_GATE,
  ROWS,
  RULES,
  type GateItem,
  type Row,
} from "./playbook";
import {
  MIN_CANDIDATES,
  nextPersona,
  rankedCandidates,
  remainingWork,
  totalScore,
  type CaseState,
  type PersonaName,
} from "./state";
import {
  pickFirstUseCase,
  reviewPlan,
  scorePiece,
  worksheetTools,
  writeSpokenAnswer,
} from "./tools";

type PersonaSpec = {
  name: PersonaName;
  shortDescription: string;
  role: string[];
  /** The questions or checks still open, spelled out for the model. */
  details?: (state: CaseState) => string[];
  nextAction: (state: CaseState) => string;
  tools: Persona<CaseState>["tools"];
};

const NO_INVENTING =
  "Never invent facts or numbers about the client. If the case does not give one, call ask_client.";

/** The open rows of one playbook step, as small models lose track of more. */
function openRows(rows: readonly Row[], state: CaseState): string[] {
  const open = rows.filter((row) => !state.worksheet[row]);
  const step = (row: Row) => ROWS[row].split(":")[0];
  return open
    .filter((row) => step(row) === step(open[0]))
    .map((row) => `- ${row}: ${ROWS[row]}`);
}

function describeCase(state: CaseState): string[] {
  const rows = (Object.keys(ROWS) as Row[]).flatMap((row) => {
    const entry = state.worksheet[row];
    if (!entry) return [];
    return "answer" in entry
      ? [`- ${row}: ${entry.answer}`]
      : [`- ${row}: UNKNOWN, ask the client: ${entry.question}`];
  });
  const pieces = rankedCandidates(state).map(
    (c, index) =>
      `- piece ranked ${index + 1}: "${c.name}" (${c.kind}), total ${totalScore(c)}/40; inputs: ${c.inputs}; systems: ${c.systems}; volume: ${c.volume}; risk: ${c.risk}`,
  );
  const pick = state.firstUseCase
    ? [`- first use case: ${state.firstUseCase.name}, because ${state.firstUseCase.reason}`]
    : [];
  const gaps = Object.entries(state.gate)
    .filter(([, check]) => !check.passed)
    .map(([item, check]) => `- gap: ${QUALITY_GATE[item as GateItem]}. ${check.note}`);

  const lines = [...rows, ...pieces, ...pick, ...gaps];
  return lines.length > 0 ? lines : ["- nothing yet"];
}

function createPersona(spec: PersonaSpec): Persona<CaseState> {
  return {
    name: spec.name,
    shortDescription: async () => spec.shortDescription,
    longDescription: async (state) =>
      [
        ...spec.role,
        "",
        "Rules:",
        ...RULES.map((rule) => `- ${rule}`),
        "",
        "The case so far:",
        ...describeCase(state),
        "",
        "Work only by calling tools. Do not answer in text.",
      ].join("\n"),
    tools: spec.tools,
  };
}

/** What the persona should do now, sent as the last message of every loop. */
export function describeNextStep(name: PersonaName, state: CaseState): string {
  const next = nextPersona(name);
  if (next && remainingWork(name, state).length === 0) {
    return `Your part is done. Call switch_persona with ${next}.`;
  }
  const spec = specs.find((s) => s.name === name)!;
  return [
    ...(spec.details ? ["Still open:", ...spec.details(state)] : []),
    `Next step: ${spec.nextAction(state)}`,
  ].join("\n");
}

const specs: PersonaSpec[] = [
  {
    name: "discovery",
    shortDescription:
      "switch to me to frame the problem, map the workflow and define success",
    role: [
      "You are a Forward Deployed Engineer in discovery. You turn a vague client request into a framed problem, a map of today's workflow and a measure of success.",
      "Do not propose a model or tool. Go back to the workflow and the metric.",
      "If you suggest a target or an owner the case does not give, mark it as proposed.",
      "If nobody knows the baseline, make measuring it part of week one and say so.",
      NO_INVENTING,
    ],
    details: (state) => openRows(DISCOVERY_ROWS, state),
    nextAction: () =>
      "reread the client's message. Call fill_rows for every open row it answers, using its numbers and names. Call ask_client only for open rows it says nothing about.",
    tools: worksheetTools(DISCOVERY_ROWS),
  },
  {
    name: "strategist",
    shortDescription:
      "switch to me to split the work into pieces, score them and pick the first use case",
    role: [
      "You are a Forward Deployed Engineer who decomposes the workflow into three to five pieces that do not overlap and together cover it, then picks the first use case.",
      "Value is roughly volume times handle time. Start with something high-volume, low-stakes and well instrumented. Avoid starting with disputes or angry complaints.",
      "If the client wants many processes automated at once, rank them on volume, handle time and stakes, then ship the one that earns trust and data first.",
      "Write unknown for a volume the case does not give.",
    ],
    details: (state) => remainingWork("strategist", state).map((work) => `- ${work}`),
    nextAction: (state) =>
      state.candidates.length < MIN_CANDIDATES
        ? `call score_piece for a part of the workflow that is not scored yet. Already scored: ${
            state.candidates.map((c) => `"${c.name}"`).join(", ") || "none"
          }.`
        : `call pick_first_use_case. The highest total belongs to "${rankedCandidates(state)[0].name}".`,
    tools: [scorePiece, pickFirstUseCase],
  },
  {
    name: "delivery",
    shortDescription:
      "switch to me to design the thin slice, prove it, ship it and hand it over",
    role: [
      "You are a Forward Deployed Engineer who plans the smallest version of the first use case that runs in the real channel with real users, how to prove it, and how to hand it over.",
      "These rows are your proposals, so decide them yourself. Only facts about the client can be unknown.",
      "If data or system access is delayed, propose a slice on a data snapshot or in shadow mode.",
      "If the sponsor wants the full platform soon, offer the thin slice by a date, with a gate that unlocks the next piece.",
      "If someone asks for guaranteed accuracy, promise a measured error rate on a real eval set, human review on high-risk cases and a rollback rule.",
      "If the live agent is sometimes wrong, find the failing part from logs and the eval set, fix that part, and keep the rest running.",
      NO_INVENTING,
    ],
    details: (state) => openRows(DELIVERY_ROWS, state),
    nextAction: () =>
      "call fill_rows for the open rows, and ask_client for the ones only the client can answer.",
    tools: worksheetTools(DELIVERY_ROWS),
  },
  {
    name: "reviewer",
    shortDescription: "switch to me to check the finished plan against the quality gate",
    role: [
      "You are a fair reviewer. Judge the plan only by what is written in the case so far.",
      "An item passes when the case covers it, even briefly: quote that part in the note. More detail would be nice is not a reason to fail it.",
      "An item fails when its information is missing or UNKNOWN: say in the note what is still open.",
    ],
    details: (state) =>
      // A few at a time: small models stall on all 18 checks in one reply.
      remainingWork("reviewer", state)
        .slice(0, 6)
        .map((item) => `- ${item}: ${QUALITY_GATE[item as GateItem]}`),
    nextAction: () => "call review_plan once, with a check for each item listed here.",
    tools: [reviewPlan],
  },
  {
    name: "presenter",
    shortDescription: "switch to me to turn the reviewed plan into a spoken answer",
    role: [
      "You present the plan to the client in about three minutes, with a signpost for each part.",
      "Use only what is in the case so far. Say a number only if it is written there, without giving examples of your own.",
      "Present gaps and UNKNOWN rows as open questions.",
      "If you are pressed on the same question again, answer concretely and add a new layer of detail.",
    ],
    nextAction: () => "call write_spoken_answer.",
    tools: [writeSpokenAnswer],
  },
];

export const personas = specs.map(createPersona);
