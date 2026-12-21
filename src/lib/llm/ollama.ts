import { LlmError, normalizeBaseUrl } from "./shared";

type OllamaTags = {
  models: { name: string; capabilities?: string[] }[];
};

/** Lists the chat models of an Ollama server. Runs in the browser. */
export async function listOllamaModels(baseUrl: string): Promise<string[]> {
  const url = normalizeBaseUrl(baseUrl);

  let response: Response;
  try {
    response = await fetch(`${url}/api/tags`, {
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new LlmError(
      `Couldn't reach Ollama at ${url}. Check that it's running and that it allows requests from this page.`,
    );
  }

  const body = (await response.json().catch(() => null)) as OllamaTags | null;
  if (!response.ok || !Array.isArray(body?.models)) {
    throw new LlmError(`The server at ${url} doesn't look like Ollama.`);
  }

  // Older Ollama versions don't report capabilities, so keep those models.
  return body.models
    .filter((m) => !m.capabilities || m.capabilities.includes("completion"))
    .map((m) => m.name);
}
