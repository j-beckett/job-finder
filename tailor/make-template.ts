// npm run tailor:template -- "<path to your résumé.docx>"
// Makes private/template.docx from a finished résumé. Run it again whenever
// you change the résumé's design in Word.
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadConfig } from "./bank.js";
import { makeTemplate } from "./docx.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const source = process.argv[2];
if (!source) {
  console.error('Usage: npm run tailor:template -- "<path to your résumé.docx>"');
  process.exit(1);
}

const config = await loadConfig(resolve(ROOT, "private/tailor-config.json"));
const template = await makeTemplate(await readFile(source), config);
await writeFile(resolve(ROOT, config.template), template);
console.log(`Wrote ${config.template} from ${source}`);
