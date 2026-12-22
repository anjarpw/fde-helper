import { isFinalEvent } from "@/agent/events";
import { subscribe } from "@/agent/runs";
import { failure } from "@/lib/api";

const KEEP_ALIVE_MS = 15_000;

/** Streams a run as server-sent events. A reconnecting browser continues where it left off. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/agent/runs/[runId]/events">,
) {
  const { runId } = await params;
  const lastSeen = Number(request.headers.get("last-event-id") ?? -1);
  const from = Number.isInteger(lastSeen) ? lastSeen + 1 : 0;

  // An unknown run has to be a real 404, or the browser would reconnect forever.
  const probe = subscribe(runId, Infinity, () => {});
  if (!probe) return failure("This run no longer exists.", 404);
  probe();

  const encoder = new TextEncoder();
  let stop = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => controller.enqueue(encoder.encode(text));
      const keepAlive = setInterval(() => send(": waiting\n\n"), KEEP_ALIVE_MS);
      let unsubscribe: (() => void) | null = null;
      let ended = false;
      stop = () => {
        ended = true;
        clearInterval(keepAlive);
        unsubscribe?.();
      };
      unsubscribe = subscribe(runId, from, (event, index) => {
        if (ended) return;
        send(`id: ${index}\ndata: ${JSON.stringify(event)}\n\n`);
        if (isFinalEvent(event)) {
          stop();
          controller.close();
        }
      });
      if (ended) unsubscribe?.(); // everything was replayed before subscribe returned
    },
    cancel: () => stop(),
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      // no-transform keeps compression from holding events back.
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
