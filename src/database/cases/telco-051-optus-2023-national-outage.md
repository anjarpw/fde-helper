---
id: telco-051
title: "Optus routers shut down its whole network for 10 million Australians after an upstream change"
company: "Optus"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile and fixed networks"
keywords: ["telecommunications", "network outage", "routing", "router settings", "resilience", "Senate inquiry"]
region: "Oceania"
country: "Australia"
year: 2023
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["parliamentary inquiry", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Optus routers shut down its whole network for 10 million Australians after an upstream change

## Problem statement

- Optus, an Australian telco, runs mobile, internet and phone services for millions
- Its network takes routing information (data about how to reach other networks) from peering partners

## Initiative

A default setting that turned a routine change into a total outage:

- **The trigger**: on 8 November 2023 at about 4:05am, routing information changed after a software upgrade at an exchange of Singtel, Optus's parent company.
- **The root cause**: Optus later told the Senate that default settings on its own routers made them shut down under the flood of changes. It had no plan for a total outage.

Not checked: the Senate committee's report chapters.

## Impact

- About 10 million people lost service; 228 calls failed, including emergency calls
- The chief executive resigned on 20 November 2023; a A$12 million penalty was later paid over emergency calls, per a 2025 report
- Optus reconfigured its gateway routers to stop large routing changes spreading
- Lesson: test how equipment behaves under extreme inputs, and plan for a full outage

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- Which default settings in your network would you review first?
- What is the plan if every service is down at once?
- How would you test the network against a flood of routing changes?

## Sources

- [Parliament of Australia: Senate report, chapter 2, the Optus network outage](https://www.aph.gov.au/Parliamentary_Business/Committees/Senate/Environment_and_Communications/OptusNetworkOutage/Report/Chapter_2_-_The_Optus_network_outage) (original source, not opened)
- [RNZ: Optus identifies cause of nationwide outage](https://www.rnz.co.nz/news/world/502322/optus-identifies-cause-of-nationwide-outage-says-changes-to-routing-information-after-software-upgrade-to-blame) (search excerpt read)
- [Wikipedia: 2023 Optus outage](https://en.wikipedia.org/wiki/2023_Optus_outage) (search excerpt read)
