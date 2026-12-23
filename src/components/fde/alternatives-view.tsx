"use client";

import Link from "next/link";
import { CaseCard } from "@/components/cases/case-card";
import type { CaseHit } from "@/database/retrieval";
import type { CaseResponse } from "@/lib/case-search-types";
import type { CaseRef } from "@/agent/alternatives/state";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Alternative, Brief } from "@/agent/alternatives/state";
import {
  PRIORITIES,
  REVERSIBILITY_LABELS,
  capitalize,
  riskLevel,
  sortByPriority,
  type Priority,
} from "@/lib/alternatives-view";
import { TurnDetail } from "./turn-detail";
import type { Turn } from "@/lib/run-view";
import { muted, primaryButton, secondaryButton } from "./styles";

const badge = "rounded px-1.5 py-0.5 text-xs font-medium";
const baselineBadge = `${badge} bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300`;

/** The comparison table, sorted by what the person puts first, and every option in detail. */
export function AlternativesView({
  alternatives,
  conclusions,
  canRun,
  assessing,
  isComparing,
  history,
  onAssess,
  onCompare,
}: {
  alternatives: Alternative[];
  conclusions: Brief["conclusions"];
  /** Whether an LLM is connected, which the assessment and the comparison need. */
  canRun: boolean;
  /** The ids of the options being assessed now. */
  assessing: string[];
  isComparing: boolean;
  /** What each loop did, by part: "assess:a1" or "compare". */
  history: Record<string, Turn[]>;
  onAssess: (id: string) => void;
  onCompare: () => void;
}) {
  const [priority, setPriority] = useState<Priority>("impact");
  const sorted = sortByPriority(alternatives, priority);
  const assessed = sorted.filter((a) => a.assessment);

  const canCompare = assessed.length >= 2 && canRun && !isComparing;
  return (
    <div className="space-y-10">
      <section aria-labelledby="compare-title" className="space-y-2">
        <h2 id="compare-title" className="text-lg font-medium">
          Compare
        </h2>
        <p className="text-sm">
          Assess the options you care about, then compare them. Comparing needs
          at least two assessed options.
        </p>
        <button
          type="button"
          disabled={!canCompare}
          className={primaryButton}
          onClick={onCompare}
        >
          {isComparing ? "Comparing…" : "Compare"}
        </button>
        <HistoryButton title="Comparison history" turns={history.compare} />
        {assessed.length < 2 && (
          <p className={muted}>
            {assessed.length} of 2 assessed options needed.
          </p>
        )}
      </section>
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
              <OptionDetails
                alternative={a}
                conclusions={conclusions}
                canRun={canRun}
                isAssessing={assessing.includes(a.id)}
                turns={history[`assess:${a.id}`]}
                onAssess={() => onAssess(a.id)}
              />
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
  canRun,
  isAssessing,
  turns,
  onAssess,
}: {
  alternative: Alternative;
  conclusions: Brief["conclusions"];
  canRun: boolean;
  isAssessing: boolean;
  turns?: Turn[];
  onAssess: () => void;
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

      {a.inspiredBy && a.inspiredBy.length > 0 && (
        <List
          title="Inspired by cases"
          items={a.inspiredBy.map((c) => (
            <CaseLink key={c.caseId} reference={c} />
          ))}
        />
      )}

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
            items={x.risks.map((r) => (
              <>
                {r.risk} ({r.likelihood} likelihood). {r.mitigation}
                {r.failedCase && (
                  <>
                    {" "}
                    But a case failed with this approach:{" "}
                    <CaseLink reference={r.failedCase} />
                  </>
                )}
              </>
            ))}
          />
          <List title="Check before deciding" items={x.assumptions} />
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!canRun || isAssessing}
            className={secondaryButton}
            onClick={onAssess}
          >
            {isAssessing ? "Assessing…" : "Assess"}
          </button>
          <p className={muted}>Not assessed yet.</p>
          <HistoryButton title={`Assessment of ${a.title}`} turns={turns} />
        </div>
      )}
      {x && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!canRun || isAssessing}
            className={secondaryButton}
            onClick={onAssess}
          >
            {isAssessing ? "Assessing…" : "Reassess"}
          </button>
          <HistoryButton title={`Assessment of ${a.title}`} turns={turns} />
        </div>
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

/** A link that opens a dialog with the case, and why the model used it. */
function CaseLink({ reference }: { reference: CaseRef }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [shownId, setShownId] = useState(reference.caseId);
  const [hit, setHit] = useState<CaseHit | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    fetch("/api/cases/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({ caseId: shownId }),
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body?.error ?? "No case found.");
        setHit((body as CaseResponse).hit);
        setError("");
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : String(e));
      });
    return () => controller.abort();
  }, [isOpen, shownId]);

  function open() {
    setShownId(reference.caseId);
    setHit(null);
    setError("");
    setIsOpen(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <button type="button" className="underline" onClick={open}>
        “{reference.title}”
      </button>{" "}
      {reference.score !== undefined && (
        <strong>{Math.round(reference.score * 100)}% similar</strong>
      )}{" "}
      — {reference.note}
      <dialog
        ref={dialog}
        aria-label={reference.title}
        className="m-auto max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-zinc-300 bg-white p-6 text-zinc-900 backdrop:bg-black/50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        onClose={() => setIsOpen(false)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-medium">{reference.title}</h2>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <div className="mb-4 space-y-1 rounded-lg bg-blue-50 p-4 text-sm dark:bg-blue-950/40">
          <h3 className="font-medium">Why this case is linked</h3>
          {reference.score !== undefined && (
            <p>
              Similarity to this option: {Math.round(reference.score * 100)}%
            </p>
          )}
          <p>{reference.note}</p>
          <Link
            href={`/cases?case=${encodeURIComponent(reference.caseId)}`}
            className="underline"
          >
            Open in the case search
          </Link>
        </div>
        {error && <p role="alert">{error}</p>}
        {!hit && !error && <p className={muted}>Loading the case…</p>}
        {hit && (
          <CaseCard key={hit.id} hit={hit} onOpenCase={setShownId} startOpen />
        )}
      </dialog>
    </>
  );
}

function List({ title, items }: { title: string; items: ReactNode[] }) {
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

/** Shows what the model did in a loop: every tool call, with its arguments and result. */
function HistoryButton({ title, turns }: { title: string; turns?: Turn[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (!turns || turns.length === 0) return null;
  return (
    <>
      <button
        type="button"
        className={secondaryButton}
        onClick={() => dialog.current?.showModal()}
      >
        Tool calls
      </button>
      <dialog
        ref={dialog}
        aria-label={title}
        className="m-auto max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-lg border border-zinc-300 bg-white p-6 text-zinc-900 backdrop:bg-black/50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-medium">{title}</h2>
          <button
            type="button"
            className={secondaryButton}
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <div className="space-y-8">
          {turns.map((turn) => (
            <TurnDetail key={turn.id} turn={turn} />
          ))}
        </div>
      </dialog>
    </>
  );
}
