import { generateUUID } from "@anjarpw/agentic-persona";
import type { LLModelWrapper, Message } from "@anjarpw/agentic-persona";
import { z } from "zod";
import { LlmError, normalizeBaseUrl, type ExternalSettings } from "./shared";

type OpenAIReply = {
  choices?: {
    message?: {
      content?: string | null;
      tool_calls?: { id?: string; function: { name: string; arguments: string } }[];
    };
  }[];
  error?: { message?: string };
};

function toOpenAIMessage(message: Readonly<Message>) {
  switch (message.role) {
    case "assistant":
      return {
        role: "assistant",
        content: message.content,
        ...(message.toolCalls.length > 0 && {
          tool_calls: message.toolCalls.map((call) => ({
            id: call.id,
            type: "function",
            function: { name: call.name, arguments: JSON.stringify(call.args ?? {}) },
          })),
        }),
      };
    case "tool":
      return {
        role: "tool",
        tool_call_id: message.toolResult.toolCallId,
        content: JSON.stringify(message.toolResult.result),
      };
    default:
      return { role: message.role, content: message.content };
  }
}

/** Broken JSON is passed on as text, so the tool's own check reports it to the model. */
function parseArguments(json: string): unknown {
  try {
    return JSON.parse(json || "{}");
  } catch {
    return json;
  }
}

/** A model behind an OpenAI-compatible API. Server only. */
export class OpenAIModel implements LLModelWrapper {
  constructor(
    private readonly model: string,
    private readonly settings: ExternalSettings,
    private readonly signal?: AbortSignal,
  ) {}

  invoke: LLModelWrapper["invoke"] = async (messages, tools) => {
    const { baseUrl, apiKey, organization } = this.settings;
    const response = await fetch(`${normalizeBaseUrl(baseUrl)}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        ...(organization && { "OpenAI-Organization": organization }),
      },
      body: JSON.stringify({
        model: this.model,
        messages: messages.map(toOpenAIMessage),
        tools: tools.map((tool) => ({
          type: "function",
          function: {
            name: tool.name,
            description: tool.description,
            parameters: z.toJSONSchema(tool.schema),
          },
        })),
      }),
      signal: this.signal,
    });

    const body = (await response.json().catch(() => null)) as OpenAIReply | null;
    const message = body?.choices?.[0]?.message;
    if (!response.ok || !message) {
      throw new LlmError(
        `The model server answered with error ${response.status}: ${body?.error?.message ?? "no details given"}`,
      );
    }
    return {
      role: "assistant",
      content: message.content ?? "",
      toolCalls: (message.tool_calls ?? []).map((call) => ({
        id: call.id || generateUUID(),
        name: call.function.name,
        args: parseArguments(call.function.arguments),
        role: "assistant",
      })),
      id: generateUUID(),
      persona: "", // the runner stamps persona and loop
      loop: 0,
    };
  };
}
