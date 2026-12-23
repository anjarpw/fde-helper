import { beforeEach, describe, expect, it, vi } from "vitest";
import { scriptedModel, type Reply } from "@/test/scripted-model";
import type { LoopEvent } from "../events";
import { runAlternatives, runAssessment, runComparison } from "./flow";
import { noLimits, type AlternativesState, type Brief } from "./state";

type Found = { similarity: number; outcome: string };
// The default: of the cases that worked and are at least 50% similar, case-1, case-3 and case-4 are
// the top 3; case-2 failed, case-5 is the fourth and case-6 is not similar enough.
const DEFAULT_FOUND: Found[] = [
  { similarity: 0.8, outcome: "positive" },
  { similarity: 0.9, outcome: "negative" },
  { similarity: 0.6, outcome: "positive" },
  { similarity: 0.55, outcome: "positive" },
  { similarity: 0.51, outcome: "positive" },
  { similarity: 0.3, outcome: "positive" },
];
const found = vi.hoisted(() => ({ hits: [] as Found[] }));

vi.mock("@/database/retrieval", () => {
  const hit = {
    id: "case-1",
    title: "Parcel tracker",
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
          hits: found.hits.map(({ similarity, outcome }, i) => ({
            ...hit,
            id: `case-${i + 1}`,
            title: `${hit.title} ${i + 1}`,
            outcome,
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

/**
 * Proposes three options, then improves each with the first case it is given, and finds that
 * enough after `enoughAfter` improvements.
 */
function proposerModel(steps: string[] = [], enoughAfter = 1) {
  const revisions: Record<string, number> = {};
  return scriptedModel((nextStep): Reply => {
    steps.push(nextStep);
    const refining =
      /refine_alternative once for (a\d+), .*? in (case-\d+)/.exec(nextStep);
    if (refining) {
      const [, id, caseId] = refining;
      revisions[id] = (revisions[id] ?? 0) + 1;
      return {
        name: "refine_alternative",
        args: {
          title: `Better ${id}`,
          approach: `Do it as ${caseId} did.`,
          borrowed: [
            { caseId, note: "Rolled it out courier by courier." },
            { caseId: "case-404", note: "Not listed." },
          ],
          enough: revisions[id] >= enoughAfter ? "true" : "false",
        },
      };
    }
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
  beforeEach(() => {
    found.hits = DEFAULT_FOUND;
  });

  it("proposes, then improves each option with cases, and assesses nothing", async () => {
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
    expect(calls).toEqual([
      "propose_alternatives",
      "refine_alternative",
      "refine_alternative",
      "refine_alternative",
    ]);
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
    expect(steps[0]).toContain('"Better a2"');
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

  it("gives the model only the top 3 cases that worked and are similar enough", async () => {
    const steps: string[] = [];
    await runAlternatives({
      model: proposerModel(steps),
      problemStatement: "Parcel emails",
      brief,
    });
    const refine = steps.find((step) => step.includes("refine_alternative"));
    expect(refine).toContain("case-1, case-3, case-4.");
  });

  it("links the cases the model took from, with their score, and nothing else", async () => {
    const state = await proposed();
    const a2 = state.alternatives[1];
    expect(a2).toMatchObject({
      title: "Better a2",
      approach: "Do it as case-1 did.",
      revision: 1,
      isFinal: true,
    });
    expect(a2.inspiredBy).toEqual([
      {
        caseId: "case-1",
        title: "Parcel tracker 1",
        score: 0.8,
        note: "Rolled it out courier by courier.",
      },
    ]);
  });

  it("improves an option at most 3 times", async () => {
    const calls: string[] = [];
    const result = await runAlternatives({
      model: proposerModel([], 99),
      problemStatement: "Parcel emails",
      brief,
      onEvent: (e) => {
        if (e.type === "loopFinished")
          calls.push(...e.calls.map((c) => c.name));
      },
    });
    expect(result.status).toBe("completed");
    expect(calls.filter((c) => c === "refine_alternative")).toHaveLength(9);
    for (const a of result.state.alternatives)
      expect(a).toMatchObject({ revision: 3, isFinal: true });
  });

  it("keeps an option as proposed when no case that worked is similar enough", async () => {
    found.hits = [
      { similarity: 0.9, outcome: "negative" },
      { similarity: 0.4, outcome: "positive" },
    ];
    const steps: string[] = [];
    const result = await runAlternatives({
      model: proposerModel(steps),
      problemStatement: "Parcel emails",
      brief,
    });
    expect(steps.some((step) => step.includes("refine_alternative"))).toBe(
      false,
    );
    expect(result.state.alternatives[1]).toMatchObject({
      title: "AI replies",
      isFinal: true,
    });
    expect(result.state.alternatives[1].inspiredBy).toBeUndefined();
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

  it("asks for the weaknesses, then backs each risk with a similar failed case", async () => {
    const calls: string[] = [];
    const initialState = await proposed();
    const result = await runAssessment({
      model: scriptedModel((nextStep, system): Reply => {
        expect(nextStep).toContain("weaknesses");
        expect(system).toContain("devil's advocate");
        return { name: "assess_alternative", args: assessment };
      }),
      problemStatement: "x",
      brief,
      initialState,
      alternativeId: "a2",
      onEvent: (e) => {
        if (e.type === "loopFinished")
          calls.push(...e.calls.map((c) => c.name));
      },
    });
    expect(result.status).toBe("completed");
    expect(calls).toEqual(["assess_alternative"]);
    // case-2 is the only one that failed, and it is 90% similar.
    expect(
      result.state.alternatives[1].assessment?.risks[0].failedCase,
    ).toEqual({
      caseId: "case-2",
      title: "Parcel tracker 2",
      score: 0.9,
      note: "ctx",
    });
  });

  it("links no failed case to a risk when none is similar enough", async () => {
    const initialState = await proposed();
    found.hits = [
      { similarity: 0.4, outcome: "negative" },
      { similarity: 0.9, outcome: "positive" },
    ];
    const result = await runAssessment({
      model: assessModel(),
      problemStatement: "x",
      brief,
      initialState,
      alternativeId: "a2",
    });
    expect(
      result.state.alternatives[1].assessment?.risks[0].failedCase,
    ).toBeUndefined();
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
  // No case is similar enough, so these test the proposal alone.
  beforeEach(() => {
    found.hits = [];
  });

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
