---
id: health-016
title: "Michigan finds that a widely used sepsis model misses two thirds of cases"
company: "University of Michigan (Michigan Medicine)"
industry: Healthcare
sector: Health and social care
sub_industry: "Hospitals"
keywords: ["healthcare", "model validation", "sepsis", "vendor claims", "alert fatigue"]
region: "North America"
country: "United States"
year: 2021
case_type: production-quality-fix
secondary_case_types: []
initiative_type: analytics-ml
outcome: mixed
source_type: ["peer-reviewed study", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Michigan finds that a widely used sepsis model misses two thirds of cases

## Problem statement

- Many hospitals used a sepsis model from their software supplier without independent proof that it worked
- The supplier reported an accuracy score (AUC) between 0.76 and 0.83, where 1.0 is perfect and 0.5 is a coin toss

## Initiative

An independent check of a tool already in use:

- **Epic Sepsis Model**: predicts sepsis (a life-threatening reaction to an infection) inside the Epic health-record system.
- **External validation**: researchers compared its warnings with what really happened in 38,455 hospital stays.

Not checked: what the hospital changed afterwards.

## Impact

- Real accuracy score of 0.63
- The model found only 33% of sepsis cases
- Only 12% of its alarms were right

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [JAMA Internal Medicine, 2021](https://jamanetwork.com/journals/jamainternalmedicine/fullarticle/2781307) (original source, not opened)
- [Blits.ai library: sepsis early warning](https://www.blits.ai/ai-use-cases/sepsis-and-deterioration-early-warning) (read; the figures above come from this page)
