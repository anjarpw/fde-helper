---
id: telco-058
title: "A missing command in a router job by KT's contractor takes South Korea's internet down"
company: "KT Corporation"
industry: Telecommunications
sector: Information and communication
sub_industry: "Fixed and mobile networks"
keywords: ["telecommunications", "network outage", "router configuration", "subcontractor", "manual review", "compensation"]
region: "East Asia"
country: "South Korea"
year: 2021
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["government briefing", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A missing command in a router job by KT's contractor takes South Korea's internet down

## Problem statement

- KT is one of South Korea's three big telcos, serving homes, shops and mobile users
- Routers were being replaced on its corporate network in Busan by a contractor's staff

## Initiative

A manual change in the daytime, checked only by hand:

- **The change**: on 25 October 2021 a worker entered a wrong configuration command, leaving out an 'exit' at the end of an IS-IS routing command (IS-IS is a protocol routers use to share routes). Routing errors spread nationwide.
- **The process**: the work was approved for 1am to 6am the next night but done in the daytime, reportedly with the manager absent. Checks before the change were manual and missed the error.

KT first blamed a DDoS attack (a flood of traffic from attackers), which was wrong. Reports give 40 to 89 minutes of outage.

## Impact

- Internet service failed across the country from about 11:16am, after a sudden traffic surge
- KT offered up to 40 billion won (about US$34 million) in compensation, which small business owners called far too little
- In 2023 the telcos changed their terms to pay more for outages under two hours
- Lesson: check changes automatically, and hold to approved maintenance windows

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- How would you check a router command before it runs?
- Who must be present when a contractor changes a live network?
- How would you set compensation that is fair to small shops?

## Sources

- [The Korea Times: subcontracted employee's mistake caused network outage](https://www.koreatimes.co.kr/business/tech-science/20211029/subcontracted-employees-mistake-caused-network-outage) (search excerpt read)
- [Asia Economy: 89-minute KT communication disruption, cause poor management system](https://view.asiae.co.kr/en/article/2021102915001993346) (search excerpt read)
- [Asia Economy: three major telecoms to compensate 10 times for outages under 2 hours](https://view.asiae.co.kr/en/article/2023031409185787975) (search excerpt read)
