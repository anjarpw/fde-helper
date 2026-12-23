"use client";

import { useId, useState } from "react";
import type { CaseCommentary, CaseHit } from "@/lib/case-search-types";
import { muted, secondaryButton } from "../fde/styles";
import { CaseMarkdown } from "./case-markdown";

const OUTCOMES: Record<string, { label: string; className: string }> = {
  positive: {
    label: "Worked",
    className:
      "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  },
  mixed: {
    label: "Mixed",
    className:
      "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  },
  "in-progress": {
    label: "Targets only",
    className: "bg-blue-100 text-blue-900 dark:bg-blue-950 dark:text-blue-200",
  },
  negative: {
    label: "Failed",
    className: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200",
  },
};

const TAGS: Record<string, string> = {
  "similar-problem": "same kind of problem",
  "similar-solution": "same kind of solution",
  "similar-technology": "same kind of technology",
  "similar-context": "same kind of users or setting",
  "graphify-concepts": "shares concepts",
  "graphify-pattern": "same pattern",
};

/** The model's commentary on a case, from asking to its answer. */
export type CommentaryState =
  | { status: "waiting" | "loading" }
  | { status: "done"; commentary: CaseCommentary }
  | { status: "failed"; error: string };

const RELEVANCE: Record<
  CaseCommentary["relevance"],
  { label: string; className: string }
> = {
  high: {
    label: "Close match",
    className:
      "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-200",
  },
  medium: {
    label: "Partial match",
    className:
      "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  },
  low: {
    label: "Loose match",
    className: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  },
};

const EVIDENCE: Record<string, string> = {
  opened: "Figures read in the original source.",
  secondary:
    "Figures read in a case library that links to the original source.",
  excerpt: "Figures read in a search excerpt only.",
};

export function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre className="mt-1 max-h-80 overflow-auto rounded bg-white p-2 text-xs ring-1 ring-zinc-200 dark:bg-zinc-950 dark:ring-zinc-800">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function Commentary({ state }: { state: CommentaryState }) {
  if (state.status === "waiting" || state.status === "loading") {
    return (
      <p className={`text-sm ${muted}`}>
        {state.status === "loading"
          ? "The model is comparing this case with your question…"
          : "Waiting for the model's commentary…"}
      </p>
    );
  }
  if (state.status === "failed") {
    return (
      <p className="text-sm text-amber-800 dark:text-amber-300">
        No commentary: {state.error}
      </p>
    );
  }
  if (state.status !== "done") return null;
  const { commentary } = state;
  const relevance = RELEVANCE[commentary.relevance];
  return (
    <section
      className="space-y-1 rounded-md bg-blue-50 p-3 text-sm dark:bg-blue-950/40"
      aria-label="The model's commentary"
    >
      <h3 className="flex flex-wrap items-center gap-2 font-medium">
        Commentary
        <span
          className={`rounded px-1.5 py-0.5 text-xs font-medium ${relevance.className}`}
        >
          {relevance.label}
        </span>
      </h3>
      {commentary.matches && <p>{commentary.matches}</p>}
      {commentary.differences && (
        <p>
          <span className="font-medium">Differs: </span>
          {commentary.differences}
        </p>
      )}
      {commentary.takeaway && (
        <p>
          <span className="font-medium">Takeaway: </span>
          {commentary.takeaway}
        </p>
      )}
      <p className={`text-xs ${muted}`}>
        Written by the model from the case; check it against the sources.
      </p>
    </section>
  );
}

export function CaseCard({
  hit,
  onOpenCase,
  startOpen = false,
  commentary,
}: {
  hit: CaseHit;
  onOpenCase: (id: string) => void;
  startOpen?: boolean;
  /** The model's commentary, when the case was found by a search with a model. */
  commentary?: CommentaryState;
}) {
  const [isOpen, setIsOpen] = useState(startOpen);
  const detailsId = useId();
  const outcome = OUTCOMES[hit.outcome];
  const place = [hit.company, hit.country, hit.year]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <header className="space-y-1">
        <h2 className="text-base font-semibold">{hit.title}</h2>
        <p className={`text-sm ${muted}`}>{place}</p>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {outcome && (
            <span
              className={`rounded px-1.5 py-0.5 font-medium ${outcome.className}`}
            >
              {outcome.label}
            </span>
          )}
          <span className="rounded bg-zinc-100 px-1.5 py-0.5 dark:bg-zinc-800">
            {hit.industry}
            {hit.subIndustry && ` · ${hit.subIndustry}`}
          </span>
          <span className={`px-0.5 py-0.5 ${muted}`}>{hit.id}</span>
        </div>
      </header>

      {hit.context && <p className="text-sm">{hit.context}</p>}

      {commentary && <Commentary state={commentary} />}

      {hit.sections.impact && (
        <section className="text-sm">
          <h3 className="mb-1 font-medium">Impact</h3>
          <CaseMarkdown text={hit.sections.impact} />
        </section>
      )}

      {(hit.match.similarity !== undefined ||
        hit.match.keywords.length > 0) && (
        <p className={`text-xs ${muted}`}>
          Found by{" "}
          {[
            hit.match.similarity !== undefined &&
              `meaning (similarity ${hit.match.similarity.toFixed(2)})`,
            hit.match.keywords.length > 0 &&
              `the words ${hit.match.keywords.join(", ")}`,
          ]
            .filter(Boolean)
            .join(" and ")}
        </p>
      )}

      <button
        type="button"
        className={`${secondaryButton} px-3 py-1.5`}
        aria-expanded={isOpen}
        aria-controls={detailsId}
        onClick={() => setIsOpen(!isOpen)}
      >
        {isOpen ? "Hide details" : "Show details"}
      </button>

      <div id={detailsId} hidden={!isOpen} className="space-y-4 text-sm">
        <section>
          <h3 className="mb-1 font-medium">Problem</h3>
          <CaseMarkdown text={hit.sections.problem} />
        </section>
        <section>
          <h3 className="mb-1 font-medium">Initiative</h3>
          <CaseMarkdown text={hit.sections.initiative} />
        </section>
        <section>
          <h3 className="mb-1 font-medium">Sources</h3>
          <CaseMarkdown text={hit.sections.sources} />
          {hit.evidence && EVIDENCE[hit.evidence] && (
            <p className={`mt-1 text-xs ${muted}`}>{EVIDENCE[hit.evidence]}</p>
          )}
        </section>
        {hit.community && (
          <p className={`text-xs ${muted}`}>Group: {hit.community}</p>
        )}
        {hit.concepts.length > 0 && (
          <p className={`text-xs ${muted}`}>
            Concepts: {hit.concepts.join(", ")}
          </p>
        )}
        {hit.keywords.length > 0 && (
          <p className={`text-xs ${muted}`}>
            Keywords: {hit.keywords.join(", ")}
          </p>
        )}
        {hit.retrieval.length > 0 && (
          <details>
            <summary className="cursor-pointer text-xs font-medium">
              How the search found it (JSON)
            </summary>
            <p className={`mt-1 text-xs ${muted}`}>
              Each step of the pipeline that kept it: the filters it matched,
              then its rank and score by meaning and by keywords.
            </p>
            <JsonBlock value={hit.retrieval} />
          </details>
        )}
        {hit.related.length > 0 && (
          <section>
            <h3 className="mb-1 font-medium">Similar cases</h3>
            <ul className="space-y-2">
              {hit.related.map((related) => (
                <li key={related.id}>
                  <button
                    type="button"
                    className="text-left font-medium text-blue-700 underline underline-offset-2 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                    onClick={() => onOpenCase(related.id)}
                  >
                    {related.title}
                  </button>
                  <p className={`text-xs ${muted}`}>
                    {Math.round(related.weight * 100)}%{" "}
                    {related.tag.startsWith("graphify-") ? "in common" : "similar"},{" "}
                    {TAGS[related.tag] ?? related.tag} · {related.company},{" "}
                    {related.industry}
                  </p>
                  {related.description && (
                    <p className="text-xs">{related.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}
