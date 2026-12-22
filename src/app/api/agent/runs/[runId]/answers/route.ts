import { z } from "zod";
import { submitAnswers } from "@/agent/runs";
import { failure, readJson } from "@/lib/api";

const answersRequest = z.object({
  // Skipped questions are sent with an empty answer.
  answers: z.array(z.object({ questionId: z.string(), answer: z.string() })).min(1),
});

export async function POST(
  request: Request,
  { params }: RouteContext<"/api/agent/runs/[runId]/answers">,
) {
  const { runId } = await params;
  const body = await readJson(request, answersRequest);
  if ("response" in body) return body.response;

  switch (submitAnswers(runId, body.data.answers)) {
    case "accepted":
      return new Response(null, { status: 204 });
    case "notWaiting":
      return failure("These questions were already answered.", 409);
    case "notFound":
      return failure("This run no longer exists.", 404);
  }
}
