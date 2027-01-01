// 純粋なバトル。描画・時刻・乱数・DOM を一切使わない。
//   next = step(state, [input0, input1])   （state を直接進める。複製は clone）
// 左右どちらの席にも、店員でも妖怪でも座れる。入力は両陣営とも同じ 5 ボタンのビット。
import {CHARS, kitOf} from "./chars.js";

export const TPS = 60;
export const BTN = {A: 1, B: 2, C: 4, GUARD: 8, SUPER: 16};
export const INPUT_MASK = 31;
export const RULES = {
  version: 2,
  clock: 60 * TPS,       // 午前2時 → 3時。1秒 = 店の1分
  intro: 70,
  grace: 3,              // 見た目の着弾から判定までの猶予。少し遅れた入力も拾う
  perfect: 10,           // 判定までこの tick 以内に出した技は「神対応」
  justGuard: 8,
  guardLag: 9,
  buffer: 7,
  lock: 15,              // 追撃 1 発の長さ
  openGood: 92, openPerfect: 116,
  hurt: 24, guardStun: 12,
  feintCost: 8,
  stringGap: 36,         // 連携（攻撃中に次のボタンを足す）の間かく
};

// spd: 速さ%、dm: 攻撃の強さ%、str: 連携で足せる数、seq: 復唱の長さ、q: 足した属性、m: 店員の強化
export const NOMOD = {p: [0, 0, 0], perf: 0, gauge: 0, comb: 0, edge: 0, heal: 0, just: 0, chain: 0, sup: 0, shield: 0};
export const fighter = (char, o = {}) => ({
  spd: 100, dm: 100, str: 0, seq: 3, q: [], m: {...NOMOD, p: [0, 0, 0]},
  char, hp: CHARS[char].hp, gauge: 0,
  st: "idle", t: 0,      // 状態と、その経過 tick
  mv: -1,                // 0-2 = 技、3 = 大技/必殺
  hit: 0,                // 次に来る hits の番号
  ok: 0,                 // 連続攻撃のうち、相手に返された数
  len: 0,                // open / recover / hurt の長さ
  feint: 0,              // この攻撃でフェイントを使ったか
  chain: 0, used: 0, last: -1,   // 追撃の段数・使った技・直前の技
  prev: 0, buf: 0, bufT: 0,
  combo: 0, maxCombo: 0, perfect: 0, counter: 0, just: 0, taken: 0, miss: 0, supers: 0,
  ...o,
});

export function createBattle({left = "rei", right = "tofu"} = {}) {
  return {v: RULES.version, tick: 0, clock: RULES.clock, freeze: 0, phase: "intro", winner: -1, how: "", f: [fighter(left), fighter(right)], side: null, ev: []};
}
export const clone = s => ({...s, f: s.f.map(f => ({...f, q: f.q.slice(), m: {...f.m, p: f.m.p.slice()}})), side: s.side && {...s.side}, ev: []});
export const moveOf = f => f.mv < 0 ? null : f.mv === 3 ? kitOf(f.char, f.spd).special : kitOf(f.char, f.spd).moves[f.mv];
// いま出している攻撃の着弾の一覧（連携・復唱で足した分も）
export function hitsOf(f) {
  const mv = moveOf(f); if (!mv || !mv.hits) return [];
  if (mv.seq) return f.q.map((attr, i) => ({at: mv.lead + i * mv.step, attr, dmg: mv.dmg, blind: true}));
  if (!f.q.length) return mv.hits;
  const l = mv.hits[mv.hits.length - 1], g = Math.max(24, Math.floor(RULES.stringGap * 100 / f.spd)); return [...mv.hits, ...f.q.map((attr, i) => ({at: l.at + g * (i + 1), attr, dmg: l.dmg}))];
}

