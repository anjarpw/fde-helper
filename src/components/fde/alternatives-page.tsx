"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LIMIT_QUESTIONS, noLimits } from "@/agent/alternatives/state";
import { PERSONA_LABELS } from "@/lib/run-view";
import { selectedModel, useLlmStore } from "@/store/llm-store";
import {
  useRunStore,
  type AlternativesRun,
  type SavedRun,
} from "@/store/run-store";
import { AlternativesView } from "./alternatives-view";
import { DiscoveryContext } from "./discovery-context";
import { HowItWorks } from "./how-it-works";
import { LimitsForm } from "./limits-form";
import { RunSidebar } from "./run-sidebar";
import { errorText, muted, primaryButton, secondaryButton } from "./styles";
import { TurnDetail } from "./turn-detail";

export function AlternativesPage({ runId }: { runId: string }) {
  const { restored, restore, proceedAlternatives } = useRunStore();
  const run = useRunStore((store) => store.runs[runId]);
  const isReady = useLlmStore(
    (llm) => llm.status === "connected" && selectedModel(llm) !== null,
  );
  useEffect(() => restore(), [restore]);

  // Starts the options, and continues them after a refresh.
  const status = run?.alternatives?.status;
  useEffect(() => {
    if (status === "running" && isReady) void proceedAlternatives(runId);
  }, [status, isReady, proceedAlternatives, runId]);

  if (!restored) return null;
  if (!run) {
    return (
      <Message title="Discovery not found">
        Discoveries are saved in the browser they were started in. This one was
        deleted, or started somewhere else.
      </Message>
    );
  }
  const isFinished = run.status === "completed" || run.status === "roundLimit";
  if (!isFinished || run.state.conclusions.length === 0) {
    return (
      <Message title="Discovery not finished" back={run.id}>
        Alternatives are proposed from the conclusions of a finished discovery.
      </Message>
    );
  }
  return <AlternativesDetails run={run} isReady={isReady} />;
}

function AlternativesDetails({
  run,
  isReady,
}: {
  run: SavedRun;
  isReady: boolean;
}) {
  const {
    isStorageFull,
    startAlternatives,
    proceedAlternatives,
    pauseAlternatives,
    assessAlternative,
    compareAlternatives,
    busy,
  } = useRunStore();
  const isConnecting = useLlmStore(
    (llm) => !llm.restored || llm.status === "connecting",
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isEditingLimits, setIsEditingLimits] = useState(false);
  const work = run.alternatives;
  const selected = work?.turns.find((turn) => turn.id === selectedId);
  const canContinue =
    work && ["paused", "failed", "stopped", "stuck"].includes(work.status);

  const limitsForm = (
    <LimitsForm
      initial={work?.limits ?? noLimits}
      canStart={isReady}
      onStart={(limits) => {
        setIsEditingLimits(false);
        setSelectedId(null);
        startAlternatives(run.id, limits);
      }}
    />
  );

  return (
    <div className="md:grid md:grid-cols-[18rem_minmax(0,1fr)]">
      <RunSidebar
        turns={work?.turns ?? []}
        activity={work?.status === "running" ? "working" : null}
        groupByRound={false}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          window.scrollTo({ top: 0 });
        }}
      />
      <main className="mx-auto w-full md:w-[80%] space-y-8 px-4 py-8 md:px-8">
        <div className="space-y-3">
          <Link
            href={`/fde/${run.id}`}
            className={`text-sm underline-offset-4 hover:underline ${muted}`}
          >
            ← Back to the discovery
          </Link>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h1 className="text-2xl font-semibold">Alternatives</h1>
              <p role="status" className="text-sm wrap-anywhere">
                {work
                  ? describeStatus(work)
                  : "Name the client's limits to start."}
              </p>
            </div>
            {work?.status === "running" && (
              <button
                type="button"
                className={secondaryButton}
                onClick={() => pauseAlternatives(run.id)}
              >
                Pause
              </button>
            )}
            {canContinue && (
              <button
                type="button"
                disabled={!isReady}
                className={primaryButton}
                onClick={() => void proceedAlternatives(run.id)}
              >
                Continue
              </button>
            )}
          </div>
        </div>

        {!isReady && !isConnecting && work?.status !== "completed" && (
          <p className="text-sm">
            To continue, connect an LLM and choose a model in{" "}
            <Link href="/settings" className="underline underline-offset-4">
              Settings
            </Link>
            .
          </p>
        )}
        {isStorageFull && (
          <p role="alert" className={errorText}>
            This browser&apos;s storage is full, so the latest changes are not
            saved.
          </p>
        )}

        {selected ? (
          <TurnDetail turn={selected} />
        ) : !work || isEditingLimits ? (
          <div className="space-y-4">
            <HowItWorks run={work} />
            {limitsForm}
            {isEditingLimits && (
              <button
                type="button"
                className={secondaryButton}
                onClick={() => setIsEditingLimits(false)}
              >
                Keep the current options
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-10">
            <HowItWorks run={work} />
            <section aria-labelledby="limits-title" className="space-y-2">
              <div className="flex items-baseline justify-between gap-4">
                <h2 id="limits-title" className="text-sm font-medium">
                  The client&apos;s limits
                </h2>
                {work.status !== "running" && (
                  <button
                    type="button"
                    className="text-sm underline underline-offset-4"
                    onClick={() => setIsEditingLimits(true)}
                  >
                    Change and start over
                  </button>
                )}
              </div>
              <LimitsSummary run={work} />
            </section>
            <DiscoveryContext state={run.state} />
            <AlternativesView
              alternatives={work.state.alternatives}
              conclusions={run.state.conclusions}
              canRun={isReady}
              assessing={work.state.alternatives
                .filter((a) => busy[`${run.id}:assess:${a.id}`])
                .map((a) => a.id)}
              history={work.history ?? {}}
              isComparing={Boolean(busy[`${run.id}:compare`])}
              onAssess={(id) => void assessAlternative(run.id, id)}
              onCompare={() => void compareAlternatives(run.id)}
            />
          </div>
        )}
      </main>
    </div>
  );
}

function LimitsSummary({ run }: { run: AlternativesRun }) {
  const given = LIMIT_QUESTIONS.filter(({ id }) => run.limits[id].trim());
  if (given.length === 0)
    return <p className={`text-sm ${muted}`}>None named.</p>;
  return (
    <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
      {given.map(({ id, label }) => (
        <div key={id} className="contents">
          <dt className={muted}>{label}</dt>
          <dd className="whitespace-pre-wrap wrap-anywhere">
            {run.limits[id]}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function describeStatus({
  status,
  message,
  turns,
  state,
}: AlternativesRun): string {
  switch (status) {
    case "running": {
      const turn = turns.at(-1);
      return turn ? `${PERSONA_LABELS[turn.persona]} is working…` : "Starting…";
    }
    case "paused":
      return "Paused";
    case "completed":
      return `${state.alternatives.length} options proposed. Assess the ones you care about, then compare them.${message ? ` Last problem: ${message}` : ""}`;
    case "stopped":
      return `The model stopped calling tools and answered: ${message || "nothing"}`;
    case "stuck":
      return `The model kept repeating a call that failed. Last error: ${message}`;
    case "failed":
      return `Something went wrong: ${message}`;
  }
}

function Message({
  title,
  back,
  children,
}: {
  title: string;
  back?: string;
  children: string;
}) {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 px-4 py-12">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm">{children}</p>
      <Link
        href={back ? `/fde/${back}` : "/fde"}
        className={`inline-block ${primaryButton}`}
      >
        {back ? "Back to the discovery" : "New discovery"}
      </Link>
    </main>
  );
}
