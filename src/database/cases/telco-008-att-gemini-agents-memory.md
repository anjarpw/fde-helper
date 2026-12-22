---
id: telco-008
title: "AT&T resolves more calls autonomously with multi-agent AI"
company: "AT&T"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile and broadband"
keywords: ["telecommunications", "AI agents", "Gemini", "Azure", "multi-agent", "memory"]
region: "North America"
country: "United States"
year: null
case_type: multi-model-orchestration
secondary_case_types: ["inbound-support-agent"]
initiative_type: ai-automation
outcome: positive
source_type: ["vendor case studies"]
sources_retrieved: 2026-12-23
---

# AT&T resolves more calls autonomously with multi-agent AI

## Problem statement

- Customer care handled millions of interactions a day under compliance requirements
- Rigid automated phone menus and agents without context made customers repeat themselves

## Initiative

One internal AI hub for staff, and AI agents for customers:

- **Ask AT&T**: a secure generative AI hub for employees, not customers. It runs 150 AI solutions in production, such as call summaries and sales help, and processes about 40 billion tokens (pieces of text) a day.
- **Voice and chat assistants**: customer-facing AI agents built on Gemini Enterprise for Customer Experience, Google's customer-service AI product. They recall up to 60 days of a customer's history.
- **Intent routing**: uses BigQuery, Google's data warehouse, to work out why a customer is calling and send them to self-service or a specialised person, skipping the phone menu.
- **Agent support on Azure**: three AI agents that help care staff. One finds verified content, one summarises the customer's situation, and one updates the call notes.

Not disclosed: when an assistant hands over to a person, and how the savings were calculated.

## Impact

- 20% more customer inquiries resolved fully by automation
- About USD 150 million in annual savings
- AI agents keep a 60-day memory so customers do not re-explain
- Customer care resolution time down 33% (Azure-based agents)

## Case type

**multi-model-orchestration**: Combining several models or agents behind one experience: routing, fallback, cost and latency.

Also relevant: `inbound-support-agent`.

## Discussion prompts

- How would you split the work across models, and why?
- What is the fallback when one model is slow or wrong?
- How do you keep cost and latency within budget as volume grows?

## Sources

- [Google Cloud customer story: AT&T](https://cloud.google.com/customers/att-gemini-enterprise-cx?hl=es)
- [Microsoft customer story: AT&T](https://www.microsoft.com/customers/story/25679-at-and-t-azure)

_Some figures come from a vendor or partner case study and are self-reported._
