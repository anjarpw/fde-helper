---
id: telco-056
title: "An exposed interface lets attackers take data of 9.8 million Optus customers"
company: "Optus"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile networks"
keywords: ["telecommunications", "data breach", "API security", "authentication", "privacy", "regulator lawsuit"]
region: "Oceania"
country: "Australia"
year: 2022
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["regulator statements", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# An exposed interface lets attackers take data of 9.8 million Optus customers

## Problem statement

- Optus held personal data of current and former customers in its systems
- Systems talked to each other through APIs (interfaces that let software request data)

## Initiative

An interface that asked for no login:

- **The gap**: attackers reportedly used a misconfigured API that gave out customer data without any authentication.
- **The data**: names, birth dates, phone numbers and email addresses, of about 9.8 million people.

Court cases were open when the sources were written. Not checked: the outcome.

## Impact

- The ACMA (the communications regulator) took Optus to the Federal Court in 2024
- In August 2025 the OAIC (the privacy regulator) also sued, alleging one breach for each of about 9.5 million people
- A class action was filed in April 2023
- Lesson: every interface that returns personal data needs a login and regular testing

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find interfaces that return data without a login?
- Which old customer data would you delete instead of protecting?
- Who reviews the security of an API before it goes live?

## Sources

- [ACMA: statement on 2022 Optus data breach](https://www.acma.gov.au/acma-statement-2022-optus-data-breach) (original source, not opened)
- [iTnews: Optus to face ACMA-filed court case over data breach](https://www.itnews.com.au/news/optus-to-face-acma-action-over-data-breach-608235) (search excerpt read)
- [Insurance Journal: Australia's privacy regulator sues Optus](https://www.insurancejournal.com/news/international/2025/08/08/835002.htm) (search excerpt read)
