import type { z } from "zod";

export function failure(error: string, status: number) {
  return Response.json({ error }, { status });
}

/** Reads a JSON request body, or returns the response that explains why it can't be used. */
export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { response: Response }> {
  // Requiring JSON makes browsers block other sites from calling the route.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return { response: failure("Expected a JSON request.", 415) };
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success
    ? { data: parsed.data }
    : { response: failure(parsed.error.issues[0].message, 400) };
}
