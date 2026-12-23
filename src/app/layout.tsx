import type { Metadata } from "next";
import Link from "next/link";
import { ConnectionIndicator } from "@/components/connection-indicator";
import { MainNav } from "@/components/main-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "FDE Helper",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="scheme-light-dark">
      <body className="bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <header className="flex items-center justify-between gap-4 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <MainNav />
          <div className="flex min-w-0 items-center gap-4">
            <p className="hidden shrink-0 text-sm text-zinc-600 sm:block dark:text-zinc-400">
              <a
                href="https://github.com/anjarpw/agentic-persona"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                Powered by Agentic-Persona
              </a>{" "}
              (
              <a
                href="https://www.npmjs.com/package/@anjarpw/agentic-persona"
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                npm
              </a>
              )
            </p>
            <ConnectionIndicator />
            <Link
              href="/settings"
              className="shrink-0 rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-zinc-700 dark:hover:bg-zinc-800"
            >
              Settings
            </Link>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
