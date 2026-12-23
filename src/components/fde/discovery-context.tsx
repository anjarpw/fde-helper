import type { AgentState } from "@/agent/state";
import { muted } from "./styles";

/** The discovery the proposer was given: what is known for each item, as it reads it. */
export function DiscoveryContext({ state }: { state: AgentState }) {
  return (
    <details className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800">
      <summary className="cursor-pointer font-medium">
        What the options are based on ({state.discoveries.length} discoveries)
      </summary>
      <p className={`${muted} mt-3`}>
        The proposer is given these conclusions from the discovery, together
        with the client&apos;s limits above. It writes each option to act on
        some of them.
      </p>
      {state.discoveries.length === 0 ? (
        <p className="mt-3">Nothing was discovered.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {state.discoveries.map((d) => {
            const found = state.conclusions.find(
              (c) => c.discoverykey === d.key,
            );
            return (
              <li key={d.key} className="space-y-0.5">
                <p>
                  <span className="font-mono">{d.key}</span>{" "}
                  <span className={muted}>
                    ({d.isCompleted ? "completed" : "still open"}
                    {found ? `, ${found.weight} certainty` : ""})
                  </span>
                </p>
                <p>{found ? found.conclusion : "Nothing is known yet."}</p>
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
