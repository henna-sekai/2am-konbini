// AI は人間と同じ入力（5 ボタンのビット）だけを作る。状態を書き換えたり、先の入力をのぞいたりしない。
import {CHARS} from "./chars.js";
import {BTN, moveOf, hitsOf, nextHit, untilHit} from "./sim.js";
import {rng, next} from "./rng.js";
import {threats, waveOf} from "./run.js";

export {rng, next};
const range = (r, a, b) => a + next(r) % (b - a + 1);
const chance = (r, pct) => next(r) % 100 < pct;
const weighted = (r, w) => { let n = next(r) % w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { n -= w[i]; if (n < 0) return i; } return 0; };

// ---- 妖怪
export const createYokaiAI = (seed, {level = 1} = {}) => ({r: rng(seed), level, wait: 30, plan: null, seen: [0, 0, 0], foe: "", chained: 0});
// run があれば連戦: 間を詰め、連携を足し、割り込みの着弾とは重ねない
export function yokaiInput(ai, s, me, run = null) {
  const f = s.f[me], o = s.f[1 - me], c = CHARS[f.char], p = c.ai, r = ai.r;
  if ((run || s).phase !== "fight" || s.freeze) return 0;
  const wv = run && waveOf(run), rush = wv && wv.kind === "rush", sideLeft = s.side ? s.side.at - s.side.t + 30 : 0;
  // 相手がよく出す技をおぼえる（見えた技だけ）
  const tag = o.st + o.mv; if (tag !== ai.foe) { ai.foe = tag; if ((o.st === "tech" || o.st === "follow") && o.mv < 3) ai.seen[o.mv]++; }
  const rage = (run ? wv.kind === "boss" ? run.bossP : run.cur.e : f.hp * 2 < c.hp) ? 1 : 0;
  if (run && o.st === "hurt") ai.wait = Math.min(ai.wait, 8);      // ミスには、すぐ追い打ち
  if (f.st === "idle") {
    if (ai.plan) ai.plan = null;
    if (--ai.wait > 0) return 0;
    const k = moveOf({...f, mv: 0}); if (sideLeft && k.min + k.hits[0].at < sideLeft) return 0;
    if (f.gauge >= 100) { ai.wait = range(r, 40, 70); return BTN.SUPER; }
    const w = p.weights.slice();
    if (chance(r, p.read)) { const m = ai.seen.indexOf(Math.min(...ai.seen)); w[m] += 8; }
    const mv = weighted(r, w);
    const feint = f.gauge >= 8 && chance(r, p.feint[rage]);
    ai.plan = {mv, hold: range(r, p.hold[0], p.hold[1]), feintAt: feint ? range(r, 12, 20) : -1, to: (mv + range(r, 1, 2)) % 3, link: []};
    if (run && f.str && chance(r, wv.link)) for (let i = range(r, 1, f.str); i > 0; i--) ai.plan.link.push(range(r, 0, 2));
    if (rush) { ai.plan.hold = 0; ai.plan.feintAt = -1; }
    const quick = ai.chained < 2 && chance(r, p.chain[rage]);
    ai.chained = quick ? ai.chained + 1 : 0;
    if (run) { ai.wait = rush ? 2 : quick ? range(r, 2, 6) : Math.max(4, Math.floor(range(r, p.gap[0], p.gap[1]) * 60 / f.spd)); return 1 << mv; }
    ai.wait = quick ? range(r, 2, 8) : Math.max(4, range(r, p.gap[0], p.gap[1]) - rage * 8 - (ai.level - 1) * 8);
    return 1 << mv;
  }
  if (f.st === "charge" && f.mv < 3 && ai.plan) {
    const pl = ai.plan;
    if (pl.feintAt >= 0 && f.t >= pl.feintAt) { pl.feintAt = -1; pl.mv = pl.to; return 1 << pl.to; }
    if (sideLeft && moveOf(f).hits[0].at < sideLeft) return 1 << pl.mv;
    return f.t < moveOf(f).min + pl.hold ? 1 << pl.mv : 0;
  }
  if (f.st === "strike" && ai.plan && ai.plan.link.length && f.t > 2) return f.t % 2 ? 1 << ai.plan.link[0] : (f.t > 4 && ai.plan.link.shift(), 0);
  if (f.st === "charge" && f.mv === 3 && moveOf(f).seq) return f.t > 24 && f.t % 22 === 0 ? 1 << range(r, 0, 2) : 0;      // 復唱の順番を 1 つずつ見せる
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

// 連戦用のボット。人に近づけるため、同時に来ると読みが落ち、印なしの復唱は忘れやすい。強化は候補から選ぶ
const LIKE = ["tea", "breath", "eye", "rul", "rec", "sca", "comb", "four", "badge", "queue", "edge", "domino", "fire", "motto", "just", "card"];
export const createRunBot = (seed, {read = 85, jitter = 6, slip = 30, guard = 8, combo = 80, smart = true} = {}) => ({r: rng(seed), o: {read, jitter, slip, guard, combo, smart}, seen: {}, hold: 0});
export function runBot(ai, run) {
  const r = ai.r, k = ai.o, s = run.b, f = s.f[0], o = s.f[1];
  if (run.phase === "pick") { if (run.t !== 50) return 0; const a = run.offer.map((x, i) => [LIKE.indexOf(x) - (x === "tea" && f.hp < 60 ? 9 : 0), i]).sort((x, y) => x[0] - y[0]); return 1 << (k.smart ? a[0][1] : range(r, 0, 2)); }
  if (run.phase !== "fight" || s.freeze) return 0;
  const T = threats(run).filter(t => t.until >= -3), t = T[0];
  if (f.gauge >= 100 && f.st === "idle" && (run.gate ? o.mv === 3 && o.st === "strike" : o.mv === 3 || f.hp < 30 || run.cur.e)) return s.tick & 1 ? BTN.SUPER : 0;
  if (t && t.until <= 24) {
    const key = (t.side ? "s" + s.side.id + ":" + (s.side.at - t.until) : run.cur.id + ":" + o.mv + ":" + o.hit); let a = ai.seen[key];
    if (!a || (!t.side && a.run !== run.tick - o.t)) {
      const p = k.read - (T.length > 1 ? (100 - k.read) >> 1 : 0) - (t.blind ? (100 - k.read) >> 1 : 0) - (o.spd > 130 ? (100 - k.read) / 3 | 0 : 0);
      a = ai.seen[key] = {run: run.tick - o.t, at: 3 + range(r, -k.jitter, k.jitter), b: t.fake ? (chance(r, k.slip) ? 1 << t.attr : 0) : chance(r, p) ? 1 << t.attr : 1 << (t.attr + range(r, 1, 2)) % 3}; if (!t.fake && !t.big && chance(r, k.guard)) a.b = BTN.GUARD;
      if (Object.keys(ai.seen).length > 40) ai.seen = {[key]: a};
    }
    if (a.b && t.until <= a.at && t.until > a.at - 4) return a.b; if (t.until <= 24) return 0;
  }
  if (o.st === "open" && f.st === "idle" && s.tick % 6 === 0) { const b = [0, 1, 2].filter(i => !(f.used >> i & 1)); return chance(r, k.combo) && b.length ? 1 << b[0] : 1 << range(r, 0, 2); }
  return 0;
}
