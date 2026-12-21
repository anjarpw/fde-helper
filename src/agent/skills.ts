import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PersonaName } from "./state";

export function readSkill(name: PersonaName): string {
  return readFileSync(join(process.cwd(), "src/agent/skills", `${name}.md`), "utf8");
}

/** The checklist lives only in discovery.md, so its keys are read from there. */
export function checklistKeys(): string[] {
  const checklist = readSkill("discovery").split("## Checklist")[1]?.split("\n## ")[0] ?? "";
  const keys = [...checklist.matchAll(/^- `(\w+)`:/gm)].map((match) => match[1]);
  if (keys.length === 0) throw new Error("No checklist keys found in discovery.md");
  return keys;
}
