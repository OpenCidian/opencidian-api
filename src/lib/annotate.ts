/** Split text into words (segment.ts) and annotate each with the reading it has in the sentence (context.ts). */
import { charReadings, entriesFor, getChar, orderReadings } from "./queries.ts";
import { readingInContext } from "./context.ts";
import { candidates, segment, type WordInfo } from "./segment.ts";

export const MAX_TEXT = 2000;
const MAX_OTHERS = 5;
const MAX_OTHER_SENSES = 3;

export interface Token {
  text: string;
  /** Han word found in the dictionary, a Han character that isn't, or anything else. */
  kind: "word" | "unknown" | "other";
  pinyin?: string;
  /** One item per character. */
  hanviet?: { char: string; readings: string[] }[];
  vi?: string[] | null;
  en?: string[];
  /** The entry used: the word's everyday reading, unless a rule found another from the words around it. */
  id?: string;
  chosenBy?: "context";
  /** How many other entries the word has, and the first of them, so a reader can pick by context. */
  otherReadings?: number;
  others?: { id: string; pinyin: string; vi: string[] | null; en?: string[] }[];
}

/** The words of the clause a segment is in, digits kept as a word, and the segment's place among them. */
function clause(segments: { text: string; han: boolean }[], at: number): [string[], number] {
  const inside = (s: { text: string; han: boolean }) => s.han || /^\d+$/.test(s.text);
  let from = at;
  while (from > 0 && inside(segments[from - 1]!)) from--;
  let to = at + 1;
  while (to < segments.length && inside(segments[to]!)) to++;
  return [segments.slice(from, to).map((s) => s.text), at - from];
}

export async function annotate(db: D1Database, text: string): Promise<Token[]> {
  const found = await entriesFor(db, candidates(text));
  const tokens: Token[] = [];
  const info = (w: string): WordInfo | undefined => {
    const list = found.get(w);
    if (!list) return undefined;
    const levels = list.flatMap((e) => [e.hsk?.hsk3, e.hsk?.hsk2]).filter((n) => n !== undefined);
    return { hsk: levels.length ? Math.min(...levels) : undefined, proper: list.every((e) => /^[A-Z]/.test(e.pinyinNum)) };
  };
  const segments = segment(text, info);
  const single = new Set(segments.filter((s) => s.han && [...s.text].length === 1 && (found.get(s.text)?.length ?? 0) > 1).map((s) => s.text));
  const readings = await charReadings(db, [...single]);
  for (const [at, seg] of segments.entries()) {
    if (!seg.han) { tokens.push({ text: seg.text, kind: "other" }); continue; }
    const list = found.get(seg.text);
    if (!list?.length) {
      const ch = await getChar(db, seg.text);
      const hv = (ch?.hanviet as { readings: string[] } | null | undefined)?.readings ?? [];
      tokens.push({ text: seg.text, kind: "unknown", hanviet: [{ char: seg.text, readings: hv }] });
      continue;
    }
    const ordered = orderReadings(list, readings.get(seg.text));
    const inContext = ordered.length > 1 && [...seg.text].length === 1 ? readingInContext(ordered, ...clause(segments, at)) : -1;
    const e = ordered[Math.max(0, inContext)]!;
    const rest = ordered.filter((x) => x !== e);
    tokens.push({
      text: seg.text,
      kind: "word",
      id: e.id,
      ...(inContext >= 0 ? { chosenBy: "context" as const } : {}),
      pinyin: e.pinyin,
      hanviet: e.hanviet.map((h) => ({ char: h.char, readings: h.readings })),
      vi: e.vi?.senses ?? null,
      en: e.en.senses,
      otherReadings: rest.length,
      ...(rest.length
        ? { others: rest.slice(0, MAX_OTHERS).map((o) => ({ id: o.id, pinyin: o.pinyin, vi: o.vi?.senses.slice(0, MAX_OTHER_SENSES) ?? null, ...(o.vi ? {} : { en: o.en.senses.slice(0, MAX_OTHER_SENSES) }) })) }
        : {}),
    });
  }
  return tokens;
}
