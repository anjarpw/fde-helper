---
id: energy-050
title: "One old VPN account without two-step login lets ransomware stop Colonial Pipeline"
company: "Colonial Pipeline"
industry: Energy and utilities
sector: Energy
sub_industry: "Fuel pipelines"
keywords: ["energy", "ransomware", "VPN", "multifactor authentication", "cyber security", "critical infrastructure"]
region: "North America"
country: "United States"
year: 2021
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["congressional testimony", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# One old VPN account without two-step login lets ransomware stop Colonial Pipeline

## Problem statement

- Colonial Pipeline operates a US fuel pipeline
- Staff reached its network remotely through a VPN (a secure remote connection)

## Initiative

An account that was no longer meant to be used:

- **The entry**: attackers linked to DarkSide, a ransomware group, logged in through a legacy VPN profile that was not meant to be in use. It had no multifactor authentication (a second step beyond a password).
- **The password**: the chief executive said it was complicated; reports say it may have leaked from another breach.

The company said it did not know how the attackers got the password.

## Impact

- Colonial stopped all pipeline operations on 7 May 2021 to deal with the attack
- The US Justice Department recovered about US$2.3 million of the ransom paid
- Lesson: remove unused accounts and require two-step login for all remote access

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find remote-access accounts nobody uses any more?
- When should a company stop operations during a cyber attack?
- What would you check first after a password leak elsewhere?

## Sources

- [Dark Reading: Colonial Pipeline CEO, attack started via pilfered 'legacy' VPN account](https://darkreading.com/cyberattacks-data-breaches/colonial-pipeline-ceo-ransomware-attack-started-via-pilfered-legacy-vpn-account) (search excerpt read)
- [Insurance Journal: hackers only needed a single password, CEO testifies](https://www.insurancejournal.com/news/national/2021/06/09/617870.htm) (search excerpt read)
- [Al Jazeera: hackers breached Colonial Pipeline with one compromised password](https://www.aljazeera.com/economy/2021/6/4/hackers-breached-colonial-pipeline-with-one-compromised-password) (search excerpt read)
