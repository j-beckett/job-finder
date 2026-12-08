import type { Bullet, TailorConfig } from "./bank.js";

/**
 * What /tailor decides for one posting, written to output/<slug>/selection.json.
 * It holds ids and reasons only: bullet text always comes from the bank.
 */
export interface Selection {
  company: string;
  role: string;
  url?: string;
  posting: {
    seniority?: string;
    required: string[];
    preferred: string[];
    responsibilities: string[];
  };
  /** Key of one of config.summaries */
  summary: string;
  summaryWhy?: string;
  /** Section key -> chosen bullets, most relevant first */
  bullets: Record<string, SelectedBullet[]>;
  /** Skill category -> skills to list, in order */
  skills: Record<string, string[]>;
  /** Requirements the bank doesn't cover */
  gaps: { requirement: string; note?: string }[];
}

export interface SelectedBullet {
  id: string;
  why: string;
  /** The one allowed edit: a term swapped for the posting's wording that means the same thing */
  swap?: { from: string; to: string };
}

export interface ResolvedBullet extends SelectedBullet {
  original: string;
  text: string;
}

export interface Resolved {
  summary: string;
  sections: Record<string, ResolvedBullet[]>;
  skills: Record<string, string[]>;
}

const MAX_SWAP_WORDS = 3;
const words = (s: string) => s.trim().split(/\s+/).length;

function occurrences(text: string, term: string): number {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.match(new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "g"))?.length ?? 0;
}

/**
 * Checks a selection against the bank and config, and returns the final text.
 * Throws one error listing every problem, so /tailor can fix them all at once.
 */
export function resolveSelection(selection: Selection, bank: Bullet[], config: TailorConfig): Resolved {
  const problems: string[] = [];
  const byId = new Map(bank.map((b) => [b.id, b]));
  const usedGroups = new Map<string, string>();
  const usedIds = new Set<string>();

  const summary = config.summaries[selection.summary];
  if (!summary) problems.push(`summary "${selection.summary}" isn't one of: ${Object.keys(config.summaries).join(", ")}`);

  const sections: Record<string, ResolvedBullet[]> = {};
  for (const [key, rules] of Object.entries(config.sections)) {
    const chosen = selection.bullets[key] ?? [];
    if (chosen.length < rules.min || chosen.length > rules.max) {
      problems.push(`${key}: ${chosen.length} bullets chosen, needs ${rules.min}–${rules.max}`);
    }
    sections[key] = [];

    for (const pick of chosen) {
      const bullet = byId.get(pick.id);
      if (!bullet) {
        problems.push(`${key}: no bullet "${pick.id}" in the bank`);
        continue;
      }
      if (bullet.section !== key) problems.push(`${pick.id} belongs to ${bullet.section}, not ${key}`);
      if (usedIds.has(pick.id)) problems.push(`${pick.id} is chosen twice`);
      usedIds.add(pick.id);
      if (bullet.group) {
        const other = usedGroups.get(bullet.group);
        if (other) problems.push(`${pick.id} and ${other} are in the same group (${bullet.group}); pick one`);
        usedGroups.set(bullet.group, pick.id);
      }

      let text = bullet.text;
      if (pick.swap) {
        const { from, to } = pick.swap;
        if (!from || !to || from === to) problems.push(`${pick.id}: a swap needs two different terms`);
        else if (words(from) > MAX_SWAP_WORDS || words(to) > MAX_SWAP_WORDS) {
          problems.push(`${pick.id}: swap "${from}" -> "${to}" is more than a single term`);
        } else if (occurrences(text, from) !== 1) {
          problems.push(`${pick.id}: "${from}" must appear exactly once in the bullet to swap it`);
        } else {
          text = text.replace(from, to);
        }
      }
      sections[key].push({ ...pick, original: bullet.text, text });
    }
  }
  for (const key of Object.keys(selection.bullets)) {
    if (!config.sections[key]) problems.push(`unknown section "${key}"`);
  }

  const skills: Record<string, string[]> = {};
  for (const [category, pool] of Object.entries(config.skills)) {
    const chosen = selection.skills[category] ?? [];
    if (chosen.length === 0) problems.push(`skills: "${category}" needs at least one skill`);
    for (const skill of chosen) {
      if (!pool.includes(skill)) problems.push(`skills: "${skill}" isn't in your ${category} list`);
    }
    if (new Set(chosen).size !== chosen.length) problems.push(`skills: "${category}" lists a skill twice`);
    skills[category] = chosen;
  }

  if (problems.length) throw new Error(`The selection has problems:\n- ${problems.join("\n- ")}`);
  return { summary: summary!, sections, skills };
}
