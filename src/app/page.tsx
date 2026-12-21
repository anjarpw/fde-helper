import { HomeStatus } from "@/components/home-status";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="mb-3 text-2xl font-semibold">FDE Helper</h1>
      <HomeStatus />
    </main>
  );
}
