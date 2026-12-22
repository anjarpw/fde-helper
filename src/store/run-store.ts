// Keeps every run in this browser's localStorage. The server only works on a run while a
// request is open, and gets the saved state again to continue.
import { create } from "zustand";
import type { RunEvent } from "@/agent/events";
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
  pause: (id: string) => void;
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

// The requests this tab has open. Everything else about a run is in localStorage.
const requests = new Map<string, AbortController>();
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

  const apply = (id: string, event: RunEvent) =>
    update(id, (run) => {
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
    });

  return {
    runs: {},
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
        if (!run || run.status === "paused") requests.get(id)?.abort();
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

    proceed: async (id, answers) => {
      const before = get().runs[id];
      const llm = useLlmStore.getState();
      const model = selectedModel(llm);
      if (!before || requests.has(id) || llm.status !== "connected" || !model)
        return;

      const controller = new AbortController();
      const { signal } = controller;
      requests.set(id, controller);

      const work = async () => {
        // Another tab may have worked on the run while this one waited for its turn.
        const run = read(KEY_PREFIX + id) ?? before;
        show(id, run);
        if (
          run.status !== before.status ||
          run.state.round !== before.state.round
        )
          return;

        update(id, () => ({ status: "running", message: "" }));
        const response = await fetch("/api/agent/runs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal,
          body: JSON.stringify({
            problemStatement: run.problemStatement,
            maxRounds: run.maxRounds,
            picksPerRound: run.picksPerRound,
            state: run.state,
            answers,
            model,
            connection:
              llm.provider === "ollama"
                ? { provider: "ollama", baseUrl: llm.ollamaUrl }
                : {
                    provider: "external",
                    baseUrl: llm.externalUrl,
                    apiKey: llm.apiKey,
                    organization: llm.organization,
                  },
          }),
        });
        if (!response.ok || !response.body) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "This app's server didn't respond.");
        }
        for await (const line of linesOf(response.body))
          apply(id, JSON.parse(line));
        if (get().runs[id]?.status === "running") {
          throw new Error("The connection to this app's server was lost.");
        }
      };

      try {
        // One tab at a time works on a run. Browsers only offer locks on https and localhost.
        await (navigator.locks
          ? navigator.locks.request(KEY_PREFIX + id, { signal }, work)
          : work());
      } catch (error) {
        if (!signal.aborted && !isLeaving) {
          const message =
            error instanceof Error ? error.message : String(error);
          update(id, () => ({ status: "failed", message }));
        }
      } finally {
        requests.delete(id);
      }
    },

    pause: (id) => {
      update(id, () => ({ status: "paused", message: "" }));
      requests.get(id)?.abort();
    },

    remove: (id) => {
      requests.get(id)?.abort();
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
        requests.get(id)?.abort();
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
