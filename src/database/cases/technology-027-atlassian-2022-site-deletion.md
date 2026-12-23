---
id: technology-027
title: "An Atlassian clean-up script deletes 883 customer sites, and some wait 14 days to get them back"
company: "Atlassian"
industry: Technology and business services
sector: Technology
sub_industry: "Cloud software"
keywords: ["technology", "cloud outage", "deletion script", "API design", "restore from backup", "incident communication"]
region: "Oceania"
country: "Australia"
year: 2022
case_type: production-quality-fix
secondary_case_types: []
initiative_type: digital-transformation
outcome: negative
source_type: ["company post-incident review", "news"]
evidence: excerpt
sources_retrieved: 2026-12-23
---

# An Atlassian clean-up script deletes 883 customer sites, and some wait 14 days to get them back

## Problem statement

- Atlassian runs Jira and Confluence (tools for tracking work and writing team pages) as cloud services
- Staff needed to delete an old standalone app from customer sites

## Initiative

A script that deleted the wrong thing, and a restore process not built for it:

- **The script**: it used an API that accepted both site and app identifiers and assumed the input was right. It was given site IDs, so on 5 April 2022 it deleted whole sites. Peer review checked which API was called, not what it would delete.
- **The restore**: data sat in stores shared with other customers, so staff had to pull pieces out of backups by hand. Customer contact details were also deleted, so support was hard to reach.

Early updates said about 400 customers; the final review says 775.

## Impact

- 883 sites of 775 customers deleted within 23 minutes; the first restored on 8 April and the last on 18 April 2022
- Atlassian added a severe incident contact form and other changes
- Lesson: make destructive actions confirm what they delete, and rehearse restoring one customer

## Case type

**production-quality-fix**: Finding and fixing quality problems in a live system (wrong answers, low containment, complaints) without major downtime.

## Discussion prompts

- How would you design a delete API so that a wrong ID cannot remove a whole site?
- How would you restore one customer from backups shared with others?
- How would you reach customers if your contact data is gone?

## Sources

- [Atlassian: post-incident review on the April 2022 outage](https://www.atlassian.com/engineering/post-incident-review-april-2022-outage) (search excerpt read)
- [TechTarget: IT pros lambaste Atlassian communication amid cloud outage](https://www.techtarget.com/it-infrastructure/news/252515934/IT-pros-lambaste-Atlassian-communication-amid-cloud-outage) (search excerpt read)
- [The Register: Atlassian Q3 2022](https://www.theregister.com/2022/04/29/atlassian_q3_2022/) (search excerpt read)
