import Link from "next/link";
import type { AlternativesRun } from "@/store/run-store";
import { muted } from "./styles";

const link = "underline underline-offset-4";

export function HowItWorks({ run }: { run?: AlternativesRun }) {
  const options =
    run?.state.alternatives.filter((a) => a.inspiredBy?.length) ?? [];
  const hasProposed = (run?.state.alternatives.length ?? 0) > 0;
  return (
    <details
      className="rounded-lg border border-zinc-200 p-4 text-sm dark:border-zinc-800"
      open={!run}
    >
      <summary className="cursor-pointer font-medium">
        How the options are proposed
      </summary>
      <div className="mt-3 space-y-3">
        <p>
          {hasProposed ? "The proposer did" : "The proposer does"} this in
          rounds. First an AI model proposes 3 to 4 fresh options that are
          clearly different, exactly one of them without AI. Then, for each
          option, the app looks in the case library for cases that worked and
          are at least 50% similar to it, and keeps the top 3. The model
          rewrites the option with approaches from those cases, and says whether
          that is enough. If it is not, the app looks again with the new text,
          up to 3 times per option. An option with no case similar enough stays
          as proposed. Nothing is assessed yet: you ask for that option by
          option.
        </p>
        <p>
          <span className="font-medium">The assessor</span> does the opposite.
          The model plays devil&apos;s advocate and lists the option&apos;s
          weaknesses and concerns as risks. Then, for each risk, the app looks
          for a real case that failed in a similar way, and shows the most
          similar one next to the risk, only when it is at least 50% similar.
        </p>
        <p>
          <span className="font-medium">The case library</span> holds 745 real,
          sourced cases from 20 industries, including 200 where the initiative
          failed. Each case has its problem, what was done, the impact and its
          sources. The similarity is the cosine of the angle between the meaning
          of the option&apos;s text and that of the case, from 0 to 100%.
        </p>
        <p>
          <span className="font-medium">The search</span> is done by{" "}
          <code>ragall</code>, an open-source retrieval library that combines
          search by meaning, search by keywords and a graph of related cases,
          then reranks the results (
          <a
            className={link}
            href="https://github.com/anjarpw/ragall"
            target="_blank"
            rel="noreferrer"
          >
            GitHub
          </a>
          ,{" "}
          <a
            className={link}
            href="https://www.npmjs.com/package/ragall"
            target="_blank"
            rel="noreferrer"
          >
            npm
          </a>
          ).
        </p>
        {options.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="font-medium">Cases each option took from</h3>
            <ul className="list-disc space-y-1 pl-5">
              {options.map((option) => (
                <li key={option.id}>
                  {option.title}
                  {option.revision ? (
                    <span className={muted}>
                      {" "}
                      (improved {option.revision}{" "}
                      {option.revision === 1 ? "time" : "times"})
                    </span>
                  ) : null}
                  <ul className="mt-1 space-y-0.5 pl-4">
                    {option.inspiredBy?.map((c) => (
                      <li key={c.caseId}>
                        <Link
                          href={`/cases?case=${encodeURIComponent(c.caseId)}`}
                          className={link}
                        >
                          {c.title}
                        </Link>{" "}
                        {c.score !== undefined && (
                          <strong>{Math.round(c.score * 100)}%</strong>
                        )}{" "}
                        <code className={muted}>{c.caseId}</code>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
