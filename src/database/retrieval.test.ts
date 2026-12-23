// Runs against the committed cases.sqlite, without Ollama: only searches that need no embedding.
import { describe, expect, it } from "vitest";
import { CaseLibrary, relatedVertices } from "./retrieval";

const library = CaseLibrary.open();

describe("the case library", () => {
  it("keeps only stored keywords, finds singulars of plurals, and drops question words and common words", () => {
    const keywords = library.knownKeywords([
      "I want to know working examples of AI for insurances",
      "underwriting",
    ]);
    expect(keywords).toContain("insurance");
    expect(keywords).toContain("underwriting");
    for (const word of [
      "want",
      "know",
      "working",
      "examples",
      "ai",
      "insurances",
    ]) {
      expect(keywords).not.toContain(word);
    }
  });

  it("writes filter values as stored, and leaves out unknown ones", async () => {
    expect(
      await library.cleanFilters({
        industry: ["banking AND finance", "Spaceflight"],
        outcome: ["POSITIVE"],
        yearFrom: 2022,
        yearTo: 3000,
      }),
    ).toEqual({
      industry: ["Banking and finance"],
      outcome: ["positive"],
      yearFrom: 2022,
    });
  });

  it("searches by filters alone, every filter having to match", async () => {
    const { hits, notices } = await library.search({
      text: "",
      filters: { country: ["Indonesia"], yearFrom: 2025 },
      limit: 50,
    });
    expect(notices).toEqual([]);
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) {
      expect(hit.country).toBe("Indonesia");
      expect(Number(hit.year)).toBeGreaterThanOrEqual(2025);
    }
  });

  it("gives the pipeline it ran, and how each step found each case", async () => {
    const { pipeline, hits } = await library.search({
      text: "",
      keywords: ["chatbot"],
      filters: { outcome: ["negative"] },
      limit: 3,
    });
    expect(pipeline.map((item) => item.identifier)).toEqual([
      "metadata",
      "bm25",
    ]);
    expect(hits.length).toBe(3);
    for (const hit of hits) {
      const methods = (hit.retrieval as { method: string }[]).map(
        (item) => item.method,
      );
      expect(methods).toEqual(["search:params", "search:keywords"]);
    }
  });

  it("adds the graph's similar cases, and puts the priorities first without leaving others out", async () => {
    const base = {
      text: "",
      keywords: ["chatbot"],
      filters: { outcome: ["negative"] },
      limit: 50,
    };
    const plain = await library.search(base);
    const widened = await library.search({ ...base, similar: 1 });
    expect(widened.pipeline.at(-1)?.identifier).toBe("graph:transverse");
    expect(widened.hits.length).toBeGreaterThan(plain.hits.length);

    const preferred = await library.search({
      ...base,
      prefer: { country: ["united states"] },
    });
    expect(preferred.query.prefer).toEqual({ country: ["United States"] });
    expect(preferred.hits.map((hit) => hit.id).sort()).toEqual(
      plain.hits.map((hit) => hit.id).sort(),
    );
    const firstOther = preferred.hits.findIndex(
      (hit) => hit.country !== "United States",
    );
    expect(firstOther).toBeGreaterThan(0);
    for (const hit of preferred.hits.slice(firstOther))
      expect(hit.country).not.toBe("United States");
  });

  it("reranks only with a question", async () => {
    const { query, pipeline } = await library.search({
      text: "",
      keywords: ["chatbot"],
      rerank: true,
    });
    expect(query.rerank).toBe(false);
    expect(pipeline.map((item) => item.identifier)).not.toContain("rerank");
  });

  it("says so when no case matches every filter", async () => {
    const { notices } = await library.search({
      text: "",
      keywords: ["chatbot"],
      filters: { industry: ["Mining"], country: ["Japan"] },
    });
    expect(notices).toEqual([
      "No case matches every filter, so these results leave the filters out.",
    ]);
  });

  it("gives a case with its sections, from its file, and its similar cases from the graph", async () => {
    const hit = await library.getCase("telco-050");
    expect(hit?.file).toBe("telco-050-deutsche-telekom-ran-guardian.md");
    expect(hit?.sections.initiative).toContain("Frag Magenta");
    expect(hit?.context.length).toBeGreaterThan(0);
    expect(hit?.related.length).toBeGreaterThan(0);
    for (const related of hit?.related ?? []) {
      // db:seed keeps similarities of 0.4 and up, db:graphify shared concepts of 0.25 and up
      expect(related.weight).toBeGreaterThanOrEqual(
        related.tag.startsWith("graphify-") ? 0.25 : 0.4,
      );
      expect(related.title).not.toBe("");
    }
    expect(await library.getCase("nope-001")).toBeUndefined();
  });

  it("gives a case its graphify concepts and community, and cases that share its concepts", async () => {
    const hit = await library.getCase("agriculture-003");
    expect(hit?.concepts).toContain("bankruptcy");
    expect(hit?.community).not.toBe("");
    expect(
      hit?.related.some((related) => related.tag === "graphify-concepts"),
    ).toBe(true);
    expect(new Set(hit?.related.map((related) => related.id)).size).toBe(
      hit?.related.length,
    );
  });

  it("searches by a graphify concept", async () => {
    const { hits, query } = await library.search({
      text: "",
      filters: { concepts: ["RANSOMWARE"] },
      limit: 50,
    });
    expect(query.filters.concepts).toEqual(["ransomware"]);
    expect(hits.length).toBeGreaterThan(5);
    for (const hit of hits) expect(hit.concepts).toContain("ransomware");
  });
});

describe("the similar cases shown", () => {
  const vertex = (toAnchorId: string, tag: string, weight: number) => ({
    toAnchorId,
    tag,
    weight,
  });

  it("puts the model's similar cases first, then those sharing concepts, each case once", () => {
    const shown = relatedVertices([
      vertex("a", "graphify-concepts", 0.9),
      vertex("b", "similar-problem", 0.5),
      vertex("c", "similar-solution", 0.7),
      vertex("b", "graphify-concepts", 0.8),
      vertex("d", "similar-context", 0.45),
      vertex("e", "similar-problem", 0.41),
      vertex("e", "graphify-pattern", 0.6),
      vertex("f", "graphify-concepts", 0.3),
    ]);
    expect(shown.map((item) => `${item.toAnchorId} ${item.tag}`)).toEqual([
      "c similar-solution",
      "b similar-problem",
      "d similar-context",
      "a graphify-concepts",
      "e graphify-pattern",
    ]);
  });
});
