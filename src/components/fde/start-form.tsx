"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { selectedModel, useLlmStore } from "@/store/llm-store";
import { control, errorText, muted, primaryButton } from "./styles";

export function StartForm() {
  const router = useRouter();
  const llm = useLlmStore();
  const model = selectedModel(llm);
  const problemId = useId();
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isReady = llm.status === "connected" && model !== null;

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsStarting(true);
    setError(null);

    const response = await fetch("/api/agent/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        problemStatement: form.get("problemStatement"),
        maxRounds: Number(form.get("maxRounds")),
        picksPerRound: Number(form.get("picksPerRound")),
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
    }).catch(() => null);
    const body = await response?.json().catch(() => null);

    if (response?.ok && body?.runId) {
      router.push(`/fde/${body.runId}`);
      return;
    }
    setError(body?.error ?? "This app's server didn't respond.");
    setIsStarting(false);
  }

  return (
    <form className="space-y-5" onSubmit={start}>
      <div className="space-y-1.5">
        <label htmlFor={problemId} className="block text-sm font-medium">
          Problem statement
        </label>
        <textarea
          id={problemId}
          name="problemStatement"
          required
          rows={6}
          className={control}
          placeholder="What the client told you, in their own words"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <NumberField label="Discoveries per round" name="picksPerRound" defaultValue={8} max={15} />
        <NumberField label="Maximum rounds" name="maxRounds" defaultValue={5} max={10} />
      </div>
      <p className={`text-sm ${muted}`}>
        Each round asks 3 to 5 questions per discovery. Some questions cover several.
      </p>

      <button type="submit" disabled={!isReady || isStarting} className={primaryButton}>
        {isStarting ? "Starting…" : "Start discovery"}
      </button>

      {llm.restored && llm.status !== "connecting" && !isReady && (
        <p className="text-sm">
          {llm.status === "connected" ? "Choose a model in " : "Connect an LLM in "}
          <Link href="/settings" className="underline underline-offset-4">
            Settings
          </Link>{" "}
          first.
        </p>
      )}
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
    </form>
  );
}

function NumberField({
  label,
  ...input
}: {
  label: string;
  name: string;
  defaultValue: number;
  max: number;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input id={id} type="number" required min={1} className={control} {...input} />
    </div>
  );
}
