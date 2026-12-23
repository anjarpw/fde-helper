---
id: banking-074
title: "A failed software upgrade freezes accounts of 6.5 million RBS and NatWest customers"
company: "Royal Bank of Scotland Group (RBS, NatWest, Ulster Bank)"
industry: Banking and finance
sector: Financial services
sub_industry: "Retail banking"
keywords: ["banking", "IT outage", "batch processing", "software upgrade", "testing", "regulatory fine"]
region: "Europe"
country: "United Kingdom"
year: 2012
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["regulator fine", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A failed software upgrade freezes accounts of 6.5 million RBS and NatWest customers

## Problem statement

- The banks process payments and balances in nightly batches, run in order by scheduling software
- The scheduling software was upgraded in June 2012

## Initiative

An untested upgrade to the system that runs the nightly work:

- **The upgrade**: reports describe an upgrade of the CA-7 batch scheduler that had not been properly tested and did not work with the previous version.
- **The failure**: from 18 June 2012 payments and balances were not processed. Most RBS and NatWest systems recovered by 26 June; Ulster Bank's only by 10 July.

One source says 12 million accounts were frozen; the regulators' figure is 6.5 million customers. Not checked: the final notices.

## Impact

- At least 6.5 million UK customers affected, 92% of them personal customers
- £56 million in fines in November 2014 (£42 million FCA, £14 million PRA), plus €3.5 million from the Central Bank of Ireland
- £70 million paid to customers by 2014, per reports
- Lesson: test upgrades of core infrastructure with a way back, and keep recovery plans for the batch

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you test an upgrade of software that every nightly job depends on?
- What is the plan if last night's batch did not run?
- How do you tell millions of customers what is happening while it is fixed?

## Sources

- [Computer Weekly: regulators fine Royal Bank of Scotland for IT failure](https://www.computerweekly.com/news/2240235066/FCA-fines-Royal-Bank-of-Scotland-42m-for-IT-failure) (search excerpt read)
- [Risk.net: RBS fined £56m for control failures over 2012 IT outage](https://www.risk.net/risk-management/operational-risk/2382630/rbs-fined-ps56m-for-control-failures-over-2012-it-outage) (search excerpt read)
- [MoneySavingExpert: RBS fined £56m over IT meltdown](https://www.moneysavingexpert.com/news/2014/11/rbs-fined-56m-over-it-meltdown/) (search excerpt read)
