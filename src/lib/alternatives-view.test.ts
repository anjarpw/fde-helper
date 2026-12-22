import { describe, expect, it } from "vitest";
import type { Alternative, Assessment } from "@/agent/alternatives/state";
import { riskLevel, sortByPriority } from "./alternatives-view";

const base: Assessment = {
  fixesRootCause: false,
  benefit: { level: "medium", metric: "m", description: "d" },
  cost: { build: "medium", run: "medium", description: "d" },
  time: { firstValue: "weeks", fullDeployment: "months" },
  stakeholders: [],
  risks: [{ risk: "r", likelihood: "medium", mitigation: "m" }],
  assumptions: [],
  reversibility: "easy",
};
const option = (
  id: string,
  change: Partial<Assessment> | null,
): Alternative => ({
  id,
  title: id,
  approach: "",
  isBaseline: false,
  addresses: [],
  ...(change && { assessment: { ...base, ...change } }),
});

const options = [
  option("slowCheap", {
    time: { firstValue: "months", fullDeployment: "quarters" },
    cost: { build: "low", run: "low", description: "" },
  }),
  option("fastRisky", {
    time: { firstValue: "days", fullDeployment: "weeks" },
    risks: [{ risk: "r", likelihood: "high", mitigation: "m" }],
  }),
  option("notAssessed", null),
  option("bigFix", {
    benefit: { level: "high", metric: "", description: "" },
    fixesRootCause: true,
    reversibility: "oneWay",
  }),
];
const order = (priority: Parameters<typeof sortByPriority>[1]) =>
  sortByPriority(options, priority).map((a) => a.id);

describe("sortByPriority", () => {
  it("puts first what the person cares about, and unassessed options last", () => {
    expect(order("fast")).toEqual([
      "fastRisky",
      "bigFix",
      "slowCheap",
      "notAssessed",
    ]);
    expect(order("cheap")[0]).toBe("slowCheap");
    expect(order("impact")[0]).toBe("bigFix");
    expect(order("safe")).toEqual([
      "slowCheap",
      "bigFix",
      "fastRisky",
      "notAssessed",
    ]);
  });

  it("names the highest risk", () => {
    expect(riskLevel(options[1].assessment!)).toBe("high");
    expect(riskLevel({ ...base, risks: [] })).toBeNull();
  });
});
