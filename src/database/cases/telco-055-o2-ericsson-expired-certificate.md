---
id: telco-055
title: "An expired certificate in Ericsson software cuts O2's mobile data for a day"
company: "O2 UK (Telefónica) and Ericsson"
industry: Telecommunications
sector: Information and communication
sub_industry: "Mobile networks"
keywords: ["telecommunications", "expired certificate", "core network software", "vendor risk", "outage", "Ofcom"]
region: "Europe"
country: "United Kingdom"
year: 2018
case_type: network-operations-ai
secondary_case_types: []
initiative_type: network-modernization
outcome: negative
source_type: ["regulator decision", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# An expired certificate in Ericsson software cuts O2's mobile data for a day

## Problem statement

- O2 used Ericsson software in its core network to manage mobile connections
- The software contained a security certificate with an end date

## Initiative

A date nobody was tracking:

- **The failure**: at 4:30am on 6 December 2018 a certificate expired in Ericsson's SGSN-MME software (the part of the core network that handles mobile data sessions), and the software stopped working.
- **The spread**: other operators using the same software version, such as SoftBank in Japan, were also hit.

Customer figures vary from 25 million (O2's customers) to an estimate of 32 million including other networks using O2. Not checked: the final compensation amount.

## Impact

- O2's mobile data failed for about a day
- Ericsson apologised; O2 was reported to seek compensation from Ericsson, with figures up to £100 million
- Ofcom, the UK telecom regulator, investigated and later closed its investigation
- Lesson: keep an inventory of certificates and their end dates, including inside vendors' software

## Case type

**network-operations-ai**: Using AI in network operations: fault detection, alarm reduction, energy saving, fraud blocking.

## Discussion prompts

- How would you find every certificate hidden in vendor software?
- What contract terms cover an outage caused by a supplier?
- How would you avoid every site failing at the same moment?

## Sources

- [Ofcom: decision to conclude investigation, O2 network outage](https://www.ofcom.org.uk/siteassets/resources/documents/about-ofcom/bulletins/enforcement-bulletin/all-cases/cw_01235/decision-to-conclude-investigation---o2-network-outage) (original source, not opened)
- [TechCrunch: here's what caused the O2 and SoftBank outages](https://techcrunch.com/2018/12/07/heres-what-caused-yesterdays-o2-and-softbank-outages) (search excerpt read)
- [Telecoms.com: Ericsson facing £100 million damages bill](https://www.telecoms.com/wireless-networking/ericsson-facing-100-million-damages-bill-for-network-outage-report) (search excerpt read)
