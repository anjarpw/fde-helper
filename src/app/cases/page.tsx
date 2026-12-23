import type { Metadata } from "next";
import { Suspense } from "react";
import { CaseSearch } from "@/components/cases/case-search";

export const metadata: Metadata = {
  title: "Cases - FDE Helper",
};

export default function CasesPage() {
  return (
    <main className="mx-auto w-full md:w-[80%] px-4 py-12">
      <h1 className="mb-2 text-2xl font-semibold">Find a case</h1>
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">
        Describe a case in your own words. The search looks through 745 real,
        sourced cases by meaning, by keywords and by their details, and shows
        similar cases for each.
      </p>
      <Suspense>
        <CaseSearch />
      </Suspense>
    </main>
  );
}
