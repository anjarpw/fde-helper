"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import { isFinalEvent, type RunEvent } from "@/agent/events";
import { PERSONA_LABELS, applyEvent, emptyRunView, type RunView } from "@/lib/run-view";
import { Findings } from "./findings";
import { QuestionForm } from "./question-form";
import { RunSidebar } from "./run-sidebar";
import { errorText, muted, primaryButton, secondaryButton } from "./styles";
import { TurnDetail } from "./turn-detail";

type Connection = "open" | "reconnecting" | "lost";

function useRun(runId: string) {
  const [view, dispatch] = useReducer(applyEvent, emptyRunView);
  const [connection, setConnection] = useState<Connection>("open");

  useEffect(() => {
    const source = new EventSource(`/api/agent/runs/${runId}/events`);
    source.onopen = () => setConnection("open");
    source.onmessage = (message) => {
      const event = JSON.parse(message.data) as RunEvent;
      dispatch({ index: Number(message.lastEventId), event });
      if (isFinalEvent(event)) source.close();
    };
    // The browser reconnects by itself, unless the server says the run is gone.
    source.onerror = () =>
      setConnection(source.readyState === EventSource.CLOSED ? "lost" : "reconnecting");
    return () => source.close();
  }, [runId]);

  return { view, connection };
}

export function RunPage({ runId }: { runId: string }) {
  const { view, connection } = useRun(runId);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = view.turns.find((turn) => turn.id === selectedId);
  const isLost = connection === "lost" && !view.end;

  return (
    <div className="md:grid md:grid-cols-[18rem_minmax(0,1fr)]">
      <RunSidebar
        view={view}
        selectedId={selectedId}
        onSelect={(id) => {
          setSelectedId(id);
          window.scrollTo({ top: 0 });
        }}
      />
      <main className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <h1 className="text-2xl font-semibold">Discovery</h1>
            <p role="status" className="text-sm wrap-anywhere">
              {!isLost && (connection === "reconnecting" ? "Reconnecting…" : statusOf(view))}
            </p>
          </div>
          {view.end || isLost ? (
            <Link href="/fde" className={primaryButton}>
              New discovery
            </Link>
          ) : (
            <StopButton runId={runId} />
          )}
        </div>

        {isLost && (
          <p role="alert" className={errorText}>
            This run no longer exists. Runs are kept in memory, so restarting the app ends them.
          </p>
        )}

        {selected && <TurnDetail turn={selected} />}

        {/* Hidden rather than removed, so half-written answers survive a look at the tool calls. */}
        <div hidden={selected !== undefined} className="space-y-8">
          {view.problemStatement && (
            <section aria-labelledby="problem-title" className="space-y-1">
              <h2 id="problem-title" className="text-sm font-medium">
                Problem statement
              </h2>
              <p className={`text-sm whitespace-pre-wrap wrap-anywhere ${muted}`}>
                {view.problemStatement}
              </p>
            </section>
          )}
          {view.questions && !isLost && (
            <QuestionForm key={view.questions[0]?.id} runId={runId} questions={view.questions} />
          )}
          <Findings discoveries={view.discoveries} conclusions={view.conclusions} />
        </div>
      </main>
    </div>
  );
}

function StopButton({ runId }: { runId: string }) {
  return (
    <button
      type="button"
      className={secondaryButton}
      onClick={() => {
        if (!window.confirm("Stop this discovery? It can't be continued.")) return;
        void fetch(`/api/agent/runs/${runId}`, { method: "DELETE" });
      }}
    >
      Stop
    </button>
  );
}

function statusOf(view: RunView): string {
  if (view.end) return endOf(view);
  if (view.questions) return "Waiting for your answers";
  const turn = view.turns.at(-1);
  return turn ? `${PERSONA_LABELS[turn.persona]} is working…` : "Starting…";
}

function endOf({ end, discoveries }: RunView): string {
  if (end?.type === "runFailed") return `The run failed: ${end.error}`;
  if (end?.type === "runCancelled") return "Stopped.";
  if (end?.status === "completed") return "Finished: nothing left that would change the plan.";
  if (end?.status === "roundLimit") {
    const open = discoveries.filter((d) => !d.isCompleted).length;
    return `Reached the maximum number of rounds, with ${open} still open.`;
  }
  return `The model stopped calling tools and answered: ${end?.reply || "nothing"}`;
}
