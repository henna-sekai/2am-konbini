// 既存ゲームの ../store.json（読み取りだけ）から、店内の背景とレイのモデルを作る。素材を作り直すときだけ使う。
import fs from "node:fs"; import {createRequire} from "node:module"; import {build} from "esbuild";
const require = createRequire(import.meta.url); const root = new URL("..", import.meta.url).pathname;
const j = JSON.parse(fs.readFileSync(root + "../store.json"));
const bin = Buffer.from(j.buffers[0].uri.split(",")[1], "base64");

// ---- レイ: 材質ごとの塊を、量子化した 1 本のバイナリにまとめる
const comp = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4};
const read = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = comp[a.type], sz = {5126: 4, 5123: 2, 5125: 4, 5121: 1}[a.componentType], st = v.byteStride || n * sz, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = [];
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const p = o + k * st + c * sz; out.push(a.componentType === 5126 ? bin.readFloatLE(p) : a.componentType === 5123 ? bin.readUInt16LE(p) : a.componentType === 5125 ? bin.readUInt32LE(p) : bin[p]); } return out; };
const rot = ([x, y, z, w], [a, b, c]) => { const tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const rei = j.nodes.find(n => n.name === "rei"), parts = {}; let faceTex = null;
for (const ci of rei.children) {
  const n = j.nodes[ci], m = j.meshes[n.mesh]; if (/leg|sock|shoe|hand$|hand\./.test(n.name) && !/hand/.test(n.name)) continue;     // 足もとはカウンターの下
  for (const p of m.primitives) {
    const mat = j.materials[p.material], head = /head|hair|bang|side|tail|tie$|face/.test(n.name) && n.name !== "rei_tie" || n.name === "rei_tie";
    const key = (head ? "head:" : "body:") + mat.name; const P = parts[key] = parts[key] || {key, color: mat.pbrMetallicRoughness.baseColorFactor || null, pos: [], nor: [], uv: [], idx: []};
    const pos = read(p.attributes.POSITION), nor = read(p.attributes.NORMAL), base = P.pos.length / 3, q = n.rotation || [0, 0, 0, 1], t = n.translation || [0, 0, 0], s = n.scale || [1, 1, 1];
    for (let i = 0; i < pos.length; i += 3) { const v = rot(q, [pos[i] * s[0], pos[i + 1] * s[1], pos[i + 2] * s[2]]); P.pos.push(v[0] + t[0], v[1] + t[1], v[2] + t[2]); P.nor.push(...rot(q, [nor[i] / s[0], nor[i + 1] / s[1], nor[i + 2] / s[2]])); }
    if (mat.name === "rei_facemat") { P.uv.push(...read(p.attributes.TEXCOORD_0)); faceTex = mat.pbrMetallicRoughness.baseColorTexture.index; }
    P.idx.push(...read(p.indices).map(i => i + base));
  }
}
const bufs = [], meta = []; let off = 0; const S = 16000;
const put = ta => { const b = Buffer.from(ta.buffer); const pad = (4 - b.length % 4) % 4; bufs.push(b, Buffer.alloc(pad)); const o = off; off += b.length + pad; return o; };
for (const P of Object.values(parts)) meta.push({k: P.key, c: P.color && P.color.slice(0, 3).map(x => +x.toFixed(4)), n: P.pos.length / 3, i: P.idx.length,
  p: put(Int16Array.from(P.pos, x => Math.round(x * S))), nn: put(Int8Array.from(P.nor, x => Math.max(-127, Math.min(127, Math.round(x * 127))))), uv: P.uv.length ? put(Float32Array.from(P.uv)) : -1, ix: put(Uint16Array.from(P.idx))});
fs.writeFileSync(root + "assets/rei.json", JSON.stringify({scale: S, parts: meta, data: Buffer.concat(bufs).toString("base64")}));
const im = j.images[j.textures[faceTex].source], bv = j.bufferViews[im.bufferView]; fs.writeFileSync(root + "assets/rei_face." + im.mimeType.split("/")[1], bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength));
for (const k of ["rei", "shin"]) fs.copyFileSync(root + `../chara/${k}.jpg`, root + `assets/${k}.jpg`);

// ---- 背景: レジの中から、入口を見た絵
const js = JSON.parse(JSON.stringify(j)); delete js.buffers[0].uri;
let h = Buffer.from(JSON.stringify(js)); h = Buffer.concat([h, Buffer.alloc((4 - h.length % 4) % 4, 32)]); const b2 = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
const u = (...a) => { const b = Buffer.alloc(a.length * 4); a.forEach((x, i) => b.writeUInt32LE(x, i * 4)); return b; };
const glb = Buffer.concat([u(0x46546C67, 2, 28 + h.length + b2.length, h.length, 0x4E4F534A), h, u(b2.length, 0x004E4942), b2]);
const out = await build({stdin: {resolveDir: root, contents: `
import * as THREE from "three"; import {GLTFLoader} from "three/examples/jsm/loaders/GLTFLoader.js";
window.shoot = async b64 => { const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
  const g = await new Promise((a, b) => new GLTFLoader().parse(bin, "", a, b)); const r = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true}); r.setSize(1500, 1000); document.body.append(r.domElement);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x0c1424); sc.add(new THREE.HemisphereLight(0xeaf2ff, 0x6a7390, 2.1)); const d = new THREE.DirectionalLight(0xffffff, 1.3); d.position.set(-2, 6, -3); sc.add(d); sc.add(g.scene);
  const grad = new THREE.DataTexture(new Uint8Array([150, 205, 255]), 3, 1, THREE.RedFormat); grad.needsUpdate = true; const line = new THREE.LineBasicMaterial({color: 0x10131c}); const add = [];
  g.scene.traverse(o => { if (/^(rei|shin|reg|printer|counter|ctr|steam|cigs|backshelf|Plane|Sphere00)/.test(o.name) && o.name !== "Plane") o.visible = false; if (!o.isMesh) return; const m = o.material, k = (m.userData || {}).kind;
    if (k === "glass") o.material = new THREE.MeshBasicMaterial({color: 0x9fb8cc, transparent: true, opacity: .14, depthWrite: false}); else if (k === "decal") o.material = new THREE.MeshBasicMaterial({map: m.map, transparent: true, alphaTest: .02});
    else if (k === "emit" || k === "emit_tex") o.material = new THREE.MeshBasicMaterial({map: m.map, color: m.map ? 0xffffff : m.color}); else { o.material = new THREE.MeshToonMaterial({map: m.map, color: m.map ? 0xffffff : m.color, gradientMap: grad}); if (!/floor|ceil/.test(o.name)) add.push(o); } });
  for (const o of add) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 35), line));
  const c = new THREE.PerspectiveCamera(75, 1.5, .05, 80); c.position.set(1.05, 1.6, -2.9); c.lookAt(1.05, 1.45, 5); r.render(sc, c); return r.domElement.toDataURL("image/jpeg", .86); };`}, bundle: true, write: false, format: "iife"});
const {chromium} = require("playwright"); const br = await chromium.launch(); const pg = await br.newPage(); pg.on("console", m => console.log(m.text())); pg.on("pageerror", e => console.log(e));
await pg.setContent("<body></body>"); await pg.addScriptTag({content: out.outputFiles[0].text});
fs.writeFileSync(root + "assets/store_bg.jpg", Buffer.from((await pg.evaluate(b => window.shoot(b), glb.toString("base64"))).split(",")[1], "base64")); await br.close();
