// 純粋なバトル。描画・時刻・乱数・DOM を一切使わない。
//   next = step(state, [input0, input1])   （state を直接進める。複製は clone）
// 左右どちらの席にも、店員でも妖怪でも座れる。入力は両陣営とも同じ 5 ボタンのビット。
import {CHARS} from "./chars.js";

export const TPS = 60;
export const BTN = {A: 1, B: 2, C: 4, GUARD: 8, SUPER: 16};
export const INPUT_MASK = 31;
export const RULES = {
  version: 1,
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
};

const fighter = char => ({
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
});

export function createBattle({left = "rei", right = "tofu"} = {}) {
  return {v: RULES.version, tick: 0, clock: RULES.clock, freeze: 0, phase: "intro", winner: -1, how: "", f: [fighter(left), fighter(right)], ev: []};
}
export const clone = s => ({...s, f: s.f.map(f => ({...f})), ev: []});
export const moveOf = f => f.mv < 0 ? null : f.mv === 3 ? CHARS[f.char].special : CHARS[f.char].moves[f.mv];

const go = (f, st, len = 0) => { f.st = st; f.t = 0; f.len = len; if (st === "idle" || st === "open" || st === "hurt") { f.mv = -1; } };
const gain = (f, n) => { f.gauge = Math.min(100, f.gauge + n); };

function damage(s, i, n) {           // i が n 受ける
  const f = s.f[i]; f.hp = Math.max(0, f.hp - n); return n;
}
function bump(f) { f.combo++; if (f.combo > f.maxCombo) f.maxCombo = f.combo; }

// 席 i の着弾を、相手の構えで判定する
function resolve(s, i, h, last) {
  const a = s.f[i], d = s.f[1 - i], mv = moveOf(a), dm = moveOf(d);
  const e = (k, o) => s.ev.push({k, by: i, attr: h.attr, big: !!mv.big, hit: a.hit, ...o});
  if (h.fake) { e("fake"); return; }
  if (d.st === "tech" && dm.kind === "tech" && d.t <= dm.active) {
    if (dm.attr === h.attr) {
      const perfect = d.t <= RULES.perfect;
      bump(d); d.counter++; if (perfect) d.perfect++;
      a.ok++;
      const dmg = damage(s, i, (perfect ? 11 : 7) + (mv.big ? 4 : 0) + Math.min(5, d.combo >> 2));
      gain(d, perfect ? 24 : 16); gain(a, 7);
      s.freeze = perfect ? 11 : 7;
      go(d, "idle");
      e("counter", {perfect, dmg, n: a.ok, of: mv.hits.filter(x => !x.fake).length, last});
      if (last) {
        const all = a.ok === mv.hits.filter(x => !x.fake).length;
        d.chain = 0; d.used = 0; d.last = -1;
        if (all) go(a, "open", (perfect ? RULES.openPerfect : RULES.openGood) + (mv.big ? 30 : 0)); else go(a, "recover", mv.recover);
      }
      return;
    }
    const dmg = damage(s, 1 - i, Math.ceil(h.dmg * 5 / 4));
    d.combo = 0; d.taken += dmg; d.miss++; gain(d, 9); gain(a, 10); s.freeze = 8; go(d, "hurt", RULES.hurt + 6);
    e("hit", {dmg, wrong: true}); return;
  }
  if (d.st === "guard" && !mv.big) {
    gain(a, 5);
    if (d.t <= RULES.justGuard) { d.just++; bump(d); gain(d, 12); s.freeze = 6; e("just"); if (last) go(a, "recover", mv.recover + 16); return; }
    const dmg = damage(s, 1 - i, Math.max(1, h.dmg >> 2)); d.taken += dmg; gain(d, 2); s.freeze = 3; go(d, "guardstun", RULES.guardStun); e("guard", {dmg}); return;
  }
  const broke = d.st === "guard";
  const dmg = damage(s, 1 - i, h.dmg);
  d.combo = 0; d.taken += dmg; gain(d, 9); gain(a, 10); s.freeze = mv.big ? 14 : 8; go(d, "hurt", RULES.hurt);
  e("hit", {dmg, broke});
}

// 追撃: 相手がひるんでいる間の技。3 種類をつなぐと「三段接客」
function followUp(s, i, mv) {
  const f = s.f[i], o = s.f[1 - i], c = CHARS[o.char];
  const same = f.last === mv, weak = c.weak === mv;
  f.chain++; f.used |= 1 << mv; f.last = mv; bump(f);
  const fin = f.chain === 3, trio = fin && f.used === 7;
  let dmg = same ? 2 : weak ? 7 : 4; if (trio) dmg += 7;
  damage(s, 1 - i, dmg); gain(f, 3); gain(o, 3);
  s.freeze = trio ? 12 : 3;
  f.mv = mv; f.st = "follow"; f.t = 0;
  s.ev.push({k: "follow", by: i, attr: mv, dmg, weak: weak && !same, same, n: f.chain, trio});
  if (fin) go(o, "recover", trio ? 54 : 34);
}

