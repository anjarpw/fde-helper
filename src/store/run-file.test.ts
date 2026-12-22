import { describe, expect, it } from "vitest";
import { initialState } from "@/agent/state";
import { fromRunFile, toRunFile } from "./run-file";
import type { SavedRun } from "./run-store";

const run: SavedRun = {
  id: "a",
  createdAt: 1,
  problemStatement: "Long waits",
  maxRounds: 5,
  picksPerRound: 8,
  status: "waiting",
  message: "",
  state: {
    ...initialState,
    questions: [
      { id: "q1", question: "Why?", discoveryKeys: { metric: 1 }, round: 1 },
    ],
  },
  turns: [
    {
      id: 1,
      round: 1,
      persona: "questionaire",
      loops: [
        {
          calls: [
            {
              id: "c",
              name: "save_questions",
              args: {},
              status: "success",
              result: { saved: 1 },
            },
          ],
          text: "",
        },
      ],
    },
  ],
  drafts: { q1: "Because" },
};

describe("run files", () => {
  it("reads back what it exported", () => {
    expect(fromRunFile(toRunFile([run]))).toEqual([run]);
  });

  it("explains what is wrong with a file", () => {
    expect(() => fromRunFile("not json")).toThrow("This file is not JSON.");
    expect(() => fromRunFile('{"runs": []}')).toThrow(
      "not a file exported from FDE Helper",
    );
    const newer = JSON.parse(toRunFile([run]));
    expect(() => fromRunFile(JSON.stringify({ ...newer, version: 2 }))).toThrow(
      "newer version",
    );
    const damaged = JSON.parse(toRunFile([run, run]));
    delete damaged.runs[1].state;
    expect(() => fromRunFile(JSON.stringify(damaged))).toThrow(
      "Discovery 2 in this file",
    );
  });
});
