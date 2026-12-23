// Every prompt and tool the app gives a model, read from the code that builds them, so this page
// can't drift from what is really sent. Server only.
import { z } from "zod";
import {
  createAlternativesPersonas,
  describeAlternativesStep,
} from "@/agent/alternatives/personas";
import {
  initialAlternativesState,
  noLimits,
  type AlternativesPersona,
  type Brief,
} from "@/agent/alternatives/state";
import type { ScoredCase } from "@/agent/alternatives/tools";
import { createPersonas, describeNextStep } from "@/agent/personas";
import { initialState, type PersonaName } from "@/agent/state";
import { commentaryPrompt } from "@/lib/case-commentary";
import type { CaseHit } from "@/database/retrieval";

export type ToolParameter = {
  name: string;
  type: string;
  isRequired: boolean;
  description: string;
};

export type ToolInfo = {
  name: string;
  description: string;
  parameters: ToolParameter[];
  jsonSchema: string;
};

export type PromptInfo = {
  /** The label of this prompt, such as the persona and its mode. */
  title: string;
  /** What the persona says about itself, so the other personas know when to switch to it. */
  shortDescription?: string;
  /** The system prompt: the skill file, then the part that depends on the run. */
  prompt: string;
  /** The last message of every loop, when the persona has one. */
  nextStep?: string;
  tools: ToolInfo[];
};

export type FlowInfo = {
  id: "cases" | "discovery" | "alternatives";
  title: string;
  summary: string;
  prompts: PromptInfo[];
};

type SchemaNode = {
  type?: string | string[];
  description?: string;
  properties?: Record<string, SchemaNode>;
  required?: string[];
  items?: SchemaNode;
  enum?: unknown[];
};

function typeOf(node: SchemaNode): string {
  if (node.enum) return node.enum.map(String).join(" | ");
  const type = Array.isArray(node.type) ? node.type.join(" | ") : node.type;
  if (type === "array" && node.items) return `${typeOf(node.items)}[]`;
  return type ?? "any";
}

function describeTool(tool: {
  name: string;
  description: string;
  schema: z.ZodType;
}): ToolInfo {
  const schema = z.toJSONSchema(tool.schema) as SchemaNode;
  const required = new Set(schema.required ?? []);
  return {
    name: tool.name,
    description: tool.description,
    parameters: Object.entries(schema.properties ?? {}).map(([name, node]) => ({
      name,
      type: typeOf(node),
      isRequired: required.has(name),
      description: node.description ?? "",
    })),
    jsonSchema: JSON.stringify(schema, null, 2),
  };
}

const none = async () => [];

async function discoveryFlow(): Promise<FlowInfo> {
  const personas = createPersonas(none, 8);
  const prompts: PromptInfo[] = [];
  for (const persona of personas) {
    const state = { ...initialState, step: persona.name as PersonaName };
    prompts.push({
      title: persona.name,
      shortDescription: await persona.shortDescription(state),
      prompt: await persona.longDescription(state),
      nextStep: describeNextStep(state),
      tools: persona.tools.map(describeTool),
    });
  }
  return {
    id: "discovery",
    title: "Discovery",
    summary:
      "Three personas take turns: one picks what to find out, one writes the questions for the client, and one turns the answers into conclusions. The prompts below are shown for an empty run, so the part that depends on the run is empty.",
    prompts,
  };
}

const emptyBrief: Brief = {
  discoveries: [],
  conclusions: [],
  limits: noLimits,
};

/** A stand-in for a case the app found, so the improving mode shows its shape. */
const exampleCase: ScoredCase = {
  id: "example-001",
  title: "(example case)",
  score: 0.8,
  summary: {
    id: "example-001",
    title: "(example case)",
    company: "(company)",
    industry: "(industry)",
    year: "(year)",
    outcome: "positive",
    caseType: "(type)",
    context: "(short summary)",
    problem: "(problem)",
    initiative: "(what was done)",
    impact: "(impact)",
    sources: "(sources)",
  },
};

async function alternativesFlow(): Promise<FlowInfo> {
  const prompts: PromptInfo[] = [];
  const modes: {
    title: string;
    name: AlternativesPersona;
    refining?: ScoredCase[];
  }[] = [
    { title: "proposer: first proposal", name: "proposer" },
    {
      title: "proposer: improving one option",
      name: "proposer",
      refining: [exampleCase],
    },
    { title: "assessor", name: "assessor" },
    { title: "comparer", name: "comparer" },
  ];
  for (const { title, name, refining } of modes) {
    const persona = createAlternativesPersonas(
      emptyBrief,
      "alt-1",
      refining,
    ).find((p) => p.name === name)!;
    const state = { ...initialAlternativesState, step: name };
    prompts.push({
      title,
      shortDescription: await persona.shortDescription(state),
      prompt: await persona.longDescription(state),
      nextStep: describeAlternativesStep(emptyBrief, "alt-1", refining)(state),
      tools: persona.tools.map(describeTool),
    });
  }
  return {
    id: "alternatives",
    title: "Proposal and alternatives",
    summary:
      "The proposer suggests options, then improves each with the cases that worked; the assessor looks for the weaknesses of one option; the comparer sets the assessed options side by side. The app, not the model, searches the case library. The prompts are shown for an empty run.",
    prompts,
  };
}

function casesFlow(): FlowInfo {
  const hit = {
    title: "(case title)",
    company: "(company)",
    industry: "(industry)",
    subIndustry: "",
    country: "(country)",
    year: "(year)",
    outcome: "(outcome)",
    concepts: [],
    context: "(short summary of the case)",
    sections: {
      problem: "(problem)",
      initiative: "(initiative)",
      impact: "(impact)",
      sources: "",
    },
  } as unknown as CaseHit;
  return {
    id: "cases",
    title: "Cases",
    summary:
      "The case search itself uses no model: it matches by meaning and by keywords. A model is used only to comment on each case found. That is one prompt with no tools, and the model answers with JSON.",
    prompts: [
      {
        title: "case commentary",
        prompt: commentaryPrompt("(the question the reader searched for)", hit),
        tools: [],
      },
    ],
  };
}

export async function promptCatalog(): Promise<FlowInfo[]> {
  return [casesFlow(), await discoveryFlow(), await alternativesFlow()];
}
