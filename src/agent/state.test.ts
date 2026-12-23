import { describe, expect, it } from "vitest";
import {
  allOpenDiscoveries,
  initialState,
  needingConclusion,
  openDiscoveries,
  type AgentState,
} from "./state";

const base: AgentState = {
  ...initialState,
  discoveries: [
    { key: "a", description: "A", weight: 0.5, isCompleted: false },
    { key: "b", description: "B", weight: 0.5, isCompleted: false },
    { key: "c", description: "C", weight: 0.5, isCompleted: true },
  ],
};

describe("focus", () => {
  it("lists every open discovery without a focus", () => {
    expect(openDiscoveries(base).map((d) => d.key)).toEqual(["a", "b"]);
  });
  it("narrows to the focused discovery", () => {
    const s = { ...base, focusKey: "b" };
    expect(openDiscoveries(s).map((d) => d.key)).toEqual(["b"]);
    expect(allOpenDiscoveries(s)).toHaveLength(2);
    expect(needingConclusion(s).every((d) => d.key === "b")).toBe(true);
  });
});
