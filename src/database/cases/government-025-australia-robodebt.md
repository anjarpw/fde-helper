---
id: government-025
title: "Australia's Robodebt raises A$1.73 billion in unlawful debts"
company: "Services Australia (Robodebt scheme)"
industry: Government and public service
sector: Public sector
sub_industry: "Social security"
keywords: ["government", "automation failure", "unlawful debt", "human review", "accountability"]
region: "Oceania"
country: "Australia"
year: 2023
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-automation
outcome: negative
source_type: ["public inquiry", "university article", "news", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Australia's Robodebt raises A$1.73 billion in unlawful debts

## Problem statement

- The government wanted to recover benefits that had been overpaid
- The older process, with staff checking each case, is not described in the pages read

## Initiative

A simple calculation, used where it did not fit:

- **Income averaging**: the system spread a person's yearly income evenly over all two-week periods. Many people had irregular work, so the result was often wrong. No AI was involved.
- **Burden moved to citizens**: people had to prove that they did not owe the money. Letters did not explain how the debt was calculated.
- **Warnings**: the public inquiry found that the government had legal advice in March 2019 that the scheme was probably unlawful. It stopped in November 2019.

Not checked: the full inquiry report. Sources also differ on the number of people, from 433,000 to 443,000.

## Impact

- A$1.73 billion in debts raised unlawfully against about 433,000 people
- A$751 million wrongly collected from 381,000 of them, later repaid
- The inquiry called it neither fair nor legal, and described serious distress among people affected
- Lesson: automate a rule only after checking that it is lawful and right for each case

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [University of Queensland: lessons from Robodebt](https://stories.uq.edu.au/momentum-magazine/robodebt-algorithmic-decision-making-mistakes/) (search excerpt read)
- [Australian Computer Society: inquiry findings, 2023](https://ia.acs.org.au/article/2023/crude-and-cruel-shameful-robodebt-findings-laid-bare.html) (search excerpt read)
- [VOD: legal advice in March 2019](https://vodenglish.news/?p=31531) (search excerpt read)
- [Royal Commission report, volume 1 (archived)](https://web.archive.org/web/20241231202325/https://robodebt.royalcommission.gov.au/system/files/2023-07/robodebt_report_volume_1.pdf) (original source, not opened)
- [Blits.ai library: benefit fraud and error](https://www.blits.ai/ai-use-cases/benefit-fraud-and-error-detection) (read)
