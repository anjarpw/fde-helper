import { OllamaModel } from "@anjarpw/agentic-persona";
import { z } from "zod";
import { startRun } from "@/agent/runs";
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

const startRequest = z.object({
  problemStatement: z.string().trim().min(1, "Describe the problem first."),
  model: z.string().min(1, "Choose a model in Settings."),
  connection,
  maxRounds: z.number().int().min(1).max(10),
  picksPerRound: z.number().int().min(1).max(15),
});

// Like the model list, this calls whatever address the user enters. Restrict the
// allowed addresses before hosting it.
export async function POST(request: Request) {
  const body = await readJson(request, startRequest);
  if ("response" in body) return body.response;
  const { connection, model, ...options } = body.data;

  try {
    const baseUrl = normalizeBaseUrl(connection.baseUrl);
    const runId = startRun({
      ...options,
      modelName: model,
      createModel: (signal) =>
        connection.provider === "ollama"
          ? new OllamaModel(model, baseUrl)
          : new OpenAIModel(model, { ...connection, baseUrl }, signal),
    });
    return Response.json({ runId }, { status: 201 });
  } catch (error) {
    if (error instanceof LlmError) return failure(error.message, 400);
    throw error;
  }
}
