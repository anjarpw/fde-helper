// Turns the events of a run into what the page shows.
import type { RunEvent, ToolCallRecord } from "@/agent/events";
import type { Conclusion, Discovery, PersonaName, Question } from "@/agent/state";

export const PERSONA_LABELS: Record<PersonaName, string> = {
  discovery: "Discovery",
  questionaire: "Questionnaire",
  analyzer: "Analyzer",
};

export type Loop = { loop: number; calls: ToolCallRecord[]; text: string };

/** Consecutive loops of one persona. */
export type Turn = { id: number; round: number; persona: PersonaName; loops: Loop[] };

export type RunEnd = Extract<
  RunEvent,
  { type: "runFinished" | "runFailed" | "runCancelled" }
>;

export type RunView = {
  /** Index of the next event, so that events replayed after a reconnect are skipped. */
  nextIndex: number;
  problemStatement: string;
  turns: Turn[];
  /** The questions the run is waiting on, if any. */
  questions: Question[] | null;
  discoveries: Discovery[];
  conclusions: Conclusion[];
  end: RunEnd | null;
};

export const emptyRunView: RunView = {
  nextIndex: 0,
  problemStatement: "",
  turns: [],
  questions: null,
  discoveries: [],
  conclusions: [],
  end: null,
};

export function applyEvent(
  view: RunView,
  { index, event }: { index: number; event: RunEvent },
): RunView {
  if (index < view.nextIndex) return view;
  return { ...view, ...changesFrom(view, event), nextIndex: index + 1 };
}

function changesFrom(view: RunView, event: RunEvent): Partial<RunView> {
  switch (event.type) {
    case "runStarted":
      return { problemStatement: event.problemStatement };
    case "loopStarted": {
      // Compared by persona only: the analyzer hands over after the round number went up.
      if (view.turns.at(-1)?.persona === event.persona) return {};
      const { loop: id, round, persona } = event;
      return { turns: [...view.turns, { id, round, persona, loops: [] }] };
    }
    case "loopFinished": {
      const { loop, calls, text, discoveries, conclusions } = event;
      const turns = view.turns.map((turn, i) =>
        i === view.turns.length - 1
          ? { ...turn, loops: [...turn.loops, { loop, calls, text }] }
          : turn,
      );
      return { turns, discoveries, conclusions };
    }
    case "questionsAsked":
      return { questions: event.questions };
    case "answersReceived":
      return { questions: null };
    case "runFinished":
    case "runFailed":
    case "runCancelled":
      return { end: event, questions: null };
  }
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
  const verdicts = done("conclude").flatMap((call) => list(call.args, "conclusions"));
  const withVerdict = (verdict: string) =>
    verdicts.filter((v) => field(v, "verdict") === verdict).length;

  const picked = done("upsert_discoveries").flatMap((c) => list(c.args, "discoveries")).length;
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
