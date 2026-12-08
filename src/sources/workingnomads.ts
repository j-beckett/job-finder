// Working Nomads public jobs feed, linked from their homepage:
// https://www.workingnomads.com/api/exposed_jobs/
// No stated terms; we credit them and link to the job on their site.
import { getJson } from "../http.js";
import { extractSalary, htmlToText } from "../text.js";
import type { Job } from "../types.js";

interface WorkingNomadsJob {
  url: string;
  title: string;
  description: string;
  company_name: string;
  location: string;
}

export async function fetchWorkingNomads(): Promise<Job[]> {
  const data = await getJson<WorkingNomadsJob[]>("https://www.workingnomads.com/api/exposed_jobs/");

  return data.map((job) => {
    const description = htmlToText(job.description ?? "");
    return {
      id: `workingnomads:${job.url}`,
      title: job.title,
      company: job.company_name,
      location: job.location ?? "",
      workplace: "remote",
      description,
      url: job.url,
      salary: extractSalary(description),
      via: "Working Nomads",
    };
  });
}
