// Runs against the committed cases.sqlite, without Ollama: only searches that need no embedding.
import { describe, expect, it } from "vitest";
import { CaseLibrary } from "./retrieval";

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
      expect(related.weight).toBeGreaterThanOrEqual(0.4);
      expect(related.title).not.toBe("");
    }
    expect(await library.getCase("nope-001")).toBeUndefined();
  });
});
