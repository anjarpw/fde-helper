---
id: environment-008
title: "Hong Kong tests four AI weather models against its own"
company: "Hong Kong Observatory"
industry: Environment
sector: Environment and climate
sub_industry: "Weather and climate services"
keywords: ["environment", "weather forecast", "model comparison", "typhoons", "verification"]
region: "East Asia"
country: "Hong Kong"
year: 2024
case_type: multi-model-orchestration
secondary_case_types: []
initiative_type: analytics-ml
outcome: positive
source_type: ["government publication", "case library"]
evidence: secondary
sources_retrieved: 2026-12-23
---

# Hong Kong tests four AI weather models against its own

## Problem statement

- Forecasters need the path of a typhoon days ahead, but errors grow quickly with time

## Initiative

Several outside models side by side, measured before anyone trusts them:

- **Fengwu, Fuxi, Pangu and AIFS**: four AI weather models made by other organisations. The Observatory has run them in real time since mid-2023.
- **Own physics models**: still run beside them.
- **Verification**: the forecasts of 2024 were compared with the real weather.

Not disclosed, according to the library page: exact differences between the models.

## Impact

- AI models as good as or slightly better than traditional ones for large weather patterns over ten days
- Smaller average errors for typhoon paths
- Limit: the error on day five is still 300 to 400 km

## Case type

**multi-model-orchestration**: Combining several models or agents behind one experience: routing, fallback, cost and latency.

## Discussion prompts

- How would you split the work across models, and why?
- What is the fallback when one model is slow or wrong?
- How do you keep cost and latency within budget as volume grows?

## Sources

- [Hong Kong Observatory: AI models in weather forecasting](https://www.hko.gov.hk/en/education/weather/data-and-technology/00761-Applications-of-Artificial-Intelligence-Models-in-Weather-Forecasting.html) (original source, not opened)
- [Blits.ai library: AI weather forecasting](https://www.blits.ai/ai-use-cases/ai-numerical-weather-forecasting) (read; the figures above come from this page)
