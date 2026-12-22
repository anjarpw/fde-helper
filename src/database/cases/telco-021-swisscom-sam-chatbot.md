---
id: telco-021
title: "Swisscom rebuilds its Sam chatbot after limited automation"
company: "Swisscom"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile and fixed"
keywords: ["telecommunications", "chatbot", "predictive routing", "GenAI", "multilingual"]
region: "Europe"
country: "Switzerland"
year: null
case_type: production-quality-fix
secondary_case_types: ["localized-agent"]
initiative_type: ai-automation
outcome: mixed
source_type: ["vendor case studies", "company community post", "news"]
sources_retrieved: 2026-12-23
---

# Swisscom rebuilds its Sam chatbot after limited automation

## Problem statement

- The service centre handled 30,000 to 40,000 written enquiries a month (2017)
- Sam, Swisscom's chatbot launched in 2018, automated only a low two-digit percentage of interactions

## Initiative

Several bots over time, ending in a generative AI rebuild:

- **Sam**: Swisscom's customer chatbot, launched in 2018. The first version matched messages to fixed intents (known types of question). The new one uses generative AI, so customers can write naturally.
- **Messaging bot and FAQ chatbot**: earlier bots connected to Genesys, Swisscom's contact-centre platform. The FAQ bot answered frequent questions.
- **Predictive Routing**: a Genesys feature that sends each customer to the agent most likely to do well with that request, instead of to the next free one.
- **Rasa**: a company whose software for building AI assistants was used for the new Sam.

Not checked: how much the new Sam resolves on its own. The figures below come from the earlier bots.

## Impact

- Messaging bot resolved 10% of all inquiries; the FAQ chatbot solved one in two contacts
- First-contact resolution up 5% with predictive routing
- Kept customer satisfaction and sales conversion on par with the voice channel

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

Also relevant: `localized-agent`.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [Genesys customer story: Swisscom](https://www.genesys.com/customer-stories/swisscom)
- [Rasa customer story: Swisscom](https://rasa.com/customers/swisscom)
- [Telecompaper: Swisscom AI chatbots, 2017](https://www.telecompaper.com/news/swisscom-introduces-its-own-ai-chatbots-in-customer-service-centre--1215887)
- [Swisscom community: GenAI chatbot Sam](https://community.swisscom.ch/en/d/855843-mit-dem-neuen-genai-chatbot-von-swisscom-anliegen-schneller-loesen)

_Some figures come from a vendor or partner case study and are self-reported._
