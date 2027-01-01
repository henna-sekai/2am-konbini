// 音は全部、その場で合成するオリジナル（音源ファイル・既存曲の旋律は使わない）。
// Synth は AudioContext でも OfflineAudioContext でも同じ音を出す（デモ動画の書き出しで使う）。
const hz = n => 220 * 2 ** (n / 12);          // n = A3 からの半音
// 1 小節 16 分割 × 4 小節。x = 休み
const X = null, MASTER = 1.25;
const LEAD = [0, X, X, 3, X, 2, X, 0, 7, X, 6, X, 7, X, X, X, 0, X, X, 3, X, 2, X, 0, 8, X, 7, X, 3, X, X, X, 5, X, X, 8, X, 7, X, 5, 12, X, 11, X, 8, X, 7, X, 6, X, 7, X, 6, X, 3, X, 2, X, 3, X, 2, X, -1, X];
const BOSS = [0, 0, X, 6, X, 5, X, 1, X, 0, X, X, 12, X, 13, X, 0, 0, X, 6, X, 5, X, 8, X, 7, X, X, 6, X, 1, X, 3, 3, X, 9, X, 8, X, 4, X, 3, X, X, 15, X, 14, X, 1, X, 2, X, 3, X, 4, X, 5, X, 6, X, 7, 8, 9, 11];
const ROOT = [0, 0, 5, 6], BROOT = [0, 0, 3, 1], ARP = [0, 3, 7, 12, 7, 3];
export const TRACK = {title: {bpm: 96, k: 0, h: 0, s: 0, a: 1, l: .5}, w0: {bpm: 138, k: 1, h: 1, s: 1, a: 0, l: 1}, w1: {bpm: 148, k: 1, h: 2, s: 1, a: 1, l: 1}, w2: {bpm: 158, k: 2, h: 2, s: 2, a: 1, l: 1}, rush: {bpm: 176, k: 3, h: 2, s: 2, a: 2, l: 1, up: 12}, boss: {bpm: 164, k: 2, h: 2, s: 2, a: 1, l: 1, boss: 1}};
export const stepLen = (tr, danger) => 15 / (TRACK[tr].bpm + (danger ? 8 : 0));

