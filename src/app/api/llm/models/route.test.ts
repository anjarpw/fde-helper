import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

afterEach(() => vi.unstubAllGlobals());

function stubUpstream(impl: () => Promise<Response>) {
  const mock = vi.fn<typeof fetch>(impl);
  vi.stubGlobal("fetch", mock);
  return mock;
}

function post(body: unknown, contentType = "application/json") {
  return POST(
    new Request("http://localhost:3000/api/llm/models", {
      method: "POST",
      headers: { "Content-Type": contentType },
      body: JSON.stringify(body),
    }),
  );
}

const valid = { baseUrl: "https://api.openai.com/v1/", apiKey: " sk-1 ", organization: "" };

it("sends the key and returns sorted model ids", async () => {
  const mock = stubUpstream(async () =>
    Response.json({ data: [{ id: "gpt-b" }, { id: "gpt-a" }] }),
  );
  const res = await post(valid);
  expect(await res.json()).toEqual({ models: ["gpt-a", "gpt-b"] });
  const [url, init] = mock.mock.calls[0];
  const headers = new Headers(init?.headers);
  expect(url).toBe("https://api.openai.com/v1/models");
  expect(headers.get("Authorization")).toBe("Bearer sk-1");
  expect(headers.has("OpenAI-Organization")).toBe(false);
});

it("sends the organization when given", async () => {
  const mock = stubUpstream(async () => Response.json({ data: [] }));
  await post({ ...valid, organization: "org-1" });
  const headers = new Headers(mock.mock.calls[0][1]?.headers);
  expect(headers.get("OpenAI-Organization")).toBe("org-1");
});

it.each([
  [401, /API key/],
  [404, /\/v1/],
  [500, /500/],
])("explains upstream status %i", async (status, message) => {
  stubUpstream(async () => new Response("nope", { status }));
  const res = await post(valid);
  expect(res.ok).toBe(false);
  expect((await res.json()).error).toMatch(message);
});

it("explains an unreachable server and a non-JSON answer", async () => {
  stubUpstream(async () => {
    throw new TypeError("fetch failed");
  });
  expect((await (await post(valid)).json()).error).toMatch(/Couldn't reach/);
  stubUpstream(async () => new Response("<html></html>"));
  expect((await (await post(valid)).json()).error).toMatch(/model list/);
});

it("rejects bad input without calling out", async () => {
  const mock = stubUpstream(async () => Response.json({ data: [] }));
  expect((await post({ ...valid, apiKey: "" })).status).toBe(400);
  expect((await post({ ...valid, apiKey: "ключ" })).status).toBe(400);
  expect((await post({ ...valid, baseUrl: "file:///x" })).status).toBe(400);
  expect((await post(null)).status).toBe(400);
  // A cross-site form can send text/plain without a CORS preflight.
  expect((await post(valid, "text/plain")).status).toBe(415);
  expect(mock).not.toHaveBeenCalled();
});
