import assert from "node:assert/strict";
import { test } from "node:test";
import { formatAsMarkdown } from "./digest.js";
import { parseTicked } from "./queue.js";
import type { MatchedJob } from "./types.js";

const job = (title: string, url: string): MatchedJob => ({
  id: url, title, url, company: "Acme", location: "Remote", description: "", label: "Canada OK", score: 1, reasons: [],
});

const body = formatAsMarkdown(
  [job("Senior [React] Dev", "https://a.example/1"), job("UI Engineer", "https://b.example/x_(y)?utm_source=api"), job("Skipped", "https://c.example/3")],
  2,
);

/** Ticks the nth checkbox, the way GitHub does. */
const tick = (markdown: string, ...boxes: number[]) => {
  let n = 0;
  return markdown.replace(/\[ \]/g, (box) => (boxes.includes(++n) ? "[x]" : box));
};

test("reads ticked jobs back from the digest", () => {
  assert.deepEqual(parseTicked(body), []);
  assert.deepEqual(parseTicked(tick(body, 1, 4)), [
    { mode: "interested", title: "Senior [React] Dev", url: "https://a.example/1" },
    { mode: "quick", title: "UI Engineer", url: "https://b.example/x_(y)?utm_source=api" },
  ]);
  assert.equal(parseTicked(tick(body, 1, 2).replace(/\n/g, "\r\n"))[0]?.mode, "interested");
});

test("ignores the old one-checkbox digests", () => {
  assert.deepEqual(parseTicked("- [x] **[Dev](https://a.example/1)**  \n  Acme"), []);
});
