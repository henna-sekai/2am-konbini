// キャラ定義。数値は全部 tick（60tick = 1秒）か整数ポイント。描画の情報は入れない。
//
// 属性（attr）は両陣営で共通の 3 すくみの「ことば」:
//   0 = おねだり（ねだる・値切る・交換しろ）  ← レシートで返せる
//   1 = とびだし（投げる・伸ばす・突っこむ）  ← スキャンで返せる
//   2 = めいわく（おどかす・燃やす・にらむ）  ← ルールで返せる
export const ATTR = {ASK: 0, RUSH: 1, TROUBLE: 2};

// 店員の技。「構え」を出し、active の間に同じ attr の攻撃が当たると反撃になる。
const tech = (id, attr) => ({id, kind: "tech", attr, active: 22, recover: 16});

// 妖怪の攻撃。min〜max は溜め（ボタンを押している間のびる）、そのあと hits の時刻に当たる。
//   hits: {at: 攻撃開始からの tick, attr, dmg, fake}   fake は当たらない「おどし」
const atk = (id, attr, min, max, at, dmg, rec) =>
  ({id, kind: "attack", attr, min, max, hits: [{at, attr, dmg}], recover: rec});

export const CHARS = {
  rei: {
    id: "rei", role: "clerk", hp: 100,
    moves: [tech("receipt", 0), tech("scan", 1), tech("rule", 2)],
    special: {id: "yokuarukoto", kind: "super", dmg: 30, freeze: 96},
  },

  // すなお。予告が長く、後半だけフェイントを覚える。弱点: レシート（期限）
  tofu: {
    id: "tofu", role: "yokai", hp: 250, weak: 0,
    moves: [
      atk("koukan", 0, 34, 90, 50, 8, 34),
      atk("nage", 1, 30, 90, 44, 7, 34),
      atk("kasa", 2, 32, 90, 48, 8, 34),
    ],
    // 200年前の豆腐: 投げると見せかけて止まり（fake）、期限シールを見せてくる
    special: {id: "tofu200", kind: "attack", attr: 0, min: 50, max: 50, big: true, recover: 50,
      hits: [{at: 62, attr: 1, dmg: 0, fake: true}, {at: 132, attr: 0, dmg: 20}]},
    ai: {gap: [34, 62], hold: [0, 22], weights: [5, 3, 3], feint: [0, 25], chain: [0, 20], read: 0},
  },

  // はやい。続けて来る。大技は「舌41回スキャン」の連打を全部読み取る。弱点: スキャン
  chochin: {
    id: "chochin", role: "yokai", hp: 275, weak: 1,
    moves: [
      atk("point", 0, 26, 80, 42, 8, 28),
      atk("shita", 1, 20, 80, 34, 7, 26),
      atk("honoo", 2, 26, 80, 42, 8, 30),
    ],
    special: {id: "shita41", kind: "attack", attr: 1, min: 50, max: 50, big: true, recover: 46,
      hits: [{at: 54, attr: 1, dmg: 5}, {at: 88, attr: 1, dmg: 5}, {at: 119, attr: 1, dmg: 5},
        {at: 147, attr: 1, dmg: 5}, {at: 190, attr: 1, dmg: 7}]},
    ai: {gap: [24, 46], hold: [0, 16], weights: [3, 6, 3], feint: [8, 25], chain: [35, 55], read: 0},
  },

  // くせもの。溜めとフェイントでずらし、よく使う技を読んでくる。弱点: ルール
  hitotsume: {
    id: "hitotsume", role: "yokai", hp: 290, weak: 2,
    moves: [
      atk("konoha", 0, 26, 96, 42, 9, 30),
      atk("zutsuki", 1, 24, 96, 38, 9, 30),
      atk("nirami", 2, 26, 96, 42, 9, 30),
    ],
    // にらめっこ: 開きかけて閉じる（fake）×2 → 本当に開く
    special: {id: "niramekko", kind: "attack", attr: 2, min: 50, max: 50, big: true, recover: 50,
      hits: [{at: 52, attr: 2, dmg: 0, fake: true}, {at: 98, attr: 2, dmg: 0, fake: true}, {at: 166, attr: 2, dmg: 24}]},
    ai: {gap: [24, 54], hold: [0, 44], weights: [3, 3, 4], feint: [25, 45], chain: [15, 30], read: 45},
  },
};
export const YOKAI = ["tofu", "chochin", "hitotsume"];
