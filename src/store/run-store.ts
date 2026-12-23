// Keeps every run in this browser's localStorage. The server only works on a run while a
// request is open, and gets the saved state again to continue.
import { create } from "zustand";
import type { AlternativesStatus } from "@/agent/alternatives/flow";
import {
  initialAlternativesState,
  type AlternativesState,
  type Limits,
} from "@/agent/alternatives/state";
import type { AlternativesEvent, RunEvent } from "@/agent/events";
import type { AgentStatus } from "@/agent/flow";
import { initialState, type AgentState, type Answer } from "@/agent/state";
import { addEvent, type Turn } from "@/lib/run-view";
import { selectedModel, useLlmStore } from "./llm-store";

/** "running" is also what a refresh finds, and means that the run has to be continued. */
export type RunStatus = AgentStatus | "running" | "paused" | "failed";

export type SavedRun = {
  id: string;
  createdAt: number;
  problemStatement: string;
  maxRounds: number;
  picksPerRound: number;
  status: RunStatus;
  /** Why the run stopped, when the status alone doesn't tell. */
  message: string;
  state: AgentState;
  turns: Turn[];
  /** Answers being written, by question id. */
  drafts: Record<string, string>;
  /** The options proposed from this discovery, once asked for. */
  alternatives?: AlternativesRun;
};

export type AlternativesRun = {
  createdAt: number;
  status: AlternativesStatus | "running" | "paused" | "failed";
  message: string;
  limits: Limits;
  state: AlternativesState;
  turns: Turn[];
  /** What each click's loop did, by part: "assess:a1" or "compare". */
  history?: Record<string, Turn[]>;
};

type RunStore = {
  runs: Record<string, SavedRun>;
  /** False until the saved runs are loaded, which only happens in the browser. */
  restored: boolean;
  /** True when the browser refused to save, so the latest changes would be lost. */
  isStorageFull: boolean;

  restore: () => void;
  create: (
    input: Pick<SavedRun, "problemStatement" | "maxRounds" | "picksPerRound">,
  ) => string;
  /** Works on the run until it ends or needs answers. Does nothing without a connected LLM. */
  proceed: (id: string, answers?: Answer[]) => Promise<void>;
  /** Raises the round limit by `extraRounds` and continues from the saved conclusions. */
  extendRun: (id: string, extraRounds: number) => Promise<void>;
  /** Runs one more round about a single open discovery. */
  solveDiscovery: (id: string, key: string) => Promise<void>;
  pause: (id: string) => void;
  /** Starts proposing options for a finished discovery, from scratch. */
  startAlternatives: (id: string, limits: Limits) => void;
  /** Works on the options until they are compared. Does nothing without a connected LLM. */
  proceedAlternatives: (id: string) => Promise<void>;
  pauseAlternatives: (id: string) => void;
  /** Assesses one option, when asked to. Several can run at once. */
  assessAlternative: (id: string, alternativeId: string) => Promise<void>;
  /** Compares the assessed options, when at least two are. */
  compareAlternatives: (id: string) => Promise<void>;
  /** What works in the background now, such as "<run id>:assess:a1" and "<run id>:compare". */
  busy: Record<string, true>;
  remove: (id: string) => void;
  setDraft: (id: string, questionId: string, text: string) => void;
  /** Saves runs from an exported file, replacing saved runs that have the same id. */
  importRuns: (runs: SavedRun[]) => {
    saved: number;
    replaced: number;
    failed: number;
  };
};

const KEY_PREFIX = "fde-helper-run:";

// The requests this tab has open, by run id and part. Everything else is in localStorage.
const requests = new Map<string, AbortController>();
const discoveryKey = (id: string) => id;
const alternativesKey = (id: string) => `${id}:alternatives`;
const abortAll = (id: string) => {
  requests.get(discoveryKey(id))?.abort();
  requests.get(alternativesKey(id))?.abort();
};

/** One request that works on a part of a saved run and streams back what happened. */
type Job<E> = {
  key: string;
  url: string;
  /** Whether a run read again is still the one the request was meant for. */
  isUnchanged: (before: SavedRun, now: SavedRun) => boolean;
  body: (run: SavedRun) => object;
  start: (run: SavedRun) => Partial<SavedRun>;
  apply: (run: SavedRun, event: E) => Partial<SavedRun>;
  isRunning: (run: SavedRun) => boolean;
  fail: (run: SavedRun, message: string) => Partial<SavedRun>;
};
// Leaving the page breaks the open requests, which must not be saved as a failure: the run
// stays "running", so that it continues when the page is opened again.
let isLeaving = false;
const LEAVING_MS = 10_000;

