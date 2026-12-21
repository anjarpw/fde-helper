type AgentState = {
    discoveries: Discovery[]
    questions: Question[]
    answers: Answer[]
    conclusions: Conclusion[]
}

type Discovery = {
    key: string
    description: string
    weight: number
    isCompleted: boolean
}

type Question = {
    id: string
    discoveryKeys: Record<string, number> // discovery weight
}

type Answer = {
    questionId: string
    answer: string | number
}

type Conclusion = {
    discoverykey: string
    questionIds: string[]
    answers: string[]
    conclusion: string
    weight: string
}