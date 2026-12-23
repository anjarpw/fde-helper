---
id: energy-042
title: "A silent alarm system at FirstEnergy helps a local fault become the 2003 North American blackout"
company: "FirstEnergy"
industry: Energy and utilities
sector: Energy
sub_industry: "Power grid operation"
keywords: ["energy", "energy management system", "alarm software", "race condition", "blackout", "grid operations"]
region: "North America"
country: "United States"
year: 2003
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["government task force report", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A silent alarm system at FirstEnergy helps a local fault become the 2003 North American blackout

## Problem statement

- Grid operators watch the network through an energy management system (EMS) that raises alarms when lines trip or overload
- FirstEnergy, a US utility, used the XA/21 system from GE Energy

## Initiative

Operators who did not know their alarms had stopped:

- **The failure**: on 14 August 2003 the Alarm and Event Processing Routine, the software that gives operators sounds and screen alerts, stopped working because of a subtle bug called a race condition (two processes using the same data at the same moment).
- **The spread**: unprocessed events queued up, and within half an hour the server hosting the alarm process failed too. Operators went on without alerts while lines tripped.

The task force treated the alarm failure as one direct cause, along with operator actions and poor tree trimming near lines. Not checked: the final report's wording.

## Impact

- A large blackout across parts of the United States and Canada, investigated by a joint US-Canada task force
- FirstEnergy applied GE's fixes and sped up plans to replace XA/21 with a system from Areva; the task force told other XA/21 users to confirm the fixes
- Lesson: monitor the monitoring system, so operators know when alarms stop

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- How would operators notice that no alarm has arrived for too long?
- What should happen when the alarm system fails?
- How would you test alarm software under a flood of events?

## Sources

- [US-Canada Power System Outage Task Force: final report on the August 14, 2003 blackout](https://www.energy.gov/sites/prod/files/oeprod/DocumentsandMedia/BlackoutFinal-Web.pdf) (original source, not opened)
- [The Register: blackout bug report](https://www.theregister.com/2004/04/08/blackout_bug_report/) (search excerpt read)
- [Computerworld: software failure cited in August blackout investigation](https://www.computerworld.com/article/1323183/software-failure-cited-in-august-blackout-investigation.html) (search excerpt read)
