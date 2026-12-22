"use client";

import Link from "next/link";
import { selectedModel, useLlmStore } from "@/store/llm-store";

export function HomeStatus() {
  const restored = useLlmStore((state) => state.restored);
  const status = useLlmStore((state) => state.status);
  const model = useLlmStore(selectedModel);

  // Wait for the saved connection, so the prompt doesn't flash on every load.
  if (!restored || status === "connecting") return null;
  if (status === "connected" && model) {
    return (
      <p>
        Ready to use {model}.{" "}
        <Link href="/fde" className="underline underline-offset-4">
          Start a discovery
        </Link>
      </p>
    );
  }

  return (
    <p>
      {status === "connected" ? "Choose a model in " : "Connect an LLM in "}
      <Link href="/settings" className="underline underline-offset-4">
        Settings
      </Link>{" "}
      to get started.
    </p>
  );
}
