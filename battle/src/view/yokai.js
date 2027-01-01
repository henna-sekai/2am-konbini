// 妖怪 3 体の見た目と動き。ルールは持たない。pose() に渡る S だけを見て形を決める。
//   S: {st, mv, id, p: 溜めの進み 0-1, q: 次の着弾までの進み 0-1, hit, t: 秒, dt, since: 着弾からの秒, fake}
// 原点 = カウンターの天板の高さ。+z = 店員（カメラ）の方向。
import {THREE, part, G, group, toon, flat, canvasTex, facePatch, Ribbon} from "./toon.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ease = {out: x => 1 - (1 - x) ** 3, in: x => x ** 3, io: x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2};
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// 着弾に向けた動き: 引いて(負) → 最後に一気に 1 へ
export const lunge = q => q < .68 ? -.32 * ease.io(cl(q / .5)) : -.32 + 1.32 * ease.in(cl((q - .68) / .32));
const F = '"Dela Gothic One","Zen Maru Gothic",sans-serif';

// 目・口の部品（1000×1000）
const eye = (g, x, y, rx, ry, {iris = "#3a2416", look = 0, lid = 0, pup = .5} = {}) => {
  g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = "#fff"; g.fill(); g.clip();
  g.beginPath(); g.ellipse(x + look * rx * .4, y + ry * .06, rx * pup * 1.25, ry * pup * 1.25, 0, 0, 7); g.fillStyle = iris; g.fill();
  g.beginPath(); g.ellipse(x + look * rx * .4, y + ry * .1, rx * pup * .68, ry * pup * .68, 0, 0, 7); g.fillStyle = "#120a10"; g.fill();
  g.beginPath(); g.arc(x - rx * .22, y - ry * .3, rx * .2, 0, 7); g.arc(x + rx * .28, y + ry * .32, rx * .1, 0, 7); g.fillStyle = "#fff"; g.fill();
  if (lid) { g.fillStyle = "#f3c9a8"; g.fillRect(x - rx, y - ry, rx * 2, ry * 2 * lid); }
  g.restore(); g.lineWidth = 15; g.strokeStyle = "#17111a"; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.stroke();
};
const ln = (g, w, pts, c = "#17111a") => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); pts.forEach((p, i) => i ? (p.length > 2 ? g.quadraticCurveTo(...p) : g.lineTo(...p)) : g.moveTo(...p)); g.stroke(); };
const swirl = (g, x, y, r) => { g.lineWidth = 17; g.strokeStyle = "#17111a"; g.beginPath(); for (let a = 0; a < 15; a += .3) { const k = r * a / 15; g[a ? "lineTo" : "moveTo"](x + Math.cos(a) * k, y + Math.sin(a) * k); } g.stroke(); };
const mouth = (g, x, y, rx, ry, c = "#8c1e2c") => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 14; g.strokeStyle = "#17111a"; g.stroke(); };
const blush = (g, x, y) => { g.fillStyle = "rgba(255,110,110,.4)"; g.beginPath(); g.ellipse(x, y, 75, 38, 0, 0, 7); g.fill(); };
const vein = (g, x, y) => { for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ln(g, 16, [[x + a * 12, y + b * 48], [x + a * 12, y + b * 12, x + a * 48, y + b * 12]], "#d8262e"); };

