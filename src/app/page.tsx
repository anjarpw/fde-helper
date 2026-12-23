import Link from "next/link";
import { HomeStatus } from "@/components/home-status";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="mb-3 text-2xl font-semibold">FDE Helper</h1>
      <HomeStatus />
      <p className="mt-3">
        <Link href="/cases" className="underline underline-offset-4">
          Find a case
        </Link>{" "}
        among 572 real, sourced cases.
      </p>
    </main>
  );
}
