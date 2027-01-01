// 効果音とリズムは、その場で合成する（音の素材ファイルなし）
let ac = null, out = null, noiseBuf = null, muted = false, bgm = null;
export const setMuted = m => { muted = m; if (out) out.gain.value = m ? 0 : .5; };
export function unlock() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : .5; const cp = ac.createDynamicsCompressor(); out.connect(cp); cp.connect(ac.destination); noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); let x = 1; for (let i = 0; i < d.length; i++) { x = Math.imul(x, 16807) % 2147483647; d[i] = x / 1073741823.5 % 1; } }
  if (ac.state === "suspended") ac.resume();
}
const env = (t, v, d, a = .004) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + d); g.connect(out); return g; };
const tone = (f, d, {to, type = "square", v = .2, at = 0} = {}) => { const t = ac.currentTime + at, o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(env(t, v, d)); o.start(t); o.stop(t + d + .02); };
const noise = (d, {f = 1200, to, q = 1, v = .3, at = 0, type = "bandpass"} = {}) => { const t = ac.currentTime + at, s = ac.createBufferSource(); s.buffer = noiseBuf; const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(b); b.connect(env(t, v, d)); s.start(t); s.stop(t + d + .02); };
const S = {
  tap: () => tone(880, .05, {v: .08}), ui: () => { tone(660, .07, {v: .12, type: "triangle"}); tone(990, .1, {v: .12, type: "triangle", at: .05}); },
  charge: a => tone([330, 440, 260][a], .22, {to: [420, 700, 180][a], type: "triangle", v: .2}), feint: () => { tone(700, .12, {to: 300, v: .12}); tone(300, .16, {to: 800, v: .12, at: .08}); },
  strike: () => noise(.4, {f: 400, to: 2600, v: .12, q: 2}), tech: () => noise(.07, {f: 3200, v: .12}),
  counter: a => { noise(.16, {f: 900, to: 200, v: .6}); tone(140, .22, {to: 50, type: "sine", v: .7}); tone([990, 1318, 1100][a], .22, {v: .12, type: "triangle"}); },
  perfect: () => { noise(.22, {f: 1600, to: 200, v: .7}); tone(160, .3, {to: 42, type: "sine", v: .9}); [1318, 1760, 2637].forEach((f, i) => tone(f, .4, {type: "triangle", v: .16, at: i * .045})); },
  follow: n => { noise(.09, {f: 1800, to: 500, v: .45}); tone(440 * 1.26 ** n, .12, {v: .12}); tone(150, .1, {to: 60, type: "sine", v: .5}); },
  trio: () => { noise(.3, {f: 900, to: 120, v: .8}); [880, 1108, 1318, 1760].forEach((f, i) => tone(f, .3, {v: .1, at: i * .05})); tone(110, .35, {to: 36, type: "sine", v: .9}); },
  hit: () => { noise(.25, {f: 500, to: 90, v: .8, q: .6}); tone(200, .25, {to: 45, type: "sawtooth", v: .3}); }, guard: () => { noise(.08, {f: 700, v: .4}); tone(240, .1, {v: .12, type: "triangle"}); }, just: () => { tone(1568, .25, {type: "triangle", v: .25}); tone(2093, .35, {type: "triangle", v: .2, at: .05}); }, whiff: () => noise(.14, {f: 1400, to: 300, v: .1}),
  big: () => { for (let i = 0; i < 3; i++) { tone(70, .3, {to: 40, type: "sine", v: .9, at: i * .2}); noise(.14, {f: 180, v: .4, at: i * .2}); } tone(440, .6, {to: 466, type: "sawtooth", v: .06}); },
  super: () => { noise(.5, {f: 300, to: 5000, v: .25, q: 2}); [392, 494, 587, 784].forEach((f, i) => tone(f, .8, {type: "triangle", v: .14, at: .28 + i * .08})); }, superhit: () => { noise(.6, {f: 1200, to: 60, v: 1, q: .5}); tone(120, .7, {to: 28, type: "sine", v: 1}); },
  win: () => [659, 523, 587, 392, 392, 587, 659, 523].forEach((f, i) => tone(f * 1.06, .34, {type: "triangle", v: .17, at: .15 + i * .17})), lose: () => [392, 370, 349, 262].forEach((f, i) => tone(f, .4, {type: "triangle", v: .2, at: i * .24})), ready: () => tone(1046, .5, {type: "triangle", v: .2}),
};
export const sfx = (k, a) => { if (ac && !muted && ac.state === "running") try { S[k](a); } catch (e) { /* 音は遊びを止めない */ } };
export function music(on) {
  clearInterval(bgm); bgm = null; if (!on || !ac) return; let n = 0, next = ac.currentTime + .1; const B = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49];
  bgm = setInterval(() => { if (ac.state !== "running") { next = ac.currentTime + .1; return; } while (next < ac.currentTime + .25) { const at = next - ac.currentTime, b = B[n >> 2 & 7]; if (!muted) { if (n % 4 === 0) tone(95, .12, {to: 42, type: "sine", v: .32, at}); if (n % 4 === 2) noise(.04, {f: 7000, v: .05, at}); if (n % 2 === 0) tone(b * 2, .13, {type: "triangle", v: .13, at}); if (n % 16 === 12) tone(b * 12, .3, {type: "sine", v: .04, at}); } n++; next += .107; } }, 90);
}
