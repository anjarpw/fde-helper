---
id: health-011
title: "A children's hospital treats sepsis sooner, but sees no clear gain in survival"
company: "Children's Healthcare of Atlanta"
industry: Healthcare
sector: Health and social care
sub_industry: "Children's hospital"
keywords: ["healthcare", "paediatric sepsis", "vendor model", "alerts", "evaluation"]
region: "North America"
country: "United States"
year: 2022
case_type: clinical-decision-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: mixed
source_type: ["peer-reviewed study", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# A children's hospital treats sepsis sooner, but sees no clear gain in survival

## Problem statement

- Children with suspected sepsis (a life-threatening reaction to an infection) waited 112 minutes on average for the first antibiotic

## Initiative

A ready-made model, with a local threshold and a team meeting:

- **Epic sepsis model for children**: predicts sepsis from the patient's record. It comes from Epic, the supplier of the hospital's health-record system.
- **Nurse alert and huddle**: the nurse gets a warning, and a short team meeting follows above a level the hospital chose itself.
- **Evaluation**: independent researchers compared data from January 2021 to April 2024.

Not checked: the number of false alarms.

## Impact

- First antibiotic after 102 minutes instead of 112
- First fluid treatment 16.7 minutes sooner
- Limit: no significant change in deaths, and the model performed worse than the supplier had reported

## Case type

**clinical-decision-ai**: Using AI to help clinicians detect or judge: screening, early warning, triage of scans and patients.

## Discussion prompts

- What happens after the alert, and who is responsible for acting on it?
- How many false alarms can staff accept before they stop trusting the tool?
- How would you prove that patients do better, not only that the model is accurate?

## Sources

- [Journal of the American Medical Informatics Association](https://pmc.ncbi.nlm.nih.gov/articles/PMC12451933/) (original source, not opened)
- [Blits.ai library: sepsis early warning](https://www.blits.ai/ai-use-cases/sepsis-and-deterioration-early-warning) (read; the figures above come from this page)
