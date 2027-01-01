import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import {createBattle, step, clone, hash, untilHit, BTN, RULES} from "../src/core/sim.js";
import {CHARS, YOKAI} from "../src/core/chars.js";
import {createYokaiAI, yokaiInput, createClerkAI, clerkInput} from "../src/core/ai.js";
import {createRecorder, record, play, verify} from "../src/core/replay.js";

const ready = (right = "tofu", left = "rei") => { const s = createBattle({left, right}); while (s.phase === "intro") step(s, [0, 0]); return s; };
// 妖怪に技 m を出させ、判定の `early` tick 前に店員が b を押す。起きたことを返す
function exchange(s, m, b, early, {hold = false} = {}) {
  const log = []; step(s, [0, 1 << m]); let pressed = false;
  for (let i = 0; i < 400; i++) { const o = s.f[1], u = untilHit(o) + RULES.grace - 1; const now = !pressed && o.st === "strike" && u <= early; if (now) pressed = true; step(s, [now || (pressed && hold) ? b : 0, 0]); log.push(...s.ev); if (pressed && o.st !== "strike" && o.st !== "charge" && !s.freeze) break; }
  return log;
}
const kinds = l => l.map(e => e.k);

test("キャラ定義: 3体とも、3属性の技・大技・弱点がそろい、固有である", () => {
  for (const y of YOKAI) { const c = CHARS[y]; assert.deepEqual(c.moves.map(m => m.attr), [0, 1, 2]); assert.ok(c.special.big); assert.ok(c.moves.every(m => m.min + m.hits[0].at >= 54), "予告は0.9秒以上"); }
  assert.equal(new Set(YOKAI.map(y => CHARS[y].weak)).size, 3); assert.equal(new Set(YOKAI.map(y => JSON.stringify(CHARS[y].special.hits))).size, 3);
});
for (const y of YOKAI) test(`${y}: 正しい技は反撃・違う技は被弾・棒立ちは被弾`, () => {
  for (let m = 0; m < 3; m++) for (let b = 0; b < 3; b++) { const s = ready(y), l = exchange(s, m, 1 << b, 12); if (m === b) { assert.ok(kinds(l).includes("counter")); assert.equal(s.f[0].hp, 100); assert.ok(s.f[1].hp < CHARS[y].hp); assert.equal(s.f[1].st, "open"); } else { assert.equal(l.find(e => e.k === "hit").wrong, true); assert.ok(s.f[0].hp < 100); } }
  const s = ready(y); assert.ok(kinds(exchange(s, 0, 0, 5)).includes("hit"));
});
test("判定: 神対応10tick以内、それより早いと通常、早すぎは空振りで被弾", () => {
  const r = e => exchange(ready(), 0, BTN.A, e);
  for (let e = 1; e <= RULES.perfect; e++) assert.equal(r(e).find(x => x.k === "counter").perfect, true, "early " + e);
  for (let e = RULES.perfect + 1; e <= 22; e++) assert.equal(r(e).find(x => x.k === "counter").perfect, false, "early " + e);
  for (const e of [25, 32]) { const k = kinds(r(e)); assert.ok(k.includes("whiff") && k.includes("hit"), "early " + e); }
});
test("見た目の着弾から猶予tickまでの遅れは拾う", () => { const s = ready(); step(s, [0, 1]); while (!(s.f[1].st === "strike" && untilHit(s.f[1]) === 0)) step(s, [0, 0]); step(s, [1, 0]); const l = []; for (let i = 0; i < 6; i++) { step(s, [0, 0]); l.push(...s.ev); } assert.ok(kinds(l).includes("counter")); });
test("ガード: 通常技は削りだけ、直前ならジャスト、大技は割られる", () => {
  let s = ready(), l = exchange(s, 0, BTN.GUARD, 20, {hold: true}); assert.ok(kinds(l).includes("guard")); assert.equal(s.f[0].hp, 98);
  s = ready(); l = exchange(s, 0, BTN.GUARD, 5, {hold: true}); assert.ok(kinds(l).includes("just")); assert.equal(s.f[0].hp, 100);
  s = ready(); s.f[1].gauge = 100; l = []; for (let i = 0; i < 400; i++) { step(s, [BTN.GUARD, i === 0 ? BTN.SUPER : 0]); l.push(...s.ev); } assert.ok(l.some(e => e.k === "hit" && e.broke));
});
test("追撃: 3種類で三段接客、同じ技の連打は弱い", () => {
  const run = seq => { const s = ready(); exchange(s, 1, BTN.B, 5); const hp = s.f[1].hp, l = []; for (const b of seq) { while (s.f[0].st !== "idle" || s.freeze) step(s, [0, 0]); step(s, [b, 0]); l.push(...s.ev); step(s, [0, 0]); } return [hp - s.f[1].hp, l]; };
  const [a, l] = run([1, 2, 4]), [b] = run([2, 2, 2]); assert.equal(l.filter(e => e.k === "follow").length, 3); assert.equal(l.at(-1).trio, true); assert.ok(a > b * 2);
});
test("必殺: 満タンでだけ出る。大技に合わせると1.5倍", () => {
  let s = ready(); step(s, [BTN.SUPER, 0]); assert.equal(s.f[1].hp, CHARS.tofu.hp); s = ready(); s.f[0].gauge = 100; step(s, [BTN.SUPER, 0]); assert.equal(s.ev.find(e => e.k === "super").dmg, 30); assert.equal(s.f[0].gauge, 0);
  s = ready(); s.f[1].gauge = 100; step(s, [0, BTN.SUPER]); while (s.f[1].st !== "strike") step(s, [0, 0]); s.f[0].gauge = 100; step(s, [BTN.SUPER, 0]); assert.equal(s.ev.find(e => e.k === "super").dmg, 45);
});
for (const y of YOKAI) test(`${y} の大技は、固有の手順を読めば無傷で返せる`, () => {
  const s = ready(y), l = []; s.f[1].gauge = 100; step(s, [0, BTN.SUPER]); while (!["open", "recover", "idle"].includes(s.f[1].st)) { const o = s.f[1], h = CHARS[y].special.hits[o.hit]; step(s, [o.st === "strike" && h && !h.fake && untilHit(o) === 3 ? 1 << h.attr : 0, 0]); l.push(...s.ev); }
  const real = CHARS[y].special.hits.filter(h => !h.fake).length; assert.equal(l.filter(e => e.k === "counter").length, real); assert.equal(s.f[0].hp, 100); assert.equal(s.f[1].st, "open");
});
test("フェイント: 溜め中に1回だけ、ゲージを払って別の技に変えられる", () => {
  const s = ready(); s.f[1].gauge = 20; step(s, [0, 1]); for (let i = 0; i < 10; i++) step(s, [0, 1]); step(s, [0, 2]); assert.equal(s.ev[0].k, "feint"); assert.equal(s.f[1].mv, 1); assert.equal(s.f[1].gauge, 12); for (let i = 0; i < 5; i++) step(s, [0, 2]); step(s, [0, 4]); assert.equal(s.f[1].mv, 1);
});
test("タイマー: 60秒で終わり、残りの割合で勝敗", () => {
  let s = ready(), n = 0; while (s.phase !== "over") { step(s, [0, 0]); n++; } assert.equal(n, 3600); assert.equal(s.winner, -1); assert.equal(s.how, "time");
  s = ready(); s.f[0].hp = 90; while (s.phase !== "over") step(s, [0, 0]); assert.equal(s.winner, 1);
});
const fight = (y, seed, opt) => { const s = createBattle({right: y}), a = createYokaiAI(seed), c = createClerkAI(seed + 1, opt), r = createRecorder("rei", y, seed); while (s.phase !== "over") { const i = [clerkInput(c, s, 0), yokaiInput(a, s, 1)]; record(r, ...i); step(s, i); } return [s, r]; };
test("決定的リプレイ: 150試合、JSONを通しても最後の状態が一致する", () => { for (const y of YOKAI) for (let n = 1; n <= 50; n++) { const [s, r] = fight(y, n * 31); assert.ok(verify(JSON.parse(JSON.stringify(r)), hash(s))); } });
test("改ざん検出: 入力を1tick変えると一致しない・版違いは拒否", () => { const [s, r] = fight("tofu", 9), x = JSON.parse(JSON.stringify(r)), i = x.runs.findIndex(q => q[0]); x.runs[i][0] ^= 7; assert.notEqual(hash(play(x)), hash(s)); assert.throws(() => play({...r, v: 99})); });
test("途中の状態を複製しても、同じ続きになる（巻き戻し・再接続の前提）", () => { const [s, r] = fight("hitotsume", 77), all = r.runs.flatMap(([a, b, n]) => Array(n).fill([a, b])), t = createBattle({right: "hitotsume"}); all.slice(0, 900).forEach(i => step(t, i)); const u = JSON.parse(JSON.stringify(clone(t))); all.slice(900).forEach(i => step(u, i)); assert.equal(hash(u), hash(s)); });
test("席の左右を入れかえても、同じ試合になる", () => { for (const y of YOKAI) { const [s, r] = fight(y, 123), m = createBattle({left: y, right: "rei"}); for (const [a, b, n] of r.runs) for (let i = 0; i < n; i++) step(m, [b, a]); assert.equal(m.winner, 1 - s.winner); assert.deepEqual(m.f, [s.f[1], s.f[0]]); } });
test("不正な入力を入れても壊れない（でたらめ入力・範囲外のビット）", () => { let x = 1; const r = () => (x = Math.imul(x, 48271) & 0x7fffffff); for (let n = 0; n < 60; n++) { const s = createBattle({right: YOKAI[n % 3]}); for (let i = 0; i < 4200; i++) { step(s, [r() >> 3, r() >> 5]); for (const f of s.f) assert.ok(Number.isInteger(f.hp) && f.hp >= 0 && f.gauge >= 0 && f.gauge <= 100 && Number.isInteger(f.t)); } assert.equal(s.phase, "over"); } });
test("バランス: 読める人は勝ち、連打・ガードだけでは勝てない。平均30〜60秒", () => {
  for (const y of YOKAI) { let w = 0, t = 0; for (let n = 1; n <= 60; n++) { const [s] = fight(y, n * 997, {read: 84, jitter: 11, slip: 30, guard: 12, combo: 70}); w += s.winner === 0; t += s.tick / 60; } assert.ok(w > 42, `${y} ${w}/60`); assert.ok(t / 60 >= 30 && t / 60 <= 61, `${y} ${t / 60}s`);
    for (const f of [s => s.tick % 7 < 3 ? 1 << s.tick % 3 : 0, () => BTN.GUARD]) { let win = 0; for (let n = 1; n <= 40; n++) { const s = createBattle({right: y}), a = createYokaiAI(n * 13); while (s.phase !== "over") step(s, [f(s), yokaiInput(a, s, 1)]); win += s.winner === 0; } assert.ok(win <= 4, `${y} ${win}/40`); } }
});
test("core は描画・時刻・乱数・DOM を使わない", () => { for (const f of fs.readdirSync(new URL("../src/core/", import.meta.url))) assert.doesNotMatch(fs.readFileSync(new URL("../src/core/" + f, import.meta.url), "utf8").replace(/\/\/.*$/gm, ""), /Math\.random|Date\b|performance|document|window|three|view\//, f); });
