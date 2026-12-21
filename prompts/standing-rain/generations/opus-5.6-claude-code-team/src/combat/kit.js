import * as THREE from 'three';
// Modelling kit: geometry helpers that know where their edges are, a builder that merges everything into one mesh per moving part,
// and one procedural surface shader (worn edges, rust, scratches, grain, beads and runs of rain).
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mat = (c, m = 0, r = .6, o = {}) => ({ c: new THREE.Color(c), m, r, wear: o.wear ?? (m > .5 ? .8 : .15), rust: o.rust ?? 0, grain: o.grain ?? .1, glow: o.glow ?? 0, cloth: o.cloth ?? 0 });

function finish(P, N, E) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(E, 1)); return g; }

// Box with soft chamfered edges (normals blend across the chamfer, so it reads as a machined radius).
export function cbox(w, h, d, c = 1) {
  const H = [w / 2, h / 2, d / 2]; c = Math.min(c, H[0] * .9, H[1] * .9, H[2] * .9); const P = [], N = [], E = [];
  const vtx = (a, s, sb, sc) => { const p = [0, 0, 0], n = [0, 0, 0], b = (a + 1) % 3, k = (a + 2) % 3; p[a] = s * H[a]; p[b] = sb * (H[b] - c); p[k] = sc * (H[k] - c); n[a] = s; return { p, n }; };
  const tri = (A, B, C, e) => { const ux = B.p[0] - A.p[0], uy = B.p[1] - A.p[1], uz = B.p[2] - A.p[2], vx = C.p[0] - A.p[0], vy = C.p[1] - A.p[1], vz = C.p[2] - A.p[2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; if (nx * (A.n[0] + B.n[0] + C.n[0]) + ny * (A.n[1] + B.n[1] + C.n[1]) + nz * (A.n[2] + B.n[2] + C.n[2]) < 0) [B, C] = [C, B]; for (const v of [A, B, C]) { P.push(...v.p); N.push(...v.n); E.push(e); } };
  const quad = (a, b, k, d2, e) => { tri(a, b, k, e); tri(a, k, d2, e); };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    quad(vtx(a, s, -1, -1), vtx(a, s, 1, -1), vtx(a, s, 1, 1), vtx(a, s, -1, 1), 0);
    const b = (a + 1) % 3; for (const t of [-1, 1]) quad(vtx(a, s, t, -1), vtx(a, s, t, 1), vtx(b, t, 1, s), vtx(b, t, -1, s), 1); // edge shared with axis b
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(vtx(0, x, y, z), vtx(1, y, z, x), vtx(2, z, x, y), 1);
  return finish(P, N, E);
}
// Extruded outline with chamfer. pts: [[x,y],...]; holes: arrays of points. Extrudes along Z, centred.
export function prof(pts, width, bevel = 1, holes = [], round = 0) {
  const path = (p, C = THREE.Shape) => { const s = new C(); if (!round || p.length > 14) { p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); s.closePath(); return s; }
    const n = p.length; for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(b[2] ?? round, la * .45, lc * .45); const p0 = [b[0] + (a[0] - b[0]) / la * r, b[1] + (a[1] - b[1]) / la * r], p1 = [b[0] + (c[0] - b[0]) / lc * r, b[1] + (c[1] - b[1]) / lc * r]; i ? s.lineTo(...p0) : s.moveTo(...p0); if (r > .01) s.quadraticCurveTo(b[0], b[1], p1[0], p1[1]); } s.closePath(); return s; };
  const s = path(pts); for (const h of holes) s.holes.push(path(h, THREE.Path));
  bevel = Math.min(bevel, width * .45); const g0 = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 4 });
  const g = g0.index ? g0.toNonIndexed() : g0; g.translate(0, 0, -(width - 2 * bevel) / 2); g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, N = new Float32Array(p.count * 3), E = new Float32Array(p.count), sides = new Map(), key = i => Math.round(p.getX(i) * 50) + ',' + Math.round(p.getY(i) * 50), zm = width / 2;
  for (let i = 0; i < p.count; i++) { const nz = Math.abs(n.getZ(i)); if (nz < .02) { const k = key(i); (sides.get(k) || sides.set(k, []).get(k)).push([n.getX(i), n.getY(i)]); } }
  for (let i = 0; i < p.count; i++) {
    let x = n.getX(i), y = n.getY(i), z = n.getZ(i); const az = Math.abs(z), bev = az > .02 && az < .98; E[i] = bev ? 1 : 0;
    if (az >= .98 || (bev && Math.abs(Math.abs(p.getZ(i)) - zm) < bevel * .2)) { x = y = 0; z = Math.sign(z); }
    else { const l = Math.hypot(x, y) || 1; x /= l; y /= l; z = 0; let sx = x, sy = y; for (const q of sides.get(key(i)) || []) if (q[0] * x + q[1] * y > .8) { sx += q[0]; sy += q[1]; } const m = Math.hypot(sx, sy) || 1; x = sx / m; y = sy / m; }
    N[i * 3] = x; N[i * 3 + 1] = y; N[i * 3 + 2] = z;
  }
  return finish(Array.from(p.array), Array.from(N), Array.from(E));
}
// Side profile: pts are [z, y]; thickness runs along x.
export const side = (pts, width, bevel, holes, round) => prof(pts, width, bevel, holes, round).rotateY(-Math.PI / 2);
// Turned part: pts [[radius, z],...] around the Z axis. Short segments count as chamfers.
export function turn(pts, seg = 24, edgeLen = 1.6, a0 = 0, a1 = Math.PI * 2) {
  const P = [], N = [], E = [], n = []; for (let i = 0; i < pts.length - 1; i++) { const dr = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dr, dz) || 1; n.push([dz / l, -dr / l, l]); }
  const nn = (i, j) => { const a = n[i], b = n[j]; if (!b || a[0] * b[0] + a[1] * b[1] < .75) return a; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  for (let i = 0; i < n.length; i++) { const n0 = nn(i, i - 1), n1 = nn(i, i + 1), e = n[i][2] < edgeLen ? 1 : 0, A = pts[i], B = pts[i + 1];
    for (let k = 0; k < seg; k++) { const t0 = a0 + (a1 - a0) * k / seg, t1 = a0 + (a1 - a0) * (k + 1) / seg, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const v = (q, m, c, s) => { P.push(q[0] * c, q[0] * s, q[1]); N.push(m[0] * c, m[0] * s, m[1]); E.push(e); };
      v(A, n0, c0, s0); v(A, n0, c1, s1); v(B, n1, c1, s1); v(A, n0, c0, s0); v(B, n1, c1, s1); v(B, n1, c0, s0); } }
  return finish(P, N, E);
}
export const rod = (r, len, seg = 14, c = .6) => turn([[0, -len / 2], [r - c, -len / 2], [r, -len / 2 + c], [r, len / 2 - c], [r - c, len / 2], [0, len / 2]], seg, c * 1.5);
export const ball = (r, s = 16) => { const p = []; for (let i = 0; i <= s; i++) { const a = -Math.PI / 2 + Math.PI * i / s; p.push([Math.max(0, r * Math.cos(a)), r * Math.sin(a)]); } return turn(p, s * 2, 0); };
export function cable(points, r, seg = 24, rs = 8) { const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))); return new THREE.TubeGeometry(c, seg, r, rs, false); }
// Flat webbing swept along a curve
export function ribbon(points, w, th, across, seg = 60) { const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))), P = [], N = [], E = [], fr = []; for (let i = 0; i <= seg; i++) { const p = c.getPoint(i / seg), t = c.getTangent(i / seg), s = V(...across[0]).lerp(V(...across[1]), i / seg); s.addScaledVector(t, -s.dot(t)).normalize(); const n = V(0, 0, 0).crossVectors(t, s).normalize(); fr.push([p, s, n]); }
  const at = (f, a, b) => f[0].clone().addScaledVector(f[1], a * w / 2).addScaledVector(f[2], b * th / 2), put = (v, n, e) => { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); E.push(e); }, face = (i, a0, b0, a1, b1, nf, e) => { const A = fr[i], B = fr[i + 1], q = [[at(A, a0, b0), nf(A)], [at(A, a1, b1), nf(A)], [at(B, a1, b1), nf(B)], [at(B, a0, b0), nf(B)]]; for (const k of [0, 1, 2, 0, 2, 3]) put(q[k][0], q[k][1], e); };
  for (let i = 0; i < seg; i++) { face(i, -1, 1, 1, 1, f => f[2], 0); face(i, 1, -1, -1, -1, f => f[2].clone().negate(), 0); face(i, 1, 1, 1, -1, f => f[1], 1); face(i, -1, -1, -1, 1, f => f[1].clone().negate(), 1); }
  const g = finish(P, N, E), n = g.attributes.normal, p = g.attributes.position, a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0); for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); d.fromBufferAttribute(p, i + 2).sub(a); b.cross(d); a.fromBufferAttribute(n, i); if (b.dot(a) < 0) { for (const A of [p, n]) for (let k = 0; k < 3; k++) { const o = (i + 1) * 3 + k, q = (i + 2) * 3 + k, t = A.array[o]; A.array[o] = A.array[q]; A.array[q] = t; } } } return g; }
