---
id: telco-059
title: "A configuration error disrupts the UK's 999 emergency call service, and BT is fined £17.5 million"
company: "BT"
industry: Telecommunications
sector: Information and communication
sub_industry: "Emergency call handling"
keywords: ["telecommunications", "emergency calls", "999", "configuration error", "monitoring", "Ofcom fine"]
region: "Europe"
country: "United Kingdom"
year: 2023
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["regulator decision", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A configuration error disrupts the UK's 999 emergency call service, and BT is fined £17.5 million

## Problem statement

- BT runs the call handling system for 999 emergency calls in the UK
- Its call handling system runs on servers that read configuration files

## Initiative

A failure that BT was not ready to detect or judge:

- **The fault**: from shortly before 6:30am on Sunday 25 June 2023, a configuration error in a file on a server disrupted the call handling system.
- **Ofcom's findings**: BT did not have enough warning systems for an outage, or adequate procedures to judge its severity and cause.

Ofcom reported no serious harm to the public, but called the potential harm extremely significant.

## Impact

- About 14,000 emergency calls affected over 10.5 hours, with about one hour of total outage when callers could not reach anyone
- Fine of £17.5 million from Ofcom in July 2024
- Lesson: for a life-critical service, monitor that calls get through, and practise switching to a backup

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- Which alarm would have told BT within minutes that calls were failing?
- How would you decide when to move to a backup system?
- How would you check a configuration file before it reaches a live server?

## Sources

- [Ofcom: BT fined £17.5m for 999 call handling failures](https://www.ofcom.org.uk/phones-and-broadband/telecoms-infrastructure/bt-fined-17.5m-for-999-call-handling-failures) (original source, not opened)
- [Computer Weekly: BT fined £17.5m for 'catastrophic' emergency network outage](https://www.computerweekly.com/news/366596375/BT-fined-175m-for-catastrophic-emergency-network-outage) (search excerpt read)
- [ITV News: BT fined £17.5 million for 'catastrophic failure' of 999 call system](https://itv.com/news/2024-07-22/bt-fined-175-million-for-catastrophic-failure-of-999-call-system) (search excerpt read)
