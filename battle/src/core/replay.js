// リプレイ = 組み合わせ + 両席の入力の列（ランレングス）。同じ入力なら、必ず同じ結果になる。
import {createBattle, step, hash, RULES} from "./sim.js";

export const createRecorder = (left, right, seed) => ({v: RULES.version, left, right, seed, runs: []});
export function record(rec, a, b) {
  const l = rec.runs[rec.runs.length - 1];
  if (l && l[0] === a && l[1] === b) l[2]++; else rec.runs.push([a, b, 1]);
}
export function play(rec, onTick) {
  if (rec.v !== RULES.version) throw new Error("リプレイの版が違います");
  const s = createBattle(rec);
  for (const [a, b, n] of rec.runs) for (let i = 0; i < n; i++) { step(s, [a, b]); if (onTick) onTick(s); }
  return s;
}
export const verify = (rec, expected) => hash(play(rec)) === expected;
