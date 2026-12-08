// Himalayas public jobs API (no key needed): https://himalayas.app/api
// Terms: use the job's applicationLink unchanged for applying, and show a
// visible link to Himalayas as the source. The digest's main link is the
// applicationLink and "via Himalayas" links to the job on himalayas.app.
import { matching } from "../../config/matching.js";
import { getJson } from "../http.js";
import { formatSalaryRange, htmlToText } from "../text.js";
import type { Job } from "../types.js";

interface HimalayasJob {
  guid: string;
  title: string;
  companyName: string;
  locationRestrictions: string[];
  description?: string;
  excerpt?: string;
  applicationLink: string;
  minSalary: number | null;
  maxSalary: number | null;
  currency: string;
  salaryPeriod: string;
}

/**
 * One search per role keyword ("react", "typescript", ...), newest first,
 * limited to jobs open to Canada (which includes worldwide ones).
 */
export async function fetchHimalayas(): Promise<Job[]> {
  const jobs = new Map<string, Job>();

  // One at a time, to stay well inside the keyless rate limit.
  for (const keyword of matching.roleKeywords) {
    const params = new URLSearchParams({ q: keyword.name.toLowerCase(), country: "Canada", sort: "recent" });
    const data = await getJson<{ jobs: HimalayasJob[] }>(`https://himalayas.app/jobs/api/search?${params}`);

    for (const job of data.jobs) {
      const min = job.minSalary ?? job.maxSalary;
      const max = job.maxSalary ?? job.minSalary;
      jobs.set(job.guid, {
        id: `himalayas:${job.guid}`,
        title: job.title,
        company: job.companyName,
        location: job.locationRestrictions.length ? job.locationRestrictions.join("; ") : "Worldwide",
        workplace: "remote",
        description: htmlToText(job.description ?? job.excerpt ?? ""),
        url: job.applicationLink,
        salary: min && max ? formatSalaryRange(min, max, job.currency, job.salaryPeriod) : undefined,
        via: "Himalayas",
        viaUrl: job.guid,
      });
    }
  }
  return [...jobs.values()];
}
