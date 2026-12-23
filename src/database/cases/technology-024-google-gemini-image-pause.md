---
id: technology-024
title: "Google pauses Gemini's pictures of people after it gets history wrong"
company: "Google"
industry: Technology and business services
sector: Technology
sub_industry: "Consumer AI"
keywords: ["technology", "image generation", "bias tuning", "historical accuracy", "Gemini", "product pause"]
region: "North America"
country: "United States"
year: 2024
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-assist
outcome: negative
source_type: ["company blog", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Google pauses Gemini's pictures of people after it gets history wrong

## Problem statement

- Image generators can reproduce stereotypes, for example showing only one kind of person for a job
- Google tuned Gemini's image feature to show a range of people

## Initiative

A correction applied where it did not fit:

- **The tuning**: Google said it tuned the feature to avoid harmful results, but the tuning did not account for cases where a range should not be shown.
- **The result**: users posted 'historical' images, such as America's Founding Fathers and German soldiers of the Nazi era, shown as people of colour.

Google's product director for Gemini said historical contexts have more nuance, and that it would tune further.

## Impact

- On 22 February 2024 Google stopped Gemini generating images of people while it worked on an improved version
- Lesson: test safety tuning on edge cases such as historical requests, not only on everyday prompts

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- Which test prompts would have caught this before launch?
- How should a model treat a request about a specific moment in history?
- How would you decide between pausing a feature and patching it live?

## Sources

- [Google: Gemini image generation got it wrong](https://blog.google/products/gemini/gemini-image-generation-issue/) (search excerpt read)
- [CNBC: Google pauses Gemini AI image generator after inaccuracies](https://www.cnbc.com/2024/02/22/google-pauses-gemini-ai-image-generator-after-inaccuracies.html) (search excerpt read)
- [Engadget: Google pauses Gemini's ability to generate people](https://www.engadget.com/google-pauses-geminis-ability-to-generate-people-after-overcorrecting-for-diversity-in-historical-images-220303074.html) (search excerpt read)
