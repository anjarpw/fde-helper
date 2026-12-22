import type { Metadata } from "next";
import { Suspense } from "react";
import { AlternativesPage } from "@/components/fde/alternatives-page";

export const metadata: Metadata = {
  title: "Alternatives - FDE Helper",
};

export default function FdeAlternativesPage({
  params,
}: PageProps<"/fde/[runId]/alternatives">) {
  return (
    <Suspense>
      {params.then(({ runId }) => (
        <AlternativesPage key={runId} runId={runId} />
      ))}
    </Suspense>
  );
}
