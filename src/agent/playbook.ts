// The FDE playbook as data: what to find out, how to score, what to check.

export const RULES = [
  "Start from how the work actually runs: workflow, constraints and measures of success come before any agent, model or tool.",
  "Let the client's metric define success: agree the number, the baseline and who measures it before building.",
  "Prefer plain code over an agent where plain code works. Use an agent only where judgment or language is needed.",
  "Decide where a human approves. Autonomy is earned by risk tier, so name the handoff points up front.",
  "Delivery means running in production and handed over, not a demo. Say the trade-off, pick a path, and say how you will measure it.",
];

/** Worksheet rows, each with its step and the question it answers. */
export const ROWS = {
  client: "1 Frame: who is the client, who pays, who feels the pain?",
  statedAsk: "1 Frame: what did they literally say they want?",
  hypothesis:
    "1 Frame: in one sentence, what do you think the real problem is? It is yours to write, and will be verified, not assumed.",
  channels: "2 Map: calls, chats, emails, forms: how many per day or week?",
  handleTime: "2 Map: minutes per case today, and who does it?",
  systems: "2 Map: which systems are read or written?",
  breakpoints: "2 Map: where does the work fail, wait or loop today?",
  metric: "3 Success: which number moves, from what baseline, to what target, measured by whom?",
  acceptance: "3 Success: what must be true to call it done?",
  scope:
    "6 Slice: what ships in the first slice within weeks, in the real channel with real users, which parts are plain code or agent, and what waits?",
  handoff:
    "6 Slice: when and how does a person take over, and what is the review tier per risk: auto, spot-check, every item or advisory?",
  evalSet: "7 Prove: where do 20 to 50 eval cases from real, messy data come from?",
  safeWrites: "7 Prove: which steps write data, and what makes each one idempotent?",
  rollback:
    "7 Prove: what number or event reverses the launch, without needing a meeting?",
  rollout:
    "8 Ship: what are the stages, starting with shadow mode, how is it monitored and improved, and which use case is next?",
  owner: "8 Ship: who on the client's side runs it after you, and what do they need?",
  risks: "8 Ship: what are the top three risks, and the first test for the riskiest?",
  tradeoff: "8 Ship: what is the main trade-off, and which path do you pick?",
} as const;

export type Row = keyof typeof ROWS;

export const DISCOVERY_ROWS = [
  "client",
  "statedAsk",
  "hypothesis",
  "channels",
  "handleTime",
  "systems",
  "breakpoints",
  "metric",
  "acceptance",
] as const satisfies Row[];

export const DELIVERY_ROWS = [
  "scope",
  "handoff",
  "evalSet",
  "safeWrites",
  "rollback",
  "rollout",
  "owner",
  "risks",
  "tradeoff",
] as const satisfies Row[];

/** Scorecard criteria. A sound default from prep material, not an official method. */
export const CRITERIA = {
  volume: "5 = runs very often, 1 = rare",
  handleTime: "5 = each case ties up a person for long, 1 = seconds of work",
  inputStructure: "5 = structured, predictable inputs, 1 = free-form, ambiguous",
  boundedness: "5 = few clear end states, 1 = open-ended",
  integration: "5 = APIs exist and are accessible, 1 = no access, screen-only",
  stakes: "5 = LOW regulatory and emotional stakes, 1 = HIGH (money disputes, distress)",
  measurability: "5 = baseline exists, easy to instrument, 1 = no baseline, hard to measure",
  sponsorPull: "5 = owner is eager and available, 1 = nobody owns it",
} as const;

export type Criterion = keyof typeof CRITERIA;

export const PIECE_KINDS = [
  "data",
  "integration",
  "logic",
  "human handoff",
  "guardrail",
] as const;

export const QUALITY_GATE = {
  realProblem: "The real problem is stated, not only the client's literal ask",
  oneMetric: "There is one metric with a baseline, a target and an owner who measures it",
  acceptanceFirst: "Acceptance criteria are written before any build",
  noOverlap: "The pieces do not overlap and together cover the whole workflow",
  piecesDescribed: "Each piece names its inputs, systems, volume and risk",
  piecesRanked: "The pieces are ranked, with a reason why the first one goes first",
  endToEnd: "One slice runs end to end in the real channel with real users",
  plainCode: "Plain code handles everything that does not need judgment or language",
  outOfScope: "Out-of-scope items are listed explicitly",
  handoffTiers: "Human handoff points are defined and tiered by risk",
  evalCases: "There are 20 to 50 eval cases from real, messy data",
  idempotent: "Write operations are idempotent",
  shadowFirst: "Shadow mode comes before live traffic",
  rollbackReady: "A rollback trigger is written and can be executed without a meeting",
  monitoring: "Monitoring and an improvement loop are in the plan",
  namedOwner: "A named client owner takes it over, with what they need to run it",
  riskiestFirst: "The riskiest assumption is named and tested first",
  tradeoffSaid: "The main trade-off is said aloud and a path is picked",
} as const;

export type GateItem = keyof typeof QUALITY_GATE;

/** Parts of the three-minute spoken answer. */
export const SPOKEN_PARTS = {
  frame:
    "20 seconds: the client says X, my hypothesis is that the real problem is Y, and I'll check that first",
  clarify: "40 seconds: the five or six questions that change the plan",
  success:
    "20 seconds: the metric, from baseline to target, with acceptance criteria agreed before building",
  decompose:
    "60 seconds: three to five pieces, scored on value and automatability, and the pick with its reason",
  slice:
    "30 seconds: what ships in weeks, where a human takes over, how it is tested on real cases, and the rollback rule",
  close: "10 seconds: the main trade-off, what you chose, and how you will know it worked",
} as const;

export type SpokenPart = keyof typeof SPOKEN_PARTS;
