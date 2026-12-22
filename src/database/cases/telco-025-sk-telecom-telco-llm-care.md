---
id: telco-025
title: "SK Telecom moves its customer center to a Korean telco LLM"
company: "SK Telecom"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile"
keywords: ["telecommunications", "telco LLM", "Korean", "post-call processing", "AICC", "voicebot"]
region: "East Asia"
country: "South Korea"
year: 2025
case_type: localized-agent
secondary_case_types: ["production-quality-fix"]
initiative_type: ai-assist
outcome: positive
source_type: ["news", "company press release", "vendor case study"]
sources_retrieved: 2026-12-23
---

# SK Telecom moves its customer center to a Korean telco LLM

## Problem statement

- Counselors spent time on post-call documentation and searching knowledge
- General models gave too many low-quality answers for Korean telecom questions

## Initiative

Bots for customers first, then AI that supports the counselors (SK Telecom's call-centre agents):

- **Chatbot and voicebot**: answer customers by text (from 2018) and by phone (from 2020).
- **Telco LLM**: a large language model tuned for telecom questions in Korean. The version used in the customer center is based on Anthropic's Claude.
- **AI Knowledge Search Assistant**: finds the information a counselor needs during a consultation.
- **Intelligent Document Processing**: reads the photos, scans and faxes customers send in.
- **Automated post-processing**: sorts and summarises each consultation once it ends.

The support tools were tested from October 2024. Not checked: how counselors review the AI's output.

## Impact

- AI consultations reached 38% of all customer-center consultations by September 2021 (1.5 million+ a month)
- Low-quality responses down 68% after the Telco LLM
- Post-call processing quality at about 89% of human counselors
- Counselor ratings of the AI up 34% versus the previous service

## Case type

**localized-agent**: Building and evaluating an agent for a specific language, dialect mix or local regulation.

Also relevant: `production-quality-fix`.

## Discussion prompts

- How do you build an evaluation set that reflects the local language mix?
- Which local rules or cultural expectations change the agent's behaviour?
- When should the agent hand over to a human speaker?

## Sources

- [Asia Economy: AI consultations surpass 1.5M monthly](https://www.asiae.co.kr/en/article/2021092909010787619)
- [Asia Economy: SKT Telco LLM based on Claude](https://cm.asiae.co.kr/en/article/2025032111461863182)
- [SK Telecom newsroom: AI customer service beta](https://news.sktelecom.com/en/1647)
- [Claude customer story: SKT](https://claude.com/customers/skt)

_Some figures come from a vendor or partner case study and are self-reported._
