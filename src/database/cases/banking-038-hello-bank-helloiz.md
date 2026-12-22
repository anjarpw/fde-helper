---
id: banking-038
title: "Hello bank! passes three times fewer chats to advisors after changing its AI model"
company: "Hello bank! (BNP Paribas)"
industry: Banking and finance
sector: Financial services
sub_industry: "Digital banking"
keywords: ["banking", "chatbot", "Mistral AI", "French", "escalation"]
region: "Europe"
country: "France"
year: 2026
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-automation
outcome: positive
source_type: ["news", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Hello bank! passes three times fewer chats to advisors after changing its AI model

## Problem statement

- The earlier version of the assistant sent too many customers to an advisor

## Initiative

An existing assistant rebuilt on a new model:

- **Helloïz**: the assistant of Hello bank!, the online bank of BNP Paribas. It recognises 25 types of customer need, then sends the customer to a self-service page or an advisor. The new version opened to customers on 19 January 2026.
- **Mistral AI**: the French AI company whose language model it now uses.
- **Test phase**: the new version was tested before the public launch.

Not checked: the actual escalation rate, and the period compared.

## Impact

- The share of chats passed to an advisor was divided by three

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [Le Monde Informatique, 2026](https://www.lemondeinformatique.fr/actualites/lireamp-apres-un-test-hellobank-deploie-son-assistant-de-genai-99668.html) (original source, not opened)
- [Blits.ai library: first-line contact centre](https://www.blits.ai/ai-use-cases/first-line-contact-centre-agent) (read; the figures above come from this page)
