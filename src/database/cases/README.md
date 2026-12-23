# Case database

Real, sourced case studies for FDE and product practice. Each file is one case: a problem with data points, the initiative taken, and the measured impact, with a link for every figure.

Files are named `<industry>-<nnn>-<slug>.md`. Telecommunications uses the prefix `telco`; banking, insurance, payments and lending use `banking`; electricity, gas, oil and charging use `energy`; hospitals, clinics and public health use `health`; water, waste, nature, air and weather use `environment`; public services, tax, benefits and city government use `government`; schools, universities, tutoring and exams use `education`; advertising, selling and bids use `marketing`; hotels, restaurants, airlines, airports and destinations use `hospitality`. Other prefixes: `legal`, `manufacturing`, `construction` (with property), `pharma`, `hr`, `logistics`, `retail`, `media`, `mining`, `agriculture` and `technology` (with business services). Files with the keyword `short case` come from a list with one or two lines for each company, so they have little detail.

## Frontmatter

| Field | Meaning |
| --- | --- |
| `id` | Unique case id, such as `telco-001` |
| `title` | One-line summary |
| `company` | Operator or business unit |
| `industry`, `sector`, `sub_industry` | Industry metadata |
| `keywords` | Search terms |
| `region`, `country` | Where the case took place |
| `year` | Year of launch or reported result; `null` when the source does not say |
| `case_type` | Main case pattern (see below) |
| `secondary_case_types` | Other patterns that apply |
| `initiative_type` | `ai-automation`, `ai-assist`, `ai-network`, `analytics-ml`, `digital-transformation`, `network-modernization`, `business-model`, `org-transformation` |
| `outcome` | `positive`, `mixed` (gains with a documented downside or reversal), `in-progress` (targets only), `negative` (failed, stopped or caused harm; kept for the lessons) |
| `source_type` | Kind of evidence, such as company press release, vendor case study, news, peer-reviewed study |
| `evidence` | How the figures were read (files from `banking-001` on): `opened` = original source opened; `secondary` = read in a case library that links to the original; `excerpt` = search excerpt only |
| `sources_retrieved` | Date the sources were read |

## Case types

The first five follow the case patterns used in FDE interview prep (based on public material about Wonderful's forward-deployed engineer loop). The last ten cover cases outside that list.

| `case_type` | Pattern |
| --- | --- |
| `inbound-support-agent` | Standing up a voice or chat agent, or agent assist, on an inbound support channel |
| `first-process-selection` | Choosing which process or journey to automate or fix first |
| `localized-agent` | Building an agent for a specific language mix or local regulation |
| `multi-model-orchestration` | Combining several models or agents: routing, fallback, cost, latency |
| `production-quality-fix` | Fixing quality problems in a live system without major downtime |
| `network-operations-ai` | AI in telecom networks, power grids, water networks and energy or cooling plants: faults, alarms, maintenance, energy, fraud |
| `risk-and-credit-ai` | AI in risk decisions: fraud, money laundering, identity checks and lending |
| `clinical-decision-ai` | AI that helps clinicians detect or judge: screening, early warning, triage of scans and patients |
| `monitoring-and-detection-ai` | AI that watches land, sea, air or weather and warns the people who can act |
| `learning-and-assessment-ai` | AI that teaches, helps a teacher or tutor, or marks student work |
| `student-selection-ai` | Using AI to rank or select students: early warning, admissions and calculated grades |
| `marketing-and-sales-growth` | Growing sales with better targeting, content, offers or measurement, with or without AI |
| `operations-planning-ai` | AI that plans staff, food, gates, routes or stock, so that less is wasted and less is late |
| `factory-and-site-ai` | AI in factories, mines and building sites: machine care, quality checks, self-driving machines and progress |
| `business-transformation` | Non-AI or broader change: business model, pricing, organization, digital |

## Evidence rules

- Every figure comes from a linked source; wording is paraphrased.
- Figures a source does not publish are marked "not disclosed" rather than estimated.
- Vendor and partner case studies are self-reported; such files carry a note.

## Writing rules

- Explain every product, programme, assistant or vendor name where it first appears: what it does, and for whom. "Scaled the Frag Magenta assistant" tells the reader nothing; "Frag Magenta, Telekom's customer service chatbot" does.
- Spell out abbreviations on first use, such as RAN (radio access network).
- When the source does not say what something does, write "not disclosed" instead of guessing.
- When the original source was not opened, write "not checked" for the gaps, because the source may have the answer.
