/**
 * Split Chinese text into dictionary words: the cheapest split, not the longest match. Longest match reads
 * 吃水果 as 吃水 + 果; counting an HSK word as cheaper than a rare one gives 吃 + 水果.
 */
export const MAX_WORD = 8;
const IS_HAN = /^\p{Script=Han}$/u;
const NUMERAL = /^[〇零一二两三四五六七八九十百千万几]$/;

/** What the splitter needs to know about a word: its HSK level, and whether it is only a proper noun. */
export interface WordInfo {
  hsk?: number;
  proper?: boolean;
}

/**
 * In the dictionary, but in running text nearly always two words: 国人 "compatriot" in 哪国人, 我去 "whoa" in 我去学校,
 * 美的 (a brand) in 美的地方. Chosen by hand from wrong splits seen in lesson sentences.
 */
const RARELY_ONE_WORD = new Set(
  "国人 我去 得很 上都 里人 家的 中的 美的 那是 这不 可不 点见 明和 家小 里加 人从 尔德 可加 我等 他用 面的 是日 一说 要有 要看 要说 你妈 你等 着呢 不着 在下 和好 说好 跟人 再不 有了 一家 形像 完了 不见了".split(" "),
);

/** Runs the costs get wrong. */
const FIXED: Record<string, string[]> = { 出现在: ["出现", "在"], 不只是: ["不只", "是"], 一遍地: ["一遍", "地"] };

function cost(word: string, chars: number, info: WordInfo | undefined, afterNumeral: boolean): number {
  if (!info) return 3; // one character that isn't in the dictionary
  if (chars === 1) return info.hsk ? 1.2 + info.hsk * 0.02 : 1.7;
  // 三十分 is 30 minutes or points, not 三 + 十分 "very"; two rare characters still cost more than this.
  if (RARELY_ONE_WORD.has(word) || (word === "十分" && afterNumeral)) return 3;
  if (info.hsk) return 1 + info.hsk * 0.02;
  return info.proper ? 1.4 : 1.3;
}

function splitRun(chars: string[], info: (w: string) => WordInfo | undefined): string[] {
  const n = chars.length;
  const best = new Array<number>(n + 1).fill(Infinity);
  const take = new Array<string[]>(n);
  best[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    for (let len = Math.min(MAX_WORD, n - i); len >= 1; len--) {
      const word = chars.slice(i, i + len).join("");
      const known = info(word);
      const fixed = FIXED[word];
      if (len > 1 && !known && !fixed) continue;
      const total = (fixed ? 1 : cost(word, len, known, i > 0 && NUMERAL.test(chars[i - 1]!))) + best[i + len]!;
      // On a tie the longer word, tried first, stays.
      if (total < best[i]! - 1e-9) { best[i] = total; take[i] = fixed ?? [word]; }
    }
  }
  const out: string[] = [];
  for (let i = 0; i < n; ) { const words = take[i]!; out.push(...words); i += [...words.join("")].length; }
  return out;
}

/** Runs of Han characters are split into words; anything else (Latin, digits, punctuation) passes through as is. */
export function segment(text: string, info: (w: string) => WordInfo | undefined): { text: string; han: boolean }[] {
  const chars = [...text];
  const out: { text: string; han: boolean }[] = [];
  for (let i = 0; i < chars.length; ) {
    const han = IS_HAN.test(chars[i]!);
    let j = i;
    while (j < chars.length && IS_HAN.test(chars[j]!) === han) j++;
    const run = chars.slice(i, j);
    if (han) for (const w of splitRun(run, info)) out.push({ text: w, han: true });
    else out.push({ text: run.join(""), han: false });
    i = j;
  }
  return out;
}

/** Every Han substring up to MAX_WORD long: the candidates to look up in one query. */
export function candidates(text: string): string[] {
  const chars = [...text];
  const set = new Set<string>();
  for (let i = 0; i < chars.length; i++) {
    for (let l = 1; l <= MAX_WORD && i + l <= chars.length; l++) {
      if (!IS_HAN.test(chars[i + l - 1]!)) break;
      set.add(chars.slice(i, i + l).join(""));
    }
  }
  return [...set];
}
