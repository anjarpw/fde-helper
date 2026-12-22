import { generateTool } from "@anjarpw/agentic-persona";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { OpenAIModel } from "./openai";

const settings = { baseUrl: "https://llm.test/v1/", apiKey: "key", organization: "" };
const tool = generateTool("save", "Save it", z.object({ n: z.number() }), async (_p, state) => ({
  state,
}));
const base = { id: "m", persona: "p", loop: 1 };

afterEach(() => vi.unstubAllGlobals());

function stubReply(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => Response.json(body, { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("OpenAIModel", () => {
  it("translates tool calls and results both ways", async () => {
    const fetchMock = stubReply({
      choices: [
        {
          message: {
            content: null,
            tool_calls: [
              { id: "c2", function: { name: "save", arguments: '{"n":2}' } },
              { id: "c3", function: { name: "save", arguments: "{broken" } },
            ],
          },
        },
      ],
    });
    const reply = await new OpenAIModel("gpt", settings).invoke(
      [
        {
          ...base,
          role: "assistant",
          content: "",
          toolCalls: [{ id: "c1", name: "save", args: { n: 1 }, role: "assistant" }],
        },
        {
          ...base,
          role: "tool",
          toolResult: { toolCallId: "c1", name: "save", args: {}, result: { status: "success" } },
        },
      ],
      [tool],
    );

    expect(reply.toolCalls.map((c) => [c.id, c.args])).toEqual([
      ["c2", { n: 2 }],
      ["c3", "{broken"],
    ]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://llm.test/v1/chat/completions");
    const sent = JSON.parse(String(init?.body));
    expect(sent.messages[0].tool_calls[0].function).toEqual({ name: "save", arguments: '{"n":1}' });
    expect(sent.messages[1]).toMatchObject({ role: "tool", tool_call_id: "c1" });
    expect(sent.tools[0].function.parameters.properties.n.type).toBe("number");
  });

  it("reports the server's error message", async () => {
    stubReply({ error: { message: "Unknown model" } }, 404);
    await expect(new OpenAIModel("gpt", settings).invoke([], [])).rejects.toThrow("Unknown model");
  });
});