function useSuper(s, i) {
  const f = s.f[i], o = s.f[1 - i], sp = CHARS[f.char].special;
  const back = (o.st === "charge" || o.st === "strike") && o.mv === 3;   // 大技に合わせると大技返し
  f.gauge = 0; f.supers++; bump(f); f.chain = 0; f.used = 0; f.last = -1;
  const dmg = damage(s, 1 - i, back ? sp.dmg * 3 / 2 : sp.dmg);
  s.freeze = sp.freeze;
  go(f, "idle"); go(o, "open", RULES.openGood);
  s.ev.push({k: "super", by: i, dmg, back});
}

function act(s, i, held) {
  const f = s.f[i], o = s.f[1 - i], c = CHARS[f.char];
  const take = bits => { if (f.buf & bits) { const b = f.buf & bits & -(f.buf & bits); f.buf = 0; return b; } return 0; };
  const pick = () => { const b = take(7); return b ? (b === 1 ? 0 : b === 2 ? 1 : 2) : -1; };
  f.t++;
  const mv = moveOf(f);
  switch (f.st) {
    case "idle": case "guard": {
      if (f.gauge >= 100 && take(BTN.SUPER)) {
        if (c.special.kind === "super") { useSuper(s, i); return; }
        f.gauge = 0; f.mv = 3; f.st = "charge"; f.t = 0; f.feint = 1; f.hit = 0; f.ok = 0; s.freeze = 34;
        s.ev.push({k: "big", by: i, id: c.special.id}); return;
      }
      if (f.st === "guard" && ((held & BTN.GUARD) || f.t < RULES.guardLag)) return;
      if (f.st === "guard") go(f, "idle");
      const m = pick();
      if (m >= 0) {
        f.mv = m; f.t = 0;
        if (c.moves[m].kind === "tech") {
          if (o.st === "open") { followUp(s, i, m); return; }
          f.st = "tech"; s.ev.push({k: "tech", by: i, attr: m});
        } else { f.st = "charge"; f.feint = 0; f.hit = 0; f.ok = 0; s.ev.push({k: "charge", by: i, attr: c.moves[m].attr, id: c.moves[m].id}); }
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
      } else if (f.t < mv.min) return;
      f.st = "strike"; f.t = 0; s.ev.push({k: "strike", by: i, attr: mv.hits[0].attr, id: mv.id, big: !!mv.big});
      return;
    }
    case "strike": {
      const h = mv.hits[f.hit];
      if (f.t === h.at + RULES.grace) {
        const last = f.hit === mv.hits.length - 1;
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

function finish(s, winner, how) { s.phase = "over"; s.winner = winner; s.how = how; s.freeze = 0; s.ev.push({k: "over", winner, how}); }

export function step(s, inputs) {
  s.ev = []; s.tick++;
  if (s.phase === "over") return s;
  for (let i = 0; i < 2; i++) {
    const f = s.f[i], held = inputs[i] & INPUT_MASK, edge = held & ~f.prev;
    f.prev = held;
    if (edge) { f.buf = edge; f.bufT = RULES.buffer; } else if (f.buf && !s.freeze && --f.bufT <= 0) f.buf = 0;
  }
  if (s.phase === "intro") {
    for (const f of s.f) f.buf = 0;
    if (s.tick >= RULES.intro) { s.phase = "fight"; s.ev.push({k: "start"}); }
    return s;
  }
  if (s.freeze > 0) { s.freeze--; return s; }
  s.clock--;
  if (s.clock % 30 === 0) for (const f of s.f) if (CHARS[f.char].role === "yokai") gain(f, 2);
  // 守る側（店員）を先に動かすと、着弾と同じ tick の入力が間に合う。席順では変わらない
  const order = CHARS[s.f[0].char].role === "yokai" && CHARS[s.f[1].char].role === "clerk" ? [1, 0] : [0, 1];
  for (const i of order) { if (!s.freeze) act(s, i, inputs[i] & INPUT_MASK); }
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
  const str = JSON.stringify([s.v, s.tick, s.clock, s.freeze, s.phase, s.winner, s.f]);
  let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 次の着弾までの tick（輪の表示・ボット用）。ないときは -1
export function untilHit(f) {
  const mv = moveOf(f); if (!mv || f.st !== "strike") return -1;
  const h = mv.hits[f.hit]; return h ? h.at - f.t : -1;
}
export const nextHit = f => { const mv = moveOf(f); return mv && mv.hits && (f.st === "strike" || f.st === "charge") ? mv.hits[f.st === "charge" ? 0 : f.hit] : null; };
