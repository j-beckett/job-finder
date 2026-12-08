// Remotive public API: https://remotive.com/api-documentation
// Terms: link back to the Remotive job URL and credit Remotive as the source.
// We do both: the digest links to remotive.com and each line says "via Remotive".
import { getJson } from "../http.js";
import { extractSalary, htmlToText } from "../text.js";
import type { Job } from "../types.js";

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  candidate_required_location: string;
  salary: string;
  description: string;
}

export async function fetchRemotive(): Promise<Job[]> {
  const data = await getJson<{ jobs: RemotiveJob[] }>("https://remotive.com/api/remote-jobs?category=software-dev");

  return data.jobs.map((job) => {
    const description = htmlToText(job.description);
    return {
      id: `remotive:${job.id}`,
      title: job.title,
      company: job.company_name,
      location: job.candidate_required_location,
      workplace: "remote",
      description,
      url: job.url,
      salary: job.salary.trim() || extractSalary(description),
      via: "Remotive",
    };
  });
}
