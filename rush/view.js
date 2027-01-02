// 3D表示。商品は箱や円柱に絵を貼っただけの軽いモデルを使い回す
(function () {
  "use strict";
  const T = THREE, FAR = 11.8, HALF = 1.38, INK = 0x17121f;
  const ramp = (() => { const d = new Uint8Array([150, 150, 150, 255, 212, 212, 212, 255, 255, 255, 255, 255]); const t = new T.DataTexture(d, 3, 1, T.RGBAFormat); t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t; })();
  const FONT = '900 %px "Zen Maru Gothic","Hiragino Maru Gothic ProN","Yu Gothic",sans-serif';
  const tex = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const text = (g, s, x, y, px, max, col) => { g.font = FONT.replace("%", px); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = col; g.fillText(s, x, y, max); };
  const toon = (o) => new T.MeshToonMaterial({gradientMap: ramp, ...o});
  const inkMat = new T.MeshBasicMaterial({color: INK, side: T.BackSide});
  const solid = (geo, mat, e = .055) => { const g = new T.Group(), m = new T.Mesh(geo, mat), k = new T.Mesh(geo, inkMat); geo.computeBoundingBox(); const s = geo.boundingBox.getSize(new T.Vector3()); k.scale.set(1 + e / s.x * 1.3, 1 + e / s.y * 1.3, 1 + e / s.z * 1.3); const c = geo.boundingBox.getCenter(new T.Vector3()); k.position.set(c.x * (1 - k.scale.x), c.y * (1 - k.scale.y), c.z * (1 - k.scale.z)); g.add(m, k); return g; };
  const bars = (g, x, y, w, h) => { g.fillStyle = "#fff"; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = "#111"; let p = x, i = 0; const W = [3, 2, 5, 2, 3, 4, 2, 6, 2, 3, 2, 5]; while (p < x + w) { const q = W[i++ % 12]; if (i % 2) g.fillRect(p, y, Math.min(q, x + w - p), h); p += q; } };
  const label = (name, bg, fg, blob) => tex(160, 160, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 160, 160); g.fillStyle = blob; g.beginPath(); g.ellipse(80, 66, 64, 44, -.18, 0, 7); g.fill(); text(g, name, 80, 68, 44, 112, fg); bars(g, 46, 124, 68, 24); });

  const make = {
    milk() { const g = new T.Group(), m = toon({map: label("牛乳", "#f7fbff", "#fff", "#2c7be0")}), b = solid(new T.BoxGeometry(.78, .82, .7), m); b.position.y = .41; const r = solid(new T.CylinderGeometry(.02, .55, .34, 4, 1).rotateY(Math.PI / 4), toon({color: 0x2c7be0})); r.position.y = .99; r.scale.z = .92; g.add(b, r); return g; },
    cup() { const g = new T.Group(), b = solid(new T.CylinderGeometry(.5, .37, .74, 18), [toon({map: label("めん", "#fff3df", "#fff", "#e2452f")}), toon({color: 0xffd34d}), toon({color: 0xffffff})]); b.position.y = .37; g.add(b); return g; },
    can() { const g = new T.Group(), b = solid(new T.CylinderGeometry(.34, .34, .92, 16), [toon({map: label("ラムネ", "#53c6ec", "#fff", "#1d6fb8")}), toon({color: 0xdfe8ee}), toon({color: 0xdfe8ee})]); b.position.y = .46; g.add(b); return g; },
    snack() { const g = new T.Group(), b = solid(new T.BoxGeometry(1.04, .9, .5), toon({map: label("からあげ", "#ffc43a", "#fff", "#d9361f")})); b.position.y = .45; g.add(b); return g; },
    choco() { const g = new T.Group(), b = solid(new T.BoxGeometry(1.15, .36, .78), toon({map: label("チョコ", "#8c4a2a", "#ffe9c9", "#5b2b18")})); b.position.y = .18; g.add(b); return g; },
    onigiri() { const g = new T.Group(), s = new T.Shape(); s.moveTo(-.42, 0); s.lineTo(.42, 0); s.quadraticCurveTo(.6, .04, .5, .24); s.lineTo(.12, .82); s.quadraticCurveTo(0, .96, -.12, .82); s.lineTo(-.5, .24); s.quadraticCurveTo(-.6, .04, -.42, 0);
      const b = solid(new T.ExtrudeGeometry(s, {depth: .42, bevelEnabled: false}).translate(0, 0, -.21), toon({color: 0xffffff})), n = new T.Mesh(new T.BoxGeometry(.42, .4, .5), toon({color: 0x1d3b2c})); n.position.y = .2; g.add(b, n); return g; },
    giant() { const g = new T.Group(); const stripe = tex(128, 128, (c) => { c.fillStyle = "#ff8a1e"; c.fillRect(0, 0, 128, 128); c.fillStyle = "#ffd34d"; for (let i = -2; i < 4; i++) { c.beginPath(); c.moveTo(i * 64, 128); c.lineTo(i * 64 + 32, 128); c.lineTo(i * 64 + 96, 0); c.lineTo(i * 64 + 64, 0); c.fill(); } });
      const body = solid(new T.BoxGeometry(2.1, 1, 1), toon({map: stripe}), .07); body.position.y = .5; const face = tex(320, 160, (c) => { c.fillStyle = "#fff8ea"; c.fillRect(0, 0, 320, 160); c.strokeStyle = "#17121f"; c.lineWidth = 10; c.strokeRect(5, 5, 310, 150); text(c, "特大", 96, 82, 78, 160, "#c8281c"); bars(c, 190, 44, 104, 72); });
      const top = new T.Mesh(new T.PlaneGeometry(1.7, .85), new T.MeshBasicMaterial({map: face})); top.rotation.x = -Math.PI / 2; top.position.y = 1.03; g.add(body, top); g.userData.body = body; g.userData.top = top; return g; },
    split() { const g = new T.Group(), m = toon({map: label("×3", "#d92b8a", "#fff", "#8c1457")}); [[0, 0, .78], [-.34, .78, .46], [.34, .78, .46]].forEach(([x, y, s]) => { const b = solid(new T.BoxGeometry(s, s, s), m); b.position.set(x, y + s / 2, 0); g.add(b); }); return g; },
    child() { const g = new T.Group(), b = solid(new T.BoxGeometry(.6, .6, .6), toon({map: label("ピッ", "#d92b8a", "#fff", "#8c1457")})); b.position.y = .3; g.add(b); return g; },
    gold() { const g = new T.Group(), m = toon({map: tex(160, 160, (c) => { c.fillStyle = "#ffcf33"; c.fillRect(0, 0, 160, 160); c.fillStyle = "#fff6c8"; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 28 : 66, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(80 + r * Math.cos(a), 84 + r * Math.sin(a)); } c.fill(); c.strokeStyle = "#a86400"; c.lineWidth = 8; c.strokeRect(4, 4, 152, 152); }), emissive: 0x3a2200}), b = solid(new T.BoxGeometry(1, 1, 1), m, .07); b.position.y = .5; g.add(b); return g; },
    ghost() { const g = new T.Group(), p = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; p.push(new T.Vector2(Math.sin(a) * .56 + .001, .75 + Math.cos(a) * .62)); } p.push(new T.Vector2(.58, .4), new T.Vector2(.64, .2), new T.Vector2(.7, .04)); const geo = new T.LatheGeometry(p.reverse(), 20); const q = geo.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < .1) q.setY(i, .06 + .06 * (1 + Math.sin(Math.atan2(q.getZ(i), q.getX(i)) * 5))); geo.computeVertexNormals();
      const m = new T.Mesh(geo, toon({color: 0x9dbcff, emissive: 0x28427c, side: T.DoubleSide})); g.add(m);
      const k = new T.MeshBasicMaterial({color: 0x10131f}); [-.2, .2].forEach(x => { const e = new T.Mesh(new T.SphereGeometry(.1, 10, 8), k); e.scale.set(.8, 1.35, .5); e.position.set(x, .98, .5); g.add(e); const h = new T.Mesh(new T.SphereGeometry(.15, 10, 8), m.material); h.position.set(x * 3.1, .68, .34); g.add(h); }); const mo = new T.Mesh(new T.SphereGeometry(.09, 10, 8), k); mo.scale.set(1.3, .8, .5); mo.position.set(0, .72, .56); g.add(mo); return g; }
  };
  const NORMAL = ["milk", "snack", "can", "cup", "onigiri", "choco"];

  class View {
    constructor(canvas) {
      const r = this.r = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: "high-performance"}); r.outputEncoding = T.sRGBEncoding; r.setClearColor(0x0c1424, 1);
      this.scene = new T.Scene(); this.scene.fog = new T.Fog(0x0c1424, 15, 34); this.cam = new T.PerspectiveCamera(56, .5, .1, 60); this.base = new T.Vector3(0, 6.4, 5.6);
      this.amb = new T.HemisphereLight(0xe8f0ff, 0x4a5080, .66); this.sun = new T.DirectionalLight(0xffffff, .46); this.sun.position.set(-3, 8, 6); this.scene.add(this.amb, this.sun);
      this.pool = {}; this.live = new Map(); this.fly = []; this.heat = 0; this.shake = 0; this.low = false; this.pr = Math.min(devicePixelRatio || 1, 2); this.slow = 0; this.last = 0; this.tmp = new T.Object3D(); this.v3 = new T.Vector3();
      this.room(); this.belt(); this.parts();
    }
    room() {
      const L = new T.TextureLoader(), load = (u) => { const t = L.load(u); t.encoding = T.sRGBEncoding; return t; };
      const bg = this.bg = new T.Mesh(new T.PlaneGeometry(30, 26.6), new T.MeshBasicMaterial({map: load(RUSH_IMG.store), color: 0x7f8cc0, fog: false})); bg.position.set(0, 2.6, -21); this.scene.add(bg);
      this.staff = ["rei", "shin"].map((n, i) => { const m = new T.Mesh(new T.PlaneGeometry(i ? 2.26 : 1.87, 3.5), new T.MeshBasicMaterial({map: load(RUSH_IMG[n]), transparent: true, fog: false})); m.position.set(i ? 2.75 : -2.75, 1.5, -10.4 - i * .1); this.scene.add(m); m.userData = {y: 1.5, hop: 0}; return m; });
      const dark = toon({color: 0x2b3350}), green = toon({color: 0x1a7a3e}), white = toon({color: 0x35406a}), org = toon({color: 0xd0601a});
      // レジ台の両わき
      for (const s of [-1, 1]) { const add = (w, h, d, x, y, z, m) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(s * x, y, z); this.scene.add(b); return b; };
        add(3.2, .5, 16, HALF + 1.86, -.12, -4.2, white); add(.26, .42, 16, HALF + .13, .1, -4.2, green); add(.1, .46, 16, HALF + .31, .1, -4.2, org); add(3.2, 3, .1, HALF + 1.86, -1.7, 3.8, green); }
      // 商品が出てくる口
      const gate = new T.Group(); const pa = new T.Mesh(new T.BoxGeometry(4, 1.15, .8), green); pa.position.set(0, 2.5, 0); const sg = new T.Mesh(new T.PlaneGeometry(3.7, .9), new T.MeshBasicMaterial({fog: false, map: tex(256, 64, (c) => { c.fillStyle = "#0a0f1e"; c.fillRect(0, 0, 256, 64); c.fillStyle = "#151d33"; for (let x = 4; x < 256; x += 8) for (let y = 4; y < 64; y += 8) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); } })})); sg.position.set(0, 2.5, .41); gate.add(pa, sg);
      for (const s of [-1, 1]) { const p = new T.Mesh(new T.BoxGeometry(.3, 2, .8), dark); p.position.set(s * 1.68, .95, 0); gate.add(p); }
      const hole = new T.Mesh(new T.PlaneGeometry(3.1, 2), new T.MeshBasicMaterial({color: 0x070a14, fog: false})); hole.position.set(0, .95, -.35); gate.add(hole); gate.position.z = -FAR + .2; this.scene.add(gate);
    }
    belt() {
      this.beltTex = tex(64, 128, (c) => { c.fillStyle = "#20263a"; c.fillRect(0, 0, 64, 128); c.fillStyle = "#2b334d"; c.fillRect(0, 0, 64, 62); c.fillStyle = "#161b2b"; c.fillRect(0, 62, 64, 4); c.fillRect(0, 124, 64, 4); }); this.beltTex.wrapS = this.beltTex.wrapT = T.RepeatWrapping; this.beltTex.repeat.set(1, 15);
      this.beltMat = new T.MeshBasicMaterial({map: this.beltTex}); const b = new T.Mesh(new T.PlaneGeometry(HALF * 2, 15), this.beltMat); b.rotation.x = -Math.PI / 2; b.position.set(0, 0, -FAR + 7.5); this.scene.add(b);
      const flat = (w, d, mat, y) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; this.scene.add(m); return m; };
      flat(HALF * 2, 1.9, new T.MeshBasicMaterial({color: 0x0a0d18}), .012);
      this.zoneG = flat(HALF * 2, 1, new T.MeshBasicMaterial({color: 0x3c5f8f, transparent: true, opacity: .55, depthWrite: false}), .018); this.zoneP = flat(HALF * 2, 1, new T.MeshBasicMaterial({color: 0x8dffe0, transparent: true, opacity: .5, depthWrite: false}), .022);
      this.laserMat = new T.MeshBasicMaterial({color: 0xff3048}); this.laser = flat(HALF * 2 + .1, .1, this.laserMat, .034);
      const glow = tex(8, 64, (c) => { const g = c.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.5, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 8, 64); });
      this.glowMat = new T.MeshBasicMaterial({map: glow, color: 0xff3048, transparent: true, opacity: .5, blending: T.AdditiveBlending, depthWrite: false}); this.glow = flat(HALF * 2 + .4, 1.3, this.glowMat, .04);
      const dark = toon({color: 0x2b3350}); this.lamps = []; for (const s of [-1, 1]) { const p = solid(new T.BoxGeometry(.34, 1.15, .6), dark); p.position.set(s * (HALF + .22), .62, 0); const l = new T.Mesh(new T.BoxGeometry(.2, .26, .64), this.laserMat); l.position.set(s * (HALF + .22), .85, 0); this.scene.add(p, l); }
      this.barGeo = new T.PlaneGeometry(HALF * 2, .11).rotateX(-Math.PI / 2); this.barMat = {w: new T.MeshBasicMaterial({color: 0xffffff}), g: new T.MeshBasicMaterial({color: 0xffd34d}), r: new T.MeshBasicMaterial({color: 0xff3048, transparent: true, opacity: .8})};
      this.shadowMat = new T.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: .38, depthWrite: false}); this.shadowGeo = new T.CircleGeometry(.62, 18).rotateX(-Math.PI / 2);
      const X = tex(128, 128, (c) => { c.strokeStyle = "#ff3048"; c.lineWidth = 15; c.lineCap = "round"; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.moveTo(29, 29); c.lineTo(99, 99); c.stroke(); }); this.noMat = new T.MeshBasicMaterial({map: X, transparent: true, depthWrite: false}); this.noGeo = new T.PlaneGeometry(1.9, 1.9).rotateX(-Math.PI / 2);
      this.tags = {}; for (const [k, s, bg] of [["giant", "2回", "#c8281c"], ["split", "ふえる", "#8c1457"], ["ghost", "さわるな", "#223a78"]]) this.tags[k] = new T.SpriteMaterial({depthTest: false, fog: false, map: tex(256, 96, (c) => { c.fillStyle = bg; c.strokeStyle = "#fff"; c.lineWidth = 8; c.beginPath(); const R = 30, w = 246, h = 86, x = 5, y = 5; c.moveTo(x + R, y); c.arcTo(x + w, y, x + w, y + h, R); c.arcTo(x + w, y + h, x, y + h, R); c.arcTo(x, y + h, x, y, R); c.arcTo(x, y, x + w, y, R); c.fill(); c.stroke(); text(c, s, 128, 51, 56, 216, "#fff"); })});
    }
    parts() {
      const N = 130; this.bits = new T.InstancedMesh(new T.PlaneGeometry(.16, .24), new T.MeshBasicMaterial({side: T.DoubleSide}), N); this.bits.frustumCulled = false; this.bit = Array.from({length: N}, () => ({l: 0, p: new T.Vector3(), v: new T.Vector3(), r: 0, w: 0})); this.bi = 0; const c = new T.Color(0xffffff); this.tmp.scale.setScalar(0); this.tmp.updateMatrix(); for (let i = 0; i < N; i++) { this.bits.setMatrixAt(i, this.tmp.matrix); this.bits.setColorAt(i, c); } this.scene.add(this.bits); this.col = c;
      const M = 26; this.lines = new T.InstancedMesh(new T.BoxGeometry(.05, .05, 2.6), new T.MeshBasicMaterial({color: 0xffe28a, transparent: true, opacity: 0, fog: false}), M); this.lines.frustumCulled = false; this.ln = Array.from({length: M}, (_, i) => ({x: (i % 2 ? 1 : -1) * (1.9 + (i * 7 % 10) * .16), y: .5 + (i * 5 % 9) * .42, z: -(i * 11 % 26)})); this.lines.visible = false; this.scene.add(this.lines);
    }
    size(w, h) { this.w = w; this.h = h; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = h < 600 ? 67 : h < 700 ? 64 : h < 780 ? 60 : 57; /* 低い画面では引いて、2人の顔を表示器の下に出す */ this.cam.updateProjectionMatrix(); }
    get(key) { const p = this.pool[key] || (this.pool[key] = []); let o = p.pop(); if (!o) { o = new T.Group(); const m = make[key](); o.add(m); o.userData = {key, m}; if (key !== "giant") { const s = new T.Mesh(this.shadowGeo, this.shadowMat); s.position.y = .03; o.add(s); o.userData.sh = s; } if (this.tags[key]) { const s = new T.Sprite(this.tags[key]); s.scale.set(1.5, .56, 1); s.position.y = key === "ghost" ? 1.95 : 1.75; s.renderOrder = 5; o.add(s); o.userData.tag = s; }
      if (key === "ghost") { const n = new T.Mesh(this.noGeo, this.noMat); n.position.y = .035; o.add(n); o.userData.no = n; } this.scene.add(o); }
      o.visible = true; o.scale.setScalar(1); o.rotation.set(0, 0, 0); o.position.set(0, 0, 0); const u = o.userData; u.m.rotation.set(0, 0, 0); u.m.position.set(0, 0, 0); u.m.scale.setScalar(1); if (u.sh) u.sh.visible = true; if (u.tag) u.tag.visible = true; if (u.no) u.no.visible = true; return o; }
    bar(o, i, k) { const u = o.userData; u.bars = u.bars || []; let b = u.bars[i]; if (!b) { b = u.bars[i] = new T.Mesh(this.barGeo, this.barMat.w); b.position.y = .045; o.add(b); } b.material = this.barMat[k]; b.visible = true; b.position.z = 0; return b; }
    free(o) { o.visible = false; if (o.userData.bars) o.userData.bars.forEach(b => b.visible = false); this.pool[o.userData.key].push(o); }
    reset() { for (const o of this.live.values()) this.free(o); this.live.clear(); for (const f of this.fly) this.free(f.o); this.fly = []; this.bit.forEach(b => b.l = 0); this.heat = 0; this.shake = 0; }
    keyOf(n) { if (n.type === "normal") return NORMAL[n.id * 7 % 6]; if (n.type === "auto") return n.look === "giantA" ? "snack" : n.look === "normal" ? NORMAL[n.id % 6] : n.look; return n.type; }
    // 当たった商品を、レーンからはずして飛ばす
    toss(n, o2) { const o = this.live.get(n.id); if (!o) return null; this.live.delete(n.id); const u = o.userData; if (u.bars) u.bars.forEach(b => b.visible = false); if (u.sh) u.sh.visible = false; if (u.tag) u.tag.visible = false; if (u.no) u.no.visible = false; this.fly.push({o, l: o2.l || .8, v: new T.Vector3(...o2.v), w: new T.Vector3(...(o2.w || [4, 3, 5]))}); return o; }
    burst(x, y, z, n, cols) { if (this.low) n = Math.ceil(n * .4); for (let i = 0; i < n; i++) { const k = this.bi = (this.bi + 1) % this.bit.length, b = this.bit[k], a = Math.random() * 6.28, s = 1.5 + Math.random() * 4; b.l = .55 + Math.random() * .35; b.p.set(x + (Math.random() - .5), y, z); b.v.set(Math.cos(a) * s, 3 + Math.random() * 5, Math.sin(a) * s * .6 + 1); b.r = a; b.w = (Math.random() - .5) * 18; this.bits.setColorAt(k, this.col.set(cols[i % cols.length])); } this.bits.instanceColor.needsUpdate = true; }
    bump(a) { if (!this.low) this.shake = Math.min(.3, Math.max(this.shake, a)); }
    hop(i) { this.staff[i].userData.hop = 1; }
    screen(x, y, z) { const v = this.v3.set(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }

    frame(game, t, dt) {
      const now = game ? game.dist(t) : t * 3, fever = game && game.fever(t); this.heat += ((fever ? 1 : 0) - this.heat) * Math.min(1, dt * 7); const H = this.heat;
      this.beltTex.offset.y = (now / 1) % 1;
      if (game) {
        const sp = RushCore.speed(t) + (fever ? 9 : 0), pw = game.pw(t) * sp, gw = game.gw(t) * sp; this.zoneP.scale.y = pw * 2; this.zoneG.scale.y = gw * 2; this.zoneG.visible = this.zoneP.visible = true;
        for (const n of game.notes) {
          if (n.t > t + 2.6) break; if (n.type === "giant" && n.part === 2) continue;
          const has = this.live.get(n.id), dead = n.done && !(n.type === "giant" && n.done !== "swept"), pass = n.done === "miss" || n.done === "safe" || n.done === "lost" || n.done === "hit";
          const z = now - game.dist(n.t); if (z < -FAR || z > 2.6 + (n.D || 0) || (dead && !pass && !has) || n.out) { if (has && (z > 2.6 + (n.D || 0) || n.out)) { this.live.delete(n.id); this.free(has); n.out = true; } continue; }
          if (n.type === "child") { const h = game.byId.get(n.head).done; if (h !== "perfect" && h !== "good") continue; }
          if (!has && z > 1) continue;
          let o = has; if (!o) { const key = this.keyOf(n); o = this.get(key); this.live.set(n.id, o); n.born = t; o.userData.m.rotation.y = key === "ghost" || key === "giant" ? 0 : ((n.id * 37 % 11) - 5) * .05;
            if (n.type === "giant") { const b = game.notes.find(m => m.head === n.id && m.part === 2); n.pair = b; } }
          const u = o.userData; o.position.set((n.lane || 0) * .82, 0, z);
          if (n.type === "giant") { const D = n.D = Math.max(.6, game.dist(n.pair.t) - game.dist(n.t)), L = D + .7; u.m.userData.body.scale.z = L; u.m.userData.body.position.z = -D / 2; u.m.userData.top.position.z = -D / 2; if (u.tag) { u.tag.position.z = -D / 2; u.tag.position.y = 1.7; }
            const A = this.bar(o, 0, "w"), B = this.bar(o, 1, "w"); B.position.z = -D; A.visible = !n.done; B.visible = !n.pair.done; if (n.done === "perfect" || n.done === "good") { const k = Math.max(0, 1 - (t - (n.hitAt || t)) * 7); u.m.scale.y = 1 - .25 * k; } if (u.tag) u.tag.visible = !n.done; if (n.pair.done === "miss" && n.done) n.fade = true; }
          else if (n.type === "gold") this.bar(o, 0, "g"); else if (n.type !== "ghost" && n.type !== "auto") this.bar(o, 0, "w").visible = !n.done;
          if (n.type === "ghost" || u.key === "ghost") { u.m.position.y = .12 + Math.sin(t * 7 + n.id) * .1; if (n.type === "auto") { u.no.visible = u.tag.visible = false; } }
          if (n.type === "auto" && u.tag) u.tag.visible = false;
          if (n.type === "child") { const k = Math.min(1, (t - n.born) / .16); o.position.z = z * k; u.m.position.y = Math.sin(k * Math.PI) * 1.3; o.scale.setScalar(.4 + .6 * k); }
          if (n.type === "gold") u.m.rotation.y = t * 3;
        }
        for (const [id, o] of this.live) { const n = game.byId.get(id); if (n.done === "gone" || n.done === "swept") { this.live.delete(id); this.free(o); } }
      } else { this.zoneG.visible = this.zoneP.visible = false; }
      for (let i = this.fly.length; i--;) { const f = this.fly[i], o = f.o; f.l -= dt; if (f.l <= 0) { this.free(o); this.fly.splice(i, 1); continue; } f.v.y -= 17 * dt; o.position.addScaledVector(f.v, dt); o.rotation.x += f.w.x * dt; o.rotation.y += f.w.y * dt; o.rotation.z += f.w.z * dt; if (f.l < .2) o.scale.setScalar(Math.max(.01, f.l / .2)); }
      const d = this.tmp; for (let i = 0; i < this.bit.length; i++) { const b = this.bit[i]; if (b.l <= 0) { if (b.z0) continue; b.z0 = true; d.scale.setScalar(0); } else { b.z0 = false; b.l -= dt; b.v.y -= 14 * dt; b.p.addScaledVector(b.v, dt); b.r += b.w * dt; d.position.copy(b.p); d.rotation.set(b.r, b.r * .7, 0); d.scale.setScalar(Math.min(1, Math.max(0, b.l * 5))); } d.updateMatrix(); this.bits.setMatrixAt(i, d.matrix); } this.bits.instanceMatrix.needsUpdate = true;
      this.lines.visible = H > .03 && !this.low; if (this.lines.visible) { this.lines.material.opacity = H * .6; d.rotation.set(0, 0, 0); d.scale.setScalar(1); this.ln.forEach((l, i) => { l.z += dt * 34; if (l.z > 5) l.z -= 27; d.position.set(l.x, l.y, l.z); d.updateMatrix(); this.lines.setMatrixAt(i, d.matrix); }); this.lines.instanceMatrix.needsUpdate = true; }
      // 無敵レジ中は、店ぜんたいが金色にそまる（点滅はさせない）
      this.amb.color.setRGB(.91 + .09 * H, .94 - .08 * H, 1 - .42 * H); this.bg.material.color.setRGB(.21 + .42 * H, .26 + .1 * H, .53 - .42 * H); this.beltMat.color.setRGB(1 + 1.1 * H, 1 + .35 * H, 1 - .5 * H); this.laserMat.color.setRGB(1, .03 + .75 * H, .065 + .1 * H); this.glowMat.color.copy(this.laserMat.color); this.glow.scale.y = 1 + H * .5; this.zoneP.material.opacity = .5 - .25 * H; this.zoneG.material.opacity = .55 - .3 * H; this.scene.fog.color.setRGB(.004 + .12 * H, .007 + .05 * H, .018);
      this.staff.forEach((m, i) => { const u = m.userData; u.hop = Math.max(0, u.hop - dt * 3.2); m.position.y = u.y + Math.sin(u.hop * Math.PI) * .45 + Math.abs(Math.sin(t * 7 + i)) * .16 * H; });
      this.shake *= Math.exp(-dt * 11); const s = this.shake; this.cam.position.set(this.base.x + Math.sin(t * 71) * s, this.base.y + Math.cos(t * 83) * s, this.base.z); this.cam.lookAt(0, 0, -4.7);
      this.r.render(this.scene, this.cam);
    }
    // 重い端末では、解像度だけを下げる
    adapt(ms) { if (ms > 200) return; this.slow = this.slow * .96 + ms * .04; if (this.slow > 24 && this.pr > 1 && performance.now() - this.last > 1500) { this.pr = Math.max(1, this.pr - .5); this.last = performance.now(); this.slow = 16; this.size(this.w, this.h); } }
    thumb(key) { const s = new T.Scene(), m = make[key](); s.add(new T.HemisphereLight(0xffffff, 0x8088aa, .85)); const l = new T.DirectionalLight(0xffffff, .55); l.position.set(-2, 5, 5); s.add(l, m); if (key === "giant") { m.userData.body.scale.z = 1.5; } const b = new T.Box3().setFromObject(m), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()).length(); const cam = new T.PerspectiveCamera(30, 1, .1, 50); cam.position.set(c.x + z * .55, c.y + z * 1.05, c.z + z * 1.6); cam.lookAt(c); const r = this.r; r.setPixelRatio(1); r.setSize(160, 160, false); r.setClearAlpha(0); r.render(s, cam); const u = r.domElement.toDataURL("image/png"); r.setClearAlpha(1); return u; }
  }
  window.RushView = View;
})();
