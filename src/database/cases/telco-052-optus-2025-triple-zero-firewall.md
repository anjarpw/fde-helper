---
id: telco-052
title: "An Optus firewall upgrade blocks emergency calls for 13 hours, and deaths follow"
company: "Optus"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile networks"
keywords: ["telecommunications", "emergency calls", "firewall upgrade", "change management", "outsourcing", "Nokia"]
region: "Oceania"
country: "Australia"
year: 2025
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["independent review", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# An Optus firewall upgrade blocks emergency calls for 13 hours, and deaths follow

## Problem statement

- Triple zero (000) is Australia's emergency number; mobile networks must connect these calls
- Optus planned 18 firewall upgrades, carried out by its contractor Nokia

## Initiative

A routine change with no check that emergency calls still worked:

- **The upgrade**: 15 upgrades went without incident. For the 16th, on 18 September 2025 at about 12:30am, Optus gave Nokia incorrect instructions. Engineers were missing from the planning meeting.
- **Detection**: emergency calls failed in South Australia, Western Australia, the Northern Territory and part of New South Wales. A customer, not Optus's monitoring, raised the alarm, and authorities were told late.

Reports give 455 to about 600 failed calls, and two to four deaths; a December 2025 review said the errors contributed to two deaths.

## Impact

- Emergency calls failed for about 13 hours until the change was rolled back
- Deaths of people whose calls did not connect; the chief executive apologised for not telling state leaders sooner
- Optus taken to court over the outage
- Lesson: test the most critical service after every change, and monitor it directly

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- What check would you run on emergency calls after each network change?
- How would you write change instructions for a contractor so they cannot be misread?
- Who must be told, and within how many minutes, when emergency calls fail?

## Sources

- [The Register: ten mistakes marred firewall upgrade at Australian telco](https://www.theregister.com/2025/12/19/optus_emergency_outages_cause_report/) (search excerpt read)
- [iTnews: Optus firewall upgrade behind 13-hour Triple Zero outage](https://www.itnews.com.au/news/optus-firewall-upgrade-behind-13-hour-triple-zero-outage-620427) (search excerpt read)
- [RNZ: inquiry into deadly Optus emergency call outage](https://www.rnz.co.nz/news/top/582233/inquiry-into-deadly-optus-emergency-call-outage-found-failures-in-firewall-upgrade) (search excerpt read)