const go = (f, st, len = 0) => { f.st = st; f.t = 0; f.len = len; if (st === "idle" || st === "open" || st === "hurt") { f.mv = -1; } };
const gain = (f, n) => { f.gauge = Math.min(100, f.gauge + Math.floor(n * (100 + f.m.gauge) / 100)); };
// 店員の与ダメージ。強化は全部ここで足す
const power = (f, attr, n) => Math.floor(n * (100 + (attr < 0 ? f.m.sup : f.m.p[attr]) + (f.combo >= 10 ? f.m.comb : 0) + (f.hp <= 35 ? f.m.edge : 0)) / 100);
const openUp = (d, a, len) => { d.chain = 0; d.used = 0; d.last = -1; a.q = []; go(a, "open", len); };

function damage(s, i, n) {           // i が n 受ける
  const f = s.f[i]; f.hp = Math.max(0, f.hp - n); return n;
}
function bump(f) { f.combo++; if (f.combo > f.maxCombo) f.maxCombo = f.combo; }

// 席 i の着弾を、相手の構えで判定する
// 守る側が攻撃を受ける。強化の「身代わり」があれば無効にする
function suffer(s, i, n, stun) {
  const d = s.f[i]; if (d.m.shield > 0) { d.m.shield--; go(d, "idle"); return 0; }
  d.combo = 0; d.taken += n; damage(s, i, n); gain(d, 9); go(d, "hurt", stun); return n;
}
function resolve(s, i, h, last) {
  const a = s.f[i], d = s.f[1 - i], mv = moveOf(a), dm = moveOf(d);
  const total = hitsOf(a).filter(x => !x.fake).length, hard = n => Math.ceil(n * a.dm / 100);
  const e = (k, o) => s.ev.push({k, by: i, attr: h.attr, big: !!mv.big, hit: a.hit, ...o});
  if (h.fake) { e("fake"); return; }
  if (d.st === "tech" && dm.kind === "tech" && d.t <= dm.active) {
    if (dm.attr === h.attr) {
      const perfect = d.t <= RULES.perfect + d.m.perf;
      bump(d); d.counter++; if (perfect) d.perfect++;
      a.ok++;
      const dmg = damage(s, i, power(d, h.attr, (perfect ? 11 : 7) + (mv.big ? 4 : 0) + Math.min(5, d.combo >> 2))); if (perfect) d.hp = Math.min(CHARS[d.char].hp, d.hp + d.m.heal);
      gain(d, perfect ? 24 : 16); gain(a, 7);
      s.freeze = perfect ? 11 : 7;
      go(d, "idle");
      e("counter", {perfect, dmg, n: a.ok, of: total, last});
      if (last) {
        const all = a.ok === total;
        if (all) openUp(d, a, (perfect ? RULES.openPerfect : RULES.openGood) + (mv.big ? 30 : 0)); else go(a, "recover", mv.recover);
      }
      return;
    }
    d.miss++; gain(a, 10); s.freeze = 8; const dmg = suffer(s, 1 - i, hard(Math.ceil(h.dmg * 5 / 4)), RULES.hurt + 6);
    e("hit", {dmg, wrong: true, saved: !dmg}); return;
  }
  if (d.st === "guard" && !mv.big) {
    gain(a, 5);
    if (d.t <= RULES.justGuard) { d.just++; bump(d); gain(d, 12); s.freeze = 6; e("just"); if (last) { if (d.m.just) openUp(d, a, RULES.openGood); else go(a, "recover", mv.recover + 16); } return; }
    const dmg = damage(s, 1 - i, Math.max(1, hard(h.dmg) >> 2)); d.taken += dmg; gain(d, 2); s.freeze = 3; go(d, "guardstun", RULES.guardStun); e("guard", {dmg}); return;
  }
  const broke = d.st === "guard";
  gain(a, 10); s.freeze = mv.big ? 12 : 8; const dmg = suffer(s, 1 - i, hard(h.dmg), RULES.hurt);
  e("hit", {dmg, broke, saved: !dmg});
}

