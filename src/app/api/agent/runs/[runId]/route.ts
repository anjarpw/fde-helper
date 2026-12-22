import { cancelRun } from "@/agent/runs";
import { failure } from "@/lib/api";

export async function DELETE(
  _request: Request,
  { params }: RouteContext<"/api/agent/runs/[runId]">,
) {
  const { runId } = await params;
  return cancelRun(runId)
    ? new Response(null, { status: 204 })
    : failure("This run no longer exists.", 404);
}
