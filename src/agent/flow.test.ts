import type { LLModelWrapper, ToolCall } from "@anjarpw/agentic-persona";
import { expect, it, vi } from "vitest";
import { runAgent } from "./flow";
import {
  CRITERIA,
  DELIVERY_ROWS,
  DISCOVERY_ROWS,
  QUALITY_GATE,
  SPOKEN_PARTS,
} from "./playbook";

type Call = [name: string, args: unknown];

/** A model that makes the given calls, one list per loop, then replies "stopped". */
function scriptedModel(script: Call[][]) {
  let id = 0;
  const invoke = vi.fn<LLModelWrapper["invoke"]>(async () => {
    const calls = script.shift() ?? [];
    return {
      role: "assistant",
      content: calls.length === 0 ? "stopped" : "",
      toolCalls: calls.map(
        ([name, args]): ToolCall => ({ id: `${id++}`, name, args, role: "assistant" }),
      ),
      id: `${id++}`,
      persona: "",
      loop: 0,
    };
  });
  /** The active persona of each loop, and the last tool results it saw. */
  const seen = () =>
    invoke.mock.calls.map(([messages]) => ({
      persona: messages[0].persona,
      results: messages.flatMap((m) => (m.role === "tool" ? [m.toolResult] : [])),
    }));
  return { invoke, seen };
}

const switchTo = (persona: string): Call => ["switch_persona", { persona }];
const fill = (rows: readonly string[]): Call => [
  "fill_rows",
  { rows: rows.map((row) => ({ row, answer: `about ${row}` })) },
];
const score = (name: string, value: number): Call => [
  "score_piece",
  {
    name,
    kind: "logic",
    inputs: "i",
    systems: "s",
    volume: "v",
    risk: "r",
    scores: Object.fromEntries(Object.keys(CRITERIA).map((c) => [c, value])),
  },
];
const pick = (name: string): Call => ["pick_first_use_case", { name, reason: "because" }];

const discoveryDone: Call[][] = [[fill(DISCOVERY_ROWS)], [switchTo("strategist")]];

it("works through all five personas and ends with the spoken answer", async () => {
  const spoken = Object.fromEntries(Object.keys(SPOKEN_PARTS).map((p) => [p, p]));
  const model = scriptedModel([
    [
      fill(DISCOVERY_ROWS.slice(1)),
      ["ask_client", { questions: [{ row: "client", question: "Who pays?" }] }],
    ],
    [switchTo("strategist")],
    [score("a", 2), score("b", 4), score("c", 3)],
    [pick("b")],
    [switchTo("delivery")],
    [fill(DELIVERY_ROWS)],
    [switchTo("reviewer")],
    [
      [
        "review_plan",
        {
          checks: Object.keys(QUALITY_GATE).map((item) => ({
            item,
            passed: true,
            note: "ok",
          })),
        },
      ],
    ],
    [switchTo("presenter")],
    [["write_spoken_answer", spoken]],
  ]);

  const { state } = await runAgent(model, "Automate our support desk");

  expect(state.spokenAnswer).toEqual(spoken);
  expect(state.firstUseCase?.name).toBe("b");
  expect(state.worksheet.client).toEqual({ question: "Who pays?" });
  expect([...new Set(model.seen().map((s) => s.persona))]).toEqual([
    "discovery",
    "strategist",
    "delivery",
    "reviewer",
    "presenter",
  ]);
});

it("blocks handing over before the part is done, or skipping a step", async () => {
  const model = scriptedModel([
    [switchTo("strategist")],
    [fill(DISCOVERY_ROWS)],
    [switchTo("presenter")],
    [],
  ]);
  await runAgent(model, "case");
  expect(new Set(model.seen().map((s) => s.persona))).toEqual(new Set(["discovery"]));
});

it("only accepts the highest scoring piece, after three are scored", async () => {
  const model = scriptedModel([
    ...discoveryDone,
    [score("a", 2), score("b", 4), pick("b")],
    [score("c", 3), pick("c")],
    [],
  ]);
  const { state } = await runAgent(model, "case");
  expect(state.firstUseCase).toBeNull();
  const errors = model
    .seen()
    .flatMap((s) => s.results)
    .flatMap((r) => ("error" in r.result ? [r.result.error] : []));
  expect(errors).toEqual([
    "Score at least 3 pieces first.",
    "The highest total belongs to: b.",
  ]);
});

it("refuses a duplicate piece, and drops the pick when a new one is added", async () => {
  const model = scriptedModel([
    ...discoveryDone,
    [score("a", 2), score("b", 4), score("c", 3), score("a", 5), pick("b")],
    [score("d", 5)],
    [],
  ]);
  const { state } = await runAgent(model, "case");
  expect(state.candidates.map((c) => c.name)).toEqual(["a", "b", "c", "d"]);
  expect(state.firstUseCase).toBeNull();
});

it("joins several answers to the same row", async () => {
  const rows = ["6 sites", "400 calls"].map((answer) => ({ row: "client", answer }));
  const model = scriptedModel([[["fill_rows", { rows }]], []]);
  const { state } = await runAgent(model, "case");
  expect(state.worksheet.client).toEqual({ answer: "6 sites; 400 calls" });
});

it("refuses to redo finished rows, but lets an answer replace a question", async () => {
  const ask: Call = ["ask_client", { questions: [{ row: "client", question: "Who?" }] }];
  const refill: Call = ["fill_rows", { rows: [{ row: "client", answer: "other" }] }];
  const model = scriptedModel([[ask], [ask], [fill(["client"])], [ask], [refill], []]);
  const { state } = await runAgent(model, "case");
  expect(state.worksheet.client).toEqual({ answer: "about client" });
  expect(model.seen().map((s) => s.results[0]?.result.status)).toEqual([
    undefined,
    "success",
    "failed",
    "success",
    "failed",
    "failed",
  ]);
});

it("keeps a persona to its own worksheet rows", async () => {
  const model = scriptedModel([[fill(["rollback"])], []]);
  const { state } = await runAgent(model, "case");
  expect(state.worksheet).toEqual({});
});
