---
id: media-016
title: "Microsoft's news service puts an AI poll about a woman's death next to a Guardian article"
company: "Microsoft (MSN / Microsoft Start)"
industry: Media and entertainment
sector: Media
sub_industry: "News aggregation"
keywords: ["media", "AI-generated polls", "news aggregation", "publisher reputation", "content safety", "sensitive topics"]
region: "Oceania"
country: "Australia"
year: 2023
case_type: production-quality-fix
secondary_case_types: []
initiative_type: ai-automation
outcome: negative
source_type: ["news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# Microsoft's news service puts an AI poll about a woman's death next to a Guardian article

## Problem statement

- Microsoft Start (MSN) shows articles from publishers such as the Guardian, with extra features added by Microsoft
- It added AI-generated polls next to articles

## Initiative

An automated feature with no check on sensitive stories:

- **The poll**: next to a Guardian report on the death of Lilie James, a 21-year-old water polo coach found dead at a Sydney school, an AI poll asked readers whether it was murder, accident or suicide.
- **The fallout**: readers blamed the Guardian and the reporter in the comments.

The Guardian's chief executive wrote to Microsoft's president about reputational damage.

## Impact

- Microsoft removed the poll, switched off all AI-generated polls on news articles, and investigated
- Lesson: keep automated extras away from stories about death, crime and tragedy

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- Which topics should block automated features next to an article?
- Who answers to the publisher when an aggregator's AI adds content?
- How would you test a feature like this before launch?

## Sources

- [Axios: Microsoft launches probe after AI poll on woman's death sparks blowback](https://www.axios.com/2023/10/31/guardian-microsoft-generative-ai-poll-death) (search excerpt read)
- [Futurism: Microsoft runs AI poll next to article about a dead woman](https://futurism.com/microsoft-ai-poll-guardian) (search excerpt read)
- [Windows Central: another AI failure for Microsoft News](https://www.windowscentral.com/microsoft/its-another-ai-failure-for-microsoft-news-as-it-asks-users-to-vote-on-how-a-young-woman-died) (search excerpt read)
