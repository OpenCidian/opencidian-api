/** Read queries over D1. Entries come back exactly as the release has them (the `data` column). */
import { classify, couldBePinyinPrefix, ftsPhrase, ftsText, pinyinKey, pinyinToneKey, type QueryKind } from "./pinyin.ts";

export interface Entry {
  id: string;
  simp: string;
  trad: string;
  pinyin: string;
  pinyinNum: string;
  hanviet: { char: string; trad?: string; readings: string[]; src: string; via?: string }[];
  vi: { senses: string[]; src: string; via?: string } | null;
  en: { senses: string[]; src: string };
  hsk?: { hsk2?: number; hsk3?: number; src: string };
  [k: string]: unknown;
}

type Row = { data: string };
const parse = (rows: Row[]) => rows.map((r) => JSON.parse(r.data) as Entry);

// CC-CEDICT writes a proper noun's pinyin with a capital ("高|高|Gao1", a surname); id is simp|trad|pinyin.
const PROPER = "substr(id, length(simp) + length(trad) + 3, 1) GLOB '[A-Z]'";
// Ranking for lists: HSK words first (lowest level first), proper nouns after ordinary words, then shorter words,
// then dictionary order.
const RANK = `ORDER BY hsk IS NULL, hsk, ${PROPER}, len, rowid`;
const RANK_E = RANK.replace("rowid", "e.rowid"); // joined with entries_fts, which has a rowid too

export async function getEntry(db: D1Database, id: string): Promise<Entry | null> {
  const r = await db.prepare("SELECT data FROM entries WHERE id = ?").bind(id).first<Row>();
  return r ? (JSON.parse(r.data) as Entry) : null;
}

export async function getChar(db: D1Database, ch: string): Promise<Record<string, unknown> | null> {
  const r = await db.prepare("SELECT data FROM chars WHERE char = ?").bind(ch).first<Row>();
  return r ? (JSON.parse(r.data) as Record<string, unknown>) : null;
}

/** Pinyin readings of characters, the most used first, for ordering the entries of a one-character word. */
export async function charReadings(db: D1Database, chars: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!chars.length) return out;
  const r = await db.prepare("SELECT char, data FROM chars WHERE char IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(chars)).all<Row & { char: string }>();
  for (const row of r.results) out.set(row.char, (JSON.parse(row.data) as { pinyin?: { readings: string[] } }).pinyin?.readings ?? []);
  return out;
}

/**
 * The entries of one word, the everyday reading first: HSK words, then ordinary words before proper nouns
 * (高 gāo before the surname Gāo), then the character's most used reading (还 hái before huán), then entries
 * with a Vietnamese meaning of their own before variant forms.
 */
export function orderReadings(list: Entry[], readings: string[] = []): Entry[] {
  const level = (e: Entry) => Math.min(e.hsk?.hsk3 ?? 99, e.hsk?.hsk2 ?? 99);
  const key = (e: Entry) => {
    const use = readings.indexOf(e.pinyin.toLowerCase());
    return [e.hsk ? 0 : 1, /^[A-Z]/.test(e.pinyinNum) ? 1 : 0, use < 0 ? 99 : use, level(e), e.vi ? 0 : 1, e.vi?.via || /variant of/.test(e.en.senses[0] ?? "") ? 1 : 0];
  };
  return list
    .map((e, i) => ({ e, k: [...key(e), i] }))
    .sort((a, b) => { const d = a.k.findIndex((v, n) => v !== b.k[n]); return d < 0 ? 0 : a.k[d]! - b.k[d]!; })
    .map((x) => x.e);
}

/** Exact simplified or traditional form first, the everyday reading on top, then words that start with it. */
export async function byHanzi(db: D1Database, q: string, limit: number): Promise<Entry[]> {
  // Every reading of the word is fetched, then ordered, then cut: a small limit must not drop the everyday one.
  const exact = await db.prepare(`SELECT data FROM entries WHERE simp = ?1 OR trad = ?1 ${RANK} LIMIT 50`).bind(q).all<Row>();
  const out = orderReadings(parse(exact.results), (await charReadings(db, [...q].length === 1 ? [q] : [])).get(q)).slice(0, limit);
  if (out.length < limit) {
    const more = await db
      .prepare(`SELECT data FROM entries WHERE simp > ?1 AND simp < ?1 || char(1114111) ${RANK} LIMIT ?2`)
      .bind(q, limit - out.length)
      .all<Row>();
    out.push(...parse(more.results));
  }
  return out;
}

