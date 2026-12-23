import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CASE_SOURCE_TYPE,
  CaseFileSourceRepo,
  parseCase,
  parseFrontmatter,
  type Case,
} from "./cases";
import { tidyContext, tidyKeywords } from "./enrich";
import {
  selectCandidates,
  similarityOf,
  tidyComparison,
  verticesOf,
  type GraphNode,
} from "./graph";
import { caseMetadata } from "./indexers";
import { AnswerCache, embeddingPrefix } from "./ollama";

const CASES = join(process.cwd(), "src/database/cases");
const TELEKOM = "telco-050-deutsche-telekom-ran-guardian.md";

describe("case files", () => {
  it("reads the frontmatter: JSON strings and lists, numbers, null and bare text", () => {
    expect(
      parseFrontmatter(
        'id: telco-001\ntitle: "A: title"\nyear: 2024\nevidence: null\nkeywords: ["a", "b"]\noutcome: positive',
      ),
    ).toEqual({
      id: "telco-001",
      title: "A: title",
      year: 2024,
      evidence: null,
      keywords: ["a", "b"],
      outcome: "positive",
    });
  });

  it("splits a real case into frontmatter and sections", () => {
    const item = parseCase(TELEKOM, readFileSync(join(CASES, TELEKOM), "utf8"));
    expect(item.frontmatter.id).toBe("telco-050");
    expect(item.frontmatter.year).toBe(2026);
    expect(Object.keys(item.sections)).toEqual([
      "Problem statement",
      "Initiative",
      "Impact",
      "Case type",
      "Discussion prompts",
      "Sources",
    ]);
    expect(item.sections["Initiative"]).toContain("Frag Magenta");
  });

  it("serves the files as they are, and never writes one", async () => {
    const repo = new CaseFileSourceRepo(CASES);
    const file = readFileSync(join(CASES, TELEKOM), "utf8");
    expect(await repo.get(CASE_SOURCE_TYPE, TELEKOM)).toBe(file);
    expect(await repo.set(CASE_SOURCE_TYPE, TELEKOM, file)).toBe(true);
    expect(await repo.set(CASE_SOURCE_TYPE, TELEKOM, "changed")).toBe(false);
    expect(readFileSync(join(CASES, TELEKOM), "utf8")).toBe(file);
    expect(await repo.list(CASE_SOURCE_TYPE, [TELEKOM, "missing.md"])).toEqual({
      [TELEKOM]: file,
    });
  });

  it("refuses keys outside the cases folder, and other source types", async () => {
    const repo = new CaseFileSourceRepo(CASES);
    expect(
      await repo.get(CASE_SOURCE_TYPE, "../ingestseed.ts"),
    ).toBeUndefined();
    expect(
      await repo.get(CASE_SOURCE_TYPE, "..\\..\\package.json"),
    ).toBeUndefined();
    expect(await repo.get("markdown", TELEKOM)).toBeUndefined();
  });
});

describe("enrichment", () => {
  it("keeps 3 sentences, without the label a small model puts first", () => {
    expect(
      tidyContext(
        "Context: This passage describes a bank. It uses AI. It saves money. It is big.",
      ),
    ).toBe("A bank. It uses AI. It saves money.");
    expect(
      tidyContext("Here is the context:\nGBP 120 million. Second one."),
    ).toBe("GBP 120 million. Second one.");
  });

  it("tidies keywords: lowercase, no repeats, none of the case's own, no stop words", () => {
    expect(
      tidyKeywords(
        [
          "Frag Magenta",
          "frag magenta",
          "RAN",
          "the",
          "chatbot",
          42,
          "a very long keyword with too many words",
        ],
        ["Chatbot"],
      ),
    ).toEqual(["frag magenta", "ran"]);
    expect(tidyKeywords("not a list", [])).toEqual([]);
  });
});

describe("metadata", () => {
  it("has every frontmatter field, lowercased keywords, the model's keywords, and no empty keys", () => {
    const item = parseCase(TELEKOM, readFileSync(join(CASES, TELEKOM), "utf8"));
    const metadata = caseMetadata(item, ["frag magenta"]);
    expect(metadata.id).toEqual(["telco-050"]);
    expect(metadata.file).toEqual([TELEKOM]);
    expect(metadata.industry_prefix).toEqual(["telco"]);
    expect(metadata.year).toEqual(["2026"]);
    expect(metadata.keywords).toContain("ran agent");
    expect(metadata.ai_keywords).toEqual(["frag magenta"]);
    expect(metadata.secondary_case_types).toBeUndefined(); // [] in the file
    expect(metadata.evidence).toBeUndefined(); // not in this file
  });
});

