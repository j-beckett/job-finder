import { execFileSync } from "node:child_process";
import { access, readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { INTERESTED, QUICK_APPLY } from "./digest.js";
import { getJson } from "./http.js";

export interface QueuedJob {
  mode: "interested" | "quick";
  title: string;
  url: string;
}

const OUTPUT = new URL("../output/", import.meta.url);

/** Finds the ticked jobs in a digest issue's Markdown (see formatAsMarkdown). "Interested" wins if both are ticked. */
export function parseTicked(body: string): QueuedJob[] {
  return body.split(/^(?=- )/m).flatMap((item): QueuedJob[] => {
    // Greedy title, and a URL that runs to the closing ")**", since either can contain brackets.
    const link = item.match(/^- \*\*\[(.+)\]\((https?:\/\/\S+)\)\*\*/);
    if (!link) return [];
    const ticked = (label: string) => new RegExp(`^\\s+- \\[x\\] ${label}\\s*$`, "im").test(item);
    const mode = ticked(INTERESTED) ? "interested" : ticked(QUICK_APPLY) ? "quick" : undefined;
    return mode ? [{ mode, title: link[1]!.replace(/\\(.)/g, "$1"), url: link[2]! }] : [];
  });
}

/** URLs of jobs that already have a finished packet in output/. */
async function preparedUrls(): Promise<Set<string>> {
  const urls = new Set<string>();
  for (const folder of await readdir(OUTPUT).catch(() => [])) {
    try {
      await access(new URL(`${folder}/packet.md`, OUTPUT));
      const selection = JSON.parse(await readFile(new URL(`${folder}/selection.json`, OUTPUT), "utf8")) as { url?: string };
      if (selection.url) urls.add(selection.url);
    } catch {
      // No packet yet, so it isn't prepared.
    }
  }
  return urls;
}

/** "owner/repo", from the origin remote. */
function repository(): string {
  const remote = execFileSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).trim();
  const match = remote.match(/github\.com[/:](.+?)(?:\.git)?$/);
  if (!match) throw new Error(`origin isn't a GitHub repo: ${remote}`);
  return match[1]!;
}

async function main(): Promise<void> {
  // Only issues the workflow opened: anyone can open an issue on a public repo.
  const query = "state=open&creator=github-actions%5Bbot%5D&per_page=100";
  const issues = await getJson<{ body: string | null }[]>(`https://api.github.com/repos/${repository()}/issues?${query}`);
  const prepared = await preparedUrls();
  const queue = new Map<string, QueuedJob>();
  for (const job of issues.flatMap((issue) => parseTicked(issue.body ?? ""))) {
    if (!prepared.has(job.url) && queue.get(job.url)?.mode !== "interested") queue.set(job.url, job);
  }
  console.log(JSON.stringify([...queue.values()], null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
