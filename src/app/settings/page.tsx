import type { Metadata } from "next";
import { ConnectForm } from "@/components/connect-form";

export const metadata: Metadata = {
  title: "Settings - FDE Helper",
};

export default function SettingsPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold">Settings</h1>
      <h2 className="mb-3 text-lg font-medium">LLM</h2>
      <ConnectForm />
    </main>
  );
}
