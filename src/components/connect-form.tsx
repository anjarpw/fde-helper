"use client";

import { useId, type ComponentProps } from "react";
import { selectedModel, useLlmStore, type Provider } from "@/store/llm-store";

const providers: { id: Provider; name: string; description: string }[] = [
  { id: "ollama", name: "Ollama", description: "Runs on this computer" },
  {
    id: "external",
    name: "External",
    description: "OpenAI or a compatible service",
  },
];

const control =
  "w-full rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm " +
  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 " +
  "dark:border-zinc-700 dark:bg-zinc-900";

export function ConnectForm() {
  const state = useLlmStore();
  const modelId = useId();
  const groupName = useId();
  const { provider, status, models, error, updateSettings } = state;

  return (
    <div className="space-y-6">
      <fieldset disabled={!state.restored}>
        <legend className="sr-only">LLM</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {providers.map(({ id, name, description }) => (
            <label
              key={id}
              className="cursor-pointer rounded-lg border border-zinc-300 p-4 hover:border-zinc-500 has-checked:border-blue-600 has-checked:bg-blue-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 dark:border-zinc-700 dark:has-checked:border-blue-500 dark:has-checked:bg-blue-950"
            >
              <input
                type="radio"
                name={groupName}
                className="sr-only"
                checked={provider === id}
                onChange={() => void state.selectProvider(id)}
              />
              <span className="block font-medium">{name}</span>
              <span className="block text-sm text-zinc-600 dark:text-zinc-400">
                {description}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {provider && (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void state.connect();
          }}
        >
          {provider === "ollama" ? (
            <Field
              key="ollama-url"
              label="Server"
              value={state.ollamaUrl}
              onChange={(e) => updateSettings({ ollamaUrl: e.target.value })}
            />
          ) : (
            <>
              <Field
                key="external-url"
                label="Server"
                value={state.externalUrl}
                onChange={(e) => updateSettings({ externalUrl: e.target.value })}
              />
              <Field
                label="API key"
                hint="Kept until you close this tab."
                type="password"
                value={state.apiKey}
                onChange={(e) => updateSettings({ apiKey: e.target.value })}
              />
              <Field
                label="Organization ID (optional)"
                value={state.organization}
                onChange={(e) => updateSettings({ organization: e.target.value })}
              />
            </>
          )}

          <button
            type="submit"
            disabled={status === "connecting"}
            className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-60"
          >
            {status === "connecting"
              ? "Connecting…"
              : status === "connected"
                ? "Reconnect"
                : "Connect"}
          </button>

          {error && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
        </form>
      )}

      {status === "connected" &&
        (models.length > 0 ? (
          <div className="space-y-1.5">
            <label htmlFor={modelId} className="block text-sm font-medium">
              Model
            </label>
            <select
              id={modelId}
              className={control}
              value={selectedModel(state) ?? ""}
              onChange={(e) => state.selectModel(e.target.value)}
            >
              <option value="" disabled>
                Choose a model
              </option>
              {models.map((model) => (
                <option key={model}>{model}</option>
              ))}
            </select>
          </div>
        ) : (
          <p className="text-sm">
            Connected, but this server has no chat models.
            {provider === "ollama" &&
              " Download one with “ollama pull”, then reconnect."}
          </p>
        ))}
    </div>
  );
}

function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & ComponentProps<"input">) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        className={control}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={hint && `${id}-hint`}
        {...input}
      />
      {hint && (
        <p
          id={`${id}-hint`}
          className="text-xs text-zinc-600 dark:text-zinc-400"
        >
          {hint}
        </p>
      )}
    </div>
  );
}
