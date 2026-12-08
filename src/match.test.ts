import assert from "node:assert/strict";
import { test } from "node:test";
import { classifyLocation, matchJob } from "./match.js";
import { parseRssItems } from "./rss.js";
import { parseComment } from "./sources/hackernews.js";
import { extractSalary, parseAnnualSalaryUsd } from "./text.js";
import type { Job } from "./types.js";

const label = (location: string, workplace?: Job["workplace"]) => classifyLocation({ location, workplace });

test("location labels", () => {
  assert.equal(label("Remote, Canada; Remote, United States"), "Canada OK");
  assert.equal(label("Remote, AMER"), "Canada OK");
  assert.equal(label("REMOTE (US or Canada)"), "Canada OK");
  assert.equal(label("Worldwide", "remote"), "Anywhere");
  assert.equal(label("Home based - Worldwide"), "Anywhere");
  assert.equal(label("Remote"), "Unclear: check");
  assert.equal(label("Remote - anywhere in the US"), "Unclear: check");
});

test("drops US-only, EU-only, on-site and hybrid", () => {
  assert.equal(label("USA", "remote"), null);
  assert.equal(label("Remote, United States"), null);
  assert.equal(label("Remote, EMEA"), null);
  assert.equal(label("San Francisco, CA"), null);
  assert.equal(label("Remote", "hybrid"), null);
});

const job = (overrides: Partial<Job>): Job => ({
  id: "test:1",
  title: "Senior Frontend Engineer",
  company: "Acme",
  location: "Remote, Canada",
  description: "We use React and TypeScript.",
  url: "https://example.com",
  ...overrides,
});

test("matches and scores a good fit", () => {
  const result = matchJob(job({}));
  assert.ok(result);
  assert.equal(result.label, "Canada OK");
  assert.deepEqual(result.reasons, ["title:Frontend", "React", "TypeScript", "Senior"]);
});

test("excludes seniority, agencies and off-target titles", () => {
  assert.equal(matchJob(job({ title: "Staff Frontend Engineer" })), null);
  assert.equal(matchJob(job({ title: "Frontend Lead" })), null);
  assert.equal(matchJob(job({ title: "Engineering Manager, Frontend" })), null);
  assert.equal(matchJob(job({ company: "BairesDev" })), null);
  assert.equal(matchJob(job({ title: "Senior Backend Engineer" })), null);
});

test("description match counts for general engineering titles only", () => {
  assert.ok(matchJob(job({ title: "Software Engineer" })));
  assert.equal(matchJob(job({ title: "Account Executive" })), null);
  assert.equal(matchJob(job({ title: "Software Engineer", description: "Reacts quickly to change." })), null);
});

test("parses an HN header", () => {
  const parsed = parseComment(
    1,
    "Acme | Senior Full-Stack Engineer (React, Node) | REMOTE (Canada) | $150k - $180k<p>We build things.",
  );
  assert.ok(parsed);
  assert.equal(parsed.company, "Acme");
  assert.equal(parsed.title, "Senior Full-Stack Engineer (React, Node)");
  assert.equal(parsed.salary, "$150k - $180k");
  assert.equal(parseComment(2, "Acme | Engineer | ONSITE Berlin<p>..."), null);
});

test("converts salaries to yearly USD", () => {
  const rates = { CAD: 0.72, EUR: 1.08, GBP: 1.27 };
  assert.equal(parseAnnualSalaryUsd("$115,200 — $194,400 USD", rates), 194400);
  assert.equal(parseAnnualSalaryUsd("$3.5k–$5k/month", rates), 60000);
  assert.equal(parseAnnualSalaryUsd("$100K–$120K CAD", rates), 86400);
  assert.equal(parseAnnualSalaryUsd("$60 - $75/hr", rates), 150000);
  assert.equal(parseAnnualSalaryUsd("€70.000 to €90.000", rates), 97200);
  assert.equal(parseAnnualSalaryUsd("$150K – $190K • 0.1% – 0.5%", rates), 190000);
  assert.equal(parseAnnualSalaryUsd("Competitive", rates), undefined);
});

test("drops jobs paying below the minimum, keeps jobs with no salary", () => {
  assert.equal(matchJob(job({ salary: "$57K - $67K" })), null);
  assert.ok(matchJob(job({ salary: "$120k - $160k" })));
  assert.ok(matchJob(job({ salary: undefined })));
});

test("parses RSS items", () => {
  const xml = `<rss><channel><item>
    <title>Acme: Senior React Developer</title>
    <region>North America Only</region>
    <description>&lt;p&gt;We use &lt;b&gt;React&lt;/b&gt;&lt;/p&gt;</description>
    <link>https://example.com/1</link>
  </item><item><title><![CDATA[Beta & Co: Engineer]]></title></item></channel></rss>`;
  const items = parseRssItems(xml);
  assert.equal(items.length, 2);
  assert.equal(items[0].region, "North America Only");
  assert.equal(items[0].description, "<p>We use <b>React</b></p>");
  assert.equal(items[1].title, "Beta & Co: Engineer");
});

test("extracts salary ranges", () => {
  assert.equal(extractSalary("Pay: $140,000 - $180,000 USD per year."), "$140,000 - $180,000 USD per year");
  assert.equal(extractSalary("CA$120k–150k"), "CA$120k–150k");
  assert.equal(extractSalary("We have 10 - 20 people"), undefined);
});
