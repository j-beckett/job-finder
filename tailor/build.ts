// npm run tailor:build -- output/<slug>/selection.json
// Checks the selection, fills the template and writes <slug>.docx, <slug>.pdf
// and notes.md next to the selection.
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { loadBank, loadConfig } from "./bank.js";
import { fillTemplate } from "./docx.js";
import { renderNotes } from "./notes.js";
import { resolveSelection, type Selection } from "./selection.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Converts with Word on Windows. Returns the page count, or undefined if Word isn't available. */
async function toPdf(docxPath: string, pdfPath: string): Promise<number | undefined> {
  if (process.platform !== "win32") return undefined;
  const script = resolve(ROOT, "tailor/word-to-pdf.ps1");
  try {
    const { stdout } = await promisify(execFile)(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, docxPath, pdfPath],
      { timeout: 120_000 },
    );
    return Number(stdout.trim().split(/\s+/).pop());
  } catch (error) {
    console.warn(`Couldn't make the PDF with Word: ${error instanceof Error ? error.message : error}`);
    return undefined;
  }
}

async function main(): Promise<void> {
  const selectionPath = process.argv[2];
  if (!selectionPath) throw new Error("Usage: npm run tailor:build -- output/<slug>/selection.json");

  const config = await loadConfig(resolve(ROOT, "private/tailor-config.json"));
  const bank = await loadBank(resolve(ROOT, "private/bullet-bank.md"));
  const selection = JSON.parse(await readFile(selectionPath, "utf8")) as Selection;
  const resolved = resolveSelection(selection, bank, config);

  const docx = await fillTemplate(await readFile(resolve(ROOT, config.template)), {
    summary: resolved.summary,
    bullets: Object.fromEntries(Object.entries(resolved.sections).map(([k, bs]) => [k, bs.map((b) => b.text)])),
    skills: resolved.skills,
  });

  const dir = resolve(dirname(selectionPath));
  const name = basename(dir);
  const docxPath = resolve(dir, `${name}.docx`);
  const pdfPath = resolve(dir, `${name}.pdf`);
  await writeFile(docxPath, docx);
  const pages = await toPdf(docxPath, pdfPath);
  await writeFile(resolve(dir, "notes.md"), renderNotes(selection, resolved, config, pages));

  console.log(`Wrote ${docxPath}`);
  if (pages !== undefined) console.log(`Wrote ${pdfPath}`);
  console.log(`Wrote ${resolve(dir, "notes.md")}`);
  console.log(`PAGES: ${pages ?? "unknown (no PDF)"}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