/** Tone-exact when the query has tones ("jué", "jue2"), otherwise any tone ("jue"). */
export async function byPinyin(db: D1Database, q: string, limit: number): Promise<Entry[]> {
  const hasTone = /[1-5]/.test(q) || /[̀-ͯ]/.test(q.normalize("NFD"));
  const tone = hasTone ? pinyinToneKey(q) : null;
  const [col, key] = tone ? ["pinyin_tone_key", tone] : ["pinyin_key", pinyinKey(q)];
  if (!key) return [];
  const r = await db.prepare(`SELECT data FROM entries WHERE ${col} = ? ${RANK} LIMIT ?`).bind(key, limit).all<Row>();
  return parse(r.results);
}

/** Without diacritics: "bạn" and "bàn" are both "ban". */
const fold = (s: string) => ftsText(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** "bạn (ngôi thứ hai, khác với 您 (nín))" → "bạn": innermost brackets first. */
function noBrackets(s: string): string {
  const t = s.replace(/\([^()]*\)/g, " ");
  return t === s ? s : noBrackets(t);
}

/** One meaning, ready to compare: no notes in brackets, no "to", no trailing "rằng ..." ("cảm thấy rằng ..." is "cảm thấy"). */
function plainMeaning(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/\.{3}|…/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^to (?=\S)/, "")
    .replace(/ (rằng|that)$/, "");
}

/**
 * How far an entry is from being the everyday word for a meaning, lowest first. A sense that is exactly the query
 * comes first; there the HSK level counts, and so does the place of the meaning in the entry: 吃 (HSK 1, its first
 * sense) comes before 食用 (HSK 7) and 餐 (its second sense) for "to eat". The search itself ignores diacritics, so a
 * sense that only matches without them (桌子 "bàn" for "bạn") ranks after those that match as typed.
 */
