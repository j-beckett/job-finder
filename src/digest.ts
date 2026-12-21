import type { MatchedJob } from "./types.js";

/** Checkbox labels under each job in the issue. */
export const INTERESTED = "Interested";
export const QUICK_APPLY = "Quick apply";

function details(job: MatchedJob): string {
  return [job.company, job.label, job.salary].filter(Boolean).join(" · ");
}

/** Plain-text version for the console and the Actions log. */
export function formatAsText(jobs: MatchedJob[]): string {
  return jobs
    .map((job, i) => {
      const via = job.via ? ` · via ${job.via}${job.viaUrl ? ` (${job.viaUrl})` : ""}` : "";
      return [`${i + 1}. [${job.score}] ${job.title}`, `   ${details(job)}${via}`, `   ${tailorCommand(job)}`, `   (${job.reasons.join(", ")})`].join("\n");
    })
    .join("\n\n");
}

function escapeMarkdown(text: string): string {
  return text.replace(/([\\[\]*_~`|<>#])/g, "\\$1");
}

/** The Claude Code command that tailors your résumé to this job (see .claude/commands/tailor.md). */
export function tailorCommand(job: MatchedJob): string {
  return `/tailor ${job.url}`;
}

/**
 * Each job has two checkboxes that queue it for /apply (src/queue.ts reads them
 * back, so keep the two in step). "via X" links back where a source's terms ask
 * for it.
 */
export function formatAsMarkdown(jobs: MatchedJob[], rollingOver: number): string {
  const items = jobs.map((job) => {
    const via = !job.via ? "" : job.viaUrl ? ` · via [${job.via}](${job.viaUrl})` : ` · via ${job.via}`;
    return `- **[${escapeMarkdown(job.title)}](${job.url})**  \n  ${escapeMarkdown(details(job))}${via}  \n  \`${tailorCommand(job)}\`\n  - [ ] ${INTERESTED}\n  - [ ] ${QUICK_APPLY}`;
  });
  const more = rollingOver > 0 ? `\n\n${rollingOver} more matches are waiting for next week's digest.` : "";
  return items.join("\n") + more;
}

export function digestTitle(count: number): string {
  const date = new Date().toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  return `${count} new remote job${count === 1 ? "" : "s"} · ${date}`;
}

export interface GitHubSettings {
  token: string;
  /** "owner/repo" */
  repository: string;
  /** Mentioned in the issue so GitHub is sure to notify you */
  owner: string;
}

/** Opens one issue in this repo with this week's digest. GitHub then emails/notifies you about it. */
export async function createIssue(settings: GitHubSettings, jobs: MatchedJob[], rollingOver: number): Promise<string> {
  const res = await fetch(`https://api.github.com/repos/${settings.repository}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${settings.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "job-finder",
    },
    body: JSON.stringify({
      title: digestTitle(jobs.length),
      body: `${formatAsMarkdown(jobs, rollingOver)}\n\ncc @${settings.owner}`,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`Creating the GitHub issue failed: ${res.status} ${await res.text()}`);
  const issue = (await res.json()) as { html_url: string };
  return issue.html_url;
}
