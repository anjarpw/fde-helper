---
id: banking-071
title: "Citi sends US$900 million by mistake through a confusing loan system"
company: "Citigroup"
industry: Banking and finance
sector: Financial services
sub_industry: "Corporate banking"
keywords: ["banking", "payment error", "user interface", "loan operations", "Flexcube", "operational risk"]
region: "North America"
country: "United States"
year: 2020
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["news", "court ruling", "regulator order"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Citi sends US$900 million by mistake through a confusing loan system

## Problem statement

- As loan agent for the cosmetics company Revlon, Citi had to pass a US$7.8 million interest payment to Revlon's lenders
- The payment was entered by hand in Flexcube, Oracle's loan software, during a software transition

## Initiative

A screen that made the wrong choice easy:

- **The entry**: staff of a subcontractor ticked options in Flexcube that they believed would keep the principal in an internal account. Reports call the interface confusing.
- **Three checks, all passed**: the payment was approved, and Citi paid out almost US$900 million of its own money along with the interest.

Not checked: the court rulings themselves. The US$400 million fine was for long-standing risk-control failures; sources link it to the Revlon error as context, not as its stated cause.

## Impact

- About US$500 million not returned by lenders; a US court ruled for them in February 2021
- US$400 million penalty from the OCC (the US bank regulator) in October 2020 over risk-management and data failures
- Reported as a factor in the departure of the chief executive
- Lesson: design screens and checks so that a payment of the wrong size cannot pass

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- What would a screen look like that makes this mistake hard to make?
- Which check compares a payment with what was expected, and would it have caught this?
- How do you train and supervise staff during a software transition?

## Sources

- [Bloomberg: Citi's $900 million misfire happened during software switch](https://www.bloomberg.com/news/articles/2020-08-25/citi-s-900-million-misfire-happened-in-midst-of-software-switch) (search excerpt read)
- [CFO.com: Citigroup fined $400M over risk system defects](https://cfo.com/news/citigroup-fined-400m-over-risk-system-defects/656158/) (search excerpt read)
- [PRMIA: Citibank and Revlon case study](https://www.prmia.org/common/Uploaded%20files/ORM%20Designation/PRMIA_Citibank-Revlon_021122.pdf) (search excerpt read)
