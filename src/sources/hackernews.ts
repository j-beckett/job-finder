// Hacker News "Who is hiring?" via the free Algolia HN Search API: https://hn.algolia.com/api
import { matching } from "../../config/matching.js";
import { getJson } from "../http.js";
import { extractSalary, findKeywords, hasAnyTerm, htmlToText } from "../text.js";
import type { Job } from "../types.js";

const API = "https://hn.algolia.com/api/v1";

interface HnComment {
  id: number;
  author: string | null;
  text: string | null;
}

/** The newest "Ask HN: Who is hiring?" thread, posted monthly by the whoishiring account. */
async function findLatestThread(): Promise<{ id: string; title: string }> {
  const data = await getJson<{ hits: { objectID: string; title: string }[] }>(
    `${API}/search_by_date?tags=story,author_whoishiring&hitsPerPage=10`,
  );
  const thread = data.hits.find((hit) => hit.title.startsWith("Ask HN: Who is hiring?"));
  if (!thread) throw new Error("Couldn't find a 'Who is hiring?' thread");
  return { id: thread.objectID, title: thread.title };
}

export async function fetchHackerNews(): Promise<Job[]> {
  const thread = await findLatestThread();
  const item = await getJson<{ children: HnComment[] }>(`${API}/items/${thread.id}`);

  // Only top-level comments are job posts; replies are discussion.
  return item.children.flatMap((comment) => {
    const job = comment.text && comment.author ? parseComment(comment.id, comment.text) : null;
    return job ? [job] : [];
  });
}

/**
 * Posts start with a header line by convention:
 *   "Company | Role(s) | REMOTE (US/Canada) | $150k–$190k"
 * We use it for the company, title and location.
 */
export function parseComment(id: number, html: string): Job | null {
  const header = htmlToText(html.split(/<p>/i)[0]);
  if (!/\bremote\b/i.test(header)) return null;

  const segments = header.split("|").map((s) => s.trim()).filter(Boolean);
  const description = htmlToText(html);
  // "Distru ( https://www.distru.com )" -> "Distru"
  const company = (segments[0] ?? "").replace(/\(?\s*https?:\/\/\S+\s*\)?/g, "").trim();

  return {
    id: `hn:${id}`,
    title: pickTitle(segments.slice(1)),
    company: company || "Unknown",
    location: header,
    workplace: "remote",
    description,
    url: `https://news.ycombinator.com/item?id=${id}`,
    salary: extractSalary(description),
    via: "HN Who's Hiring",
  };
}

/** The header segment that looks most like a job title. */
function pickTitle(segments: string[]): string {
  const isRole = (s: string) => hasAnyTerm(s, matching.engineeringTitleTerms);
  const hasKeyword = (s: string) => findKeywords(s, matching.roleKeywords).length > 0;
  const title =
    segments.find((s) => isRole(s) && hasKeyword(s)) ??
    segments.find(isRole) ??
    segments.find(hasKeyword) ??
    "See post";
  return title.length > 80 ? `${title.slice(0, 79)}…` : title;
}
