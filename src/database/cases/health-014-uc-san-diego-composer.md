---
id: health-014
title: "UC San Diego lowers sepsis deaths with a model that can say \"I don't know\""
company: "UC San Diego Health"
industry: Healthcare
sector: Health and social care
sub_industry: "Emergency care"
keywords: ["healthcare", "sepsis", "deep learning", "uncertainty", "nurse alerts"]
region: "North America"
country: "United States"
year: 2022
case_type: clinical-decision-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: positive
source_type: ["peer-reviewed study"]
evidence: opened
sources_retrieved: 2026-12-23
---

# UC San Diego lowers sepsis deaths with a model that can say "I don't know"

## Problem statement

- Earlier sepsis tools gave many false alarms, so staff stopped trusting them. Sepsis is a life-threatening reaction to an infection
- Older rule-based tools changed what staff did but not what happened to patients

## Initiative

A model designed around alarm fatigue:

- **COMPOSER**: estimates every hour the risk of sepsis in the next four hours, from lab results, vital signs and the patient's history. The hospital built it.
- **"Indeterminate" answer**: when a case looks unlike anything it has learned from, the model says so instead of raising an alarm.
- **Nurse alert**: the nurse sees it when opening the chart and chooses one of three answers, including telling the doctor at once. That is about 1.65 alerts per nurse per month.

Not disclosed: harm to patients without sepsis, such as unneeded antibiotics. The study was not randomised, and several authors own part of a related company.

## Impact

- Deaths from sepsis in hospital at 9.5%, against 11.4% expected: 17% lower
- Correct first treatment given in 53.4% of cases, against 48.4% expected
- Limit: only one of the two sites showed a significant fall in deaths

## Case type

**clinical-decision-ai**: Using AI to help clinicians detect or judge: screening, early warning, triage of scans and patients.

## Discussion prompts

- What happens after the alert, and who is responsible for acting on it?
- How many false alarms can staff accept before they stop trusting the tool?
- How would you prove that patients do better, not only that the model is accurate?

## Sources

- [npj Digital Medicine, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10805720/) (read)
