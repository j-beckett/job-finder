import type { Company } from "../src/types.js";

/**
 * Company job boards checked on every run.
 *
 * To add a company, open its careers page and look at where a job's
 * "Apply" link goes:
 *   boards.greenhouse.io/<slug> or job-boards.greenhouse.io/<slug>  -> ats: "greenhouse"
 *   jobs.lever.co/<slug>                                            -> ats: "lever"
 *   jobs.ashbyhq.com/<slug>                                         -> ats: "ashby"
 */
export const companies: Company[] = [
  { name: "GitLab", ats: "greenhouse", slug: "gitlab" },
  { name: "Canonical", ats: "greenhouse", slug: "canonical" },
  { name: "Wikimedia Foundation", ats: "greenhouse", slug: "wikimedia" },
  { name: "Invisible Technologies", ats: "greenhouse", slug: "invisibletech" },
  { name: "Superside", ats: "lever", slug: "superside" },
  { name: "Zapier", ats: "ashby", slug: "zapier" },
  { name: "Buffer", ats: "ashby", slug: "buffer" },
  { name: "Supabase", ats: "ashby", slug: "supabase" },
  { name: "Railway", ats: "ashby", slug: "railway" },
  { name: "PostHog", ats: "ashby", slug: "posthog" },
  { name: "DuckDuckGo", ats: "ashby", slug: "duck-duck-go" },
];

// Not checked, because they don't use a supported ATS (checked Dec 2026):
//   Automattic  - own careers site (automattic.com/jobs)
//   Doist       - own careers site (doist.com/careers)
//   Xapo Bank   - own careers page (xapobank.com/careers)
//   CloudLinux  - Workable (apply.workable.com/cloudlinux-1)
