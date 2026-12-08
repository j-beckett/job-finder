// We Work Remotely public RSS feeds, one per category (linked from their site).
// We credit WWR on each line and link to the job on weworkremotely.com.
import { getText } from "../http.js";
import { parseRssItems } from "../rss.js";
import { extractSalary, htmlToText } from "../text.js";
import type { Job } from "../types.js";

const FEEDS = [
  "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
  "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
];

export async function fetchWeWorkRemotely(): Promise<Job[]> {
  const feeds = await Promise.all(FEEDS.map(getText));

  return feeds.flatMap(parseRssItems).map((item) => {
    // Titles look like "Company: Job title"
    const [company, ...rest] = item.title.split(": ");
    const description = htmlToText(item.description ?? "");
    // WWR uses "Anywhere in the World" as a default, so also read the
    // "Headquarters:" line, which often says e.g. "Remote - United States".
    const headquarters = (item.description ?? "").match(/Headquarters:\s*<\/strong>\s*([^<]+)/)?.[1].trim();
    const anywhere = item.region === "Anywhere in the World";

    return {
      id: `wwr:${item.guid || item.link}`,
      title: rest.join(": ") || item.title,
      company: rest.length ? company : "Unknown",
      location: [item.region, item.country, anywhere && headquarters].filter(Boolean).join("; "),
      workplace: "remote",
      description,
      url: item.link.split("?")[0], // drop utm_* tracking params to keep the digest short
      salary: extractSalary(description),
      via: "We Work Remotely",
    };
  });
}