// ------------------------------------------------------------------ 豆腐小僧
function tofuMesh(s, parent) {
  const g = group(parent); const b = part(G.box(s, s * .78, s, s * .07), toon(0xfffdf2, {emissive: 0x333330}), {parent: g, line: .016});
  const label = new THREE.Mesh(new THREE.PlaneGeometry(s * .86, s * .6), new THREE.MeshBasicMaterial({transparent: true, map: canvasTex(512, 358, (c, w, h) => {
    c.translate(w / 2, h / 2); c.rotate(-.05); c.fillStyle = "#ffd400"; c.fillRect(-235, -150, 470, 300); c.lineWidth = 14; c.strokeStyle = "#d8262e"; c.strokeRect(-222, -137, 444, 274);
    c.textAlign = "center"; c.fillStyle = "#d8262e"; c.font = "62px " + F; c.fillText("賞味期限", 0, -62); c.fillStyle = "#17111a"; c.font = "104px " + F; c.fillText("200年前", 0, 62, 420);  c.font = "36px " + F; c.fillText("まだいける。たぶん。", 0, 114); })}));
  label.position.z = s / 2 + .006; g.add(label); g.userData = {label, b};
  // 紅葉
  const leaf = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2, r = (i % 2 ? .45 : 1) * s * .2; leaf[i ? "lineTo" : "moveTo"](Math.sin(a) * r, Math.cos(a) * r); }
  const lf = new THREE.Mesh(new THREE.ShapeGeometry(leaf), flat(0xe5432d, {side: 2})); lf.rotation.x = -Math.PI / 2; lf.position.y = s * .4 + .004; g.add(lf);
  return g;
}
function makeTofu() {
  const root = group(), body = group(root), head = group(body, [0, .78, 0]);
  const kimono = toon(0x2f6fbd), skin = toon(0xffd9bd);
  part(G.lathe([[0, -.6], [.42, -.6], [.36, -.1], [.27, .28], [.2, .46], [0, .48]]), kimono, {parent: body});
  for (const s of [-1, 1]) part(G.box(.07, .5, .05, .01), 0xf7f2e4, {parent: body, at: [s * .075, .3, .235], rot: [-.22, 0, s * .42], line: 0});
  part(G.tube(.335, .345, .13), 0xf0a52c, {parent: body, at: [0, -.02, 0], line: .01});
  for (let i = 0; i < 9; i++) { const a = i * 2.1, y = -.45 + i % 4 * .08; part(G.ball(.032, 8, 6), 0xbfe0ff, {parent: body, at: [Math.sin(a) * .4, y, Math.cos(a) * .4], line: 0}); }
  part(G.ball(.4), skin, {parent: head, at: [0, .2, 0], scale: [1.06, .95, 1]});
  for (const s of [-1, 1]) part(G.ball(.085, 12, 10), skin, {parent: head, at: [s * .42, .16, 0]});
  const face = facePatch(.405, (g, k, v) => {
    const Y = 560;
    if (k === "open") { swirl(g, 300, Y, 105); swirl(g, 700, Y, 105); mouth(g, 500, 790, 90, 60); return; }
    if (k === "hurt") { for (const s of [-1, 1]) { ln(g, 24, [[500 + s * 290, Y - 70], [500 + s * 130, Y], [500 + s * 290, Y + 70]]); } mouth(g, 500, 780, 110, 75); return; }
    const big = k === "strike" || k === "big";
    const iris = big ? "#d8262e" : "#5b3316", pup = big ? .3 : .55;
    eye(g, 300, Y, 118, big ? 150 : 128, {iris, pup}); eye(g, 700, Y, 118, big ? 150 : 128, {iris, pup}); blush(g, 170, 740); blush(g, 830, 740);
    if (big) { ln(g, 28, [[170, Y - 205], [420, Y - 130]]); ln(g, 28, [[830, Y - 205], [580, Y - 130]]); mouth(g, 500, 800, 150, 105); g.fillStyle = "#fff"; g.fillRect(420, 712, 62, 42); g.fillRect(518, 712, 62, 42); vein(g, 850, 330); }
    else if (k === "c0") { ln(g, 24, [[190, Y - 150], [410, Y - 195]]); ln(g, 24, [[810, Y - 150], [590, Y - 195]]); mouth(g, 500, 785, 75, 55); g.fillStyle = "#7fd0ff"; g.beginPath(); g.ellipse(190, 720, 26, 52, 0, 0, 7); g.ellipse(810, 720, 26, 52, 0, 0, 7); g.fill(); }
    else if (k === "c1") { ln(g, 26, [[170, Y - 185], [400, Y - 140]]); ln(g, 26, [[830, Y - 185], [600, Y - 140]]); ln(g, 24, [[380, 770], [500, 850, 620, 770]]); }
    else if (k === "c2") { ln(g, 60, [[150, Y - 120], [430, Y - 90]]); ln(g, 60, [[850, Y - 120], [570, Y - 90]]); ln(g, 22, [[400, 800], [450, 760], [500, 800], [550, 760], [600, 800]]); }
    else if (k === "win") { g.clearRect(0, 0, 1000, 1000); for (const x of [300, 700]) ln(g, 26, [[x - 110, Y + 30], [x, Y - 110, x + 110, Y + 30]]); mouth(g, 500, 790, 120, 80); }
    else { ln(g, 20, [[210, Y - 165], [300, Y - 195, 390, Y - 165]]); ln(g, 20, [[790, Y - 165], [700, Y - 195, 610, Y - 165]]); ln(g, 22, [[440, 790], [500, 825, 560, 790]]); }
  }); face.position.y = .2; face.scale.set(1.06, .95, 1.01); head.add(face);
  // 竹の笠
  const hat = group(head, [0, .44, 0]), hm = toon(0xd9a957, {side: 2});
  part(G.lathe([[.68, -.02], [.66, .02], [.4, .17], [.12, .31], [0, .34]], 28), hm, {parent: hat, line: .018});
  for (const r of [.25, .46]) part(new THREE.TorusGeometry(r, .009, 6, 36), 0x8d6128, {parent: hat, at: [0, .315 - r * .46, 0], rot: [Math.PI / 2, 0, 0], line: 0});
  const armL = group(body, [-.27, .3, .08]), armR = group(body, [.27, .3, .08]), arm = p => { part(G.tube(.12, .075, .42, 14), kimono, {parent: p, at: [0, 0, .2], rot: [-Math.PI / 2, 0, 0]}); part(G.ball(.078, 14, 12), skin, {parent: p, at: [0, 0, .45]}); }; arm(armL); arm(armR);
  const tray = group(body, [0, .28, .58]); part(G.tube(.33, .3, .045, 26), 0xa8322a, {parent: tray}); const tofu = tofuMesh(.33, tray); tofu.position.y = .155;
  const shots = [0, 1, 2].map(() => { const t = tofuMesh(.3, root); t.visible = false; return t; });
  const giant = tofuMesh(1.25, root); giant.visible = false;
  return {root, body, head, focus: V(0, .55, .5), pose(S) {
    const {st, mv, p, q, t, k} = S, L = st === "strike" ? lunge(q) : 0, atk = st === "charge" || st === "strike";
    face.userData.face(st === "strike" && mv < 3 && q > .6 ? "strike" : st === "charge" && mv < 3 ? "c" + mv : mv === 3 ? "big" : st === "open" ? "open" : st === "hurt" ? "hurt" : S.win ? "win" : "idle");
    const bob = Math.sin(t * 3) * .02;
    let bx = 0, by = bob, bz = 0, lean = 0, tilt = 0, hx = 0, hy = .44, hz = 0, hr = 0, hrz = 0, aL = [0, .25, 0], aR = [0, -.25, 0], tr = [0, .28, .58], ts = 1, trz = 0;
    if (atk && mv === 0) { tr = [0, .32 + p * .16 + (st === "strike" ? .05 : 0), .6 + Math.max(0, L) * 1.1 + Math.min(0, L) * .4]; ts = 1 + Math.max(0, L) * .55; lean = -.1 * p + Math.max(0, L) * .45; tilt = .18 * p; aL[0] = aR[0] = -.3 * p; bz = L * .3; }
    if (atk && mv === 1) { aR = [-1.9 * p + Math.max(0, L) * 2.4, -.2, 0]; lean = -.2 * p + Math.max(0, L) * .4; tilt = -.22 * p; tr = [-.22 * p, .2, .5]; trz = .15 * p; }
    if (atk && mv === 2) { hy = .44 - .17 * p + (st === "strike" ? .1 : 0); hr = t * (st === "strike" ? 26 : 9) * p; tilt = Math.sin(t * 24) * .05 * p; aL = [-1.3 * p, .1, 0]; aR = [-1.3 * p, -.1, 0]; if (st === "strike" && q > .55) { const z = ease.in(cl((q - .55) / .45)); hz = z * 1.9; hy = .44 + Math.sin(z * 3) * .1 - z * .5; hrz = z * .5; } }
    if (mv === 3 && atk) { aL = [-2, .1, 0]; aR = [-2, -.1, 0]; lean = -.15; by += Math.sin(t * 30) * .008; }
    if (st === "open") { tilt = Math.sin(t * 7) * .16; lean = -.18; tr = [.1, .1, .62]; trz = Math.sin(t * 9) * .25; hrz = .25; bz = -.12; aL[0] = aR[0] = .5; }
    if (st === "hurt" || S.pain > 0) { lean -= .5 * S.pain; bz -= .3 * S.pain; by += .12 * S.pain; hy += .25 * S.pain; }
    if (S.ko) { lean = -.9 * S.ko; by = -.7 * S.ko; bz = -.5 * S.ko; hy = .44 + S.ko * .7; hr = t * 5; }
    k(body.position, [bx, by, bz], 18); k(body.rotation, [lean, 0, tilt], 16); k(head.rotation, [lean * -.3, 0, tilt * .6], 14);
    k(hat.position, [hx, hy, hz], hz ? 60 : 20); hat.rotation.y = hr; hat.rotation.z += (hrz - hat.rotation.z) * .2;
    k(armL.rotation, aL, 18); k(armR.rotation, aR, 24); k(tray.position, tr, 30); k(tray.scale, [ts, ts, ts], 24); tray.rotation.z += (trz - tray.rotation.z) * .25; tofu.visible = !(mv === 1 && atk);
    shots.forEach((o, i) => { const on = mv === 1 && (st === "strike" || st === "charge"); o.visible = on; if (!on) return; const fly = st === "strike" ? cl((q - .5 - i * .06) / (.5 - i * .06)) : 0, z = ease.in(fly) * .7 + fly * .3;
      o.position.set(.36 + (i - 1) * .1 * (1 - z) + [0, -.34, .28][i] * z - .36 * z, .95 + [0, .2, .1][i] * (1 - z) + Math.sin(z * 3.1) * .3 - z * .35, .1 + z * 2.1); o.rotation.set(z * 9 + i, z * 6, i); o.scale.setScalar(p * (.7 + z * .6)); });
    giant.visible = mv === 3 && atk; if (giant.visible) {
      const a = S.hit ? 1 : 0, L2 = st === "strike" ? lunge(q) : 0, f = S.hit ? 0 : Math.max(0, L2);
      giant.position.set(0, 1.16 + bob * 2 + (a ? .05 : 0) - f * .5 - (a ? Math.max(0, L2) * 1.1 : 0), .1 + f * .5 + (a ? Math.max(0, L2) * 1.5 : 0)); const spin = a ? ease.out(cl(q * 2.6)) : 0; giant.rotation.set(.12 + (a ? Math.max(0, L2) * .5 : 0), Math.PI * (1 - spin) + Math.sin(t * 20) * .02, Math.sin(t * 17) * .02); giant.scale.setScalar(st === "charge" ? ease.out(p) * .84 : .84); }
  }};
}