// 割り込み客: 正面の客とは別に、横から 1 回だけ攻撃してくる。s.side = {char, attr, t, at, dmg, id}
function resolveSide(s) {
  const x = s.side, i = s.f[0].char === "rei" ? 0 : 1, d = s.f[i], dm = moveOf(d); s.side = null;
  const e = (k, o) => s.ev.push({k, by: 1 - i, side: true, attr: x.attr, id: x.id, char: x.char, ...o});
  if (d.st === "tech" && dm.kind === "tech" && d.t <= dm.active && dm.attr === x.attr) { const perfect = d.t <= RULES.perfect + d.m.perf; bump(d); d.counter++; if (perfect) d.perfect++; gain(d, perfect ? 20 : 14); go(d, "idle"); s.freeze = perfect ? 10 : 7; if (perfect) d.hp = Math.min(CHARS[d.char].hp, d.hp + d.m.heal); e("counter", {perfect, dmg: 0, n: 1, of: 1, last: true}); return; }
  if (d.st === "guard") { if (d.t <= RULES.justGuard) { d.just++; bump(d); gain(d, 12); s.freeze = 6; e("just"); return; } const dmg = damage(s, i, Math.max(1, x.dmg >> 2)); d.taken += dmg; s.freeze = 3; go(d, "guardstun", RULES.guardStun); e("guard", {dmg}); return; }
  const wrong = d.st === "tech"; if (wrong) d.miss++; s.freeze = 8; const dmg = suffer(s, i, x.dmg, RULES.hurt - 4); e("hit", {dmg, wrong, saved: !dmg});
}

// 追撃: 相手がひるんでいる間の技。3 種類をつなぐと「三段接客」
function followUp(s, i, mv) {
  const f = s.f[i], o = s.f[1 - i], c = CHARS[o.char];
  const same = f.last === mv, weak = c.weak === mv;
  f.chain++; f.used |= 1 << mv; f.last = mv; bump(f);
  const len = 3 + f.m.chain, fin = f.chain >= len, trio = f.chain === 3 && f.used === 7;
  let dmg = same ? 2 : weak ? 7 : 4; if (trio) dmg += 7; if (f.chain > 3) dmg += 8; dmg = power(f, mv, dmg);
  damage(s, 1 - i, dmg); gain(f, 3); gain(o, 3);
  s.freeze = trio ? 12 : 3;
  f.mv = mv; f.st = "follow"; f.t = 0;
  s.ev.push({k: "follow", by: i, attr: mv, dmg, weak: weak && !same, same, n: f.chain, trio});
  if (fin) go(o, "recover", trio ? 54 : 34);
}

function useSuper(s, i) {
  const f = s.f[i], o = s.f[1 - i], sp = CHARS[f.char].special;
  f.hp = Math.min(CHARS[f.char].hp, f.hp + (f.m.sup ? 10 : 0));
  const back = (o.st === "charge" || o.st === "strike") && o.mv === 3;   // 大技に合わせると大技返し
  f.gauge = 0; f.supers++; bump(f); f.chain = 0; f.used = 0; f.last = -1;
  const dmg = damage(s, 1 - i, power(f, -1, back ? sp.dmg * 3 / 2 : sp.dmg));
  s.freeze = sp.freeze;
  // ボスの復唱には、2 つ分まとめて返す。残りは自分で返す
  if (s.gate && o.mv === 3 && moveOf(o).seq) {
    go(f, "idle"); if (s.side) { s.ev.push({k: "sideoff", id: s.side.id}); s.side = null; }
    let done = false; if (o.st === "charge") { o.seq = Math.max(1, o.seq - 2); o.q.length = Math.min(o.q.length, o.seq); } else { o.hit += 2; o.ok += 2; const h = hitsOf(o)[o.hit]; if (h) o.t = h.at - moveOf(o).step; else { done = o.ok >= o.q.length; if (done) openUp(f, o, RULES.openGood); else go(o, "recover", 40); } }
    s.ev.push({k: "super", by: i, dmg, back: true, cut: true, done}); return;
  }
  go(f, "idle"); openUp(f, o, RULES.openGood);
  if (s.side) { s.ev.push({k: "sideoff", id: s.side.id}); s.side = null; }
  s.ev.push({k: "super", by: i, dmg, back, side: false});
}

