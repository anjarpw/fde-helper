---
name: discovery-checklist
description: Use when given a customer case, client brief or problem statement and asked for a discovery checklist, discovery items, or what to find out before planning a solution, with weights as Discovery[] JSON.
---

# Discovery checklist

Rewrite the generic checklist below so every item is about one specific case, and weight each item by how much its answer would change the plan.

## Input

A case or problem statement, from one sentence to a full brief. If there is none, ask for it and stop.

## Output

Return only a JSON array of `Discovery`, with no prose around it:

```ts
type Discovery = {
    key: string         // a key from the checklist, unchanged
    description: string // the checklist item, rephrased for this case
    weight: number      // 0 to 1, two decimals; all weights sum to 1
}
```

The array has exactly nine items, one per key, in checklist order.

## Checklist

| key | What to find out |
| --- | --- |
| `client` | Who is the client, who pays, and who feels the pain? |
| `statedAsk` | What did they literally say they want? |
| `hypothesis` | What is the real problem likely to be? To be verified, not assumed. |
| `channels` | Which channels does the work arrive through, and how many per day or week? |
| `handleTime` | How many minutes does each case take today, and who does it? |
| `systems` | Which systems are read or written? |
| `breakpoints` | Where does the work fail, wait or loop today? |
| `metric` | Which number moves, from what baseline, to what target, measured by whom? |
| `acceptance` | What must be true to call it done? |

## Write each description

1. Write one question, in one sentence of at most 35 words, that a client could answer.
2. Name the case's own people, work and pain: "booking calls", not "cases"; "front-desk staff", not "users".
3. Keep the full intent of the checklist item. `metric` still asks for the baseline, target and who measures it.
4. Use only facts from the case. When a likely detail is missing, ask about it: "Which system holds the doctors' schedules?", not "How does Epic hold the schedules?"
5. When the case already answers part of an item, state that part as known and ask for the rest.
6. For `hypothesis`, name a plausible root cause and ask whether it is the real problem, rather than the one the client stated.

## Set the weights

1. Share exactly 100 whole points across the nine items, at least 1 each. Give more points when a different answer would change what gets built, or whether anything should be.
2. Give few points to an item the case already answers, and more to the unknowns the case depends on most.
3. Add up the points. If the total is not 100, adjust the largest item until it is.
4. Divide each by 100 to get `weight`.

Points follow the case: a compliance-heavy case and a high-volume call center should not get the same weights.

## Example

Case: "We're a hospital group. Patients wait too long on the phone to book appointments, so we want an AI chatbot."

```json
[
  { "key": "client", "description": "Who in the hospital group is sponsoring and paying for this, and who feels the long booking waits most: patients, front-desk staff or clinics?", "weight": 0.08 },
  { "key": "statedAsk", "description": "You asked for an AI chatbot: what exactly should it do for a patient who wants an appointment, and why a chatbot?", "weight": 0.05 },
  { "key": "hypothesis", "description": "Is the real problem that too few staff are answering at peak hours, rather than the lack of a chatbot?", "weight": 0.12 },
  { "key": "channels", "description": "How many booking requests arrive per day by phone and by any other channel, and when do they peak?", "weight": 0.14 },
  { "key": "handleTime", "description": "How many minutes does one booking call take, excluding the wait, and who handles it?", "weight": 0.12 },
  { "key": "systems", "description": "Which systems hold doctors' schedules and patient records, and can a booking be written to them automatically?", "weight": 0.13 },
  { "key": "breakpoints", "description": "Where does a booking call stall today: in the queue, checking doctor availability, verifying the patient, or calling back?", "weight": 0.16 },
  { "key": "metric", "description": "What is the average phone wait for booking today, what should it drop to, and who measures it?", "weight": 0.14 },
  { "key": "acceptance", "description": "What must be true about booking waits and booking accuracy for the hospital group to call this done?", "weight": 0.06 }
]
```

## Check before returning

- Nine items, keys unchanged and in order.
- Each description would make no sense if pasted into a different case.
- No system, number or name that the case did not give.
- Weights sum to exactly 1.