// Hex-socket screw head facing +X
export const screw = (r = 2.4) => turn([[r * .45, -r * .1], [r * .45, r * .35], [r * .8, r * .35], [r, r * .15], [r, -r * .4]], 10, r * .5).rotateY(Math.PI / 2);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
export class Builder {
  constructor(scale = 1) { this.P = []; this.N = []; this.C = []; this.S = []; this.X = []; this.scale = scale; }
  add(g, m, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
    if (g.index) g = g.toNonIndexed(); const S = Array.isArray(s) ? s : [s, s, s];
    _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...S)); _nm.getNormalMatrix(_m); const flip = S[0] * S[1] * S[2] < 0;
    const P = g.attributes.position, N = g.attributes.normal, E = g.attributes.edge, C = g.attributes.color, k = this.scale;
    for (let i = 0; i < P.count; i++) { const j = flip ? i - i % 3 + [0, 2, 1][i % 3] : i;
      _p.fromBufferAttribute(P, j).applyMatrix4(_m); _n.fromBufferAttribute(N, j).applyMatrix3(_nm).normalize(); this.P.push(_p.x * k, _p.y * k, _p.z * k); this.N.push(_n.x, _n.y, _n.z);
      const cr = C ? C.getX(j) : 1, cg = C ? C.getY(j) : 1, cb = C ? C.getZ(j) : 1; this.C.push(m.c.r * cr, m.c.g * cg, m.c.b * cb); this.S.push(m.m, m.r, (E ? E.getX(j) : 0) * m.wear, m.rust); this.X.push(m.grain, m.glow, m.cloth); }
    return this;
  }
  both(g, m, p, r = [0, 0, 0], s = 1) { this.add(g, m, p, r, s); const S = Array.isArray(s) ? s : [s, s, s]; this.add(g, m, [-p[0], p[1], p[2]], [r[0], -r[1], -r[2]], [-S[0], S[1], S[2]]); return this; }
  geo() { const g = new THREE.BufferGeometry(), a = (n, d, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), s)); a('position', this.P, 3); a('normal', this.N, 3); a('color', this.C, 3); a('aSurf', this.S, 4); a('aExt', this.X, 3); g.computeBoundingSphere(); return g; }
  mesh(material) { return new THREE.Mesh(this.geo(), material); }
}

