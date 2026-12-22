import { z } from "zod";
import { describe, expect, it } from "vitest";
import { createAlternativesPersonas } from "./alternatives/personas";
import { noLimits } from "./alternatives/state";
import { createPersonas } from "./personas";

// Every tool's schema is sent to the model as JSON Schema, which can't express transforms.
describe("tool schemas", () => {
  const personas = [
    ...createPersonas(async () => [], 8),
    ...createAlternativesPersonas({
      discoveries: [],
      conclusions: [],
      limits: noLimits,
    }),
  ];
  const tools: { name: string; schema: z.ZodType }[] = personas.flatMap((p) =>
    p.tools.map(({ name, schema }) => ({ name, schema })),
  );

  it.each(tools.map((t) => [t.name, t] as const))(
    "%s converts to JSON Schema",
    (_name, tool) => {
      expect(() => z.toJSONSchema(tool.schema)).not.toThrow();
    },
  );
});
