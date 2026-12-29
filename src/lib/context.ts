/**
 * Which reading a one-character word has in its sentence, from the words next to it: 还 is huán before 钱, 只 is zhī
 * after a number. Rules written by hand for common characters; the first that fits wins, and with none the everyday
 * reading stays. A rule is only here when it is nearly always right.
 */
interface Rule {
  /** CC-CEDICT pinyin, and the traditional form when two entries sound the same (面 is 麵 after 碗). */
  py: string;
  trad?: string;
  prev?: Set<string>;
  next?: Set<string>;
  /** The word before is a number, or 这, 那, 每… : a measure word follows. */
  counted?: true;
  /** An earlier word of the same clause (以 … 为). */
  earlier?: string;
}

const set = (s: string) => new Set(s.split(" "));
/** Stands for the start or end of a clause. */
const EDGE = "^";
const COUNTED = /^(?:[〇零一二两三四五六七八九十百千万几\d]+|这|那|哪|每|某|各|好几|第.+)$/;

const RULES: Record<string, Rule[]> = {
  还: [
    { py: "huan2", next: set("钱 书 清 债 账 贷 贷款 房贷 车 伞 东西 信用卡 给") },
    { py: "huan2", prev: set("没 没有 要 想 来 去 能 忘 忘了 不"), next: set("^ 了") },
  ],
  得: [
    { py: "de2", next: set("病 奖 分 第一 冠军 感冒 癌症 重病 满分 金牌 高分 流感") },
    { py: "dei3", prev: set("^ 我 你 您 他 她 我们 你们 他们 她们 咱们 咱 就 都 也 还 总 可 又 今天 明天 现在 以后 必 那 谁 大家 学生 孩子 一定") },
  ],
  地: [
    { py: "di4", next: set("上 下 里") },
    { py: "di4", prev: set("^ 块 片 这 那 种 扫 拖 从 的 满 在") },
  ],
  长: [{ py: "zhang3", next: set("出 出来 满 在 成 着 胖 高 得") }],
  只: [{ py: "zhi1", counted: true }],
  觉: [{ py: "jiao4", counted: true }, { py: "jiao4", prev: set("睡 大 午 懒 好 个 着 小 一点儿 睡着 不着") }],
  为: [{ py: "wei2", earlier: "以" }, { py: "wei2", earlier: "称" }, { py: "wei2", prev: set("称 改 选 译 视 分 变 名 定 评 称之 转换 转变 引 一般") }],
  种: [
    { py: "zhong3", counted: true },
    { py: "zhong4", next: set("树 花 菜 地 田 草 瓜 果树 水稻 玉米 粮食 蔬菜 水果 瓜果 小麦 茶 着 满 上 下 了") },
  ],
  干: [{ py: "gan1", trad: "乾", prev: set("很 太 晒 擦 吹 口 变 晾 烘 有点 有点儿 嘴 特别 非常 更 发") }],
  倒: [
    { py: "dao3", prev: set("摔 跌 滑 晕 病 推 打 刮 跑 吹 绊") },
    { py: "dao3", next: set("下 塌 闭 在 地") },
  ],
  行: [{ py: "hang2", counted: true }],
  数: [{ py: "shu3", next: set("一下 数 钱 到 了 着 星星 一 不 数字 也") }, { py: "shu3", prev: set("一"), next: set("^") }],
  背: [{ py: "bei1", next: set("着 书包 包 孩子 起 起来 了 回 回家 在") }],
  转: [{ py: "zhuan4", next: set("圈 圈儿 一圈 来 个") }],
  空: [{ py: "kong4", prev: set("有 没 没有 抽") }],
  假: [
    { py: "jia4", prev: set("请 请了 放 休 天 周 个月 产") },
    { py: "jia4", earlier: "请", next: set("^ 了 吗 吧 可以") },
    { py: "jia4", earlier: "放", next: set("^ 了 吗 吧 可以") },
  ],
  弹: [
    { py: "tan2", next: set("钢琴 琴 吉他 古筝 琵琶 了 得 一 着 奏") },
    { py: "tan2", prev: set("会 在 喜欢 学 想 能") },
  ],
  调: [{ py: "tiao2", next: set("低 高 好 大 小 成 一下 味 到 一 空调 音量") }],
  量: [{ py: "liang2", next: set("一下 体温 血压 身高 尺寸 体重 了 一 着") }],
  重: [{ py: "chong2", next: set("做 写 来 看 读 说 建 开 修 拍 考 听 走 学") }],
  盛: [{ py: "cheng2", next: set("饭 汤 菜 满 了 一 着") }],
  系: [{ py: "ji4", next: set("安全带 鞋带 领带 上 好 紧 着 围巾") }],
  面: [{ py: "mian4", trad: "麵", prev: set("吃 煮 碗 做 买 炒 下 揉 擀 鸡蛋 牛肉 羊肉 西红柿") }],
  里: [{ py: "li3", trad: "里", counted: true }],
  表: [{ py: "biao3", trad: "錶", prev: set("块 手 戴 修 只") }],
  发: [{ py: "fa4", prev: set("理 剪 白 黑 长 短") }, { py: "fa4", earlier: "理", prev: set("个 了 次") }],
};

interface Candidate { trad: string; pinyinNum: string }

/** The index in `list` of the reading that fits, or -1 when no rule applies. `words`: the clause, in order. */
export function readingInContext(list: Candidate[], words: string[], at: number): number {
  const prev = words[at - 1] ?? EDGE;
  const next = words[at + 1] ?? EDGE;
  // 姓高: a surname.
  if (prev === "姓" || prev === "贵姓") return list.findIndex((e) => /^[A-Z]/.test(e.pinyinNum));
  for (const r of RULES[words[at]!] ?? []) {
    const counted = COUNTED.test(prev);
    if (r.counted && !counted) continue;
    if (r.prev && !r.prev.has(prev)) continue;
    if (r.next && !r.next.has(next)) continue;
    if (r.earlier && !words.slice(0, at).includes(r.earlier)) continue;
    const i = list.findIndex((e) => e.pinyinNum === r.py && (!r.trad || e.trad === r.trad));
    if (i >= 0) return i;
  }
  return -1;
}
