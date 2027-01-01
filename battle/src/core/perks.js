// レベルアップの強化。apply は店員の m（補正値）だけを変える。run = true は行列側の効果
const add = (k, n) => m => { m[k] += n; }, pow = (a, n) => m => { m.p[a] += n; };
export const PERKS = {
  rec: {name: "長いレシート", desc: "レシートの威力 +60%", attr: 0, max: 3, apply: pow(0, 60)},
  sca: {name: "高速スキャナー", desc: "スキャンの威力 +60%", attr: 1, max: 3, apply: pow(1, 60)},
  rul: {name: "巨大ルール看板", desc: "ルールの威力 +60%", attr: 2, max: 3, apply: pow(2, 60)},
  eye: {name: "神の目", desc: "「神対応」の時間が長くなる", max: 2, apply: add("perf", 4)},
  tea: {name: "あったか肉まん", desc: "平穏を 35 回復", max: 99, heal: 35},
  fire: {name: "必殺ノート", desc: "必殺ゲージ +50%", max: 2, apply: add("gauge", 50)},
  comb: {name: "ノリノリ接客", desc: "10コンボから威力 +50%", max: 2, apply: add("comb", 50)},
  queue: {name: "整理券", desc: "お客様が待てる時間 +40%", max: 2, run: true},
  breath: {name: "深呼吸", desc: "神対応するたび平穏 +2", max: 2, apply: add("heal", 2)},
  card: {name: "ポイントカード", desc: "もらえるXP +35%", max: 2, run: true},
  badge: {name: "研修中バッジ", desc: "ミスを1回なかったことに（波ごとに復活）", max: 2, run: true},
  // ここから下は、遊ぶと解放される
  domino: {name: "ドミノ倒し", desc: "倒すと次のお客様に 30%ダメージ", max: 2, run: true, lock: "混みはじめ に到達"},
  edge: {name: "崖っぷち接客", desc: "平穏35以下で威力 2倍", max: 1, apply: add("edge", 100), lock: "丑三つ時 に到達"},
  just: {name: "ガードの達人", desc: "ジャストガードでもスキができる", max: 1, apply: add("just", 1), lock: "最終ラッシュ に到達"},
  four: {name: "四段接客", desc: "スキに技を4つつなげる", max: 1, apply: add("chain", 1), lock: "ボス に到達"},
  motto: {name: "決め台詞", desc: "必殺 +60%、使うと平穏 +10", max: 2, apply: add("sup", 60), lock: "一夜を守りきる"},
};
export const UNLOCK_AT = {domino: 1, edge: 2, just: 3, four: 4, motto: 5};     // 到達した波の番号（5 = クリア）
export const openPerks = best => Object.keys(PERKS).filter(k => !UNLOCK_AT[k] || best >= UNLOCK_AT[k]);
