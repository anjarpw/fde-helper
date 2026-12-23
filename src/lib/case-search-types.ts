// What the case search route answers. Types only, so the browser can use them.
import type {
  CaseHit,
  CaseQuery,
  CaseSearchResult,
} from "@/database/retrieval";
import type { CaseCommentary } from "@/lib/case-commentary";

export type {
  CaseFilters,
  CaseHit,
  CaseQuery,
  RelatedCase,
} from "@/database/retrieval";

export type CaseSearchResponse = CaseSearchResult & {
  /**
   * Who wrote the search: the chosen model, nobody (the words as typed, without a model or when it
   * failed), or the reader, who changed an earlier search.
   */
  planned: "model" | "typed" | "edited";
};

export type CaseResponse = { hit: CaseHit };

export type CaseSearchRequest =
  | { question: string; model?: string; connection?: unknown }
  | { plan: CaseQuery }
  | { caseId: string };

export type { CaseCommentary };

export type CaseCommentaryResponse = { commentary: CaseCommentary };
