---
id: hr-007
title: "Amazon stops an AI that preferred men"
company: "Amazon (CV ranking tool)"
industry: Hiring and work
sector: Human resources
sub_industry: "Company hiring"
keywords: ["hiring and work", "bias", "old data", "stopped project", "fairness"]
region: "North America"
country: "United States"
year: 2018
case_type: production-quality-fix
secondary_case_types: []
initiative_type: analytics-ml
outcome: negative
source_type: ["incident database", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Amazon stops an AI that preferred men

## Problem statement

- The pages read do not describe the situation before the launch

## Initiative

A model that copied the past:

- **CV ranking**: a test tool gave points to applicants.
- **Problem**: reports said that it gave women lower scores.
- **End**: Amazon stopped the project.

Not checked: how long it was used and for how many people. The page gives no year; 2018 is from general knowledge.

## Impact

- 0 use today: the tool was stopped

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you find which slice of traffic causes the quality problem?
- How do you fix it without taking the live system down?
- What guardrail or metric stops the problem from coming back?

## Sources

- [AI Incident Database: incident 37](https://incidentdatabase.ai/cite/37/) (original source, not opened)
- [Blits.ai library: recruitment](https://www.blits.ai/ai-use-cases/recruitment-screening-and-interview-scheduling) (read; the figures above come from this page)
