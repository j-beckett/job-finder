# job-finder

A small TypeScript tool that looks for new remote React/TypeScript jobs every
Monday and opens one short digest as a GitHub issue in this repo, which
GitHub then emails to you. It runs free on GitHub Actions, needs no accounts
or secrets, remembers what it has already sent, and only uses official APIs,
public JSON endpoints and RSS feeds. It finds jobs and
prepares applications; you always press submit yourself.

```
5 new remote jobs · Dec 8, 2026

- Senior Frontend Engineer - Design Systems
  Mercury · Canada OK · $200,700 — $250,900 USD · via We Work Remotely
  [ ] Interested
  [ ] Quick apply
- Senior Frontend Developer (React)
  Workleap · Canada OK · $125k–160k CAD/yr · via Himalayas
  [ ] Interested
  [ ] Quick apply
...
```

Each title links to the job. Tick a box to queue the job for
[`/apply`](#preparing-applications-apply), and close the issue when you're done
with it.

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
   Jobs that don't fit roll over to the next digest.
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
2. Actions tab → **Weekly job digest** → **Run workflow** to test it.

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

The workflow runs every Monday at 15:00 UTC (7am Pacific in winter, 8am in summer;
change `cron` in [.github/workflows/digest.yml](.github/workflows/digest.yml)).
GitHub may run scheduled jobs a little late.

## Tailoring your résumé to a job: `/tailor`

Each job in the digest issue has a command like
`/tailor https://...`. Paste it into Claude Code, opened in this folder, and
it builds a résumé for that job. It only runs when you ask: no API key, and
nothing extra on the scheduled run.

**Tailor, don't rewrite.** Your bullet bank is the only source of résumé
content. `/tailor` chooses which bullets go in and in what order, picks a
summary and orders your skills, and the build script copies the bullet text
from the bank. The script rejects anything that breaks the rules:

- bullets that aren't in the bank
- two wordings of the same work
- the wrong number of bullets for a section
- skills you haven't listed

The one allowed edit is swapping a single term for the posting's wording when
it means the same thing, such as "front end" to "frontend". Every swap is
listed in the notes.

For each job it writes `output/<company>-<role>/`:

- `<company>-<role>.docx` and `.pdf`: your résumé, in your own layout
- `notes.md`: what the posting asks for, which bullets were picked and why,
  any swaps, and a **gap report** of requirements no bullet covers. Gaps are
  never filled in for you; write a bullet yourself and add it to the bank.
- `selection.json`: the choices, which you can edit and rebuild with
  `npm run tailor:build -- output/<folder>/selection.json`

### Setup

Your résumé content stays on your computer: `private/` and `output/` are
git-ignored, so none of it reaches this public repo.

| File | What it is |
|---|---|
| `private/bullet-bank.md` | Every bullet, word for word, under `## section` headings, each with an `### id`, an optional `group:` (different wordings of the same work) and `tags:` |
| `private/tailor-config.json` | Summary options, how many bullets each section takes, and your skills by category |
| `private/template.docx` | Your résumé with placeholders, made by `npm run tailor:template -- "<your résumé.docx>"` |

To add a bullet, add an entry to the bank:

```md
### wd-new-thing
group: optional-group-name
tags: react, testing
text: The bullet exactly as it should appear
```

If you change your résumé's design in Word, run `npm run tailor:template`
again on the new file. PDFs are made with Microsoft Word, so this part needs
Windows with Word installed.

## Preparing applications: `/apply`

Tick a box under a job in the digest issue, then run `/apply` in Claude Code:

- **Quick apply:** builds the tailored résumé and an application packet with no
  questions asked.
- **Interested:** does the same, then stops so you can review the bullets, gaps
  and cover note before moving on. If both boxes are ticked, this one wins.

The packet is `output/<company>-<role>/packet.md`: the apply link, answers to
common form questions, and a short cover note based only on your résumé.
`/apply` never submits anything. You check the form and press submit.

Your standard answers live in `private/apply-answers.md` (local only). Anything
left as `TODO` there is marked for you to answer, never guessed.

`npm run apply:queue` prints the queue. It reads every open digest issue and
skips jobs that already have a packet; delete the packet to queue one again.
Ticks are visible to anyone who can see the repo.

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
  index.ts         the scheduled run: fetch, match, send, remember
  sources/         one file per source, each returning Job[]
  match.ts         filtering, location labels, scoring
  digest.ts        text and Markdown formatting, opening the issue
  queue.ts         reads ticked jobs back from the issues, for /apply
  seen.ts          data/seen.json
  text.ts          HTML to text, term matching, salary parsing
  rss.ts           minimal RSS reader
data/seen.json     jobs already sent (committed by the workflow)
tailor/            /tailor: bank parsing, rule checks, Word template filling, PDF
.claude/commands/tailor.md   the /tailor command's instructions
.claude/commands/apply.md    the /apply command's instructions
```

The scheduled run has no runtime dependencies: Node 22's built-in `fetch` does
all the HTTP, including the one call that opens the issue. `/tailor` uses
`jszip` to edit the Word file.