export function surfaceMaterial(ctx, det, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, vertexColors: true, ...opts.params });
  const U = { uDet: { value: det }, uGlow: { value: opts.glow ?? 1 }, uDrops: { value: opts.drops ?? 1 } }; m.userData.u = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uTimeS: ctx.uniforms.uTime, uWetS: ctx.uniforms.uWet, uLitS: ctx.uniforms.uLightning, uRimS: { value: opts.rim ?? 1 } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aSurf; attribute vec3 aExt; ${opts.inst ? 'attribute float aGlow; varying float vGl;' : ''} varying vec3 vOP, vON, vExt; varying vec4 vSurf; varying mat3 vO2V;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vOP = position; vON = normal; vSurf = aSurf; vExt = aExt; vO2V = normalMatrix;
      #ifdef USE_INSTANCING
        vO2V = normalMatrix * mat3(instanceMatrix);
      #endif
      ${opts.inst ? 'vGl = aGlow;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vOP, vON, vExt; varying vec4 vSurf; varying mat3 vO2V; ${opts.inst ? 'varying float vGl;' : ''} uniform float uDet, uGlow, uDrops, uTimeS, uWetS, uLitS, uRimS;
      float hS(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float nS(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hS(i), hS(i + vec3(1,0,0)), f.x), mix(hS(i + vec3(0,1,0)), hS(i + vec3(1,1,0)), f.x), f.y), mix(mix(hS(i + vec3(0,0,1)), hS(i + vec3(1,0,1)), f.x), mix(hS(i + vec3(0,1,1)), hS(i + vec3(1,1,1)), f.x), f.y), f.z); }
      vec4 beadS(vec3 q, vec3 n, float dens) { vec3 c = floor(q), f = q - c; if (hS(c + .5) > dens) return vec4(0.); vec3 j = .3 + .4 * vec3(hS(c + 1.7), hS(c + 5.1), hS(c + 9.3)); float r = .1 + .19 * hS(c + 13.7); vec3 d = f - j; float l = length(d) / r; if (l > 1.) return vec4(0.); return vec4((d - n * dot(d, n)) / r, 1. - l * l * l); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      {
        vec3 op = vOP * uDet, on = normalize(vON); float px = length(fwidth(op)); float fine = 1. - smoothstep(.35, 1.4, px), mid = 1. - smoothstep(1.5, 6., px);
        float nL = nS(op * .043 + 3.), nM = nS(op * .19 + 7.), nH = mix(.5, nS(op * 1.05), fine), nV = nS(op * vec3(.31, .025, .31) + 11.);
        vec3 col = diffuseColor.rgb * mix(.7, 1.18, nL * .55 + nM * .3 + nH * .15); float me = vSurf.x, ro = vSurf.y * mix(.82, 1.2, nM);
        float sc = 0.; if (me > .4 || vExt.x > .3) { float a = nS(vec3(op.z * .035 + op.y * .9, op.y * .05 - op.z * .3, op.x * .2)), b = nS(vec3(op.z * .55 - op.y * .22, op.z * .03 + op.y * .04, 9.)); sc = (smoothstep(.022, .0, abs(a - .5)) + smoothstep(.014, .0, abs(b - .47))) * smoothstep(.5, .72, nL) * fine; }
        float ru = smoothstep(.0, .22, vSurf.w * 1.15 - (nL * .5 + nM * .22 + nV * .28 + (nH - .5) * .25)) * step(.01, vSurf.w);
        float w = smoothstep(.40, .80, vSurf.z * (.12 + .62 * nM + .5 * nL) + (nH - .5) * .34 * step(.01, vSurf.z)); w = max(w, sc * .6 * step(.4, me)) * (1. - ru * .7);
        col = mix(col, mix(vec3(.20, .20, .21), vec3(.42, .41, .39), nH) , w * step(.4, me)); col = mix(col, col * 1.9 + .02, (w + sc * .5) * (1. - step(.4, me))); ro = mix(ro, .32, w * step(.4, me));
        vec3 rc = mix(vec3(.075, .027, .013), vec3(.40, .145, .040), nM * .65 + nH * .35); rc = mix(rc, vec3(.42, .17, .05), smoothstep(.62, .9, nH) * .5); col = mix(col, rc, ru); me = mix(me, .12, ru); ro = mix(ro, .78, ru);
        // cavity grime running downwards
        col *= 1. - .35 * smoothstep(.55, .85, nV) * (1. - w);
        vec3 bump = (vec3(nS(op * 1.9), nS(op * 1.9 + 17.), nS(op * 1.9 + 31.)) - .5) * (vExt.x * .62 + ru * 1.2) * fine; bump += (vec3(nS(op * .33 + 5.), nS(op * .33 + 23.), nS(op * .33 + 41.)) - .5) * (.05 + ru * .35 + vExt.z * .5) * mid;
        if (vExt.z > .01) { float wv = sin(op.x * 5.) * sin(op.y * 5.) * sin(op.z * 5.); bump += wv * .22 * vExt.z * fine; }
        vec3 nn = on + bump;
        // rain: a film, beads, and slow runs
        float up = clamp(on.y * .5 + .5, 0., 1.), film = smoothstep(.35, .75, nS(op * vec3(.09, .03, .09) + vec3(0., uTimeS * .35, 0.))) * uWetS; ro = mix(ro, max(.07, ro * .38), film * .85 * (1. - vExt.z * .5)); col *= 1. - .22 * film * (1. - me);
        if (vExt.y < .01) { vec4 b1 = beadS(op * .23, on, .62 * uDrops), b2 = beadS(op * .5 + 9., on, .7 * uDrops); float col1 = hS(floor(vec3(op.x * .14, 0., op.z * .14)) + 2.); vec4 b3 = beadS(vec3(op.x * .14, op.y * .035 + uTimeS * (.5 + col1 * 2.2), op.z * .14), on, .4 * uDrops) * (1. - up * .9);
          b1 *= mid; b2 *= fine; vec4 bb = b1.w > .001 ? b1 : (b3.w > .001 ? b3 : b2); float k = smoothstep(0., .25, bb.w); nn = mix(nn, on * .75 + bb.xyz * 1.1, k * .92); ro = mix(ro, .04, k); col *= 1. - .3 * k; }
        diffuseColor.rgb = col; metalnessFactor = clamp(me, 0., 1.); roughnessFactor = clamp(ro, .04, 1.); normal = normalize(vO2V * normalize(nn)) * (dot(normal, vO2V * on) < 0. ? -1. : 1.);
      }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += vColor.rgb * vExt.y * uGlow ${opts.inst ? '* vGl; { float rm = 1. - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += rm * rm * rm * (.4 + .6 * clamp(normalize(vON).y * .5 + .5, 0., 1.)) * mix(vec3(.10, .19, .22), vec3(.6, .7, .85), uLitS) * uRimS * (1. - step(.01, vExt.y)); }' : ';'}`);
  };
  m.customProgramCacheKey = () => 'surfS' + (opts.inst ? 1 : 0);
  return m;
}

// Naive surface nets: turns a signed distance function into a smooth mesh, coloured by a callback. Used for hands and other organic shapes.
export function sculpt(sdf, lo, hi, h, paint) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  // coarse skip: evaluate every cell, but reuse a far value when well away from the surface
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { let skip = 0, last = 0; for (let i = 0; i < nx; i++) { if (skip > 0) { skip--; D[id(i, j, k)] = last; continue; } const d = sdf(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); D[id(i, j, k)] = d; last = d; skip = Math.max(0, Math.floor(Math.abs(d) * .7 / h) - 2); } }
  const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; const v = []; for (let c = 0; c < 8; c++) { const d = D[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(d); if (d < 0) m |= 1 << c; } if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const c = a | b; if ((v[a] < 0) !== (v[c] < 0)) { const t = v[a] / (v[a] - v[c]); x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); n++; } }
    vi[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const q = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = D[id(i, j, k)] < 0;
    if (s !== D[id(i + 1, j, k)] < 0) q(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s);
    if (s !== D[id(i, j + 1, k)] < 0) q(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s);
    if (s !== D[id(i, j, k + 1)] < 0) q(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s); }
  const N = [], C = [], S = [], X = [], e = h * .5;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; let a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e); const l = Math.hypot(a, b, c) || 1; N.push(a / l, b / l, c / l); const m = paint(x, y, z); C.push(m.c.r, m.c.g, m.c.b); S.push(m.m, m.r, 0, m.rust); X.push(m.grain, m.glow, m.cloth); }
  const g = new THREE.BufferGeometry(); const at = (n, d, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(d), s)); at('position', P, 3); at('normal', N, 3); at('color', C, 3); at('aSurf', S, 4); at('aExt', X, 3); g.setIndex(idx); return g;
}
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
