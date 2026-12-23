---
id: telco-053
title: "Removing one filter in a Rogers maintenance update takes down its network across Canada"
company: "Rogers Communications"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile and fixed networks"
keywords: ["telecommunications", "network outage", "change management", "routing filter", "overload protection", "CRTC"]
region: "North America"
country: "Canada"
year: 2022
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["regulator-commissioned report", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Removing one filter in a Rogers maintenance update takes down its network across Canada

## Problem statement

- Rogers runs mobile and internet services for millions of Canadians and many businesses
- It was running a maintenance upgrade of its core network

## Initiative

A clean-up change that the review process did not catch:

- **The change**: on 8 July 2022 staff removed a policy filter from the configuration of distribution routers, reportedly to 'clean up' files.
- **The failure**: all routes flooded into the core routers, which crashed within minutes. They had no protection against overload. The change process, which included audits, did not flag the error.

The review for the CRTC (Canada's telecom regulator), by Xona Partners, found no design flaw in the core network architecture. Not checked: the full report.

## Impact

- Outage from 4:58am on 8 July to about 7:00am on 9 July 2022, restored gradually
- The CRTC questioned Rogers and commissioned the review of its network
- Lesson: limit what one change can do, and put overload protection on core equipment

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- How would a change review spot a deleted filter?
- Which limits should stop a router from taking in too many routes?
- How would you roll out a core network change so that one step cannot take everything down?

## Sources

- [CRTC: assessment of Rogers networks following the 8 July 2022 outage, executive summary](https://crtc.gc.ca/eng/publications/reports/xona2024.htm) (original source, not opened)
- [CBC: Rogers blames massive outage on error during network update](https://www.cbc.ca/lite/story/1.6530067) (search excerpt read)
- [MobileSyrup: July 2022 Rogers outage report](https://mobilesyrup.com/2024/07/05/july-2022-rogers-outage-report-crtc/) (search excerpt read)
