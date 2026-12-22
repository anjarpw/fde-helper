---
id: energy-016
title: "Big West Oil gets 2% more throughput from AI that controls refinery units"
company: "Big West Oil"
industry: Energy and utilities
sector: Energy
sub_industry: "Oil refining"
keywords: ["energy", "refinery", "closed-loop control", "reinforcement learning", "quality"]
region: "North America"
country: "United States"
year: 2025
case_type: network-operations-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: positive
source_type: ["trade journal article", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Big West Oil gets 2% more throughput from AI that controls refinery units

## Problem statement

- Two units needed tighter control: one that separates light products and one that cleans diesel
- Diesel was made better than the specification required, which gives value away

## Initiative

AI controllers added to the refinery's existing control system:

- **Closed-loop AI controllers**: read the state of the unit and change its settings directly, without waiting for an operator. They were trained on a simulator first.
- **Imubit**: the US company that supplies them.

Not checked: the value of the gain in money, and how operators switch the AI off.

## Impact

- Throughput of the separation unit up 2%
- Less quality given away: the diesel flash point (a safety property) is 4 to 5 °F closer to the target

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- Which decisions can the AI take on its own, and which need an engineer's approval?
- How do you prove the change does not hurt customer experience?
- What is the rollback if the model behaves unexpectedly?

## Sources

- [PTQ magazine, third quarter 2025](https://ptqmagazines.digitalrefining.com/PTQ-Q3-2025/57) (original source, not opened)
- [Blits.ai library: autonomous plant control](https://www.blits.ai/ai-use-cases/autonomous-plant-process-control) (read; the figures above come from this page)