function act(s, i, held) {
  const f = s.f[i], o = s.f[1 - i], c = {...kitOf(f.char, f.spd)};
  const urgent = s.side && s.side.at + RULES.grace - s.side.t <= 24;     // 横からの着弾が近い間は、追撃より返しを優先する
  const take = bits => { if (f.buf & bits) { const b = f.buf & bits & -(f.buf & bits); f.buf = 0; return b; } return 0; };
  const pick = () => { const b = take(7); return b ? (b === 1 ? 0 : b === 2 ? 1 : 2) : -1; };
  f.t++;
  const mv = moveOf(f);
  switch (f.st) {
    case "idle": case "guard": {
      if (f.gauge >= 100 && take(BTN.SUPER)) {
        if (c.special.kind === "super") { useSuper(s, i); return; }
        f.gauge = 0; f.mv = 3; f.st = "charge"; f.t = 0; f.feint = 1; f.hit = 0; f.ok = 0; f.q = []; s.freeze = 30;
        s.ev.push({k: "big", by: i, id: c.special.id}); return;
      }
      if (f.st === "guard" && ((held & BTN.GUARD) || f.t < RULES.guardLag)) return;
      if (f.st === "guard") go(f, "idle");
      const m = pick();
      if (m >= 0) {
        f.mv = m; f.t = 0;
        if (c.moves[m].kind === "tech") {
          if (o.st === "open" && !urgent) { followUp(s, i, m); return; }
          f.st = "tech"; s.ev.push({k: "tech", by: i, attr: m});
        } else { f.st = "charge"; f.feint = 0; f.hit = 0; f.ok = 0; f.q = []; s.ev.push({k: "charge", by: i, attr: c.moves[m].attr, id: c.moves[m].id}); }
        return;
      }
      if (held & BTN.GUARD) { go(f, "guard"); f.buf = 0; }
      return;
    }
    case "tech":
      if (f.gauge >= 100 && c.special.kind === "super" && take(BTN.SUPER)) { useSuper(s, i); return; }
      if (f.t === mv.active + 1) { f.miss++; f.combo = 0; s.ev.push({k: "whiff", by: i, attr: f.mv}); }
      if (f.t >= mv.active + mv.recover) go(f, "idle");
      return;
    case "follow":
      if (f.t >= RULES.lock) go(f, "idle");
      return;
    case "charge": {
      if (f.mv !== 3) {
        const m = pick();
        if (m >= 0 && m !== f.mv && !f.feint && f.gauge >= RULES.feintCost) {
          f.gauge -= RULES.feintCost; f.feint = 1; f.mv = m; f.t = 0;
          s.ev.push({k: "feint", by: i, attr: c.moves[m].attr, id: c.moves[m].id}); return;
        }
        if (take(BTN.GUARD)) { go(f, "recover", 14); return; }
        if (f.t < mv.min || ((held & (1 << f.mv)) && f.t < mv.max)) return;
      } else if (mv.seq) {        // 復唱: 溜めの間に押したボタンが、そのまま攻撃の順番になる
        if (f.q.length < f.seq) { const m = pick(); if (m >= 0) { f.q.push(m); f.len = f.t; s.ev.push({k: "note", by: i, attr: m, n: f.q.length, of: f.seq}); } if (f.q.length < f.seq) return; }
        if (f.t < f.len + 34) return;
      } else if (f.t < mv.min) return;
      f.st = "strike"; f.t = 0; s.ev.push({k: "strike", by: i, attr: hitsOf(f)[0].attr, id: mv.id, big: !!mv.big});
      return;
    }
    case "strike": {
      if (f.mv !== 3 && !f.hit && f.q.length < f.str) { const m = pick(); if (m >= 0) { f.q.push(m); s.ev.push({k: "link", by: i, attr: m, n: f.q.length}); } }
      const hs = hitsOf(f), h = hs[f.hit];
      if (f.t === h.at + RULES.grace) {
        const last = f.hit === hs.length - 1;
        f.hit++;
        resolve(s, i, h, last);
        if (last && f.st === "strike") go(f, "recover", mv.recover);
      }
      return;
    }
    case "recover": case "hurt": case "open": case "guardstun":
      if (f.t >= f.len) {
        if (f.st === "open") s.ev.push({k: "wake", by: i});
        go(f, f.st === "guardstun" && (held & BTN.GUARD) ? "guard" : "idle");
        if (f.st === "guard") f.t = RULES.justGuard + 1;     // 押しっぱなしではジャストにならない
      }
      return;
  }
}

