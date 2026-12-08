import type { MatchingConfig } from "../src/types.js";

/**
 * Everything that decides which jobs match and how they rank.
 *
 * Terms match whole words. A term with any capital letter is matched
 * case-sensitively ("US" won't match "us", "React" won't match "react
 * quickly"); an all-lowercase term matches any case.
 */
export const matching: MatchingConfig = {
  maxJobsPerDigest: 15,

  // A job needs one of these in its title, or in its description when the
  // title is a general engineering one (see offTargetTitleTerms).
  roleKeywords: [
    { name: "React", patterns: ["React", "react.js", "reactjs"], weight: 5 },
    { name: "TypeScript", patterns: ["typescript"], weight: 4 },
    { name: "Frontend", patterns: ["frontend", "front end", "front-end"], weight: 4 },
    { name: "Full stack", patterns: ["full stack", "full-stack", "fullstack"], weight: 3 },
    { name: "Product engineer", patterns: ["product engineer"], weight: 3 },
    { name: "Design engineer", patterns: ["design engineer"], weight: 3 },
    { name: "Design systems", patterns: ["design system", "design systems"], weight: 3 },
    { name: "UI engineer", patterns: ["ui engineer", "ui developer"], weight: 3 },
  ],

  // Small nudges; they never make a job match on their own.
  bonusKeywords: [
    { name: "Senior", patterns: ["senior", "sr."], weight: 1 },
    { name: "Next.js", patterns: ["next.js", "nextjs"], weight: 1 },
    { name: "Node", patterns: ["node.js", "nodejs"], weight: 1 },
  ],

  // A keyword in the title counts this many times more than in the description.
  titleMultiplier: 2,
  labelBonus: { "Canada OK": 3, Anywhere: 2, "Unclear: check": 0 },
  salaryBonus: 1,

  // Jobs whose listed salary tops out below this (per year, in USD) are
  // dropped. Hourly and monthly pay is converted to yearly. Jobs that don't
  // list a salary are kept. Set to 0 to turn this off.
  minSalaryUsd: 80_000,
  // Rough exchange rates, only for the check above. Update now and then.
  usdPer: { CAD: 0.72, EUR: 1.08, GBP: 1.27 },

  // Seniority and role types to drop when they appear in the title.
  excludeTitleTerms: [
    "staff", "principal", "lead", "manager", "director", "head of", "vp",
    "vice president", "intern", "internship", "junior", "jr", "new grad",
  ],

  // A description-only match counts only for a general engineering title that
  // isn't clearly about something else ("Backend Engineer" mentioning React).
  engineeringTitleTerms: ["engineer", "developer", "programmer", "swe"],
  offTargetTitleTerms: [
    "backend", "back end", "back-end", "data", "machine learning", "ML", "AI",
    "infrastructure", "infra", "observability", "devops", "site reliability", "SRE", "security",
    "ios", "android", "mobile", "embedded", "firmware", "qa", "test",
    "support", "solutions", "sales", "developer relations", "devrel", "advocate",
    "Go", "golang", "python", "rust", "java", "kernel", "database", "storage",
  ],

  // Nearshore staffing agencies and talent marketplaces (exact company name).
  excludeCompanies: [
    "BairesDev", "Revelo", "Tecla", "South", "Howdy", "Near", "Turing",
    "Andela", "Toptal", "Lemon.io", "Arc", "Bluelight Consulting",
  ],
  excludeDescriptionTerms: ["nearshore", "near-shore", "staff augmentation"],

  location: {
    // Without one of these (or the source saying "remote"), the job is dropped.
    remoteSignals: ["remote", "anywhere", "worldwide", "global", "home based", "home-based", "distributed", "work from home"],
    canada: ["canada", "canadian", "north america", "americas", "AMER", "western hemisphere"],
    anywhere: ["anywhere", "worldwide", "world wide", "global", "globally", "any location"],
    // Remote but limited to somewhere else: dropped unless Canada is also named.
    restricted: [
      "US", "USA", "U.S.", "united states", "EU", "europe", "european", "EMEA",
      "UK", "united kingdom", "APAC", "asia", "india", "australia", "germany",
      "poland", "spain", "portugal", "france", "netherlands", "ireland",
    ],
  },
};
