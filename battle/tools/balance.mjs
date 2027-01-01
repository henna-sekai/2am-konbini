// 仮の人間（うまさ 4 段階）を大量に戦わせて、勝率と長さを見る:  npm run balance
import {createBattle, step, RULES} from "../src/core/sim.js";
import {YOKAI, CHARS} from "../src/core/chars.js";
import {createYokaiAI, yokaiInput, createClerkAI, clerkInput, rng, next} from "../src/core/ai.js";
const N = +process.argv[2] || 300;
export const SKILL = {
  "初見": {read: 62, jitter: 17, slip: 60, guard: 15, combo: 30},
  "なれた": {read: 84, jitter: 11, slip: 30, guard: 12, combo: 70},
  "うまい": {read: 96, jitter: 6, slip: 8, guard: 4, combo: 98},
};
const masher = () => { const r = rng(7); return s => s.tick % 7 < 3 ? 1 << (next(r) % 3) : 0; };
const spam1 = b => s => s.tick % 8 < 4 ? b : 0;
const turtle = () => () => 8;
const row = (name, y, mk) => {
  let win = 0, sec = 0, hp = 0, max = 0, sup = 0, big = 0, time = 0;
  for (let n = 1; n <= N; n++) {
    const s = createBattle({right: y}), ai = createYokaiAI(n * 7919), me = mk(n); 
    while (s.phase !== "over") { step(s, [me(s), yokaiInput(ai, s, 1)]); for (const e of s.ev) if (e.k === "big") big++; }
    win += s.winner === 0; sec += s.tick / 60; hp += s.f[0].hp; max += s.f[0].maxCombo; sup += s.f[0].supers; time += s.how === "time";
  }
  console.log(name.padEnd(7, "　"), y.padEnd(10), `勝率 ${(100 * win / N).toFixed(0).padStart(3)}%  長さ ${(sec / N).toFixed(1)}s  残HP ${(hp / N).toFixed(0)}  最大コンボ ${(max / N).toFixed(1)}  必殺 ${(sup / N).toFixed(1)}  敵大技 ${(big / N).toFixed(1)}  時間切れ ${(100 * time / N).toFixed(0)}%`);
};
for (const y of YOKAI) {
  for (const [k, o] of Object.entries(SKILL)) row(k, y, n => { const a = createClerkAI(n * 104729, o); return s => clerkInput(a, s, 0); });
  row("連打", y, () => masher()); row("一つ技連打", y, () => spam1(1 << CHARS[y].weak)); row("亀", y, turtle);
}
