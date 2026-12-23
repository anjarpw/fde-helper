---
id: banking-070
title: "A calculation error in Wells Fargo's loan tool wrongly denies help, and 545 homes are foreclosed"
company: "Wells Fargo"
industry: Banking and finance
sector: Financial services
sub_industry: "Mortgage lending"
keywords: ["banking", "mortgage modification", "underwriting tool", "calculation error", "foreclosure", "automated decision"]
region: "North America"
country: "United States"
year: 2018
case_type: risk-and-credit-ai
secondary_case_types: []
initiative_type: ai-automation
outcome: negative
source_type: ["company filing", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A calculation error in Wells Fargo's loan tool wrongly denies help, and 545 homes are foreclosed

## Problem statement

- Homeowners behind on payments could ask for a loan modification (new, lower payments) or a repayment plan
- A software tool decided whether each homeowner qualified

## Initiative

A wrong number inside an automated decision, unnoticed for years:

- **The tool**: an underwriting tool calculated eligibility. No AI was involved: it was a calculation.
- **The error**: it overstated the attorneys' fees counted in the calculation, so some homeowners who qualified were refused. Wells Fargo disclosed it in 2018; the error went back to 2010.

An earlier disclosure in August 2018 covered a separate error with about 400 foreclosures. Sources give 870 or 874 wrongly refused homeowners. Not checked: the bank's filing itself.

## Impact

- About 870 homeowners wrongly refused a modification or repayment plan; about 545 lost their homes to foreclosure
- US$8 million set aside to compensate customers, and later lawsuits
- Lesson: check an automated decision against cases decided by hand, and let customers see and challenge the inputs

## Case type

**risk-and-credit-ai**: Using AI in risk decisions: fraud, money laundering, identity checks and lending.

## Discussion prompts

- How would you test an eligibility calculation before it decides about people's homes?
- What sample of automated decisions should people review every month?
- How should a customer be able to see why they were refused?

## Sources

- [CNBC: Wells Fargo accidentally foreclosed on hundreds of homeowners](https://www.cnbc.com/2018/08/07/wells-fargo-accidentally-foreclosed-on-hundreds-of-homeowners.html) (search excerpt read)
- [Fortune: Wells Fargo error led to foreclosures](https://fortune.com/2018/11/07/wells-fargo-error-foreclosures/) (search excerpt read)
- [IEEE Spectrum: Wells Fargo reveals calculation error from 2010](https://spectrum.ieee.org/wells-fargo-bank-stealthily-reveals-mortgage-loan-modification-calculation-error-from-2010) (search excerpt read)
