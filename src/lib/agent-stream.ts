// What the agent routes share: the model connection, and streaming a run as lines of JSON.
// Server only.
import { OllamaModel, type LLModelWrapper } from "@anjarpw/agentic-persona";
import { z } from "zod";
import { failure } from "./api";
import { OpenAIModel } from "./llm/openai";
import { LlmError, normalizeBaseUrl } from "./llm/shared";

export const connectionSchema = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("ollama"), baseUrl: z.string() }),
  z.object({
    provider: z.literal("external"),
    baseUrl: z.string(),
    apiKey: z.string().trim().min(1, "Enter an API key in Settings."),
    organization: z.string().trim(),
  }),
]);

export const modelRequest = {
  model: z.string().min(1, "Choose a model in Settings."),
  connection: connectionSchema,
};

export type ModelRequest = {
  model: string;
  connection: z.infer<typeof connectionSchema>;
};

/** The model of the connection the user chose. Throws an LlmError for an address that can't be used. */
export function createModel(
  { model: modelName, connection }: ModelRequest,
  signal?: AbortSignal,
): LLModelWrapper {
  const baseUrl = normalizeBaseUrl(connection.baseUrl);
  return connection.provider === "ollama"
    ? new OllamaModel(modelName, baseUrl)
    : new OpenAIModel(modelName, { ...connection, baseUrl }, signal);
}

/**
 * Runs `work` and streams what it sends as lines of JSON. Nothing is kept here: the browser
 * stores the state and sends it again to continue.
 *
 * Like the model list, this calls whatever address the user enters. Restrict the allowed
 * addresses before hosting it.
 */
export function streamRun<E>(
  request: ModelRequest,
  work: (model: LLModelWrapper, send: (event: E) => void) => Promise<E>,
  onError: (message: string) => E,
): Response {
  const controller = new AbortController();
  const { signal } = controller;
  let model: LLModelWrapper;
  try {
    model = createModel(request, signal);
  } catch (error) {
    if (error instanceof LlmError) return failure(error.message, 400);
    throw error;
  }
  const abortable: LLModelWrapper = {
    invoke: (messages, tools) =>
      untilAborted(signal, () => model.invoke(messages, tools)),
  };

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(output) {
      const send = (event: E) => {
        if (!signal.aborted)
          output.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        send(await work(abortable, send));
      } catch (error) {
        send(onError(error instanceof Error ? error.message : String(error)));
      }
      if (!signal.aborted) output.close();
    },
    // The browser paused the run, or its page was closed.
    cancel: () => controller.abort(),
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      // no-transform keeps compression from holding events back.
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

/** Rejects as soon as the run is aborted, even if `work` itself can't be stopped. */
function untilAborted<T>(
  signal: AbortSignal,
  work: () => Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error("The run was aborted."));
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    work()
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}