// ------------------------------------------------------------------ 提灯お化け
function makeChochin() {
  const root = group(), body = group(root, [0, .62, 0]), top = group(body, [0, .02, 0]);
  const paper = toon(0xffa23a, {emissive: 0xc2410c, emissiveIntensity: .55}), black = toon(0x23202b);
  const ribs = n => { const o = []; for (let i = 0; i <= n; i++) o.push(i); return o; };
  const upper = ribs(18).map(i => { const a = i / 18, y = a * .62; return [Math.sqrt(1 - (a * .8) ** 2) * .5 * (1 + (i % 3 === 0 ? -.035 : 0)), y]; });
  const lower = ribs(12).map(i => { const a = i / 12, y = -.42 + a * .4; return [Math.sqrt(1 - ((1 - a) * .78) ** 2) * .5 * (1 + (i % 3 === 0 ? -.035 : 0)), y]; });
  part(G.lathe(upper), paper, {parent: top, line: .016}); paper.side = 2; part(G.lathe(lower), paper, {parent: body, line: .016});
  part(G.tube(.3, .31, .12), black, {parent: top, at: [0, .67, 0]}); part(G.tube(.33, .3, .11), black, {parent: body, at: [0, -.46, 0]});
  part(new THREE.TorusGeometry(.17, .018, 8, 24, Math.PI), black, {parent: top, at: [0, .73, 0], line: .008});
  for (let i = 0; i < 7; i++) part(G.tube(.014, .008, .3, 6), 0xd8262e, {parent: body, at: [Math.sin(i * .9) * .16, -.66, Math.cos(i * .9) * .16], line: .006});
  const inside = new THREE.Mesh(new THREE.CircleGeometry(.49, 30), flat(0x5a0f1c, {side: 2})); inside.rotation.x = -Math.PI / 2; inside.position.y = -.02; body.add(inside); const roof = inside.clone(); top.add(roof); roof.position.y = .005;
  for (let i = 0; i < 9; i++) { const a = -1.05 + i * .262; part(new THREE.ConeGeometry(.05, .13, 4), 0xfff6e0, {parent: i % 2 ? top : body, at: [Math.sin(a) * .47, i % 2 ? -.04 : .03, Math.cos(a) * .47], rot: [i % 2 ? Math.PI : 0, 0, 0], line: .008}); }
  const face = facePatch(.5, (g, k) => {
    const Y = 470;
    if (k === "open") { swirl(g, 290, Y, 120); swirl(g, 710, Y, 120); return; }
    if (k === "hurt") { for (const s of [-1, 1]) ln(g, 26, [[500 + s * 300, Y - 80], [500 + s * 120, Y], [500 + s * 300, Y + 80]]); return; }
    if (k === "win") { for (const x of [290, 710]) ln(g, 28, [[x - 120, Y + 40], [x, Y - 120, x + 120, Y + 40]]); return; }
    const a = k !== "idle", r = k === "strike" || k === "big";
    eye(g, 290, Y, 130, a ? 150 : 138, {iris: r ? "#ff2a1f" : "#a3560c", pup: r ? .28 : .5, look: k === "c0" ? .6 : 0}); eye(g, 710, Y, 130, a ? 150 : 138, {iris: r ? "#ff2a1f" : "#a3560c", pup: r ? .28 : .5, look: k === "c0" ? .6 : 0});
    if (r || k === "c2") { ln(g, 34, [[130, Y - 215], [420, Y - 130]]); ln(g, 34, [[870, Y - 215], [580, Y - 130]]); } else ln(g, 26, [[190, Y - 185], [290, Y - 215, 390, Y - 185]]), ln(g, 26, [[810, Y - 185], [710, Y - 215, 610, Y - 185]]);
  }, {w: 1.75, h: 1.2}); face.position.y = .3; face.scale.set(1.0, 1.1, 1.015); top.add(face);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, "rgba(255,150,50,.75)"); r.addColorStop(1, "rgba(255,90,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })})); glow.scale.set(2.5, 2.5, 1); glow.position.set(0, .7, -.5); root.add(glow);
  const tongue = new Ribbon(toon(0xff5a7d)); root.add(tongue.mesh); const tip = V(0, .3, .9), cur = V(0, .3, .9);
  const card = part(G.box(.4, .26, .02, .02), 0x2a9a55, {parent: root, line: .012}); const ct = new THREE.Mesh(new THREE.PlaneGeometry(.38, .24), new THREE.MeshBasicMaterial({map: canvasTex(380, 240, (g, w, h) => { g.fillStyle = "#2a9a55"; g.fillRect(0, 0, w, h); g.fillStyle = "#f08030"; g.fillRect(0, 170, w, 26); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "50px " + F; g.fillText("ポイント", w / 2, 78); g.font = "66px " + F; g.fillText("99万", w / 2, 150); })})); ct.position.z = .012; card.add(ct);
  const fires = [0, 1, 2, 3, 4].map(i => { const f = group(root); part(G.lathe([[0, -.16], [.12, -.1], [.15, 0], [.1, .14], [.03, .27], [0, .34]], 14), flat(0xff6a1a), {parent: f, line: .014}); part(G.lathe([[0, -.1], [.07, -.06], [.085, .01], [.04, .12], [0, .18]], 12), flat(0xffe14a), {parent: f, line: 0, at: [0, 0, .09]}); return f; });
  return {root, body, head: top, focus: V(0, .55, .5), pose(S) {
    const {st, mv, p, q, t, k} = S, L = st === "strike" ? lunge(q) : 0, atk = st === "charge" || st === "strike", F1 = Math.max(0, L);
    face.userData.face(st === "strike" && mv < 3 && q > .6 ? "strike" : st === "charge" && mv < 3 ? "c" + mv : mv === 3 ? "big" : st === "open" ? "open" : st === "hurt" ? "hurt" : S.win ? "win" : "idle");
    const bob = Math.sin(t * 2.4) * .045; let by = .66 + bob, bz = 0, tilt = Math.sin(t * 1.7) * .05, lean = 0, jaw = .1 + Math.sin(t * 2.4) * .03, sq = 1;
    tip.set(Math.sin(t * 2) * .12, .12 + Math.sin(t * 3.1) * .05, .82); let bend = .1, w = .15;
    if (atk && mv === 0) { jaw = .28; tilt = .28 * p; tip.set(.18 + Math.sin(t * 8) * .03 - F1 * .18, .55 + .12 * p - F1 * .1, .8 + F1 * 1.25); bend = -.1; }
    if (atk && mv === 1) { jaw = .25 + .3 * p; lean = -.35 * p + F1 * .5; tip.set(Math.sin(t * 30) * .04 * p, .3 + .15 * p - F1 * .05, .68 + L * .25 + F1 * 1.5); bend = .25 * (1 - F1); w = .15 + F1 * .07; }
    if (atk && mv === 2) { jaw = .05 + F1 * .6; sq = 1 + p * .12; lean = -.1 * p + F1 * .3; by += .1 * p; tip.set(0, .25, .62); }
    if (mv === 3 && atk) { jaw = .55; lean = -.3 + F1 * .5; const s = S.hit % 2 ? 1 : -1; if (st === "charge") tip.set(Math.sin(t * 9) * .4, .9 + Math.cos(t * 9) * .2, .7); else tip.set(s * (.55 - F1 * .45) * (S.hit === 4 ? .2 : 1), .55 + (1 - F1) * .25, .75 + F1 * 1.45); tilt = -s * .18 * (1 - F1); w = .17 + F1 * .08; if (S.hit === 4) { sq = 1 + .25 * cl(q * 1.5); w += .05; } }
    if (st === "open") { jaw = .3; tilt = Math.sin(t * 7) * .2; by = .5; lean = -.15; tip.set(Math.sin(t * 7) * .3, -.02, .75); bend = .05; }
    if (S.pain > 0) { lean -= .5 * S.pain; bz -= .35 * S.pain; by += .1 * S.pain; jaw += .2 * S.pain; }
    if (S.ko) { by = .62 - .75 * S.ko; tilt = S.ko * .9; lean = -.3; jaw = .5; }
    k(body.position, [0, by, bz], 14); k(body.rotation, [lean, 0, tilt], 14); k(top.rotation, [-jaw, 0, 0], 20); k(body.scale, [sq, 2 - sq, sq], 12);
    cur.lerp(tip, 1 - Math.exp(-S.dt * (atk ? 55 : 14))); const base = V(Math.sin(-body.rotation.z) * .1, body.position.y - .0, body.position.z + .15);
    tongue.set([base, V(base.x, base.y + .04, base.z + .45), V(cur.x * .7, cur.y + bend, (base.z + .45 + cur.z) / 2 + .1), cur.clone()], w, .04);
    card.visible = mv === 0 && atk; if (card.visible) { card.position.copy(cur).add(V(0, .12, .05)); card.rotation.set(-.15, Math.sin(t * 4) * .2, .12); card.scale.setScalar(p * (1 + F1 * .5)); }
    fires.forEach((f, i) => { f.visible = mv === 2 && atk; if (!f.visible) return; const a = t * 5 + i * 1.257, z = st === "strike" ? ease.in(cl((q - .6) / .4)) : 0; f.position.set(Math.cos(a) * .78 * (1 - z * .55), .68 + Math.sin(a) * .5 * (1 - z * .5) - z * .1, .2 + z * 1.7); f.scale.setScalar(p * (1 + .2 * Math.sin(t * 22 + i) + z * .7)); });
    glow.material.opacity = .55 + .2 * Math.sin(t * 9) * Math.sin(t * 5.3) + (atk ? .25 : 0); glow.position.y = by; paper.emissiveIntensity = .5 + (mv === 2 && atk ? .5 * p : 0) + .06 * Math.sin(t * 13);
  }};
}

