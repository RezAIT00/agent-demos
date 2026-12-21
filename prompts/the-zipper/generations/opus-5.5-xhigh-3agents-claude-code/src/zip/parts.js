import * as THREE from 'three';
import { toCreasedNormals, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { merge, tidy } from '../engine/util.js';

// half opening of each tape edge inside the slider channel, as a function of z' = u - s (mirrors yGap in zip.js)
export const yGap = (du, sl) => { const a = sl.len * .18, b = -sl.len * .5, t = Math.min(1, Math.max(0, (a - du) / (a - b))); return sl.wedge * t * t * (3 - 2 * t); };

/** Superellipsoid block: smooth, dense, rounded. Half sizes a,b,c; e small = boxier. */
export function block(a, b, c, e = .32, nu = 28, nv = 18) {
  const p = [], t = [], ix = []; const f = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const th = (i / nv - .5) * Math.PI, ph = j / nu * Math.PI * 2; const ct = f(Math.cos(th), e); p.push(a * ct * f(Math.cos(ph), e), b * f(Math.sin(th), e), c * ct * f(Math.sin(ph), e)); t.push(j / nu, i / nv); if (i < nv && j < nu) { const q = i * (nu + 1) + j; ix.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i <= nv; i++) { const q = i * (nu + 1), r = q + nu; const x = n.getX(q) + n.getX(r), y = n.getY(q) + n.getY(r), z = n.getZ(q) + n.getZ(r), l = Math.hypot(x, y, z) || 1; n.setXYZ(q, x / l, y / l, z / l); n.setXYZ(r, x / l, y / l, z / l); } return g;
}
/** One metal tooth. X: from the tape edge (0) inward to the tip (reach). Y: sheet normal. Z: along the zipper. */
export function toothGeometry(tp) {
  if (tp.geo) return tp.geo(tp); const { reach: r, engage: e, h, pitch: p } = tp, q = tp.res || 1; const N = Math.round(28 * q), M = Math.round(18 * q);
  const base = block(r * .42, h * .5, p * (tp.baseW || .31), .3, N, M); base.translate(-r * .02, 0, 0);
  const neck = block(r * .5, h * .34, p * .15, .4, Math.round(20 * q), Math.round(10 * q)); neck.translate(r * .42, 0, 0);
  const hw = e * .62, head = block(hw, h * .46, p * .205, .42, Math.round(36 * q), Math.round(22 * q)); const a = head.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); const d = Math.exp(-((x / (hw * .5)) ** 2 + (y / (h * .22)) ** 2)); a.setZ(i, z + (z > 0 ? 1 : 1) * d * p * (z > 0 ? .055 : .07)); } head.computeVertexNormals(); head.translate(r - hw, 0, 0);
  return merge([base, neck, head]);
}
const ext = (shape, d, bev, seg = 4, cs = 24) => { const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(d - 2 * bev, 1e-6), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: cs }); g.translate(0, 0, -Math.max(d - 2 * bev, 0) / 2); g.rotateX(Math.PI / 2); return g; }; // shape (x,y) -> world (x, z), thickness along Y
const crease = (g, a = .7) => { const n = toCreasedNormals(g, a); return n; };

