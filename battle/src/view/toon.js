// セル塗り + 黒い輪郭線（背面押し出し）の部品
import * as THREE from "three";
import {RoundedBoxGeometry} from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const grad = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat); grad.needsUpdate = true;
const lines = new Map();
const lineMat = w => {
  if (!lines.has(w)) lines.set(w, new THREE.ShaderMaterial({side: THREE.BackSide, uniforms: {w: {value: w}},
    vertexShader: "uniform float w; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * normal); p.xyz += n * w * clamp(-p.z * .36, .25, 1.6); gl_Position = projectionMatrix * p; }",
    fragmentShader: "void main(){ gl_FragColor = vec4(.03, .03, .05, 1.); }"}));
  return lines.get(w);
};
export const toon = (color, o = {}) => new THREE.MeshToonMaterial({color, gradientMap: grad, ...o});
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({color, ...o});
export function part(geo, mat, {line = .014, at, rot, scale, parent} = {}) {
  const m = new THREE.Mesh(geo, mat.isMaterial ? mat : toon(mat));
  if (line) { const l = new THREE.Mesh(geo, lineMat(line)); l.raycast = () => {}; m.add(l); m.userData.line = l; }
  if (at) m.position.set(...at); if (rot) m.rotation.set(...rot); if (scale) m.scale.set(...scale);
  if (parent) parent.add(m); return m;
}
export const G = {
  ball: (r, a = 28, b = 20) => new THREE.SphereGeometry(r, a, b),
  box: (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 2, r),
  tube: (a, b, h, n = 20) => new THREE.CylinderGeometry(a, b, h, n),
  lathe: (pts, n = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n),
  caps: (r, h) => new THREE.CapsuleGeometry(r, h, 6, 14),
};
export const group = (parent, at) => { const g = new THREE.Group(); if (at) g.position.set(...at); if (parent) parent.add(g); return g; };

// 文字や絵を貼る板
export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = {g, c}; return t;
}
// 顔: 球の前だけをおおう透明の皮。表情が変わった時だけ描き直す
export function facePatch(r, draw, {w = 1.9, h = 1.9, size = 640} = {}) {
  const tex = canvasTex(size, size, () => {}), g = tex.userData.g;
  const geo = new THREE.SphereGeometry(r, 24, 24, Math.PI / 2 - w / 2, w, Math.PI / 2 - h / 2, h);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false})); m.renderOrder = 2;
  let cur = ""; m.userData.face = (k, v = 0) => { const key = k + Math.round(v * 12); if (key === cur) return; cur = key; g.setTransform(size / 1000, 0, 0, size / 1000, 0, 0); g.clearRect(0, 0, 1000, 1000); g.lineCap = g.lineJoin = "round"; draw(g, k, v); tex.needsUpdate = true; };
  m.userData.face("idle"); return m;
}
// 毎フレーム形の変わる舌
export class Ribbon {
  constructor(mat, {seg = 26, side = 10, line = .014} = {}) {
    this.seg = seg; this.side = side; const g = this.geo = new THREE.BufferGeometry(), n = (seg + 1) * side;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const ix = []; for (let i = 0; i < seg; i++) for (let j = 0; j < side; j++) { const a = i * side + j, b = i * side + (j + 1) % side; ix.push(a, a + side, b, b, a + side, b + side); } g.setIndex(ix);
    this.mesh = part(g, mat, {line}); this.mesh.frustumCulled = false; this.mesh.userData.line.frustumCulled = false; mat.side = THREE.DoubleSide;
  }
  // pts: 制御点（Vector3 ×4）、w/t: 幅と厚み
  set(pts, w, t) {
    const c = new THREE.CubicBezierCurve3(...pts), P = this.geo.attributes.position, N = this.geo.attributes.normal, p = new THREE.Vector3(), d = new THREE.Vector3(), x = new THREE.Vector3(), y = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
    for (let i = 0; i <= this.seg; i++) {
      const u = i / this.seg; c.getPoint(u, p); c.getTangent(u, d); x.crossVectors(d, up).normalize(); if (x.lengthSq() < .01) x.set(1, 0, 0); y.crossVectors(x, d).normalize();
      const tip = u > .86 ? Math.sqrt(Math.max(0, 1 - ((u - .86) / .14) ** 2)) : 1, k = (.72 + .42 * u) * tip;
      for (let j = 0; j < this.side; j++) { const a = j / this.side * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), n = i * this.side + j;
        v.copy(x).multiplyScalar(cx * w * k).addScaledVector(y, cy * t * k); P.setXYZ(n, p.x + v.x, p.y + v.y, p.z + v.z); v.copy(x).multiplyScalar(cx * t).addScaledVector(y, cy * w).normalize(); N.setXYZ(n, v.x, v.y, v.z); }
    }
    P.needsUpdate = N.needsUpdate = true;
  }
}
export {THREE};
