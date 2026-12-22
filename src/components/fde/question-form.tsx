"use client";

import type { Question } from "@/agent/state";
import { useRunStore, type SavedRun } from "@/store/run-store";
import { control, muted, primaryButton } from "./styles";

type Props = { run: SavedRun; questions: Question[]; canSend: boolean };

/** The human step. The answers become the result of the `ask_human` call. */
export function QuestionForm({ run, questions, canSend }: Props) {
  const { proceed, setDraft } = useRunStore();
  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        const answers = questions.map(({ id }) => ({
          questionId: id,
          answer: run.drafts[id] ?? "",
        }));
        void proceed(run.id, answers);
      }}
    >
      <div className="space-y-1">
        <h2 className="text-lg font-medium">Questions for the client</h2>
        <p className={`text-sm ${muted}`}>
          Leave a question blank to skip it. Your answers are saved as you type.
        </p>
      </div>
      <ol className="space-y-5">
        {questions.map((q, index) => (
          <li key={q.id} className="space-y-1.5">
            <label
              htmlFor={`answer-${q.id}`}
              className="block text-sm font-medium"
            >
              {index + 1}. {q.question}
            </label>
            <textarea
              id={`answer-${q.id}`}
              rows={2}
              value={run.drafts[q.id] ?? ""}
              onChange={(event) => setDraft(run.id, q.id, event.target.value)}
              className={`${control} field-sizing-content min-h-16`}
            />
          </li>
        ))}
      </ol>
      <button type="submit" disabled={!canSend} className={primaryButton}>
        Send answers
      </button>
    </form>
  );
}
