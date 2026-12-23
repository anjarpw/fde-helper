import { readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExternalSourceRepo } from "ragall/contracts";

/** The sourceTypeKey of every case anchor. Its sourceKey is the file name, such as "telco-050-....md". */
export const CASE_SOURCE_TYPE = "case";

export type Frontmatter = Record<string, string | number | null | string[]>;

export type Case = {
  file: string;
  text: string;
  frontmatter: Frontmatter;
  /** The sections under "## " headings, by heading. */
  sections: Record<string, string>;
};

/** "telco-050-deutsche-telekom-ran-guardian.md" gives "telco". */
export function industryPrefixOf(file: string): string {
  return file.split("-")[0];
}

/**
 * The frontmatter of a case: one "key: value" per line, where a value is a JSON string or list,
 * a number, null, or bare text.
 */
export function parseFrontmatter(block: string): Frontmatter {
  const result: Frontmatter = {};
  for (const line of block.split(/\r?\n/)) {
    const match = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!match) continue;
    const [, key, raw] = match;
    const value = raw.trim();
    if (value.startsWith("[") || value.startsWith('"')) {
      result[key] = JSON.parse(value) as string | string[];
    } else if (value === "null" || value === "") {
      result[key] = null;
    } else if (/^-?\d+(\.\d+)?$/.test(value)) {
      result[key] = Number(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

export function parseCase(file: string, text: string): Case {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) throw new Error(`${file} has no frontmatter`);
  const sections: Record<string, string> = {};
  const body = text.slice(match[0].length);
  for (const part of body.split(/^## /m).slice(1)) {
    const newline = part.indexOf("\n");
    const heading = (newline < 0 ? part : part.slice(0, newline)).trim();
    sections[heading] = newline < 0 ? "" : part.slice(newline + 1).trim();
  }
  return { file, text, frontmatter: parseFrontmatter(match[1]), sections };
}

export function listCaseFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .sort();
}

export function loadCases(dir: string): Case[] {
  return listCaseFiles(dir).map((file) =>
    parseCase(file, readFileSync(join(dir, file), "utf8")),
  );
}

export function text(value: Frontmatter[string] | undefined): string {
  if (value === null || value === undefined) return "";
  return Array.isArray(value) ? value.join(", ") : String(value);
}

export function list(value: Frontmatter[string] | undefined): string[] {
  if (value === null || value === undefined || value === "") return [];
  return Array.isArray(value) ? value : [String(value)];
}

/** What the case is about, without its boilerplate: title, problem, initiative and impact. */
export function caseSummary(item: Case): string {
  return [
    text(item.frontmatter.title),
    `Company: ${text(item.frontmatter.company)}. Industry: ${text(item.frontmatter.industry)}. ` +
      `Country: ${text(item.frontmatter.country)}. Year: ${text(item.frontmatter.year) || "not given"}.`,
    `Problem:\n${item.sections["Problem statement"] ?? ""}`,
    `Initiative:\n${item.sections["Initiative"] ?? ""}`,
    `Impact:\n${item.sections["Impact"] ?? ""}`,
  ].join("\n\n");
}

/**
 * The case files themselves, as the anchors' source: nothing is copied. set never writes a file,
 * and fails when the text differs from the file's, so an anchor always matches its file.
 */
export class CaseFileSourceRepo implements ExternalSourceRepo {
  constructor(private readonly dir: string) {}

  async get(
    sourceTypeKey: string,
    sourceKey: string,
  ): Promise<string | undefined> {
    if (sourceTypeKey !== CASE_SOURCE_TYPE || !isFileName(sourceKey))
      return undefined;
    try {
      return await readFile(join(this.dir, sourceKey), "utf8");
    } catch {
      return undefined;
    }
  }

  async list(
    sourceTypeKey: string,
    sourceKeys: string[],
  ): Promise<Record<string, string>> {
    const found = await Promise.all(
      sourceKeys.map(
        async (key) => [key, await this.get(sourceTypeKey, key)] as const,
      ),
    );
    return Object.fromEntries(
      found.filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    );
  }

  async set(
    sourceTypeKey: string,
    sourceKey: string,
    source: string,
  ): Promise<boolean> {
    return (await this.get(sourceTypeKey, sourceKey)) === source;
  }
}

/** A plain file name: no folders, so a key cannot point outside the cases folder. */
function isFileName(key: string): boolean {
  return /^[\w.-]+\.md$/.test(key) && !key.startsWith(".");
}
