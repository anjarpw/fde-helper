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

- TOBi, Vodafone Ireland's virtual assistant, ran on an older platform version, and its resolution rate was stuck at 35%
- Containment targets set for the assistant were getting harder to reach
- Many customer utterances were misunderstood by the intent model

## Initiative

A rebuild of one assistant on a newer platform:

- **TOBi**: Vodafone's virtual assistant for customer questions. Every conversational journey (the scripted path for one type of request) was rebuilt during the move. Not disclosed: which channels it runs on, and how it hands over to a person.
- **IBM watsonx Assistant**: IBM's platform for building chat and voice assistants, which now runs TOBi. Its newer language-understanding engine needs less training data to recognise what a customer wants.
- **Retrieval-augmented generation (RAG)**: a large language model that writes answers from Vodafone Ireland's own content instead of from general knowledge. Not disclosed: which model.
- **IBM Technology Expert Labs**: the IBM services team that did the work with Vodafone's own team.

## Impact

- New conversational journeys built 3 times faster
- Containment (contacts finished without a human) up by as much as 20% in some areas; the baseline is not disclosed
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
