---
id: telco-003
title: "Vodafone Australia adds an AI assistant and speech IVR to digital care"
company: "Vodafone Australia (TPG Telecom)"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile"
keywords: ["telecommunications", "chatbot", "speech IVR", "Dialogflow", "Genesys", "routing"]
region: "Oceania"
country: "Australia"
year: 2021
case_type: inbound-support-agent
secondary_case_types: []
initiative_type: ai-automation
outcome: positive
source_type: ["company news release"]
sources_retrieved: 2026-12-23
---

# Vodafone Australia adds an AI assistant and speech IVR to digital care

## Problem statement

- Low-complexity queries on digital channels were reaching human agents
- Phone customers had to work through keypad menus to reach the right agent
- Baseline volumes and handle times were not disclosed

## Initiative

Two tools, one for digital channels and one for phone calls:

- **TOBi**: Vodafone's AI chat assistant, available around the clock in the MyVodafone app. It answers simple questions, points customers to a self-service page, or connects them to an agent with the right skills.
- **Speech IVR** (interactive voice response, the automated menu that answers a call): replaces "press 1" menus. Callers say what they need, the system confirms it and routes them. This was a first phase; simple transactions such as plan changes were planned for later.
- **Google Cloud Dialogflow and Genesys Multicloud CX**: the language-understanding service and the contact-centre platform both tools are built on.
- **Agent context**: agents see the customer's details before they pick up, so customers do not repeat themselves.

Not disclosed: contact volumes, supported languages, and the rules for handing over to a person.

## Impact

- Since full launch in April 2021, 70% of customer queries on Vodafone's digital channels are fully resolved by TOBi; the other 30% go to an agent
- Speech IVR matches 94% of spoken requests to the right agent or resource

## Case type

**inbound-support-agent**: Standing up a voice or chat agent (or agent assist) on an inbound support channel: channel, CRM, authentication, and where a human takes over.

## Discussion prompts

- Which contact types would you hand to the agent first, and which stay with humans?
- How do you authenticate the customer and pass context when a human takes over?
- Which metric would trigger a rollback?

## Sources

- [Vodafone Australia news: TOBi and Speech IVR](https://www.vodafone.com.au/news/tobi-speech-ivr)
