// The alternatives flow: proposes solutions from a finished discovery. The browser imports
// this too, so keep it free of server code.
import type { Conclusion, Discovery } from "../state";

export type AlternativesPersona = "proposer" | "assessor" | "comparer";

export type Level = "low" | "medium" | "high";
export type Duration = "days" | "weeks" | "months" | "quarters";
export type StakeholderRole =
  "decides" | "pays" | "uses" | "affected" | "blocks";
export type Reversibility = "easy" | "costly" | "oneWay";

export const LEVELS: Level[] = ["low", "medium", "high"];
export const DURATIONS: Duration[] = ["days", "weeks", "months", "quarters"];
export const STAKEHOLDER_ROLES: StakeholderRole[] = [
  "decides",
  "pays",
  "uses",
  "affected",
  "blocks",
];
export const REVERSIBILITIES: Reversibility[] = ["easy", "costly", "oneWay"];

/** A conclusion that the alternative acts on, and how. */
export type Addressed = { discoveryKey: string; how: string };

export type Stakeholder = {
  who: string;
  role: StakeholderRole;
  change: string;
};
/** A real case from the case library, and why it is mentioned. */
export type CaseRef = {
  caseId: string;
  title: string;
  note: string;
  /** How similar the case is to the option, from 0 to 1. Not set for a case the model named. */
  score?: number;
};
export type Risk = {
  risk: string;
  likelihood: Level;
  mitigation: string;
  /** A case where something like this option failed. */
  failedCase?: CaseRef;
};

export type Assessment = {
  fixesRootCause: boolean;
  benefit: { level: Level; metric: string; description: string };
  cost: { build: Level; run: Level; description: string };
  time: { firstValue: Duration; fullDeployment: Duration };
  stakeholders: Stakeholder[];
  risks: Risk[];
  /** What it relies on that discovery left open: what to check before deciding. */
  assumptions: string[];
  reversibility: Reversibility;
};

export type Alternative = {
  id: string;
  title: string;
  /** What gets built or changed, in two or three sentences. */
  approach: string;
  /** True for the option without AI, to see whether AI is worth it at all. */
  isBaseline: boolean;
  addresses: Addressed[];
  /** The cases the idea comes from. */
  inspiredBy?: CaseRef[];
  /** How many times the option was changed with cases that worked. */
  revision?: number;
  /** True once the cases support it well enough, or the rounds ran out. */
  isFinal?: boolean;
  assessment?: Assessment;
  /** What you give up with this option, compared with the others. */
  tradeOffs?: string[];
};

/** What the client named as limits, before any option was proposed. Empty when not given. */
export type Limits = {
  budget: string;
  deadline: string;
  mustKeep: string;
  rules: string;
  other: string;
};

export const LIMIT_QUESTIONS: {
  id: keyof Limits;
  label: string;
  hint: string;
}[] = [
  {
    id: "budget",
    label: "Budget",
    hint: "For building it, and for running it each month",
  },
  {
    id: "deadline",
    label: "Deadline",
    hint: "When it has to work, and why then",
  },
  {
    id: "mustKeep",
    label: "Systems and tools to keep",
    hint: "Such as the ticketing tool or the order database",
  },
  {
    id: "rules",
    label: "Rules",
    hint: "Privacy, compliance, contracts, or what may not be automated",
  },
  {
    id: "other",
    label: "Anything else",
    hint: "Team size, skills, earlier attempts",
  },
];

export const noLimits: Limits = {
  budget: "",
  deadline: "",
  mustKeep: "",
  rules: "",
  other: "",
};

/** What the flow works from. It doesn't change during a run. */
export type Brief = {
  discoveries: Discovery[];
  conclusions: Conclusion[];
  limits: Limits;
};

export type AlternativesState = {
  step: AlternativesPersona;
  alternatives: Alternative[];
  isFinished: boolean;
};

export const initialAlternativesState: AlternativesState = {
  step: "proposer",
  alternatives: [],
  isFinished: false,
};

/** The options that were assessed, which the comparison covers. */
export function assessed(state: AlternativesState): Alternative[] {
  return state.alternatives.filter((a) => a.assessment);
}

/** The assessed options that the comparison hasn't covered yet. */
export function needingTradeOffs(state: AlternativesState): Alternative[] {
  return assessed(state).filter((a) => !a.tradeOffs);
}
