// Edits a résumé .docx at the XML level, so the layout (fonts, spacing,
// colours, bullets) stays exactly as designed in Word. Only paragraph text
// changes. A .docx is a zip; the body is word/document.xml.
import JSZip from "jszip";
import type { TailorConfig } from "./bank.js";

const PARAGRAPH = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function encodeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function paragraphText(p: string): string {
  return [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => decodeXml(m[1])).join("").trim();
}

const isListItem = (p: string) => p.includes("<w:numPr>");
const styleOf = (p: string) => p.match(/<w:pStyle w:val="([^"]+)"\/>/)?.[1];

/** Same paragraph (properties and first run's formatting), with new text in a single run. */
export function withText(p: string, text: string): string {
  const open = p.match(/^<w:p(?:\s[^>]*)?>/)![0];
  const props = p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/)?.[0] ?? "";
  const body = p.slice(open.length + props.length);
  const runProps = body.match(/<w:r(?:\s[^>]*)?>\s*(<w:rPr>[\s\S]*?<\/w:rPr>)/)?.[1] ?? "";
  return `${open}${props}<w:r>${runProps}<w:t xml:space="preserve">${encodeXml(text)}</w:t></w:r></w:p>`;
}

/** Applies fn to every paragraph; fn returns the replacement XML ("" removes it). */
function mapParagraphs(xml: string, fn: (p: string) => string): string {
  return xml.replace(PARAGRAPH, fn);
}

async function editDocument(docx: Buffer, edit: (xml: string) => string): Promise<Buffer> {
  const zip = await JSZip.loadAsync(docx);
  const xml = await zip.file("word/document.xml")!.async("string");
  zip.file("word/document.xml", edit(xml));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

/**
 * Turns a finished résumé into the template, by replacing its content with placeholders:
 *   {{summary}}                       the paragraph after "PERSONAL SUMMARY"
 *   {{bullets:workday}}               the first bullet under each section's company line
 *                                     (the section's other bullets are removed)
 *   {{skills:Frontend Development}}   the line under each skills heading
 */
export async function makeTemplate(resume: Buffer, config: TailorConfig): Promise<Buffer> {
  const missing = new Set(["summary", ...Object.keys(config.sections).map((k) => `bullets:${k}`), ...Object.keys(config.skills).map((k) => `skills:${k}`)]);

  let summaryNext = false;
  let section: string | undefined;
  let sectionHasBullet = false;
  let skillCategory: string | undefined;

  const template = await editDocument(resume, (xml) =>
    mapParagraphs(xml, (p) => {
      const text = paragraphText(p);

      if (summaryNext && text) {
        summaryNext = false;
        missing.delete("summary");
        return withText(p, "{{summary}}");
      }
      if (text === "PERSONAL SUMMARY") summaryNext = true;

      if (isListItem(p) && section) {
        if (sectionHasBullet) return ""; // keep only the first bullet as the pattern
        sectionHasBullet = true;
        missing.delete(`bullets:${section}`);
        return withText(p, `{{bullets:${section}}}`);
      }
      if (!isListItem(p)) {
        section = Object.entries(config.sections).find(([, s]) => text.startsWith(s.match))?.[0];
        sectionHasBullet = false;
      }

      if (styleOf(p) === "Heading2" && config.skills[text]) {
        skillCategory = text;
      } else if (skillCategory && text) {
        missing.delete(`skills:${skillCategory}`);
        const marker = `{{skills:${skillCategory}}}`;
        skillCategory = undefined;
        return withText(p, marker);
      }
      return p;
    }),
  );

  if (missing.size) throw new Error(`Couldn't find these parts in the résumé: ${[...missing].join(", ")}`);
  return template;
}

export interface ResumeContent {
  summary: string;
  bullets: Record<string, string[]>;
  skills: Record<string, string[]>;
}

/** Fills the template's placeholders. Each bullet copies the pattern paragraph. */
export async function fillTemplate(template: Buffer, content: ResumeContent): Promise<Buffer> {
  const unfilled = new Set<string>();
  const result = await editDocument(template, (xml) =>
    mapParagraphs(xml, (p) => {
      const marker = paragraphText(p).match(/^\{\{(\w+)(?::(.+))?\}\}$/);
      if (!marker) return p;
      const [, kind, key] = marker;

      if (kind === "summary") return withText(p, content.summary);
      if (kind === "bullets" && content.bullets[key]) return content.bullets[key].map((b) => withText(p, b)).join("");
      if (kind === "skills" && content.skills[key]) return withText(p, content.skills[key].join(", "));
      unfilled.add(marker[0]);
      return p;
    }),
  );
  if (unfilled.size) throw new Error(`Nothing to fill in for: ${[...unfilled].join(", ")}`);
  return result;
}
