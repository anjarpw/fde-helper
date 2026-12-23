import { describe, expect, it, vi } from "vitest";
import { scriptedModel, type Reply } from "@/test/scripted-model";
import type { LoopEvent } from "../events";
import { runAlternatives, runAssessment, runComparison } from "./flow";
import { noLimits, type AlternativesState, type Brief } from "./state";

const found = vi.hoisted(() => ({ similarities: [0.8, 0.3] }));

vi.mock("@/database/retrieval", () => {
  const hit = {
    id: "case-1",
    title: "Parcel tracker that failed",
    company: "Acme",
    industry: "Logistics",
    year: "2021",
    outcome: "failed",
    caseType: "ai",
    context: "ctx",
    sections: { problem: "p", initiative: "i", impact: "m", sources: "s" },
    match: { keywords: ["parcel"] },
  };
  return {
    CaseLibrary: {
      open: () => ({
        search: async () => ({
          hits: found.similarities.map((similarity, i) => ({
            ...hit,
            id: `case-${i + 1}`,
            title: `${hit.title} ${i + 1}`,
            match: { similarity, keywords: ["parcel"] },
          })),
        }),
        getCase: async () => hit,
      }),
    },
  };
});

const brief: Brief = {
  discoveries: [
    { key: "rootCause", description: "Why", weight: 0.9, isCompleted: true },
    { key: "volume", description: "How many", weight: 0.5, isCompleted: false },
  ],
  conclusions: [
    {
      discoverykey: "rootCause",
      questionIds: ["q1"],
      answers: ["No shared tracking page"],
      conclusion: "Two couriers have no shared tracking page.",
      weight: "high",
      round: 1,
    },
  ],
  limits: { ...noLimits, budget: "Under 2,000 a month" },
};

const option = (title: string, isBaseline = false, key = "rootCause") => ({
  title,
  approach: `Do ${title}.`,
  isBaseline,
  addresses: [{ discoveryKey: key, how: "Acts on it." }],
});

const assessment = {
  fixesRootCause: "true",
  benefit: {
    level: "High",
    metric: "Reply time down",
    description: "Faster replies.",
  },
  cost: { build: "medium", run: "LOW", description: "A few weeks of work." },
  time: { firstValue: "Weeks", fullDeployment: "months" },
  stakeholders: [
    { who: "Support agents", role: "uses", change: "Fewer emails." },
  ],
  risks: [
    {
      risk: "Wrong status",
      likelihood: "medium",
      mitigation: "Show the source.",
    },
  ],
  assumptions: ["The couriers have an API."],
  reversibility: "easy",
};

/** Proposes three options. */
function proposerModel(steps: string[] = []) {
  return scriptedModel((nextStep): Reply => {
    steps.push(nextStep);
    return {
      name: "propose_alternatives",
      args: {
        alternatives: [
          option("Tracking page", true),
          option("AI replies"),
          option("AI drafts"),
        ],
      },
    };
  });
}

const assessModel = (steps: string[] = []) =>
  scriptedModel((nextStep): Reply => {
    steps.push(nextStep);
    return { name: "assess_alternative", args: assessment };
  });

const proposed = async () =>
  (
    await runAlternatives({
      model: proposerModel(),
      problemStatement: "Parcel emails",
      brief,
    })
  ).state;

const withAssessed = (state: AlternativesState, ids: string[]) => ({
  ...state,
  alternatives: state.alternatives.map((a) =>
    ids.includes(a.id) ? { ...a, assessment: assessment as never } : a,
  ),
});

