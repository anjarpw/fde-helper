import { z } from "zod";
import { CaseLibrary, FILTER_KEYS } from "@/database/retrieval";
import { connectionSchema, createModel } from "@/lib/agent-stream";
import { failure, readJson } from "@/lib/api";
import { planSearch } from "@/lib/case-search-plan";
import type {
  CaseQuery,
  CaseResponse,
  CaseSearchResponse,
} from "@/lib/case-search-types";

const filtersSchema = z.object({
  ...Object.fromEntries(
    FILTER_KEYS.map((key) => [
      key,
      z.array(z.string().max(200)).max(20).optional(),
    ]),
  ),
  yearFrom: z.number().int().optional(),
  yearTo: z.number().int().optional(),
});

const requestSchema = z.union([
  z.object({ caseId: z.string().trim().min(1).max(100) }),
  z.object({
    plan: z.object({
      text: z.string().max(1000),
      keywords: z.array(z.string().max(100)).max(30).optional(),
      filters: filtersSchema.optional(),
      limit: z.number().int().min(1).max(50).optional(),
      similar: z.number().int().min(0).max(5).optional(),
      rerank: z.boolean().optional(),
      prefer: filtersSchema.optional(),
    }),
  }),
  z.object({
    question: z.string().trim().min(1, "Describe the cases to find.").max(1000),
    model: z.string().min(1).optional(),
    connection: connectionSchema.optional(),
  }),
]);

/**
 * Finds cases for a question. With a model, the model writes the search first; without one, or
 * when it fails, the question's words are searched as they are.
 *
 * Like the agent routes, this calls the model address the user enters.
 */
export async function POST(request: Request) {
  const body = await readJson(request, requestSchema);
  if ("response" in body) return body.response;

  let library: CaseLibrary;
  try {
    library = CaseLibrary.open();
  } catch (error) {
    return failure((error as Error).message, 503);
  }
  const input = body.data;

  if ("caseId" in input) {
    const hit = await library.getCase(input.caseId);
    if (!hit) return failure(`There is no case ${input.caseId}.`, 404);
    return Response.json({ hit } satisfies CaseResponse);
  }

  if ("plan" in input) {
    const result = await library.search(input.plan);
    return Response.json({
      ...result,
      planned: "edited",
    } satisfies CaseSearchResponse);
  }

  const { question, model, connection } = input;
  if (model && connection) {
    let plan: CaseQuery;
    try {
      plan = await planSearch(
        createModel({ model, connection }, request.signal),
        question,
        await library.filterOptions(),
      );
    } catch (error) {
      const result = await library.search({ text: question });
      result.notices.unshift(
        `${model} could not write the search (${(error as Error).message}), so your words were searched as typed.`,
      );
      return Response.json({
        ...result,
        planned: "typed",
      } satisfies CaseSearchResponse);
    }
    const result = await library.search(plan);
    return Response.json({
      ...result,
      planned: "model",
    } satisfies CaseSearchResponse);
  }
  const result = await library.search({ text: question });
  return Response.json({
    ...result,
    planned: "typed",
  } satisfies CaseSearchResponse);
}
