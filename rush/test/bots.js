// プレイヤー像ごとの模擬プレイ。sd=タイミングのばらつき(秒) lapse=見のがす率 ghost=お化けをつい押す率
const C = require("../core.js");
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const BOTS = {
  "はじめて": {sd: .070, lapse: .12, ghost: .45, bias: .020}, "2〜3回目": {sd: .055, lapse: .06, ghost: .20, bias: .012}, "慣れた人": {sd: .038, lapse: .025, ghost: .07, bias: .006},
  "上級者": {sd: .028, lapse: .006, ghost: .015, bias: 0}, "達人": {sd: .018, lapse: .001, ghost: .003, bias: 0}, "機械(誤差0)": {sd: 0, lapse: 0, ghost: 0, bias: 0}};
function play(seed, b, rs) {
  const g = new C.Game(seed), r = C.rng(rs), plan = new Map();
  for (let t = 0; t <= C.DUR + .02; t += 1 / 60) {
    for (const n of g.notes) { if (n.done || plan.has(n.id) || n.t > t + .35) continue; if (n.type === "auto") continue;
      let at = null; if (n.type === "ghost") { if (r() < b.ghost) at = n.t + gauss(r) * .04; } else if (r() >= b.lapse) at = n.t + b.bias + gauss(r) * b.sd; plan.set(n.id, at); }
    const due = [...plan].filter(([id, at]) => at !== null && at <= t).sort((x, y) => x[1] - y[1]);
    for (const [id, at] of due) { plan.set(id, null); const n = g.byId.get(id); if (!["swept", "gone"].includes(n.done)) g.tap(Math.max(at, g.t)); }
    g.update(t);
  } return g.stats();
}
function mash(seed, hz, phase = 0) { const g = new C.Game(seed); for (let t = .5 + phase; t < C.DUR; t += 1 / hz) g.tap(t); g.update(C.DUR); return g.stats(); }
const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
module.exports = {BOTS, play, mash, med};
if (require.main === module) {
  const S = Array.from({length: 20}, (_, i) => "2027-01-" + String(i + 1).padStart(2, "0")), only = process.argv[2], row = (k, a) => console.log(k.padEnd(9, "　"), "得点中央", String(med(a.map(x => x.score))).padStart(6), "幅", Math.min(...a.map(x => x.score)), "-", Math.max(...a.map(x => x.score)),
    "コンボ", med(a.map(x => x.combo)), "P率", (med(a.map(x => x.rate)) * 100).toFixed(0) + "%", "ミス", med(a.map(x => x.miss)), "無敵", (a.reduce((s, x) => s + x.fevers, 0) / a.length).toFixed(2) + "回/" + (a.reduce((s, x) => s + x.feverTime, 0) / a.length).toFixed(1) + "秒", "無傷率", (a.filter(x => x.clean).length / a.length * 100).toFixed(1) + "%", "全P率", (a.filter(x => x.rate === 1).length / a.length * 100).toFixed(1) + "%", "ランク", "SABCD".split("").map(r => r + Math.round(a.filter(x => x.rank === r).length / a.length * 100)).join(" "));
  for (const k in BOTS) if (!only || only === k) row(k, S.flatMap(s => Array.from({length: 15}, (_, i) => play(s, BOTS[k], k + i))));
  if (!only || only === "連打") for (const hz of [3, 5, 8, 12, 20]) row("連打" + hz + "/秒", S.flatMap(s => [0, .03, .06].map(p => mash(s, hz, p))));
  row("何もしない", S.map(s => { const g = new C.Game(s); g.update(30); return g.stats(); }));
  const ch = S.map(s => C.chart(s).notes); console.log("譜面", med(ch.map(c => c.length)), "個", "1日分の内訳", JSON.stringify(ch[1].reduce((o, n) => (o[n.type] = (o[n.type] || 0) + 1, o), {})));
}
