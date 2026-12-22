import { describe, expect, it } from "vitest";
import { scriptedModel, type Reply } from "@/test/scripted-model";
import type { LoopEvent } from "../events";
import { runAlternatives } from "./flow";
import { noLimits, type AlternativesState, type Brief } from "./state";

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

/** Proposes three options, assesses each and compares them, as a good model would. */
function goodModel(steps: string[] = []) {
  return scriptedModel((nextStep, system): Reply => {
    steps.push(nextStep);
    if (nextStep.includes("propose_alternatives")) {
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
    }
    if (nextStep.includes("assess_alternative"))
      return { name: "assess_alternative", args: assessment };
    expect(system).toContain("Benefit high");
    const tradeOffs = ["a1", "a2", "a3"].map((alternativeId) => ({
      alternativeId,
      givesUp: [`Not ${alternativeId}`],
    }));
    return { name: "compare", args: { tradeOffs } };
  });
}

describe("runAlternatives", () => {
  it("proposes, assesses each option and compares them", async () => {
    const steps: string[] = [];
    const personas: string[] = [];
    const result = await runAlternatives({
      model: goodModel(steps),
      problemStatement: "Parcel emails",
      brief,
      onEvent: (e: LoopEvent<AlternativesState>) => {
        if (e.type === "loopStarted") personas.push(e.persona);
      },
    });

    expect(result.status).toBe("completed");
    const [first] = result.state.alternatives;
    expect(first).toMatchObject({
      id: "a1",
      isBaseline: true,
      tradeOffs: ["Not a1"],
    });
    // Small models write levels in any case, and booleans as text.
    expect(first.assessment).toMatchObject({
      fixesRootCause: true,
      benefit: { level: "high" },
      cost: { run: "low" },
      time: { firstValue: "weeks" },
    });
    expect(
      steps
        .filter((s) => s.includes("assess_alternative"))
        .map((s) => s.match(/a\d/)?.[0]),
    ).toEqual(["a1", "a2", "a3"]);
    expect([...new Set(personas)]).toEqual([
      "proposer",
      "assessor",
      "comparer",
    ]);
  });

  it("asks again until exactly one option is without AI, and ignores unknown keys", async () => {
    const errors: unknown[] = [];
    let tries = 0;
    const good = goodModel();
    const model = scriptedModel((nextStep) => {
      if (!nextStep.includes("propose_alternatives")) return "unused";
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
      model: {
        invoke: (m, t) => (tries < 2 ? model.invoke(m, t) : good.invoke(m, t)),
      },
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

  it("names the values it can't read", async () => {
    const errors: unknown[] = [];
    const bad = {
      ...assessment,
      benefit: { ...assessment.benefit, level: "huge" },
    };
    const good = goodModel();
    let tries = 0;
    await runAlternatives({
      model: {
        invoke: (messages, tools) => {
          const last = messages.at(-1);
          const isAssess =
            last &&
            "content" in last &&
            last.content.includes("assess_alternative");
          if (isAssess && tries++ === 0) {
            return scriptedModel(() => ({
              name: "assess_alternative",
              args: bad,
            })).invoke(messages, tools);
          }
          return good.invoke(messages, tools);
        },
      },
      problemStatement: "x",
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
    expect(errors).toEqual([
      'Nothing saved: benefit.level is "huge", but must be one of low, medium, high.',
    ]);
  });

  it("keeps two usable options instead of asking again", async () => {
    const good = goodModel();
    const model = scriptedModel((nextStep) =>
      nextStep.includes("propose_alternatives")
        ? {
            name: "propose_alternatives",
            args: { alternatives: [option("Page", true), option("AI")] },
          }
        : "unused",
    );
    let proposed = false;
    const result = await runAlternatives({
      model: {
        invoke: (messages, tools) => {
          const reply = proposed
            ? good.invoke(messages, tools)
            : model.invoke(messages, tools);
          proposed = true;
          return reply;
        },
      },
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

  it("continues from a saved state", async () => {
    const first = await runAlternatives({
      model: goodModel(),
      problemStatement: "x",
      brief,
    });
    const saved: AlternativesState = {
      ...first.state,
      step: "assessor",
      isFinished: false,
      alternatives: first.state.alternatives.map((a, i) =>
        i === 0 ? a : { ...a, assessment: undefined, tradeOffs: undefined },
      ),
    };
    const steps: string[] = [];
    const result = await runAlternatives({
      model: goodModel(steps),
      problemStatement: "x",
      brief,
      initialState: JSON.parse(JSON.stringify(saved)),
    });
    expect(result.status).toBe("completed");
    expect(steps[0]).toContain('assess_alternative for a2 "AI replies"');
  });
});
