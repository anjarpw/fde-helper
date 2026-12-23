# FDE Helper

FDE Helper helps a Forward Deployed Engineer (an engineer who works at a client's site to turn a vague problem into a working solution) go from a client's problem statement to a short list of options they can defend. It runs in three steps: discover what is unknown, propose options grounded in real cases, then assess and compare them.

Runs are kept in the browser's localStorage. See [Built with](#built-with) for the two libraries behind the agents and the case search.

## What it does

### 1. Discovery

Give it the client's problem statement. Three personas take turns, round after round: one picks what to find out (root cause, metric, process steps, volume and so on), one writes questions for the client, and one turns the answers into conclusions with a certainty. A discovery is completed once its conclusion is certain enough. You can run one more round, or press **Solve** on a single open item.

![Discovery: the rounds on the left, the discoveries and their conclusions on the right](screenshots/discovery.png)

Each round has three steps. The questionnaire persona writes one list of questions for all open items, and the run stops and waits for you to answer them as the client. A question you leave blank is skipped, and your answers are saved as you type. Press **Send answers** and the analyzer turns them into conclusions.

![Questions for the client: the run waits for the answers, and Send answers continues it](screenshots/questionaire.png)

### 2. Alternatives

From the discovery and the client's limits (budget, deadline, systems to keep, rules), the proposer suggests 3 to 4 options, exactly one of them without AI. The app then looks in the case library for cases that worked and are at least 50% similar to each option, and the model rewrites the option with what those cases did, up to 3 rounds. The model never searches by itself. Each option shows the cases it took from, with the similarity score.

![Options, each collapsed to its first paragraph, with the cases it was inspired by](screenshots/alternative-options.png)

Opening a case link shows why it is linked and the full case.

![A linked case in a modal, with its similarity to the option](screenshots/options-similarities.png)

### 3. Assessment and comparison

Assessing is done option by option and starts only when you ask. The assessor plays devil's advocate: it lists the option's weaknesses as risks, and the app attaches a real case that failed in a similar way when one is at least 50% similar. **Compare** (needs two or more assessed options) adds what each option gives up. The table can be sorted by what matters most to the client: fastest, cheapest, biggest impact or safest.

![The comparison table, with the discoveries the options are based on above it](screenshots/comparison.png)

### Case library

The **Cases** page searches 745 real, sourced cases (20 industries, 200 of them failures) by meaning, by keywords and by their details. A model turns the question into keywords and filters, and comments on how each case matches. Nothing is invented: the commentary uses only the facts in the case.

![Case search with the model's commentary on the first result](screenshots/cases.png)

### Prompts

The **Prompts** page shows what each persona is told and which tools it can call, grouped by flow (cases, discovery, alternatives). It is read from the code that builds the prompts and tools, so it shows what is really sent.

## Built with

- **Agentic Persona** (`@anjarpw/agentic-persona`) runs the AI agents. It is a library where several personas, each with its own prompt and tools, take turns in one loop, and a guardrail lets only the current persona call tools. Discovery, alternatives, assessment and comparison are all personas on it. [GitHub](https://github.com/anjarpw/agentic-persona) · [npm](https://www.npmjs.com/package/@anjarpw/agentic-persona)
- **ragall** (`ragall`) powers the case search. It stores the cases in SQLite and finds them by meaning (embeddings), by keywords, by metadata and by links between similar cases. [GitHub](https://github.com/anjarpw/ragall) · [npm](https://www.npmjs.com/package/ragall)

The app itself is Next.js 16, React 19 and Tailwind 4.

## Running it

Requires Node.js 22 or later (the case library uses `node:sqlite`).

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), then connect a model in **Settings**. Any OpenAI-compatible server works, for example a local Ollama; the screenshots were made with `granite4.1:3b`. Small models work, though larger ones follow the tool calls more reliably. The case library's own models (for the search by meaning) run on a local Ollama; see `src/database/README.md`.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the tests. |
| `npm run lint` | Checks the code style. |
| `npm run build` | Builds for production. |
| `npm run db:seed` | Reads the case files in `src/database/cases` into `cases.sqlite`. |
| `npm run db:graphify` | Adds the concepts and groups found by graphify (a tool that builds a knowledge graph from files) to the cases. |
| `npm run cases:mcp` | Starts the case search as an MCP server (a standard way to give tools to an AI assistant). |

See `src/database/README.md` for how the case library is built.
