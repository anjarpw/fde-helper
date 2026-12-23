import { describe, expect, it } from "vitest";
import { parsePlan, planPrompt } from "./case-search-plan";

const options = {
  industry: ["Banking and finance", "Healthcare"],
  region: ["Europe", "North America"],
  country: ["Germany"],
  outcome: ["positive", "mixed", "in-progress", "negative"],
  case_type: [],
  initiative_type: [],
  community: [],
  concepts: [],
  year: ["2024"],
};

describe("the search plan", () => {
  it("tells the model what each industry holds, and quotes the question as data", () => {
    const prompt = planPrompt("insurers using AI", options);
    expect(prompt).toContain(
      '"Banking and finance" (banks, insurance, payments and lending)',
    );
    expect(prompt).toContain("<question>\ninsurers using AI\n</question>");
  });

  it("reads JSON among other text, with strings for lists and years as text", () => {
    const plan = parsePlan(
      'Here it is: {"searchText": "insurers using AI", "keywords": ["insurer", "", 3, "claim"], ' +
        '"filters": {"industry": "Banking and finance", "region": [], "outcome": ["positive"], "case_type": ["x"], "yearFrom": "2022", "yearTo": null}} done',
      "question",
    );
    expect(plan).toEqual({
      text: "insurers using AI",
      keywords: ["insurer", "claim"],
      // case_type is not one the model may set
      filters: {
        industry: ["Banking and finance"],
        outcome: ["positive"],
        yearFrom: 2022,
      },
    });
  });

  it("searches the question itself when the model leaves searchText out", () => {
    expect(parsePlan("{}", "the question")).toEqual({
      text: "the question",
      keywords: [],
      filters: {},
    });
  });

  it("fails without JSON, so the route can search the words as typed", () => {
    expect(() => parsePlan("save_questions", "q")).toThrow(
      "did not answer with JSON",
    );
  });
});
