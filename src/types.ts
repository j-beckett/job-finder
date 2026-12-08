export type Ats = "greenhouse" | "lever" | "ashby";

export interface Company {
  name: string;
  ats: Ats;
  /** The company's board name in the ATS URL, e.g. jobs.lever.co/<slug> */
  slug: string;
}

/** A job posting, normalised from any source. */
export interface Job {
  /** Stable and unique across sources, e.g. "greenhouse:12345" */
  id: string;
  title: string;
  company: string;
  /** Raw location text as the source gives it */
  location: string;
  /** Set only when the source says explicitly */
  workplace?: "remote" | "hybrid" | "onsite";
  /** Plain text, used for keyword matching */
  description: string;
  url: string;
  salary?: string;
  /** Attribution shown in the digest, for sources that require it */
  via?: string;
  /** Link for the attribution, when it differs from url */
  viaUrl?: string;
}

export type LocationLabel = "Canada OK" | "Anywhere" | "Unclear: check";

export interface MatchedJob extends Job {
  label: LocationLabel;
  score: number;
  /** Why it scored what it did, for debugging the weights */
  reasons: string[];
}

export interface Keyword {
  name: string;
  /** Any of these counts as a hit. See hasTerm() for how case is handled. */
  patterns: string[];
  weight: number;
}

export interface MatchingConfig {
  maxJobsPerDigest: number;
  roleKeywords: Keyword[];
  bonusKeywords: Keyword[];
  titleMultiplier: number;
  labelBonus: Record<LocationLabel, number>;
  salaryBonus: number;
  /** Drop jobs whose listed salary tops out below this (yearly, USD). Jobs with no salary are kept. */
  minSalaryUsd: number;
  /** Rough rates for comparing other currencies to minSalaryUsd */
  usdPer: Record<"CAD" | "EUR" | "GBP", number>;
  excludeTitleTerms: string[];
  engineeringTitleTerms: string[];
  offTargetTitleTerms: string[];
  excludeCompanies: string[];
  excludeDescriptionTerms: string[];
  location: {
    remoteSignals: string[];
    canada: string[];
    anywhere: string[];
    restricted: string[];
  };
}
