// Ashby public job board API (no key): https://developers.ashbyhq.com/docs/public-job-posting-api
import { getJson } from "../http.js";
import { extractSalary } from "../text.js";
import type { Company, Job } from "../types.js";

interface AshbyJob {
  id: string;
  title: string;
  location: string;
  secondaryLocations?: ({ location: string } | string)[];
  isListed?: boolean;
  isRemote?: boolean;
  workplaceType?: "Remote" | "Hybrid" | "OnSite";
  jobUrl: string;
  descriptionPlain?: string;
  compensation?: {
    compensationTierSummary?: string | null;
    scrapeableCompensationSalarySummary?: string | null;
  };
}

const WORKPLACE = { Remote: "remote", Hybrid: "hybrid", OnSite: "onsite" } as const;

export async function fetchAshby(company: Company): Promise<Job[]> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${company.slug}?includeCompensation=true`;
  const data = await getJson<{ jobs: AshbyJob[] }>(url);

  return data.jobs
    .filter((job) => job.isListed !== false)
    .map((job) => {
      const secondary = (job.secondaryLocations ?? []).map((l) => (typeof l === "string" ? l : l.location));
      const description = job.descriptionPlain ?? "";
      const pay = job.compensation;

      return {
        id: `ashby:${job.id}`,
        title: job.title,
        company: company.name,
        location: [job.location, ...secondary].join("; "),
        workplace: job.workplaceType ? WORKPLACE[job.workplaceType] : job.isRemote ? "remote" : undefined,
        description,
        url: job.jobUrl,
        salary:
          pay?.scrapeableCompensationSalarySummary ?? pay?.compensationTierSummary ?? extractSalary(description),
      };
    });
}
