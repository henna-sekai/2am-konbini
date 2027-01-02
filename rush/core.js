// 爆速レジのルールだけを持つ部分。画面も音も知らない（テストからも同じものを使う）
(function (root, make) { if (typeof module === "object" && module.exports) module.exports = make(); else root.RushCore = make(); })(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const DUR = 30, FEVER = 5, GRACE = 0.9, CLEAR = 0.45, STREAM = 0.115, JAM = 0.24, EMPTY = 80;
  const NEED = [85, 175, 270, 400];          // 無敵レジに必要なゲージ。回を重ねるほど重い＝無敵の常時化を防ぐ
  const lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const u = t => clamp(t / DUR, 0, 1);
  const beat = t => lerp(0.80, 0.385, Math.pow(u(t), 0.9));   // 拍の間隔（秒）
  const perfectW = t => lerp(0.075, 0.026, Math.pow(u(t), 1.2));             // Perfect の片側の幅（秒）
  const goodW = t => lerp(0.190, 0.082, Math.pow(u(t), 1.2));
  const ghostW = t => lerp(0.090, 0.070, u(t));
  const speed = t => lerp(6.2, 11.6, u(t));                   // レーンの速さ（単位/秒）
  const multOf = c => Math.min(5, 1 + Math.floor(c / 8));

  // 1日ぶんの譜面。同じ種からは、いつも同じ並びができる
  function chart(seed) {
    const r = rng("chart:" + seed), notes = [], beats = []; let id = 0, t = 1.7, last = "", lastGhost = false;
    const add = (at, type, x) => { const n = {id: id++, t: at, type, ...x}; notes.push(n); return n; };
    const P = {
      N: [1, (t) => add(t, "normal")],
      R: [1, () => {}],
      T: [2, (t, b) => { add(t, "normal"); add(t + b / 2, "normal"); add(t + b, "normal"); }],
      G: [2, (t, b) => { const d = t > 16 && r() < .5 ? b / 2 : b, a = add(t, "giant", {part: 1, span: d}); add(t + d, "giant", {part: 2, head: a.id}); }],
      S: [2, (t, b) => { const a = add(t, "split"); add(t + b / 2, "child", {head: a.id, k: 0}); add(t + b, "child", {head: a.id, k: 1}); }],
      X: [1, (t) => add(t, "ghost")],
      Y: [2, (t, b) => { add(t, "normal"); add(t + b / 2, "ghost"); add(t + b, "normal"); }]
    };
    const script = ["N", "N", "N", "N", "G", "N", "X", "N", "N", "S", "N"];   // 最初はこの順で1種類ずつ出会う
    while (t < DUR - 0.7) {
      const b = beat(t); let k;
      if (script.length) k = script.shift();
      else {
        const q = u(t), w = {N: 2.6 - q * 2, T: .8 + q * 2, G: 1.3, S: 1.6, X: lastGhost ? 0 : 1.5, Y: lastGhost ? 0 : .6 + q * 3.2, R: last === "R" ? 0 : .5};
        if (last !== "N") delete w[last];
        let s = Object.values(w).reduce((a, c) => a + c, 0) * r(); for (k in w) if ((s -= w[k]) <= 0) break;
      }
      const [len, put] = P[k]; if (t + len * b > DUR - 0.25) { add(t, "normal"); beats.push(t); break; }
      put(t, b); for (let i = 0; i < len; i++) beats.push(t + i * b);
      last = k; lastGhost = k === "X" || k === "Y"; t += len * b;
    }
    notes.sort((a, b) => a.t - b.t); return {notes, beats};
  }

  class Game {
    constructor(seed) {
      this.seed = seed; const c = chart(seed); this.notes = c.notes; this.beats = c.beats; this.byId = new Map(this.notes.map(n => [n.id, n]));
      this.t = 0; this.score = 0; this.combo = 0; this.best = 0; this.gauge = 0; this.fevers = []; this.jam = -1; this.over = false; this.ev = [];
      this.n = {perfect: 0, good: 0, miss: 0, empty: 0, ghostHit: 0, ghostSafe: 0, auto: 0, goldPerfect: 0, goldGood: 0, gold: 0}; this.err = [];
    }
    get need() { return NEED[Math.min(this.fevers.length, NEED.length - 1)]; }
    // 無敵レジを終えるたびレベルが上がり、判定がせまくなる（うまい人ほど難しくなる）
    get level() { return 1 + this.fevers.filter(f => this.t >= f.b).length; }
    pw(t) { return Math.max(0.018, perfectW(t) * Math.pow(0.70, this.level - 1)); }
    gw(t) { return Math.max(0.038, goodW(t) * Math.pow(0.52, this.level - 1)); }
    get mult() { return multOf(this.combo); }
    fever(t = this.t) { const f = this.fevers[this.fevers.length - 1]; return f && t < f.b ? f : null; }
    emit(k, x) { this.ev.push({k, t: this.t, ...x}); }
    take() { const e = this.ev; this.ev = []; return e; }
    // レーンの移動量。商品の位置は dist(商品の時刻) - dist(いま)
    dist(t) { let d = lerp(6.2, 11.6, 0) * t + (11.6 - 6.2) / DUR * t * t / 2; for (const f of this.fevers) { const a = Math.min(t, f.b) - f.a; if (a > 0) d += a * 9; } return d; }
    add(p) { const v = Math.round(p * this.mult * (this.fever() ? 2 : 1)); this.score += v; return v; }
    fill(g) { if (this.fever()) return; this.gauge = Math.min(this.need, this.gauge + g); if (this.gauge >= this.need) this.startFever(); }
    hitCombo() { this.combo++; this.best = Math.max(this.best, this.combo); }
    miss(why, note) {
      this.n.miss++; if (why === "empty") { this.n.empty++; this.score = Math.max(0, this.score - EMPTY); } if (why === "ghost") this.n.ghostHit++;
      const lost = this.combo; this.combo = 0; this.gauge = Math.max(0, this.gauge - (why === "ghost" ? 30 : 14)); if (why === "empty" || why === "ghost") this.jam = this.t + JAM;
      this.emit("miss", {why, note, lost});
    }
    startFever() {
      const a = this.t, b = Math.min(DUR, a + FEVER), i = this.fevers.length, r = rng("fever:" + this.seed + ":" + i); this.fevers.push({a, b, i}); this.gauge = 0;
      // いま見えている分は一掃、無敵中と終わった直後の分は引っこめる
      const swept = []; for (const n of this.notes) if (!n.done && n.t < b + GRACE) { if (n.t - a < 1.6) { swept.push(n); this.n.auto++; this.add(20); } n.done = "swept"; }
      const extra = []; let id = 10000 * (i + 1);
      const kinds = ["normal", "normal", "normal", "giantA", "split", "normal", "ghost", "normal"];
      for (let t = a + CLEAR, k = 0; t < b - .05; t += STREAM, k++) extra.push({id: id++, t, type: "auto", look: kinds[Math.floor(r() * kinds.length)], lane: (k % 3) - 1});
      for (let t = a + CLEAR + .55; t < b - .2; t += .46 + Math.floor(r() * 3) * .115) { extra.push({id: id++, t, type: "gold"}); this.n.gold++; }
      this.notes = this.notes.concat(extra).sort((x, y) => x.t - y.t); extra.forEach(n => this.byId.set(n.id, n));
      this.emit("fever", {swept, a, b, i});
    }
    update(t) {
      if (this.over) return; t = Math.min(t, DUR);
      const f = this.fever();
      for (const n of this.notes) {
        if (n.done) continue; if (n.t > t + .3) break;
        if (n.type === "auto") { if (n.t <= t) { this.t = n.t; n.done = "auto"; this.n.auto++; this.emit("auto", {note: n, v: this.add(20)}); } }
        else if (n.type === "gold") { if (t > n.t + this.gw(n.t)) { n.done = "lost"; this.emit("goldLost", {note: n}); } }
        else if (n.type === "ghost") { if (t > n.t + ghostW(n.t)) { this.t = t; n.done = "safe"; this.n.ghostSafe++; const v = this.add(50); this.emit("safe", {note: n, v}); this.fill(5); } }
        else if (t > n.t + this.gw(n.t)) { this.t = t; n.done = "miss"; this.cut(n); this.miss("late", n); }
      }
      this.t = t;
      if (f && t >= f.b) { this.emit("feverEnd", {i: f.i}); }
      if (t >= DUR) { this.over = true; this.emit("end"); }
    }
    cut(n) { if (n.type === "split") for (const m of this.notes) if (m.type === "child" && m.head === n.id && !m.done) m.done = "gone"; }
    tap(t) {
      if (this.over || t < 0) return; this.update(t); if (this.over) return; t = this.t;
      if (this.fever()) {
        let g = null; for (const n of this.notes) if (n.type === "gold" && !n.done && Math.abs(n.t - t) <= .2 && (!g || Math.abs(n.t - t) < Math.abs(g.t - t))) g = n;
        if (!g) { this.emit("idle"); return; }
        const d = Math.abs(g.t - t);
        if (d <= this.pw(t)) { g.done = "perfect"; this.n.goldPerfect++; this.hitCombo(); this.emit("gold", {note: g, perfect: true, v: this.add(200)}); }
        else if (d <= this.gw(t)) { g.done = "good"; this.n.goldGood++; this.emit("gold", {note: g, perfect: false, v: this.add(70)}); }
        else { g.done = "lost"; this.emit("goldLost", {note: g}); }
        return;
      }
      if (t < this.jam) { this.emit("jam"); return; }
      let n = null, gh = null;
      for (const m of this.notes) { if (m.done) continue; if (m.t > t + .3) break;
        if (m.type === "ghost") { if (Math.abs(m.t - t) <= ghostW(m.t)) gh = m; } else if (!n && Math.abs(m.t - t) <= this.gw(m.t)) n = m; }
      if (gh && (!n || Math.abs(gh.t - t) < Math.abs(n.t - t))) { gh.done = "hit"; this.miss("ghost", gh); return; }
      if (!n) {   // すぐ近くに商品があれば「はやい／おそい」でその1個だけを失う。なにも無い所は空打ち
        let w = null; for (const m of this.notes) { if (m.done || m.type === "ghost") continue; if (m.t > t + .3) break; if (Math.abs(m.t - t) <= this.gw(m.t) + .09 && (!w || Math.abs(m.t - t) < Math.abs(w.t - t))) w = m; }
        if (w) { w.done = "miss"; this.cut(w); this.miss(t < w.t ? "early" : "slow", w); } else this.miss("empty"); return;
      }
      const d = t - n.t, p = Math.abs(d) <= this.pw(n.t); n.done = p ? "perfect" : "good"; this.n[n.done]++; this.err.push(d); this.hitCombo();
      let v = this.add(p ? 100 : 40), full = false;
      if (n.type === "giant" && n.part === 2) { const h = this.byId.get(n.head).done; if (h === "perfect" || h === "good") { v += this.add(150); full = true; } }
      this.emit("hit", {note: n, perfect: p, v, d, full}); this.fill(n.type === "child" ? (p ? 7 : 5) : (p ? 9 : 6));
    }
    stats() {
      const n = this.n, all = n.perfect + n.good + n.miss, e = this.err, m = e.length ? e.reduce((a, b) => a + b, 0) / e.length : 0;
      return {score: this.score, combo: this.best, perfect: n.perfect, good: n.good, miss: n.miss, rate: all ? n.perfect / all : 0, fevers: this.fevers.length, feverTime: this.fevers.reduce((a, f) => a + f.b - f.a, 0), gold: n.goldPerfect, goldAll: n.gold, clean: !n.miss && n.goldPerfect + n.goldGood === n.gold, offset: m, ratio: this.score / par(this.seed), rank: rankOf(this.score, this.seed)};
    }
  }
  // その日のお手本（ずれ0で全部とった得点）。ランクはお手本との比で決める＝日によって譜面がちがっても公平
  const pars = {};
  function par(seed) {
    if (pars[seed]) return pars[seed]; const g = new Game(seed);
    for (let t = 0; t < DUR; t += .01) { for (const n of g.notes) { if (n.t > t + .01) break; if (!n.done && n.type !== "ghost" && n.type !== "auto" && n.t >= t) g.tap(n.t); } g.update(t + .01); }
    return pars[seed] = g.score;
  }
  const RANK = [["S", .93], ["A", .70], ["B", .34], ["C", .10], ["D", 0]];
  const rankOf = (score, seed) => RANK.find(r => score / par(seed) >= r[1])[0];
  return {DUR, FEVER, GRACE, JAM, NEED, RANK, Game, chart, rng, beat, perfectW, goodW, ghostW, speed, multOf, rankOf, par};
});
