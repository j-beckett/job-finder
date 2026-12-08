// Remote OK public API: https://remoteok.com/api
// Terms: link back to the job's Remote OK URL and mention Remote OK as the
// source. We do both. (Their logo needs written permission, so we don't use it.)
import { getJson } from "../http.js";
import { extractSalary, formatSalaryRange, htmlToText } from "../text.js";
import type { Job } from "../types.js";

interface RemoteOkJob {
  id?: string;
  position?: string;
  company: string;
  location: string;
  description: string;
  url: string;
  salary_min?: number;
  salary_max?: number;
}

export async function fetchRemoteOk(): Promise<Job[]> {
  const data = await getJson<RemoteOkJob[]>("https://remoteok.com/api");

  return data
    .filter((job) => job.id && job.position) // the first entry is the legal notice
    .map((job) => {
      const description = htmlToText(job.description ?? "");
      const hasSalary = (job.salary_max ?? 0) > 0;
      return {
        id: `remoteok:${job.id}`,
        title: job.position!,
        company: job.company,
        location: job.location ?? "",
        workplace: "remote",
        description,
        url: job.url,
        salary: hasSalary
          ? formatSalaryRange(job.salary_min || job.salary_max!, job.salary_max!, "USD", "year")
          : extractSalary(description),
        via: "Remote OK",
      };
    });
}
