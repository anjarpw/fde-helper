---
id: telco-057
title: "SK Telecom is fined a record 134.8 billion won after SIM keys stored in plain text are stolen"
company: "SK Telecom"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile networks"
keywords: ["telecommunications", "data breach", "USIM", "encryption", "access control", "PIPC fine"]
region: "East Asia"
country: "South Korea"
year: 2025
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["regulator announcement", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# SK Telecom is fined a record 134.8 billion won after SIM keys stored in plain text are stolen

## Problem statement

- SK Telecom, a South Korean mobile operator, stores data that identifies each SIM card

## Initiative

Basic security measures that were missing:

- **The breach**: in April 2025 attackers took subscriber phone numbers, IMSI numbers (the subscriber's network identity) and 23 other kinds of USIM data.
- **The findings**: the PIPC (South Korea's privacy regulator) found weak access control, poorly managed access rights, 26,144,363 USIM authentication keys stored unencrypted, and late notice to users.

Reports give 23 million to almost 27 million affected people. Not checked: whether SK Telecom appealed.

## Impact

- Fine of 134.8 billion won (about US$97 million) in August 2025, the largest the regulator has given one company, plus a 9.6 million won administrative penalty
- Lesson: encrypt keys that identify customers, limit who can reach them, and tell users fast

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- Which data would you encrypt first in a telco, and why?
- How would you review who has access to core systems?
- What should customers be told, and how soon, after a breach?

## Sources

- [The Korea Times: SK Telecom fined $97 mil. over April data breach](https://www.koreatimes.co.kr/business/tech-science/20250828/sk-telecom-fined-97-mil-over-april-data-breach) (search excerpt read)
- [The Register: SK Telecom walloped with $97M fine](https://www.theregister.com/2025/08/28/sk_telecom_regulator_fine/) (search excerpt read)
- [Asia Economy: SK Telecom fined record 134.8 billion KRW](https://www.asiae.co.kr/en/article/2025082810524244365) (search excerpt read)
