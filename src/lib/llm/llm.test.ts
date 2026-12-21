import { afterEach, describe, expect, it, vi } from "vitest";
import { listExternalModels } from "./external";
import { listOllamaModels } from "./ollama";
import { normalizeBaseUrl } from "./shared";

afterEach(() => vi.unstubAllGlobals());

function stubFetch(impl: () => Promise<Response>) {
  const mock = vi.fn<typeof fetch>(impl);
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("normalizeBaseUrl", () => {
  it("trims whitespace and trailing slashes", () => {
    expect(normalizeBaseUrl(" http://localhost:11434// ")).toBe(
      "http://localhost:11434",
    );
  });

  it.each(["", "localhost:11434", "file:///etc/passwd", "http://"])(
    "rejects %j",
    (value) => {
      expect(() => normalizeBaseUrl(value)).toThrow(/http:\/\/ or https:\/\//);
    },
  );
});

describe("listOllamaModels", () => {
  it("hides models that cannot chat, and keeps those of unknown ability", async () => {
    const mock = stubFetch(async () =>
      Response.json({
        models: [
          { name: "llama3.2:3b", capabilities: ["completion", "tools"] },
          { name: "nomic-embed-text:latest", capabilities: ["embedding"] },
          { name: "from-older-ollama" },
        ],
      }),
    );
    await expect(listOllamaModels("http://localhost:11434/")).resolves.toEqual([
      "llama3.2:3b",
      "from-older-ollama",
    ]);
    expect(mock.mock.calls[0][0]).toBe("http://localhost:11434/api/tags");
  });

  it("explains when Ollama is unreachable", async () => {
    stubFetch(async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(listOllamaModels("http://localhost:11434")).rejects.toThrow(
      /Couldn't reach Ollama/,
    );
  });

  it("explains when something other than Ollama answers", async () => {
    stubFetch(async () => new Response("<html></html>"));
    await expect(listOllamaModels("http://localhost:3000")).rejects.toThrow(
      /doesn't look like Ollama/,
    );
  });
});

describe("listExternalModels", () => {
  const input = { baseUrl: "https://x.test/v1", apiKey: "k", organization: "" };

  it("returns the models from the app's route", async () => {
    stubFetch(async () => Response.json({ models: ["a"] }));
    await expect(listExternalModels(input)).resolves.toEqual(["a"]);
  });

  it("surfaces the route's error message", async () => {
    stubFetch(async () => Response.json({ error: "Bad key" }, { status: 401 }));
    await expect(listExternalModels(input)).rejects.toThrow("Bad key");
  });
});
