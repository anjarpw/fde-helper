"use client";

import { useId, useState } from "react";
import type { CaseHit } from "@/lib/case-search-types";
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
};

const EVIDENCE: Record<string, string> = {
  opened: "Figures read in the original source.",
  secondary:
    "Figures read in a case library that links to the original source.",
  excerpt: "Figures read in a search excerpt only.",
};

export function CaseCard({
  hit,
  onOpenCase,
  startOpen = false,
}: {
  hit: CaseHit;
  onOpenCase: (id: string) => void;
  startOpen?: boolean;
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
        {hit.keywords.length > 0 && (
          <p className={`text-xs ${muted}`}>
            Keywords: {hit.keywords.join(", ")}
          </p>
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
                    {Math.round(related.weight * 100)}% similar,{" "}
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
