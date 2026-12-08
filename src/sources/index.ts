import { companies } from "../../config/companies.js";
import type { Ats, Company, Job } from "../types.js";
import { fetchAshby } from "./ashby.js";
import { fetchGreenhouse } from "./greenhouse.js";
import { fetchHackerNews } from "./hackernews.js";
import { fetchHimalayas } from "./himalayas.js";
import { fetchLever } from "./lever.js";
import { fetchRemoteOk } from "./remoteok.js";
import { fetchRemotive } from "./remotive.js";
import { fetchWeWorkRemotely } from "./weworkremotely.js";
import { fetchWorkingNomads } from "./workingnomads.js";

interface Source {
  name: string;
  fetchJobs: () => Promise<Job[]>;
}

const atsFetchers: Record<Ats, (company: Company) => Promise<Job[]>> = {
  greenhouse: fetchGreenhouse,
  lever: fetchLever,
  ashby: fetchAshby,
};

const sources: Source[] = [
  ...companies.map((company) => ({
    name: `${company.name} (${company.ats})`,
    fetchJobs: () => atsFetchers[company.ats](company),
  })),
  { name: "Hacker News", fetchJobs: fetchHackerNews },
  { name: "Remotive", fetchJobs: fetchRemotive },
  { name: "Remote OK", fetchJobs: fetchRemoteOk },
  { name: "We Work Remotely", fetchJobs: fetchWeWorkRemotely },
  { name: "Himalayas", fetchJobs: fetchHimalayas },
  { name: "Working Nomads", fetchJobs: fetchWorkingNomads },
];

/** Fetches every source in parallel. One failing source doesn't stop the rest. */
export async function collectJobs(): Promise<Job[]> {
  const results = await Promise.allSettled(sources.map((s) => s.fetchJobs()));
  const jobs: Job[] = [];

  results.forEach((result, i) => {
    const name = sources[i].name;
    if (result.status === "fulfilled") {
      console.log(`  ${name}: ${result.value.length} jobs`);
      jobs.push(...result.value);
    } else {
      console.warn(`  ${name}: FAILED - ${result.reason instanceof Error ? result.reason.message : result.reason}`);
    }
  });

  if (results.every((r) => r.status === "rejected")) throw new Error("Every source failed");
  return jobs;
}
