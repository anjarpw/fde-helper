---
id: education-045
title: "Duolingo plants fake cheating to test its own human checkers"
company: "Duolingo English Test"
industry: Education
sector: Education
sub_industry: "Language testing"
keywords: ["education", "exam security", "human review", "testing the reviewers", "fraud"]
region: "North America"
country: "United States"
year: 2025
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-assist
outcome: mixed
source_type: ["company blog", "research paper", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Duolingo plants fake cheating to test its own human checkers

## Problem statement

- The test is taken at home, so nobody is in the room with the test taker

## Initiative

AI marks the session and a person decides:

- **Security checks**: official ID, face matching, typing rhythm and a locked screen.
- **Human review**: a trained person looks at every session before any action.
- **Secret test**: researchers added false signs of copying to clean sessions and did not tell the reviewers.

Not disclosed, according to the library page: how much cheating happens in the real test.

## Impact

- Reviewers rejected about half of the fake cases with the old instructions
- 71% with better instructions, so some were still missed

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [Research paper on reviewer checks](https://aclanthology.org/2025.aimecon-wip.11.pdf) (original source, not opened)
- [Duolingo: remote test security](https://blog.englishtest.duolingo.com/remote-english-test-security-ai-fairness/) (original source, not opened)
- [Blits.ai library: exam integrity](https://www.blits.ai/ai-use-cases/exam-and-assessment-integrity) (read; the figures above come from this page)
