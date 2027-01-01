// 一夜の営業（連戦）。sim.js の 1 対 1 に、来店・行列・割り込み・レベル・強化・ラッシュ・ボスを足す。
// これも純粋な状態機械: 同じ seed・同じ入力なら、必ず同じ夜になる。次の客・強化の候補も seed で決まる。
import {CHARS} from "./chars.js";
import {fighter, readInput, stepFighters, moveOf, hitsOf, untilHit, RULES} from "./sim.js";
import {PERKS, openPerks} from "./perks.js";
import {rng, next} from "./rng.js";

const S = 60;
// 波。at = 波が始まってからの来店時刻（秒）。正面が空けば、早くても次が入る。e = クレーマー（強い客。大技から始まる）
const c = (char, at, e = 0) => ({char, at, e});
export const WAVES = [
  {name: "深夜2時", sub: "お客様、ご来店", spd: 112, dm: 62, hp: 34, pat: 12, str: 0, link: 0, list: [c("tofu", 0), c("chochin", 3), c("kasa", 7), c("tofu", 11), c("hitotsume", 15)]},
  {name: "混みはじめ", sub: "行列に気をつけろ", spd: 125, dm: 92, hp: 44, pat: 7, str: 1, link: 35, list: [c("chochin", 0), c("kasa", 1), c("hitotsume", 4), c("tofu", 8, 1), c("kasa", 11), c("chochin", 14, 1)]},
  {name: "丑三つ時", sub: "連携クレーム多発", spd: 135, dm: 92, hp: 52, pat: 7, str: 2, link: 55, list: [c("hitotsume", 0), c("tofu", 1), c("kasa", 3, 1), c("chochin", 6), c("hitotsume", 10, 1), c("tofu", 13), c("kasa", 16), c("chochin", 20, 1)]},
  {name: "最終ラッシュ", sub: "一人一撃！ 止まるな！", kind: "rush", spd: 138, dm: 90, hp: 1, pat: 99, str: 0, link: 0, list: "tofu kasa chochin hitotsume tofu chochin kasa hitotsume chochin tofu kasa hitotsume chochin kasa".split(" ").map(x => c(x, 0))},
  {name: "ボス来店", sub: "ぬらりひょん「今日から、わしが店長じゃ」", kind: "boss", spd: 126, dm: 88, hp: 510, pat: 99, str: 1, link: 45, list: [c("nura", 0)]},
];
export const LIMIT = {queue: 4, boss: 100 * S, pick: 7 * S, pickLock: 22};
export const needXp = lv => 55 + lv * 26;

export function createRun({seed = 1, best = 0, hard = false, easy = false} = {}) {
  return {v: RULES.version, seed: seed >>> 0 || 1, rnd: rng(seed), best, hard, easy, tick: 0, clock: 0, phase: "wave", t: 0, wave: 0, wt: 0, idx: 0, nid: 1,
    b: {tick: 0, freeze: 0, f: [fighter("rei"), fighter("tofu")], side: null, ev: []}, cur: null, queue: [], served: 0, pending: 0,
    lv: 1, xp: 0, perks: {}, offer: [], score: 0, pop: 0, sideT: 0, bossT: LIMIT.boss, bossP: 0, gate: false, clean: true, out: "", stats: {ko: 0, side: 0, rush: 0, trio: 0, burst: 0, max: 1}, ev: []};
}
export const cloneRun = r => JSON.parse(JSON.stringify(r));
export const waveOf = r => WAVES[r.wave];
const spdOf = r => waveOf(r).spd + (r.hard ? 14 : r.easy ? -18 : 0) + (waveOf(r).kind === "rush" ? r.served * 2 : 0) + r.bossP * 7;
const patOf = r => Math.floor(waveOf(r).pat * S * (100 + 40 * (r.perks.queue || 0)) / 100 * (r.hard ? 80 : r.easy ? 160 : 100) / 100);
const dmOf = r => Math.floor(waveOf(r).dm * (r.easy ? 42 : 100) / 100);
const ev = (r, k, o) => r.ev.push({k, ...o});
const pts = (r, n) => { const p = Math.floor(n * (10 + Math.min(20, r.b.f[0].combo >> 1)) / 10) * (r.hard ? 4 : r.easy ? 1 : 2) / 2 | 0; r.score += p; return p; };
function xp(r, n) {
  n = Math.floor(n * (100 + 35 * (r.perks.card || 0)) / 100 * (100 + Math.min(50, r.b.f[0].combo * 2)) / 100); r.xp += n;
  while (r.xp >= needXp(r.lv)) { r.xp -= needXp(r.lv); r.lv++; r.pending++; ev(r, "lvready", {lv: r.lv}); }
}
const calm = (r, n) => { const f = r.b.f[0]; f.hp = Math.min(100, f.hp + n); };
const hurtShop = (r, n) => { const f = r.b.f[0]; f.hp = Math.max(0, f.hp - n); f.taken += n; r.clean = false; };

