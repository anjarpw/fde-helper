---
id: manufacturing-029
title: "A US House inquiry finds Boeing's MCAS flight software relied on one sensor"
company: "Boeing"
industry: Manufacturing
sector: Industry
sub_industry: "Aircraft manufacturing"
keywords: ["manufacturing", "MCAS", "flight control software", "single point of failure", "sensor redundancy", "regulatory oversight"]
region: "North America"
country: "United States"
year: 2020
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-automation
outcome: negative
source_type: ["congressional report", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# A US House inquiry finds Boeing's MCAS flight software relied on one sensor

## Problem statement

- MCAS is automatic flight control software on the 737 MAX that can move the plane's nose
- Two 737 MAX planes crashed, and in both a failed sensor triggered MCAS

## Initiative

Automation that trusted a single sensor:

- **The design**: MCAS worked from one angle-of-attack sensor, which measures the plane's pitch, and could activate repeatedly. Boeing did not disclose that it relied on one sensor.
- **The findings**: the House Transportation Committee's September 2020 report said the crashes came from a series of technical and organisational failures at Boeing and the FAA.

The report was by the committee's Democratic majority; Republicans did not endorse it.

## Impact

- The FAA required MCAS to use data from two sensors before the 737 MAX could fly again
- Lesson: automation that can override people must not rely on a single input, and its behaviour must be disclosed

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How many independent inputs should safety automation use?
- What should pilots or operators be told about automation?
- How would you test automation for a sensor failure?

## Sources

- [NPR: congressional inquiry faults Boeing and FAA failures](https://www.npr.org/2020/09/16/913426448/congressional-inquiry-faults-boeing-and-faa-failures-for-deadly-737-max-plane-cr) (search excerpt read)
- [House Transportation Committee: final Boeing 737 MAX report](https://democrats-transportation.house.gov/imo/media/doc/final_boeing_737_max_report.pdf) (search excerpt read)
- [Chicago Sun-Times: House panel slams Boeing, FAA](https://chicago.suntimes.com/business/2020/9/16/21439771/house-committee-boeing-faa-737-max-crashes-reform) (search excerpt read)
