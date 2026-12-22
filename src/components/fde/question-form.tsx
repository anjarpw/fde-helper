"use client";

import { useState, type FormEvent } from "react";
import type { Question } from "@/agent/state";
import { control, errorText, muted, primaryButton } from "./styles";

/** The human step. The answers become the result of the waiting `ask_human` call. */
export function QuestionForm({ runId, questions }: { runId: string; questions: Question[] }) {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSending(true);
    setError(null);

    const response = await fetch(`/api/agent/runs/${runId}/answers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: questions.map((q) => ({ questionId: q.id, answer: form.get(q.id) ?? "" })),
      }),
    }).catch(() => null);
    // On success the run reports that it got the answers, which removes this form.
    if (response?.ok) return;

    const body = await response?.json().catch(() => null);
    setError(body?.error ?? "This app's server didn't respond. Your answers are still here.");
    setIsSending(false);
  }

  return (
    <form className="space-y-6" onSubmit={send}>
      <div className="space-y-1">
        <h2 className="text-lg font-medium">Questions for the client</h2>
        <p className={`text-sm ${muted}`}>Leave a question blank to skip it.</p>
      </div>
      <ol className="space-y-5">
        {questions.map((q, index) => (
          <li key={q.id} className="space-y-1.5">
            <label htmlFor={`answer-${q.id}`} className="block text-sm font-medium">
              {index + 1}. {q.question}
            </label>
            <textarea
              id={`answer-${q.id}`}
              name={q.id}
              rows={2}
              readOnly={isSending}
              className={`${control} field-sizing-content min-h-16`}
            />
          </li>
        ))}
      </ol>
      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}
      <button type="submit" disabled={isSending} className={primaryButton}>
        {isSending ? "Sending…" : "Send answers"}
      </button>
    </form>
  );
}
