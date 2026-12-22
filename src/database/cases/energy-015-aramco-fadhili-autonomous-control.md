---
id: energy-015
title: "Aramco lets AI agents run a gas-treatment unit and uses 10-15% less steam"
company: "Aramco (Fadhili Gas Plant)"
industry: Energy and utilities
sector: Energy
sub_industry: "Gas processing"
keywords: ["energy", "autonomous control", "reinforcement learning", "energy saving", "simulator"]
region: "Middle East"
country: "Saudi Arabia"
year: 2025
case_type: network-operations-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: positive
source_type: ["company website", "vendor press release", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Aramco lets AI agents run a gas-treatment unit and uses 10-15% less steam

## Problem statement

- Removing acid gas (harmful gases such as hydrogen sulphide) from natural gas uses a lot of chemicals, steam and power
- Operators had to adjust the unit by hand many times

## Initiative

Several AI agents that control one unit together:

- **Control agents**: AI that learned by trial and error (reinforcement learning) on a simulator of the plant before it touched the real unit. It now adjusts the acid gas unit by itself.
- **FKDPP**: the learning method behind the agents, from Yokogawa, a Japanese industrial-automation company.
- **CENTUM VP**: Yokogawa's plant control system, which the agents work through.

Not checked: when an operator can overrule the agents. Aramco says detailed evaluation is still going on.

## Impact

- 10% to 15% less chemical (amine) and steam used
- About 5% less power used

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- Which decisions can the AI take on its own, and which need an engineer's approval?
- How do you prove the change does not hurt customer experience?
- What is the rollback if the model behaves unexpectedly?

## Sources

- [Aramco: AI and big data](https://www.aramco.com/en/what-we-do/energy-innovation/digitalization/ai-and-big-data) (original source, not opened)
- [Yokogawa press release, 29 Oct 2025](https://www.yokogawa.com/news/press-releases/2025/2025-10-29/) (original source, not opened)
- [Blits.ai library: autonomous plant control](https://www.blits.ai/ai-use-cases/autonomous-plant-process-control) (read; the figures above come from this page)

_Some figures come from a vendor or partner case study and are self-reported._
