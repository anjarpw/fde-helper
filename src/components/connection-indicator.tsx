"use client";

import { useEffect } from "react";
import { selectedModel, useLlmStore } from "@/store/llm-store";

const appearance = {
  idle: { dot: "bg-zinc-400", label: "Not connected" },
  connecting: { dot: "animate-pulse bg-amber-500", label: "Connecting…" },
  connected: { dot: "bg-emerald-500", label: "Connected" },
  error: { dot: "bg-red-500", label: "Connection failed" },
};

export function ConnectionIndicator() {
  const status = useLlmStore((state) => state.status);
  const model = useLlmStore(selectedModel);
  const restore = useLlmStore((state) => state.restore);

  useEffect(() => {
    void restore();
  }, [restore]);

  const { dot, label } = appearance[status];
  return (
    <div role="status" className="flex min-w-0 items-center gap-2 text-sm">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />
      <span className="shrink-0">{label}</span>
      {status === "connected" && (
        <span
          title={model ?? undefined}
          className="truncate text-zinc-600 dark:text-zinc-400"
        >
          {model ?? "No model selected"}
        </span>
      )}
    </div>
  );
}
