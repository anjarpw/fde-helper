---
id: banking-072
title: "Knight Capital loses US$440 million in 45 minutes to a faulty software release"
company: "Knight Capital Group"
industry: Banking and finance
sector: Financial services
sub_industry: "Securities trading"
keywords: ["banking", "algorithmic trading", "software deployment", "trading glitch", "market access", "automation risk"]
region: "North America"
country: "United States"
year: 2012
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-automation
outcome: negative
source_type: ["regulator press release", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Knight Capital loses US$440 million in 45 minutes to a faulty software release

## Problem statement

- Knight Capital, a US market maker, used automated software to route and fill share orders for clients
- New trading software was installed for a new New York Stock Exchange programme

## Initiative

An automated system without a working brake:

- **The release**: a faulty installation of the new software. No AI was involved: it was rule-based trading code.
- **The morning**: in the first 45 minutes after the market opened on 1 August 2012, the router sent more than 4 million orders while trying to fill 212 customer orders.

Knight announced a loss of about US$440 million; the SEC later put it at more than US$460 million. Not checked: the SEC order.

## Impact

- Loss of about US$440 to 460 million, which the firm said severely hit its capital
- US$12 million penalty from the SEC in 2013 for breaking the market access rule, which requires controls on such risks
- Lesson: automated systems need limits that stop them on their own, and a deployment that is checked on every server

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- Which automatic limit would have stopped the orders within a minute?
- How would you check that a release reached every server the same way?
- Who may switch off an automated system, and how fast?

## Sources

- [SEC: press release 2013-222](https://www.sec.gov/news/press-release/2013-222) (original source, not opened)
- [NPR: Knight Capital says it lost $440 million because of computer glitch](https://www.npr.org/sections/thetwo-way/2012/08/02/157824026/knight-capital-says-it-lost-440-million-because-of-computer-glitch) (search excerpt read)
- [Fortune: why Knight lost $440 million in 45 minutes](https://fortune.com/2012/08/02/why-knight-lost-440-million-in-45-minutes/) (search excerpt read)
