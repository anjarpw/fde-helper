---
id: banking-077
title: "Capital One's move to the cloud leaves a gap, and data of 100 million people is stolen"
company: "Capital One"
industry: Banking and finance
sector: Financial services
sub_industry: "Credit cards"
keywords: ["banking", "cloud migration", "data breach", "firewall misconfiguration", "AWS", "risk assessment"]
region: "North America"
country: "United States"
year: 2019
case_type: business-transformation
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["regulator press release", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Capital One's move to the cloud leaves a gap, and data of 100 million people is stolen

## Problem statement

- Capital One moved much of its IT to Amazon Web Services (AWS), Amazon's public cloud
- Card applications and customer data were stored there

## Initiative

A fast cloud migration without the risk checks to match:

- **The gap**: in March 2019 an intruder, a former AWS employee, used a wrongly configured web application firewall (a filter in front of a web application) to reach files on AWS storage. Amazon said the flaw was on the bank's side.
- **The regulator's finding**: the OCC said the bank did not assess the risks before moving significant IT operations to the public cloud, and was slow to fix the weaknesses.

Figures on exposed records differ by source. Not checked: the OCC order.

## Impact

- Data of about 100 million people in the US and 6 million in Canada exposed, including about 140,000 Social Security numbers and 80,000 bank account numbers
- US$80 million penalty from the OCC in August 2020, and a cease-and-desist order from the Federal Reserve
- Lesson: in the cloud, the customer still owns its configuration; review it before and after moving

## Case type

**business-transformation**: Non-AI or broader change: business model, pricing, organization design or digital transformation.

## Discussion prompts

- Which configuration checks would you run on every cloud resource, and how often?
- What did the cloud provider own here, and what did the bank own?
- How would you assess risks before moving a system to the cloud?

## Sources

- [OCC: news release 2020-101](https://www.occ.treas.gov/news-issuances/news-releases/2020/nr-occ-2020-101.html) (original source, not opened)
- [CIO Dive: Capital One breach penalty](https://www.ciodive.com/news/capital-one-breach-penalty/583063/) (search excerpt read)
- [Insurance Journal: Capital One fined $80 million](https://www.insurancejournal.com/news/national/2020/08/07/578265.htm) (search excerpt read)
