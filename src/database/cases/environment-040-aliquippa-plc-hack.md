---
id: environment-040
title: "Attackers take over an internet-exposed controller at Aliquippa's water booster station"
company: "Municipal Water Authority of Aliquippa"
industry: Environment
sector: Environment and climate
sub_industry: "Water utility"
keywords: ["environment", "PLC", "Unitronics", "default passwords", "operational technology", "CyberAv3ngers"]
region: "North America"
country: "United States"
year: 2023
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["news", "government advisory"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Attackers take over an internet-exposed controller at Aliquippa's water booster station

## Problem statement

- A booster station keeps water pressure up in part of the network
- It was run by a Unitronics Vision PLC, a small controller with a built-in screen, made in Israel

## Initiative

A controller reachable from the internet with weak passwords:

- **The attack**: around 25 November 2023 a group calling itself CyberAv3ngers took over the controller and left a message against Israeli-made equipment.
- **The cause**: CISA, the US cyber agency, said attackers likely used weak passwords and exposure to the internet.

US agencies linked the group to Iran's Revolutionary Guard, and said it targeted several US water facilities using the same controllers.

## Impact

- An alarm alerted staff, who switched to manual control and kept pressure; service was not interrupted
- CISA advised changing default passwords, adding multi-factor login, and taking controllers off the open internet; Unitronics later required password changes
- Lesson: never leave plant controllers on the internet with default passwords

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find every controller in a utility that is reachable from the internet?
- Who in a small utility owns control system security?
- Should vendors force password changes on install?

## Sources

- [CBS News: Municipal Water Authority of Aliquippa hacked](https://www.cbsnews.com/amp/pittsburgh/news/municipal-water-authority-of-aliquippa-hacked-iranian-backed-cyber-group) (search excerpt read)
- [SecurityWeek: CISA warns of Unitronics PLC exploitation](https://www.securityweek.com/cisa-warns-of-unitronics-plc-exploitation-following-water-utility-hack/) (search excerpt read)
- [Sophos: Iranian Cyber Av3ngers compromise Unitronics systems](https://www.sophos.com/en-us/blog/iranian-cyber-av3ngers-compromise-unitronics-systems) (search excerpt read)
