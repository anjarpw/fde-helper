---
id: telco-004
title: "Telefonica runs compact on-premises models for 8,000 agents"
company: "Telefonica Spain (Movistar)"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile and fixed"
keywords: ["telecommunications", "agent assist", "small language models", "on-premises", "GPU"]
region: "Europe"
country: "Spain"
year: null
case_type: multi-model-orchestration
secondary_case_types: []
initiative_type: ai-assist
outcome: positive
source_type: ["vendor case study"]
sources_retrieved: 2026-12-23
---

# Telefonica runs compact on-premises models for 8,000 agents

## Problem statement

- More than 8,000 customer-service agents needed AI assistance
- Large models were too costly to run at this scale, and customer data could not be sent to outside cloud services, so Telefonica was limited to small pilots

## Initiative

AI help for contact-centre agents that runs on Telefonica's own servers:

- **Agent assist**: gives customer-service agents faster, AI-supported help while they serve customers. Not disclosed: which tasks it helps with.
- **Compressed models**: smaller versions of two open models, Llama 3.1 8B and Llama 3.3 70B, made by Multiverse Computing, a company that shrinks AI models so they need less hardware. Not disclosed: how they were compressed, and which model does which job.
- **Movistar por ti** (Spanish for "Movistar for you"): the customer-care programme of Movistar, Telefonica's consumer brand, which this work belongs to.

## Impact

- 72% fewer GPUs (the processors that run AI models) needed; the vendor headlines this as a 72% infrastructure cost cut
- More than 8,000 customer-service agents served
- Twice the throughput and 75% less energy per query; baselines are not disclosed

## Case type

**multi-model-orchestration**: Combining several models or agents behind one experience: routing, fallback, cost and latency.

## Discussion prompts

- How would you split the work across models, and why?
- What is the fallback when one model is slow or wrong?
- How do you keep cost and latency within budget as volume grows?

## Sources

- [Multiverse Computing success story: Telefonica](https://multiversecomputing.com/success-story/telefonica-scales-ai-powered-customer-support-while-cutting-infrastructure-costs-by-72)

_Some figures come from a vendor or partner case study and are self-reported._