describe("the alternatives loops", () => {
  it("proposes after looking for similar cases, and assesses nothing", async () => {
    const calls: string[] = [];
    const result = await runAlternatives({
      model: proposerModel(),
      problemStatement: "Parcel emails",
      brief,
      onEvent: (e: LoopEvent<AlternativesState>) => {
        if (e.type === "loopFinished")
          calls.push(...e.calls.map((c) => c.name));
      },
    });
    expect(result.status).toBe("completed");
    expect(calls).toEqual(["propose_alternatives"]);
    expect(result.state.step).toBe("proposer");
    expect(result.state.alternatives.map((a) => a.assessment)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("assesses only the option it is asked to", async () => {
    const steps: string[] = [];
    const result = await runAssessment({
      model: assessModel(steps),
      problemStatement: "x",
      brief,
      initialState: await proposed(),
      alternativeId: "a2",
    });
    expect(result.status).toBe("completed");
    expect(steps[0]).toContain('"AI replies"');
    const [a1, a2, a3] = result.state.alternatives;
    expect(a1.assessment).toBeUndefined();
    expect(a3.assessment).toBeUndefined();
    // Small models write levels in any case, and booleans as text.
    expect(a2.assessment).toMatchObject({
      fixesRootCause: true,
      benefit: { level: "high" },
      cost: { run: "low" },
      time: { firstValue: "weeks" },
    });
  });

  it("links each option to the cases that are at least 50% similar, with the score", async () => {
    found.similarities = [0.8, 0.6, 0.3];
    const state = await proposed();
    for (const a of state.alternatives)
      expect(a.inspiredBy?.map((c) => [c.caseId, c.score])).toEqual([
        ["case-1", 0.8],
        ["case-2", 0.6],
      ]);
    expect(state.alternatives[0].inspiredBy?.[0].title).toBe(
      "Parcel tracker that failed 1",
    );
    expect(state.alternatives[0].inspiredBy?.[0].note).toContain("parcel");
  });

  it("takes the best case, however low, when none is 50% similar", async () => {
    found.similarities = [0.1, 0.3, 0.2];
    const state = await proposed();
    expect(state.alternatives[0].inspiredBy?.map((c) => c.score)).toEqual([
      0.3,
    ]);
  });

  it("assesses an option again, replacing the old assessment", async () => {
    const steps: string[] = [];
    const result = await runAssessment({
      model: assessModel(steps),
      problemStatement: "x",
      brief,
      initialState: withAssessed(await proposed(), ["a1"]),
      alternativeId: "a1",
    });
    expect(steps).toHaveLength(1);
    expect(result.state.alternatives[0].assessment).toMatchObject({
      benefit: { level: "high" },
    });
  });

  it("looks for failed cases before assessing", async () => {
    const calls: string[] = [];
    let searched = false;
    const result = await runAssessment({
      model: scriptedModel((nextStep, system): Reply => {
        expect(nextStep).toContain("failed cases");
        expect(system).toContain("devil's advocate");
        if (!searched) {
          searched = true;
          return { name: "find_similar_cases", args: { query: "failed" } };
        }
        return { name: "assess_alternative", args: assessment };
      }),
      problemStatement: "x",
      brief,
      initialState: await proposed(),
      alternativeId: "a2",
      onEvent: (e) => {
        if (e.type === "loopFinished")
          calls.push(...e.calls.map((c) => c.name));
      },
    });
    expect(result.status).toBe("completed");
    expect(calls).toEqual(["find_similar_cases", "assess_alternative"]);
  });

  it("names the values it can't read", async () => {
    const errors: unknown[] = [];
    let tries = 0;
    await runAssessment({
      model: scriptedModel(() => ({
        name: "assess_alternative",
        args:
          tries++ === 0
            ? {
                ...assessment,
                benefit: { ...assessment.benefit, level: "huge" },
              }
            : assessment,
      })),
      problemStatement: "x",
      brief,
      initialState: await proposed(),
      alternativeId: "a1",
      onEvent: (e) => {
        if (e.type === "loopFinished")
          errors.push(
            ...e.calls
              .filter((c) => c.status === "failed")
              .map((c) => c.result),
          );
      },
    });
    expect(errors).toEqual([
      'Nothing saved: benefit.level is "huge", but must be one of low, medium, high.',
    ]);
  });

  it("refuses to compare fewer than two assessed options", async () => {
    const state = withAssessed(await proposed(), ["a1"]);
    expect(() =>
      runComparison({
        model: assessModel(),
        problemStatement: "x",
        brief,
        initialState: state,
      }),
    ).toThrow("at least two");
  });

  it("compares the assessed options only", async () => {
    const systems: string[] = [];
    const state = withAssessed(await proposed(), ["a1", "a3"]);
    const result = await runComparison({
      model: scriptedModel((nextStep, system): Reply => {
        systems.push(system);
        expect(nextStep).toContain("a1, a3");
        return {
          name: "compare",
          args: {
            tradeOffs: ["a1", "a2", "a3"].map((alternativeId) => ({
              alternativeId,
              givesUp: [`Not ${alternativeId}`],
            })),
          },
        };
      }),
      problemStatement: "x",
      brief,
      initialState: state,
    });
    expect(result.status).toBe("completed");
    expect(systems[0]).toContain("Benefit High");
    expect(systems[0]).not.toContain("a2: AI replies");
    expect(result.state.alternatives.map((a) => a.tradeOffs)).toEqual([
      ["Not a1"],
      undefined,
      ["Not a3"],
    ]);
  });
});

describe("runAlternatives", () => {
  it("asks again until exactly one option is without AI, and ignores unknown keys", async () => {
    const errors: unknown[] = [];
    let tries = 0;
    const model = scriptedModel(() => {
      tries++;
      const alternatives =
        tries === 1
          ? [option("A"), option("B"), option("C")]
          : [
              option("A", true),
              option("B"),
              option("C"),
              option("D", false, "made-up"),
            ];
      return { name: "propose_alternatives", args: { alternatives } };
    });
    const result = await runAlternatives({
      model,
      problemStatement: "Parcel emails",
      brief,
      onEvent: (e) => {
        if (e.type === "loopFinished")
          errors.push(
            ...e.calls
              .filter((c) => c.status === "failed")
              .map((c) => c.result),
          );
      },
    });
    expect(errors[0]).toContain("0 options have isBaseline: true");
    expect(result.status).toBe("completed");
  });

  it("keeps two usable options instead of asking again", async () => {
    const model = scriptedModel((nextStep) =>
      nextStep.includes("propose_alternatives")
        ? {
            name: "propose_alternatives",
            args: { alternatives: [option("Page", true), option("AI")] },
          }
        : "unused",
    );
    const result = await runAlternatives({
      model,
      problemStatement: "x",
      brief,
    });
    expect(result.state.alternatives.map((a) => a.title)).toEqual([
      "Page",
      "AI",
    ]);
  });

  it("ends as stuck when the model keeps sending unusable options", async () => {
    const model = scriptedModel(() => ({
      name: "propose_alternatives",
      args: { alternatives: [option("A", true, "nope")] },
    }));
    const result = await runAlternatives({
      model,
      problemStatement: "Parcel emails",
      brief,
    });
    expect(result.status).toBe("stuck");
    expect(result.reply).toContain('"nope":"not a discovery key"');
  });
});
