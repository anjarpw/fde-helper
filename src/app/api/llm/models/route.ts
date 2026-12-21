import { LlmError, normalizeBaseUrl } from "@/lib/llm/shared";

// This calls whatever address the user enters, which is fine while the app runs
// on their own machine. Restrict the allowed addresses before hosting it.
export async function POST(request: Request) {
  // Requiring JSON makes browsers block other sites from calling this route.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return failure("Expected a JSON request.", 415);
  }

  const input = await request.json().catch(() => null);
  const apiKey = text(input?.apiKey);
  const organization = text(input?.organization);
  if (!apiKey) return failure("Enter an API key.", 400);

  let url: string;
  let headers: Headers;
  try {
    url = `${normalizeBaseUrl(text(input?.baseUrl))}/models`;
    headers = new Headers({ Authorization: `Bearer ${apiKey}` });
    if (organization) headers.set("OpenAI-Organization", organization);
  } catch (error) {
    return failure(
      error instanceof LlmError
        ? error.message
        : "The API key or organization ID contains characters that can't be sent.",
      400,
    );
  }

  let response: Response;
  try {
    response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return failure("Couldn't reach that server. Check the address.", 502);
  }

  if (response.status === 401 || response.status === 403) {
    return failure("The server rejected the API key or organization ID.", 401);
  }
  if (response.status === 404) {
    return failure(
      "No model list at that address. OpenAI-compatible addresses usually end in /v1.",
      502,
    );
  }
  if (!response.ok) {
    return failure(`The server answered with error ${response.status}.`, 502);
  }

  const body = await response.json().catch(() => null);
  if (!Array.isArray(body?.data)) {
    return failure("The server didn't return a model list.", 502);
  }
  const models = (body.data as { id: string }[]).map((m) => m.id).sort();
  return Response.json({ models });
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}
