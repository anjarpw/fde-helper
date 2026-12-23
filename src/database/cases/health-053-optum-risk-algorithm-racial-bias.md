---
id: health-053
title: "A care-management algorithm used on millions favours white patients because it predicts cost, not illness"
company: "Optum (algorithm named in press reports)"
industry: Healthcare
sector: Health and social care
sub_industry: "Population health"
keywords: ["healthcare", "algorithmic bias", "risk score", "health equity", "care management", "proxy label"]
region: "North America"
country: "United States"
year: 2019
case_type: clinical-decision-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: negative
source_type: ["peer-reviewed study", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A care-management algorithm used on millions favours white patients because it predicts cost, not illness

## Problem statement

- US health systems pick patients for extra care programmes, such as nurse follow-up, with risk scores
- A widely used commercial algorithm produced these scores

## Initiative

The model learned the wrong target:

- **The algorithm**: it predicted each patient's future health care costs and used that as a stand-in for how sick they were.
- **The finding**: a 2019 study in Science by Obermeyer and colleagues found that, at the same score, Black patients were considerably sicker than white patients. Less money is spent on Black patients with the same needs, so the model read them as healthier.

The study did not name the vendor; press reports named Optum. Optum repeated the analysis and got the same results.

## Impact

- Correcting the bias would raise the share of Black patients picked for extra help from 17.7% to 46.5%
- The algorithm was reported to be used for more than 200 million people in the US
- A fixed version predicting costs and flare-ups of chronic conditions cut the gap by more than 80%
- Lesson: check what a model's target really measures, and test results by group

## Case type

**clinical-decision-ai**: Using AI to help clinicians detect or judge: screening, early warning, triage of scans and patients.

## Discussion prompts

- What could stand in for 'how sick' better than cost?
- Which group comparisons would you run before using a risk score?
- Who checks a vendor's model in a health system that buys it?

## Sources

- [PubMed: Dissecting racial bias in an algorithm used to manage the health of populations](https://pubmed.ncbi.nlm.nih.gov/31649194/) (search excerpt read)
- [MIT Technology Review: a biased medical algorithm favored white people](https://www.technologyreview.com/2019/10/25/132184/a-biased-medical-algorithm-favored-white-people-for-healthcare-programs/) (search excerpt read)
- [Scientific American: racial bias found in a major health care risk algorithm](https://scientificamerican.com/article/racial-bias-found-in-a-major-health-care-risk-algorithm/) (search excerpt read)
