import { readFile } from "node:fs/promises";

/** One résumé bullet from private/bullet-bank.md. Its text is only ever used word for word. */
export interface Bullet {
  id: string;
  /** Résumé section key, e.g. "workday" */
  section: string;
  /** Bullets in the same group describe the same work; at most one is used. */
  group?: string;
  tags: string[];
  text: string;
}

export interface SectionConfig {
  /** Name shown in notes.md */
  label: string;
  /** Start of the company line in the template that this section's bullets sit under */
  match: string;
  min: number;
  max: number;
}

/** private/tailor-config.json */
export interface TailorConfig {
  template: string;
  /** Summary paragraphs to choose from, word for word */
  summaries: Record<string, string>;
  sections: Record<string, SectionConfig>;
  /** Skill category (as named in the template) -> skills you have, in default order */
  skills: Record<string, string[]>;
}

/**
 * Parses the bullet bank:
 *
 *   ## workday
 *   ### wd-approvals
 *   group: approvals
 *   tags: react, kotlin
 *   text: Built the article approvals feature end to end, ...
 *
 * Anything else (notes, comments, blank lines) is ignored.
 */
export function parseBank(markdown: string): Bullet[] {
  const bullets: Bullet[] = [];
  let section = "";
  let current: Partial<Bullet> | undefined;

  const finish = () => {
    if (!current) return;
    if (!current.text) throw new Error(`Bullet "${current.id}" is missing its "text:" line`);
    bullets.push(current as Bullet);
    current = undefined;
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith("### ")) {
      finish();
      if (!section) throw new Error(`Bullet "${line.slice(4)}" is not under a "## section" heading`);
      current = { id: line.slice(4).trim(), section, tags: [] };
    } else if (line.startsWith("## ")) {
      finish();
      section = line.slice(3).trim().split(/\s/)[0];
    } else if (current) {
      const field = line.match(/^(group|tags|text):\s*(.*)$/);
      if (!field) continue;
      const [, key, value] = field;
      if (key === "group") current.group = value || undefined;
      if (key === "tags") current.tags = value.split(",").map((t) => t.trim()).filter(Boolean);
      if (key === "text") current.text = value.trim();
    }
  }
  finish();

  const ids = new Set<string>();
  for (const b of bullets) {
    if (ids.has(b.id)) throw new Error(`Bullet id "${b.id}" is used twice`);
    ids.add(b.id);
  }
  return bullets;
}

export async function loadBank(path: string): Promise<Bullet[]> {
  return parseBank(await readFile(path, "utf8"));
}

export async function loadConfig(path: string): Promise<TailorConfig> {
  return JSON.parse(await readFile(path, "utf8")) as TailorConfig;
}
