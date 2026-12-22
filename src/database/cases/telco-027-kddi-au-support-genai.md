---
id: telco-027
title: "KDDI uses generative AI to fix chatbot intent failures on au Support"
company: "KDDI (au)"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile"
keywords: ["telecommunications", "chatbot", "LINE", "Japanese", "intent recognition", "handover summary"]
region: "East Asia"
country: "Japan"
year: 2025
case_type: production-quality-fix
secondary_case_types: ["localized-agent"]
initiative_type: ai-automation
outcome: positive
source_type: ["industry body case study", "news"]
sources_retrieved: 2026-12-23
---

# KDDI uses generative AI to fix chatbot intent failures on au Support

## Problem statement

- Japan faces a projected shortage of 6.44 million workers by 2030, hitting service industries
- About 30% of chatbot inquiries were long or incomplete, so the bot misread the intent
- Chat advisors had to read the whole bot conversation before taking over

## Initiative

Generative AI added around an existing chatbot, not in place of it:

- **au Support**: the customer-service account of au, KDDI's mobile brand, on LINE, Japan's main messaging app. A chatbot there picks answers from a prepared set.
- **Input clean-up**: generative AI shortens long messages and asks for missing details, so the chatbot understands the request.
- **Handover summary**: generative AI summarises the bot conversation for the chat advisor who takes over.
- **Automatic quality checks**: voice recognition is used to evaluate support calls that people used to assess by hand.
- **Altius Link**: the customer-support company KDDI owns jointly with Mitsui, which worked on the project.

Not checked: which AI model is used, and how advisors check its summaries.

## Impact

- 85% chatbot completion rate
- About 24,000 hours a year saved on support quality evaluation
- Customer satisfaction up 3.6 points
- Handover responses about 5 minutes (about 20%) faster in testing

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

Also relevant: `localized-agent`.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [GSMA Foundry: KDDI genAI in customer support](https://www.gsma.com/get-involved/gsma-foundry/?p=10096)
- [GSMA Foundry: KDDI genAI for chatbot inquiries](https://www.gsma.com/get-involved/gsma-foundry/?p=10100)
- [K-tai Watch: au chat support AI agent, Nov 2025](https://k-tai.watch.impress.co.jp/docs/news/2066497.html)
