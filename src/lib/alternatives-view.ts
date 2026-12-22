// Sorts the options by what the person puts first. The model never ranks them.
import {
  DURATIONS,
  LEVELS,
  REVERSIBILITIES,
  type Alternative,
  type Assessment,
} from "@/agent/alternatives/state";

export type Priority = "fast" | "cheap" | "impact" | "safe";

export const PRIORITIES: { id: Priority; label: string; hint: string }[] = [
  {
    id: "fast",
    label: "Fastest",
    hint: "Soonest first value, then soonest full deployment",
  },
  { id: "cheap", label: "Cheapest", hint: "Lowest cost to build and to run" },
  {
    id: "impact",
    label: "Biggest impact",
    hint: "Highest benefit, then fixing the root cause",
  },
  { id: "safe", label: "Safest", hint: "Lowest risk, then easiest to undo" },
];

const rank = <T>(values: readonly T[], value: T) => values.indexOf(value);
const highestRisk = (a: Assessment) =>
  Math.max(-1, ...a.risks.map((r) => rank(LEVELS, r.likelihood)));

/** Lower is better. Every list ends with the other priorities, to break ties. */
const scores: Record<Priority, (a: Assessment) => number[]> = {
  fast: (a) => [
    rank(DURATIONS, a.time.firstValue),
    rank(DURATIONS, a.time.fullDeployment),
  ],
  cheap: (a) => [
    rank(LEVELS, a.cost.build) + rank(LEVELS, a.cost.run),
    rank(LEVELS, a.cost.run),
  ],
  impact: (a) => [-rank(LEVELS, a.benefit.level), a.fixesRootCause ? 0 : 1],
  safe: (a) => [highestRisk(a), rank(REVERSIBILITIES, a.reversibility)],
};

function scoreOf(a: Assessment, first: Priority): number[] {
  const others = PRIORITIES.map((p) => p.id).filter((p) => p !== first);
  return [first, ...others].flatMap((p) => scores[p](a));
}

/** Assessed options sorted by the priority, then the ones not assessed yet, as proposed. */
export function sortByPriority(
  alternatives: Alternative[],
  priority: Priority,
): Alternative[] {
  const assessed = alternatives.filter((a) => a.assessment);
  const scored = assessed.map((a) => ({
    a,
    score: scoreOf(a.assessment!, priority),
  }));
  scored.sort((x, y) => {
    const i = x.score.findIndex((value, n) => value !== y.score[n]);
    return i === -1 ? 0 : x.score[i] - y.score[i];
  });
  return [
    ...scored.map((s) => s.a),
    ...alternatives.filter((a) => !a.assessment),
  ];
}

/** The highest likelihood among the risks, or null without risks. */
export function riskLevel(a: Assessment) {
  const index = highestRisk(a);
  return index === -1 ? null : LEVELS[index];
}

export const REVERSIBILITY_LABELS = {
  easy: "Easy",
  costly: "Costly",
  oneWay: "One-way",
} as const;
export const capitalize = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1);
