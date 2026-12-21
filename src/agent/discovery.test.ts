import { describe, expect, it } from "vitest";
import {
  coverage,
  discoveryStateSchema,
  stateProblems,
  type DiscoveryState,
} from "./discovery";

const state: DiscoveryState = {
  discoveries: [
    { discoveryId: "volume", detail: "Call volume and peaks", weight: 3 },
    { discoveryId: "systems", detail: "Systems behind the calls", weight: 2 },
  ],
  questions: [
    {
      questionId: "q1",
      question: "How many calls arrive per weekday?",
      type: "number",
      params: { unit: "calls per day", min: 0 },
      discoveryIds: { volume: 1 },
    },
    {
      questionId: "q2",
      question: "Which systems do agents use on a call?",
      type: "mcq",
      params: { choices: ["CRM", "Core banking", "Ticketing", "Not sure"], multiple: true },
      discoveryIds: { systems: 1, volume: 0.5 },
    },
    {
      questionId: "q3",
      question: "Describe what happens when a call is transferred.",
      type: "string",
      params: {},
      discoveryIds: { systems: 1 },
    },
  ],
  answers: [
    { questionId: "q1", answer: "4200" },
    { questionId: "q2", answer: "CRM; Ticketing" },
  ],
};

describe("discovery state", () => {
  it("parses with the schema", () => {
    expect(discoveryStateSchema.parse(state)).toEqual(state);
  });

  it("measures weighted coverage per discovery", () => {
    expect(coverage(state, "volume")).toBe(1);
    expect(coverage(state, "systems")).toBe(0.5);
    expect(coverage(state, "unknown")).toBe(0);
  });

  it("finds no problems in a consistent state", () => {
    expect(stateProblems(state)).toEqual([]);
  });

  it("reports bad links and answers that do not fit", () => {
    const broken: DiscoveryState = {
      ...state,
      questions: [{ ...state.questions[0]!, discoveryIds: { budget: 1 } }],
      answers: [
        { questionId: "q1", answer: "lots" },
        { questionId: "q9", answer: "x" },
      ],
    };
    expect(stateProblems(broken)).toEqual([
      'question "q1" links unknown discovery "budget"',
      'answer to "q1": expected a number',
      'answer for unknown question "q9"',
    ]);
  });

  it("rejects an mcq with fewer than two choices", () => {
    const bad = {
      ...state,
      questions: [{ ...state.questions[1]!, params: { choices: ["Only"], multiple: false } }],
    };
    expect(discoveryStateSchema.safeParse(bad).success).toBe(false);
  });
});
