"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { plural } from "@/lib/run-view";
import { fromRunFile, toRunFile } from "@/store/run-file";
import { useRunStore, type SavedRun } from "@/store/run-store";
import { errorText, muted, secondaryButton } from "./styles";

const STATUS_LABELS: Record<SavedRun["status"], string> = {
  running: "In progress",
  waiting: "Waiting for your answers",
  paused: "Paused",
  completed: "Finished",
  roundLimit: "Finished, round limit reached",
  stopped: "Stopped by the model",
  stuck: "Stopped by an error",
  failed: "Stopped by an error",
};

type Notice = { text: string; isError: boolean } | null;

export function SavedRuns() {
  const { runs, restored, restore, remove, importRuns } = useRunStore();
  const fileInput = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice>(null);
  useEffect(() => restore(), [restore]);

  const newestFirst = Object.values(runs).sort(
    (a, b) => b.createdAt - a.createdAt,
  );

  function exportAll() {
    const file = new Blob([toRunFile(newestFirst)], {
      type: "application/json",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = `fde-discoveries-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    setNotice({
      text: `Exported ${plural(newestFirst.length, "discovery", "discoveries")}.`,
      isError: false,
    });
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Lets the same file be chosen again.
    event.target.value = "";
    if (!file) return;
    try {
      const imported = fromRunFile(await file.text());
      if (imported.length === 0)
        throw new Error("This file contains no discoveries.");
      const existing = imported.filter(
        (run) => run.id in useRunStore.getState().runs,
      ).length;
      const replace = `${plural(existing, "discovery", "discoveries")} in this file ${existing === 1 ? "is" : "are"} already saved here. Replace ${existing === 1 ? "it" : "them"} with the version from the file?`;
      if (existing > 0 && !window.confirm(replace)) return;

      const { saved, replaced, failed } = importRuns(imported);
      const text = [
        saved > 0 && `Imported ${plural(saved, "discovery", "discoveries")}.`,
        replaced > 0 &&
          `Replaced ${plural(replaced, "discovery", "discoveries")}.`,
        failed > 0 &&
          `${plural(failed, "discovery", "discoveries")} could not be saved, because this browser's storage is full.`,
      ]
        .filter(Boolean)
        .join(" ");
      setNotice({ text, isError: failed > 0 });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      setNotice({ text: `Nothing was imported. ${reason}`, isError: true });
    }
  }

  if (!restored) return null;
  return (
    <section aria-labelledby="saved-title" className="mt-12 space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h2 id="saved-title" className="text-lg font-medium">
            Saved discoveries
          </h2>
          <p className={`text-sm ${muted}`}>
            Kept in this browser until you delete them. Export them to keep a
            copy or move them to another browser.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className={secondaryButton}
            onClick={() => fileInput.current?.click()}
          >
            Import
          </button>
          <button
            type="button"
            className={secondaryButton}
            disabled={newestFirst.length === 0}
            onClick={exportAll}
          >
            Export
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            aria-label="Discoveries file to import"
            className="hidden"
            onChange={(event) => void importFile(event)}
          />
        </div>
      </div>

      <p
        role="status"
        className={notice?.isError ? errorText : `text-sm ${muted}`}
      >
        {notice?.text}
      </p>

      {newestFirst.length === 0 ? (
        <p className={`text-sm ${muted}`}>No saved discoveries yet.</p>
      ) : (
        <ul className="divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {newestFirst.map((run) => (
            <li
              key={run.id}
              className="flex items-center justify-between gap-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <Link
                  href={`/fde/${run.id}`}
                  className="block truncate font-medium underline-offset-4 hover:underline"
                >
                  {run.problemStatement}
                </Link>
                <span className={`text-xs ${muted}`}>
                  {new Date(run.createdAt).toLocaleString()} ·{" "}
                  {STATUS_LABELS[run.status]}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Delete “${run.problemStatement.slice(0, 60)}”`}
                className="shrink-0 rounded-md px-2 py-1 text-sm text-red-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-red-400 dark:hover:bg-zinc-900"
                onClick={() => {
                  if (window.confirm("Delete this discovery and its answers?"))
                    remove(run.id);
                }}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
