import { readFile, writeFile } from "node:fs/promises";

/** Job id -> when it was first sent and last still listed (YYYY-MM-DD). Committed to the repo. */
export type SeenStore = Record<string, { firstSeen: string; lastSeen: string }>;

/** Forget jobs that haven't been listed for this long, so the file stays small. */
const FORGET_AFTER_DAYS = 30;

export async function loadSeen(path: URL): Promise<SeenStore> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as SeenStore;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

export async function saveSeen(path: URL, seen: SeenStore): Promise<void> {
  const cutoff = Date.now() - FORGET_AFTER_DAYS * 24 * 60 * 60 * 1000;
  const kept = Object.entries(seen)
    .filter(([, entry]) => Date.parse(entry.lastSeen) >= cutoff)
    .sort(([a], [b]) => a.localeCompare(b));
  await writeFile(path, JSON.stringify(Object.fromEntries(kept), null, 2) + "\n");
}
