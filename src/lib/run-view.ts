// Turns the events of a run into what the sidebar shows.
import type { LoopEvent, ToolCallRecord } from "@/agent/events";
import type { AnyPersona } from "@/agent/events";

export const PERSONA_LABELS: Record<AnyPersona, string> = {
  discovery: "Discovery",
  questionaire: "Questionnaire",
  analyzer: "Analyzer",
  proposer: "Proposer",
  assessor: "Assessor",
  comparer: "Comparer",
};

export type Loop = { calls: ToolCallRecord[]; text: string };

/** Consecutive loops of one persona. */
export type Turn = { id: number; round: number; persona: AnyPersona; loops: Loop[] };

export function addEvent<S>(turns: Turn[], event: LoopEvent<S>): Turn[] {
  const last = turns.at(-1);
  if (event.type === "loopStarted") {
    // Compared by persona only: the analyzer hands over after the round number went up, and
    // a continued run goes on with the persona it stopped at.
    if (last?.persona === event.persona) return turns;
    const { round, persona } = event;
    return [...turns, { id: turns.length + 1, round, persona, loops: [] }];
  }
  if (!last) return turns;
  const { calls, text } = event;
  return [...turns.slice(0, -1), { ...last, loops: [...last.loops, { calls, text }] }];
}

export function callsOf(turn: Turn): ToolCallRecord[] {
  return turn.loops.flatMap((loop) => loop.calls);
}

export function plural(count: number, noun: string, nouns = `${noun}s`): string {
  return `${count} ${count === 1 ? noun : nouns}`;
}

const field = (value: unknown, key: string) =>
  (value as Record<string, unknown> | null | undefined)?.[key];
const list = (value: unknown, key: string): unknown[] => {
  const found = field(value, key);
  return Array.isArray(found) ? found : [];
};

/** What the calls achieved together, in a few words. Empty when there is nothing to tell. */
export function summarize(calls: ToolCallRecord[]): string {
  const done = (name: string) =>
    calls.filter((call) => call.name === name && call.status === "success");
  // Only what the tool accepted counts, as it can leave out parts of a call.
  const verdicts = done("conclude").flatMap((call) => {
    const concluded = list(call.result, "concluded");
    return list(call.args, "conclusions").filter((v) =>
      concluded.includes(field(v, "discoverykey")),
    );
  });
  const withVerdict = (verdict: string) =>
    verdicts.filter((v) => field(v, "verdict") === verdict).length;

  const picked = done("upsert_discoveries").flatMap((c) => list(c.result, "picked")).length;
  const saved = done("save_questions").reduce(
    (sum, call) => sum + Number(field(call.result, "saved") ?? 0),
    0,
  );
  const asked = done("ask_human");
  const answered = asked.flatMap((call) => list(call.result, "answers")).length;
  const skipped = asked.flatMap((call) => list(call.result, "skipped")).length;
  const failed = calls.filter((call) => call.status === "failed").length;

  const summary = [
    picked > 0 && `${plural(picked, "discovery", "discoveries")} picked`,
    done("finish_discovery").length > 0 && "nothing left to find out",
    saved > 0 && `${plural(saved, "question")} saved`,
    asked.length > 0 && `${answered} answered`,
    skipped > 0 && `${skipped} skipped`,
    verdicts.length > 0 && `${withVerdict("completed")} completed`,
    withVerdict("open") > 0 && `${withVerdict("open")} still open`,
    failed > 0 && `${failed} failed`,
  ]
    .filter(Boolean)
    .join(", ");
  return summary.charAt(0).toUpperCase() + summary.slice(1);
}
