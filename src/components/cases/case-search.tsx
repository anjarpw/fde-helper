"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import type {
  CaseCommentaryResponse,
  CaseFilters,
  CaseHit,
  CaseQuery,
  CaseResponse,
  CaseSearchResponse,
} from "@/lib/case-search-types";
import { selectedModel, useLlmStore } from "@/store/llm-store";
import {
  control,
  errorText,
  muted,
  primaryButton,
  secondaryButton,
} from "../fde/styles";
import { CaseCard, JsonBlock, type CommentaryState } from "./case-card";

const EXAMPLES = [
  "I want to know working examples of AI being used for insurance",
  "Chatbots that failed, and what went wrong",
  "AI that helps doctors in hospitals in the United Kingdom",
  "Cutting energy use in mobile networks",
];

const FILTER_LABELS: Record<string, string> = {
  industry: "Industry",
  region: "Region",
  country: "Country",
  outcome: "Outcome",
  case_type: "Case type",
  initiative_type: "Initiative",
  community: "Group",
  concepts: "Concept",
};

type Busy = "search" | "case" | null;

/** Commentaries asked of the model at once: a local model answers one at a time anyway. */
const COMMENTARIES_AT_ONCE = 2;

async function post<T>(
  body: unknown,
  path = "/api/cases/search",
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(data?.error ?? `The search failed (${response.status}).`);
  return data as T;
}

export function CaseSearch() {
  const linked = useSearchParams().get("case");
  const llm = useLlmStore();
  const model = selectedModel(llm);
  const isModelReady = llm.status === "connected" && model !== null;
  const questionId = useId();
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<CaseSearchResponse | null>(null);
  const [openCase, setOpenCase] = useState<CaseHit | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const caseHeading = useRef<HTMLHeadingElement>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const [commentaries, setCommentaries] = useState<
    Record<string, CommentaryState>
  >({});
  const commentaryRun = useRef<AbortController | null>(null);

  // a new search, or leaving the page, stops the commentaries of the last one
  useEffect(() => () => commentaryRun.current?.abort(), []);

  useEffect(() => {
    if (openCase) caseHeading.current?.focus();
  }, [openCase]);

  async function run(work: () => Promise<void>, kind: Busy) {
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(null);
    }
  }

  function connection() {
    return llm.provider === "ollama"
      ? { provider: "ollama", baseUrl: llm.ollamaUrl }
      : {
          provider: "external",
          baseUrl: llm.externalUrl,
          apiKey: llm.apiKey,
          organization: llm.organization,
        };
  }

  /** The model's commentary on each case found, a few at a time, shown as each arrives. */
  function commentOn(found: CaseSearchResponse, asked: string) {
    commentaryRun.current?.abort();
    const controller = new AbortController();
    commentaryRun.current = controller;
    if (!isModelReady || found.hits.length === 0) {
      setCommentaries({});
      return;
    }
    const question = asked.trim() || found.query.text;
    setCommentaries(
      Object.fromEntries(
        found.hits.map((hit) => [hit.id, { status: "waiting" } as const]),
      ),
    );
    const queue = found.hits.map((hit) => hit.id);
    const update = (id: string, state: CommentaryState) => {
      if (!controller.signal.aborted)
        setCommentaries((current) => ({ ...current, [id]: state }));
    };
    const worker = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        if (controller.signal.aborted) return;
        update(id, { status: "loading" });
        try {
          const { commentary } = await post<CaseCommentaryResponse>(
            { question, caseId: id, model, connection: connection() },
            "/api/cases/commentary",
            controller.signal,
          );
          update(id, { status: "done", commentary });
        } catch (failure) {
          update(id, {
            status: "failed",
            error: failure instanceof Error ? failure.message : String(failure),
          });
        }
      }
    };
    for (let i = 0; i < COMMENTARIES_AT_ONCE; i++) void worker();
  }

  function search(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    void run(async () => {
      const found = await post<CaseSearchResponse>(
        isModelReady
          ? { question: trimmed, model, connection: connection() }
          : { question: trimmed },
      );
      setResult(found);
      setOpenCase(null);
      commentOn(found, trimmed);
    }, "search");
  }

  function searchAgain(plan: CaseQuery) {
    void run(async () => {
      const found = await post<CaseSearchResponse>({ plan });
      setResult(found);
      setOpenCase(null);
      commentOn(found, question);
    }, "search");
  }

  function showCase(id: string) {
    void run(async () => {
      setOpenCase((await post<CaseResponse>({ caseId: id })).hit);
    }, "case");
  }

  // a link from elsewhere, such as an option's case, opens that case
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (linked) showCase(linked);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);

  function backToResults() {
    setOpenCase(null);
    // after the results are shown again
    requestAnimationFrame(() => resultsHeading.current?.focus());
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    search(question);
  }

  function submitOnCtrlEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      search(question);
    }
  }

  return (
    <div className="space-y-6">
      <form className="space-y-3" onSubmit={submit}>
        <label htmlFor={questionId} className="block text-sm font-medium">
          The case you are looking for
        </label>
        <textarea
          id={questionId}
          rows={3}
          required
          maxLength={1000}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={submitOnCtrlEnter}
          placeholder="For example: working examples of AI being used for insurance"
          className={control}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            className={primaryButton}
            disabled={busy !== null}
          >
            {busy === "search" ? "Searching…" : "Search"}
          </button>
          <p className={`text-sm ${muted}`}>
            {isModelReady ? (
              <>{model} turns your question into keywords and filters.</>
            ) : llm.restored && llm.status !== "connecting" ? (
              <>
                Your words are searched as typed.{" "}
                <Link href="/settings" className="underline underline-offset-4">
                  Connect a model
                </Link>{" "}
                to let it pick keywords and filters.
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className={`text-sm ${muted}`}>Try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="rounded-full border border-zinc-300 px-3 py-1 text-xs hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-800"
              disabled={busy !== null}
              onClick={() => {
                setQuestion(example);
                search(example);
              }}
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      <div role="status" aria-live="polite" className="sr-only">
        {busy === "search"
          ? "Searching"
          : busy === "case"
            ? "Loading the case"
            : result
              ? `${result.hits.length} cases found`
              : ""}
      </div>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}

      {openCase ? (
        <section className="space-y-3" aria-labelledby="open-case-heading">
          <div className="flex items-center gap-3">
            {result && (
              <button
                type="button"
                className={`${secondaryButton} px-3 py-1.5`}
                onClick={backToResults}
              >
                Back to results
              </button>
            )}
            <h2
              id="open-case-heading"
              ref={caseHeading}
              tabIndex={-1}
              className={`text-sm ${muted} outline-none`}
            >
              Similar case
            </h2>
          </div>
          <CaseCard
            key={openCase.id}
            hit={openCase}
            onOpenCase={showCase}
            startOpen
          />
        </section>
      ) : (
        result && (
          <section className="space-y-4" aria-labelledby="results-heading">
            <SearchSummary
              result={result}
              busy={busy !== null}
              onSearch={searchAgain}
            />
            <h2
              id="results-heading"
              ref={resultsHeading}
              tabIndex={-1}
              className="text-lg font-semibold outline-none"
            >
              {result.hits.length === 0
                ? "No cases found"
                : `${result.hits.length} cases, best first`}
            </h2>
            <ol className="space-y-4">
              {result.hits.map((hit) => (
                <li key={hit.id}>
                  <CaseCard
                    hit={hit}
                    onOpenCase={showCase}
                    commentary={commentaries[hit.id]}
                  />
                </li>
              ))}
            </ol>
          </section>
        )
      )}
    </div>
  );
}