// ------------------------------------------------------------------ 一つ目小僧
function makeHitotsume() {
  const root = group(), body = group(root), head = group(body, [0, .74, 0]);
  const robe = toon(0x7b4bb0), skin = toon(0xf3c9a8);
  part(G.lathe([[0, -.6], [.43, -.6], [.37, -.1], [.28, .26], [.2, .44], [0, .46]]), robe, {parent: body});
  for (const s of [-1, 1]) part(G.box(.07, .5, .05, .01), 0xf7f2e4, {parent: body, at: [s * .075, .28, .245], rot: [-.22, 0, s * .42], line: 0});
  part(G.tube(.345, .355, .12), 0x2c2440, {parent: body, at: [0, -.03, 0], line: .01});
  part(G.ball(.46, 34, 26), skin, {parent: head, at: [0, .32, 0], scale: [1, 1.02, .96]});
  for (const s of [-1, 1]) part(G.ball(.09, 12, 10), skin, {parent: head, at: [s * .47, .27, 0]});
  part(new THREE.ConeGeometry(.03, .14, 8), 0x2a1c14, {parent: head, at: [0, .84, 0], rot: [0, 0, .25], line: .006}); part(new THREE.ConeGeometry(.025, .11, 8), 0x2a1c14, {parent: head, at: [.05, .82, 0], rot: [0, 0, -.5], line: .006});
  const face = facePatch(.465, (g, k, v) => {        // v = まぶたの開き
    const X = 500, Y = 470, R = 265;
    if (k === "open") { g.fillStyle = "#fff"; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); swirl(g, X, Y, R - 20); ln(g, 18, [[X - R, Y], [X - R, Y]]); g.beginPath(); g.arc(X, Y, R, 0, 7); g.stroke(); mouth(g, 500, 860, 85, 48); return; }
    const red = k === "strike" || k === "big";
    if (v < .12 || k === "hurt" || k === "win") { const u = k === "win" ? -190 : 120; ln(g, 34, [[X - R, Y + 20], [X, Y + 20 + u, X + R, Y + 20]]); for (const a of [-.7, -.25, .25, .7]) if (u > 0) ln(g, 20, [[X + a * R, Y + 66 - Math.abs(a) * 30], [X + a * R * 1.2, Y + 125 - Math.abs(a) * 35]]); }
    else {
      g.save(); g.beginPath(); g.ellipse(X, Y, R, R * (.25 + .75 * v), 0, 0, 7); g.fillStyle = red ? "#ffe9e4" : "#fff"; g.fill(); g.clip();
      if (red) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; ln(g, 9, [[X + Math.cos(a) * R, Y + Math.sin(a) * R], [X + Math.cos(a + .14) * R * .8, Y + Math.sin(a + .14) * R * .8], [X + Math.cos(a) * R * .62, Y + Math.sin(a) * R * .62]], "#e0353a"); }
      const r = red ? 120 : 160; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fillStyle = red ? "#ffb400" : "#7b3fc4"; g.fill(); g.beginPath(); g[red ? "ellipse" : "arc"](...(red ? [X, Y, 30, 105, 0, 0, 7] : [X, Y, 88, 0, 7])); g.fillStyle = "#120a10"; g.fill(); g.beginPath(); g.arc(X - 75, Y - 85, 44, 0, 7); g.arc(X + 80, Y + 75, 20, 0, 7); g.fillStyle = "#fff"; g.fill();
      g.restore(); g.lineWidth = 20; g.strokeStyle = "#17111a"; g.beginPath(); g.ellipse(X, Y, R, R * (.25 + .75 * v), 0, 0, 7); g.stroke(); ln(g, 34, [[X - R, Y - 20], [X, Y - R * (.5 + 1.5 * v) , X + R, Y - 20]]);
    }
    if (red) { ln(g, 34, [[200, 130], [470, 200]]); ln(g, 34, [[800, 130], [530, 200]]); }
    if (red) mouth(g, 500, 860, 150, 62), g.fillStyle = "#fff", g.fillRect(430, 802, 50, 34), g.fillRect(520, 802, 50, 34);
    else if (k === "c0") ln(g, 24, [[390, 850], [500, 930, 610, 840]]), blush(g, 190, 760), blush(g, 810, 760);
    else if (k === "c1") ln(g, 26, [[410, 870], [590, 870]]), vein(g, 850, 200);
    else if (k === "c2") ln(g, 24, [[400, 890], [500, 820, 600, 890]]);
    else if (k === "hurt") mouth(g, 500, 860, 100, 60); else if (k === "win") mouth(g, 500, 850, 120, 65);
    else ln(g, 22, [[430, 850], [500, 885, 570, 850]]);
  }, {w: 1.95, h: 1.95}); face.position.y = .32; face.scale.set(1, 1.02, .97); head.add(face);
  const armL = group(body, [-.28, .28, .08]), armR = group(body, [.28, .28, .08]), arm = p => { part(G.tube(.125, .08, .42, 14), robe, {parent: p, at: [0, 0, .2], rot: [-Math.PI / 2, 0, 0]}); part(G.ball(.08, 14, 12), skin, {parent: p, at: [0, 0, .45]}); }; arm(armL); arm(armR);
  const note = group(root); { const sh = new THREE.Shape(); sh.moveTo(-.3, 0); sh.quadraticCurveTo(-.05, .25, .3, 0); sh.quadraticCurveTo(-.05, -.25, -.3, 0); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: .015, bevelEnabled: false}), toon(0x58b947)); note.add(m); const l = new THREE.Mesh(new THREE.ShapeGeometry(sh), flat(0x0a0a10)); l.scale.set(1.1, 1.16, 1); l.position.z = -.006; note.add(l); const tx = new THREE.Mesh(new THREE.PlaneGeometry(.42, .16), new THREE.MeshBasicMaterial({transparent: true, map: canvasTex(420, 160, g => { g.textAlign = "center"; g.fillStyle = "#123d14"; g.font = "88px " + F; g.fillText("一万円", 210, 112); })})); tx.position.z = .02; note.add(tx); }
  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(.3, .028, 8, 40), flat(0xffc21a, {transparent: true})); root.add(r); return r; });
  return {root, body, head, focus: V(0, .6, .5), pose(S) {
    const {st, mv, p, q, t, k} = S, L = st === "strike" ? lunge(q) : 0, atk = st === "charge" || st === "strike", F1 = Math.max(0, L);
    let lid = Math.sin(t * .9) > .985 ? 0 : .85, hs = 1, bz = 0, by = Math.sin(t * 2.6) * .02, lean = 0, tilt = 0, hz = 0, hy = .74, hl = 0, aL = [0, .2, 0], aR = [0, -.2, 0], name = "idle";
    if (atk && mv < 3) name = st === "strike" && q > .6 ? "strike" : "c" + mv;
    if (atk && mv === 0) { aR = [-.5 * p, -.25, 0]; tilt = -.14 * p; lid = .6; bz = F1 * .2; }
    if (atk && mv === 1) { lean = -.25 * p + F1 * .7; hl = -.45 * p + F1 * .5; hz = F1 * 1.15 + Math.min(0, L) * .3; hy = .74 - F1 * .12; lid = .7; aL = [.5 * p, .3, 0]; aR = [.5 * p, -.3, 0]; hs = 1 + F1 * .2; }
    if (atk && mv === 2) { lid = st === "charge" ? .85 - p * .75 : .1 + .9 * ease.out(cl((q - .45) / .5)); hs = 1 + .12 * p + F1 * .25; hl = .18 * p; aL = [-.9 * p, 0, 0]; aR = [-.9 * p, 0, 0]; }
    if (atk && mv === 3) { name = S.fake || st === "charge" || q < .8 ? "c2" : "big"; hs = 1.3 + .1 * S.hit; lid = st === "charge" ? .8 - p * .8 : S.fake ? .5 * Math.sin(cl((q - .45) / .55) * Math.PI * .72) : q < .78 ? .05 + .04 * Math.sin(t * 40) * q : ease.out((q - .78) / .2); hl = .12; aL = [-1.1, .1, 0]; aR = [-1.1, -.1, 0]; if (!S.fake) hs += F1 * .5; }
    if (st === "open") { name = "open"; tilt = Math.sin(t * 7) * .18; lean = -.15; aL[0] = aR[0] = .5; }
    if (S.pain > 0) { if (st !== "open") name = "hurt"; lean -= .5 * S.pain; bz -= .3 * S.pain; by += .1 * S.pain; } if (S.win) name = "win";
    if (S.ko) { name = "open"; lean = -.9 * S.ko; by = -.7 * S.ko; bz = -.4 * S.ko; }
    face.userData.face(name, cl(lid));
    k(body.position, [0, by, bz], 18); k(body.rotation, [lean, 0, tilt], 16); k(head.position, [0, hy, hz], 40); k(head.rotation, [hl, 0, tilt], 16); k(head.scale, [hs, hs, hs], 20); k(armL.rotation, aL, 18); k(armR.rotation, aR, 18);
    note.visible = mv === 0 && atk; if (note.visible) { note.position.set(.26 - F1 * .26, .62 + .1 * p + Math.sin(t * 5) * .02 - F1 * .1, .68 + F1 * 1.3 + Math.min(0, L) * .2); note.rotation.set(0, Math.sin(t * 6) * .25, .12); note.scale.setScalar(p * (1.15 + F1 * .4)); }
    rings.forEach((r, i) => { const on = (mv === 2 || (mv === 3 && !S.fake)) && st === "strike" && q > .8; r.visible = on; if (!on) return; const z = cl((q - .8 - i * .05) * 6); r.position.set(0, 1.08, .5 + z * 1.4); r.scale.setScalar(.4 + z * 2.4); r.material.opacity = 1 - z * .5; });
  }};
}
// ------------------------------------------------------------------ から傘
function makeKasa() {
  const root = group(), body = group(root, [0, .55, 0]), spin = group(body), paper = toon(0x8b3fb0, {side: 2});
  part(G.lathe([[.66, -.2], [.6, -.04], [.44, .26], [.24, .55], [.05, .74], [0, .76]], 12), paper, {parent: spin, line: .018});
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; part(G.tube(.012, .012, 1.12, 5), 0x3b1750, {parent: spin, at: [Math.sin(a) * .335, .27, Math.cos(a) * .335], rot: [Math.cos(a) * -.6, 0, Math.sin(a) * .6], line: 0}); }
  part(new THREE.TorusGeometry(.5, .028, 6, 24), 0xf3e9ff, {parent: spin, at: [0, .15, 0], rot: [Math.PI / 2, 0, 0], line: 0}); part(G.ball(.06, 12, 10), 0xf2c84b, {parent: spin, at: [0, .79, 0]});
  const inside = new THREE.Mesh(new THREE.CircleGeometry(.62, 24), flat(0x2a1038, {side: 2})); inside.rotation.x = -Math.PI / 2; inside.position.y = -.17; spin.add(inside);
  const leg = group(body, [0, -.2, 0]); part(G.tube(.06, .05, .62, 12), 0xc2402e, {parent: leg, at: [0, -.3, 0]}); part(G.box(.26, .06, .34, .02), 0x8d6128, {parent: leg, at: [0, -.63, .04]}); for (const z of [-.06, .13]) part(G.box(.22, .1, .05, .01), 0x8d6128, {parent: leg, at: [0, -.7, z]});
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(.95, .95), new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, map: canvasTex(640, 640, () => {})})); fm.position.set(0, .22, .56); fm.rotation.x = -.5; fm.renderOrder = 2; body.add(fm); let cur = "";
  const face = (k, lid) => { const key = k + Math.round(lid * 10); if (key === cur) return; cur = key; const t = fm.material.map, g = t.userData.g; g.setTransform(.64, 0, 0, .64, 0, 0); g.clearRect(0, 0, 1000, 1000); g.lineCap = g.lineJoin = "round"; const X = 500, Y = 400, R = 215;
    if (k === "open") { g.fillStyle = "#fff"; g.beginPath(); g.arc(X, Y, R, 0, 7); g.fill(); swirl(g, X, Y, R - 15); g.beginPath(); g.arc(X, Y, R, 0, 7); g.stroke(); mouth(g, 500, 760, 110, 60); t.needsUpdate = true; return; }
    if (k === "hurt") { ln(g, 34, [[300, 300], [620, 400], [300, 500]]); mouth(g, 500, 760, 120, 80); t.needsUpdate = true; return; }
    if (k === "win") { ln(g, 36, [[300, 450], [500, 200, 700, 450]]); mouth(g, 500, 740, 150, 90); t.needsUpdate = true; return; }
    const red = k === "strike" || k === "big"; eye(g, X, Y, R, R * (.35 + .65 * lid), {iris: red ? "#ff3a20" : "#f2b400", pup: red ? .32 : .5}); if (red || k === "c1") { ln(g, 36, [[270, 120], [500, 200]]); ln(g, 36, [[730, 120], [500, 200]]); }
    if (k === "c0") { ln(g, 26, [[400, 770], [500, 700, 600, 770]]); g.fillStyle = "#7fd0ff"; g.beginPath(); g.ellipse(740, 560, 30, 60, 0, 0, 7); g.fill(); } else mouth(g, 500, 745, red ? 190 : 130, red ? 95 : 62); if (red) { g.fillStyle = "#fff"; g.fillRect(400, 655, 60, 50); g.fillRect(540, 655, 60, 50); } t.needsUpdate = true; };
  const tongue = new Ribbon(toon(0xff5a7d)); root.add(tongue.mesh); const tip = V(0, .2, .8), cu = V(0, .2, .8);
  const drops = [0, 1, 2, 3].map(() => { const d = group(root); part(G.lathe([[0, -.13], [.1, -.07], [.12, .02], [.06, .15], [0, .26]], 14), flat(0x4fc3ff), {parent: d, line: .013}); part(G.ball(.03, 8, 6), flat(0xffffff), {parent: d, at: [-.04, .02, .1], line: 0}); return d; });
  return {root, body, head: body, focus: V(0, .5, .5), pose(S) {
    const {st, mv, p, q, t, k} = S, L = st === "strike" ? lunge(q) : 0, atk = st === "charge" || st === "strike", F1 = S.fake ? 0 : Math.max(0, L); const hop = Math.abs(Math.sin(t * 4)) * .07; let by = .58 + hop, bz = 0, lean = 0, tilt = 0, sq = 1, name = "idle", lid = 1, sp = 0;
    tip.set(Math.sin(t * 2) * .05, .18, .78); if (atk) name = st === "strike" && q > .6 && !S.fake ? "strike" : "c" + (mv > 2 ? 1 : mv);
    if (atk && mv === 0) { tilt = Math.sin(t * 5) * .1 * p; lean = .2 * p + F1 * .5; bz = F1 * .5; tip.set(0, .3 + p * .15, .8 + F1 * 1.2); by = .5; }
    if (atk && mv === 1) { if (S.fake || st === "charge") { const j = st === "strike" ? Math.sin(q * Math.PI) : 0; by = .48 + j * .45; sq = 1.15 - j * .3; } else { const j = Math.sin(Math.min(1, q * 1.05) * Math.PI); by = .5 + j * .85; bz = ease.in(q) * 1.25; sq = 1 - j * .18 + (q > .9 ? .25 : 0); lean = F1 * .5; } }
    if (atk && mv === 2) { sp = (st === "strike" ? 20 : 8) * p; sq = 1 + .12 * p; by = .62; }
    if (atk && mv === 3) { name = S.fake || q < .7 ? "c1" : "big"; sp = S.fake || st === "charge" ? 26 : 26 * (1 - q); by = .68; sq = 1.15; bz = F1 * .9; lean = F1 * .5; }
    if (st === "open") { name = "open"; tilt = Math.sin(t * 7) * .25; by = .42; } if (S.pain > 0) { if (st !== "open") name = "hurt"; lean -= .5 * S.pain; bz -= .35 * S.pain; by += .15 * S.pain; } if (S.win) name = "win"; if (S.ko) { by = .5 - .7 * S.ko; tilt = S.ko; name = "open"; }
    face(name, lid); spin.rotation.y += sp * S.dt; k(body.position, [0, by, bz], 24); k(body.rotation, [lean, 0, tilt], 16); k(body.scale, [sq, 2 - sq, sq], 18); leg.visible = true;
    cu.lerp(tip, 1 - Math.exp(-S.dt * (atk ? 45 : 14))); const b = V(0, body.position.y + .02, body.position.z + .52); tongue.set([b, V(0, b.y - .05, b.z + .2), V(cu.x * .6, cu.y + .05, b.z + .3), V(cu.x, cu.y, Math.max(cu.z, b.z + .22))], .1, .03); tongue.mesh.visible = !(atk && mv > 0);
    drops.forEach((d, i) => { d.visible = mv === 2 && atk; if (!d.visible) return; const a = t * 7 + i * 1.57, z = st === "strike" ? ease.in(cl((q - .55) / .45)) : 0; d.position.set(Math.cos(a) * .85 * (1 - z * .7), .75 + Math.sin(a) * .35 * (1 - z), .25 + z * .95); d.scale.setScalar(p * .8); });
  }};
}

