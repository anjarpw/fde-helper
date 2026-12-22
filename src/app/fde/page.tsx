import type { Metadata } from "next";
import { SavedRuns } from "@/components/fde/saved-runs";
import { StartForm } from "@/components/fde/start-form";

export const metadata: Metadata = {
  title: "Discovery - FDE Helper",
};

export default function FdePage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold">Discovery</h1>
      <StartForm />
      <SavedRuns />
    </main>
  );
}
