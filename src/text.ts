import type { Keyword } from "./types.js";

const termCache = new Map<string, RegExp>();

/**
 * Whole-word search for a term. Terms containing a capital letter are
 * case-sensitive, so "US" doesn't match "us"; lowercase terms match any case.
 */
export function hasTerm(text: string, term: string): boolean {
  let re = termCache.get(term);
  if (!re) {
    const caseSensitive = /[A-Z]/.test(term);
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, caseSensitive ? "" : "i");
    termCache.set(term, re);
  }
  return re.test(text);
}

export function hasAnyTerm(text: string, terms: string[]): boolean {
  return terms.some((term) => hasTerm(text, term));
}

/** The keywords with at least one pattern in the text. */
export function findKeywords(text: string, keywords: Keyword[]): Keyword[] {
  return keywords.filter((k) => hasAnyTerm(text, k.patterns));
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith("#")) {
      const hex = entity[1].toLowerCase() === "x";
      const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** Rough HTML -> plain text, good enough for keyword matching. */
export function htmlToText(html: string): string {
  const text = html
    .replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(text)
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

const CURRENCY = String.raw`(?:US\$|CA\$|C\$|\$|€|£)`;
const AMOUNT = String.raw`\d{2,3}(?:[,.]\d{3})*(?:\s?[kK])?`;
const CODE = String.raw`(?:\s?(?:USD|CAD|EUR|GBP))?`;
const PERIOD = String.raw`(?:\s?(?:\/|per\s)\s?(?:yr|year|hr|hour))?`;
// "$140,000 USD - $180,000 USD", "$120k–150k", "€70.000 to €90.000/year"
const SALARY_RANGE = new RegExp(
  String.raw`${CURRENCY}\s?${AMOUNT}${CODE}\s?(?:-|–|—|to)\s?${CURRENCY}?\s?${AMOUNT}${CODE}${PERIOD}`,
);

/** Finds a salary range like "$140,000 - $180,000 USD" or "$120k–150k" in free text. */
export function extractSalary(text: string): string | undefined {
  return text.match(SALARY_RANGE)?.[0].replace(/\s+/g, " ").trim();
}

/**
 * The top of a salary range as a yearly USD amount, or undefined if the text
 * has no usable numbers. "$3.5k–$5k/month" -> 60000, "$100K–$120K CAD" -> 86400.
 */
export function parseAnnualSalaryUsd(
  salary: string,
  usdPer: Record<"CAD" | "EUR" | "GBP", number>,
): number | undefined {
  const hourly = /hour|\bhr\b|\/h\b/i.test(salary);
  const monthly = /month|\bmo\b/i.test(salary);

  const amounts = [...salary.matchAll(/(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)\s?([kK])?/g)]
    .map(([, digits, k]) => {
      // "115,200" and "70.000" are thousands separators; "3.5" is a decimal.
      const value = /[,.]\d{3}$/.test(digits) ? Number(digits.replace(/[,.]/g, "")) : Number(digits);
      return k ? value * 1000 : value;
    })
    // Hourly rates are small numbers; otherwise ignore things like equity "0.1%".
    .filter((n) => (hourly ? n >= 10 && n <= 500 : n >= 1000));
  if (amounts.length === 0) return undefined;

  const perYear = Math.max(...amounts) * (hourly ? 2000 : monthly ? 12 : 1);
  const rate = /CAD|CA\$|C\$/.test(salary)
    ? usdPer.CAD
    : /€|EUR/.test(salary)
      ? usdPer.EUR
      : /£|GBP/.test(salary)
        ? usdPer.GBP
        : 1;
  return Math.round(perYear * rate);
}

/** "120000, 150000, USD, per-year-salary" -> "$120k–150k USD/yr" */
export function formatSalaryRange(min: number, max: number, currency: string, interval?: string): string {
  const k = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  const symbol = ["USD", "CAD", "AUD"].includes(currency) ? "$" : "";
  const period = interval?.toLowerCase() ?? "";
  const per = period.includes("hour") ? "/hr" : period.includes("month") ? "/mo" : /year|annual/.test(period) ? "/yr" : "";
  const range = min === max ? k(min) : `${k(min)}–${k(max)}`;
  return `${symbol}${range} ${currency}${per}`;
}