export class Synth {
  constructor(ctx, {bgm = .6, se = .8} = {}) {
    this.c = ctx; const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; const pre = ctx.createGain(), ws = ctx.createWaveShaper(), cv = new Float32Array(2049); pre.gain.value = .4; for (let i = 0; i < 2049; i++) cv[i] = Math.tanh((i / 1024 - 1) * 2.3) * .94; ws.curve = cv; cp.connect(pre); pre.connect(ws); ws.connect(ctx.destination);      // 重なっても割れない出口
    this.master = ctx.createGain(); this.master.gain.value = MASTER; this.master.connect(cp); this.se = ctx.createGain(); this.mu = ctx.createGain(); this.duck = ctx.createGain(); this.se.connect(this.master); this.mu.connect(this.duck); this.duck.connect(this.master); this.vol(bgm, se); this.out = this.se;
    this.nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = this.nb.getChannelData(0); let x = 1; for (let i = 0; i < d.length; i++) { x = Math.imul(x, 1103515245) + 12345 | 0; d[i] = x / 2147483648; }
  }
  vol(b, s) { this.mu.gain.value = b * .62; this.se.gain.value = s * 1.35; }
  env(t, v, d, a = .004) { const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + Math.max(d, a + .01)); g.connect(this.out); return g; }
  tone(t, f, d, {to, type = "square", v = .2, vib = 0} = {}) { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); if (vib) { const l = this.c.createOscillator(), lg = this.c.createGain(); l.frequency.value = 6.5; lg.gain.value = f * vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + d + .03); } o.connect(this.env(t, v, d)); o.start(t); o.stop(t + d + .03); }
  noise(t, d, {f = 1200, to, q = 1, v = .3, type = "bandpass"} = {}) { const s = this.c.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = this.c.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b); b.connect(this.env(t, v, d)); s.start(t); s.stop(t + d + .03); }
  // BGM の 1 ステップ
  step(n, t, tr, danger) {
    this.out = this.mu; const k = TRACK[tr], i = n % 16, bar = (n >> 4) % 4, rt = (k.boss ? BROOT : ROOT)[bar], L = stepLen(tr, danger), sec = (n >> 6) % 2;
    if (k.k && (k.k === 3 ? i % 4 === 0 : i === 0 || i === 8 || (k.k > 1 && (i === 6 || i === 11)))) this.tone(t, 130, .15, {to: 42, type: "sine", v: .85});
    if (k.s && (i === 4 || i === 12 || (k.s > 1 && i === 15))) { this.noise(t, .12, {f: 1900, v: .34, q: .7}); this.tone(t, 210, .07, {to: 120, type: "triangle", v: .25}); }
    if (k.h && (k.h > 1 || i % 2 === 0)) this.noise(t, i % 4 === 2 ? .07 : .03, {f: 8500, v: i % 4 === 2 ? .16 : .08, type: "highpass"});
    const bs = k.k ? [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1][i] : i % 8 === 0; if (bs) this.tone(t, hz(rt - 24 + (i % 8 === 6 ? 12 : 0)), L * 1.5, {type: "sawtooth", v: .2}), this.tone(t, hz(rt - 24), L * 1.6, {type: "sine", v: .32});
    if (k.a && (k.a > 1 || i % 2 === 0)) this.tone(t, hz(rt + ARP[(n >> (k.a > 1 ? 0 : 1)) % 6] + 12), L * .9, {type: "triangle", v: .1});
    const m = (k.boss ? BOSS : LEAD)[n % 64]; if (m !== X && k.l) { const up = (k.up || 0) + (sec && !k.boss ? 12 : 0); this.tone(t, hz(m + up), L * 1.9, {type: k.k ? "square" : "sine", v: .125 * k.l, vib: k.boss || !k.k ? .012 : .005}); if (sec || k.boss) this.tone(t, hz(m + up - 5 - (k.boss ? 1 : 0)), L * 1.5, {type: "triangle", v: .07}); }
    if (k.boss && (i === 0 || i === 10) && bar % 2 === 0) for (const z of [0, 6, 13]) this.tone(t, hz(rt + z), .2, {type: "sawtooth", v: .07});
    if (danger && i % 4 < 2) this.tone(t, hz(i % 8 < 4 ? 24 : 25), L * .9, {type: "square", v: .05});
    this.out = this.se;
  }
  sfx(k, a, t) {
    this.out = this.se; const T = (f, d, o = {}) => this.tone(t + (o.at || 0), f, d, o), N = (d, o = {}) => this.noise(t + (o.at || 0), d, o), seq = (ns, g, d, o) => ns.forEach((n, i) => n !== X && T(hz(n), d, {...o, at: (o.at || 0) + i * g}));
    const S = {
      tap: () => T(880, .04, {v: .05}), ui: () => { T(660, .07, {v: .14, type: "triangle"}); T(990, .1, {v: .14, type: "triangle", at: .05}); },
      charge: () => T([330, 440, 260][a], .16, {to: [420, 700, 180][a], type: "triangle", v: .17}), link: () => { T(520, .07, {v: .1}); T(780, .08, {v: .1, at: .05}); }, feint: () => { T(700, .1, {to: 300, v: .12}); T(300, .14, {to: 800, v: .12, at: .07}); }, strike: () => N(.25, {f: 400, to: 2600, v: .1, q: 2}), tech: () => N(.06, {f: 3200, v: .1}),
      note: () => { T([523, 784, 659][a], .22, {type: "triangle", v: .32}); T([1046, 1568, 1318][a], .12, {v: .08}); },
      counter: () => { N(.14, {f: 900, to: 200, v: .6}); T(140, .2, {to: 50, type: "sine", v: .75}); T([990, 1318, 1100][a], .2, {v: .13, type: "triangle"}); }, perfect: () => { N(.2, {f: 1600, to: 200, v: .7}); T(160, .28, {to: 42, type: "sine", v: .95}); [1318, 1760, 2637].forEach((f, i) => T(f, .35, {type: "triangle", v: .17, at: i * .04})); },
      follow: () => { N(.08, {f: 1800, to: 500, v: .45}); T(440 * 1.26 ** a, .11, {v: .13}); T(150, .1, {to: 60, type: "sine", v: .5}); }, trio: () => { N(.28, {f: 900, to: 120, v: .8}); [880, 1108, 1318, 1760].forEach((f, i) => T(f, .28, {v: .1, at: i * .045})); T(110, .33, {to: 36, type: "sine", v: .95}); },
      hit: () => { N(.22, {f: 900, to: 160, v: 1.1, q: .5}); T(220, .28, {to: 50, type: "sawtooth", v: .55}); T(110, .2, {to: 45, type: "sine", v: .8}); }, saved: () => { T(784, .2, {type: "triangle", v: .25}); T(1175, .3, {type: "triangle", v: .25, at: .08}); }, guard: () => { N(.08, {f: 700, v: .4}); T(240, .1, {v: .12, type: "triangle"}); }, just: () => { T(1568, .22, {type: "triangle", v: .25}); T(2093, .3, {type: "triangle", v: .2, at: .05}); }, whiff: () => N(.12, {f: 1400, to: 300, v: .12}),
      ko: () => { N(.3, {f: 2400, to: 200, v: .5}); T(300, .35, {to: 1800, v: .12}); T(90, .25, {to: 35, type: "sine", v: .9}); },
      // 入店チャイム（オリジナルの 3 音。人数がふえると、高く急になる）
      chime: () => [14, 9, 17].forEach((n, i) => { T(hz(n + a * 2), .42, {type: "sine", v: .3, at: i * (.13 - a * .015)}); T(hz(n + a * 2 + 12), .2, {type: "triangle", v: .07, at: i * (.13 - a * .015)}); }),
      side: () => { for (let i = 0; i < 2; i++) { T(740, .09, {v: .24, at: i * .16}); T(988, .09, {v: .24, at: i * .16 + .08}); } N(.3, {f: 300, to: 1800, v: .2}); }, angry: () => { T(196, .14, {type: "sawtooth", v: .13}); T(185, .2, {type: "sawtooth", v: .13, at: .12}); }, burst: () => { N(.5, {f: 300, to: 80, v: .9, q: .5}); for (let i = 0; i < 4; i++) T(880 - i * 120, .1, {v: .14, at: i * .07}); },
      big: () => { for (let i = 0; i < 3; i++) { T(70, .28, {to: 40, type: "sine", v: .9, at: i * .15}); N(.12, {f: 180, v: .4, at: i * .15}); } T(440, .5, {to: 466, type: "sawtooth", v: .07}); }, level: () => { seq([0, 4, 7, 12, 16, 19, 24], .05, .3, {v: .13}); seq([12, 19, 28], .05, .5, {v: .16, type: "triangle", at: .3}); }, took: () => { T(hz(12), .12, {v: .15}); T(hz(19), .25, {v: .15, at: .08}); N(.2, {f: 5000, v: .1}); }, tick: () => T(1500, .03, {v: .1}),
      wave: () => { T(hz(-12), .5, {type: "sawtooth", v: .16}); T(hz(-6), .5, {type: "sawtooth", v: .12, at: .1}); N(.5, {f: 200, to: 3000, v: .2}); }, ready: () => { T(1046, .2, {type: "triangle", v: .2}); T(1568, .4, {type: "triangle", v: .2, at: .1}); },
      super: () => { N(.45, {f: 300, to: 5000, v: .28, q: 2}); [392, 494, 587, 784].forEach((f, i) => T(f, .7, {type: "triangle", v: .15, at: .2 + i * .06})); }, superhit: () => { N(.55, {f: 1200, to: 60, v: 1, q: .5}); T(120, .6, {to: 28, type: "sine", v: 1}); },
      // 勝利・敗北のジングル
      win: () => { const m = [0, 0, 3, 7, X, 6, 7, X, 12, X, 11, 12, 15, X, 14, X, 12, X, X, 19, X, X, 24]; seq(m, .115, .24, {v: .15}); seq(m.map(n => n === X ? X : n - 12), .115, .3, {v: .14, type: "triangle"}); [0, 4, 8, 12, 16, 19, 22].forEach(i => { T(130, .15, {to: 42, type: "sine", v: .8, at: i * .115}); N(.1, {f: 2200, v: .25, at: i * .115 + .057}); }); [12, 16, 19, 24].forEach(n => T(hz(n), 1.6, {type: "triangle", v: .12, at: 22 * .115})); },
      lose: () => { seq([7, 6, 5, 4, X, 3, X, 2, X, -5], .17, .3, {v: .26, vib: .02}); seq([-5, -6, -7, -8, X, -9, X, -10, X, -17], .17, .34, {v: .18, type: "triangle"}); T(hz(-29), .9, {type: "sawtooth", v: .2, at: 1.55}); }, clang: () => { N(.5, {f: 2600, to: 300, v: .9, q: 3}); [311, 467, 733].forEach(f => T(f, .6, {v: .1})); T(80, .4, {to: 35, type: "sine", v: 1}); }, stamp: () => { N(.15, {f: 400, v: .8}); T(110, .2, {to: 40, type: "sine", v: 1}); }, count: () => T(1200, .03, {v: .07}), boing: () => T(180 + a * 40, .16, {to: 420 + a * 50, type: "triangle", v: .15}), boom: () => { N(.7, {f: 700, to: 50, v: 1, q: .4}); T(90, .7, {to: 25, type: "sine", v: 1}); },
    }; if (S[k]) S[k]();
  }
}

