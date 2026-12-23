export type AgentState = {
    discoveries: Discovery[]
    questions: Question[]
    answers: Answer[]
    conclusions: Conclusion[]
    round: number // starts at 1, goes up when every open discovery has a conclusion
    step: PersonaName // whose turn it is; the tools move it on
    isFinished: boolean // discovery decided that nothing more is worth asking
    focusKey?: string // when set, only this open discovery is worked on
}

export type PersonaName = "discovery" | "questionaire" | "analyzer"

export type Discovery = {
    key: string
    description: string
    weight: number
    isCompleted: boolean
}

export type Question = {
    id: string
    question: string
    discoveryKeys: Record<string, number> // share per discovery, totalling 1
    round: number
}

export type Answer = {
    questionId: string
    answer: string | number
}

export type Certainty = "high" | "medium" | "low"

export type Conclusion = {
    discoverykey: string
    questionIds: string[]
    answers: string[]
    conclusion: string
    weight: Certainty
    round: number // the round that last updated it
}

// What the model passes to the tools. Fields it may not set are left out.

/** A new key needs every field. A known key changes only the fields given. */
export type UpsertDiscoveryParam = Pick<Discovery, "key"> &
    Partial<Pick<Discovery, "description" | "weight">>

export type NewQuestionParam = Pick<Question, "question" | "discoveryKeys">

export type Verdict = "completed" | "open"

export type ConcludeParam = Pick<
    Conclusion,
    "discoverykey" | "questionIds" | "conclusion" | "weight"
> & { verdict: Verdict } // stored as Discovery.isCompleted

export const initialState: AgentState = {
    discoveries: [],
    questions: [],
    answers: [],
    conclusions: [],
    round: 1,
    step: "discovery",
    isFinished: false,
}

/** Every open discovery, whatever the focus. */
export function allOpenDiscoveries(state: AgentState): Discovery[] {
    return state.discoveries.filter((d) => !d.isCompleted)
}
/** The open discoveries to work on: just the focused one when a focus is set. */
export function openDiscoveries(state: AgentState): Discovery[] {
    const open = allOpenDiscoveries(state)
    return state.focusKey ? open.filter((d) => d.key === state.focusKey) : open
}

export function conclusionFor(
    state: AgentState,
    key: string,
): Conclusion | undefined {
    return state.conclusions.find((c) => c.discoverykey === key)
}

export function questionsThisRound(state: AgentState): Question[] {
    return state.questions.filter((q) => q.round === state.round)
}

/** How many of this round's questions cover the discovery. */
export function questionCount(state: AgentState, key: string): number {
    return questionsThisRound(state).filter((q) => key in q.discoveryKeys)
        .length
}

/** 3 to 5 by importance, or 3 when only a gap in an earlier conclusion is left. */
export function questionTarget(
    state: AgentState,
    discovery: Discovery,
): number {
    if (conclusionFor(state, discovery.key) || discovery.weight < 0.4) return 3
    return discovery.weight <= 0.7 ? 4 : 5
}

/** Open discoveries that have no conclusion from this round yet. */
export function needingConclusion(state: AgentState): Discovery[] {
    return openDiscoveries(state).filter(
        (d) => conclusionFor(state, d.key)?.round !== state.round,
    )
}
