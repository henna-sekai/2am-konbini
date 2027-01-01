// AI は人間と同じ入力（5 ボタンのビット）だけを作る。状態を書き換えたり、先の入力をのぞいたりしない。
import {CHARS} from "./chars.js";
import {BTN, moveOf, nextHit, untilHit} from "./sim.js";

// 32bit の決定的な乱数。状態は整数 1 個なので、そのまま保存・再開できる
export const rng = seed => ({s: (seed >>> 0) || 1});
export const next = r => { let x = r.s; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; r.s = x >>> 0; return r.s; };
const range = (r, a, b) => a + next(r) % (b - a + 1);
const chance = (r, pct) => next(r) % 100 < pct;
const weighted = (r, w) => { let n = next(r) % w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { n -= w[i]; if (n < 0) return i; } return 0; };

// ---- 妖怪
export const createYokaiAI = (seed, {level = 1} = {}) => ({r: rng(seed), level, wait: 30, plan: null, seen: [0, 0, 0], foe: "", chained: 0});
export function yokaiInput(ai, s, me) {
  const f = s.f[me], o = s.f[1 - me], c = CHARS[f.char], p = c.ai, r = ai.r;
  if (s.phase !== "fight" || s.freeze) return 0;
  // 相手がよく出す技をおぼえる（見えた技だけ）
  const tag = o.st + o.mv; if (tag !== ai.foe) { ai.foe = tag; if ((o.st === "tech" || o.st === "follow") && o.mv < 3) ai.seen[o.mv]++; }
  const rage = f.hp * 2 < c.hp ? 1 : 0;
  if (f.st === "idle") {
    if (ai.plan) ai.plan = null;
    if (--ai.wait > 0) return 0;
    if (f.gauge >= 100) { ai.wait = range(r, 40, 70); return BTN.SUPER; }
    const w = p.weights.slice();
    if (chance(r, p.read)) { const m = ai.seen.indexOf(Math.min(...ai.seen)); w[m] += 8; }
    const mv = weighted(r, w);
    const feint = f.gauge >= 8 && chance(r, p.feint[rage]);
    ai.plan = {mv, hold: range(r, p.hold[0], p.hold[1]), feintAt: feint ? range(r, 12, 20) : -1, to: (mv + range(r, 1, 2)) % 3};
    const quick = ai.chained < 2 && chance(r, p.chain[rage]);
    ai.chained = quick ? ai.chained + 1 : 0;
    ai.wait = quick ? range(r, 2, 8) : Math.max(4, range(r, p.gap[0], p.gap[1]) - rage * 8 - (ai.level - 1) * 8);
    return 1 << mv;
  }
  if (f.st === "charge" && f.mv < 3 && ai.plan) {
    const pl = ai.plan;
    if (pl.feintAt >= 0 && f.t >= pl.feintAt) { pl.feintAt = -1; pl.mv = pl.to; return 1 << pl.to; }
    return f.t < moveOf(f).min + pl.hold ? 1 << pl.mv : 0;
  }
  if (f.st === "open") ai.wait = Math.max(ai.wait, 14);
  return 0;
}

// ---- 店員（調整・自動テスト・デモ用の仮の人間。将来、妖怪側を遊ぶときの相手にもなる）
//   read: 正しい技を選ぶ %、jitter: 押す時刻のずれ（tick）、slip: おどしに釣られる %
export const createClerkAI = (seed, {read = 85, jitter = 6, slip = 30, guard = 10, combo = 80} = {}) =>
  ({r: rng(seed), o: {read, jitter, slip, guard, combo}, key: "", at: 0, b: 0, n: 0});
export function clerkInput(ai, s, me) {
  const f = s.f[me], o = s.f[1 - me], r = ai.r, k = ai.o;
  if (s.phase !== "fight" || s.freeze) return 0;
  if (f.gauge >= 100 && o.st === "charge" && (f.st === "idle")) return s.tick & 1 ? BTN.SUPER : 0;
  if (o.st === "open" && f.st === "idle") {
    if (!(s.tick % 6 === 0)) return 0;
    const best = [0, 1, 2].filter(i => !(f.used >> i & 1));
    return chance(r, k.combo) && best.length ? 1 << best[0] : 1 << range(r, 0, 2);
  }
  const h = nextHit(o); if (o.st !== "strike" || !h) { ai.key = ""; return 0; }
  const key = o.mv + ":" + o.hit;
  if (key !== ai.key) {
    ai.key = key; ai.at = 3 + range(r, -k.jitter, k.jitter);
    ai.b = h.fake ? (chance(r, k.slip) ? 1 << h.attr : 0) : chance(r, k.read) ? 1 << h.attr : 1 << (h.attr + range(r, 1, 2)) % 3;
    if (!h.fake && !moveOf(o).big && chance(r, k.guard)) ai.b = BTN.GUARD;
  }
  const u = untilHit(o);
  return ai.b && u <= ai.at && u > ai.at - 4 ? ai.b : 0;
}
