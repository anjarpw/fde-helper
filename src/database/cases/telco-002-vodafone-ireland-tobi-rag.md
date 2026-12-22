---
id: telco-002
title: "Vodafone Ireland rebuilds a stalled chatbot on a RAG platform"
company: "Vodafone Ireland"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile and broadband"
keywords: ["telecommunications", "chatbot", "RAG", "LLM", "containment", "watsonx"]
region: "Europe"
country: "Ireland"
year: null
case_type: production-quality-fix
secondary_case_types: ["inbound-support-agent"]
initiative_type: ai-automation
outcome: positive
source_type: ["vendor case study"]
sources_retrieved: 2026-12-23
---

# Vodafone Ireland rebuilds a stalled chatbot on a RAG platform

## Problem statement

- TOBi ran on an older platform version and its resolution rate was stuck at about 35%
- Containment targets set for the assistant were getting harder to reach
- Many customer utterances were misunderstood by the intent model

## Initiative

Redeployed TOBi on IBM watsonx Assistant with retrieval-augmented generation grounded in Vodafone Ireland's own content, and rebuilt every conversational journey during the migration.

## Impact

- New conversational journeys built 3 times faster
- Containment up by as much as 20% in some areas
- 80% fewer misunderstood customer utterances, despite less NLU training data

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

Also relevant: `inbound-support-agent`.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [IBM case study: Vodafone Ireland](https://www.ibm.com/case-studies/vodafone-ireland)

_Some figures come from a vendor or partner case study and are self-reported._
