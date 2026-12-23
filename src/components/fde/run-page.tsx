"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { questionsThisRound } from "@/agent/state";
import { PERSONA_LABELS } from "@/lib/run-view";
import { selectedModel, useLlmStore } from "@/store/llm-store";
import { useRunStore, type RunStatus, type SavedRun } from "@/store/run-store";
import { Findings } from "./findings";
import { QuestionForm } from "./question-form";
import { RunSidebar } from "./run-sidebar";
import { errorText, muted, primaryButton, secondaryButton } from "./styles";
import { TurnDetail } from "./turn-detail";

const CAN_CONTINUE: RunStatus[] = ["paused", "failed", "stopped", "stuck"];

export function RunPage({ runId }: { runId: string }) {
  const { restored, restore, proceed } = useRunStore();
  const run = useRunStore((store) => store.runs[runId]);
  const isReady = useLlmStore(
    (llm) => llm.status === "connected" && selectedModel(llm) !== null,
  );

  useEffect(() => restore(), [restore]);

  // Starts a new run, and continues one that a refresh interrupted.
  const status = run?.status;
  useEffect(() => {
    if (status === "running" && isReady) void proceed(runId);
  }, [status, isReady, proceed, runId]);

  if (!restored) return null;
  if (!run) {
    return (
      <main className="mx-auto w-full max-w-xl space-y-4 px-4 py-12">
        <h1 className="text-2xl font-semibold">Discovery not found</h1>
        <p className="text-sm">
          Discoveries are saved in the browser they were started in. This one
          was deleted, or started somewhere else.
        </p>
        <Link href="/fde" className={`inline-block ${primaryButton}`}>
          New discovery
        </Link>
      </main>
    );
  }
  return <RunDetails run={run} isReady={isReady} />;
}

function RunDetails({ run, isReady }: { run: SavedRun; isReady: boolean }) {
  const { isStorageFull, proceed, pause, extendRun, solveDiscovery } =
    useRunStore();
  const isConnecting = useLlmStore(
    (llm) => !llm.restored || llm.status === "connecting",
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = run.turns.find((turn) => turn.id === selectedId);
  const questions =
    run.status === "waiting" ? questionsThisRound(run.state) : [];
  const hasEnded = run.status === "completed" || run.status === "roundLimit";

  return (
    <div className="md:grid md:grid-cols-[18rem_minmax(0,1fr)]">
      <RunSidebar
        turns={run.turns}
        activity={
          run.status === "waiting"
            ? "waiting"
            : run.status === "running"
              ? "working"
              : null
        }
        waitingCount={questions.length}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          window.scrollTo({ top: 0 });
        }}
      />
      <main className="mx-auto w-full md:w-[80%] space-y-8 px-4 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold">Discovery</h1>
            <p role="status" className="text-sm wrap-anywhere">
              {describeStatus(run)}
            </p>
          </div>
          {run.status === "running" && (
            <button
              type="button"
              className={secondaryButton}
              onClick={() => pause(run.id)}
            >
              Pause
            </button>
          )}
          {CAN_CONTINUE.includes(run.status) && (
            <button
              type="button"
              disabled={!isReady}
              className={primaryButton}
              onClick={() => void proceed(run.id)}
            >
              Resume
            </button>
          )}
          {hasEnded && (
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={!isReady || run.maxRounds >= 10}
                className={secondaryButton}
                onClick={() => void extendRun(run.id, 1)}
              >
                Run 1 more round
              </button>
              <Link href="/fde" className={secondaryButton}>
                New discovery
              </Link>
              {run.state.conclusions.length > 0 && (
                <Link
                  href={`/fde/${run.id}/alternatives`}
                  className={primaryButton}
                >
                  {run.alternatives
                    ? "View alternatives"
                    : "Propose alternatives"}
                </Link>
              )}
            </div>
          )}
        </div>

        {!isReady && !isConnecting && !hasEnded && (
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
            saved. Delete old discoveries on the{" "}
            <Link href="/fde" className="underline underline-offset-4">
              start page
            </Link>
            .
          </p>
        )}

        {selected ? (
          <TurnDetail turn={selected} />
        ) : (
          <div className="space-y-8">
            <section aria-labelledby="problem-title" className="space-y-1">
              <h2 id="problem-title" className="text-sm font-medium">
                Problem statement
              </h2>
              <p
                className={`text-sm whitespace-pre-wrap wrap-anywhere ${muted}`}
              >
                {run.problemStatement}
              </p>
            </section>
            {questions.length > 0 && (
              <QuestionForm run={run} questions={questions} canSend={isReady} />
            )}
            <Findings
              discoveries={run.state.discoveries}
              conclusions={run.state.conclusions}
              onSolve={
                hasEnded || CAN_CONTINUE.includes(run.status)
                  ? (key) => void solveDiscovery(run.id, key)
                  : undefined
              }
              disabled={!isReady}
            />
          </div>
        )}
      </main>
    </div>
  );
}

function describeStatus({
  status,
  message,
  state,
  turns,
  maxRounds,
}: SavedRun): string {
  switch (status) {
    case "running": {
      const turn = turns.at(-1);
      return turn ? `${PERSONA_LABELS[turn.persona]} is working…` : "Starting…";
    }
    case "waiting":
      return "Waiting for your answers";
    case "paused":
      return "Paused";
    case "completed":
      return "Finished: nothing left that would change the plan.";
    case "roundLimit": {
      const open = state.discoveries.filter((d) => !d.isCompleted).length;
      return `Finished after the maximum of ${maxRounds} rounds, with ${open} still open.`;
    }
    case "stopped":
      return `The model stopped calling tools and answered: ${message || "nothing"}`;
    case "stuck":
      return `The model kept repeating a call that failed. Last error: ${message}`;
    case "failed":
      return `Something went wrong: ${message}`;
  }
}
