---
id: health-055
title: "Google Flu Trends predicts twice the flu doctors see, and is shut down"
company: "Google"
industry: Healthcare
sector: Health and social care
sub_industry: "Disease surveillance"
keywords: ["healthcare", "big data", "search data", "flu prediction", "model drift", "public health"]
region: "North America"
country: "United States"
year: 2015
case_type: monitoring-and-detection-ai
secondary_case_types: []
initiative_type: analytics-ml
outcome: negative
source_type: ["journal articles", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Google Flu Trends predicts twice the flu doctors see, and is shut down

## Problem statement

- Official US flu figures from the CDC (Centers for Disease Control and Prevention) arrive with a delay
- Google thought flu-related searches could show flu activity faster

## Initiative

A model built on search patterns that kept changing:

- **Google Flu Trends**: estimated the share of doctor visits for flu-like illness from search queries.
- **The miss**: in the 2012 to 2013 season Nature reported that it predicted more than double the doctor visits the CDC measured. A later study found it overestimated flu in most weeks after August 2011.

Sources give 9 or 20 August 2015 for when Google stopped publishing.

## Impact

- Google stopped publishing estimates in August 2015; past estimates stay available
- The case became a well-known warning about big data, in a study called 'The Parable of Google Flu: traps in big data analysis'
- Lesson: check a model against ground truth all the time, because the behaviour it learns from changes

## Case type

**monitoring-and-detection-ai**: AI that watches land, sea, air or weather and warns the people who can act.

## Discussion prompts

- How would you detect that a model's inputs no longer mean what they used to?
- How would you combine fast signals with slow, accurate data?
- When should a public health model be withdrawn?

## Sources

- [Harvard: The Parable of Google Flu: traps in big data analysis](https://gking.harvard.edu/publication/the-parable-of-google-flu-traps-in-big-data-analysis/) (search excerpt read)
- [Nature: When Google got flu wrong](https://www.doi.org/10.1038/494155A) (original source, not opened)
- [Wikipedia: Google Flu Trends](https://en.wikipedia.org/wiki/Google_Flu_Trends) (search excerpt read)
