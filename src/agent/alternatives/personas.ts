import type { Persona } from "@anjarpw/agentic-persona";
import { FILL_IN, type OwnCall } from "../loop";
import { readSkill } from "../skills";
import {
  assessAlternative,
  compareAlternatives,
  proposeAlternatives,
  refineAlternative,
  type ScoredCase,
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

function describeCase(c: ScoredCase): string {
  const x = c.summary;
  return [
    `- ${c.id} (${Math.round(c.score * 100)}% similar): ${x.title}, ${x.company}, ${x.industry}, ${x.year}.`,
    `  Problem: ${x.problem}`,
    `  What was done: ${x.initiative}`,
    `  Impact: ${x.impact}`,
  ].join("\n");
}

/** What the proposer is given to change one option with cases that worked. */
function refineContext(
  state: AlternativesState,
  targetId: string,
  cases: ScoredCase[],
): string[] {
  const target = state.alternatives.find((a) => a.id === targetId);
  return [
    "## Improve one option with cases that worked",
    "",
    "The options are proposed. Now improve only this one with what worked in the real cases below. Keep its idea, and whether it uses AI. Take from the cases the approaches that fit this client's limits, such as how it was rolled out, who was involved, or what was measured, and write them into the approach. Name the company and what it did. Never invent anything a case does not say.",
    "",
    "The option to improve:",
    ...(target ? [describeProposal(target)] : ["- none"]),
    "",
    "Cases that worked, found by the app as the most similar to it:",
    ...cases.map(describeCase),
    "",
    'Set "enough" to true when the option now has what it needs from real cases, false when another look at cases, after this change, could still improve it.',
  ];
}

/**
 * `targetId` is the option the assessor looks at, or the one the proposer improves with `refining`,
 * the cases that worked. The other personas ignore both.
 */
export function createAlternativesPersonas(
  brief: Brief,
  targetId = "",
  refining?: ScoredCase[],
): Persona<AlternativesState>[] {
  const keys = brief.discoveries.map((d) => d.key);
  const specs: Spec[] = [
    {
      name: "proposer",
      shortDescription: "switch to me to propose the options",
      context: (state) => [
        "Conclusions of the discovery:",
        ...describeConclusions(brief),
        "",
        "Limits named by the client:",
        ...describeLimits(brief),
        ...(refining ? ["", ...refineContext(state, targetId, refining)] : []),
      ],
      tools: refining
        ? [refineAlternative(targetId, refining)]
        : [proposeAlternatives(keys)],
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
      tools: [assessAlternative(targetId)],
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

export function describeAlternativesStep(
  brief: Brief,
  targetId = "",
  refining?: ScoredCase[],
) {
  const keys = brief.discoveries.map((d) => d.key).join(", ");
  return (state: AlternativesState): string => {
    switch (state.step) {
      case "proposer":
        if (refining)
          return `Next step: call refine_alternative once for ${targetId}, with its approach rewritten using what worked in ${refining.map((c) => c.id).join(", ")}. In "borrowed", list the cases you took from, and set "enough".`;
        return `Next step: call propose_alternatives once, with 3 to 4 options. Exactly one of them has "isBaseline": true and uses no AI. In "addresses", every option names the discoveries it acts on, using these keys only: ${keys}.`;
      case "assessor": {
        const target = state.alternatives.find((a) => a.id === targetId);
        return `Next step: find the weaknesses of ${targetId} "${target?.title}": how it can fail, what it leaves unsolved, and what it takes for granted. Then call assess_alternative once for ${targetId} only, with each concern as a risk. Fill in every field.`;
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

export function alternativesRetryTemplate(
  state: AlternativesState,
  refining?: ScoredCase[],
): OwnCall {
  switch (state.step) {
    case "proposer":
      if (refining)
        return {
          name: "refine_alternative",
          args: {
            title: FILL_IN,
            approach: FILL_IN,
            borrowed: refining.map((c) => ({ caseId: c.id, note: FILL_IN })),
            enough: false,
          },
        };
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
