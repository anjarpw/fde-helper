import Link from "next/link";
import { HomeStatus } from "@/components/home-status";

const bigButton =
  "flex flex-1 flex-col gap-1 rounded-lg px-6 py-8 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="mb-3 text-2xl font-semibold">FDE Helper</h1>
      <HomeStatus />
      <div className="mt-6 flex flex-col gap-4 sm:flex-row">
        <Link
          href="/fde"
          className={`${bigButton} bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300`}
        >
          <span className="text-xl font-semibold">FDE Helper</span>
          <span className="text-sm">
            Discover, ask questions and propose alternatives for a customer case
          </span>
        </Link>
        <Link
          href="/cases"
          className={`${bigButton} border border-zinc-300 bg-white hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:hover:bg-zinc-800`}
        >
          <span className="text-xl font-semibold">Cases</span>
          <span className="text-sm">
            Search 745 real, sourced industry cases
          </span>
        </Link>
      </div>
    </main>
  );
}