function read(key: string): SavedRun | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

export const useRunStore = create<RunStore>()((set, get) => {
  const show = (id: string, run: SavedRun | null) =>
    set((store) => {
      const runs = { ...store.runs };
      if (run) runs[id] = run;
      else delete runs[id];
      return { runs };
    });

  /** Returns false when the browser refused to save. */
  const update = (
    id: string,
    change: (run: SavedRun) => Partial<SavedRun>,
  ): boolean => {
    const run = get().runs[id];
    if (!run) return false;
    const next = { ...run, ...change(run) };
    show(id, next);
    try {
      localStorage.setItem(KEY_PREFIX + id, JSON.stringify(next));
      if (get().isStorageFull) set({ isStorageFull: false });
      return true;
    } catch {
      set({ isStorageFull: true });
      return false;
    }
  };

  /** Runs a job, unless this tab already does or no LLM is connected. */
  const runJob = async <E>(id: string, job: Job<E>) => {
    const before = get().runs[id];
    const llm = useLlmStore.getState();
    const model = selectedModel(llm);
    if (
      !before ||
      requests.has(job.key) ||
      llm.status !== "connected" ||
      !model
    )
      return;

    const controller = new AbortController();
    const { signal } = controller;
    requests.set(job.key, controller);

    const work = async () => {
      // Another tab may have worked on the run while this one waited for its turn.
      const run = read(KEY_PREFIX + id) ?? before;
      show(id, run);
      if (!job.isUnchanged(before, run)) return;

      update(id, job.start);
      const connection =
        llm.provider === "ollama"
          ? { provider: "ollama", baseUrl: llm.ollamaUrl }
          : {
              provider: "external",
              baseUrl: llm.externalUrl,
              apiKey: llm.apiKey,
              organization: llm.organization,
            };
      const response = await fetch(job.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({ ...job.body(run), model, connection }),
      });
      if (!response.ok || !response.body) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "This app's server didn't respond.");
      }
      for await (const line of linesOf(response.body)) {
        update(id, (saved) => job.apply(saved, JSON.parse(line)));
      }
      const after = get().runs[id];
      if (after && job.isRunning(after)) {
        throw new Error("The connection to this app's server was lost.");
      }
    };

    try {
      // One tab at a time works on a run. Browsers only offer locks on https and localhost.
      await (navigator.locks
        ? navigator.locks.request(KEY_PREFIX + job.key, { signal }, work)
        : work());
    } catch (error) {
      if (!signal.aborted && !isLeaving) {
        const message = error instanceof Error ? error.message : String(error);
        update(id, (run) => job.fail(run, message));
      }
    } finally {
      requests.delete(job.key);
    }
  };

  const changeAlternatives = (id: string, change: Partial<AlternativesRun>) =>
    update(id, (run) => withAlternatives(run, change));

  /**
   * One click's loop over the proposed options. It saves only its own part of the result, because
   * assessments run side by side and each has been given the whole state.
   */
  const runAlternativesPart = async (
    id: string,
    part: string,
    extra: { mode: "assess" | "compare"; alternativeId?: string },
  ) => {
    const key = `${alternativesKey(id)}:${part}`;
    const label = `${id}:${part}`;
    const run = get().runs[id];
    const isReady =
      run?.alternatives &&
      (extra.mode === "assess"
        ? true
        : run.alternatives.state.alternatives.filter((a) => a.assessment)
            .length >= 2);
    if (!isReady || get().busy[label]) return;
    set((store) => ({ busy: { ...store.busy, [label]: true } }));
    try {
      await runJob<AlternativesEvent>(id, {
        key,
        url: "/api/agent/alternatives",
        isUnchanged: (before, now) =>
          now.alternatives?.createdAt === before.alternatives?.createdAt,
        body: (saved) => ({
          problemStatement: saved.problemStatement,
          discovery: saved.state,
          limits: saved.alternatives?.limits,
          state: saved.alternatives?.state,
          ...extra,
        }),
        start: (saved) =>
          withAlternatives(saved, {
            message: "",
            history: { ...saved.alternatives?.history, [part]: [] },
          }),
        apply: (saved, event) => {
          const current = saved.alternatives?.state;
          const history = saved.alternatives?.history ?? {};
          const turns = history[part] ?? [];
          switch (event.type) {
            case "loopStarted":
              return withAlternatives(saved, {
                history: { ...history, [part]: addEvent(turns, event) },
              });
            case "loopFinished": {
              if (!current) return {};
              const found = event.state.alternatives;
              const alternatives = current.alternatives.map((a) => {
                const made = found.find((f) => f.id === a.id);
                if (!made) return a;
                return extra.mode === "assess"
                  ? a.id === extra.alternativeId && made.assessment
                    ? { ...a, assessment: made.assessment }
                    : a
                  : { ...a, tradeOffs: made.tradeOffs ?? a.tradeOffs };
              });
              return withAlternatives(saved, {
                state: { ...current, alternatives },
                history: { ...history, [part]: addEvent(turns, event) },
              });
            }
            case "runEnded":
              return event.status === "completed"
                ? {}
                : withAlternatives(saved, { message: event.reply });
            case "runFailed":
              return withAlternatives(saved, { message: event.error });
            default:
              return {};
          }
        },
        isRunning: () => false,
        fail: (saved, message) => withAlternatives(saved, { message }),
      });
    } finally {
      set((store) => {
        const busy = { ...store.busy };
        delete busy[label];
        return { busy };
      });
    }
  };

  return {
    runs: {},
    busy: {},
    restored: false,
    isStorageFull: false,

    restore: () => {
      if (get().restored) return;
      const keys = Object.keys(localStorage).filter((key) =>
        key.startsWith(KEY_PREFIX),
      );
      const saved = keys.flatMap((key) => read(key) ?? []);
      set({
        runs: Object.fromEntries(saved.map((run) => [run.id, run])),
        restored: true,
      });

      // Not pagehide, because the requests already break before it.
      window.addEventListener("beforeunload", () => {
        isLeaving = true;
        // The person may cancel, and then the page stays.
        setTimeout(() => (isLeaving = false), LEAVING_MS);
      });
      // Another tab changed a run.
      window.addEventListener("storage", ({ key }) => {
        if (!key?.startsWith(KEY_PREFIX)) return;
        const id = key.slice(KEY_PREFIX.length);
        const run = read(key);
        show(id, run);
        if (!run || run.status === "paused")
          requests.get(discoveryKey(id))?.abort();
        if (!run?.alternatives || run.alternatives.status === "paused") {
          requests.get(alternativesKey(id))?.abort();
        }
      });
    },

    create: (input) => {
      const id = crypto.randomUUID();
      const run: SavedRun = {
        ...input,
        id,
        createdAt: Date.now(),
        status: "running",
        message: "",
        state: initialState,
        turns: [],
        drafts: {},
      };
      show(id, run);
      update(id, () => ({}));
      return id;
    },

    proceed: (id, answers) =>
      runJob<RunEvent>(id, {
        key: discoveryKey(id),
        url: "/api/agent/runs",
        isUnchanged: (before, now) =>
          now.status === before.status &&
          now.state.round === before.state.round,
        body: (run) => ({
          problemStatement: run.problemStatement,
          maxRounds: run.maxRounds,
          picksPerRound: run.picksPerRound,
          state: run.state,
          answers,
        }),
        start: () => ({ status: "running", message: "" }),
        apply: (run, event) => {
          switch (event.type) {
            case "loopStarted":
              return { turns: addEvent(run.turns, event) };
            case "loopFinished":
              return { turns: addEvent(run.turns, event), state: event.state };
            case "runEnded":
              return { status: event.status, message: event.reply };
            case "runFailed":
              return { status: "failed", message: event.error };
          }
        },
        isRunning: (run) => run.status === "running",
        fail: (_run, message) => ({ status: "failed", message }),
      }),

    extendRun: (id, extraRounds) => {
      const run = get().runs[id];
      if (!run) return Promise.resolve();
      // Exactly extraRounds more, starting at the current round.
      const maxRounds = Math.min(10, run.state.round + extraRounds - 1);
      update(id, (r) => ({
        maxRounds,
        status: "running",
        message: "",
        state: {
          ...r.state,
          isFinished: false,
          step: "discovery",
          focusKey: undefined,
        },
      }));
      return get().proceed(id);
    },

    solveDiscovery: (id, key) => {
      const run = get().runs[id];
      if (!run) return Promise.resolve();
      update(id, (r) => ({
        maxRounds: Math.min(10, r.state.round),
        status: "running",
        message: "",
        state: {
          ...r.state,
          isFinished: false,
          step: "discovery",
          focusKey: key,
        },
      }));
      return get().proceed(id);
    },

    startAlternatives: (id, limits) => {
      requests.get(alternativesKey(id))?.abort();
      update(id, () => ({
        alternatives: {
          createdAt: Date.now(),
          status: "running",
          message: "",
          limits,
          state: initialAlternativesState,
          turns: [],
        },
      }));
    },

    proceedAlternatives: (id) =>
      runJob<AlternativesEvent>(id, {
        key: alternativesKey(id),
        url: "/api/agent/alternatives",
        isUnchanged: (before, now) =>
          now.alternatives?.createdAt === before.alternatives?.createdAt &&
          now.alternatives?.status === before.alternatives?.status,
        body: (run) => ({
          problemStatement: run.problemStatement,
          discovery: run.state,
          limits: run.alternatives?.limits,
          state: run.alternatives?.state,
        }),
        start: (run) =>
          withAlternatives(run, { status: "running", message: "" }),
        apply: (run, event) => {
          const turns = run.alternatives?.turns ?? [];
          switch (event.type) {
            case "loopStarted":
              return withAlternatives(run, { turns: addEvent(turns, event) });
            case "loopFinished":
              return withAlternatives(run, {
                turns: addEvent(turns, event),
                state: event.state,
              });
            case "runEnded":
              return withAlternatives(run, {
                status: event.status,
                message: event.reply,
              });
            case "runFailed":
              return withAlternatives(run, {
                status: "failed",
                message: event.error,
              });
          }
        },
        isRunning: (run) => run.alternatives?.status === "running",
        fail: (run, message) =>
          withAlternatives(run, { status: "failed", message }),
      }),

    assessAlternative: (id, alternativeId) =>
      runAlternativesPart(id, `assess:${alternativeId}`, {
        mode: "assess",
        alternativeId,
      }),

    compareAlternatives: (id) =>
      runAlternativesPart(id, "compare", { mode: "compare" }),

    pauseAlternatives: (id) => {
      changeAlternatives(id, { status: "paused", message: "" });
      requests.get(alternativesKey(id))?.abort();
    },

    pause: (id) => {
      update(id, () => ({ status: "paused", message: "" }));
      requests.get(discoveryKey(id))?.abort();
    },

    remove: (id) => {
      abortAll(id);
      localStorage.removeItem(KEY_PREFIX + id);
      show(id, null);
    },

    setDraft: (id, questionId, text) => {
      update(id, ({ drafts }) => ({
        drafts: { ...drafts, [questionId]: text },
      }));
    },

    importRuns: (runs) => {
      const result = { saved: 0, replaced: 0, failed: 0 };
      for (const imported of runs) {
        const { id } = imported;
        const existing = get().runs[id];
        // A run that was exported while working continues only when asked to.
        const run: SavedRun =
          imported.status === "running"
            ? { ...imported, status: "paused" }
            : imported;
        if (run.alternatives?.status === "running") {
          run.alternatives = { ...run.alternatives, status: "paused" };
        }
        abortAll(id);
        show(id, run);
        if (update(id, () => ({}))) {
          result[existing ? "replaced" : "saved"]++;
        } else {
          show(id, existing ?? null);
          result.failed++;
        }
      }
      return result;
    },
  };
});

function withAlternatives(
  run: SavedRun,
  change: Partial<AlternativesRun>,
): Partial<SavedRun> {
  return run.alternatives
    ? { alternatives: { ...run.alternatives, ...change } }
    : {};
}

/** The non-empty lines of a streamed text response, as soon as each is complete. */
async function* linesOf(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body
    .pipeThrough(new TextDecoderStream() as TransformStream<Uint8Array, string>)
    .getReader();
  let rest = "";
  while (true) {
    const { done, value } = await reader.read();
    const lines = (rest + (value ?? "")).split("\n");
    rest = done ? "" : (lines.pop() ?? "");
    yield* lines.filter(Boolean);
    if (done) return;
  }
}
