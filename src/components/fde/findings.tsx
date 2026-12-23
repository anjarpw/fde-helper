import type { Conclusion, Discovery } from "@/agent/state";
import { muted, secondaryButton } from "./styles";

type Props = {
  discoveries: Discovery[];
  conclusions: Conclusion[];
  /** Shown as a Solve button on each open discovery when given. */
  onSolve?: (key: string) => void;
  disabled?: boolean;
};

export function Findings({
  discoveries,
  conclusions,
  onSolve,
  disabled,
}: Props) {
  if (discoveries.length === 0) return null;
  const byWeight = [...discoveries].sort((a, b) => b.weight - a.weight);
  const completed = discoveries.filter((d) => d.isCompleted).length;
  return (
    <section aria-labelledby="findings-title" className="space-y-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="findings-title" className="text-lg font-medium">
          Discoveries
        </h2>
        <span className={`text-sm tabular-nums ${muted}`}>
          {completed} of {discoveries.length} completed
        </span>
      </div>
      <ul className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {byWeight.map((d) => {
          const conclusion = conclusions.find((c) => c.discoverykey === d.key);
          return (
            <li key={d.key} className="space-y-1 py-3 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-mono font-medium">{d.key}</h3>
                <span className={`flex shrink-0 gap-3 text-xs ${muted}`}>
                  <span className="tabular-nums">
                    Weight {d.weight.toFixed(2)}
                  </span>
                  <span
                    className={
                      d.isCompleted
                        ? "font-medium text-emerald-700 dark:text-emerald-400"
                        : ""
                    }
                  >
                    {d.isCompleted ? "Completed" : "Open"}
                  </span>
                  {onSolve && !d.isCompleted && (
                    <button
                      type="button"
                      disabled={disabled}
                      className={secondaryButton}
                      onClick={() => onSolve(d.key)}
                    >
                      Solve
                    </button>
                  )}
                </span>
              </div>
              <p className={muted}>{d.description}</p>
              {conclusion && (
                <p>
                  {conclusion.conclusion}{" "}
                  <span className={muted}>({conclusion.weight} certainty)</span>
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