export function finish(s, winner, how) { s.phase = "over"; s.winner = winner; s.how = how; s.freeze = 0; s.ev.push({k: "over", winner, how}); }

// 入力の読み取り（押した瞬間を少しだけ覚える）。連戦（run.js）と共用
export function readInput(s, inputs) {
  for (let i = 0; i < 2; i++) {
    const f = s.f[i], held = inputs[i] & INPUT_MASK, edge = held & ~f.prev;
    f.prev = held;
    if (edge) { f.buf = edge; f.bufT = RULES.buffer; } else if (f.buf && !s.freeze && --f.bufT <= 0) f.buf = 0;
  }
}
// 両者を 1 tick 動かす。止め（freeze）の間は false
export function stepFighters(s, inputs) {
  if (s.freeze > 0) { s.freeze--; return false; }
  // 守る側（店員）を先に動かすと、着弾と同じ tick の入力が間に合う。席順では変わらない
  const order = CHARS[s.f[0].char].role === "yokai" && CHARS[s.f[1].char].role === "clerk" ? [1, 0] : [0, 1];
  for (const i of order) { if (!s.freeze) act(s, i, inputs[i] & INPUT_MASK); }
  if (s.side && !s.freeze && ++s.side.t === s.side.at + RULES.grace) resolveSide(s);
  return true;
}
export function step(s, inputs) {
  s.ev = []; s.tick++;
  if (s.phase === "over") return s;
  readInput(s, inputs);
  if (s.phase === "intro") {
    for (const f of s.f) f.buf = 0;
    if (s.tick >= RULES.intro) { s.phase = "fight"; s.ev.push({k: "start"}); }
    return s;
  }
  if (!s.freeze) { s.clock--; if (s.clock % 30 === 0) for (const f of s.f) if (CHARS[f.char].role === "yokai") gain(f, 2); }
  if (!stepFighters(s, inputs)) return s;
  const dead = s.f.map(f => f.hp <= 0);
  if (dead[0] || dead[1]) finish(s, dead[0] && dead[1] ? -1 : dead[0] ? 1 : 0, "ko");
  else if (s.clock <= 0) {
    const r = s.f.map((f, i) => f.hp * CHARS[s.f[1 - i].char].hp);    // 残り割合を整数のまま比べる
    finish(s, r[0] === r[1] ? -1 : r[0] > r[1] ? 0 : 1, "time");
  }
  return s;
}

// 同期ずれ・改ざんの検出に使う 32bit ハッシュ（ev は含めない）
export function hash(s) {
  const str = JSON.stringify([s.v, s.tick, s.clock, s.freeze, s.phase, s.winner, s.f, s.side || null]);
  let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 次の着弾までの tick（輪の表示・ボット用）。ないときは -1
export function untilHit(f) {
  if (f.st !== "strike") return -1;
  const h = hitsOf(f)[f.hit]; return h ? h.at - f.t : -1;
}
export const nextHit = f => f.st === "strike" || f.st === "charge" ? hitsOf(f)[f.st === "charge" ? 0 : f.hit] || null : null;
