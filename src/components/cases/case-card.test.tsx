import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { CaseHit } from "@/lib/case-search-types";
import { CaseCard } from "./case-card";

const hit: CaseHit = {
  id: "banking-001",
  file: "banking-001-x.md",
  title: "An insurer settles claims in minutes",
  company: "Example Insurer",
  industry: "Banking and finance",
  subIndustry: "",
  region: "Europe",
  country: "Germany",
  year: "2024",
  outcome: "positive",
  caseType: "",
  initiativeType: "",
  sourceType: [],
  evidence: null,
  keywords: [],
  concepts: [],
  community: "",
  context: "An insurer reads claim documents with AI.",
  sections: { problem: "", initiative: "", impact: "", sources: "" },
  match: { keywords: ["claim"] },
  retrieval: [{ method: "search:keywords", found: { claim: 3 } }],
  related: [],
};

const render = (props: Partial<Parameters<typeof CaseCard>[0]> = {}) =>
  renderToStaticMarkup(
    <CaseCard hit={hit} onOpenCase={() => {}} {...props} />,
  );

describe("a case card", () => {
  it("shows the model's commentary with its relevance", () => {
    const html = render({
      commentary: {
        status: "done",
        commentary: {
          relevance: "high",
          matches: "It settles claims with AI.",
          differences: "It is in Germany.",
          takeaway: "Start with simple claims.",
        },
      },
    });
    expect(html).toContain("Close match");
    expect(html).toContain("It settles claims with AI.");
    expect(html).toContain("It is in Germany.");
    expect(html).toContain("Start with simple claims.");
  });

  it("says when the commentary is coming or failed, and shows nothing without one", () => {
    expect(render({ commentary: { status: "loading" } })).toContain(
      "comparing this case with your question",
    );
    expect(
      render({ commentary: { status: "failed", error: "Ollama is down" } }),
    ).toContain("No commentary: Ollama is down");
    expect(render()).not.toContain("Commentary");
  });

  it("shows how the search found it as JSON", () => {
    const html = render();
    expect(html).toContain("How the search found it (JSON)");
    expect(html).toContain("&quot;search:keywords&quot;");
  });
});
