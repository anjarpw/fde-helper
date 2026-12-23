---
id: government-023
title: "The UK's benefit-fraud model finds more fraud, but flags some groups too often"
company: "Department for Work and Pensions (UK)"
industry: Government and public service
sector: Public sector
sub_industry: "Social security"
keywords: ["government", "fraud detection", "fairness test", "human decision", "control group"]
region: "Europe"
country: "United Kingdom"
year: 2026
case_type: risk-and-credit-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: mixed
source_type: ["government evaluation", "national audit", "case library"]
evidence: opened
sources_retrieved: 2026-12-23
---

# The UK's benefit-fraud model finds more fraud, but flags some groups too often

## Problem statement

- 1.3 million advance payments worth GBP 700 million were made in 2025-26. An estimated GBP 20 to 90 million was lost to fraud and error
- New claimants need the money quickly, so checks must not slow everyone down

## Initiative

A model that points, and a person who decides:

- **Universal Credit Advances Model**: gives each request for an advance a risk score. Universal Credit is the UK's main benefit for people with low income.
- **Blind check**: staff receive risky cases mixed with random ones and are not told which is which. This prevents bias and shows if the model really works.
- **Published fairness test**: the ministry compares groups and prints the result.

Not disclosed: fairness for groups the ministry has no data on, such as ethnicity or disability.

## Impact

- 2.5 times better at finding fraud than a random choice
- About GBP 4.4 million saved from May 2022, according to the National Audit Office
- Limit: non-UK nationals were sent for a check 3.35 times as often as UK nationals. A retrained model was not yet live

## Case type

**risk-and-credit-ai**: Using AI in risk decisions: fraud, money laundering, identity checks and lending.

## Discussion prompts

- Which decisions can the model make alone, and which need a person to approve them?
- How do you explain a decision to the customer and to the regulator?
- How do you measure the cost of a wrong decision in each direction?

## Sources

- [DWP effectiveness assessment, 2025-26](https://www.gov.uk/government/publications/effectiveness-assessment-including-statistical-analysis-of-the-universal-credit-advances-machine-learning-model-1-april-2025-to-31-march-2026/effectiveness-assessment-of-universal-credit-advances-model) (read)
- [National Audit Office: benefit fraud and error](https://www.nao.org.uk/press-releases/dwp-begins-to-make-headway-tackling-benefit-fraud-and-error/) (original source, not opened)
- [Blits.ai library: benefit fraud and error](https://www.blits.ai/ai-use-cases/benefit-fraud-and-error-detection) (read)
