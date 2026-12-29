/** Lesson sentences from ou-chinese-language (Kỹ năng đọc 1, B01-B02) and how they should split. */
export const SENTENCES: { text: string; words: string[]; lesson: string; todo?: string }[] = [
  { lesson: "B01", text: "我不是留学生，我是老师。", words: ["我", "不是", "留学生", "，", "我", "是", "老师", "。"] },
  { lesson: "B01", text: "很高兴认识你。", words: ["很", "高兴", "认识", "你", "。"] },
  // 张华 is in CC-CEDICT as a name.
  { lesson: "B01", text: "我姓张，叫张华。", words: ["我", "姓", "张", "，", "叫", "张华", "。"] },
  // Known gap: CC-CEDICT has 国人 (compatriot) and no 哪国, so longest match gives 哪|国人.
  // Fixing it needs word frequencies (plan 001, open question 1).
  { lesson: "B01", text: "大卫是哪国人？", words: ["大卫", "是", "哪", "国", "人", "？"], todo: "longest match splits 哪|国人; needs word frequencies" },
  { lesson: "B02", text: "他是职员，在银行工作。", words: ["他", "是", "职员", "，", "在", "银行", "工作", "。"] },
  { lesson: "B02", text: "他有一个七岁的儿子，是小学生。", words: ["他", "有", "一个", "七", "岁", "的", "儿子", "，", "是", "小学生", "。"] },
];

/** The reading each word must come back with (its everyday one), and others that must be offered next to it. */
export const READINGS: { text: string; word: string; id: string; others?: string[] }[] = [
  { text: "他很高", word: "高", id: "高|高|gao1", others: ["Gāo"] },
  { text: "他还没还钱", word: "还", id: "还|還|hai2", others: ["huán"] },
  { text: "他还没还钱", word: "钱", id: "钱|錢|qian2" },
  { text: "行", word: "行", id: "行|行|xing2", others: ["háng"] },
  { text: "大", word: "大", id: "大|大|da4" },
  { text: "书", word: "书", id: "书|書|shu1" },
  { text: "他的书", word: "的", id: "的|的|de5" },
  { text: "这个东西", word: "东西", id: "东西|東西|dong1 xi5" },
  { text: "告诉我", word: "告诉", id: "告诉|告訴|gao4 su5" },
  { text: "后", word: "后", id: "后|後|hou4" },
  { text: "面", word: "面", id: "面|面|mian4" },
  { text: "长", word: "长", id: "长|長|chang2", others: ["zhǎng"] },
  { text: "教", word: "教", id: "教|教|jiao1" },
  { text: "錢", word: "錢", id: "钱|錢|qian2" },
];

/** Meanings the fixtures must hold every entry for, so ranking is tested against real competitors. */
export const MEANINGS = [
  { vi: "cảm thấy", en: "to feel" },
  { vi: "ăn cơm", en: "to eat" },
  { vi: "mưa", en: "to buy" },
  { vi: "mua", en: "to rain" },
];
