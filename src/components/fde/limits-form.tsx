"use client";

import { useState, type FormEvent } from "react";
import { LIMIT_QUESTIONS, type Limits } from "@/agent/alternatives/state";
import { control, muted, primaryButton } from "./styles";

type Props = {
  initial: Limits;
  canStart: boolean;
  onStart: (limits: Limits) => void;
};

/** The human step before any option is proposed: what rules options out. */
export function LimitsForm({ initial, canStart, onStart }: Props) {
  const [limits, setLimits] = useState(initial);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onStart(limits);
  }
  return (
    <form className="space-y-6" onSubmit={submit}>
      <div className="space-y-1">
        <h2 className="text-lg font-medium">The client&apos;s limits</h2>
        <p className={`text-sm ${muted}`}>
          Options that break a limit are left out. Leave a field blank if the
          client named no limit.
        </p>
      </div>
      <div className="space-y-5">
        {LIMIT_QUESTIONS.map(({ id, label, hint }) => (
          <div key={id} className="space-y-1.5">
            <label
              htmlFor={`limit-${id}`}
              className="block text-sm font-medium"
            >
              {label}
            </label>
            <p id={`limit-${id}-hint`} className={`text-xs ${muted}`}>
              {hint}
            </p>
            <textarea
              id={`limit-${id}`}
              aria-describedby={`limit-${id}-hint`}
              rows={1}
              value={limits[id]}
              onChange={(event) =>
                setLimits({ ...limits, [id]: event.target.value })
              }
              className={`${control} field-sizing-content min-h-10`}
            />
          </div>
        ))}
      </div>
      <button type="submit" disabled={!canStart} className={primaryButton}>
        Propose alternatives
      </button>
    </form>
  );
}
