import type { ReactNode } from "react";
import {
  PERSONA_LABELS,
  callsOf,
  plural,
  summarize,
  type Turn,
} from "@/lib/run-view";
import { muted } from "./styles";

export type Activity = "working" | "waiting" | null;

type Props = {
  turns: Turn[];
  /** What the latest turn is doing. */
  activity: Activity;
  /** How many questions wait for the person. */
  waitingCount?: number;
  /** False for a flow without rounds. */
  groupByRound?: boolean;
  /** The id of the open turn, or null for the overview. */
  selectedId: number | null;
  onSelect: (id: number | null) => void;
};

export function RunSidebar({
  turns,
  activity,
  waitingCount = 0,
  groupByRound = true,
  selectedId,
  onSelect,
}: Props) {
  const rounds = groupByRound
    ? [...new Set(turns.map((turn) => turn.round))]
    : [null];
  const activityOf = (turn: Turn): Activity =>
    turn === turns.at(-1) ? activity : null;

  return (
    <nav
      aria-label="Agent activity"
      className="border-b border-zinc-200 p-3 max-md:max-h-[40dvh] max-md:overflow-y-auto md:sticky md:top-0 md:h-dvh md:overflow-y-auto md:border-r md:border-b-0 dark:border-zinc-800"
    >
      <SidebarItem
        isSelected={selectedId === null}
        onClick={() => onSelect(null)}
      >
        <span className="block font-medium">Overview</span>
        {waitingCount > 0 && (
          <span className="block text-xs font-medium text-amber-700 dark:text-amber-400">
            {plural(waitingCount, "question")} waiting for you
          </span>
        )}
      </SidebarItem>

      {rounds.map((round) => (
        <section key={round ?? "all"} className="mt-4">
          {round !== null && (
            <h2 className={`px-3 pb-1 text-xs font-medium ${muted}`}>
              Round {round}
            </h2>
          )}
          <ol className="space-y-0.5">
            {turns
              .filter((turn) => round === null || turn.round === round)
              .map((turn) => (
                <li key={turn.id}>
                  <SidebarItem
                    isSelected={selectedId === turn.id}
                    onClick={() => onSelect(turn.id)}
                  >
                    <TurnLabel turn={turn} activity={activityOf(turn)} />
                  </SidebarItem>
                </li>
              ))}
          </ol>
        </section>
      ))}
    </nav>
  );
}

function TurnLabel({ turn, activity }: { turn: Turn; activity: Activity }) {
  const calls = callsOf(turn);
  const summary = summarize(calls);
  return (
    <>
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-medium">{PERSONA_LABELS[turn.persona]}</span>
        <span className={`text-xs tabular-nums ${muted}`}>
          {plural(calls.length, "tool call")}
        </span>
      </span>
      {summary && <span className={`block text-xs ${muted}`}>{summary}</span>}
      {activity && (
        <span className="flex items-center gap-1.5 text-xs">
          <span
            aria-hidden
            className={`size-1.5 rounded-full ${
              activity === "working"
                ? "animate-pulse bg-blue-600"
                : "bg-amber-500"
            }`}
          />
          {activity === "working" ? "Working…" : "Waiting for your answers"}
        </span>
      )}
    </>
  );
}

function SidebarItem({
  isSelected,
  onClick,
  children,
}: {
  isSelected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isSelected || undefined}
      className={`w-full rounded-md px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 ${
        isSelected
          ? "bg-blue-50 dark:bg-blue-950"
          : "hover:bg-zinc-100 dark:hover:bg-zinc-900"
      }`}
    >
      {children}
    </button>
  );
}
