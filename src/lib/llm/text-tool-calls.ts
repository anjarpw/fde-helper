import type { z } from "zod";

/** Small models sometimes send a list or object argument as a string of JSON. */
export function parseStringArguments(args: unknown): unknown {
  if (typeof args !== "object" || args === null || Array.isArray(args)) return args;
  return Object.fromEntries(
    Object.entries(args).map(([key, value]) => {
      if (typeof value !== "string" || !/^\s*[[{]/.test(value)) return [key, value];
      try {
        return [key, JSON.parse(value)];
      } catch {
        return [key, value];
      }
    }),
  );
}

type NamedTool = { name: string; schema: z.ZodType };
type TextToolCall = { name: string; args: object };

/**
 * Finds tool calls that a model wrote as JSON text instead of making them, which small
 * models often do: {"name": "save", "arguments": {...}}, alone or in a list. Arguments
 * without a name count too when they fit one of the tools.
 */
export function toolCallsInText(text: string, tools: readonly NamedTool[]): TextToolCall[] {
  const start = text.search(/[[{]/);
  const end = Math.max(text.lastIndexOf("}"), text.lastIndexOf("]"));
  if (start < 0 || end < start) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch {
    return [];
  }
  return (Array.isArray(parsed) ? parsed : [parsed]).flatMap((call) => {
    const args = call?.arguments ?? call?.parameters;
    if (typeof args === "object" && args !== null) {
      return tools.some((tool) => tool.name === call.name) ? [{ name: call.name, args }] : [];
    }
    const match = tools.find(({ schema }) => {
      const result = schema.safeParse(call);
      // A tool without arguments accepts anything, so it can't be recognised this way.
      return result.success && Object.keys(result.data as object).length > 0;
    });
    return match ? [{ name: match.name, args: call }] : [];
  });
}
