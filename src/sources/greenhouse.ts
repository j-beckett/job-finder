// Greenhouse Job Board API (public, no key): https://developers.greenhouse.io/job-board.html
import { getJson } from "../http.js";
import { decodeEntities, extractSalary, htmlToText } from "../text.js";
import type { Company, Job } from "../types.js";

interface GreenhouseJob {
  id: number;
  title: string;
  absolute_url: string;
  location?: { name: string };
  /** HTML, entity-escaped */
  content: string;
}

export async function fetchGreenhouse(company: Company): Promise<Job[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${company.slug}/jobs?content=true`;
  const data = await getJson<{ jobs: GreenhouseJob[] }>(url);

  return data.jobs.map((job) => {
    const description = htmlToText(decodeEntities(job.content ?? ""));
    return {
      id: `greenhouse:${job.id}`,
      title: job.title,
      company: company.name,
      location: job.location?.name ?? "",
      description,
      url: job.absolute_url,
      salary: extractSalary(description),
    };
  });
}
