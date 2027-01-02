// 効果音はすべてここで合成する（録音素材・既存曲は使わない）。syn は OfflineAudioContext でも鳴らせる
(function () {
  "use strict";
  const env = (c, out, t, a, peak, d) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
  const osc = (c, out, t, type, f0, f1, d, peak, a = .002) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(c, out, t, a, peak, d)); o.start(t); o.stop(t + a + d + .03); };
  let noiseBuf = null, noiseCtx = null;
  const noise = (c, out, t, d, peak, type, f0, f1, q = 1) => {
    if (noiseCtx !== c) { noiseCtx = c; noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const a = noiseBuf.getChannelData(0); let s = 7; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 1073741823 - 1; } }
    const b = c.createBufferSource(); b.buffer = noiseBuf; const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); b.connect(f); f.connect(env(c, out, t, .002, peak, d)); b.start(t); b.stop(t + d + .04); };
  const step = n => Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, n)] / 12);
  const syn = {
    scan(c, o, t, x) { const f = 1480 * step(Math.floor((x.combo || 0) / 4)); osc(c, o, t, "square", f, f, x.perfect ? .075 : .05, x.perfect ? .10 : .06); if (x.perfect) { osc(c, o, t + .03, "sine", f * 1.5, f * 1.5, .11, .12); osc(c, o, t, "triangle", 190, 70, .07, .28); } else osc(c, o, t, "triangle", 150, 80, .05, .18); },
    big(c, o, t) { osc(c, o, t, "sine", 120, 42, .26, .5); noise(c, o, t, .2, .16, "lowpass", 1800, 200); },
    auto(c, o, t, x) { const f = 1850 * step(x.i % 5); osc(c, o, t, "square", f, f, .035, .045); osc(c, o, t, "triangle", 210, 90, .04, .14); },
    gold(c, o, t, x) { const f = x.perfect ? 1320 : 1100; osc(c, o, t, "triangle", f, f, .12, .2); osc(c, o, t + .05, "triangle", f * 1.5, f * 1.5, .16, .18); if (x.perfect) osc(c, o, t + .1, "sine", f * 2.25, f * 2.25, .2, .14); },
    miss(c, o, t) { osc(c, o, t, "sawtooth", 165, 92, .17, .13); noise(c, o, t, .07, .09, "bandpass", 500, 300); },
    ghost(c, o, t) { for (let i = 0; i < 4; i++) osc(c, o, t + i * .07, "sine", 520 - i * 70, 330 - i * 40, .1, .16, .01); },
    safe(c, o, t) { noise(c, o, t, .16, .07, "bandpass", 900, 2600, 2); },
    split(c, o, t) { [0, .05, .1].forEach((d, i) => osc(c, o, t + d, "sine", 600 + i * 260, 900 + i * 260, .05, .13)); },
    beat(c, o, t, x) { osc(c, o, t, "sine", x.fever ? 150 : 105, 48, .1, x.fever ? .34 : .26); noise(c, o, t, .03, .025, "highpass", 6000, 8000); },
    fever(c, o, t) { noise(c, o, t, .5, .16, "bandpass", 400, 6000, 1.2); osc(c, o, t, "sine", 90, 45, .5, .45); [523, 659, 784, 1047, 1319].forEach((f, i) => { osc(c, o, t + .05 + i * .055, "square", f, f, .28 - i * .03, .06); osc(c, o, t + .05 + i * .055, "triangle", f, f, .36, .1); }); },
    feverEnd(c, o, t) { osc(c, o, t, "triangle", 880, 220, .42, .2); noise(c, o, t, .35, .08, "lowpass", 3000, 300); },
    ready(c, o, t) { osc(c, o, t, "square", 880, 880, .07, .07); },
    go(c, o, t) { osc(c, o, t, "square", 1760, 1760, .2, .08); },
    end(c, o, t) { [0, .16, .32].forEach(d => osc(c, o, t + d, "square", 1245, 1245, .1, .07)); osc(c, o, t, "sine", 100, 45, .4, .3); },
    print(c, o, t) { for (let i = 0; i < 9; i++) noise(c, o, t + i * .075, .045, .07, "bandpass", 2400 + (i % 3) * 300, 1900, 3); },
    best(c, o, t) { [784, 988, 1175, 1568].forEach((f, i) => osc(c, o, t + i * .09, "triangle", f, f, .3, .16)); }
  };
  const bus = (c) => { const g = c.createGain(), k = c.createDynamicsCompressor(); g.gain.value = .6; k.threshold.value = -16; k.ratio.value = 6; k.attack.value = .002; k.release.value = .12; g.connect(k); k.connect(c.destination); return g; };
  let ctx = null, out = null, on = true;
  window.RushAudio = {
    syn, bus, set on(v) { on = v; }, get on() { return on; },
    start() { if (window.__rushLog) return; try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; if (!ctx) { ctx = new A({latencyHint: "interactive"}); out = bus(ctx); } if (ctx.state !== "running") ctx.resume().catch(() => {}); } catch (e) { ctx = null; } },
    sleep() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); },
    // after: 何秒後に鳴らすか
    play(name, x = {}, after = 0) { if (!on) return; if (window.__rushLog) { window.__rushLog.push([performance.now() / 1000 + after, name, x]); return; } if (!ctx || ctx.state !== "running") return; try { syn[name](ctx, out, ctx.currentTime + Math.max(0, after), x); } catch (e) {} },
    // 記録した音の並びを波形にする（デモ動画用）
    async render(log, sec, rate = 48000) { const c = new OfflineAudioContext(1, Math.ceil(sec * rate), rate), o = bus(c); for (const [t, n, x] of log) if (t >= 0 && t < sec) syn[n](c, o, t, x); return (await c.startRendering()).getChannelData(0); }
  };
})();
