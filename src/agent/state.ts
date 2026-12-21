import {
  DELIVERY_ROWS,
  DISCOVERY_ROWS,
  QUALITY_GATE,
  type Criterion,
  type GateItem,
  type PIECE_KINDS,
  type Row,
  type SpokenPart,
} from "./playbook";

/** A worksheet row holds an answer, or the question to ask the client instead. */
export type RowEntry = { answer: string } | { question: string };

export type Candidate = {
  name: string;
  kind: (typeof PIECE_KINDS)[number];
  inputs: string;
  systems: string;
  volume: string;
  risk: string;
  scores: Record<Criterion, number>;
};

export type CaseState = {
  worksheet: Partial<Record<Row, RowEntry>>;
  candidates: Candidate[];
  firstUseCase: { name: string; reason: string } | null;
  gate: Partial<Record<GateItem, { passed: boolean; note: string }>>;
  spokenAnswer: Record<SpokenPart, string> | null;
};

export const initialState: CaseState = {
  worksheet: {},
  candidates: [],
  firstUseCase: null,
  gate: {},
  spokenAnswer: null,
};

export const MIN_CANDIDATES = 3;
export const MAX_CANDIDATES = 5;

export const PERSONA_ORDER = [
  "discovery",
  "strategist",
  "delivery",
  "reviewer",
  "presenter",
] as const;

export type PersonaName = (typeof PERSONA_ORDER)[number];

export function totalScore(candidate: Candidate): number {
  return Object.values(candidate.scores).reduce((sum, score) => sum + score, 0);
}

export function rankedCandidates(state: CaseState): Candidate[] {
  return state.candidates.toSorted((a, b) => totalScore(b) - totalScore(a));
}

/** What a persona still has to do. Empty when it can hand over. */
export function remainingWork(persona: PersonaName, state: CaseState): string[] {
  switch (persona) {
    case "discovery":
      return DISCOVERY_ROWS.filter((row) => !state.worksheet[row]);
    case "strategist": {
      const missing = MIN_CANDIDATES - state.candidates.length;
      return [
        ...(missing > 0 ? [`score ${missing} more piece(s)`] : []),
        ...(state.firstUseCase ? [] : ["pick the first use case"]),
      ];
    }
    case "delivery":
      return DELIVERY_ROWS.filter((row) => !state.worksheet[row]);
    case "reviewer":
      return Object.keys(QUALITY_GATE).filter(
        (item) => !state.gate[item as GateItem],
      );
    case "presenter":
      return state.spokenAnswer ? [] : ["write the spoken answer"];
  }
}

export function nextPersona(persona: PersonaName): PersonaName | null {
  return PERSONA_ORDER[PERSONA_ORDER.indexOf(persona) + 1] ?? null;
}
