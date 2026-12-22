import type { ToolCallRecord } from "@/agent/events";
import { PERSONA_LABELS, summarize, type Turn } from "@/lib/run-view";
import { muted } from "./styles";

export function TurnDetail({ turn }: { turn: Turn }) {
  return (
    <section aria-labelledby="turn-title" className="space-y-6">
      <h2 id="turn-title" className="text-lg font-medium">
        Round {turn.round}: {PERSONA_LABELS[turn.persona]}
      </h2>
      {turn.loops.length === 0 && (
        <p className={`text-sm ${muted}`}>No tool has finished yet.</p>
      )}
      <ol className="space-y-6">
        {turn.loops.map(({ calls, text }, index) => (
          <li key={index} className="space-y-6">
            {text && (
              <div className="space-y-1.5">
                <h3 className="text-sm font-medium">The model said</h3>
                <p className="text-sm whitespace-pre-wrap wrap-anywhere">
                  {text}
                </p>
              </div>
            )}
            {calls.map((call) => (
              <ToolCallDetail key={call.id} call={call} />
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}

function ToolCallDetail({ call }: { call: ToolCallRecord }) {
  const hasFailed = call.status === "failed";
  return (
    <article className="rounded-lg border border-zinc-200 dark:border-zinc-800">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h3 className="font-mono text-sm font-medium">{call.name}</h3>
        <span
          className={`text-xs ${hasFailed ? "font-medium text-red-700 dark:text-red-400" : muted}`}
        >
          {hasFailed ? "Failed" : summarize([call]) || "Done"}
        </span>
      </header>
      <div className="space-y-4 p-4">
        <Value label="Arguments" value={call.args} />
        <Value label={hasFailed ? "Error" : "Result"} value={call.result} />
      </div>
    </article>
  );
}

function Value({ label, value }: { label: string; value: unknown }) {
  const isEmpty =
    value === undefined ||
    value === null ||
    (typeof value === "object" && Object.keys(value).length === 0);
  return (
    <div className="space-y-1.5">
      <h4 className={`text-xs font-medium ${muted}`}>{label}</h4>
      {isEmpty ? (
        <p className="text-sm">None</p>
      ) : (
        <pre
          tabIndex={0}
          className="max-h-96 overflow-y-auto rounded-md bg-zinc-100 p-3 text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-zinc-900"
        >
          {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
        </pre>
      )}
    </div>
  );
}
