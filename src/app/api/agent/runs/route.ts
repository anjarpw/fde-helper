import { OllamaModel, type LLModelWrapper } from "@anjarpw/agentic-persona";
import { z } from "zod";
import type { RunEvent } from "@/agent/events";
import { runAgent } from "@/agent/flow";
import { agentStateSchema, answerSchema } from "@/agent/state-schema";
import { failure, readJson } from "@/lib/api";
import { OpenAIModel } from "@/lib/llm/openai";
import { LlmError, normalizeBaseUrl } from "@/lib/llm/shared";

const connection = z.discriminatedUnion("provider", [
  z.object({ provider: z.literal("ollama"), baseUrl: z.string() }),
  z.object({
    provider: z.literal("external"),
    baseUrl: z.string(),
    apiKey: z.string().trim().min(1, "Enter an API key in Settings."),
    organization: z.string().trim(),
  }),
]);

const runRequest = z.object({
  problemStatement: z.string().trim().min(1, "Describe the problem first."),
  maxRounds: z.number().int().min(1).max(10),
  picksPerRound: z.number().int().min(1).max(15),
  model: z.string().min(1, "Choose a model in Settings."),
  connection,
  state: agentStateSchema,
  /** Given when the state was waiting for them. Skipped questions have an empty answer. */
  answers: z.array(answerSchema).optional(),
});

/**
 * Works on a run until it ends or needs the person, and streams every step as a line of
 * JSON. Nothing is kept here: the browser stores the state and sends it to continue.
 *
 * Like the model list, this calls whatever address the user enters. Restrict the allowed
 * addresses before hosting it.
 */
export async function POST(request: Request) {
  const body = await readJson(request, runRequest);
  if ("response" in body) return body.response;
  const { connection, model: modelName, state, ...options } = body.data;

  const controller = new AbortController();
  const { signal } = controller;
  let model: LLModelWrapper;
  try {
    const baseUrl = normalizeBaseUrl(connection.baseUrl);
    model =
      connection.provider === "ollama"
        ? new OllamaModel(modelName, baseUrl)
        : new OpenAIModel(modelName, { ...connection, baseUrl }, signal);
  } catch (error) {
    if (error instanceof LlmError) return failure(error.message, 400);
    throw error;
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(output) {
      const send = (event: RunEvent) => {
        if (!signal.aborted) output.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const { status, reply } = await runAgent({
          ...options,
          model: {
            invoke: (messages, tools) => untilAborted(signal, () => model.invoke(messages, tools)),
          },
          initialState: state,
          onEvent: send,
        });
        send({ type: "runEnded", status, reply });
      } catch (error) {
        send({ type: "runFailed", error: error instanceof Error ? error.message : String(error) });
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
function untilAborted<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error("The run was aborted."));
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    work()
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}
