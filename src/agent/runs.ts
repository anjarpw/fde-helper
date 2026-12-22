// Keeps runs in this server's memory, so a restart ends them. Server only.
import type { LLModelWrapper } from "@anjarpw/agentic-persona";
import { isFinalEvent, type RunEvent } from "./events";
import { runAgent } from "./flow";
import type { Answer, Question } from "./state";

const MAX_KEPT_RUNS = 20;

type Run = {
  events: RunEvent[];
  listeners: Set<() => void>;
  /** The questions the run is waiting on, if any. */
  pending: { questions: Question[]; resolve: (answers: Answer[]) => void } | null;
  controller: AbortController;
};

// Routes are bundled separately and reloaded in development, so they share the runs here.
const shared = globalThis as typeof globalThis & { fdeRuns?: Map<string, Run> };
const runs = (shared.fdeRuns ??= new Map<string, Run>());

export type StartRunOptions = {
  createModel: (signal: AbortSignal) => LLModelWrapper;
  modelName: string;
  problemStatement: string;
  maxRounds: number;
  picksPerRound: number;
};

const hasEnded = (run: Run) => run.events.some(isFinalEvent);

function emit(run: Run, event: RunEvent) {
  if (hasEnded(run)) return;
  run.events.push(event);
  run.listeners.forEach((listener) => listener());
}

/** Rejects as soon as the run is cancelled, even if `work` itself can't be stopped. */
function untilCancelled<T>(signal: AbortSignal, work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const cancel = () => reject(new Error("The run was cancelled."));
    if (signal.aborted) cancel();
    signal.addEventListener("abort", cancel, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", cancel));
  });
}

function forgetOldRuns() {
  for (const [id, run] of runs) {
    if (runs.size < MAX_KEPT_RUNS) return;
    if (hasEnded(run)) runs.delete(id);
  }
}

/** Starts a run in the background and returns its id. */
export function startRun(options: StartRunOptions): string {
  forgetOldRuns();
  const id = crypto.randomUUID();
  const run: Run = {
    events: [],
    listeners: new Set(),
    pending: null,
    controller: new AbortController(),
  };
  runs.set(id, run);

  const { signal } = run.controller;
  const { problemStatement, maxRounds, picksPerRound, modelName } = options;
  const model = options.createModel(signal);
  emit(run, { type: "runStarted", problemStatement, model: modelName });

  runAgent({
    model: { invoke: (messages, tools) => untilCancelled(signal, model.invoke(messages, tools)) },
    problemStatement,
    maxRounds,
    picksPerRound,
    onEvent: (event) => emit(run, event),
    askHuman: async (questions) => {
      const answers = new Promise<Answer[]>((resolve) => {
        run.pending = { questions, resolve };
      });
      emit(run, { type: "questionsAsked", questions });
      return untilCancelled(signal, answers);
    },
  }).then(
    ({ status, reply }) => emit(run, { type: "runFinished", status, reply }),
    (error) =>
      emit(run, {
        type: "runFailed",
        error: error instanceof Error ? error.message : String(error),
      }),
  );
  return id;
}

export type SubmitResult = "accepted" | "notFound" | "notWaiting";

/** Hands the person's answers to the waiting `ask_human` call, which lets the run continue. */
export function submitAnswers(id: string, answers: Answer[]): SubmitResult {
  const run = runs.get(id);
  if (!run) return "notFound";
  const { pending } = run;
  // Answers to an earlier round, for example from a second tab, must not end this wait.
  const asked = pending?.questions.map((q) => q.id) ?? [];
  if (!pending || hasEnded(run) || !answers.every((a) => asked.includes(a.questionId))) {
    return "notWaiting";
  }
  run.pending = null;
  emit(run, { type: "answersReceived" });
  pending.resolve(answers);
  return "accepted";
}

export function cancelRun(id: string): boolean {
  const run = runs.get(id);
  if (!run) return false;
  emit(run, { type: "runCancelled" });
  run.controller.abort();
  return true;
}

/** Sends the events from `from` on, then every new one. Null when the run is unknown. */
export function subscribe(
  id: string,
  from: number,
  onEvent: (event: RunEvent, index: number) => void,
): (() => void) | null {
  const run = runs.get(id);
  if (!run) return null;
  let next = from;
  const send = () => {
    while (next < run.events.length) onEvent(run.events[next], next++);
  };
  run.listeners.add(send);
  send();
  return () => run.listeners.delete(send);
}