// ---- 実機での再生。タイマーは 1 つだけ。二重に始めても増えない
let ctx = null, sy = null, timer = 0, n = 0, nextT = 0, track = null, danger = false, want = false, muted = false, vols = {bgm: .6, se: .8}, log = null, vt = 0;
export const audioInfo = () => ({state: ctx ? ctx.state : "none", timers: timer ? 1 : 0, track, danger, muted, steps: n, vols});
export const setLog = l => { log = l; }; export const setTime = t => { vt = t; };
export function unlock() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); sy = new Synth(ctx, vols); sy.master.gain.value = muted ? 0 : MASTER; } if (ctx.state !== "running" && !document.hidden) ctx.resume(); if (track && want) start(); }
export const setMuted = m => { muted = m; if (sy) sy.master.gain.value = m ? 0 : MASTER; };
export const setVol = (b, s) => { vols = {bgm: b, se: s}; if (sy) sy.vol(b, s); };
export const sfx = (k, a = 0) => { if (log) log.push([vt, "s", k, a]); if (ctx && !muted && ctx.state === "running") try { sy.sfx(k, a, ctx.currentTime + .002); } catch (e) { /* 音は遊びを止めない */ } };
function start() { if (timer || !ctx) return; nextT = ctx.currentTime + .06; timer = setInterval(() => { if (ctx.state !== "running") return; if (nextT < ctx.currentTime - .2) nextT = ctx.currentTime + .05; while (track && nextT < ctx.currentTime + .22) { if (!muted) sy.step(n, nextT, track, danger); nextT += stepLen(track, danger); n++; } }, 50); }
export function music(tr) { if (log && tr !== track) log.push([vt, "m", tr, 0]); if (tr === track) { if (tr) start(); return; } track = tr; n = 0; want = !!tr; if (!tr) { clearInterval(timer); timer = 0; return; } if (ctx) { nextT = Math.max(nextT, ctx.currentTime + .05); start(); } }
export const setDanger = d => { if (d !== danger) { danger = d; if (log) log.push([vt, "d", d, 0]); } };
export const duck = on => { if (log) log.push([vt, "k", on ? .3 : 1, 0]); if (sy) sy.duck.gain.setTargetAtTime(on ? .3 : 1, ctx.currentTime, .05); };
export const suspend = () => { if (ctx && ctx.state === "running") ctx.suspend(); }; export const resume = () => { if (ctx && ctx.state !== "running") ctx.resume(); };
// 記録した音を、オフラインで波形にする（デモ用）
export async function renderLog(L, dur, rate = 44100) {
  const o = new OfflineAudioContext(2, Math.ceil(dur * rate), rate), s = new Synth(o, vols); let tr = null, dg = false, at = 0, c = 0, i = 0; const ev = L.slice().sort((a, b) => a[0] - b[0]); for (const e of ev) { if (e[1] === "s") s.sfx(e[2], e[3], e[0] + .01); if (e[1] === "k") s.duck.gain.setTargetAtTime(e[2], e[0], .05); }
  const ms = ev.filter(e => e[1] === "m" || e[1] === "d"); while (at < dur) { while (i < ms.length && ms[i][0] <= at + .001) { if (ms[i][1] === "m") { tr = ms[i][2]; c = 0; } else dg = ms[i][2]; i++; } if (tr) { s.step(c++, at + .01, tr, dg); at += stepLen(tr, dg); } else at = i < ms.length ? ms[i][0] : dur; }
  return o.startRendering();
}
