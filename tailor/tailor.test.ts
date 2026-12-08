import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBank, type TailorConfig } from "./bank.js";
import { paragraphText, withText } from "./docx.js";
import { resolveSelection, type Selection } from "./selection.js";

const bank = parseBank(`
# Bullet bank
Notes here are ignored.

## work
### a
group: g1
tags: react, frontend
text: Built the front end in React for the approvals feature

### a-long
group: g1
text: Built the whole front end in React for approvals, end to end

### b
tags: kotlin
text: Wrote Kotlin services

## projects
### p
text: Built a site
`);

const config: TailorConfig = {
  template: "unused",
  summaries: { main: "Summary text." },
  sections: {
    work: { label: "Work", match: "WORK", min: 1, max: 2 },
    projects: { label: "Projects", match: "PROJECTS", min: 1, max: 1 },
  },
  skills: { Frontend: ["React", "TypeScript"] },
};

const selection = (overrides: Partial<Selection> = {}): Selection => ({
  company: "Acme",
  role: "Engineer",
  posting: { required: [], preferred: [], responsibilities: [] },
  summary: "main",
  bullets: { work: [{ id: "a", why: "React" }, { id: "b", why: "Kotlin" }], projects: [{ id: "p", why: "side project" }] },
  skills: { Frontend: ["TypeScript", "React"] },
  gaps: [],
  ...overrides,
});

test("parses the bank", () => {
  assert.deepEqual(bank.map((b) => `${b.section}/${b.id}`), ["work/a", "work/a-long", "work/b", "projects/p"]);
  assert.equal(bank[0].group, "g1");
  assert.deepEqual(bank[0].tags, ["react", "frontend"]);
  assert.throws(() => parseBank("## s\n### x\ntags: a"), /missing its "text:" line/);
  assert.throws(() => parseBank("## s\n### x\ntext: one\n### x\ntext: two"), /used twice/);
});

test("uses bank text word for word", () => {
  const resolved = resolveSelection(selection(), bank, config);
  assert.equal(resolved.sections.work[0].text, "Built the front end in React for the approvals feature");
  assert.deepEqual(resolved.skills.Frontend, ["TypeScript", "React"]);
});

test("allows one same-meaning term swap and records it", () => {
  const withSwap = selection({
    bullets: { work: [{ id: "a", why: "", swap: { from: "front end", to: "frontend" } }], projects: [{ id: "p", why: "" }] },
  });
  const [bullet] = resolveSelection(withSwap, bank, config).sections.work;
  assert.equal(bullet.text, "Built the frontend in React for the approvals feature");
  assert.equal(bullet.original, "Built the front end in React for the approvals feature");
});

test("rejects anything that isn't from the bank or breaks the rules", () => {
  const fails = (s: Selection, pattern: RegExp) => assert.throws(() => resolveSelection(s, bank, config), pattern);

  fails(selection({ bullets: { work: [{ id: "made-up", why: "" }], projects: [{ id: "p", why: "" }] } }), /no bullet "made-up"/);
  fails(selection({ bullets: { work: [{ id: "a", why: "" }, { id: "a-long", why: "" }], projects: [{ id: "p", why: "" }] } }), /same group/);
  fails(selection({ bullets: { work: [], projects: [{ id: "p", why: "" }] } }), /work: 0 bullets chosen, needs 1–2/);
  fails(selection({ bullets: { work: [{ id: "p", why: "" }], projects: [{ id: "p", why: "" }] } }), /belongs to projects/);
  fails(selection({ summary: "other" }), /summary "other"/);
  fails(selection({ skills: { Frontend: ["Angular"] } }), /"Angular" isn't in your Frontend list/);

  const longSwap = { from: "Built the front end", to: "Engineered the entire frontend" };
  fails(selection({ bullets: { work: [{ id: "a", why: "", swap: longSwap }], projects: [{ id: "p", why: "" }] } }), /more than a single term/);
  const missingTerm = { from: "Vue", to: "Vue.js" };
  fails(selection({ bullets: { work: [{ id: "a", why: "", swap: missingTerm }], projects: [{ id: "p", why: "" }] } }), /must appear exactly once/);
});

test("replaces a paragraph's text but keeps its formatting", () => {
  const p =
    '<w:p w:rsidR="1"><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/></w:numPr></w:pPr>' +
    '<w:r><w:rPr><w:sz w:val="20"/></w:rPr><w:t>Old</w:t></w:r><w:r><w:t xml:space="preserve"> text</w:t></w:r></w:p>';
  const updated = withText(p, "R&D <work> for Workday’s team");
  assert.equal(paragraphText(updated), "R&D <work> for Workday’s team");
  assert.match(updated, /^<w:p w:rsidR="1"><w:pPr>.*<\/w:pPr><w:r><w:rPr><w:sz w:val="20"\/><\/w:rPr><w:t xml:space="preserve">R&amp;D &lt;work&gt;/);
});
