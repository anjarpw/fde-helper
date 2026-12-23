import type { Metadata } from "next";
import {
  promptCatalog,
  type FlowInfo,
  type PromptInfo,
  type ToolInfo,
} from "@/lib/prompt-catalog";

export const metadata: Metadata = {
  title: "Prompts - FDE Helper",
};

const muted = "text-zinc-600 dark:text-zinc-400";
const pre =
  "max-h-96 overflow-auto whitespace-pre-wrap rounded-lg bg-zinc-100 p-4 font-mono text-xs dark:bg-zinc-900";

export default async function PromptsPage() {
  const flows = await promptCatalog();
  return (
    <main className="mx-auto w-full space-y-10 px-4 py-12 md:w-[80%]">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">Prompts and tools</h1>
        <p className={`${muted} text-sm`}>
          What each persona is told and which tools it can call. This page reads
          them from the code that builds them, so it shows what is really sent
          to the model.
        </p>
        <nav aria-label="Flows" className="flex flex-wrap gap-3 text-sm">
          {flows.map((f) => (
            <a
              key={f.id}
              href={`#${f.id}`}
              className="text-blue-700 underline dark:text-blue-300"
            >
              {f.title}
            </a>
          ))}
        </nav>
      </header>
      {flows.map((flow) => (
        <Flow key={flow.id} flow={flow} />
      ))}
    </main>
  );
}

function Flow({ flow }: { flow: FlowInfo }) {
  return (
    <section
      id={flow.id}
      aria-labelledby={`${flow.id}-title`}
      className="scroll-mt-4 space-y-4"
    >
      <h2
        id={`${flow.id}-title`}
        className="border-b border-zinc-200 pb-2 text-xl font-semibold dark:border-zinc-800"
      >
        {flow.title}
      </h2>
      <p className={`${muted} text-sm`}>{flow.summary}</p>
      {flow.prompts.map((p) => (
        <Prompt key={p.title} flow={flow.id} prompt={p} />
      ))}
    </section>
  );
}

function Prompt({ flow, prompt }: { flow: string; prompt: PromptInfo }) {
  return (
    <article
      aria-labelledby={`${flow}-${prompt.title}`}
      className="space-y-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <header className="space-y-1">
        <h3
          id={`${flow}-${prompt.title}`}
          className="font-mono text-base font-semibold"
        >
          {prompt.title}
        </h3>
        {prompt.shortDescription && (
          <p className={`${muted} text-sm`}>
            Short description: {prompt.shortDescription}
          </p>
        )}
      </header>
      <Block title="Prompt">
        <pre className={pre}>{prompt.prompt}</pre>
      </Block>
      {prompt.nextStep && (
        <Block title="Last message of each loop">
          <pre className={pre}>{prompt.nextStep}</pre>
        </Block>
      )}
      <Block title={`Tools (${prompt.tools.length})`}>
        {prompt.tools.length === 0 ? (
          <p className={`${muted} text-sm`}>
            No tools: the model answers in text.
          </p>
        ) : (
          <ul className="space-y-4">
            {prompt.tools.map((t) => (
              <li key={t.name}>
                <Tool tool={t} />
              </li>
            ))}
          </ul>
        )}
      </Block>
    </article>
  );
}

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <details>
      <summary className="cursor-pointer text-sm font-medium">{title}</summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}

function Tool({ tool }: { tool: ToolInfo }) {
  return (
    <div className="space-y-2 rounded-md border border-zinc-200 p-3 text-sm dark:border-zinc-800">
      <h4 className="font-mono font-semibold">{tool.name}</h4>
      <p>{tool.description}</p>
      {tool.parameters.length > 0 && (
        <table className="w-full text-left text-xs">
          <thead>
            <tr className={muted}>
              <th className="py-1 pr-3 font-medium">Parameter</th>
              <th className="py-1 pr-3 font-medium">Type</th>
              <th className="py-1 font-medium">Description</th>
            </tr>
          </thead>
          <tbody>
            {tool.parameters.map((p) => (
              <tr
                key={p.name}
                className="border-t border-zinc-200 align-top dark:border-zinc-800"
              >
                <td className="py-1 pr-3 font-mono">
                  {p.name}
                  {p.isRequired ? "" : "?"}
                </td>
                <td className="py-1 pr-3 font-mono">{p.type}</td>
                <td className="py-1">{p.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <details>
        <summary className="cursor-pointer text-xs">
          JSON schema sent to the model
        </summary>
        <pre className={`${pre} mt-2`}>{tool.jsonSchema}</pre>
      </details>
    </div>
  );
}
