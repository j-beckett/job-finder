// Lever Postings API (public, no key): https://github.com/lever/postings-api
import { getJson } from "../http.js";
import { extractSalary, formatSalaryRange, htmlToText } from "../text.js";
import type { Company, Job } from "../types.js";

interface LeverJob {
  id: string;
  text: string;
  hostedUrl: string;
  workplaceType?: "remote" | "hybrid" | "on-site" | "unspecified";
  categories: { location?: string; allLocations?: string[] };
  descriptionPlain?: string;
  additionalPlain?: string;
  lists?: { text: string; content: string }[];
  salaryRange?: { min: number; max: number; currency: string; interval: string };
}

const WORKPLACE = { remote: "remote", hybrid: "hybrid", "on-site": "onsite" } as const;

export async function fetchLever(company: Company): Promise<Job[]> {
  const jobs = await getJson<LeverJob[]>(`https://api.lever.co/v0/postings/${company.slug}?mode=json`);

  return jobs.map((job) => {
    const lists = (job.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`);
    const description = [job.descriptionPlain, ...lists, job.additionalPlain].filter(Boolean).join("\n");
    const locations = job.categories.allLocations ?? [job.categories.location ?? ""];
    const range = job.salaryRange;

    return {
      id: `lever:${job.id}`,
      title: job.text,
      company: company.name,
      location: locations.join("; "),
      workplace: job.workplaceType && job.workplaceType !== "unspecified" ? WORKPLACE[job.workplaceType] : undefined,
      description,
      url: job.hostedUrl,
      salary: range ? formatSalaryRange(range.min, range.max, range.currency, range.interval) : extractSalary(description),
    };
  });
}
