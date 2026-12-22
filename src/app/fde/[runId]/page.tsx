import type { Metadata } from "next";
import { Suspense } from "react";
import { RunPage } from "@/components/fde/run-page";

export const metadata: Metadata = {
  title: "Discovery - FDE Helper",
};

export default function FdeRunPage({ params }: PageProps<"/fde/[runId]">) {
  return (
    <Suspense>
      {params.then(({ runId }) => (
        <RunPage key={runId} runId={runId} />
      ))}
    </Suspense>
  );
}