function node(
  anchorId: string,
  industry: string,
  keywords: string[],
  vector: number[],
): GraphNode {
  const item = {
    file: `${anchorId}.md`,
    text: "",
    frontmatter: { industry },
    sections: {},
  } satisfies Case;
  return { anchorId, item, industry, keywords, vector };
}

describe("graph candidates", () => {
  const nodes = [
    node("bank-chat", "Banking", ["chatbot", "customer service"], [1, 0, 0]),
    node(
      "bank-chat-2",
      "Banking",
      ["chatbot", "virtual assistant"],
      [0.9, 0.1, 0],
    ),
    node("bank-fraud", "Banking", ["fraud", "customer service"], [0, 1, 0]),
    node(
      "telco-chat",
      "Telecommunications",
      ["chatbot", "call deflection"],
      [0.95, 0, 0.05],
    ),
    node("farm", "Agriculture", ["crop disease"], [0, 0, 1]),
  ];

  it("pairs only cases that share a keyword word, each pair once", () => {
    const pairs = selectCandidates(nodes, { neighbors: 4, sameIndustry: 2 });
    const keys = pairs.map((pair) =>
      [pair.a.anchorId, pair.b.anchorId].sort().join("~"),
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.some((key) => key.includes("farm"))).toBe(false);
    expect(keys).toContain("bank-chat~telco-chat");
  });

  it("takes some neighbours from other industries", () => {
    const pairs = selectCandidates(nodes, { neighbors: 1, sameIndustry: 0 });
    const fromBankChat = pairs.filter(
      (pair) => pair.a.anchorId === "bank-chat",
    );
    expect(fromBankChat.map((pair) => pair.b.anchorId)).toEqual(["telco-chat"]);
  });

  it("fills up from the case's own industry when other industries have too few", () => {
    const pairs = selectCandidates(nodes, { neighbors: 2, sameIndustry: 0 });
    const fromBankFraud = pairs.filter(
      (pair) =>
        pair.a.anchorId === "bank-fraud" || pair.b.anchorId === "bank-fraud",
    );
    expect(fromBankFraud.length).toBeGreaterThan(0);
  });
});

describe("graph weights", () => {
  it("weights the aspects into a similarity from 0 to 1, tagged by the strongest", () => {
    const comparison = tidyComparison({
      problem: 8,
      solution: "6",
      technology: 14,
      context: -3,
      description: " Both  chat. ",
    });
    expect(comparison).toEqual({
      problem: 8,
      solution: 6,
      technology: 10,
      context: 0,
      description: "Both chat.",
    });
    expect(similarityOf(comparison)).toEqual({
      similarity: 0.64,
      strongest: "technology",
    });
  });

  it("connects both ways with the same weight, tag and description", () => {
    const [a, b] = [
      node("a", "Banking", ["chatbot"], [1, 0]),
      node("b", "Banking", ["chatbot"], [1, 0]),
    ];
    const comparison = tidyComparison({
      problem: 9,
      solution: 9,
      technology: 5,
      context: 5,
      description: "Both chat.",
    });
    const vertices = verticesOf(
      { a, b, keywordOverlap: 1, cosine: 1, shared: ["chatbot"] },
      comparison,
      [0.5, 0.5],
    );
    expect(
      vertices.map(({ from, vertex }) => [
        from,
        vertex.toAnchorId,
        vertex.tag,
        vertex.weight,
      ]),
    ).toEqual([
      ["a", "b", "similar-problem", 0.78],
      ["b", "a", "similar-problem", 0.78],
    ]);
    expect(vertices[0].vertex.vertexId).not.toBe(vertices[1].vertex.vertexId);
  });
});

describe("ollama helpers", () => {
  it("keeps answers by key", () => {
    const cache = new AnswerCache(":memory:");
    const key = AnswerCache.keyOf(["chat", "model", "prompt"]);
    expect(cache.get(key)).toBeUndefined();
    cache.set(key, "model", "answer");
    expect(cache.get(key)).toBe("answer");
    cache.close();
  });

  it("prefixes text only for nomic-embed-text", () => {
    expect(embeddingPrefix("nomic-embed-text", "query")).toBe("search_query: ");
    expect(embeddingPrefix("nomic-embed-text:latest", "document")).toBe(
      "search_document: ",
    );
    expect(embeddingPrefix("mxbai-embed-large", "query")).toBe("");
  });
});
