---
id: environment-007
title: "Germany's weather service builds its own AI forecast model"
company: "Deutscher Wetterdienst (DWD)"
industry: Environment
sector: Environment and climate
sub_industry: "Weather and climate services"
keywords: ["environment", "weather forecast", "in-house AI", "model evaluation", "open publication"]
region: "Europe"
country: "Germany"
year: 2026
case_type: monitoring-and-detection-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: positive
source_type: ["technical paper", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Germany's weather service builds its own AI forecast model

## Problem statement

- Classic forecasts need a supercomputer, and every extra forecast costs more computing time

## Initiative

An in-house model with a careful start:

- **AICON**: a global AI weather model with a detail of 13 km. The weather service trained it on data from its own physics model, ICON.
- **Two-step launch**: technical use from September 2025, full use from March 2026.

Not checked: the effect on public weather warnings.

## Impact

- Error at higher air levels at least 20% lower than the physics model, measured against analysed weather data
- Limit: measured against real observations the gain was about 10% at some levels, and the result was worse in places

## Case type

**monitoring-and-detection-ai**: AI that watches land, sea, air or weather and warns the people who can act.

## Discussion prompts

- Who receives the alert, and what can they do in the first hour?
- How do you measure false alarms and missed events?
- How would you prove that the alerts changed the outcome?

## Sources

- [DWD technical paper on AICON](https://arxiv.org/pdf/2608.24651) (original source, not opened)
- [Blits.ai library: AI weather forecasting](https://www.blits.ai/ai-use-cases/ai-numerical-weather-forecasting) (read; the figures above come from this page)
