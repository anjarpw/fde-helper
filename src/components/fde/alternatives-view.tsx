"use client";

import { useState, type ReactNode } from "react";
import type { Alternative, Brief } from "@/agent/alternatives/state";
import {
  PRIORITIES,
  REVERSIBILITY_LABELS,
  capitalize,
  riskLevel,
  sortByPriority,
  type Priority,
} from "@/lib/alternatives-view";
import { muted } from "./styles";

const badge = "rounded px-1.5 py-0.5 text-xs font-medium";
const baselineBadge = `${badge} bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300`;

/** The comparison table, sorted by what the person puts first, and every option in detail. */
export function AlternativesView({
  alternatives,
  conclusions,
}: {
  alternatives: Alternative[];
  conclusions: Brief["conclusions"];
}) {
  const [priority, setPriority] = useState<Priority>("impact");
  const sorted = sortByPriority(alternatives, priority);
  const assessed = sorted.filter((a) => a.assessment);

  return (
    <div className="space-y-10">
      {assessed.length > 0 && (
        <section aria-labelledby="comparison-title" className="space-y-4">
          <div className="space-y-3">
            <h2 id="comparison-title" className="text-lg font-medium">
              Comparison
            </h2>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                What matters most to the client?
              </legend>
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map((p) => (
                  <label
                    key={p.id}
                    title={p.hint}
                    className="cursor-pointer rounded-md border border-zinc-300 px-3 py-1.5 text-sm has-checked:border-blue-600 has-checked:bg-blue-50 has-focus-visible:outline-2 has-focus-visible:outline-blue-600 dark:border-zinc-700 dark:has-checked:bg-blue-950"
                  >
                    <input
                      type="radio"
                      name="priority"
                      value={p.id}
                      checked={priority === p.id}
                      onChange={() => setPriority(p.id)}
                      className="sr-only"
                    />
                    {p.label}
                  </label>
                ))}
              </div>
              <p className={`text-xs ${muted}`}>
                Sorted by{" "}
                {PRIORITIES.find((p) => p.id === priority)?.hint.toLowerCase()}.
              </p>
            </fieldset>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-xl text-left text-sm">
              <thead className={`text-xs ${muted}`}>
                <tr className="border-b border-zinc-200 dark:border-zinc-800">
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Option
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Benefit
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Cost to build / run
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    First value / full
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Root cause
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Highest risk
                  </th>
                  <th scope="col" className="py-2 pl-3 font-medium">
                    Undo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {assessed.map((a) => {
                  const x = a.assessment!;
                  return (
                    <tr key={a.id}>
                      <th scope="row" className="py-2 pr-3 font-medium">
                        <a
                          href={`#option-${a.id}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {a.title}
                        </a>
                        {a.isBaseline && (
                          <span className={`ml-2 ${baselineBadge}`}>No AI</span>
                        )}
                      </th>
                      <td className="px-3 py-2">
                        {capitalize(x.benefit.level)}
                      </td>
                      <td className="px-3 py-2">
                        {capitalize(x.cost.build)} / {x.cost.run}
                      </td>
                      <td className="px-3 py-2">
                        {capitalize(x.time.firstValue)} /{" "}
                        {x.time.fullDeployment}
                      </td>
                      <td className="px-3 py-2">
                        {x.fixesRootCause ? "Fixes it" : "Symptoms only"}
                      </td>
                      <td className="px-3 py-2">
                        {capitalize(riskLevel(x) ?? "none named")}
                      </td>
                      <td className="py-2 pl-3">
                        {REVERSIBILITY_LABELS[x.reversibility]}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-labelledby="options-title" className="space-y-4">
        <h2 id="options-title" className="text-lg font-medium">
          Options
        </h2>
        <ol className="space-y-6">
          {sorted.map((a) => (
            <li key={a.id}>
              <OptionDetails alternative={a} conclusions={conclusions} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function OptionDetails({
  alternative: a,
  conclusions,
}: {
  alternative: Alternative;
  conclusions: Brief["conclusions"];
}) {
  const x = a.assessment;
  const known = new Set(conclusions.map((c) => c.discoverykey));
  return (
    <article
      id={`option-${a.id}`}
      aria-labelledby={`option-${a.id}-title`}
      className="scroll-mt-4 space-y-4 rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800"
    >
      <header className="space-y-1">
        <h3
          id={`option-${a.id}-title`}
          className="flex flex-wrap items-center gap-2 font-medium"
        >
          {a.title}
          {a.isBaseline && <span className={baselineBadge}>No AI</span>}
        </h3>
        <p>{a.approach}</p>
      </header>

      <Part title="Acts on">
        <ul className="space-y-1">
          {a.addresses.map((x) => (
            <li key={x.discoveryKey}>
              <span className="font-mono">{x.discoveryKey}</span>
              {!known.has(x.discoveryKey) && (
                <span className={muted}> (no conclusion)</span>
              )}
              : {x.how}
            </li>
          ))}
        </ul>
      </Part>

      {x ? (
        <>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <Fact term={`Benefit: ${x.benefit.level}`}>
              {x.benefit.description}{" "}
              <span className={muted}>Metric: {x.benefit.metric}</span>
            </Fact>
            <Fact term={`Cost: ${x.cost.build} to build, ${x.cost.run} to run`}>
              {x.cost.description}
            </Fact>
            <Fact term="Time">
              First value in {x.time.firstValue}, fully deployed in{" "}
              {x.time.fullDeployment}.
            </Fact>
            <Fact term="Root cause and undo">
              {x.fixesRootCause
                ? "Fixes the root cause."
                : "Eases the symptoms only."}{" "}
              {REVERSIBILITY_LABELS[x.reversibility]} to undo.
            </Fact>
          </dl>
          <List
            title="Stakeholders"
            items={x.stakeholders.map(
              (s) => `${s.who} (${s.role}): ${s.change}`,
            )}
          />
          <List
            title="Risks"
            items={x.risks.map(
              (r) => `${r.risk} (${r.likelihood} likelihood). ${r.mitigation}`,
            )}
          />
          <List title="Check before deciding" items={x.assumptions} />
        </>
      ) : (
        <p className={muted}>Not assessed yet.</p>
      )}
      {a.tradeOffs && <List title="What you give up" items={a.tradeOffs} />}
    </article>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-1">
      <h4 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
        {title}
      </h4>
      {children}
    </section>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
        {term}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Part title={title}>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </Part>
  );
}