function meaningScore(e: Entry, want: string, lang: "vi" | "en"): number {
  const senses = lang === "vi" ? (e.vi?.senses ?? []) : e.en.senses;
  const folded = fold(want);
  let best = Infinity;
  senses.forEach((s, i) => {
    noBrackets(s).split(/[;,]/).forEach((part, j) => {
      const p = plainMeaning(part);
      if (p === want) best = Math.min(best, i + j / 2);
      else if (fold(p) === folded) best = Math.min(best, 100 + i + j / 2);
    });
  });
  if (best < Infinity) return best + (e.hsk ? Math.min(e.hsk.hsk3 ?? 99, e.hsk.hsk2 ?? 99) : 10);
  const words = (t: string) => ` ${t.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  return senses.some((s) => words(s).includes(words(want))) ? 1000 : 2000;
}

/**
 * Meaning search (Vietnamese or English), with or without diacritics. Entries with a sense that is exactly the
 * query come first, everyday words on top (meaningScore); then HSK words, then FTS relevance.
 */
export async function byMeaning(db: D1Database, q: string, lang: "vi" | "en", limit: number): Promise<Entry[]> {
  const phrase = ftsPhrase(q);
  if (!phrase) return [];
  const r = await db
    .prepare(
      `SELECT e.data FROM entries_fts f JOIN entries e ON e.rowid = f.rowid
       WHERE entries_fts MATCH ? ORDER BY e.hsk IS NULL, bm25(entries_fts), e.len LIMIT ?`,
    )
    .bind(`${lang} : ${phrase}`, 2000)
    .all<Row>();
  const want = plainMeaning(q);
  return parse(r.results)
    .map((e, i) => ({ e, i, k: meaningScore(e, want, lang) }))
    .sort((a, b) => (a.k === b.k ? a.i - b.i : a.k - b.k))
    .slice(0, limit)
    .map((x) => x.e);
}

export interface LookupResult {
  q: string;
  kinds: QueryKind[];
  entries: (Entry & { match: QueryKind })[];
}

/** One box for everything: hanzi, pinyin (with or without tones) or Vietnamese. */
export async function lookup(db: D1Database, q: string, limit: number, by?: QueryKind): Promise<LookupResult> {
  const kinds = by ? [by] : classify(q);
  const seen = new Set<string>();
  const entries: LookupResult["entries"] = [];
  for (const kind of kinds) {
    if (entries.length >= limit) break;
    const n = limit - entries.length;
    const found = kind === "hanzi" ? await byHanzi(db, q, n) : kind === "pinyin" ? await byPinyin(db, q, n) : await byMeaning(db, q, "vi", n);
    for (const e of found) if (!seen.has(e.id)) { seen.add(e.id); entries.push({ ...e, match: kind }); }
  }
  return { q, kinds, entries };
}

/** Words (two characters or more) that contain a character, in its simplified or traditional form. */
export async function wordsWith(db: D1Database, ch: string, limit: number): Promise<Entry[]> {
  const r = await db
    .prepare(
      `SELECT e.data FROM entries_fts f JOIN entries e ON e.rowid = f.rowid
       WHERE entries_fts MATCH ? AND e.len > 1 ${RANK_E} LIMIT ?`,
    )
    .bind(`hanzi : "${ch}"`, limit)
    .all<Row>();
  return parse(r.results);
}

export interface Suggestion {
  id: string;
  simp: string;
  trad: string;
  pinyin: string;
  vi: string | null;
}

/** Search as you type: hanzi prefix, pinyin prefix (no tones), or the start of a Vietnamese meaning. */
export async function suggest(db: D1Database, q: string, limit: number): Promise<Suggestion[]> {
  const kinds = classify(q);
  let rows: Row[] = [];
  if (kinds[0] === "hanzi") {
    rows = (await db.prepare(`SELECT data FROM entries WHERE (simp >= ?1 AND simp < ?1 || char(1114111)) OR trad = ?1 ${RANK} LIMIT ?2`).bind(q, limit).all<Row>()).results;
  } else {
    const key = pinyinKey(q);
    if (kinds.includes("pinyin") || (!/[đơưăâêô]/i.test(q) && couldBePinyinPrefix(key))) {
      rows = (await db.prepare(`SELECT data FROM entries WHERE pinyin_key >= ?1 AND pinyin_key < ?1 || '{' ${RANK} LIMIT ?2`).bind(key, limit).all<Row>()).results;
    }
    const phrase = ftsPhrase(q, true);
    if (rows.length < limit && phrase) {
      const more = await db
        .prepare(`SELECT e.data FROM entries_fts f JOIN entries e ON e.rowid = f.rowid WHERE entries_fts MATCH ? ${RANK_E} LIMIT ?`)
        .bind(`vi : ${phrase}`, limit - rows.length)
        .all<Row>();
      rows = [...rows, ...more.results];
    }
  }
  const seen = new Set<string>();
  return parse(rows)
    .filter((e) => !seen.has(e.id) && seen.add(e.id))
    .map((e) => ({ id: e.id, simp: e.simp, trad: e.trad, pinyin: e.pinyin, vi: e.vi?.senses[0] ?? null }));
}

/** Entries whose simplified or traditional form is one of `words` (one query, any number of words). */
export async function entriesFor(db: D1Database, words: string[]): Promise<Map<string, Entry[]>> {
  const out = new Map<string, Entry[]>();
  if (!words.length) return out;
  const r = await db
    .prepare(`SELECT simp, trad, data FROM entries WHERE simp IN (SELECT value FROM json_each(?1)) OR trad IN (SELECT value FROM json_each(?1)) ${RANK}`)
    .bind(JSON.stringify(words))
    .all<Row & { simp: string; trad: string }>();
  for (const row of r.results) {
    const e = JSON.parse(row.data) as Entry;
    for (const w of new Set([row.simp, row.trad])) if (words.includes(w)) out.set(w, [...(out.get(w) ?? []), e]);
  }
  return out;
}
