// 画面の上に重ねる 2D の演出（輪・文字・粒・カットイン）。時間は update(dt) だけで進む。
import faceUrl from "../../assets/rei_face.png";
export const COL = ["#ff4a3a", "#2fa8ff", "#ffc21a"], DARK = ["#8f1409", "#0b4a80", "#7d5700"];
const F = '"Dela Gothic One","Zen Maru Gothic",sans-serif', cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), out = x => 1 - (1 - x) ** 3, back = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const faceImg = new Image(); faceImg.src = faceUrl;

// iOS 15 以前には角丸の命令がない
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
export function shape(g, attr, x, y, r) { g.beginPath(); if (attr === 0) g.roundRect(x - r * .88, y - r * .88, r * 1.76, r * 1.76, r * .2); else if (attr === 1) g.arc(x, y, r, 0, 7); else { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r * 1.22, y + r * .16 + Math.sin(a) * r * 1.22); } g.closePath(); } }
export function icon(g, attr, x, y, r) {          // レシート / バーコード / 看板
  g.save(); g.translate(x, y); g.scale(r / 50, r / 50); g.lineJoin = "round";
  if (attr === 0) { g.fillStyle = "#fff"; g.strokeStyle = "#17111a"; g.lineWidth = 6; g.beginPath(); g.moveTo(-26, -38); g.lineTo(26, -38); g.lineTo(26, 36); for (let i = 0; i < 4; i++) { g.lineTo(26 - i * 13 - 6.5, 26); g.lineTo(26 - i * 13 - 13, 36); } g.closePath(); g.stroke(); g.fill(); g.fillStyle = "#17111a"; g.fillRect(-16, -25, 32, 6); g.fillRect(-16, -11, 20, 6); g.fillRect(-16, 3, 32, 6); }
  if (attr === 1) { g.fillStyle = "#fff"; g.strokeStyle = "#17111a"; g.lineWidth = 6; g.beginPath(); g.roundRect(-38, -28, 76, 56, 5); g.stroke(); g.fill(); g.fillStyle = "#17111a"; [[-29, 6], [-18, 3], [-11, 8], [1, 3], [8, 6], [19, 3], [25, 5]].forEach(([a, b]) => g.fillRect(a, -19, b, 38)); g.fillStyle = "#ff2a1f"; g.fillRect(-46, -3, 92, 6); }
  if (attr === 2) { g.fillStyle = "#17111a"; g.fillRect(-5, 10, 10, 36); g.fillStyle = "#fff"; g.strokeStyle = "#17111a"; g.lineWidth = 6; g.beginPath(); g.roundRect(-38, -36, 76, 54, 7); g.stroke(); g.fill(); g.fillStyle = "#d8262e"; g.fillRect(-5, -29, 10, 24); g.beginPath(); g.arc(0, 6, 6, 0, 7); g.fill(); }
  g.restore();
}
export class Fx {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext("2d"); this.items = []; this.parts = []; this.flash = 0; this.flashC = "#fff"; this.speed = 0; this.t = 0; this.calm = false; this.seed = 1; }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); this.u = Math.min(w / 390, h / 560, 1.5); }
  rnd() { this.seed = Math.imul(this.seed ^ this.seed >>> 15, 2246822519) + 2654435769 | 0; return (this.seed >>> 0) / 4294967296; }
  clear() { this.items = []; this.parts = []; this.flash = this.speed = 0; }
  text(g, s, size, {fill = "#fff", edge = "#17111a", w = .2, edge2, max} = {}) {
    g.font = `${size}px ${F}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    if (max) { const m = g.measureText(s).width; if (m > max) { size *= max / m; g.font = `${size}px ${F}`; } }
    if (edge2) { g.lineWidth = size * (w + .18); g.strokeStyle = edge2; g.strokeText(s, 0, 0); } g.lineWidth = size * w; g.strokeStyle = edge; g.strokeText(s, 0, 0); g.fillStyle = fill; g.fillText(s, 0, 0);
  }
  word(s, {x = this.w / 2, y = this.h * .4, size = 46, rot = 0, life = .8, rise = 14, key, ...o} = {}) {
    if (key) this.items = this.items.filter(i => i.key !== key);
    this.items.push({key, age: 0, life, draw: (g, t) => { const a = cl(t / .13), k = back(a); g.save(); g.globalAlpha = cl((life - t) / .18); g.translate(x, y - rise * out(t / life)); g.rotate(rot); g.scale(k * (1 + (1 - a) * 1.1), k * (1 + (1 - a) * 1.1)); this.text(g, s, size * this.u, {max: this.w * .94, ...o}); g.restore(); }});
  }
  burst(x, y, n, colors, {pow = 420, size = 9, kind = "sq", life = .7} = {}) {
    n = this.calm ? n >> 1 : n; for (let i = 0; i < n; i++) { const a = this.rnd() * 6.283, v = pow * (.3 + .7 * this.rnd()) * this.u; this.parts.push({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - pow * .3, r: this.rnd() * 6, vr: this.rnd() * 16 - 8, s: size * this.u * (.5 + this.rnd()), c: colors[i % colors.length], kind, age: 0, life: life * (.6 + this.rnd() * .6)}); }
  }
  spark(x, y, color, big) {
    this.items.push({age: 0, life: .26, draw: (g, t) => { const u = t / .26, R = (big ? 190 : 120) * this.u * out(u); g.save(); g.translate(x, y); g.rotate(.3); g.globalAlpha = 1 - u * u; for (const [c, k] of [["#17111a", 1.12], [color, 1], ["#fff", .58]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 24; i++) { const r = R * k * (i % 2 ? .46 : 1 + .25 * Math.sin(i * 7.3)), a = i / 24 * 6.283; g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); } g.restore(); }});
  }
  bubble(s, pos, attr) { this.say = {s, pos, attr, age: 0}; }
  banner(title, line) {        // 大技の予告
    this.items.push({age: 0, life: 1.25, draw: (g, t) => { const a = out(cl(t / .16)), z = cl((t - 1.05) / .2), y = this.h * .3, H = 104 * this.u; g.save(); g.translate(this.w / 2, y); g.rotate(-.045); g.globalAlpha = 1 - z; const W = this.w * 1.3; g.scale(a, 1);
      g.fillStyle = "#d8262e"; g.fillRect(-W / 2, -H / 2, W, H); g.fillStyle = "#17111a"; g.fillRect(-W / 2, -H / 2 - 12, W, 16); g.fillRect(-W / 2, H / 2 - 4, W, 16); g.fillStyle = "#ffd400"; for (let x = -W / 2 - 40 + (t * 90) % 40; x < W / 2; x += 40) for (const yy of [-H / 2 - 12, H / 2 - 4]) { g.beginPath(); g.moveTo(x, yy + 16); g.lineTo(x + 16, yy); g.lineTo(x + 34, yy); g.lineTo(x + 18, yy + 16); g.fill(); }
      g.save(); g.translate(0, -H * .27); this.text(g, "大技！ガードできない", 19 * this.u, {fill: "#ffd400", w: .25}); g.restore(); g.save(); g.translate(0, H * .1); this.text(g, title, 42 * this.u, {max: this.w * .9, w: .18}); g.restore(); g.restore(); }});
  }
  cutin(onHit) {               // 必殺「深夜には、よくあること。」
    const L = 1.08; let done = false;
    this.items.push({top: true, age: 0, life: L, draw: (g, t) => {
      const a = out(cl(t / .14)), z = cl((t - L + .16) / .16), H = Math.min(this.h * .27, 230 * this.u), W = this.w, y = this.h * .36; if (!done && t > L - .2) { done = true; onHit(); }
      g.save(); g.fillStyle = `rgba(6,10,20,${.72 * a * (1 - z)})`; g.fillRect(0, 0, W, this.h); g.translate((1 - a) * -W + z * W * 1.2, y); g.transform(1, -.09, 0, 1, 0, W * .045);
      g.beginPath(); g.rect(-20, -H / 2, W + 40, H); g.save(); g.clip(); g.fillStyle = "#ffd5bb"; g.fillRect(-20, -H / 2, W + 40, H); g.fillStyle = "#efb79c"; g.fillRect(-20, -H / 2, W + 40, H * .2);
      const iw = Math.max(W * 1.35, H * 2.9), k = iw / 1024, drift = (t - .7) * 14; if (faceImg.complete) g.drawImage(faceImg, W / 2 - iw / 2 + drift, -372 * k + H * .09, iw, 768 * k);
      g.fillStyle = "#17161f"; for (let i = 0; i < 9; i++) { const x = W / 2 + (i - 4) * iw * .125 + drift; g.beginPath(); g.moveTo(x - iw * .085, -H / 2 - 5); g.lineTo(x + iw * .075, -H / 2 - 5); g.lineTo(x + iw * .012, -H / 2 + H * (.34 - Math.abs(i - 4) * .012 + (i % 2) * .07)); g.fill(); } g.fillStyle = "rgba(255,255,255,.28)"; for (let i = 0; i < 6; i++) g.fillRect(W / 2 + (i - 3) * iw * .125 + drift, -H / 2, iw * .02, H * .1);
      g.restore(); g.fillStyle = "#2a9a55"; g.fillRect(-20, -H / 2 - 12, W + 40, 12); g.fillRect(-20, H / 2, W + 40, 12); g.fillStyle = "#f08030"; g.fillRect(-20, H / 2 + 12, W + 40, 5); g.fillRect(-20, -H / 2 - 17, W + 40, 5); g.restore();
      const parts = ["深夜には、", "よくあること。"], sz = Math.min(W * .118, 62 * this.u); parts.forEach((s, i) => { const u = cl((t - .2 - i * .2) / .1); if (u <= 0 || z >= 1) return; g.save(); g.globalAlpha = 1 - z; g.translate(W / 2 + (i ? 1 : -1) * W * .07, y + H * .62 + sz * .7 + i * sz * 1.25); g.rotate(-.05); g.scale(2 - u, 2 - u); this.text(g, s, sz, {edge: "#17111a", edge2: "#2a9a55"}); g.restore(); });
    }});
  }
  // 妖怪の攻撃の合図。r = {x,y,attr,until,len,charge,fake,hide,big}
  ring(g, r) {
    const R = 46 * this.u * (r.k || 1), c = r.hide ? "#e8e8f0" : COL[r.attr]; g.save(); g.lineJoin = "round";
    const now = !r.charge && !r.fake && r.until <= 7, sc = now ? 1.16 : 1 + Math.sin(this.t * 10) * .03;
    g.globalAlpha = r.charge ? .9 * r.p : 1; const X = r.x, Y = r.y; if (r.fake) g.setLineDash([9, 9]);
    shape(g, r.hide ? 1 : r.attr, X, Y, R * sc); g.fillStyle = now ? "rgba(255,255,255,.42)" : "rgba(10,12,24,.55)"; g.fill(); g.lineWidth = 10; g.strokeStyle = "#17111a"; g.stroke(); g.lineWidth = 6; g.strokeStyle = now ? "#fff" : c; g.stroke(); g.setLineDash([]);
    if (r.fake || r.hide) { g.save(); g.translate(X, Y + 2); this.text(g, r.fake ? "？" : "！", R * .95, {fill: r.hide ? "#fff" : c}); g.restore(); } else icon(g, r.attr, X, Y + (r.attr === 2 ? R * .2 : 0), R * (r.attr === 2 ? .5 : .62));
    if (!r.charge) { const k = Math.max(0, r.until) / 30, rr = R * sc * (1 + k * (r.side ? .95 : 1.35)); if (r.fake) g.globalAlpha = .55; shape(g, r.hide ? 1 : r.attr, X, Y, rr); g.lineWidth = 13; g.strokeStyle = "#17111a"; g.stroke(); g.lineWidth = 8; g.strokeStyle = now ? "#fff" : c; if (r.fake) g.setLineDash([12, 12]); g.stroke(); g.setLineDash([]); if (now) { g.save(); g.translate(X, Y - R * 1.7); this.text(g, "いま！", 30 * this.u, {fill: "#fff", edge: "#d8262e", w: .3}); g.restore(); } }
    // このあと続く攻撃（連携）の予告
    if (r.next && r.next.length) { const n = r.next.length, z = 15 * this.u; g.globalAlpha = 1; r.next.forEach((h, i) => { const x = X + (i - (n - 1) / 2) * z * 2.9, y = Y + R * 1.75 + z; shape(g, h.attr, x, y, z); g.fillStyle = "#17111a"; g.fill(); g.lineWidth = 7; g.strokeStyle = "#17111a"; g.stroke(); shape(g, h.attr, x, y, z); g.fillStyle = COL[h.attr]; g.fill(); }); g.save(); g.translate(X - n * z * 1.45 - 24 * this.u, Y + R * 1.75 + z); this.text(g, "つぎ", 15 * this.u); g.restore(); }
    if (r.label) { g.globalAlpha = 1; g.save(); g.translate(X, Y - R * 1.72); this.text(g, r.label, 21 * this.u, {edge: "#8f1409", w: .3}); g.restore(); }
    g.restore();
  }
  // ボスの復唱: 覚える順番
  notes(g, x, y, list, total, shown, done) { const z = 25 * this.u, w = total * z * 2.7 + 16, H = z * 3.5; g.save(); g.translate(x, y); g.fillStyle = "rgba(23,17,26,.9)"; g.strokeStyle = "#ffe14a"; g.lineWidth = 4; g.beginPath(); g.roundRect(-w / 2, -H / 2, w, H, 14); g.fill(); g.stroke(); g.save(); g.translate(0, -H / 2); this.text(g, shown ? "順番を、覚えて！" : "順番どおりに、返せ！", 18 * this.u, {fill: "#ffe14a", w: .3}); g.restore(); for (let i = 0; i < total; i++) { const X = (i - (total - 1) / 2) * z * 2.65, a = list[i], ok = i < done; if (a !== undefined && (shown || ok)) { g.globalAlpha = ok && !shown ? .55 : 1; shape(g, a, X, 2, z * (i === list.length - 1 && shown ? 1.12 : 1)); g.fillStyle = COL[a]; g.fill(); g.lineWidth = 4; g.strokeStyle = "#fff"; g.stroke(); icon(g, a, X, 2 + (a === 2 ? z * .22 : 0), z * (a === 2 ? .5 : .62)); } else { g.globalAlpha = i === done && !shown ? 1 : .6; g.beginPath(); g.arc(X, 2, z * .92, 0, 7); g.fillStyle = i === done && !shown ? "#fff" : "#4a4258"; g.fill(); g.save(); g.translate(X, 3); this.text(g, shown ? "・" : String(i + 1), z * 1.1, {fill: i === done && !shown ? "#17111a" : "#fff", w: 0.01}); g.restore(); } g.globalAlpha = 1; } g.restore(); }
  // 待ち列の顔と、我慢の残り
  chips(g, x, y, run, pics) { const z = 17 * Math.max(1, Math.min(1.25, this.u)); g.save(); g.textAlign = "left"; run.queue.forEach((q, i) => { const X = x + z + i * (z * 2 + 9), side = run.b.side && run.b.side.id === q.id, p = Math.max(0, q.pat) / q.max, hot = p < .3 || side, j = hot ? Math.sin(this.t * 40) * 2 : 0; g.beginPath(); g.arc(X + j, y, z + 3, 0, 7); g.fillStyle = "#17111a"; g.fill(); g.save(); g.beginPath(); g.arc(X + j, y, z, 0, 7); g.fillStyle = hot ? "#ff4a3a" : "#e9f6ee"; g.fill(); g.clip(); const c = pics[q.char].idle.c; g.drawImage(c, c.width * .24, c.height * .04, c.width * .52, c.height * .52, X + j - z, y - z, z * 2, z * 2); g.restore(); g.beginPath(); g.arc(X + j, y, z + 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); g.lineWidth = 5; g.strokeStyle = hot ? "#ff2a1f" : p < .6 ? "#ffc21a" : "#5fe08d"; g.stroke(); if (q.e) { g.save(); g.translate(X + j + z * .7, y - z * .8); this.text(g, "怒", 12, {fill: "#ffe14a", edge: "#d8262e", w: .5}); g.restore(); } }); if (run.queue.length) { g.save(); g.translate(x + z + run.queue.length * (z * 2 + 9) + 14, y); this.text(g, run.queue.length >= 4 ? "満杯！" : "待ち" + run.queue.length, 14, {fill: run.queue.length >= 4 ? "#ff8a6b" : "#fff", w: .35}); g.restore(); } g.restore(); }
  draw(dt, {ring, head, rings = [], run, pics, under, memo} = {}) {
    this.t += dt; const g = this.g; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
    if (this.speed > 0) { this.speed -= dt; const n = this.calm ? 10 : 34, cx = this.w / 2, cy = this.h * .42, L = Math.hypot(this.w, this.h); g.fillStyle = "rgba(255,255,255,.75)"; for (let i = 0; i < n; i++) { const a = (i + this.rnd()) / n * 6.283, r0 = L * (.3 + this.rnd() * .16), d = .008 + this.rnd() * .016; g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a - d) * L, cy + Math.sin(a - d) * L); g.lineTo(cx + Math.cos(a + d) * L, cy + Math.sin(a + d) * L); g.fill(); } }
    if (this.say) { const s = this.say; s.age += dt; if (s.age > 1.15) this.say = null; else { const k = back(cl(s.age / .12)), sz = 25 * this.u; g.save(); g.font = `${sz}px ${F}`; const tw = Math.min(this.w - 50, g.measureText(s.s).width), bw = tw + 30, bh = sz * 1.75, x = cl(head[0], bw / 2 + 8, this.w - bw / 2 - 8), y = Math.max(s.pos, head[1] - bh * .8); g.globalAlpha = cl((1.15 - s.age) / .12); g.translate(x, y); g.scale(k, k); g.rotate(-.03); g.lineWidth = 5; g.strokeStyle = "#17111a"; g.fillStyle = "#fff"; g.beginPath(); g.moveTo(-10, bh / 2 - 4); g.lineTo(4, bh / 2 + 17); g.lineTo(20, bh / 2 - 4); g.stroke(); g.beginPath(); g.roundRect(-bw / 2, -bh / 2, bw, bh, 15); g.stroke(); g.fill(); g.beginPath(); g.moveTo(-10, bh / 2 - 4); g.lineTo(4, bh / 2 + 17); g.lineTo(20, bh / 2 - 4); g.fill(); g.fillStyle = s.attr < 0 ? "#17111a" : DARK[s.attr]; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s.s, 0, 2, tw); g.restore(); } }
    if (under) under(g);
    if (run && run.queue.length) this.chips(g, 12, this.chipY || 112, run, pics); if (memo) this.notes(g, memo.x, memo.y, memo.list, memo.total, memo.shown, memo.done);
    if (ring) this.ring(g, ring); for (const q of rings) this.ring(g, q);
    this.parts = this.parts.filter(p => (p.age += dt) < p.life); for (const p of this.parts) { p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = cl((p.life - p.age) * 5); g.fillStyle = p.c; g.strokeStyle = "#17111a"; g.lineWidth = 2; g.beginPath(); if (p.kind === "paper") g.rect(-p.s * .5, -p.s, p.s, p.s * 2); else g.rect(-p.s / 2, -p.s / 2, p.s, p.s); g.fill(); g.stroke(); g.restore(); }
    for (const pass of [false, true]) for (const i of this.items) if (!!i.top === pass) { if (!pass || i.age === 0 || true) i.draw(g, i.age); }
    for (const i of this.items) i.age += dt; this.items = this.items.filter(i => i.age < i.life);
    if (this.flash > 0) { g.globalAlpha = Math.min(this.calm ? .25 : .8, this.flash * 4); g.fillStyle = this.flashC; g.fillRect(0, 0, this.w, this.h); g.globalAlpha = 1; this.flash -= dt; }
  }
}
