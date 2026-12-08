---
description: Tailor my résumé to one job posting, using only bullets from my bullet bank
argument-hint: <job URL, or paste the job description>
---

Tailor my résumé to this posting: $ARGUMENTS

Tailor, don't rewrite. `private/bullet-bank.md` is the only source of résumé
bullets. You choose which bullets go in and in what order; the build script
copies their text from the bank, so you never write bullet text yourself.

## 1. Read the inputs

- `private/bullet-bank.md`: every bullet, by section, with `group` and `tags`.
- `private/tailor-config.json`: the summary options, how many bullets each
  section takes (`min`–`max`), and the skills I have, by category.
- The posting. If the argument is a URL, fetch it. If the page is empty,
  needs JavaScript or a login, or you can't fetch it, stop and ask me to paste
  the job description. Don't guess what it says.

If `private/` is missing, stop and tell me to run the setup in the README.

## 2. Analyse the posting

List its required skills, preferred skills, seniority and main
responsibilities, in the posting's own words.

## 3. Choose

- **Summary:** pick the key in `summaries` that fits the posting best.
- **Bullets:** for each section, pick between `min` and `max` bullets from that
  section of the bank, ordered most relevant first:
  - At most one bullet per `group`. Bullets in a group are different wordings
    of the same work.
  - Don't pick two bullets that describe the same work, even if they aren't
    grouped.
  - Prefer bullets that prove a requirement with a result or a number.
  - Aim for one page. Use the lower counts unless the extra bullets are clearly
    relevant.
- **Skills:** for every category in `skills`, list the skills to show. Put the
  posting's keywords that I actually have first. Leave out skills that don't
  help for this job, but keep at least one per category. Only use skills from
  the config, spelled exactly as there.
- **Swaps (rare):** you may swap one term in a bullet for the posting's exact
  wording when it means the same thing, e.g. "front end" to "frontend", or
  "Postgres" to "PostgreSQL". At most one swap per bullet, at most three words
  on each side. Never use a swap to add a skill, change a claim or reword a
  sentence.
- **Gaps:** list every requirement no bullet covers, with a short note on how
  close the bank gets. Never write a new bullet to fill a gap.

## 4. Write the selection

Make a folder `output/<company>-<role>/`, lowercase with hyphens (e.g.
`output/talenttekpro-senior-full-stack-engineer/`), and write `selection.json`
in it:

```json
{
  "company": "TalentTekPro",
  "role": "Senior Full Stack Engineer",
  "url": "https://...",
  "posting": {
    "seniority": "Senior, 5+ years",
    "required": ["..."],
    "preferred": ["..."],
    "responsibilities": ["..."]
  },
  "summary": "fullstack",
  "summaryWhy": "one sentence",
  "bullets": {
    "workday": [
      { "id": "wd-approvals", "why": "which requirement this proves" },
      { "id": "wd-canvas-kit-v14", "why": "...", "swap": { "from": "front end", "to": "frontend" } }
    ],
    "cgi": [], "rfdm": [], "axys": [], "projects": []
  },
  "skills": { "Frontend Development": ["React", "TypeScript"] },
  "gaps": [{ "requirement": "GraphQL", "note": "not in the bank" }]
}
```

## 5. Build

Run `npm run tailor:build -- output/<folder>/selection.json`.

- If it reports problems, fix the selection and run it again.
- It prints `PAGES: n`. If n is 2, see whether dropping your least relevant
  picks (staying within each section's `min`) gets it to 1 page, and rebuild.
  If it's more than 2, cut until it's 2 at most.

## 6. Report

Tell me in a few lines:

- **Files:** the paths of the PDF and `notes.md`.
- **Fit:** how well I match, and the top 3 bullets for this job.
- **Swaps:** every swap you made.
- **Gaps:** the gap report.

Don't apply to the job or contact anyone.
