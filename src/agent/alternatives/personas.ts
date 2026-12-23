import type { Persona } from "@anjarpw/agentic-persona";
import { FILL_IN, type OwnCall } from "../loop";
import { readSkill } from "../skills";
import {
  assessAlternative,
  compareAlternatives,
  findSimilarCases,
  proposeAlternatives,
} from "./tools";
import {
  LIMIT_QUESTIONS,
  assessed,
  needingTradeOffs,
  type Alternative,
  type AlternativesPersona,
  type AlternativesState,
  type Brief,
} from "./state";

type Spec = {
  name: AlternativesPersona;
  shortDescription: string;
  context: (state: AlternativesState) => string[];
  tools: Persona<AlternativesState>["tools"];
};

const listOrNone = (lines: string[]) => (lines.length > 0 ? lines : ["- none"]);

function describeConclusions({ discoveries, conclusions }: Brief): string[] {
  return listOrNone(
    discoveries.map((d) => {
      const found = conclusions.find((c) => c.discoverykey === d.key);
      const status = d.isCompleted ? "completed" : "still open";
      const conclusion = found
        ? `${found.conclusion} (${found.weight} certainty)`
        : "Nothing is known yet.";
      return `- \`${d.key}\` (${status}): ${conclusion}`;
    }),
  );
}

function describeLimits({ limits }: Brief): string[] {
  return listOrNone(
    LIMIT_QUESTIONS.flatMap(({ id, label }) =>
      limits[id].trim() ? [`- ${label}: ${limits[id].trim()}`] : [],
    ),
  );
}

function describeProposal(a: Alternative): string {
  const baseline = a.isBaseline ? " (without AI)" : "";
  const acts = a.addresses
    .map((x) => `\`${x.discoveryKey}\`: ${x.how}`)
    .join("; ");
  return `- ${a.id}: ${a.title}${baseline}. ${a.approach} Acts on ${acts}`;
}

function describeAssessed(a: Alternative): string[] {
  const x = a.assessment;
  if (!x) return [describeProposal(a)];
  return [
    describeProposal(a),
    `  Benefit ${x.benefit.level}: ${x.benefit.description} Metric: ${x.benefit.metric}. ${x.fixesRootCause ? "Fixes the root cause." : "Eases the symptoms only."}`,
    `  Cost to build ${x.cost.build}, to run ${x.cost.run}: ${x.cost.description}`,
    `  First value in ${x.time.firstValue}, fully deployed in ${x.time.fullDeployment}. Undo: ${x.reversibility}.`,
    `  Stakeholders: ${x.stakeholders.map((s) => `${s.who} (${s.role}): ${s.change}`).join("; ") || "none named"}`,
    `  Risks: ${x.risks.map((r) => `${r.risk} (${r.likelihood})`).join("; ") || "none named"}`,
    `  Assumptions: ${x.assumptions.join("; ") || "none"}`,
  ];
}

/** `targetId` is the option the assessor looks at; the other personas ignore it. */
export function createAlternativesPersonas(
  brief: Brief,
  targetId = "",
): Persona<AlternativesState>[] {
  const keys = brief.discoveries.map((d) => d.key);
  const specs: Spec[] = [
    {
      name: "proposer",
      shortDescription: "switch to me to propose the options",
      context: () => [
        "Conclusions of the discovery:",
        ...describeConclusions(brief),
        "",
        "Limits named by the client:",
        ...describeLimits(brief),
      ],
      tools: [proposeAlternatives(keys)],
    },
    {
      name: "assessor",
      shortDescription: "switch to me to challenge and assess one option",
      context: (state) => {
        const target = state.alternatives.find((a) => a.id === targetId);
        return [
          "Conclusions of the discovery:",
          ...describeConclusions(brief),
          "",
          "Limits named by the client:",
          ...describeLimits(brief),
          "",
          "The option to assess now:",
          ...(target ? [describeProposal(target)] : ["- none"]),
          "",
          "The other options, for reference only:",
          ...listOrNone(
            state.alternatives
              .filter((a) => a !== target)
              .map((a) => `- ${a.id}: ${a.title}`),
          ),
        ];
      },
      tools: [findSimilarCases(), assessAlternative(targetId)],
    },
    {
      name: "comparer",
      shortDescription: "switch to me to compare the options",
      context: (state) => [
        "Limits named by the client:",
        ...describeLimits(brief),
        "",
        "The assessed options:",
        ...assessed(state).flatMap(describeAssessed),
      ],
      tools: [compareAlternatives],
    },
  ];
  return specs.map((spec) => ({
    name: spec.name,
    shortDescription: async () => spec.shortDescription,
    longDescription: async (state) =>
      [
        readSkill(spec.name).trim(),
        "",
        "## This run",
        "",
        ...spec.context(state),
      ].join("\n"),
    tools: spec.tools,
  }));
}

export function describeAlternativesStep(brief: Brief, targetId = "") {
  const keys = brief.discoveries.map((d) => d.key).join(", ");
  return (state: AlternativesState): string => {
    switch (state.step) {
      case "proposer":
        return `Next step: call propose_alternatives once, with 3 to 4 options. Exactly one of them has "isBaseline": true and uses no AI. In "addresses", every option names the discoveries it acts on, using these keys only: ${keys}.`;
      case "assessor": {
        const target = state.alternatives.find((a) => a.id === targetId);
        return `Next step: first call find_similar_cases to look for failed cases of something similar to ${targetId} "${target?.title}" (search again with other words if needed), and think about why it could fail. Then call assess_alternative for ${targetId} only. Fill in every field.`;
      }
      case "comparer":
        return `Next step: call compare once, with one item for each of these options: ${needingTradeOffs(
          state,
        )
          .map((a) => a.id)
          .join(", ")}.`;
    }
  };
}

export function alternativesRetryTemplate(state: AlternativesState): OwnCall {
  switch (state.step) {
    case "proposer":
      return {
        name: "propose_alternatives",
        args: {
          alternatives: [false, false, true].map((isBaseline) => ({
            title: FILL_IN,
            approach: FILL_IN,
            isBaseline,
            addresses: [{ discoveryKey: FILL_IN, how: FILL_IN }],
          })),
        },
      };
    case "assessor":
      return {
        name: "assess_alternative",
        args: {
          fixesRootCause: false,
          benefit: { level: "medium", metric: FILL_IN, description: FILL_IN },
          cost: { build: "medium", run: "low", description: FILL_IN },
          time: { firstValue: "weeks", fullDeployment: "months" },
          stakeholders: [{ who: FILL_IN, role: "uses", change: FILL_IN }],
          risks: [{ risk: FILL_IN, likelihood: "medium", mitigation: FILL_IN }],
          assumptions: [FILL_IN],
          reversibility: "easy",
        },
      };
    case "comparer":
      return {
        name: "compare",
        args: {
          tradeOffs: needingTradeOffs(state).map((a) => ({
            alternativeId: a.id,
            givesUp: [FILL_IN],
          })),
        },
      };
  }
}
