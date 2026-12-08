import { matching } from "../config/matching.js";
import { findKeywords, hasAnyTerm, parseAnnualSalaryUsd } from "./text.js";
import type { Job, LocationLabel, MatchedJob } from "./types.js";

/** Returns the location label, or null if the job isn't remote and open to Canada. */
export function classifyLocation(job: Pick<Job, "location" | "workplace">): LocationLabel | null {
  const { remoteSignals, canada, anywhere, restricted } = matching.location;
  const text = job.location;

  if (job.workplace === "onsite" || job.workplace === "hybrid") return null;
  if (job.workplace !== "remote" && !hasAnyTerm(text, remoteSignals)) return null;

  if (hasAnyTerm(text, canada)) return "Canada OK";

  const isAnywhere = hasAnyTerm(text, anywhere);
  const isRestricted = hasAnyTerm(text, restricted);
  if (isAnywhere && isRestricted) return "Unclear: check"; // e.g. "anywhere in the US"
  if (isAnywhere) return "Anywhere";
  if (isRestricted) return null;
  return "Unclear: check";
}

function normalizeCompany(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/[,.]?\s+(inc|llc|ltd|corp|co)\.?$/, "")
    .trim();
}

const excludedCompanies = new Set(matching.excludeCompanies.map(normalizeCompany));

/** Returns the job with its label and score, or null if it doesn't match. */
export function matchJob(job: Job): MatchedJob | null {
  if (excludedCompanies.has(normalizeCompany(job.company))) return null;
  if (hasAnyTerm(job.description, matching.excludeDescriptionTerms)) return null;
  if (hasAnyTerm(job.title, matching.excludeTitleTerms)) return null;

  const titleHits = findKeywords(job.title, matching.roleKeywords);
  const descriptionHits = findKeywords(job.description, matching.roleKeywords).filter((k) => !titleHits.includes(k));

  if (titleHits.length === 0) {
    const generalEngineeringTitle =
      hasAnyTerm(job.title, matching.engineeringTitleTerms) && !hasAnyTerm(job.title, matching.offTargetTitleTerms);
    if (!generalEngineeringTitle || descriptionHits.length === 0) return null;
  }

  const label = classifyLocation(job);
  if (!label) return null;

  const annualUsd = job.salary ? parseAnnualSalaryUsd(job.salary, matching.usdPer) : undefined;
  if (annualUsd !== undefined && annualUsd < matching.minSalaryUsd) return null;

  let score = 0;
  const reasons: string[] = [];
  for (const k of titleHits) {
    score += k.weight * matching.titleMultiplier;
    reasons.push(`title:${k.name}`);
  }
  for (const k of descriptionHits) {
    score += k.weight;
    reasons.push(k.name);
  }
  for (const k of findKeywords(`${job.title}\n${job.description}`, matching.bonusKeywords)) {
    score += k.weight;
    reasons.push(k.name);
  }
  score += matching.labelBonus[label];
  if (job.salary) {
    score += matching.salaryBonus;
    reasons.push("salary");
  }

  return { ...job, label, score, reasons };
}

/** Matches, sorts best first, and drops duplicates (same id, or same company + title from another source). */
export function rankJobs(jobs: Job[]): MatchedJob[] {
  const matched = jobs
    .map(matchJob)
    .filter((j): j is MatchedJob => j !== null)
    .sort((a, b) => b.score - a.score);

  const seenKeys = new Set<string>();
  return matched.filter((job) => {
    const title = job.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const keys = [job.id, `${normalizeCompany(job.company)}|${title}`];
    if (keys.some((k) => seenKeys.has(k))) return false;
    keys.forEach((k) => seenKeys.add(k));
    return true;
  });
}
