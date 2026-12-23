---
id: education-036
title: "One teacher finds an error that affects 1,400 essays"
company: "Massachusetts Department of Elementary and Secondary Education"
industry: Education
sector: Education
sub_industry: "State exams"
keywords: ["education", "automated marking", "error found by user", "monitoring", "correction"]
region: "North America"
country: "United States"
year: 2024
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-automation
outcome: mixed
source_type: ["news report", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# One teacher finds an error that affects 1,400 essays

## Problem statement

- The pages read do not describe the situation before the launch

## Initiative

Marking by AI with a small human check:

- **AI marking**: scores the essays in MCAS, the state exam. It learned from essays marked by people.
- **Second reading**: people read 10% of the essays that AI has marked.
- **Time to complain**: districts see early results and can report problems before the final scores.

Not checked: the details of the fault. The department calls it a temporary technical problem.

## Impact

- About 1,400 of 750,000 essays had wrong scores in summer 2025
- A third-grade teacher in Lowell noticed the problem first
- 145 districts were told, and the scores were corrected in August

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [NBC Boston: AI grading error](https://www.nbcboston.com/investigations/ai-grading-massachusetts-mcas/3807392/) (original source, not opened)
- [Blits.ai library: scoring written answers](https://www.blits.ai/ai-use-cases/automated-scoring-of-written-responses) (read; the figures above come from this page)
