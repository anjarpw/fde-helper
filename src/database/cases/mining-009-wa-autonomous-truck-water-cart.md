---
id: mining-009
title: "A driverless haul truck hits a manned water cart on a turn nobody was told about"
company: "Not disclosed (open pit mine in Western Australia)"
industry: Mining
sector: Natural resources
sub_industry: "Open pit mining"
keywords: ["mining", "autonomous haulage", "mixed fleet", "traffic management", "control room", "incident report"]
region: "Oceania"
country: "Australia"
year: 2025
case_type: factory-and-site-ai
secondary_case_types: []
initiative_type: ai-automation
outcome: negative
source_type: ["regulator incident report"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A driverless haul truck hits a manned water cart on a turn nobody was told about

## Problem statement

- At this open pit mine, autonomous trucks hauled waste on night shift alongside vehicles driven by people
- A control room operator routes the autonomous trucks

## Initiative

A route change in software that people on the ground could not see:

- **The route**: the operator sent a truck through a right turn and loop to reach an excavator. The loop was enabled in the control system, but the intersection was not marked on the ground and its use was not communicated.
- **The collision**: a water cart was coming the other way; its driver did not know the truck's path and swerved. At about 40 km/h the truck could not stop in time after detecting the cart.

WorkSafe WA did not name the mine operator in the excerpt read.

## Impact

- The truck was badly damaged and the water cart driver had minor injuries
- WorkSafe WA published it as Significant Incident Report No. 226
- Lesson: when software changes a route, people driving nearby must see it on the ground and be told

## Case type

**factory-and-site-ai**: AI in factories, mines and building sites: machine care, quality checks, self-driving machines and progress.

## Discussion prompts

- How would you show autonomous truck paths to people driving on the same roads?
- What speed lets an autonomous truck stop for anything it can detect?
- Who approves a new route in the control system?

## Sources

- [WorkSafe WA: Mines Safety Significant Incident Report No. 226](https://worksafe.wa.gov.au/publications/mines-safety-significant-incident-report-no-226-collision-between-autonomous-haul) (search excerpt read)
- [SafetyLine WA: traffic management and vehicle interaction incidents](https://safetyline.wa.gov.au/incident/traffic-management-and-vehicle-interaction/) (original source, not opened)
