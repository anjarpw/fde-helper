import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { Embedder } from "ragall/contracts";

/**
 * Answers of the model, by model and prompt, in a SQLite file of their own. A run that stops halfway
 * picks up where it was, and seeding again does not ask the model again.
 */
export class AnswerCache {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS answers (
        key        TEXT NOT NULL PRIMARY KEY,
        model      TEXT NOT NULL,
        answer     TEXT NOT NULL,
        created_at TEXT NOT NULL
      ) STRICT`);
  }

  static keyOf(parts: unknown[]): string {
    return createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  }

  get(key: string): string | undefined {
    const row = this.db
      .prepare("SELECT answer FROM answers WHERE key = ?")
      .get(key) as { answer: string } | undefined;
    return row?.answer;
  }

  set(key: string, model: string, answer: string): void {
    this.db
      .prepare(
        `INSERT INTO answers (key, model, answer, created_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET answer = excluded.answer, created_at = excluded.created_at`,
      )
      .run(key, model, answer, new Date().toISOString());
  }

  close(): void {
    this.db.close();
  }
}

export type OllamaOptions = {
  url: string;
  cache?: AnswerCache;
  /** Ask the model again even when the cache has its answer (the new answer replaces it). */
  refresh?: boolean;
};

/** A JSON schema, which Ollama uses to constrain the answer. */
export type JsonSchema = Record<string, unknown>;

export class Ollama {
  /** Calls that were answered by the model, and by the cache. */
  readonly counts = { asked: 0, cached: 0 };

  constructor(private readonly options: OllamaOptions) {}

  /** One prompt, one answer. With a schema, the answer is JSON of that shape. */
  async complete(
    model: string,
    prompt: string,
    schema?: JsonSchema,
  ): Promise<string> {
    const key = AnswerCache.keyOf(["chat", model, prompt, schema ?? null]);
    const cached = this.options.refresh
      ? undefined
      : this.options.cache?.get(key);
    if (cached !== undefined) {
      this.counts.cached++;
      return cached;
    }
    const reply = await this.post<{ message?: { content?: string } }>(
      "/api/chat",
      {
        model,
        stream: false,
        think: false,
        format: schema,
        options: { temperature: 0, num_ctx: 4096 },
        messages: [{ role: "user", content: prompt }],
      },
    );
    const answer = reply.message?.content?.trim() ?? "";
    if (!answer) throw new Error(`${model} gave an empty answer`);
    this.counts.asked++;
    this.options.cache?.set(key, model, answer);
    return answer;
  }

  /** The answer, parsed as JSON. */
  async completeJson<T>(
    model: string,
    prompt: string,
    schema: JsonSchema,
  ): Promise<T> {
    const answer = await this.complete(model, prompt, schema);
    try {
      return JSON.parse(answer) as T;
    } catch {
      throw new Error(
        `${model} did not answer with JSON: ${answer.slice(0, 200)}`,
      );
    }
  }

  async embed(model: string, input: string): Promise<number[]> {
    const reply = await this.post<{ embeddings?: number[][] }>("/api/embed", {
      model,
      input,
    });
    const [vector] = reply.embeddings ?? [];
    if (!vector?.length) throw new Error(`${model} returned no embedding`);
    return vector;
  }

  /** The names of the installed models. */
  async models(): Promise<string[]> {
    const response = await fetch(new URL("/api/tags", this.options.url));
    if (!response.ok)
      throw new Error(
        `Ollama answered ${response.status}: ${await response.text()}`,
      );
    const { models } = (await response.json()) as {
      models: { name: string }[];
    };
    return models.map((model) => model.name);
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(new URL(path, this.options.url), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (error) {
      throw new Error(
        `Ollama is not reachable at ${this.options.url}: ${(error as Error).message}`,
      );
    }
    if (!response.ok)
      throw new Error(
        `Ollama answered ${response.status}: ${await response.text()}`,
      );
    return (await response.json()) as T;
  }
}

/**
 * nomic-embed-text expects to be told whether a text is something to find or a search.
 * Other models get the text as it is.
 */
export function embeddingPrefix(
  model: string,
  kind: "document" | "query",
): string {
  return model.startsWith("nomic-embed-text") ? `search_${kind}: ` : "";
}

/**
 * An Ollama embedding model as ragall's Embedder. Seeding embeds documents and searching embeds
 * queries: give each the matching kind, with the same model.
 */
export class OllamaEmbedder implements Embedder {
  constructor(
    private readonly ollama: Ollama,
    private readonly model: string,
    private readonly kind: "document" | "query",
  ) {}

  embed(text: string): Promise<number[]> {
    return this.ollama.embed(
      this.model,
      embeddingPrefix(this.model, this.kind) + text,
    );
  }
}