// ------------------------------------------------------------------ ぬらりひょん（ボス）
function makeNura() {
  const root = group(), body = group(root), head = group(body, [0, .74, 0]), haori = toon(0x3a2b24), skin = toon(0xf0cda8);
  part(G.lathe([[0, -.6], [.5, -.6], [.44, -.1], [.33, .26], [.22, .46], [0, .48]]), haori, {parent: body}); for (const s of [-1, 1]) part(G.box(.1, .52, .05, .01), 0xd9b24a, {parent: body, at: [s * .09, .28, .28], rot: [-.24, 0, s * .4], line: 0});
  const sash = new THREE.Mesh(new THREE.PlaneGeometry(.74, .19), new THREE.MeshBasicMaterial({side: 2, map: canvasTex(740, 190, (g, w, h) => { g.fillStyle = "#d8262e"; g.fillRect(0, 0, w, h); g.strokeStyle = "#ffe14a"; g.lineWidth = 14; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "118px " + F; g.fillText("今日から店長", w / 2, 138, 660); })})); sash.position.set(0, .06, .47); sash.rotation.set(-.12, 0, -.16); body.add(sash);
  part(G.lathe([[0, -.3], [.24, -.27], [.36, -.08], [.38, .12], [.36, .36], [.42, .62], [.4, .85], [.24, 1.02], [0, 1.07]], 30), skin, {parent: head, at: [0, .2, 0]}); for (const s of [-1, 1]) { part(G.ball(.1, 12, 10), skin, {parent: head, at: [s * .4, .2, 0]}); part(G.ball(.1, 12, 10), 0xf4f4f4, {parent: head, at: [s * .36, .02, .02]}); }
  const face = facePatch(.4, (g, k) => { const Y = 420, red = k === "strike" || k === "big"; const wr = () => { for (const y of [90, 160]) ln(g, 12, [[330, y], [500, y - 32, 670, y]], "#b98a63"); };
    if (k === "open") { swirl(g, 300, Y, 105); swirl(g, 700, Y, 105); mouth(g, 500, 760, 100, 75); return; } if (k === "hurt") { for (const s of [-1, 1]) ln(g, 26, [[500 + s * 290, Y - 70], [500 + s * 130, Y], [500 + s * 290, Y + 70]]); mouth(g, 500, 760, 120, 85); return; } wr();
    for (const s of [-1, 1]) { const x = 500 + s * 200; if (red) { eye(g, x, Y, 105, 92, {iris: "#e0262e", pup: .34}); ln(g, 62, [[x + s * 130, Y - 190], [x - s * 90, Y - 110]], "#f4f4f4"); ln(g, 10, [[x + s * 130, Y - 158], [x - s * 90, Y - 78]]); } else if (k === "c2" || k === "c0") { eye(g, x, Y, 95, 46, {iris: "#6b4a1c", pup: .55}); ln(g, 56, [[x - 110, Y - 130], [x, Y - 185, x + 110, Y - 130]], "#f4f4f4"); } else { ln(g, 24, [[x - 100, Y], [x, Y + (k === "win" ? -90 : 60), x + 100, Y]]); ln(g, 56, [[x - 110, Y - 130], [x, Y - 185, x + 110, Y - 130]], "#f4f4f4"); } }
    if (red) { mouth(g, 500, 770, 170, 90); g.fillStyle = "#fff"; g.fillRect(420, 690, 46, 40); g.fillRect(540, 690, 46, 40); } else ln(g, 24, [[390, 745], [500, k === "c1" ? 700 : 830, 610, 745]]); ln(g, 40, [[500, 900], [500, 990]], "#f4f4f4"); }, {w: 1.9, h: 1.9}); face.position.y = .28; face.scale.set(1, 1.05, 1.02); head.add(face);
  const armL = group(body, [-.32, .28, .08]), armR = group(body, [.32, .28, .08]), arm = p => { part(G.tube(.15, .1, .42, 14), haori, {parent: p, at: [0, 0, .2], rot: [-Math.PI / 2, 0, 0]}); part(G.ball(.085, 14, 12), skin, {parent: p, at: [0, 0, .45]}); }; arm(armL); arm(armR);
  const cane = group(armR, [0, 0, .5]); part(G.tube(.032, .025, 1.25, 10), 0x6b3a1c, {parent: cane, at: [0, -.05, 0]}); part(new THREE.TorusGeometry(.1, .032, 8, 16, Math.PI), 0x6b3a1c, {parent: cane, at: [-.1, .57, 0]});
  const badge = board2("店長", "#d8262e"); root.add(badge); function board2(tx, c) { const g = group(); part(G.box(.5, .36, .03, .02), 0xffe14a, {parent: g}); const m = new THREE.Mesh(new THREE.PlaneGeometry(.45, .31), new THREE.MeshBasicMaterial({map: canvasTex(450, 310, (x, w, h) => { x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.fillStyle = c; x.textAlign = "center"; x.font = "190px " + F; x.fillText(tx, w / 2, 222, 420); })})); m.position.z = .018; g.add(m); return g; }
  const puffs = [0, 1, 2, 3, 4].map(() => part(G.ball(.2, 14, 10), toon(0xb9b3c9), {parent: root})), aura = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: canvasTex(128, 128, g => { const r = g.createRadialGradient(64, 64, 8, 64, 64, 64); r.addColorStop(0, "rgba(190,60,255,.8)"); r.addColorStop(1, "rgba(90,0,160,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); })})); aura.scale.set(3.4, 3.4, 1); aura.position.set(0, .8, -.5); root.add(aura);
  return {root, body, head, focus: V(0, .5, .5), pose(S) {
    const {st, mv, p, q, t, k} = S, L = st === "strike" ? lunge(q) : 0, atk = st === "charge" || st === "strike", F1 = Math.max(0, L); let by = Math.sin(t * 1.8) * .025, bz = 0, lean = 0, tilt = Math.sin(t * 1.1) * .03, name = "idle", hs = 1, aL = [0, .25, 0], aR = [-.1, -.3, 0], cn = [1.35, 0, 0];
    if (atk) name = st === "strike" && q > .55 ? "strike" : mv === 3 ? "c2" : "c" + mv;
    if (atk && mv === 0) { aL = [-.9 * p, .5, 0]; lean = .1 * p + F1 * .4; tilt = .1 * p; } if (atk && mv === 1) { aR = [-1.2 * p + F1 * 1.4, -.35 + F1 * .2, 0]; lean = -.2 * p + F1 * .55; bz = F1 * .35; cn = [1.35 + .3 * p, 0, 0]; } if (atk && mv === 2) { hs = 1 + .1 * p + F1 * .1; lean = -.12 * p + F1 * .3; aL = [-.6, 0, 0]; }
    if (atk && mv === 3) { aL = [-1.5, .2, 0]; aR = [-1.5, -.2, 0]; hs = 1.08; by += .06; } if (st === "open") { name = "open"; tilt = Math.sin(t * 7) * .17; lean = -.15; aL[0] = aR[0] = .5; } if (S.pain > 0) { if (st !== "open") name = "hurt"; lean -= .45 * S.pain; bz -= .3 * S.pain; } if (S.win) name = "win"; if (S.ko) { name = "open"; lean = -.9 * S.ko; by = -.7 * S.ko; }
    face.userData.face(name); k(body.position, [0, by, bz], 18); k(body.rotation, [lean, 0, tilt], 16); k(head.scale, [hs, hs, hs], 18); k(armL.rotation, aL, 20); k(armR.rotation, aR, 26); k(cane.rotation, cn, 24);
    badge.visible = mv === 0 && atk; if (badge.visible) { badge.position.set(-.28 + F1 * .28, .62 + .15 * p - F1 * .1, .7 + F1 * 1.3); badge.rotation.set(-.1, Math.sin(t * 5) * .15, .08); badge.scale.setScalar(p * (1.1 + F1 * .6)); }
    puffs.forEach((o, i) => { o.visible = mv === 2 && atk; if (!o.visible) return; const a = t * 2.4 + i * 1.257, z = st === "strike" ? ease.in(cl((q - .5) / .5)) : 0; o.position.set(Math.cos(a) * .7 * (1 - z * .6), .8 + Math.sin(a) * .5 * (1 - z * .5), .3 + z * 1.5); o.scale.setScalar(p * (.8 + .2 * Math.sin(t * 6 + i) + z)); });
    aura.material.opacity = .45 + .15 * Math.sin(t * 5) + (S.gate ? .4 : 0); aura.scale.setScalar(3.4 + (S.gate ? .5 * Math.sin(t * 12) : 0)); aura.position.y = .8;
  }};
}
export const makeYokai = id => ({tofu: makeTofu, chochin: makeChochin, hitotsume: makeHitotsume, kasa: makeKasa, nura: makeNura})[id]();

// 画面に出すことば
export const INFO = {
  tofu: {name: "豆腐小僧", ttl: "200年前の豆腐、交換して!?", color: "#2f6fbd", lines: {koukan: "交換して！", nage: "豆腐、投げるよ！", kasa: "笠まわし〜！"}, big: "200年前の豆腐", bigLine: "まだ、食べられるよね？", style: "予告は長め。まっすぐ来る",
    win: "レシートの日付は「開店の200年前」。\n交換は、できかねます。\n→ 今日の豆腐を買って帰った。", lose: "200年前の豆腐を、3丁交換してしまった。\n棚が、すこし、すっぱい。"},
  chochin: {name: "提灯お化け", ttl: "舌でレジ、41回スキャン", color: "#f0702a", lines: {point: "ポイントつけて！", shita: "ペロッ！", honoo: "燃やしちゃうぞ！"}, big: "舌41回スキャン", bigLine: "ぜんぶ、ピッてして！", style: "速い。続けて来る",
    win: "41回ぜんぶ、読み取り完了。\n41ポイントを進呈しました。\n→ うれしくて、明るさ2倍。", lose: "レジが、べとべとになった。\n41点、ご購入になっている。"},
  hitotsume: {name: "一つ目小僧", ttl: "にらめっこで、値切る子", color: "#7b4bb0", lines: {konoha: "これで、はらうね", zutsuki: "どーん！", nirami: "じーっ……"}, big: "本気のにらめっこ", bigLine: "まばたきしたら、負け。", style: "フェイント多め。クセを読む",
    win: "其の一、にらめっこはレジの外で。\n目薬をおすすめしました。\n→ 両目用しかなくて、半分あまった。", lose: "まばたきしてしまった。\n木の葉が、レジに12枚。"},
  kasa: {name: "から傘", ttl: "雨でもないのに、雨やどり", color: "#8b3fb0", lines: {amayadori: "雨やどり、させて！", pyon: "ぴょん！…ぴょん！", shizuku: "しずく、ブルブル！"}, big: "大回転", bigLine: "目が、まわるよ〜！", style: "一度はねてから来る", win: "", lose: ""},
  nura: {name: "ぬらりひょん", ttl: "今日から、わしが店長じゃ", color: "#4a3a5e", lines: {tencho: "わしが店長じゃ", tsue: "杖、失礼。", kemuri: "一服、するぞい"}, big: "ご注文の復唱", bigLine: "順番どおりに、返してみよ", style: "順番を覚えて返す", win: "", lose: ""},
};