function arrive(r, x) {
  const p = patOf(r), o = {id: r.nid++, char: x.char, e: x.e, pat: p, max: p}; r.idx++; r.queue.push(o); ev(r, "arrive", {id: o.id, char: o.char, e: o.e, n: r.queue.length});
}
function enter(r) {          // 行列の先頭が、正面へ
  const w = waveOf(r), q = r.queue.shift(); if (!q) return false; const me = r.b.f[0];
  const hp = Math.floor(w.hp * (q.e ? 150 : 100) / 100 * (r.hard ? 125 : r.easy ? 80 : 100) / 100);
  r.cur = q; r.b.f[1] = fighter(q.char, {hp, spd: spdOf(r), dm: dmOf(r), str: w.str, seq: 3, gauge: q.e ? 100 : 0}); r.cur.hp = hp;
  if (r.pop) { const d = Math.floor(hp * r.pop / 100); r.b.f[1].hp = Math.max(1, hp - d); r.pop = 0; }
  me.st = "idle"; me.t = 0; me.mv = -1; me.chain = me.used = 0; me.last = -1; me.buf = 0; r.b.side = null; r.phase = "fight"; r.t = 0; ev(r, "enter", {id: q.id, char: q.char, e: q.e}); return true;
}
function startWave(r) { r.phase = "wave"; r.t = 0; r.wt = 0; r.idx = 0; r.served = 0; r.queue = []; r.cur = null; r.b.side = null; r.sideT = 0; r.clean = true; r.b.f[0].m.shield = r.perks.badge || 0; ev(r, "wave", {n: r.wave}); }
function offer(r) {
  const f = r.b.f[0], pool = openPerks(r.best).filter(k => (r.perks[k] || 0) < PERKS[k].max && (k !== "tea" || f.hp <= 70)), out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(next(r.rnd) % pool.length, 1)[0]);
  if (f.hp <= 35 && !out.includes("tea")) out[next(r.rnd) % 3] = "tea";       // 追いつめられたら、回復はかならず候補に出る
  r.offer = out; r.phase = "pick"; r.t = 0; r.pending--; ev(r, "pick", {lv: r.lv - r.pending, offer: out});
}
function take(r, i) {
  const k = r.offer[i], p = PERKS[k], f = r.b.f[0]; r.perks[k] = (r.perks[k] || 0) + 1; if (p.apply) p.apply(f.m); if (p.heal) calm(r, p.heal); if (k === "badge") f.m.shield++;
  calm(r, 4); r.offer = []; ev(r, "took", {id: k, i}); f.buf = 0;
}
function over(r, out) { r.phase = "over"; r.t = 0; r.out = out; r.b.side = null; if (out === "win") { r.score += 5000 * (r.hard ? 4 : r.easy ? 1 : 2) / 2 + r.b.f[0].hp * 50 + Math.floor(r.bossT / S) * 40; } ev(r, "over", {out}); }

