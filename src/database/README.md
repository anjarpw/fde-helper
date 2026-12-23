# Case database: ingestion

`ingestseed.ts` seeds the case files in `cases/` into a SQLite database with [ragall](https://www.npmjs.com/package/ragall), so they can be searched by meaning, keywords, metadata and links between similar cases. The Markdown files stay where they are: each anchor points at its file, and searches read the text from it.

Every model runs on your local Ollama.

## What it stores

| What | How |
| --- | --- |
| Anchor | One per case. `sourceTypeKey` is `case`, `sourceKey` is the file name, such as `telco-050-deutsche-telekom-ran-guardian.md`. |
| Enriched context | 2 to 3 sentences written by the model (ragall's `ContentEnricher`), kept beside the file's text. |
| Metadata | The frontmatter: `id`, `file`, `title`, `company`, `industry`, `industry_prefix` (such as `telco`), `sector`, `sub_industry`, `region`, `country`, `year`, `case_type`, `secondary_case_types`, `initiative_type`, `outcome`, `source_type`, `evidence`, `keywords`, plus `ai_keywords`. |
| BM25 | Words of the title, problem, initiative, impact and context, with the case's keywords and the model's keywords counted 3 times. The links and boilerplate sections are left out. Lowercase, without stop words. |
| Vector | The context, the case without its links, and the keywords, embedded with `nomic-embed-text` (768 dimensions). |
| Graph | Links between similar cases, both ways. The weight is their similarity, from 0 to 1. |

### How the graph is built

1. **Candidates.** For each case, the other cases that share keyword words with it are ranked by keyword overlap (rarer words count more) and embedding similarity. The best 4 are kept: at most 2 from the same industry, and the rest from other industries, so that the same problem is linked across industries.
2. **Comparison.** The model scores each pair from 0 to 10 on problem, solution, technology and context, and writes one sentence on what the two cases have in common.
3. **Weight.** `0.35 × problem + 0.35 × solution + 0.15 × technology + 0.15 × context`, divided by 10. Pairs below `--min-weight` (0.4) are left out.
4. **Connection.** The tag is the strongest aspect: `similar-problem`, `similar-solution`, `similar-technology` or `similar-context`. The description is the model's sentence, and searching by description (`graph:description`) finds it by meaning.

## Run it

You need Node 22.13 or later and [Ollama](https://ollama.com) running, with these two models:

```bash
ollama pull granite4.1:3b
ollama pull nomic-embed-text
```

Try it on a few cases first:

```bash
npm run db:seed -- --match telco-00 --limit 6
```

Then seed everything:

```bash
npm run db:seed
```

This writes `src/database/cases.sqlite`, which is committed to the repository, so the app can search without seeding first. At the end of every run the script makes it one self-contained file (no `-wal` or `-shm` beside it), ready to commit. Commit it together with the case files it was seeded from: searches read the text from them. The answer cache, `ingest-cache.sqlite`, is not committed.

In **Windows PowerShell**, write `npm.cmd` instead of `npm` when you pass options: PowerShell drops the `--` before handing the command to `npm`, so npm takes the options as its own. For example:

```powershell
npm.cmd run db:seed -- --match telco-00 --limit 6
```

- **Time:** on an RTX 3050 laptop GPU, each case takes about 5 seconds and each comparison about 2.5 seconds. All 572 cases take about 2 hours.
- **Stopping and rerunning:** the model's answers are kept in `src/database/ingest-cache.sqlite`. You can stop with Ctrl+C at any time: the next run starts where the last one stopped. Running again after editing cases asks the model only about what changed.
- **Only what is new:** a case that is already stored with the same text, with its keywords, vector and metadata, is left out, so a run after adding cases seeds only the new ones. The graph then compares only the pairs that involve a new or changed case (or one with no connection yet), and keeps the other connections. Use `--all` to seed and compare every case again.
- **Changed or deleted cases:** a changed case is seeded again; a case whose file was deleted is removed from the database. The graph is replaced in one step at the end, so a run that stops halfway keeps the old graph.

| Option | Default | |
| --- | --- | --- |
| `--only seed` or `--only graph` | both | Run one step. `graph` links every case that is already seeded. |
| `--all` | off | Seed every case and compare every pair again, not only what is new or changed. |
| `--match <text>` | all files | Only case files whose name contains the text. |
| `--limit <n>` | all | Only the first n case files. |
| `--model <name>` | `granite4.1:3b` | Writes the context and keywords. Or set `OLLAMA_MODEL`. |
| `--compare-model <name>` | same as `--model` | Compares cases for the graph. |
| `--embed-model <name>` | `nomic-embed-text` | Or set `OLLAMA_EMBED_MODEL`. Changing it needs a new database. |
| `--ollama-url <url>` | `http://localhost:11434` | Or set `OLLAMA_URL`. |
| `--neighbors <n>` | 4 | Cases each case is compared with. |
| `--same-industry <n>` | 2 | Of those, at most this many from its own industry. |
| `--min-weight <w>` | 0.4 | Leave out links below this similarity. |
| `--parallel <n>` | 1 | Model calls at once. More helps only if Ollama runs them in parallel (`OLLAMA_NUM_PARALLEL`) and has the memory. |
| `--db`, `--cache`, `--cases` | see above | Paths. |
| `--refresh` | off | Ask the model again instead of using the kept answers. |

## Concepts from graphify

[graphify](https://github.com/safishamsi/graphify) is a tool that turns a folder of files into a knowledge graph. It reads every case file and pulls out the concepts the cases share: technologies (chatbot, computer vision), approaches (human in the loop, pilot before scale), benefits and failure modes (ransomware, algorithmic bias). It then groups the cases into communities. Its graph is kept in `src/database/graphify-out/`, which git ignores, and `db:graphify` reads it into the database:

```bash
npm run db:graphify            # after db:seed, with Ollama running (it embeds the connections' descriptions)
npm run db:graphify -- --dry-run
```

It stores, for each case:

- metadata `concepts`: the labels of its concepts, and `community`: the name of its community;
- connections tagged `graphify-concepts` to the cases that share the most concepts with it, rare concepts counting more, weighted 0 to 1; and `graphify-pattern` to cases graphify found to follow the same pattern.

Search uses them: `concepts` and `community` are filters of `retrieval.ts` and the MCP server's `search_cases`, every case carries them, and a case's similar cases are up to 3 of the model's `similar-*` connections followed by up to 2 cases that share its concepts.
These similar cases are read straight from the stored connections (`graph_vertex_anchors`), with no new search, embedding or model call.

`search_cases` (and `CaseLibrary.search`) can also:

- `similar` (0 to 5): for each case found, add that many cases the graph connects to it most strongly (`graph:transverse`, one step, weights of 0.4 and up);
- `rerank`: reorder the candidates by how well each case's text answers the question, with ragall's local cross-encoder (ms-marco-MiniLM, downloaded once from Hugging Face, then run on this computer). It needs a question; when it fails, the search's order is kept and a notice says why;
- `prefer`: priorities. They take the same keys as the filters, without years, but only put the matching cases first: the others stay.

They run in that order, and the answer gives the pipeline that ran and, for each case, how each step found it.

Each run replaces everything it stored before and leaves the `similar-*` connections of `db:seed` as they are. Run it again after building the graphify graph again.

| Option | Default | What it does |
| --- | --- | --- |
| `--graph <path>` | `src/database/graphify-out/graph.json` | graphify's graph. |
| `--neighbors <n>` | 5 | Connections kept for each case. |
| `--min-weight <w>` | 0.25 | Leave out connections below this weight. |
| `--embed-model`, `--ollama-url`, `--db` | as `db:seed` | Use the embedding model the database was seeded with. |
| `--dry-run` | off | Only report what would be stored. |

## Why granite4.1:3b

All the local models were tried on the three tasks: writing the context, picking keywords, and scoring 9 pairs of cases whose similarity was known.

| Model | Seconds a call | Pair scores |
| --- | --- | --- |
| **granite4.1:3b** | 2 to 2.5 | Similar pairs 0.59 to 0.78, unrelated pairs 0.17 to 0.24: a clear gap. Clean JSON and keywords. |
| ministral-3:3b | 3 | Fair, but scored two AI-scribe cases only 0.41. Very long keyword lists. |
| nemotron-3-nano:4b | 4.5 | Scored unrelated pairs up to 7 out of 10 on solution. |
| mistral 7B | 10 to 25 | Too slow on a 4 GB GPU, and unrelated pairs scored 0.5. |
| llama3.2:3b, qwen3.5:2b, lfm3:1.7b | 1 to 2.5 | Scored unrelated pairs as similar (7 to 9 out of 10). |

Granite's scores are coarse: many related pairs get 0.65. They separate related from unrelated cases well, but say less about which of two related cases is closer.

## Searching

Search with ragall's steps over the same database, as in its README. Three things are specific to this database:

- Open it read-only, with `new DatabaseSync("src/database/cases.sqlite", { readOnly: true })` from `node:sqlite`, not with ragall's `openSqlite`: that one switches the file to WAL mode, which writes to it, and fails where the app's files are read-only.
- Load the text with `new SqliteSourceAnchorRepo(db, new CaseFileSourceRepo("src/database/cases"))`, from `ingestion/cases.ts`.
- Embed queries with `new OllamaEmbedder(ollama, "nomic-embed-text", "query")`, from `ingestion/ollama.ts`. nomic-embed-text wants queries marked as queries, and seeding marked the cases as documents.

BM25 matches whole lowercase words only: look them up first with `getAvailableBM25Keywords`.

## Files

- `ingestseed.ts`: the script.
- `ingestgraphify.ts`: reads graphify's graph into the database.
- `ingestion/cases.ts`: reads the case files, and serves them as the anchors' source.
- `ingestion/enrich.ts`: the context and keywords.
- `ingestion/indexers.ts`: what each index gets.
- `ingestion/graph.ts`: candidates, comparison and connections.
- `ingestion/ollama.ts`: the Ollama client, its answer cache and the embedder.
