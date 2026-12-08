import { matching } from "../config/matching.js";
import { createIssue, formatAsText, type GitHubSettings } from "./digest.js";
import { rankJobs } from "./match.js";
import { loadSeen, saveSeen } from "./seen.js";
import { collectJobs } from "./sources/index.js";

const SEEN_PATH = new URL("../data/seen.json", import.meta.url);

/** GitHub Actions provides all three; on your own machine they're missing, so the run is a dry run. */
function githubSettings(): GitHubSettings | undefined {
  const { GITHUB_TOKEN: token, GITHUB_REPOSITORY: repository, GITHUB_REPOSITORY_OWNER: owner } = process.env;
  return token && repository && owner ? { token, repository, owner } : undefined;
}

async function main(): Promise<void> {
  const github = githubSettings();
  if (!github && process.env.CI) throw new Error("GITHUB_TOKEN is not available to the workflow step");
  const dryRun = process.argv.includes("--dry-run") || !github;

  console.log("Fetching jobs...");
  const jobs = await collectJobs();
  const matches = rankJobs(jobs);

  const seen = await loadSeen(SEEN_PATH);
  const firstRun = Object.keys(seen).length === 0;
  const newJobs = matches.filter((job) => !seen[job.id]);
  const digest = newJobs.slice(0, matching.maxJobsPerDigest);

  console.log(
    `\n${jobs.length} jobs fetched, ${matches.length} match, ${newJobs.length} new${firstRun ? " (first run)" : ""}.`,
  );

  if (digest.length === 0) {
    console.log("No new matches. Nothing to send.");
  } else {
    // Always print the list, so each run's log doubles as a record.
    console.log(`\n${dryRun ? "Dry run. Digest would be" : "Digest"}:\n`);
    console.log(formatAsText(digest));
    if (!dryRun) {
      // On the first run the rest are marked seen, so nothing rolls over.
      const rollingOver = firstRun ? 0 : newJobs.length - digest.length;
      const url = await createIssue(github!, digest, rollingOver);
      console.log(`\nOpened ${url}`);
    }
  }

  if (dryRun) return; // don't remember anything we didn't actually send

  // Jobs that didn't fit in today's digest stay unseen and roll over to
  // tomorrow, except on the first run, which would otherwise drip-feed weeks
  // of old postings.
  // lastSeen is refreshed weekly rather than daily, so the bot doesn't commit
  // seen.json every day just to bump dates.
  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  for (const job of matches) {
    const entry = seen[job.id];
    if (entry && entry.lastSeen <= weekAgo) entry.lastSeen = today;
  }
  for (const job of firstRun ? newJobs : digest) {
    seen[job.id] = { firstSeen: today, lastSeen: today };
  }
  await saveSeen(SEEN_PATH, seen);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
