import { describe, expect, it } from "vitest";
import { describeNextStep } from "./personas";
import { initialState, type AgentState } from "./state";

const conclusion = { questionIds: [], answers: [], weight: "medium" as const, round: 1 };
const secondRound: AgentState = {
  ...initialState,
  round: 2,
  step: "questionaire",
  discoveries: [
    { key: "metric", description: "Who measures it", weight: 0.8, isCompleted: false },
    { key: "volume", description: "Count the emails", weight: 0.5, isCompleted: true },
  ],
  questions: [
    { id: "q1", question: "What is the target?", discoveryKeys: { metric: 1 }, round: 1 },
    { id: "q2", question: "Who tracks it?", discoveryKeys: { metric: 1 }, round: 1 },
    { id: "q3", question: "How many emails arrive?", discoveryKeys: { volume: 1 }, round: 1 },
  ],
  answers: [
    { questionId: "q1", answer: "Two hours" },
    { questionId: "q3", answer: "900 a day" },
  ],
  conclusions: [
    { ...conclusion, discoverykey: "metric", conclusion: "Target is two hours." },
    { ...conclusion, discoverykey: "volume", conclusion: "About 900 a day." },
  ],
};

describe("describeNextStep for discovery", () => {
  it("separates completed, open and new items", () => {
    const lines = describeNextStep({ ...secondRound, step: "discovery" }).split("\n");
    expect(lines[0]).toBe("Completed, never pick these again: volume.");
    expect(lines[1]).toBe("Still open, pick these again: metric.");
    expect(lines[2]).toMatch(/^New items to choose from: problem, /);
    expect(lines[2]).not.toMatch(/\b(metric|volume)\b/);
  });
});

describe("describeNextStep for the questionnaire", () => {
  it("lists every conclusion and question before asking for new ones", () => {
    const [known, request] = describeNextStep(secondRound).split("Next step:");
    expect(known).toContain("- `metric`: Target is two hours.");
    expect(known).toContain("- `volume` (completed): About 900 a day.");
    expect(known).toContain('What is the target? "Two hours"');
    expect(known).toContain("Who tracks it? (no answer)");
    expect(known).toContain("- q3: How many emails arrive?");
    expect(request).toContain("Every question must be new");
  });

  it("starts with the request in the first round", () => {
    const firstRound = { ...secondRound, round: 1, questions: [], answers: [], conclusions: [] };
    expect(describeNextStep(firstRound)).toMatch(/^Next step: call save_questions once/);
  });
});
