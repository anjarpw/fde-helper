import { beforeEach, expect, it, vi } from "vitest";

const listOllamaModels = vi.fn<(url: string) => Promise<string[]>>();
const listExternalModels = vi.fn<(input: object) => Promise<string[]>>();
vi.mock("@/lib/llm/ollama", () => ({ listOllamaModels }));
vi.mock("@/lib/llm/external", () => ({ listExternalModels }));

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    dump: () => JSON.stringify([...data]),
  };
}

let local: ReturnType<typeof memoryStorage>;
let session: ReturnType<typeof memoryStorage>;

/** Loads a fresh copy of the store, as a page refresh would. */
async function loadStore() {
  vi.resetModules();
  const { useLlmStore } = await import("./llm-store");
  await useLlmStore.getState().restore();
  return useLlmStore;
}

beforeEach(() => {
  local = memoryStorage();
  session = memoryStorage();
  vi.stubGlobal("localStorage", local);
  vi.stubGlobal("sessionStorage", session);
  listOllamaModels.mockReset().mockResolvedValue(["a", "b"]);
  listExternalModels.mockReset().mockResolvedValue(["x", "y"]);
});

it("does nothing until an LLM is selected", async () => {
  const store = await loadStore();
  expect(store.getState()).toMatchObject({ provider: null, status: "idle" });
  expect(listOllamaModels).not.toHaveBeenCalled();
});

it("connects to Ollama as soon as it is selected", async () => {
  const store = await loadStore();
  await store.getState().selectProvider("ollama");
  expect(listOllamaModels).toHaveBeenCalledWith("http://localhost:11434");
  expect(store.getState()).toMatchObject({
    status: "connected",
    models: ["a", "b"],
    ollamaModel: null,
  });
});

it("waits for Connect on external, and needs a key", async () => {
  const store = await loadStore();
  await store.getState().selectProvider("external");
  expect(store.getState().status).toBe("idle");
  await store.getState().connect();
  expect(store.getState()).toMatchObject({ status: "error" });
  expect(listExternalModels).not.toHaveBeenCalled();
  store.getState().updateSettings({ apiKey: "sk-secret" });
  await store.getState().connect();
  expect(store.getState().status).toBe("connected");
});

it("reports why a connection failed", async () => {
  listOllamaModels.mockRejectedValue(new Error("not running"));
  const store = await loadStore();
  await store.getState().selectProvider("ollama");
  expect(store.getState()).toMatchObject({
    status: "error",
    error: "not running",
  });
});

it("drops the connection when its settings change", async () => {
  const store = await loadStore();
  await store.getState().selectProvider("ollama");
  store.getState().updateSettings({ ollamaUrl: "http://other:1" });
  expect(store.getState()).toMatchObject({ status: "idle", models: [] });
});

it("ignores a slow result after the user switched", async () => {
  let finish!: (models: string[]) => void;
  listOllamaModels.mockReturnValue(new Promise((r) => (finish = r)));
  const store = await loadStore();
  const pending = store.getState().selectProvider("ollama");
  await store.getState().selectProvider("external");
  finish(["a"]);
  await pending;
  expect(store.getState()).toMatchObject({
    provider: "external",
    status: "idle",
    models: [],
  });
});

it("reconnects with the same model after a refresh", async () => {
  const first = await loadStore();
  await first.getState().selectProvider("ollama");
  first.getState().selectModel("b");
  const second = await loadStore();
  expect(second.getState()).toMatchObject({
    status: "connected",
    ollamaModel: "b",
  });
});

it("clears a remembered model the server no longer has", async () => {
  const first = await loadStore();
  await first.getState().selectProvider("ollama");
  first.getState().selectModel("b");
  listOllamaModels.mockResolvedValue(["a", "c"]);
  const second = await loadStore();
  expect(second.getState().ollamaModel).toBeNull();
});

it("keeps the API key for the tab only", async () => {
  const first = await loadStore();
  await first.getState().selectProvider("external");
  first.getState().updateSettings({ apiKey: "sk-secret" });
  await first.getState().connect();
  expect(local.dump()).not.toContain("sk-secret");

  expect((await loadStore()).getState().status).toBe("connected");

  session = memoryStorage();
  vi.stubGlobal("sessionStorage", session);
  expect((await loadStore()).getState()).toMatchObject({
    provider: "external",
    status: "idle",
    apiKey: "",
  });
});
