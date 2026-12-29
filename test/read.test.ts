import assert from "node:assert/strict";
import { before, test } from "node:test";
import { annotate } from "../src/lib/annotate.ts";
import { byMeaning, getChar, lookup, suggest, wordsWith } from "../src/lib/queries.ts";
import { syncRelease } from "../src/lib/sync.ts";
import { testD1 } from "./d1.ts";
import { fixtureRelease } from "./helpers.ts";
import { CONTEXT, READINGS, SENTENCES, SPLITS } from "./sentences.ts";

let db: D1Database;
before(async () => {
  db = testD1().db;
  await syncRelease(db, fixtureRelease());
});

test("lookup by hanzi: exact word first, simplified or traditional", async () => {
  const r = await lookup(db, "觉得", 5);
  assert.deepEqual(r.kinds, ["hanzi"]);
  assert.equal(r.entries[0]!.id, "觉得|覺得|jue2 de5");
  assert.equal((await lookup(db, "覺得", 5)).entries[0]!.id, "觉得|覺得|jue2 de5");
});

test("one character with two pronunciations returns both (觉 jué, jiào)", async () => {
  const ids = (await lookup(db, "觉", 10)).entries.filter((e) => e.simp === "觉").map((e) => e.pinyin);
  assert.ok(ids.includes("jué") && ids.includes("jiào"), ids.join(","));
});

test("lookup by pinyin: with tone marks, tone numbers, or none", async () => {
  for (const q of ["jué de", "juéde", "jue2 de5", "juede", "jue de"]) {
    const r = await lookup(db, q, 5);
    assert.equal(r.kinds[0], "pinyin", q);
    assert.ok(r.entries.some((e) => e.id === "觉得|覺得|jue2 de5"), q);
  }
  // A tone that doesn't match finds nothing for that word.
  assert.ok(!(await lookup(db, "jue4 de5", 5, "pinyin")).entries.some((e) => e.id === "觉得|覺得|jue2 de5"));
});

test("lookup by Vietnamese, with or without diacritics: an exact sense ranks first", async () => {
  for (const q of ["cảm thấy", "cam thay"]) {
    const r = await lookup(db, q, 5);
    assert.ok(r.kinds.includes("vi"), q);
    const top = r.entries.filter((e) => e.match === "vi")[0]!;
    assert.equal(top.id, "觉得|覺得|jue2 de5", q);
  }
});

test("search by English meaning", async () => {
  const r = await byMeaning(db, "to feel", "en", 8);
  const ids = r.map((e) => e.id);
  assert.ok(ids.includes("觉|覺|jue2") && ids.includes("感觉|感覺|gan3 jue2"), ids.join(", "));
});

test("words with a character: HSK words first, the character itself left out", async () => {
  const r = await wordsWith(db, "觉", 10);
  assert.ok(r.length > 3);
  assert.ok(r.every((e) => e.simp.includes("觉") && [...e.simp].length > 1));
  assert.equal(r[0]!.hsk?.hsk3 ?? r[0]!.hsk?.hsk2, 1, "an HSK 1 word first");
  assert.ok(r.slice(0, 5).some((e) => e.simp === "觉得"));
});

test("a character record carries its Hán Việt and breakdown", async () => {
  const c = (await getChar(db, "说")) as { hanviet: { readings: string[] }; decomposition: { ids: string } };
  assert.equal(c.hanviet.readings[0], "thuyết");
  assert.equal(c.decomposition.ids, "⿰讠兑");
});

test("suggest: hanzi prefix and pinyin prefix", async () => {
  assert.ok((await suggest(db, "觉", 8)).some((s) => s.simp === "觉得"));
  assert.ok((await suggest(db, "jued", 8)).some((s) => s.simp === "觉得"));
});

for (const s of SENTENCES) {
  test(`annotate a lesson sentence (${s.lesson}): ${s.text}`, async () => {
    const tokens = await annotate(db, s.text);
    assert.deepEqual(tokens.map((t) => t.text), s.words);
    for (const t of tokens.filter((t) => t.kind === "word")) {
      assert.ok(t.pinyin, t.text);
      assert.equal(t.hanviet!.length, [...t.text].length, t.text);
    }
  });
}

for (const x of READINGS) {
  test(`annotate picks the everyday reading: ${x.word} in ${x.text}`, async () => {
    const t = (await annotate(db, x.text)).find((t) => t.text === x.word)!;
    assert.equal(t.id, x.id);
    assert.equal((await lookup(db, x.word, 1)).entries[0]!.id, x.id, "lookup agrees, even with limit 1");
    for (const py of x.others ?? []) assert.ok(t.others!.some((o) => o.pinyin === py), py);
  });
}

for (const s of SPLITS) {
  test(`split: ${s}`, async () => {
    assert.equal((await annotate(db, s.replaceAll("|", ""))).map((t) => t.text).join("|"), s);
  });
}

for (const x of CONTEXT) {
  test(`in context: ${x.word}${x.nth ?? ""} in ${x.text} is ${x.pinyin}`, async () => {
    const tokens = await annotate(db, x.text);
    // The character may be inside a longer word (背着): then that word's pinyin must have the reading.
    const t = tokens.filter((t) => t.text.includes(x.word))[(x.nth ?? 1) - 1]!;
    assert.ok(t.pinyin!.split(" ").includes(x.pinyin), `${t.text} ${t.pinyin}`);
    if (x.trad) assert.ok(t.id!.split("|")[1]!.includes(x.trad), String(t.id));
  });
}

test("meaning search: everyday words first", async () => {
  assert.ok((await byMeaning(db, "bạn", "vi", 3)).some((e) => e.simp === "你"), "a sense with nested brackets");
  const top = async (m: string, lang: "vi" | "en", n: number) => (await byMeaning(db, m, lang, n)).map((e) => e.simp);
  assert.equal((await top("cảm thấy", "vi", 3))[0], "觉得");
  assert.deepEqual(await top("to eat", "en", 2), ["吃", "吃饭"]);
  assert.equal((await top("eat", "en", 1))[0], "吃");
  assert.equal((await top("ăn cơm", "vi", 1))[0], "吃饭");
  assert.equal((await top("mua", "vi", 1))[0], "买", "as typed before mưa");
  assert.equal((await top("mưa", "vi", 1))[0], "雨", "as typed before mua");
});

test("annotate gives Hán Việt for every character of a word", async () => {
  const t = (await annotate(db, "认识")).find((x) => x.text === "认识")!;
  assert.deepEqual(t.hanviet!.map((h) => h.readings[0]), ["nhận", "thức"]);
});