/** What was searched, with each filter removable, and what the reader should know about it. */
function SearchSummary({
  result,
  busy,
  onSearch,
}: {
  result: CaseSearchResponse;
  busy: boolean;
  onSearch: (plan: CaseQuery) => void;
}) {
  const { query } = result;
  const chips: { label: string; without: CaseFilters }[] = [];
  for (const [key, values] of Object.entries(query.filters)) {
    if (!Array.isArray(values)) continue;
    for (const value of values) {
      const rest = values.filter((other) => other !== value);
      chips.push({
        label: `${FILTER_LABELS[key] ?? key}: ${value}`,
        without: { ...query.filters, [key]: rest.length ? rest : undefined },
      });
    }
  }
  if (query.filters.yearFrom !== undefined) {
    chips.push({
      label: `From ${query.filters.yearFrom}`,
      without: { ...query.filters, yearFrom: undefined },
    });
  }
  if (query.filters.yearTo !== undefined) {
    chips.push({
      label: `Until ${query.filters.yearTo}`,
      without: { ...query.filters, yearTo: undefined },
    });
  }

  return (
    <div className="space-y-2 rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-900">
      <p>
        <span className={muted}>
          {result.planned === "model"
            ? "The model searched for"
            : "Searched for"}
        </span>{" "}
        {query.text ? <q>{query.text}</q> : "every case"}
        {query.keywords.length > 0 && (
          <>
            <span className={muted}>, with the words</span>{" "}
            {query.keywords.join(", ")}
          </>
        )}
      </p>
      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={muted}>Only:</span>
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={busy}
              aria-label={`Remove the filter ${chip.label}`}
              className="rounded-full bg-white px-2.5 py-0.5 text-xs ring-1 ring-zinc-300 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60 dark:bg-zinc-950 dark:ring-zinc-700 dark:hover:bg-zinc-800"
              onClick={() => onSearch({ ...query, filters: chip.without })}
            >
              {chip.label} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      {result.notices.map((notice) => (
        <p key={notice} className="text-amber-800 dark:text-amber-300">
          {notice}
        </p>
      ))}
      {result.pipeline.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs font-medium">
            Retrieval pipeline (JSON)
          </summary>
          <p className={`mt-1 text-xs ${muted}`}>
            The ragall steps that ran, in order: the filters, then the search by
            meaning (vector) and by keywords (BM25), merged by rank (RRF).
          </p>
          <JsonBlock value={result.pipeline} />
        </details>
      )}
    </div>
  );
}