/** Slider body. X across, Y out of the sheet, Z toward the closed side. The wedge sits at the open (-Z) end. */
export function sliderGeometry(sl, tp) {
  const L = sl.len, wc = tp.reach - tp.engage * .5, cl = tp.reach * .07, wall = L * .05, pl = sl.plate || L * .055, gapH = tp.h * 1.12, H = sl.height = sl.height || gapH + 2 * pl;
  const outer = z => wc + yGap(z, sl) + tp.reach * .44 + cl + wall;                         // outside edge of the channel at z
  const N = 26, plate = new THREE.Shape(); const pts = []; for (let i = 0; i <= N; i++) { const z = L * (.5 - i / N); let x = outer(z); const e0 = Math.min(1, (L * .5 - z) / (L * .1)), e1 = Math.min(1, (z + L * .5) / (L * .12)); x *= .80 + .20 * Math.sqrt(1 - (1 - e0) ** 2); x *= .86 + .14 * Math.sqrt(1 - (1 - e1) ** 2); pts.push([x, z]); }
  plate.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) plate.lineTo(p[0], p[1]); // notch between the two upper channels
  plate.quadraticCurveTo(0, -L * .5 + L * .05, -pts[N][0], pts[N][1]); for (const p of pts.slice(0, N).reverse()) plate.lineTo(-p[0], p[1]); plate.closePath();
  const list = []; const top = crease(ext(plate, pl, pl * .38)); top.translate(0, gapH / 2 + pl / 2, 0); const bot = crease(ext(plate, pl, pl * .38)); bot.translate(0, -gapH / 2 - pl / 2, 0); list.push(top, bot);
  // side flanges: walls that fold in from both plates and leave a slot for the tape
  const slot = tp.h * .2; for (const s of [1, -1]) for (const y of [1, -1]) { const w = new THREE.Shape(); const ih = []; for (let i = 0; i <= N; i++) { const z = L * (.47 - .94 * i / N); ih.push([outer(z) - wall, outer(z) * (.985 - .12 * Math.pow(Math.abs(z) / (L * .5), 8)), z]); } w.moveTo(ih[0][0] * s, ih[0][2]); for (const p of ih) w.lineTo(p[0] * s, p[2]); for (const p of ih.slice().reverse()) w.lineTo(Math.max(p[1], p[0] + wall * .35) * s, p[2]); w.closePath(); const h = (gapH - slot) / 2 + pl * .3; const g = crease(ext(w, h, wall * .18, 3)); g.translate(0, y * (slot / 2 + h / 2), 0); list.push(g); }
  // dividing wedge: follows the teeth tips with a small clearance
  const wd = new THREE.Shape(), M = 24, ed = []; for (let i = 0; i <= M; i++) { const z = -L * .5 + L * .68 * i / M; const x = yGap(z, sl) - tp.engage * .5 - cl * .8; if (x <= 0) break; ed.push([x * Math.min(1, .35 + 3.2 * (z + L * .5) / L), z]); } if (ed.length > 2) { const zt = ed[ed.length - 1][1] + L * .03; wd.moveTo(ed[0][0], ed[0][1] + L * .01); for (const p of ed) wd.lineTo(p[0], p[1]); wd.lineTo(0, zt); for (const p of ed.slice().reverse()) wd.lineTo(-p[0], p[1]); wd.closePath(); const g = crease(ext(wd, gapH + pl, Math.min(ed[0][0], L * .02) * .5, 3)); list.push(g); }
  // bail (bridge) that carries the pull
  const c = new THREE.CatmullRomCurve3([[0, -pl * .2, L * .30], [0, L * .085, L * .275], [0, L * .155, L * .12], [0, L * .15, -L * .10], [0, L * .075, -L * .24], [0, -pl * .2, -L * .27]].map(p => new THREE.Vector3(...p))); const tube = new THREE.TubeGeometry(c, 48, L * .035, 14); { const a = tube.attributes.position; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) * 2.2); tube.computeVertexNormals(); } tube.translate(0, gapH / 2 + pl, 0); list.push(tube);
  return merge(list.map(tidy));
}
/** Pull tab: origin at the ring hole, hangs toward +Z. */
export function pullGeometry(sl) {
  const L = sl.pull || sl.len * 1.0, w = L * .19, t = L * .045; const s = new THREE.Shape(); const o = L * .10;
  s.moveTo(-w * .62, -o * .6); s.quadraticCurveTo(-w * .62, -o * 1.35, 0, -o * 1.35); s.quadraticCurveTo(w * .62, -o * 1.35, w * .62, -o * .6); s.bezierCurveTo(w * .62, L * .12, w * .5, L * .2, w * .55, L * .3); s.bezierCurveTo(w * .7, L * .42, w, L * .5, w, L * .66); s.lineTo(w, L * .78); s.quadraticCurveTo(w, L * .93, 0, L * .93); s.quadraticCurveTo(-w, L * .93, -w, L * .78); s.lineTo(-w, L * .66); s.bezierCurveTo(-w, L * .5, -w * .7, L * .42, -w * .55, L * .3); s.bezierCurveTo(-w * .5, L * .2, -w * .62, L * .12, -w * .62, -o * .6);
  const h = new THREE.Path(); h.absellipse(0, 0, w * .36, o * .72, 0, Math.PI * 2, true); s.holes.push(h); const h2 = new THREE.Path(); h2.absellipse(0, L * .67, w * .50, L * .13, 0, Math.PI * 2, true); s.holes.push(h2);
  const g = crease(ext(s, t, t * .42, 5, 32)); const s2 = new THREE.Shape(); s2.absellipse(0, L * .67, w * .56, L * .142, 0, Math.PI * 2); const in2 = crease(ext(s2, t * .4, t * .1, 2, 32)); return merge([tidy(g), tidy(in2)]);
}
export function threadGeometry() { const S = 8, R = 8, p = [], n = [], t = [], ix = []; for (let i = 0; i <= S; i++) { const x = i / S - .5, r = Math.pow(Math.max(1 - Math.pow(Math.abs(x) * 2, 4), 0), .5) * .95 + .05; for (let j = 0; j <= R; j++) { const a = j / R * Math.PI * 2; p.push(x, Math.cos(a) * r, Math.sin(a) * r); n.push(0, Math.cos(a), Math.sin(a)); t.push(i / S, j / R); if (i < S && j < R) { const q = i * (R + 1) + j; ix.push(q, q + 1, q + R + 1, q + 1, q + R + 2, q + R + 1); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g; }
export function fibreGeometry() { const S = 9, R = 3, p = [], n = [], t = [], ix = []; for (let i = 0; i <= S; i++) for (let j = 0; j <= R; j++) { const a = j / R * Math.PI * 2; p.push(i / S, Math.cos(a), Math.sin(a)); n.push(0, Math.cos(a), Math.sin(a)); t.push(i / S, j / R); if (i < S && j < R) { const q = i * (R + 1) + j; ix.push(q, q + 1, q + R + 1, q + 1, q + R + 2, q + R + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); return g; }
export { mergeVertices };
