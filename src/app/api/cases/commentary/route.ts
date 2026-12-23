import { z } from "zod";
import { CaseLibrary } from "@/database/retrieval";
import { connectionSchema, createModel } from "@/lib/agent-stream";
import { failure, readJson } from "@/lib/api";
import { commentOnCase } from "@/lib/case-commentary";
import type { CaseCommentaryResponse } from "@/lib/case-search-types";

const requestSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  caseId: z.string().trim().min(1).max(100),
  model: z.string().min(1),
  connection: connectionSchema,
});

/**
 * The model's commentary on one case the search found, compared with the question. The case is read
 * here, by its id, so the browser sends only the question and the id.
 *
 * Like the agent routes, this calls the model address the user enters.
 */
export async function POST(request: Request) {
  const body = await readJson(request, requestSchema);
  if ("response" in body) return body.response;
  const { question, caseId, model, connection } = body.data;

  let library: CaseLibrary;
  try {
    library = CaseLibrary.open();
  } catch (error) {
    return failure((error as Error).message, 503);
  }
  const hit = await library.getCase(caseId);
  if (!hit) return failure(`There is no case ${caseId}.`, 404);

  try {
    const commentary = await commentOnCase(
      createModel({ model, connection }, request.signal),
      question,
      hit,
    );
    return Response.json({ commentary } satisfies CaseCommentaryResponse);
  } catch (error) {
    return failure(
      `${model} could not comment on ${caseId}: ${(error as Error).message}`,
      502,
    );
  }
}
