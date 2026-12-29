/** Lesson sentences from ou-chinese-language (Kỹ năng đọc 1, B01-B02) and how they should split. */
export const SENTENCES: { text: string; words: string[]; lesson: string }[] = [
  { lesson: "B01", text: "我不是留学生，我是老师。", words: ["我", "不是", "留学生", "，", "我", "是", "老师", "。"] },
  { lesson: "B01", text: "很高兴认识你。", words: ["很", "高兴", "认识", "你", "。"] },
  // 张华 is in CC-CEDICT as a name.
  { lesson: "B01", text: "我姓张，叫张华。", words: ["我", "姓", "张", "，", "叫", "张华", "。"] },
  // CC-CEDICT has 国人 (compatriot): longest match gave 哪|国人.
  { lesson: "B01", text: "大卫是哪国人？", words: ["大卫", "是", "哪", "国", "人", "？"] },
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

/** Our own sentences, split as they should be, where longest match goes wrong or the costs could. */
export const SPLITS = [
  "我|不|知道", "他|在|吃|水果", "你|有|什么|事情", "我|不|愿意", "这|是|一|家|公司", "他|在|教室", "我|在|洗|衣服",
  "这|本|书|不|便宜", "他|从小|学习|汉语", "请|把|手机|给|我", "他|想|睡觉", "三十|分钟", "他|出现|在|门口",
  "我|去|学校", "她|是|哪|国|人", "今天|十分|冷", "等|十|分钟", "他|是|中国人", "这个|菜|很|好吃", "我们|去|火车站",
];

/** Our own sentences: the reading the character has there. `word` is its first occurrence unless `nth` says otherwise. */
export const CONTEXT: { text: string; word: string; pinyin: string; trad?: string; nth?: number }[] = [
  { text: "他还没还钱", word: "还", pinyin: "hái" },
  { text: "他还没还钱", word: "还", nth: 2, pinyin: "huán" },
  { text: "我去图书馆还书", word: "还", pinyin: "huán" },
  { text: "他还在家", word: "还", pinyin: "hái" },
  { text: "你得早点睡", word: "得", pinyin: "děi" },
  { text: "他跑得快", word: "得", pinyin: "de" },
  { text: "他得奖了", word: "得", pinyin: "dé" },
  { text: "他慢慢地走", word: "地", pinyin: "de" },
  { text: "这块地很大", word: "地", pinyin: "dì" },
  { text: "这条路很长", word: "长", pinyin: "cháng" },
  { text: "树上长出新叶子", word: "长", pinyin: "zhǎng" },
  { text: "我有两只猫", word: "只", pinyin: "zhī" },
  { text: "我只有一个", word: "只", pinyin: "zhǐ" },
  { text: "睡了一觉", word: "觉", pinyin: "jiào" },
  { text: "以他为例", word: "为", pinyin: "wéi" },
  { text: "我为你高兴", word: "为", pinyin: "wèi" },
  { text: "这种花很香", word: "种", pinyin: "zhǒng" },
  { text: "他在院子里种花", word: "种", pinyin: "zhòng" },
  { text: "衣服晒干了", word: "干", pinyin: "gān", trad: "乾" },
  { text: "你在干什么", word: "干", pinyin: "gàn" },
  { text: "他摔倒了", word: "倒", pinyin: "dǎo" },
  { text: "她会弹钢琴", word: "弹", pinyin: "tán" },
  { text: "我请了三天假", word: "假", pinyin: "jià" },
  { text: "这是假的", word: "假", pinyin: "jiǎ" },
  { text: "他背着书包", word: "背", pinyin: "bēi" },
  { text: "我量一下体温", word: "量", pinyin: "liáng" },
  { text: "请重写一次", word: "重", pinyin: "chóng" },
  { text: "这个箱子很重", word: "重", pinyin: "zhòng" },
  { text: "我想吃面", word: "面", pinyin: "miàn", trad: "麵" },
  { text: "他姓高", word: "高", pinyin: "Gāo" },
  { text: "他很高", word: "高", pinyin: "gāo" },
  { text: "他背上有一只鸟", word: "背", pinyin: "bèi" },
  { text: "我想请几天假", word: "假", pinyin: "jià" },
  { text: "他睡不着觉", word: "觉", pinyin: "jiào" },
  { text: "他想理个发", word: "发", pinyin: "fà" },
  { text: "请数一数", word: "数", nth: 2, pinyin: "shǔ" },
  { text: "写了三行字", word: "行", pinyin: "háng" },
  { text: "这样不行", word: "行", pinyin: "xíng" },
];
