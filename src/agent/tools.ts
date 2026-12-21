import { generateTool } from "@anjarpw/agentic-persona";
import { z } from "zod";
import {
  CRITERIA,
  PIECE_KINDS,
  QUALITY_GATE,
  SPOKEN_PARTS,
  type Criterion,
  type GateItem,
  type Row,
  type SpokenPart,
} from "./playbook";
import {
  MAX_CANDIDATES,
  MIN_CANDIDATES,
  rankedCandidates,
  totalScore,
  type CaseState,
  type RowEntry,
} from "./state";

const text = z.string().trim().min(1);
// Line breaks inside arguments make small models produce invalid tool calls.
const shortText = text.describe("One or two sentences on a single line");

function describedKeys<K extends string, T extends z.ZodType>(
  descriptions: Record<K, string>,
  type: T,
) {
  return z.object(
    Object.fromEntries(
      Object.entries<string>(descriptions).map(([key, description]) => [
        key,
        type.describe(description),
      ]),
    ) as Record<K, T>,
  );
}

/** The two ways to complete worksheet rows, limited to one persona's rows. */
export function worksheetTools(rows: readonly [Row, ...Row[]]) {
  const row = z.enum(rows);

  const save = (state: CaseState, entries: Partial<Record<Row, RowEntry>>) => {
    // Failing here keeps a small model from repeating a finished call forever.
    if (Object.keys(entries).length === 0) {
      const open = rows.filter((r) => !state.worksheet[r]);
      throw new Error(
        `Those rows are already done. Still open: ${open.join(", ") || "none, hand over"}.`,
      );
    }
    const worksheet = { ...state.worksheet, ...entries };
    return {
      state: { ...state, worksheet },
      output: { stillOpen: rows.filter((r) => !worksheet[r]) },
    };
  };

  return [
    generateTool(
      "fill_rows",
      "Fill open worksheet rows with what the case says or what you decide. Fill several rows in one call. Answered rows can't be changed.",
      z.object({ rows: z.array(z.object({ row, answer: shortText })).min(1) }),
      async (params, state: CaseState) => {
        // Small models often spread one row's answer over several entries.
        const entries: Partial<Record<Row, { answer: string }>> = {};
        for (const { row, answer } of params.rows) {
          const saved = state.worksheet[row];
          if (saved && "answer" in saved) continue;
          const earlier = entries[row];
          entries[row] = { answer: earlier ? `${earlier.answer}; ${answer}` : answer };
        }
        return save(state, entries);
      },
    ),
    generateTool(
      "ask_client",
      "For rows that need a fact the case does not give, record the question to ask the client.",
      z.object({ questions: z.array(z.object({ row, question: shortText })).min(1) }),
      async (params, state: CaseState) => {
        const fresh = params.questions.filter((q) => !state.worksheet[q.row]);
        return save(
          state,
          Object.fromEntries(fresh.map((q) => [q.row, { question: q.question }])),
        );
      },
    ),
  ];
}

export const scorePiece = generateTool(
  "score_piece",
  "Add one piece of the workflow with its scores. The total is calculated for you.",
  z.object({
    name: text,
    kind: z.enum(PIECE_KINDS),
    inputs: text,
    systems: text,
    volume: text.describe("How often it runs according to the case, or unknown"),
    risk: text.describe("What goes wrong if this piece fails"),
    scores: describedKeys<Criterion, z.ZodNumber>(
      CRITERIA,
      z.number().int().min(1).max(5),
    ),
  }),
  async (candidate, state: CaseState) => {
    if (state.candidates.some((c) => c.name === candidate.name)) {
      throw new Error(`"${candidate.name}" is already scored. Score a different piece.`);
    }
    if (state.candidates.length >= MAX_CANDIDATES) {
      throw new Error(`There are already ${MAX_CANDIDATES} pieces. Pick one.`);
    }
    return {
      // A new piece can change the ranking, so an earlier pick no longer holds.
      state: {
        ...state,
        candidates: [...state.candidates, candidate],
        firstUseCase: null,
      },
      output: { total: totalScore(candidate) },
    };
  },
);

export const pickFirstUseCase = generateTool(
  "pick_first_use_case",
  "Pick the piece with the highest total. On a tie, pick the one that generates the most reusable data and trust for the next use case.",
  z.object({
    name: text,
    reason: text.describe("Why this one first, and why not the others yet"),
  }),
  async (pick, state: CaseState) => {
    if (state.candidates.length < MIN_CANDIDATES) {
      throw new Error(`Score at least ${MIN_CANDIDATES} pieces first.`);
    }
    const ranked = rankedCandidates(state);
    const top = ranked.filter((c) => totalScore(c) === totalScore(ranked[0]));
    if (!top.some((c) => c.name === pick.name)) {
      throw new Error(
        `The highest total belongs to: ${top.map((c) => c.name).join(", ")}.`,
      );
    }
    return { state: { ...state, firstUseCase: pick } };
  },
);

export const reviewPlan = generateTool(
  "review_plan",
  "Record whether the plan passes quality gate items, several in one call.",
  z.object({
    checks: z
      .array(
        z.object({
          item: z.enum(Object.keys(QUALITY_GATE) as [GateItem, ...GateItem[]]),
          passed: z.boolean(),
          note: text.describe(
            "The evidence, or what is still missing, in one short sentence on a single line",
          ),
        }),
      )
      .min(1),
  }),
  async ({ checks }, state: CaseState) => ({
    state: {
      ...state,
      gate: {
        ...state.gate,
        ...Object.fromEntries(
          checks.map(({ item, passed, note }) => [item, { passed, note }]),
        ),
      },
    },
  }),
);

export const writeSpokenAnswer = generateTool(
  "write_spoken_answer",
  "Write the three-minute spoken answer, in plain sentences that are easy to say aloud. Keep each part on a single line.",
  describedKeys<SpokenPart, z.ZodString>(SPOKEN_PARTS, text),
  async (spokenAnswer, state: CaseState) => ({
    state: { ...state, spokenAnswer },
  }),
);
