import { LlmError, type ExternalSettings } from "./shared";

/**
 * Lists the models of an OpenAI-compatible server. Goes through this app's
 * server, because many providers refuse requests made by a browser.
 */
export async function listExternalModels(
  settings: ExternalSettings,
): Promise<string[]> {
  const response = await fetch("/api/llm/models", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  }).catch(() => null);

  const body = await response?.json().catch(() => null);
  if (!response?.ok || !Array.isArray(body?.models)) {
    throw new LlmError(body?.error ?? "This app's server didn't respond.");
  }
  return body.models;
}
