import type { TailorConfig } from "./bank.js";
import type { Resolved, Selection } from "./selection.js";

/** notes.md: what was picked and why, every wording swap, and the gap report. */
export function renderNotes(selection: Selection, resolved: Resolved, config: TailorConfig, pages?: number): string {
  const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- (none listed)");
  const lines: string[] = [
    `# ${selection.role} at ${selection.company}`,
    "",
    selection.url ? `Posting: ${selection.url}` : "",
    pages ? `Résumé length: ${pages} page${pages === 1 ? "" : "s"}` : "",
    "",
    "## What the posting asks for",
    "",
    `**Seniority:** ${selection.posting.seniority ?? "not stated"}`,
    "",
    "**Required**",
    list(selection.posting.required),
    "",
    "**Preferred**",
    list(selection.posting.preferred),
    "",
    "**Main responsibilities**",
    list(selection.posting.responsibilities),
    "",
    "## Summary",
    "",
    `Used **${selection.summary}**${selection.summaryWhy ? `: ${selection.summaryWhy}` : ""}`,
    "",
    "## Bullets picked, in order",
  ];

  for (const [key, bullets] of Object.entries(resolved.sections)) {
    lines.push("", `### ${config.sections[key].label}`, "");
    bullets.forEach((b, i) => lines.push(`${i + 1}. \`${b.id}\`: ${b.why}`));
  }

  const swaps = Object.values(resolved.sections).flat().filter((b) => b.swap);
  lines.push("", "## Wording swaps", "");
  if (swaps.length === 0) lines.push("None. Every bullet is word for word from the bank.");
  for (const b of swaps) {
    lines.push(`- \`${b.id}\`: "${b.swap!.from}" → "${b.swap!.to}"`, `  - Bank: ${b.original}`, `  - Résumé: ${b.text}`);
  }

  lines.push("", "## Skills, in order", "");
  for (const [category, skills] of Object.entries(resolved.skills)) lines.push(`- **${category}:** ${skills.join(", ")}`);

  lines.push("", "## Gap report", "", "Requirements your bank doesn't cover. Write a bullet yourself and add it to the bank if you have the experience.", "");
  if (selection.gaps.length === 0) lines.push("No gaps found.");
  for (const gap of selection.gaps) lines.push(`- **${gap.requirement}**${gap.note ? `: ${gap.note}` : ""}`);

  return lines.filter((l, i, all) => !(l === "" && all[i - 1] === "")).join("\n") + "\n";
}