function leave(r, ko) {      // 正面の客がいなくなった
  const w = waveOf(r), q = r.cur; if (ko) { const fast = Math.max(0, 600 - r.t); r.stats.ko++; if (w.kind === "rush") r.stats.rush++; const p = pts(r, (w.kind === "rush" ? 250 : q.e ? 900 : 500) + fast); xp(r, w.kind === "rush" ? 9 : q.e ? 34 : 20); r.pop = 30 * (r.perks.domino || 0); ev(r, "ko", {id: q.id, char: q.char, e: q.e, p}); } else ev(r, "away", {id: q.id, char: q.char});
  r.served++; if (r.b.side) { const x = r.queue.find(y => y.id === r.b.side.id); if (x) x.pat = x.max >> 1; r.b.side = null; ev(r, "sideoff", {}); }
  r.cur = null; r.phase = "swap"; r.t = r.b.ev.some(e => e.k === "super") ? -62 : 0; r.b.freeze = 0;
}
// 割り込みは、正面の着弾と重ならない時だけ始まる。予告は 1 秒以上
function trySide(r, x, boss) {
  const b = r.b, o = b.f[1]; if (b.side || b.freeze || o.mv === 3 || o.st === "strike" || b.f[0].st === "hurt") return false;
  b.side = {char: x.char, attr: next(r.rnd) % 3, t: 0, at: Math.max(62, Math.floor(9800 / spdOf(r))), dmg: Math.ceil(9 * dmOf(r) / 100), id: x.id}; ev(r, "side", {id: x.id, char: x.char, attr: b.side.attr, boss: !!boss}); return true;
}
function crowd(r) {          // 来店と、行列の我慢
  const w = waveOf(r); r.wt++;
  const x = w.list[r.idx]; if (x && w.kind !== "rush" && r.wt >= x.at * S) { if (r.queue.length >= LIMIT.queue) { r.stats.burst++; r.wt -= 4 * S; hurtShop(r, 10); ev(r, "burst", {}); } else arrive(r, x); }
  for (const q of r.queue) if (!r.b.side || r.b.side.id !== q.id) { if (q.pat > 0) { q.pat--; if (q.pat === 4 * S) ev(r, "angry", {id: q.id}); } else if (trySide(r, q)) q.pat = -1; }
}
// ボスは 3 段階。各段階の終わりで体力が止まり（gate）、「復唱」を全部返すと先へ進む。最後の復唱が、とどめになる
function bossTick(r) {
  const o = r.b.f[1], p = r.bossP, floor = p === 2 ? 1 : Math.ceil(r.cur.hp * (2 - p) / 3); if (--r.bossT <= 0) { over(r, "dawn"); return; }
  if (!r.gate && o.hp <= floor) { r.gate = r.b.gate = true; o.gauge = 100; if (o.mv === 3) { o.gauge = 0; } else if (o.st !== "open") { o.st = "recover"; o.t = 0; o.len = 14; o.mv = -1; o.q = []; } ev(r, "gate", {p}); }
  if (r.gate) { if (o.mv !== 3 && o.st === "idle") { o.gauge = 100; o.seq = 3 + p; } }
  else if (p && ++r.sideT > (p === 1 ? 7 : 5) * S) { const cs = ["tofu", "chochin", "hitotsume", "kasa"]; if (trySide(r, {id: -1, char: cs[next(r.rnd) % 4]}, true)) r.sideT = 0; }
}
function bossHold(r) { const o = r.b.f[1], p = r.bossP, floor = p === 2 ? 1 : Math.ceil(r.cur.hp * (2 - p) / 3); if (o.hp < floor) o.hp = floor; }
function bossNext(r) {       // 復唱を返しきった
  const o = r.b.f[1]; if (r.bossP === 2) { o.hp = 0; return; }
  r.bossP++; r.gate = r.b.gate = false; r.sideT = 0; o.seq = 3 + r.bossP; o.spd = spdOf(r); o.str = r.bossP; o.gauge = 0; r.b.side = null; r.b.freeze = Math.max(r.b.freeze, 46); xp(r, 30); ev(r, "phase", {p: r.bossP});
}

