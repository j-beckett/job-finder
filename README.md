# job-finder

A small TypeScript tool that looks for new remote React/TypeScript jobs every
morning and opens one short digest as a GitHub issue in this repo, which
GitHub then emails to you. It runs free on GitHub Actions, needs no accounts
or secrets, remembers what it has already sent, and only uses official APIs,
public JSON endpoints and RSS feeds. It finds jobs; applying stays manual.

```
5 new remote jobs · Dec 8, 2026

- [ ] Senior Frontend Engineer - Design Systems
      Mercury · Canada OK · $200,700 — $250,900 USD · via We Work Remotely
- [ ] Senior Frontend Developer (React)
      Workleap · Canada OK · $125k–160k CAD/yr · via Himalayas
...
```

Each title links to the job. Tick jobs off as you apply, and close the issue
when you're done with it.

## How it works

```
sources ──> normalise ──> filter + score ──> drop already-seen ──> GitHub issue
(17 feeds)   (Job type)   (config/matching.ts)   (data/seen.json)   (top 15)
```

1. **Fetch** every source in parallel ([src/sources](src/sources)). A source
   that fails is logged and skipped; the rest still run.
2. **Normalise** each posting into one `Job` shape ([src/types.ts](src/types.ts)).
3. **Match** ([src/match.ts](src/match.ts)):
   - the title (or, for general "Software Engineer" titles, the description)
     must mention a role keyword: React, TypeScript, frontend, full stack,
     product/design/UI engineer, design systems
   - drops staff, principal, lead, manager, director, intern and junior titles
   - drops nearshore staffing agencies
   - drops jobs whose listed salary tops out below the minimum
     ($80k USD/yr by default)
   - keeps only remote jobs open to Canada, and labels each one
     **Canada OK**, **Anywhere** or **Unclear: check**. US-only, EU-only,
     on-site and hybrid jobs are dropped.
4. **Score** with keyword weights. A keyword in the title counts double, and
   Canada OK jobs and jobs that list a salary get a small boost.
5. **Send** the top 15 new jobs as one GitHub issue, which mentions you so
   GitHub is sure to notify you. If there's nothing new, no issue is opened.
   Jobs that don't fit roll over to the next day.
6. **Remember** sent jobs in `data/seen.json`, which the workflow commits
   back to the repo. Entries for jobs that are no longer listed are forgotten
   after 30 days.

On the very first run, the top 15 are sent and every current match is marked
as seen, so you don't get weeks of old postings dripping in.

## Sources

| Source | How | Notes |
|---|---|---|
| Company boards | Greenhouse, Lever and Ashby public job board APIs | One request per company, see [config/companies.ts](config/companies.ts) |
| Hacker News "Who is hiring?" | [Algolia HN API](https://hn.algolia.com/api) | Latest monthly thread; top-level posts with REMOTE in the header line |
| [Remotive](https://remotive.com) | Public API | Links to Remotive and credits it, as its terms ask |
| [Remote OK](https://remoteok.com) | Public API | Links to Remote OK and credits it, as its terms ask; no logo |
| [We Work Remotely](https://weworkremotely.com) | Front-end and full-stack RSS feeds | Credited and linked |
| [Himalayas](https://himalayas.app) | Public search API (no key) | Uses the job's `applicationLink` unchanged, and links to Himalayas as the source, as its terms ask |
| [Working Nomads](https://www.workingnomads.com) | Public jobs feed linked from their homepage | Credited and linked |

**Skipped on purpose:**

- **Jobspresso:** its feed URL has a query string, and robots.txt disallows those.
- **JustRemote, DailyRemote:** no API or feed; they would need scraping.
- **Jobgether:** blocks automated requests (403).
- **LinkedIn, Indeed, FlexJobs, Wellfound:** never scraped.

**Companies on an unsupported ATS:** Automattic, Doist and Xapo Bank run
their own careers pages, and CloudLinux uses Workable.

## Setup

1. Create an empty repo on GitHub (no README) and push this one to it.
2. Actions tab → **Daily job digest** → **Run workflow** to test it.

That's all. The workflow uses the token GitHub gives every run, so there are
no secrets to add. The digest appears in the **Issues** tab, and GitHub emails
you about it. Check your notification settings at
<https://github.com/settings/notifications> if the emails don't arrive.

Each run's log (Actions tab → a run → "Find new jobs and open the digest
issue") shows how many jobs each source returned. GitHub also emails you if a
scheduled run fails.

To try it on your own machine (Node 22+):

```sh
npm install
npm run dry-run   # fetches everything and prints the digest; opens and saves nothing
npm test
```

Locally it always runs as a dry run, because there's no GitHub token.

The workflow runs every day at 15:00 UTC (7am Pacific in winter, 8am in summer;
change `cron` in [.github/workflows/daily.yml](.github/workflows/daily.yml)).
GitHub may run scheduled jobs a little late.

## Adding a company

Open the company's careers page and look at where a job's **Apply** link
goes:

| Link looks like | `ats` |
|---|---|
| `boards.greenhouse.io/<slug>` or `job-boards.greenhouse.io/<slug>` | `greenhouse` |
| `jobs.lever.co/<slug>` | `lever` |
| `jobs.ashbyhq.com/<slug>` | `ashby` |

Add a line to [config/companies.ts](config/companies.ts):

```ts
{ name: "Linear", ats: "ashby", slug: "linear" },
```

Then run `npm run dry-run`. If the slug is wrong, that company shows `FAILED - 404`.

## Changing keywords and filters

Everything is in [config/matching.ts](config/matching.ts):

- **`roleKeywords`:** what makes a job match, and each keyword's weight.
  Himalayas is also searched once per keyword name.
- **`bonusKeywords`:** small score nudges (Senior, Next.js, Node).
- **`excludeTitleTerms`:** seniority and role types to drop. Remove `"lead"`
  to see Lead roles.
- **`excludeCompanies`:** agencies to drop, by exact company name.
- **`minSalaryUsd`:** the yearly salary minimum. Set it to `0` to turn it off.
- **`location`:** the words that decide Canada OK, Anywhere, or dropped.
- **`maxJobsPerDigest`:** 15 by default.

Terms match whole words. A term with a capital letter is matched
case-sensitively, so `"US"` doesn't match the word "us" and `"React"` doesn't
match "react quickly". All-lowercase terms match any case.

The dry-run output shows each job's score and why it got that score, e.g.
`(title:Frontend, React, TypeScript, Senior, salary)`. Use it to tune the
weights.

## Project layout

```
config/
  companies.ts     company boards to check
  matching.ts      keywords, weights, filters
src/
  index.ts         the daily run: fetch, match, send, remember
  sources/         one file per source, each returning Job[]
  match.ts         filtering, location labels, scoring
  digest.ts        text and Markdown formatting, opening the issue
  seen.ts          data/seen.json
  text.ts          HTML to text, term matching, salary parsing
  rss.ts           minimal RSS reader
data/seen.json     jobs already sent (committed by the workflow)
```

No runtime dependencies: Node 22's built-in `fetch` does all the HTTP,
including the one call that opens the issue.
