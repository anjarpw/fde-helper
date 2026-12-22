import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseStringArguments, toolCallsInText } from "./text-tool-calls";

describe("parseStringArguments", () => {
  it("parses lists sent as text and leaves the rest alone", () => {
    expect(parseStringArguments({ list: ' [{"n":1}]', broken: "[1,", text: "hello" })).toEqual({
      list: [{ n: 1 }],
      broken: "[1,",
      text: "hello",
    });
    expect(parseStringArguments("text")).toBe("text");
  });
});

const tools = [
  { name: "finish", schema: z.object({}) },
  { name: "save", schema: z.object({ n: z.number() }) },
];

describe("toolCallsInText", () => {
  it.each([
    ["bare", '{"name":"save","arguments":{"n":1}}'],
    ["fenced", 'Here it is:\n```json\n{"name": "save", "parameters": {"n": 1}}\n```'],
    ["nameless", '```json\n{"n": 1}\n```'],
    ["in a list", '[{"name":"save","arguments":{"n":1}},{"name":"other","arguments":{}}]'],
  ])("reads a %s call", (_name, text) => {
    expect(toolCallsInText(text, tools)).toEqual([{ name: "save", args: { n: 1 } }]);
  });

  it.each(["What is the problem?", '{"name":"save","arguments":{"n":', '{"x":1}', "null", "[null]"])(
    "leaves %s alone",
    (text) => expect(toolCallsInText(text, tools)).toEqual([]),
  );
});
