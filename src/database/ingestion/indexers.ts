import type { IndexStoreManager } from "ragall/ingestion";
import type { AnchorBase, Metadata } from "ragall/models";
import { caseSummary, industryPrefixOf, list, text, type Case } from "./cases";

/**
 * Runs another indexer on a text of its own instead of the whole file, such as the case without its
 * links and boilerplate. ragall gives every indexer the enriched context and the file.
 */
export class ReshapedIndexer implements IndexStoreManager {
  readonly name: string;

  constructor(
    private readonly inner: IndexStoreManager,
    private readonly reshape: (anchor: AnchorBase) => Promise<string>,
  ) {
    this.name = inner.name;
  }

  async index(
    anchorId: string,
    _source: string,
    anchor: AnchorBase,
  ): Promise<void> {
    await this.inner.index(anchorId, await this.reshape(anchor), anchor);
  }

  remove(anchorId: string): Promise<void> {
    return this.inner.remove(anchorId);
  }
}

/** How many times the keywords count, against once for a word of the text. */
const KEYWORD_BOOST = 3;

/**
 * What BM25 counts: the case's own text and context, then its keywords and the model's, repeated
 * so that they count more than a word that happens to appear once.
 */
export function bm25Text(
  item: Case,
  enrichedSource: string,
  aiKeywords: string[],
): string {
  const keywords = [...list(item.frontmatter.keywords), ...aiKeywords].join(
    ". ",
  );
  return [
    caseSummary(item),
    enrichedSource,
    `${text(item.frontmatter.company)}. ${text(item.frontmatter.country)}. ${text(item.frontmatter.region)}.`,
    ...Array.from({ length: KEYWORD_BOOST }, () => keywords),
  ].join("\n\n");
}

/** What is embedded: the meaning of the case, without its links. */
export function vectorText(
  item: Case,
  enrichedSource: string,
  aiKeywords: string[],
): string {
  return [
    enrichedSource,
    caseSummary(item),
    `Keywords: ${[...list(item.frontmatter.keywords), ...aiKeywords].join(", ")}`,
  ].join("\n\n");
}

/** The metadata of a case: its frontmatter as key and values, and the model's keywords. */
export function caseMetadata(item: Case, aiKeywords: string[]): Metadata {
  const fm = item.frontmatter;
  const metadata: Metadata = {
    id: list(fm.id),
    file: [item.file],
    industry_prefix: [industryPrefixOf(item.file)],
    title: list(fm.title),
    company: list(fm.company),
    industry: list(fm.industry),
    sector: list(fm.sector),
    sub_industry: list(fm.sub_industry),
    region: list(fm.region),
    country: list(fm.country),
    year: fm.year === null || fm.year === undefined ? [] : [String(fm.year)],
    case_type: list(fm.case_type),
    secondary_case_types: list(fm.secondary_case_types),
    initiative_type: list(fm.initiative_type),
    outcome: list(fm.outcome),
    source_type: list(fm.source_type),
    evidence: list(fm.evidence),
    keywords: list(fm.keywords).map((keyword) => keyword.toLowerCase()),
    ai_keywords: aiKeywords,
  };
  // a key without values says nothing
  return Object.fromEntries(
    Object.entries(metadata)
      .map(([key, values]) => [
        key,
        [...new Set(values.map((value) => value.trim()).filter(Boolean))],
      ])
      .filter(([, values]) => values.length > 0),
  );
}