export function stepRun(r, inputs) {
  r.ev = []; r.tick++; if (r.phase === "over") return r; const b = r.b, me = b.f[0], w = waveOf(r); b.tick++; b.ev = []; r.t++;
  const frozen = b.freeze; const pre = me.prev; readInput(b, inputs);
  if (r.phase === "wave") { if (r.t >= (w.kind === "boss" ? 150 : 84)) { arrive(r, w.list[0]); enter(r); } return r; }
  if (r.phase === "pick") { const edge = me.prev & ~pre & 7; if (r.t > LIMIT.pickLock && edge) { const i = edge & 1 ? 0 : edge & 2 ? 1 : 2; if (r.offer[i]) { take(r, i); r.phase = r.cur ? "fight" : "swap"; r.t = 0; } } else if (r.t >= LIMIT.pick) { take(r, 0); r.phase = r.cur ? "fight" : "swap"; r.t = 0; } return r; }
  if (r.phase === "swap") {
    me.buf = 0; if (w.kind !== "rush") r.clock++;
    if (r.t < (w.kind === "rush" ? 12 : 26)) return r;
    if (w.kind === "boss") return r;
    if (r.pending && w.kind !== "rush") { offer(r); return r; }
    if (!r.queue.length && r.idx < w.list.length) arrive(r, w.list[r.idx]);
    if (enter(r)) return r;
    if (r.clean) { const p = pts(r, 1500); ev(r, "clean", {p}); } if (r.pending) { offer(r); return r; }
    r.wave++; r.stats.max = Math.max(r.stats.max, r.wave + 1); calm(r, r.hard ? 12 : r.easy ? 30 : 20); startWave(r); return r;
  }
  // fight
  if (!frozen) { r.clock++; if (w.kind === "boss") { bossTick(r); if (r.phase === "over") return r; } else crowd(r); const o = b.f[1]; if (r.t % 40 === 0 && o.gauge < 100 && (w.kind === "boss" || r.cur.e)) o.gauge = Math.min(100, o.gauge + (w.kind === "boss" ? 2 : 3)); }
  if (me.hp <= 0) { over(r, "crowd"); return r; }
  // 横と正面の着弾は、かならず 28 tick 以上はなす。近い時は、横の客が待つ
  if (b.side && !b.freeze && b.f[1].st === "strike") { const left = b.side.at - b.side.t, o = b.f[1]; if (left >= 28 && hitsOf(o).some((h, i) => i >= o.hit && !h.fake && Math.abs(h.at - o.t - left) < 29)) b.side.t--; }
  if (b.side && !b.freeze && b.f[1].st === "charge") { const left = b.side.at - b.side.t, o = b.f[1], m = moveOf(o), h = (m.seq ? [{at: m.lead}] : hitsOf(o)).find(x => !x.fake); if (left < 32 && h.at - left < 32) o.t = Math.min(o.t, m.seq ? o.len + 32 : m.min - 1); }      // もう横が来る時は、正面が溜めて待つ
  stepFighters(b, inputs); let hit = false;
  for (const e of b.ev) {
    r.ev.push(e);
    if (e.k === "counter") { xp(r, e.side ? 12 : e.perfect ? 9 : 6); e.p = pts(r, e.side ? 300 : e.perfect ? 200 : 100); if (e.side) r.stats.side++; }
    if (e.k === "follow") { xp(r, e.trio ? 8 : 2); e.p = pts(r, e.trio ? 300 : 40); if (e.trio) r.stats.trio++; } if (e.k === "just") { xp(r, 5); pts(r, 100); } if (e.k === "super") pts(r, e.back ? 800 : 400);
    if (e.k === "hit") { r.clean = r.clean && e.saved; if (!e.side) hit = true; }
    if (e.side && e.k !== "side") { const q = r.queue.find(x => x.id === e.id); if (q) q.pat = e.k === "counter" ? q.max : q.max * 6 / 10 | 0; }
  }
  if (w.kind === "boss") { bossHold(r); if (r.gate && b.ev.some(e => e.done || (e.k === "counter" && e.big && e.last && e.n >= e.of))) bossNext(r); }
  if (me.hp <= 0) { over(r, "crowd"); return r; }
  if (b.f[1].hp <= 0) { if (w.kind === "boss") { r.stats.ko++; over(r, "win"); } else leave(r, true); }
  else if (w.kind === "rush" && b.f[1].st !== "strike" && (hit || b.ev.some(e => !e.side && (e.k === "guard" || e.k === "just")))) leave(r, false);   // ラッシュは一人一撃。返せなければ、持ち逃げ
  return r;
}
export const score = r => r.score;
export function rankOf(r) {
  const win = r.out === "win"; if (!win) return ["E", "D", "D", "C", "C"][r.wave]; const hp = r.b.f[0].hp; return r.stats.burst === 0 && hp >= 60 && r.b.f[0].perfect >= 40 ? "S" : hp >= 35 ? "A" : "B";
}
export function hashRun(r) { const s = JSON.stringify({...r, ev: 0, b: {...r.b, ev: 0}}); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// いま迫っている着弾を、近い順に（UI とボットが使う）
export function threats(r) {
  const b = r.b, o = b.f[1], a = []; const u = untilHit(o); if (r.phase === "fight" && u >= 0) { const h = hitsOf(o)[o.hit]; a.push({...h, until: u, n: o.hit, big: o.mv === 3}); } if (b.side) a.push({attr: b.side.attr, until: b.side.at - b.side.t, side: true}); return a.sort((x, y) => x.until - y.until);
}
export {moveOf, CHARS};
