import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { listExternalModels } from "@/lib/llm/external";
import { listOllamaModels } from "@/lib/llm/ollama";

export type Provider = "ollama" | "external";
export type ConnectionStatus = "idle" | "connecting" | "connected" | "error";

type Settings = {
  ollamaUrl: string;
  externalUrl: string;
  organization: string;
  apiKey: string;
};

type LlmState = Settings & {
  provider: Provider | null;
  ollamaModel: string | null;
  externalModel: string | null;
  status: ConnectionStatus;
  models: string[];
  error: string | null;
  /** False until saved settings are loaded, which only happens in the browser. */
  restored: boolean;

  restore: () => Promise<void>;
  selectProvider: (provider: Provider) => Promise<void>;
  updateSettings: (settings: Partial<Settings>) => void;
  connect: () => Promise<void>;
  selectModel: (model: string | null) => void;
};

const API_KEY_STORAGE = "fde-helper-llm-key";
const disconnected: Pick<LlmState, "status" | "models" | "error"> = {
  status: "idle",
  models: [],
  error: null,
};

// Identifies the latest attempt, so that results of older ones are ignored.
let currentAttempt = 0;

export const useLlmStore = create<LlmState>()(
  persist(
    (set, get) => ({
      provider: null,
      ollamaUrl: "http://localhost:11434",
      ollamaModel: null,
      externalUrl: "https://api.openai.com/v1",
      externalModel: null,
      organization: "",
      apiKey: "",
      ...disconnected,
      restored: false,

      restore: async () => {
        if (get().restored) return;
        await useLlmStore.persist.rehydrate();
        const apiKey = sessionStorage.getItem(API_KEY_STORAGE) ?? "";
        set({ apiKey, restored: true });

        const { provider } = get();
        if (provider === "ollama" || (provider === "external" && apiKey)) {
          await get().connect();
        }
      },

      selectProvider: async (provider) => {
        if (provider === get().provider) return;
        currentAttempt++;
        set({ provider, ...disconnected });
        if (provider === "ollama") await get().connect();
      },

      updateSettings: (settings) => {
        currentAttempt++;
        if (settings.apiKey !== undefined) {
          sessionStorage.setItem(API_KEY_STORAGE, settings.apiKey);
        }
        set({ ...settings, ...disconnected });
      },

      connect: async () => {
        const attempt = ++currentAttempt;
        const { provider, ollamaUrl, externalUrl, organization, apiKey } =
          get();
        if (!provider) return;
        if (provider === "external" && !apiKey.trim()) {
          set({ ...disconnected, status: "error", error: "Enter an API key." });
          return;
        }

        set({ ...disconnected, status: "connecting" });
        try {
          const models =
            provider === "ollama"
              ? await listOllamaModels(ollamaUrl)
              : await listExternalModels({
                  baseUrl: externalUrl,
                  apiKey,
                  organization,
                });
          if (attempt !== currentAttempt) return;

          set({ status: "connected", models });
          const saved = selectedModel(get());
          if (!saved || !models.includes(saved)) {
            get().selectModel(models.length === 1 ? models[0] : null);
          }
        } catch (error) {
          if (attempt !== currentAttempt) return;
          set({
            status: "error",
            error: error instanceof Error ? error.message : String(error),
          });
        }
      },

      selectModel: (model) =>
        set(
          get().provider === "ollama"
            ? { ollamaModel: model }
            : { externalModel: model },
        ),
    }),
    {
      name: "fde-helper-llm",
      storage: createJSONStorage(() => localStorage),
      // Pages are prerendered, so loading saved settings waits for restore().
      skipHydration: true,
      // The API key is left out on purpose: it lives in sessionStorage.
      partialize: (state) => ({
        provider: state.provider,
        ollamaUrl: state.ollamaUrl,
        ollamaModel: state.ollamaModel,
        externalUrl: state.externalUrl,
        externalModel: state.externalModel,
        organization: state.organization,
      }),
    },
  ),
);

/** The model chosen for the current provider. */
export function selectedModel(state: LlmState): string | null {
  return state.provider === "ollama" ? state.ollamaModel : state.externalModel;
}
