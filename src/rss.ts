import { decodeEntities } from "./text.js";

/**
 * Minimal RSS reader: each <item> becomes a { tagName: text } object.
 * Enough for flat job feeds; not a general XML parser.
 */
export function parseRssItems(xml: string): Record<string, string>[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const fields: Record<string, string> = {};
    for (const [, tag, raw] of item.matchAll(/<([\w:]+)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)) {
      const cdata = raw.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
      fields[tag] = cdata ? cdata[1] : decodeEntities(raw).trim();
    }
    return fields;
  });
}
