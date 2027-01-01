// 店・レイ・接客道具・カメラ
import {THREE, part, G, group, toon, flat, canvasTex} from "./toon.js";
import {makeYokai} from "./yokai.js";
import bgUrl from "../../assets/store_bg.jpg"; import faceUrl from "../../assets/rei_face.png"; import reiData from "../../assets/rei.json";

const F = '"Dela Gothic One","Zen Maru Gothic",sans-serif';
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), out = x => 1 - (1 - x) ** 3;
const loadTex = url => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; return t; };

function buildRei() {
  const bin = Uint8Array.from(atob(reiData.data), c => c.charCodeAt(0)).buffer, root = group(), body = group(root), head = group(body, [0, 1.31, 0]);
  for (const p of reiData.parts) {
    const g = new THREE.BufferGeometry(), q = new Int16Array(bin, p.p, p.n * 3), pos = new Float32Array(p.n * 3), nq = new Int8Array(bin, p.nn, p.n * 3), nor = new Float32Array(p.n * 3), isHead = p.k.startsWith("head:");
    for (let i = 0; i < p.n * 3; i++) { pos[i] = q[i] / reiData.scale - (isHead && i % 3 === 1 ? 1.31 : 0); nor[i] = nq[i] / 127; }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.ix, p.i), 1));
    const face = p.k.endsWith("facemat"); let m;
    if (face) { g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(bin, p.uv, p.n * 2), 2)); const t = loadTex(faceUrl); t.flipY = false; m = new THREE.MeshBasicMaterial({map: t, transparent: true, side: 2, depthWrite: false}); }
    else m = toon(new THREE.Color(...p.c), {side: 2}); if (p.k.endsWith("rei_hair")) m.emissive = new THREE.Color(0x15161f);
    part(g, m, {parent: isHead ? head : body, line: face ? 0 : .009});
  }
  return {root, body, head};
}
const board = (w, h, draw, edge = 0x2a9a55) => { const g = group(); part(G.box(w + .05, h + .05, .035, .02), edge, {parent: g}); const k = 512; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: canvasTex(k, Math.round(k * h / w), draw)})); m.position.z = .021; g.add(m); const b = m.clone(); b.rotation.y = Math.PI; b.position.z = -.021; g.add(b); return g; };

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: "high-performance"}); this.canvas = canvas;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x0c1424); this.cam = new THREE.PerspectiveCamera(50, 1, .05, 60);
    this.hemi = new THREE.HemisphereLight(0xf2f6ff, 0x8790b0, 1.7); this.sun = new THREE.DirectionalLight(0xffffff, 1.7); this.sun.position.set(-2.5, 4, 4); this.scene.add(this.hemi, this.sun);
    const bh = 2 * 8 * Math.tan(37.5 * Math.PI / 180); this.bg = new THREE.Mesh(new THREE.PlaneGeometry(bh * 1.5, bh), flat(0xffffff, {map: loadTex(bgUrl)})); this.bg.position.set(0, 1.95, -6.1); this.scene.add(this.bg);
    // カウンター（レイの側から見た面）
    const c = this.counter = group(this.scene, [0, .95, -.62]); part(G.box(7, .07, .62, .015), 0x9c6a42, {parent: c, at: [0, -.035, 0], line: .012}); part(G.box(7, .9, .5, .01), 0xe9ece8, {parent: c, at: [0, -.52, 0], line: 0}); part(G.box(7, .1, .52, .01), 0x2a9a55, {parent: c, at: [0, -.2, .005], line: 0}); part(G.box(7, .03, .525, .005), 0xf08030, {parent: c, at: [0, -.28, .005], line: 0});
    const reg = this.reg = group(c, [.78, .02, .02]); part(G.box(.42, .12, .36, .02), 0x262a36, {parent: reg, at: [0, .05, 0]}); part(G.box(.4, .28, .03, .015), 0x262a36, {parent: reg, at: [0, .3, -.08], rot: [-.15, 0, 0]}); const sc = new THREE.Mesh(new THREE.PlaneGeometry(.35, .23), new THREE.MeshBasicMaterial({map: canvasTex(350, 230, (g, w, h) => { g.fillStyle = "#123a6b"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a9a55"; g.fillRect(0, 0, w, 44); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "30px " + F; g.fillText("深夜2時", w / 2, 33); g.font = "70px " + F; g.fillText("¥ 0", w / 2, 140); })})); sc.position.set(0, .302, -.06); sc.rotation.x = -.15; reg.add(sc);
    this.rei = buildRei(); this.scene.add(this.rei.root); this.yk = group(this.scene, [0, .95, -1.28]); this.cache = {}; this.y = null;
    this.props = this.buildProps(); this.prop = {k: "", t: 0, mode: ""}; this.shake = 0; this.zoom = 0; this.pain = 0; this.reiHurt = 0; this.ko = 0; this.t = 0; this.dark = 0; this.w = this.h = 0; this.tmp = new THREE.Vector3(); this.swing = 0;
    // 行列・割り込み・吹き飛ぶ客は、3D を撮った絵の板で出す（何人いても軽い）
    this.crowd = group(this.scene); this.pics = {}; this.sprites = new Map(); this.slide = 0; this.fin = null; this.aura = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 10, 64, 64, 64); q.addColorStop(0, "rgba(255,50,20,.85)"); q.addColorStop(1, "rgba(255,0,0,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); })})); this.aura.scale.set(3.1, 3.1, 1); this.aura.visible = false; this.scene.add(this.aura);
    const cone = new THREE.BufferGeometry(); cone.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, -.75, -4.2, 0, .75, -4.2, 0]), 3)); this.spots = [0xff4a3a, 0x2fa8ff, 0xffe14a, 0x2aff88].map((c, i) => { const m = new THREE.Mesh(cone, flat(c, {transparent: true, opacity: .32, side: 2, depthWrite: false, blending: THREE.AdditiveBlending})); m.position.set((i - 1.5) * .75, 3.9, -1.9 + (i % 2) * .5); m.visible = false; this.scene.add(m); return m; });
  }
  // 客の絵を先に撮っておく
  prepare(ids) { for (const id of ids) { const P = {}; for (const [k, pose] of Object.entries({idle: {st: "idle", mv: -1, p: 0}, c0: {st: "charge", mv: 0, p: .9}, c1: {st: "charge", mv: 1, p: .9}, c2: {st: "charge", mv: 2, p: .9}, hurt: {st: "hurt", mv: -1, p: 0, pain: .55}, win: {st: "idle", mv: -1, p: 0, win: true}})) { const c = this.snapshot(id, 320, {pose}), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; P[k] = {c, t}; } this.pics[id] = P; } }
  sprite(key, id, pic) { let o = this.sprites.get(key); if (!o) { const m = new THREE.Mesh(this.spGeo = this.spGeo || new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({transparent: true, alphaTest: .04, side: 2})); this.crowd.add(m); o = {m, id, age: 0, x: .2, y: 0, z: -6.2, s: 1, r: 0, vx: 0, vy: 0, vr: 0, mode: "walk"}; this.sprites.set(key, o); } const t = this.pics[id][pic].t; if (o.m.material.map !== t) { o.m.material.map = t; o.m.material.needsUpdate = true; } return o; }
  drop(key) { const o = this.sprites.get(key); if (o) { this.crowd.remove(o.m); o.m.material.dispose(); this.sprites.delete(key); } }
  clearCrowd() { for (const k of [...this.sprites.keys()]) this.drop(k); this.fin = null; this.spots.forEach(x => { x.visible = false; }); this.aura.visible = false; this.rei.root.rotation.y = 0; this.rei.root.scale.setScalar(1); this.reg.rotation.set(0, 0, 0); this.reg.position.y = .02; this.yk.visible = true; this.yk.position.set(0, .95, -1.28); this.slide = 0; }
  // 正面の客が飛んでいく / 立ち去る
  fling(id, ko, dir) { const k = "f" + this.t + this.sprites.size, o = this.sprite(k, id, ko ? "hurt" : "win"); Object.assign(o, {mode: "fly", x: 0, y: .95 + .66, z: -1.1, vx: (ko ? 2.6 : 3.4) * dir, vy: ko ? 4.2 : .4, vr: ko ? -9 * dir : 0, vz: ko ? -1.5 : 0, s: 1}); }
  // r = 連戦の状態。行列と割り込みを、状態どおりの場所へ動かす
  syncCrowd(dt, r) {
    const live = new Set(), side = r.b.side; const hw = this.portrait ? .62 : 1.15;
    r.queue.forEach((q, i) => { if (side && side.id === q.id) return; live.add("q" + q.id); const o = this.sprite("q" + q.id, q.char, "idle"), ang = q.pat < 240, n = (i % 2 ? 1 : -1); o.mode = "walk"; const tx = n * (hw * (i < 2 ? .98 : .5) + (this.portrait ? 0 : i * .12)), tz = -2.35 - i * .42, e = 1 - Math.exp(-7 * dt); o.x += (tx - o.x) * e; o.z += (tz - o.z) * e; o.y = 1.5 + Math.abs(Math.sin(this.t * (ang ? 11 : 4) + q.id)) * (ang ? .1 : .05); o.r = ang ? Math.sin(this.t * 24) * .06 : 0; o.s = 1; o.tint = ang ? 1 : .74; o.red = ang; });
    if (side) { const key = "s" + side.id + side.char; live.add(key); const o = this.sprite(key, side.char, "c" + side.attr), dir = this.sideDir(side), u = side.t / side.at, inn = out(cl(side.t / 14)), L = u > .72 ? ((u - .72) / .28) ** 3 : -.1 * cl(u * 3); o.mode = "side"; o.x = dir * (hw * 2.1 - inn * hw * 1.02 - L * hw * .75); o.y = 1.36 + Math.sin(this.t * 12) * .02 - L * .05; o.z = -.95 + L * .95; o.r = -dir * (.2 * inn + L * .3); o.s = .74 + L * .5; o.tint = 1; o.red = false; }
    for (const [k, o] of this.sprites) if (o.mode !== "fly" && o.mode !== "fin" && !live.has(k)) this.drop(k);
  }
  sideDir(x) { return x.id > 0 ? (x.id % 2 ? -1 : 1) : x.attr % 2 ? -1 : 1; }
  sideGo(id, chr, attr, ko) { for (const k of this.sprites.keys()) if (k === "s" + id + chr) this.drop(k); const d = this.sideDir({id, attr}); this.fling(chr, ko, d); const o = [...this.sprites.values()].at(-1); o.x = d * .35; o.z = -.5; o.s = .8; if (!ko) o.vx = d * 2.5; }
  sidePos(x) { const d = this.sideDir(x); return [this.w * (this.portrait ? .5 + d * .33 : .5 + d * .2), this.focus()[1] - this.h * .03]; }
  moveSprites(dt) { for (const [k, o] of this.sprites) { o.age += dt; if (o.mode === "fly") { o.vy -= 9 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += (o.vz || 0) * dt; o.r += o.vr * dt; if (o.age > 1.1) { this.drop(k); continue; } } o.m.position.set(o.x, o.y, o.z); o.m.rotation.z = o.r; o.m.scale.setScalar(o.s); const c = o.tint || 1; o.m.material.color.setRGB(c, o.red ? c * .55 : c, o.red ? c * .5 : c); } }
  // ---- フィナーレ。T = 始まってからの秒
  startFinale(win, cast) { this.fin = {win, T: 0, cast, n: 0}; for (const k of [...this.sprites.keys()]) this.drop(k); this.aura.visible = false; if (win) { this.fling(this.id, true, 1); this.yk.visible = false; } }
  finale(dt) {
    const F = this.fin, T = F.T += dt, R = this.rei; if (F.win) {
      const u = out(cl((T - .7) / .7)); R.root.rotation.y = Math.PI * u; R.root.scale.setScalar(1 + .12 * u); const beat = Math.abs(Math.sin(T * 7.2)), x = this.reiX * (1 - u); R.root.position.set(x + Math.sin(T * 3.6) * .08 * u, .08 * beat * u + .1 * u, this.reiZ * (1 - u) - .02 * u); R.body.rotation.set(0, 0, Math.sin(T * 7.2) * .07 * u); R.head.rotation.set(0, 0, -Math.sin(T * 7.2) * .1 * u);
      if (T > 1.2) F.cast.forEach((id, i) => { const o = this.sprite("fin" + i, id, "win"); if (o.mode !== "fin") { o.mode = "fin"; o.age = 0; } const n = F.cast.length, a = out(cl((T - 1.2 - i * .12) / .35)); const sp = this.portrait ? .36 : .7; o.x = (i - (n - 1) / 2) * sp; o.y = .2 + a * (1.55 + (i % 2) * .22) + Math.abs(Math.sin(T * 7.2 + i * 1.57)) * .16; o.z = -1.25 - (i % 2) * .5; o.s = this.portrait ? .66 : .85; o.r = Math.sin(T * 7.2 + i) * .12; o.tint = 1; });
      this.spots.forEach((m, i) => { m.visible = T > .6; m.rotation.z = Math.sin(T * 2.2 + i * 1.7) * .5; m.material.opacity = .22 + .14 * Math.sin(T * 7.2 + i); }); const d = cl(T / .6); this.bg.material.color.setRGB(.74 - .5 * d + .12 * Math.sin(T * 7.2) * d, .76 - .56 * d, .86 - .4 * d + .1 * Math.sin(T * 5) * d); this.sun.intensity = 1.8; this.hemi.intensity = 1.5;
      this.reg.position.x += ((this.portrait ? 1.1 : 1.3) - this.reg.position.x) * .04;
    } else {
      const k = cl(T / 1.9), n = Math.floor(k * 30); while (F.n < n) { const i = F.n++, o = this.sprite("fin" + i, F.cast[i % F.cast.length], ["c0", "c1", "c2", "idle"][i % 4]); o.mode = "fin"; o.a0 = T; const side = i % 2 ? 1 : -1, w = this.portrait ? .85 : 1.9; o.tx = ((i * 7919) % 100 / 50 - 1) * w; const q = (i * 11 % 30) / 30; o.ty = 1.05 + q * 2.1; o.sx = side * (w + 2); o.z = -1 - q * 1.7; }
      for (const [key, o] of this.sprites) if (key.startsWith("fin")) { const a = T - o.a0, u = out(cl(a / .32)); o.x = o.sx + (o.tx - o.sx) * u; o.y = o.ty + Math.sin(cl(a / .32) * Math.PI) * .7 + Math.abs(Math.sin(T * 9 + o.tx * 9)) * .05; o.r = Math.sin(T * 8 + o.tx * 20) * .12; o.s = .8; o.tint = 1; const g = cl((T - 1.35) / .6) ** 2; o.m.position.z = 0; o.y -= g * (.75 + o.ty * .1); o.zz = o.zz === undefined ? o.z : o.zz; o.z = o.zz + g * 1.75; }
      R.root.position.y = -Math.max(0, out(cl((T - .5) / 1.3))) * .62 ; R.root.position.x = this.reiX + Math.sin(T * 40) * .03; R.body.rotation.set(.1, 0, Math.sin(T * 14) * .12); R.head.rotation.set(.1, Math.sin(T * 18) * .6, 0);
      if (T > .45) { const a = T - .45; this.reg.position.y = .02 + a * 3.4 - a * a * 3.1; this.reg.rotation.set(a * 3, a * 4, a * 5); } const b = .5 + .5 * Math.sin(T * 16); this.bg.material.color.setRGB(.8, .25 + .2 * b, .25 + .2 * b);
    }
  }
  buildProps() {
    const P = {}, s = this.scene;
    const rec = P.receipt = group(s); { const t = canvasTex(300, 760, (g, w, h) => { g.fillStyle = "#fdfdf8"; g.fillRect(0, 0, w, h); g.fillStyle = "#17111a"; g.textAlign = "center"; g.font = "40px " + F; g.fillText("領収書", w / 2, 60); g.font = "26px " + F; g.fillText("深夜2時のコンビニ", w / 2, 102, 270); g.fillRect(20, 124, 260, 4); g.textAlign = "left"; ["とうふ ×1", "期限 200年前", "ポイント 0", "交換 不可"].forEach((x, i) => g.fillText(x, 26, 176 + i * 52)); g.fillRect(20, 370, 260, 4); g.textAlign = "center"; g.save(); g.translate(150, 480); g.rotate(-.18); g.strokeStyle = g.fillStyle = "#d8262e"; g.lineWidth = 9; g.strokeRect(-125, -55, 250, 100); g.font = "54px " + F; g.fillText("期限切れ", 0, 16, 230); g.restore(); g.fillStyle = "#17111a"; for (let i = 0, x = 30; x < 265; i++) { const b = 3 + i * 7 % 9; g.fillRect(x, 620, b, 90); x += b + 4 + i * 5 % 6; } }); const geo = new THREE.PlaneGeometry(.42, 1.06, 1, 20); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getY(i) * 7) * .025); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, flat(0xffffff, {map: t, side: 2})); m.position.y = .53; const l = new THREE.Mesh(geo, flat(0x0a0a10, {side: 2})); l.scale.set(1.09, 1.035, 1); l.position.set(0, .53, -.012); rec.add(l, m); }
    const gun = P.gun = group(s); part(G.box(.11, .09, .2, .03), 0x262a36, {parent: gun, line: .01}); part(G.box(.06, .16, .07, .02), 0x262a36, {parent: gun, at: [0, -.1, .05], rot: [-.25, 0, 0], line: .01}); part(G.box(.09, .05, .01, .004), 0xff3b2f, {parent: gun, at: [0, 0, -.105], line: 0});
    const fan = new THREE.BufferGeometry(); fan.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, -1, 0, -1, 1, 0, -1]), 3)); P.beam = new THREE.Mesh(fan, flat(0xff2a1f, {transparent: true, opacity: .4, side: 2, depthWrite: false, blending: THREE.AdditiveBlending})); P.line = new THREE.Mesh(new THREE.PlaneGeometry(1, .035), flat(0xff5a40, {transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending})); P.line.renderOrder = 5; s.add(P.beam, P.line);
    P.rule = board(.72, .5, (g, w, h) => { g.fillStyle = "#fffdf2"; g.fillRect(0, 0, w, h); g.fillStyle = "#2a9a55"; g.fillRect(0, 0, w, 92); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "60px " + F; g.fillText("店内ルール", w / 2, 68); g.fillStyle = "#d8262e"; g.font = "88px " + F; g.fillText("ダメです", w / 2, 222, 470); g.fillStyle = "#17111a"; g.font = "36px " + F; g.fillText("其の一 ほかのお客様の迷惑", w / 2, 300, 470); }, 0xffc21a); s.add(P.rule); part(G.tube(.02, .02, .5, 8), 0x8d6128, {parent: P.rule, at: [0, -.5, 0], line: .008});
    P.guard = board(.8, .4, (g, w, h) => { g.fillStyle = "#2a9a55"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "76px " + F; g.fillText("少々", w / 2, 108); g.font = "66px " + F; g.fillText("お待ちください", w / 2, 200, 480); }, 0xf7f2e4); s.add(P.guard);
    return P;
  }
  setYokai(id) { if (this.y) this.yk.remove(this.y.root); this.y = this.cache[id] = this.cache[id] || makeYokai(id); this.yk.add(this.y.root); this.y.root.scale.setScalar(id === "nura" ? .8 : 1); this.id = id; this.ko = this.pain = this.reiHurt = this.shake = this.zoom = 0; this.prop.k = ""; this.winPose = false; this.elite = false; }
  resize(w, h, dpr, top, bottom) {
    this.w = w; this.h = h; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); const a = w / h, p = this.portrait = a < .9; this.cam.aspect = a;
    const vis = (h - top - bottom) / h;                       // 操作ボタンに隠れない高さに、妖怪を収める
    this.cam.fov = p ? 50 : 46; const need = p ? 1.66 : 1.58, t = Math.tan(this.cam.fov * Math.PI / 360); this.dist = Math.max(need / (2 * t * vis), (p ? 1.36 : 1.5) / (2 * t * a)); if (!p) this.dist = Math.min(this.dist, 3.3);
    this.cam.setViewOffset(w, h, 0, (bottom - top) / 2, w, h); this.cam.updateProjectionMatrix();
    this.reiX = p ? -.43 : -.86; this.reiZ = p ? -.06 : -.02; this.reg.position.x = p ? .55 : .95;
  }
  // 画面座標（CSS px）
  project(v) { this.tmp.copy(v).project(this.cam); return [(this.tmp.x + 1) / 2 * this.w, (1 - this.tmp.y) / 2 * this.h]; }
  focus() { return this.project(new THREE.Vector3().copy(this.y.focus).multiplyScalar(this.y.root.scale.x).add(this.yk.position)); }
  headPos() { const v = new THREE.Vector3(); this.y.head.getWorldPosition(v); v.y += .45; return this.project(v); }
  use(k, mode) { this.prop = {k, mode, t: 0}; this.swing = 1; }
  update(dt, S, o = {}) {
    this.t += dt; const k = (v, a, sp) => { const e = 1 - Math.exp(-sp * dt); v.x += (a[0] - v.x) * e; v.y += (a[1] - v.y) * e; v.z += (a[2] - v.z) * e; };
    this.pain = Math.max(0, this.pain - dt * 3.2); this.reiHurt = Math.max(0, this.reiHurt - dt * 2.2); this.shake = Math.max(0, this.shake - dt * 2.8); this.zoom += (0 - this.zoom) * (1 - Math.exp(-6 * dt)); this.swing = Math.max(0, this.swing - dt * 3);
    this.y.pose({...S, t: this.t, dt, k, pain: this.pain, ko: this.ko, win: this.winPose});
    // レイ
    const R = this.rei, br = Math.sin(this.t * 2.2), sw = out(this.swing); R.root.position.set(this.reiX + Math.sin(this.t * 60) * .03 * this.reiHurt, -.0 + br * .006, this.reiZ + this.reiHurt * .16 - sw * .1); R.body.rotation.set(-.12 * sw + .18 * this.reiHurt, -.18 * sw - .16, .1 * this.reiHurt); R.head.rotation.set(-.08 + .25 * this.reiHurt, -.25 + Math.sin(this.t * .8) * .05, br * .015 - .1 * sw);
    this.slide += (0 - this.slide) * (1 - Math.exp(-13 * dt)); if (!this.fin) { this.yk.position.set((o.exit || 0), .95 + Math.abs(Math.sin(this.slide * 9)) * .12 * this.slide, -1.28 - this.slide * 1.7); }
    this.aura.visible = !!this.elite && !this.fin; if (this.elite) { this.aura.position.set(this.yk.position.x, 1.6, this.yk.position.z - .45); this.aura.material.opacity = .5 + .2 * Math.sin(this.t * 9); }
    if (o.run) this.syncCrowd(dt, o.run);
    this.updateProps(dt, o);
    // 明かり: 平穏が下がると赤くちらつく
    const d = this.dark += ((o.danger || 0) - this.dark) * (1 - Math.exp(-4 * dt)), fl = d * (.5 + .5 * Math.sin(this.t * 7)), big = o.big || 0; this.bg.material.color.setRGB(.74 - big * .42 + fl * .05, .76 - big * .5 - fl * .34, .86 - big * .42 - fl * .36); this.sun.intensity = 1.7 - big * .5; this.hemi.intensity = 1.7 - big * .5;
    if (this.fin) this.finale(dt); this.moveSprites(dt);
    // カメラ
    const s = this.shake * this.shake * (o.calm ? .25 : 1), z = this.zoom * (o.calm ? .3 : 1), c = this.cam; c.position.set(Math.sin(this.t * 61) * .09 * s + Math.sin(this.t * .5) * .015, 1.72 - (this.fin && this.fin.win ? .12 * cl(this.fin.T) : 0) + Math.cos(this.t * 53) * .08 * s + Math.sin(this.t * .7) * .01, -.78 + this.dist - z * .4 - (this.fin && this.fin.win ? out(cl((this.fin.T - .7) / 1)) * (this.portrait ? .1 : .5) : 0)); c.lookAt(Math.sin(this.t * 47) * .03 * s, 1.56, -1.28); c.rotation.z += Math.sin(this.t * 41) * .025 * s + (o.tilt || 0);
    this.bg.position.x = c.position.x * .5;
  }
  updateProps(dt, o) {
    const P = this.props, p = this.prop; p.t += dt; const hit = p.mode === "hit", life = hit ? .5 : p.mode === "follow" ? .3 : .42, on = p.k && (p.t < life || (p.k === "guard" && o.guard)); const u = cl(p.t / life), pop = out(cl(p.t / .1)), K = on ? p.k : "";
    P.receipt.visible = K === "0"; P.gun.visible = K === "1"; P.beam.visible = P.line.visible = K === "1"; P.rule.visible = K === "2"; P.guard.visible = K === "guard"; const fade = u > .75 ? (1 - u) / .25 : 1, B = hit ? 1.35 : 1;
    if (K === "0") { P.receipt.position.set(.06, .95 + (hit ? .1 : 0), -.42 - (p.mode ? .2 * u : 0)); P.receipt.rotation.set(-.12 - (p.mode ? .3 * u : 0), .1, hit ? -.12 + .1 * u : .06); P.receipt.scale.set(B * fade, Math.max(.01, pop * B * (.8 + .2 * u)), 1); }
    if (K === "1") { const gx = .36, gy = 1.12, gz = -.12; P.gun.position.set(gx, gy, gz + .05 * (1 - pop)); P.gun.rotation.set(.16, .25, 0); const w = .55 * B, sy = 1.25 + .5 * Math.abs(Math.sin(p.t * 16)), tz = -.72, a = P.beam.geometry.attributes.position; a.setXYZ(0, gx, gy, gz - .1); a.setXYZ(1, -w, sy, tz); a.setXYZ(2, w, sy, tz); a.needsUpdate = true; P.beam.geometry.computeBoundingSphere(); P.beam.material.opacity = (.28 + (p.mode ? .3 : 0)) * fade; P.line.position.set(0, sy, tz); P.line.scale.set(w * 2, hit ? 2.6 : 1, 1); P.line.material.opacity = fade; }
    if (K === "2") { const d = 1 - pop; P.rule.position.set(0, 1.32 + d * .8, -.5 - (p.mode ? .15 * u : 0)); P.rule.rotation.set(-.5 * d + (hit ? .15 * Math.sin(p.t * 40) * (1 - u) : 0), 0, hit ? .06 : -.04); P.rule.scale.setScalar(B * fade); }
    if (K === "guard") { P.guard.position.set(.02, 1.18 - (1 - pop) * .4 + (p.mode === "hit" ? Math.sin(p.t * 60) * .02 * (1 - u) : 0), -.3); P.guard.rotation.set(-.08, 0, .02); P.guard.scale.setScalar(.95); }
  }
  render() { if (!this.noDraw) this.r.render(this.scene, this.cam); }
  // 一覧・結果カード用の一枚絵
  snapshot(id, size, {face = "c1", pose = null} = {}) {
    const y = this.cache[id] = this.cache[id] || makeYokai(id), sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xf2f6ff, 0x8790b0, 1.7)); const d = new THREE.DirectionalLight(0xffffff, 1.7); d.position.set(-2.5, 4, 4); sc.add(d); const par = y.root.parent; sc.add(y.root);
    const k = (v, a) => v.set(a[0], a[1], a[2]); for (let i = 0; i < 30; i++) y.pose({st: "charge", mv: {tofu: 0, chochin: 1, hitotsume: 2, kasa: 1, nura: 1}[id], p: .45, q: 0, hit: 0, t: 1.1, dt: .05, k, pain: 0, ko: 0, ...pose});
    const cam = new THREE.PerspectiveCamera(30, 1, .1, 20); cam.position.set(.35, .95, 4.1); cam.lookAt(0, .66, 0); const pr = this.r.getPixelRatio(); this.r.setPixelRatio(1); this.r.setSize(size, size, false); this.r.setClearColor(0, 0); this.r.render(sc, cam);
    const c = document.createElement("canvas"); c.width = c.height = size; c.getContext("2d").drawImage(this.canvas, 0, 0); this.r.setPixelRatio(pr); this.r.setSize(this.w || 1, this.h || 1, false); if (par) par.add(y.root); return c;
  }
}
