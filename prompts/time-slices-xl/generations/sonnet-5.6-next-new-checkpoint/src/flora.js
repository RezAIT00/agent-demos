// ───────────────────────────────────────────────────────────────────────────
// Vegetation. Trees and shrubs are grown procedurally (bark as real geometry,
// foliage as alpha-covered cards) in three levels of detail and instanced.
// Ground cover is generated on the GPU in a ring that follows the camera.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_FRAG_HEADER, GLSL_DITHER } from './glsl.js';
import { material } from './gfx.js';
import { MB, M } from './mesh.js';
import { archMaterial } from './mats.js';
import { LEAF } from './textures.js';
import { rng, TAU, clamp, lerp, smoothstep } from './util.js';

// ── foliage geometry builder ──────────────────────────────────────────────
class LeafGeo {
  constructor() {
    this.p = [];
    this.n = [];
    this.u = [];
    this.d = [];
    this.i = [];
    this.v = 0;
  }
  vert(p, n, u, v, tint, sway) {
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    this.u.push(u, v);
    this.d.push(tint[0], tint[1], tint[2], sway);
    return this.v++;
  }
  uvRect(cell) {
    const c = cell % 4, r = Math.floor(cell / 4);
    return [c / 4 + 0.004, r / 4 + 0.004, (c + 1) / 4 - 0.004, (r + 1) / 4 - 0.004];
  }
  // a card whose stem is at `base`, extending along `up`
  card(base, right, up, w, h, cell, tint, normal, sway) {
    const [u0, vt, u1, vb] = this.uvRect(cell);
    const hw = w / 2;
    const a = [base[0] - right[0] * hw, base[1] - right[1] * hw, base[2] - right[2] * hw];
    const b = [base[0] + right[0] * hw, base[1] + right[1] * hw, base[2] + right[2] * hw];
    const c = [b[0] + up[0] * h, b[1] + up[1] * h, b[2] + up[2] * h];
    const d = [a[0] + up[0] * h, a[1] + up[1] * h, a[2] + up[2] * h];
    const i0 = this.vert(a, normal, u0, vb, tint, sway * 0.5);
    const i1 = this.vert(b, normal, u1, vb, tint, sway * 0.5);
    const i2 = this.vert(c, normal, u1, vt, tint, sway);
    const i3 = this.vert(d, normal, u0, vt, tint, sway);
    this.i.push(i0, i1, i2, i0, i2, i3);
  }
  // a bent ribbon (frond, strap leaf): points from base to tip, folded along the midrib
  frond(pts, width, cell, tint, fold, sway) {
    const [u0, vt, u1, vb] = this.uvRect(cell);
    const um = (u0 + u1) / 2;
    let prev = null;
    const n = pts.length;
    for (let k = 0; k < n; k++) {
      const p = pts[k];
      const q = pts[Math.min(n - 1, k + 1)];
      const o = pts[Math.max(0, k - 1)];
      let tx = q[0] - o[0], ty = q[1] - o[1], tz = q[2] - o[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      let rx = tz, rz = -tx;
      const rl = Math.hypot(rx, rz) || 1;
      rx /= rl; rz /= rl;
      // up normal = t × r
      let ux = ty * rz, uy = tz * rx - tx * rz, uz = -ty * rx;
      if (uy < 0) { ux = -ux; uy = -uy; uz = -uz; }
      const t = k / (n - 1);
      const w = width * 0.5;
      const v = lerp(vb, vt, t);
      const sw = sway * t;
      const L = this.vert([p[0] - rx * w + ux * fold * w, p[1] + uy * fold * w, p[2] - rz * w + uz * fold * w], [ux * 0.8 - rx * 0.3, uy, uz * 0.8 - rz * 0.3], u0, v, tint, sw);
      const M_ = this.vert(p, [ux, uy, uz], um, v, tint, sw);
      const R = this.vert([p[0] + rx * w + ux * fold * w, p[1] + uy * fold * w, p[2] + rz * w + uz * fold * w], [ux * 0.8 + rx * 0.3, uy, uz * 0.8 + rz * 0.3], u1, v, tint, sw);
      if (prev) this.i.push(prev[0], prev[1], M_, prev[0], M_, L, prev[1], prev[2], R, prev[1], R, M_);
      prev = [L, M_, R];
    }
  }
  // flat card lying on a plane (lily pads, ground leaves)
  flat(center, size, ang, cell, tint, tilt = 0) {
    const [u0, vt, u1, vb] = this.uvRect(cell);
    const c = Math.cos(ang) * size / 2, s = Math.sin(ang) * size / 2;
    const P = (a, b) => [center[0] + c * a - s * b, center[1] + b * tilt * size * 0.2, center[2] + s * a + c * b];
    const n = [0, 1, 0];
    const i0 = this.vert(P(-1, -1), n, u0, vb, tint, 0), i1 = this.vert(P(1, -1), n, u1, vb, tint, 0);
    const i2 = this.vert(P(1, 1), n, u1, vt, tint, 0), i3 = this.vert(P(-1, 1), n, u0, vt, tint, 0);
    this.i.push(i0, i2, i1, i0, i3, i2);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(this.d, 4));
    g.setIndex(this.v > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingBox();
    return g;
  }
}

// ── materials ─────────────────────────────────────────────────────────────
const LEAF_VS = /* glsl */ `
uniform float uTime;
uniform vec3 uCamLocal;
uniform vec3 uViewPos;
uniform float uBake;
uniform vec4 uLodRange;
in vec4 aData;
in vec4 iPos;
in vec4 iScl;
out vec3 vWorld;
out vec3 vN;
out vec2 vUv;
out vec4 vData;
out float vFade;
out float vH;
void main(){
  float sc = iScl.x;
  vec3 q = position*vec3(sc, sc*iScl.y, sc);
  float c = cos(iPos.w), s = sin(iPos.w);
  vec3 p = vec3(c*q.x + s*q.z, q.y, -s*q.x + c*q.z) + iPos.xyz;
  vec3 n = vec3(c*normal.x + s*normal.z, normal.y, -s*normal.x + c*normal.z);
  // wind: the whole crown sways, single leaves flutter
  float ph = iScl.w*6.28 + iPos.x*0.071 + iPos.z*0.053;
  float gust = 0.6 + 0.4*sin(uTime*0.43 + iPos.x*0.011 - iPos.z*0.009);
  float sway = aData.a*gust*(0.20*sin(uTime*1.35 + ph) + 0.08*sin(uTime*2.9 + ph*1.7 + position.y*0.4));
  p.x += sway*min(sc, 2.0)*1.1;
  p.z += sway*0.55;
  float fl = aData.a*0.045*sin(uTime*6.5 + position.x*7.0 + position.z*5.0 + position.y*3.0 + ph);
  p += n*fl*gust;
  float d = distance(iPos.xyz, uCamLocal);
  float fin = uLodRange.y > uLodRange.x ? clamp((d - uLodRange.x)/(uLodRange.y - uLodRange.x), 0.0, 1.0) : 1.0;
  float fout = clamp((d - uLodRange.z)/(uLodRange.w - uLodRange.z + 1e-3), 0.0, 1.0);
  vFade = 1.0;
  if(fout > 0.0) vFade = -(1.0 - fout);
  else if(fin < 1.0) vFade = fin;
  if(fin <= 0.0 || fout >= 1.0) vFade = 0.0;
  if(uBake > 0.5) vFade = 1.0;
  vData = vec4(aData.rgb*(0.80 + 0.40*iScl.z), aData.a);
  // a little hue drift between individuals
  vData.rgb *= mix(vec3(1.12, 1.0, 0.78), vec3(0.86, 1.02, 1.08), fract(iScl.w*7.31));
  vH = position.y;
  vUv = uv;
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(modelMatrix)*n;
  gl_Position = projectionMatrix*viewMatrix*wp;
  if(vFade == 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const LEAF_FS = /* glsl */ `
${GLSL_FRAG_HEADER}
${GLSL_DITHER}
uniform sampler2D uLeaf;
uniform float uSnow;
uniform vec3 uGlow;
uniform float uRecolor;
in vec3 vWorld;
in vec3 vN;
in vec2 vUv;
in vec4 vData;
in float vFade;
in float vH;
layout(location=0) out vec4 outColor;
void main(){
  if(vWorld.y < uClipY) discard;
  ditherFade(vFade);
  vec4 t = texture(uLeaf, vUv, -0.4);
  // sharpen the coverage edge so MSAA alpha-to-coverage stays crisp at any distance
  float a = clamp((t.a - 0.42)/max(fwidth(t.a), 0.04) + 0.5, 0.0, 1.0);
  // foliage brushing the lens thins out instead of blocking it
  a *= smoothstep(0.7, 3.6, distance(vWorld, cameraPosition));
  if(a < 0.02) discard;
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 n = normalize(vN);
  if(dot(n, V) < -0.35) n = normalize(n + V*0.9);
  Surf su = newSurf();
  vec3 alb = t.rgb*vData.rgb;
  // coloured foliage: drop the green of the card and keep its light and shade
  if(uRecolor > 0.0) alb = mix(alb, vec3(dot(t.rgb, vec3(0.3, 0.6, 0.1))*3.3)*vData.rgb, uRecolor);
  if(uSnow > 0.0){
    float sn = smoothstep(0.55, 1.05, n.y + (t.r - 0.2))*uSnow;
    alb = mix(alb, vec3(0.74, 0.79, 0.88), sn);
  }
  su.albedo = alb;
  su.rough = 0.72;
  su.ng = n;
  su.n = n;
  su.trans = 0.85;
  su.spec = 0.35;
  su.ao = 0.55 + 0.45*clamp(vData.a*1.4 + 0.15, 0.0, 1.0);
  if(uGlow.r + uGlow.g + uGlow.b > 0.0){
    float g = smoothstep(0.55, 0.9, fract(vUv.x*37.0 + vUv.y*23.0))*(0.55 + 0.45*sin(uTime*1.4 + vWorld.x*0.31 + vWorld.z*0.27));
    su.emit = uGlow*(0.18 + g)*0.9;
  }
  vec3 col = shadeSurface(su, vWorld);
  col = applyAtmosphere(col, vWorld);
  outColor = vec4(col, a);
}
`;

const LEAF_DEPTH = /* glsl */ `
uniform sampler2D uLeaf;
in vec2 vUv;
in float vFade;
in vec3 vWorld;
void main(){
  if(texture(uLeaf, vUv).a < 0.42) discard;
}
`;

const leafCache = new Map();
function leafMaterial(S, key, lodUniform, { snow = 0, glow = null, recolor = 0 } = {}) {
  const m = material(S.i, {
    vertex: LEAF_VS,
    fragment: LEAF_FS,
    depthFragment: LEAF_DEPTH,
    uniforms: { uLeaf: { value: S.leafAtlas }, uLodRange: lodUniform, uCamLocal: S.camLocal, uSnow: { value: snow }, uGlow: { value: new THREE.Color(glow || 0x000000) }, uRecolor: { value: recolor } },
    side: THREE.DoubleSide,
    alphaToCoverage: true,
    name: 'leaves',
  });
  return m;
}

// ── species ───────────────────────────────────────────────────────────────
const rgbLin = (hex) => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const mulC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const WHITE = [1, 1, 1];

function randDir(r, upBias = 0) {
  const a = r() * TAU;
  const y = clamp(r.range(-1, 1) + upBias, -1, 1);
  const q = Math.sqrt(1 - y * y);
  return [Math.cos(a) * q, y, Math.sin(a) * q];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

// scatter leaf cards through an ellipsoidal crown with soft outward normals
function crownCards(L, r, { cx = 0, cy, cz = 0, rx, ry, rz = rx, n, size, cell, tint, centre, shell = 0.55, up = 0.35, sway = 1 }) {
  const oc = centre || [cx, cy, cz];
  for (let i = 0; i < n; i++) {
    const d = randDir(r, 0.1);
    const f = shell + (1 - shell) * Math.cbrt(r());
    const p = [cx + d[0] * rx * f, cy + d[1] * ry * f, cz + d[2] * rz * f];
    const out = norm([(p[0] - oc[0]) / rx, (p[1] - oc[1]) / ry + up, (p[2] - oc[2]) / rz]);
    const dir = norm([out[0] + r.range(-0.7, 0.7), out[1] * 0.4 + r.range(-0.5, 0.8), out[2] + r.range(-0.7, 0.7)]);
    const right = norm(cross(dir, [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)]));
    const s = size * r.range(0.75, 1.25);
    const base = [p[0] - dir[0] * s * 0.5, p[1] - dir[1] * s * 0.5, p[2] - dir[2] * s * 0.5];
    // inner and lower leaves are darker
    const depth = 0.62 + 0.38 * f * f + 0.14 * d[1];
    L.card(base, right, dir, s, s, cell, mulC(tint, depth * r.range(0.86, 1.14)), out, sway * (0.4 + 0.6 * f));
  }
}

const bark = (mb, color, pts, r0, r1, seg, moss = 40) => {
  mb.set(M.BARK, color, moss);
  mb.tube(pts, (t) => lerp(r0, r1, t), seg, true);
};

function curvedTrunk(r, h, bend, n = 6) {
  const pts = [];
  const a = r() * TAU;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const o = Math.sin(t * Math.PI * 0.9) * bend + t * t * bend * 0.5;
    pts.push([Math.cos(a) * o, h * t - 0.3 * (i === 0), Math.sin(a) * o]);
  }
  return pts;
}

// each species: build(lod, mb, L, r, opts); lod 0 near, 1 middle, 2 far
const SPECIES = {
  // broadleaf: oak, beech, orchard, plane
  broad(lod, mb, L, r, o) {
    const H = o.h || 12;
    const trunkH = H * (o.trunk || 0.34);
    const crownY = trunkH + (H - trunkH) * 0.5;
    const rx = (o.w || H * 0.82) / 2, ry = (H - trunkH) * 0.55;
    const tint = rgbLin(o.leaf || 0xc8e0a0);
    const barkC = o.bark || 0x5a4632;
    if (lod < 2) {
      const t = curvedTrunk(r, trunkH + ry * 0.5, o.bend ?? 0.35);
      bark(mb, barkC, t, H * 0.034, H * 0.017, lod === 0 ? 8 : 5);
      const nb = lod === 0 ? 11 : 5;
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * TAU + r.range(-0.4, 0.4);
        const y0 = trunkH * r.range(0.8, 1.25);
        const e = [Math.cos(a) * rx * r.range(0.45, 0.8), crownY + ry * r.range(-0.35, 0.6), Math.sin(a) * rx * r.range(0.45, 0.8)];
        const m = [e[0] * 0.4, lerp(y0, e[1], 0.65), e[2] * 0.4];
        bark(mb, barkC, [[0, y0, 0], m, e], H * 0.016, H * 0.003, lod === 0 ? 5 : 4);
        if (lod === 0) for (let k = 0; k < 3; k++) {
          const p = [e[0] + r.range(-rx, rx) * 0.45, e[1] + r.range(-ry, ry) * 0.4, e[2] + r.range(-rx, rx) * 0.45];
          bark(mb, barkC, [m, p], H * 0.005, H * 0.0015, 3);
        }
      }
    }
    const n = [o.n0 || 420, 90, 14][lod];
    const size = H * [0.115, 0.23, 0.46][lod] * (o.leafSize || 1);
    crownCards(L, r, { cy: crownY, rx: rx * (lod === 2 ? 0.8 : 1), ry: ry * (lod === 2 ? 0.8 : 1), n, size, cell: o.cell ?? LEAF.BROAD, tint, shell: lod === 2 ? 0.3 : 0.55 });
  },

  // conifer: whorls of drooping or upturned boughs
  conifer(lod, mb, L, r, o) {
    const H = o.h || 16;
    const R = o.w ? o.w / 2 : H * 0.2;
    const tint = rgbLin(o.leaf || 0x93b68a);
    if (lod < 2) bark(mb, o.bark || 0x4a3526, curvedTrunk(r, H * 0.96, 0.1), H * 0.022, H * 0.003, lod === 0 ? 8 : 5);
    const tiers = [24, 11, 5][lod];
    const per = [8, 6, 4][lod];
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers;
      const y = H * (0.18 + 0.8 * f);
      const len = R * (1 - f * 0.86) * (lod === 2 ? 1.15 : 1);
      for (let k = 0; k < per; k++) {
        const a = (k / per) * TAU + t * 1.7 + r.range(-0.25, 0.25);
        const dx = Math.cos(a), dz = Math.sin(a);
        const droop = o.upturned ? r.range(0.15, 0.4) : r.range(-0.38, -0.1);
        const base = [dx * len * 0.05, y + r.range(-0.3, 0.3), dz * len * 0.05];
        const L_ = len * r.range(0.85, 1.15);
        const pts = [];
        for (let s = 0; s <= 3; s++) {
          const u = s / 3;
          pts.push([base[0] + dx * L_ * u, base[1] + droop * L_ * u + (o.upturned ? u * u * L_ * 0.25 : u * u * L_ * 0.12), base[2] + dz * L_ * u]);
        }
        L.frond(pts, L_ * (lod === 2 ? 1.5 : lod === 1 ? 1.15 : 0.95), o.cell ?? LEAF.PINE, mulC(tint, 0.65 + 0.45 * f + r.range(-0.08, 0.08)), -0.15, 0.7);
        if (lod === 0 && r() < 0.6) bark(mb, o.bark || 0x4a3526, [base, pts[2]], H * 0.005, H * 0.001, 3);
        // needle sprays hanging off the bough give it depth seen side-on
        if (lod === 0) for (let s = 1; s <= 3; s++) {
          const p = pts[s];
          const w = L_ * (0.42 - s * 0.06);
          const turn = a + (s - 2) * 0.9;
          L.card([p[0], p[1] + w * 0.16, p[2]], [-Math.sin(turn), 0, Math.cos(turn)], norm([dx * 0.35, -1, dz * 0.35]), w, w * 0.8, o.cell ?? LEAF.PINE, mulC(tint, 0.6 + 0.4 * f + r.range(-0.1, 0.12)), norm([dx, 0.5, dz]), 0.8);
        }
      }
    }
    for (let k = 0; k < 3; k++) {
      const a = k * 1.05;
      L.card([0, H * 0.92, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], R * 0.2, H * 0.085, o.cell ?? LEAF.PINE, tint, [-Math.sin(a), 0.5, Math.cos(a)], 1);
    }
    // seen close, the heart of the crown is many small tufts, not a few big sheets
    if (lod === 0) for (let i = 0; i < 190; i++) {
      const f = (i + r()) / 190;
      const y = H * (0.17 + 0.78 * f) + r.range(-0.3, 0.3);
      const a = r() * TAU, rad = R * (1 - f * 0.84) * r.range(0.12, 0.7);
      const out = [Math.cos(a), 0.45, Math.sin(a)];
      const dir = norm([Math.cos(a) * 0.55 + r.range(-0.5, 0.5), r.range(-0.15, 0.95), Math.sin(a) * 0.55 + r.range(-0.5, 0.5)]);
      const w = H * 0.085 * (1 - f * 0.45) * r.range(0.75, 1.3);
      L.card([Math.cos(a) * rad, y - w * 0.3, Math.sin(a) * rad], norm(cross(dir, [r.range(-1, 1), r.range(-0.4, 0.4), r.range(-1, 1)])), dir, w * 0.8, w, o.cell ?? LEAF.PINE, mulC(tint, 0.5 + 0.38 * f + r.range(-0.09, 0.14)), norm(out), 0.6);
    }
    // upright foliage so the crown keeps a full silhouette seen side-on
    const upright = [0, 4, 3][lod];
    const stacks = [0, 4, 3][lod];
    for (let t = 0; t < stacks; t++) {
      const f = t / stacks;
      const y = H * (0.16 + 0.76 * f);
      const w = R * 2 * (1 - f * 0.78) * (lod === 0 ? 0.72 : lod === 1 ? 1.0 : 1.2);
      for (let k = 0; k < upright; k++) {
        const a = (k / upright) * Math.PI + t * 0.9;
        // ragged tiers: no two the same width or height, so no tree reads as a cone
        L.card([r.range(-0.06, 0.06) * w, y + r.range(-0.05, 0.05) * H, r.range(-0.06, 0.06) * w], [Math.cos(a), 0, Math.sin(a)], [r.range(-0.07, 0.07), 1, r.range(-0.07, 0.07)], w * r.range(0.68, 1.18), (H * 1.5) / stacks * r.range(0.82, 1.12), o.cell ?? LEAF.PINE, mulC(tint, 0.55 + 0.4 * f), [-Math.sin(a) * 0.7, 0.45, Math.cos(a) * 0.7], 0.6);
      }
    }
  },

  // monkey-puzzle style: bare mast, candelabra of upswept boughs at the top
  araucaria(lod, mb, L, r, o) {
    const H = o.h || 22;
    const tint = rgbLin(o.leaf || 0x7fa070);
    if (lod < 2) bark(mb, 0x4d3b2d, curvedTrunk(r, H * 0.95, 0.3), H * 0.027, H * 0.006, lod === 0 ? 8 : 5);
    const whorls = [8, 6, 4][lod];
    for (let w = 0; w < whorls; w++) {
      const f = w / whorls;
      const y = H * (0.44 + 0.53 * f);
      const len = H * 0.22 * (1 - f * 0.6);
      const k_ = [7, 5, 4][lod];
      for (let k = 0; k < k_; k++) {
        const a = (k / k_) * TAU + w * 0.9;
        const dx = Math.cos(a), dz = Math.sin(a);
        const pts = [[0, y, 0], [dx * len * 0.5, y - len * 0.08, dz * len * 0.5], [dx * len * 0.86, y + len * 0.08, dz * len * 0.86], [dx * len, y + len * 0.38, dz * len]];
        if (lod < 2) bark(mb, 0x4d3b2d, pts, H * 0.007, H * 0.002, 4);
        const nc = [14, 6, 3][lod];
        for (let i = 0; i < nc; i++) {
          const u = 0.35 + (i / nc) * 0.65;
          const j = Math.min(2, Math.floor(u * 3)), v = u * 3 - j;
          const p = [lerp(pts[j][0], pts[j + 1][0], v), lerp(pts[j][1], pts[j + 1][1], v), lerp(pts[j][2], pts[j + 1][2], v)];
          const dir = norm([dx * 0.6 + r.range(-0.6, 0.6), r.range(0.1, 0.9), dz * 0.6 + r.range(-0.6, 0.6)]);
          const sz = H * [0.062, 0.1, 0.2][lod];
          L.card(p, norm(cross(dir, [0, 1, 0])), dir, sz, sz, LEAF.SMALL, mulC(tint, 0.75 + u * 0.35), norm([dx * 0.4, 0.8, dz * 0.4]), 0.8);
        }
      }
    }
  },

  // cypress: a tight column
  cypress(lod, mb, L, r, o) {
    const H = o.h || 13;
    const R = H * 0.085;
    const tint = rgbLin(o.leaf || 0x7d9c70);
    if (lod < 2) bark(mb, 0x4a3827, curvedTrunk(r, H * 0.7, 0.05), H * 0.018, H * 0.006, 5);
    const n = [260, 60, 10][lod];
    for (let i = 0; i < n; i++) {
      const f = (i + r()) / n;
      const y = H * (0.08 + 0.86 * f);
      const rr = R * Math.sin(Math.PI * Math.min(0.97, f * 0.85 + 0.1)) ** 0.8;
      const a = r() * TAU;
      const p = [Math.cos(a) * rr * 0.7, y, Math.sin(a) * rr * 0.7];
      const out = [Math.cos(a), 0.25, Math.sin(a)];
      const sz = H * [0.09, 0.15, 0.3][lod];
      L.card(p, [-Math.sin(a), 0, Math.cos(a)], norm([out[0] * 0.22, 1, out[2] * 0.22]), sz * 0.55, sz, LEAF.CYPRESS, mulC(tint, 0.7 + 0.4 * r()), norm(out), 0.35);
    }
  },

  // umbrella pine: a flat spreading roof on a tall bare stem
  umbrella(lod, mb, L, r, o) {
    const H = o.h || 13;
    const tint = rgbLin(o.leaf || 0x8fae78);
    const rx = H * 0.45;
    if (lod < 2) {
      bark(mb, 0x6a4630, curvedTrunk(r, H * 0.76, 0.9), H * 0.03, H * 0.016, lod === 0 ? 8 : 5);
      const nb = lod === 0 ? 8 : 4;
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * TAU;
        bark(mb, 0x6a4630, [[0, H * 0.66, 0], [Math.cos(a) * rx * 0.4, H * 0.8, Math.sin(a) * rx * 0.4], [Math.cos(a) * rx * 0.75, H * 0.86, Math.sin(a) * rx * 0.75]], H * 0.012, H * 0.003, 4);
      }
    }
    crownCards(L, r, { cy: H * 0.86, rx, ry: H * 0.13, n: [360, 90, 16][lod], size: H * [0.11, 0.19, 0.38][lod], cell: LEAF.SMALL, tint, shell: 0.3, up: 0.9 });
  },

  olive(lod, mb, L, r, o) {
    const H = o.h || 5.5;
    const tint = rgbLin(o.leaf || 0xc2d2bc);
    if (lod < 2) {
      for (let s = 0; s < 3; s++) {
        const a = r() * TAU;
        bark(mb, 0x6d604e, [[Math.cos(a) * 0.15, -0.2, Math.sin(a) * 0.15], [Math.cos(a + 1) * 0.35, H * 0.25, Math.sin(a + 1) * 0.35], [Math.cos(a + 2.3) * 0.8, H * 0.55, Math.sin(a + 2.3) * 0.8]], H * 0.05, H * 0.012, lod === 0 ? 6 : 4);
      }
    }
    crownCards(L, r, { cy: H * 0.68, rx: H * 0.55, ry: H * 0.34, n: [260, 70, 10][lod], size: H * [0.16, 0.3, 0.6][lod], cell: LEAF.SMALL, tint });
  },

  birch(lod, mb, L, r, o) {
    const H = o.h || 9;
    const tint = rgbLin(o.leaf || 0xd8d890);
    if (lod < 2) {
      bark(mb, 0xd8d2c4, curvedTrunk(r, H * 0.85, 0.3), H * 0.018, H * 0.006, 6);
      if (lod === 0) for (let i = 0; i < 9; i++) {
        const a = r() * TAU, y = H * r.range(0.35, 0.8);
        bark(mb, 0x8a8476, [[0, y, 0], [Math.cos(a) * H * 0.16, y + H * 0.12, Math.sin(a) * H * 0.16]], H * 0.006, H * 0.002, 3);
      }
    }
    crownCards(L, r, { cy: H * 0.66, rx: H * 0.22, ry: H * 0.33, n: [220, 55, 9][lod], size: H * [0.1, 0.18, 0.4][lod], cell: o.cell ?? LEAF.SMALL, tint, shell: 0.3 });
  },

  ginkgo(lod, mb, L, r, o) {
    SPECIES.broad(lod, mb, L, r, { h: 15, w: 9, trunk: 0.3, cell: LEAF.GINKGO, leaf: 0xd6e49a, n0: 360, ...o });
  },

  // willow: curtains of hanging strands
  willow(lod, mb, L, r, o) {
    const H = o.h || 10;
    const R = H * 0.5;
    const tint = rgbLin(o.leaf || 0xcfe6a0);
    if (lod < 2) {
      bark(mb, 0x5c4a34, curvedTrunk(r, H * 0.55, 0.7), H * 0.05, H * 0.03, lod === 0 ? 8 : 5);
      for (let i = 0; i < (lod === 0 ? 9 : 5); i++) {
        const a = (i / 9) * TAU + r();
        bark(mb, 0x5c4a34, [[0, H * 0.45, 0], [Math.cos(a) * R * 0.45, H * 0.85, Math.sin(a) * R * 0.45], [Math.cos(a) * R * 0.8, H * 0.8, Math.sin(a) * R * 0.8]], H * 0.018, H * 0.004, 4);
      }
    }
    // the curtains hang in separate falls from the limb ends, so the crown is
    // ragged and lobed, with daylight between, instead of one round mass
    const lobes = [];
    for (let k = 0; k < 10; k++) {
      const a = (k / 9) * TAU + r.range(-0.3, 0.3), f = k === 9 ? 0 : r.range(0.55, 0.92);
      lobes.push([Math.cos(a) * R * f, H * (k === 9 ? 0.97 : r.range(0.72, 0.9)), Math.sin(a) * R * f, r.range(0.7, 1.25), r.range(0.8, 1.15)]);
    }
    const n = [230, 70, 18][lod];
    for (let i = 0; i < n; i++) {
      const [lx, ly, lz, size, shade] = lobes[i % lobes.length];
      const a = r() * TAU, d = Math.sqrt(r()) * R * 0.27 * size;
      const x = lx + Math.cos(a) * d, z = lz + Math.sin(a) * d;
      const y = ly + H * 0.07 * (1 - (d * d) / (R * R * 0.12)) - r() * H * 0.07;
      const len = H * r.range(0.28, 0.72) * size;
      const w = H * [0.045, 0.09, 0.22][lod];
      const out = 1 + r.range(0.03, 0.14);
      const end = Math.max(H * 0.1, y - len);
      L.frond([[x, y, z], [x * out, lerp(y, end, 0.4), z * out], [x * out * 1.02, end, z * out * 1.02]], w, LEAF.VINE, mulC(tint, (0.62 + r() * 0.5) * shade), 0.1, 1.4);
    }
  },

  treefern(lod, mb, L, r, o) {
    const H = o.h || 6;
    const tint = rgbLin(o.leaf || 0xc2e890);
    const t = curvedTrunk(r, H, 0.4);
    if (lod < 2) {
      bark(mb, 0x4a3220, t, H * 0.045, H * 0.03, lod === 0 ? 9 : 5);
      if (lod === 0) for (let i = 0; i < 46; i++) {
        const u = r(), j = Math.min(5, Math.floor(u * 6)), v = u * 6 - j;
        const p = [lerp(t[j][0], t[j + 1][0], v), lerp(t[j][1], t[j + 1][1], v), lerp(t[j][2], t[j + 1][2], v)];
        const a = r() * TAU, rr = H * 0.045;
        bark(mb, 0x6b4a28, [[p[0] + Math.cos(a) * rr * 0.7, p[1], p[2] + Math.sin(a) * rr * 0.7], [p[0] + Math.cos(a) * rr * 1.6, p[1] + 0.2, p[2] + Math.sin(a) * rr * 1.6]], 0.07, 0.02, 4);
      }
    }
    const top = t[t.length - 1];
    const n = [17, 11, 7][lod];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.25, 0.25);
      const len = H * r.range(0.45, 0.68);
      const rise = r.range(0.1, 0.55);
      const pts = [];
      const seg = [7, 4, 3][lod];
      for (let s = 0; s <= seg; s++) {
        const u = s / seg;
        pts.push([top[0] + Math.cos(a) * len * u, top[1] + len * (rise * u * 2.0 - u * u * (rise + 0.75)), top[2] + Math.sin(a) * len * u]);
      }
      L.frond(pts, len * 0.44, LEAF.FERN, mulC(tint, r.range(0.75, 1.15)), 0.35, 1.0);
    }
    // a skirt of dead brown fronds
    if (lod === 0) for (let i = 0; i < 6; i++) {
      const a = r() * TAU;
      L.frond([[top[0], top[1] - 0.2, top[2]], [top[0] + Math.cos(a) * 0.8, top[1] - 1.0, top[2] + Math.sin(a) * 0.8], [top[0] + Math.cos(a) * 1.0, top[1] - 2.4, top[2] + Math.sin(a) * 1.0]], 0.7, LEAF.FERN, [1.1, 0.55, 0.22], 0.2, 0.6);
    }
  },

  cycad(lod, mb, L, r, o) {
    const H = o.h || 2.6;
    const tint = rgbLin(o.leaf || 0xaed080);
    if (lod < 2) {
      mb.set(M.BARK, 0x5a4024, 20);
      mb.lathe(0, 0, [[H * 0.17, -0.2], [H * 0.22, H * 0.14], [H * 0.2, H * 0.3], [H * 0.13, H * 0.46], [0.02, H * 0.5]], lod === 0 ? 12 : 7);
      if (lod === 0) for (let i = 0; i < 40; i++) {
        const a = i * 2.4, y = H * (0.04 + (i / 40) * 0.38);
        const rr = H * 0.2;
        mb.ellipsoid(Math.cos(a) * rr, y, Math.sin(a) * rr, H * 0.04, H * 0.025, H * 0.04, 5, 3);
      }
    }
    const n = [22, 13, 8][lod];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU * 1.07 + r.range(-0.2, 0.2);
      const len = H * r.range(0.62, 0.86);
      const rise = r.range(0.45, 1.05);
      const pts = [];
      const seg = [6, 4, 2][lod];
      for (let s = 0; s <= seg; s++) {
        const u = s / seg;
        pts.push([Math.cos(a) * len * u, H * 0.46 + len * (rise * u - u * u * 0.62), Math.sin(a) * len * u]);
      }
      L.frond(pts, len * 0.36, LEAF.CYCAD, mulC(tint, r.range(0.8, 1.15)), 0.5, 0.45);
    }
  },

  palm(lod, mb, L, r, o) {
    const H = o.h || 11;
    const tint = rgbLin(o.leaf || 0xc6d884);
    const t = curvedTrunk(r, H, 0.9, 8);
    if (lod < 2) {
      bark(mb, 0x7a5c3a, t, H * 0.027, H * 0.019, lod === 0 ? 9 : 5);
      if (lod === 0) for (let i = 0; i < 26; i++) {
        const u = i / 26, j = Math.min(7, Math.floor(u * 8)), v = u * 8 - j;
        const p = [lerp(t[j][0], t[j + 1][0], v), lerp(t[j][1], t[j + 1][1], v), lerp(t[j][2], t[j + 1][2], v)];
        mb.set(M.BARK, i % 2 ? 0x6a4e30 : 0x8a6a44, 0);
        mb.cyl(p[0], p[1], p[2], H * 0.033 * (1 - u * 0.3), H * 0.026 * (1 - u * 0.3), H * 0.022, 8, 0);
      }
    }
    const top = t[t.length - 1];
    if (lod === 0 && o.dates !== false) {
      mb.set(M.POTTERY, 0xb0641c);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.7;
        for (let q = 0; q < 9; q++) mb.ellipsoid(top[0] + Math.cos(a) * 0.4 + r.range(-0.15, 0.15), top[1] - 0.45 - r.range(0, 0.55), top[2] + Math.sin(a) * 0.4 + r.range(-0.15, 0.15), 0.09, 0.13, 0.09, 5, 3);
      }
    }
    const n = [19, 12, 8][lod];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.2, 0.2);
      const len = H * r.range(0.34, 0.44);
      const rise = r.range(0.05, 0.8);
      const pts = [];
      const seg = [8, 5, 3][lod];
      for (let s = 0; s <= seg; s++) {
        const u = s / seg;
        pts.push([top[0] + Math.cos(a) * len * u, top[1] + len * (rise * u * 1.4 - u * u * 0.95), top[2] + Math.sin(a) * len * u]);
      }
      L.frond(pts, len * 0.46, LEAF.PALM, mulC(tint, r.range(0.8, 1.12)), 0.3, 1.1);
    }
  },

  // giant old-growth: buttressed bole, heavy limbs, layered crown, moss and epiphytes
  giant(lod, mb, L, r, o) {
    const H = o.h || 42;
    const tint = rgbLin(o.leaf || 0xaecd8a);
    const barkC = 0x4b3b2a;
    if (lod < 2) {
      const t = curvedTrunk(r, H * 0.72, H * 0.025, 8);
      bark(mb, barkC, t, H * 0.043, H * 0.016, lod === 0 ? 14 : 7);
      const nr = lod === 0 ? 9 : 5;
      for (let i = 0; i < nr; i++) {
        const a = (i / nr) * TAU + r.range(-0.25, 0.25);
        const d = H * r.range(0.09, 0.17);
        bark(mb, barkC, [[0, H * r.range(0.08, 0.15), 0], [Math.cos(a) * d * 0.45, H * 0.025, Math.sin(a) * d * 0.45], [Math.cos(a) * d, -0.4, Math.sin(a) * d]], H * 0.022, H * 0.003, lod === 0 ? 6 : 4);
        if (lod === 0) bark(mb, 0x37501f, [[Math.cos(a) * d * 0.3, H * 0.05, Math.sin(a) * d * 0.3], [Math.cos(a) * d * 0.75, H * 0.012, Math.sin(a) * d * 0.75]], H * 0.012, H * 0.006, 5);
      }
      const nb = lod === 0 ? 12 : 6;
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * TAU * 1.6 + r.range(-0.3, 0.3);
        const y0 = H * (0.34 + (i / nb) * 0.38);
        const len = H * r.range(0.17, 0.3) * (1 - (i / nb) * 0.3);
        const e = [Math.cos(a) * len, y0 + len * r.range(0.2, 0.6), Math.sin(a) * len];
        bark(mb, barkC, [[0, y0, 0], [e[0] * 0.55, lerp(y0, e[1], 0.35), e[2] * 0.55], e], H * 0.014, H * 0.004, lod === 0 ? 7 : 4);
        crownCards(L, r, { cx: e[0], cy: e[1] + H * 0.035, cz: e[2], rx: H * 0.13, ry: H * 0.07, n: lod === 0 ? 85 : 20, size: H * (lod === 0 ? 0.05 : 0.095), cell: i % 3 ? LEAF.BROAD : LEAF.SMALL, tint, up: 0.8, sway: 0.7 });
        // hanging moss
        if (lod === 0) for (let k = 0; k < 7; k++) {
          const u = r.range(0.35, 1);
          const p = [e[0] * u, lerp(y0, e[1], u * u), e[2] * u];
          L.frond([p, [p[0], p[1] - H * 0.04, p[2]], [p[0] + r.range(-0.5, 0.5), p[1] - H * r.range(0.07, 0.13), p[2]]], H * 0.028, LEAF.MOSS, [0.8, 0.95, 0.6], 0, 1.2);
        }
      }
      crownCards(L, r, { cy: H * 0.83, rx: H * 0.2, ry: H * 0.15, n: lod === 0 ? 240 : 55, size: H * (lod === 0 ? 0.058 : 0.11), cell: LEAF.BROAD, tint, up: 0.6 });
    } else {
      crownCards(L, r, { cy: H * 0.72, rx: H * 0.25, ry: H * 0.24, n: 22, size: H * 0.2, cell: LEAF.BROAD, tint, shell: 0.3 });
      bark(mb, barkC, [[0, -1, 0], [0, H * 0.6, 0]], H * 0.04, H * 0.02, 5);
    }
  },

  // dead snag
  snag(lod, mb, L, r, o) {
    const H = o.h || 8;
    if (lod > 1) { bark(mb, 0x6a5e50, [[0, 0, 0], [0, H, 0]], H * 0.03, H * 0.008, 4); return; }
    bark(mb, 0x6a5e50, curvedTrunk(r, H, 0.4), H * 0.038, H * 0.008, 7);
    for (let i = 0; i < (lod === 0 ? 8 : 4); i++) {
      const a = r() * TAU, y = H * r.range(0.4, 0.9), len = H * r.range(0.12, 0.3);
      bark(mb, 0x6a5e50, [[0, y, 0], [Math.cos(a) * len * 0.6, y + len * 0.3, Math.sin(a) * len * 0.6], [Math.cos(a) * len, y + len * 0.8, Math.sin(a) * len]], H * 0.012, 0.02, 4);
    }
  },

  shrub(lod, mb, L, r, o) {
    const H = o.h || 1.6;
    const tint = rgbLin(o.leaf || 0xb8cc88);
    if (lod === 0) for (let i = 0; i < 5; i++) {
      const a = r() * TAU;
      bark(mb, 0x55422e, [[0, -0.1, 0], [Math.cos(a) * H * 0.35, H * r.range(0.4, 0.75), Math.sin(a) * H * 0.35]], H * 0.025, H * 0.008, 4);
    }
    crownCards(L, r, { cy: H * 0.55, rx: H * 0.62, ry: H * 0.46, n: [90, 28, 6][lod], size: H * [0.3, 0.52, 1.0][lod], cell: o.cell ?? LEAF.SMALL, tint, shell: 0.3, up: 0.6, sway: 0.5 });
  },

  // clump of blades: reeds, horsetails, papyrus
  clump(lod, mb, L, r, o) {
    const H = o.h || 2.2;
    const tint = rgbLin(o.leaf || 0xdadc9c);
    const n = [11, 5, 2][lod];
    const spread = o.spread || H * 0.35;
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, rr = Math.sqrt(r()) * spread;
      const base = [Math.cos(a) * rr, -0.15, Math.sin(a) * rr];
      const ang = r() * TAU;
      const lean = [r.range(-0.12, 0.12), 1, r.range(-0.12, 0.12)];
      const h = H * r.range(0.7, 1.15);
      L.card(base, [Math.cos(ang), 0, Math.sin(ang)], norm(lean), h * (o.aspect || 0.55) * (lod === 2 ? 1.5 : 1), h, o.cell ?? LEAF.REED, mulC(tint, r.range(0.8, 1.15)), norm([-Math.sin(ang) * 0.4, 0.75, Math.cos(ang) * 0.4]), 0.9);
    }
    if (o.heads && lod === 0) {
      mb.set(M.TIMBER, 0x5b3a1c);
      for (let i = 0; i < 9; i++) {
        const a = r() * TAU, rr = Math.sqrt(r()) * spread;
        const x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = H * r.range(0.7, 1.05);
        mb.cyl(x, 0, z, 0.012, 0.008, y, 4, 0);
        mb.ellipsoid(x, y, z, 0.045, 0.16, 0.045, 6, 4);
      }
    }
  },

  ferns(lod, mb, L, r, o) {
    const H = o.h || 1.1;
    const tint = rgbLin(o.leaf || 0xbce088);
    const n = [11, 6, 4][lod];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r.range(-0.3, 0.3);
      const len = H * r.range(0.9, 1.35);
      const pts = [];
      const seg = [5, 3, 2][lod];
      for (let s = 0; s <= seg; s++) {
        const u = s / seg;
        pts.push([Math.cos(a) * len * u * 0.9, len * (u * 1.15 - u * u * 0.85), Math.sin(a) * len * u * 0.9]);
      }
      L.frond(pts, len * 0.5, o.cell ?? LEAF.FERN, mulC(tint, r.range(0.75, 1.15)), 0.35, 0.6);
    }
  },

  // a 3 m run of vineyard on its trellis (aligned along local x)
  vine(lod, mb, L, r, o) {
    const tint = rgbLin(o.leaf || 0xc4d884);
    if (lod < 2) {
      mb.set(M.TIMBER, 0x6b4f30);
      mb.box(-1.5, 0, 0, 0.09, 1.55, 0.09, 63);
      mb.box(1.5, 0, 0, 0.09, 1.55, 0.09, 63);
      mb.beam([-1.5, 1.25, 0], [1.5, 1.25, 0], 0.04);
      for (let i = -1; i <= 1; i++) bark(mb, 0x4d3822, [[i, 0, 0], [i + 0.1, 0.6, 0.04], [i - 0.05, 1.15, 0]], 0.07, 0.03, 5);
      if (lod === 0) {
        mb.set(M.POTTERY, 0x3a1a4a);
        for (let g = 0; g < 7; g++) {
          const x = r.range(-1.3, 1.3), y = r.range(0.7, 1.05), z = r.range(-0.2, 0.2);
          for (let q = 0; q < 8; q++) mb.ellipsoid(x + r.range(-0.05, 0.05), y - q * 0.022, z + r.range(-0.05, 0.05), 0.032, 0.032, 0.032, 5, 3);
        }
      }
    }
    const n = [46, 14, 4][lod];
    for (let i = 0; i < n; i++) {
      const x = -1.45 + ((i + r()) / n) * 2.9;
      const dir = norm([r.range(-0.5, 0.5), r.range(-0.2, 1), r.range(-0.8, 0.8)]);
      const sz = [0.5, 0.8, 1.35][lod];
      L.card([x, r.range(0.85, 1.35), r.range(-0.18, 0.18)], norm(cross(dir, [0, 1, 0])), dir, sz, sz, LEAF.BROAD, mulC(tint, r.range(0.8, 1.15)), norm([0, 0.8, r.range(-0.8, 0.8)]), 0.35);
    }
  },

  // standing crop: a patch of barley / wheat about 2 m across
  crop(lod, mb, L, r, o) {
    const H = o.h || 1.0;
    const tint = rgbLin(o.leaf || 0xffe6a0);
    const n = [16, 8, 3][lod];
    for (let i = 0; i < n; i++) {
      const x = r.range(-1, 1), z = r.range(-1, 1), ang = r() * Math.PI;
      L.card([x, -0.05, z], [Math.cos(ang), 0, Math.sin(ang)], norm([r.range(-0.1, 0.1), 1, r.range(-0.1, 0.1)]), H * (lod === 2 ? 1.5 : 0.9), H * r.range(0.85, 1.1), LEAF.GRAIN, mulC(tint, r.range(0.85, 1.12)), [0.2, 0.92, 0.3], 0.9);
    }
  },

  flowers(lod, mb, L, r, o) {
    const H = o.h || 0.5;
    const tint = rgbLin(o.leaf || 0xffffff);
    const n = [8, 4, 2][lod];
    for (let i = 0; i < n; i++) {
      const x = r.range(-0.7, 0.7), z = r.range(-0.7, 0.7), ang = r() * Math.PI;
      L.card([x, -0.05, z], [Math.cos(ang), 0, Math.sin(ang)], [0, 1, 0], H * 1.1, H * r.range(0.8, 1.2), LEAF.FLOWER, tint, [0.2, 0.92, 0.3], 0.9);
    }
  },

  lily(lod, mb, L, r, o) {
    const tint = rgbLin(o.leaf || 0xb0d080);
    const n = [14, 7, 3][lod];
    for (let i = 0; i < n; i++) L.flat([r.range(-2.2, 2.2), 0.04 + i * 0.001, r.range(-2.2, 2.2)], r.range(0.45, 0.95) * (lod === 2 ? 1.8 : 1), r() * TAU, LEAF.LILY, mulC(tint, r.range(0.8, 1.15)));
    if (lod === 0) {
      mb.set(M.PLAIN, 0xf4d6e4);
      for (let i = 0; i < 4; i++) {
        const x = r.range(-1.8, 1.8), z = r.range(-1.8, 1.8);
        for (let p = 0; p < 7; p++) {
          const a = (p / 7) * TAU;
          mb.tri([x, 0.07, z], [x + Math.cos(a - 0.35) * 0.15, 0.14, z + Math.sin(a - 0.35) * 0.15], [x + Math.cos(a) * 0.2, 0.2, z + Math.sin(a) * 0.2]);
          mb.tri([x, 0.07, z], [x + Math.cos(a) * 0.2, 0.2, z + Math.sin(a) * 0.2], [x + Math.cos(a + 0.35) * 0.15, 0.14, z + Math.sin(a + 0.35) * 0.15]);
        }
      }
    }
  },
};

const geoCache = new Map();
function speciesGeometry(type, variant, opts) {
  const key = `${type}|${variant}|${JSON.stringify(opts)}`;
  let g = geoCache.get(key);
  if (g) return g;
  g = [];
  for (let lod = 0; lod < 3; lod++) {
    const mb = new MB(4096);
    const L = new LeafGeo();
    SPECIES[type](lod, mb, L, rng(1234 + variant * 977 + type.length * 31), opts);
    g.push({ bark: mb.geometry(), leaves: L.v ? L.geometry() : null });
  }
  geoCache.set(key, g);
  return g;
}

// distance bands by plant size
const BANDS = {
  tree: [[0, 0, 62, 80], [62, 80, 300, 380], [300, 380, 1e8, 1e8]],
  giant: [[0, 0, 130, 160], [130, 160, 520, 640], [520, 640, 1e8, 1e8]],
  mid: [[0, 0, 40, 55], [40, 55, 190, 240], [190, 240, 1300, 1500]],
  small: [[0, 0, 28, 38], [28, 38, 110, 140], [140, 150, 420, 500]],
};
const BAND_OF = { shrub: 'mid', clump: 'small', ferns: 'small', crop: 'mid', flowers: 'small', lily: 'mid', vine: 'mid', cycad: 'mid', giant: 'giant' };

export class Flora {
  constructor(S) {
    this.S = S;
    this.sets = new Map();
    this.barkMats = new Map();
    this.uid = 0;
  }
  // kind: unique name; type: species; opts: shape / colour; variants: distinct individuals
  define(name, type, opts = {}, { variants = 3, snow = 0, glow = null, band = null, cast = true, recolor = 0 } = {}) {
    const S = this.S;
    const bandName = band || BAND_OF[type] || 'tree';
    const bands = BANDS[bandName];
    // small plants throw no shadows worth a draw call and vanish in reflections
    const casts = bandName === 'small' ? 0 : bandName === 'mid' ? 1 : 2;
    const reflects = bandName !== 'small';
    const list = [];
    for (let v = 0; v < variants; v++) {
      const geo = speciesGeometry(type, v, opts);
      const lods = [];
      for (let l = 0; l < 3; l++) {
        const range = bands[l];
        const far = l === 2;
        if (geo[l].bark.getAttribute('position') && geo[l].bark.getAttribute('position').count) {
          lods.push({
            geometry: geo[l].bark,
            material: (u) => archMaterial(S.i, 0, 'instanced', { key: `fl-${name}-${v}-${l}`, camLocal: S.camLocal, lodRange: u }),
            range,
            far,
            cast: cast && l < casts,
            bake: l === 2 && cast,
            refl: l > 0 && reflects,
          });
        }
        if (geo[l].leaves) {
          lods.push({
            geometry: geo[l].leaves,
            material: (u) => leafMaterial(S, name, u, { snow, glow, recolor }),
            range,
            far,
            cast: cast && l < casts,
            bake: l === 2 && cast,
            refl: l > 0 && reflects,
          });
        }
      }
      const set = S.instances({ name: `${name}-${v}`, cell: l_cell(band || BAND_OF[type] || 'tree'), lods });
      list.push(set);
    }
    this.sets.set(name, list);
    return this;
  }
  // place one plant at ground level (or at y)
  add(name, x, z, scale = 1, yaw = null, y = null, sy = 1) {
    const list = this.sets.get(name);
    const r = this.S.rand;
    const set = list[r.int(0, list.length - 1)];
    set.add(x, y ?? this.S.ground.height(x, z), z, yaw ?? r() * TAU, scale, sy);
    return this;
  }
  // rejection scatter: where(x,z) returns probability 0..1
  scatter(name, count, where, { min = 0.8, max = 1.25, radius = 985, mask = 0xff, bounds = null, tries = 6, y = null } = {}) {
    const r = this.S.rand;
    const g = this.S.ground;
    let placed = 0;
    for (let i = 0; i < count * tries && placed < count; i++) {
      let x, z;
      if (bounds) {
        x = r.range(bounds[0], bounds[2]);
        z = r.range(bounds[1], bounds[3]);
      } else {
        const a = r() * TAU, d = Math.sqrt(r()) * radius;
        x = Math.cos(a) * d;
        z = Math.sin(a) * d;
      }
      if (x * x + z * z > radius * radius) continue;
      if (mask && !g.free(x, z, mask)) continue;
      // nothing taller than a shrub roots on a cliff face
      if (!y) {
        const h = g.height(x, z);
        if (Math.max(Math.abs(g.height(x + 1.6, z) - h), Math.abs(g.height(x - 1.6, z) - h), Math.abs(g.height(x, z + 1.6) - h), Math.abs(g.height(x, z - 1.6) - h)) > 2.1) continue;
      }
      const p = where ? where(x, z) : 1;
      if (p <= 0 || r() > p) continue;
      this.add(name, x, z, r.range(min, max), null, y ? y(x, z) : null, r.range(0.9, 1.12));
      placed++;
    }
    return placed;
  }
}
function l_cell(band) {
  return band === 'small' ? 200 : band === 'mid' ? 240 : band === 'giant' ? 420 : 250;
}

// ── ground cover ring ─────────────────────────────────────────────────────
const COVER_VS = /* glsl */ `
uniform float uTime;
uniform vec3 uCamLocal;
uniform sampler2D uHeightMap;
uniform sampler2D uCoverMap;
uniform vec4 uRing;           // cell size, grid side, fade-in start, fade-out end
uniform vec4 uType[8];        // atlas cell, width, height, sway
uniform vec3 uTint[8];
out vec3 vWorld;
out vec2 vUv;
out vec3 vTint;
out vec3 vN;
out float vH;
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
void main(){
  float cs = uRing.x, N = uRing.y;
  vec2 grid = vec2(mod(float(gl_InstanceID), N), floor(float(gl_InstanceID)/N));
  vec2 base = floor(uCamLocal.xz/cs) - floor(N*0.5);
  vec2 cell = base + grid;
  float r0 = h12(cell), r1 = h12(cell + 17.3), r2 = h12(cell + 71.7), r3 = h12(cell + 5.1);
  vec2 wxz = (cell + vec2(r0, r1))*cs;
  vec2 uv = wxz/2048.0 + 0.5;
  vec4 cov = texture(uCoverMap, uv + (vec2(r2, r3) - 0.5)*0.0022);
  float y = texture(uHeightMap, ((wxz + 1024.0)*0.5 + 0.5)/1025.0).r;
  float d = distance(vec3(wxz.x, y, wxz.y), uCamLocal);
  float fade = (1.0 - smoothstep(uRing.w*0.68, uRing.w, d))*(uRing.z > 0.0 ? smoothstep(uRing.z*0.7, uRing.z*1.15, d) : 1.0);
  int ty = int(cov.g*255.0/32.0 + 0.5);
  vec4 T = uType[ty];
  float hs = (0.5 + cov.b)*(0.7 + 0.6*r2)*fade;
  if(r3 > cov.r || fade <= 0.01 || length(wxz) > 996.0){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float ang = r1*6.2831 + float(int(position.z))*1.0472;
  vec2 dir = vec2(cos(ang), sin(ang));
  float w = T.y*(0.55 + 0.9*r0*r0)*(uRing.x > 1.5 ? 1.9 : 1.0);
  float h = T.z*hs*(0.65 + 0.7*r1)*(uRing.x > 1.5 ? 1.15 : 1.0);
  float flatness = clamp(w/max(h, 0.01) - 1.0, 0.0, 1.5);
  vec2 lean = vec2(-dir.y, dir.x)*position.y*h*((r2 - 0.5)*0.9 + flatness*1.1);
  vec3 p = vec3(wxz.x + dir.x*position.x*w + lean.x, y - 0.04 + position.y*h, wxz.y + dir.y*position.x*w + lean.y);
  // wind rolls across the meadow in visible waves
  float wave = sin(uTime*1.9 - wxz.x*0.19 - wxz.y*0.12) + 0.5*sin(uTime*3.3 - wxz.x*0.47 + r0*6.0);
  p.xz += vec2(0.8, 0.45)*wave*position.y*position.y*h*0.12*T.w;
  float c = mod(T.x, 4.0), rw = floor(T.x/4.0);
  vUv = vec2((c + 0.004 + (position.x + 0.5)*0.992)/4.0, (rw + 0.996 - position.y*0.992)/4.0);
  vTint = uTint[ty]*(0.75 + 0.5*cov.a)*(0.85 + 0.3*r0);
  vN = normalize(mat3(modelMatrix)*vec3(-dir.y*0.35, 1.0, dir.x*0.35));
  vH = position.y;
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix*viewMatrix*wp;
}
`;
const COVER_FS = /* glsl */ `
${GLSL_FRAG_HEADER}
uniform sampler2D uLeaf;
uniform float uSnow;
in vec3 vWorld;
in vec2 vUv;
in vec3 vTint;
in vec3 vN;
in float vH;
layout(location=0) out vec4 outColor;
void main(){
  if(vWorld.y < uClipY) discard;
  vec4 t = texture(uLeaf, vUv, -0.5);
  float a = clamp((t.a - 0.40)/max(fwidth(t.a), 0.05) + 0.5, 0.0, 1.0);
  if(a < 0.02) discard;
  Surf su = newSurf();
  su.albedo = mix(t.rgb*vTint, vec3(0.8, 0.83, 0.9), uSnow*smoothstep(0.55, 1.0, vH + t.r));
  su.rough = 0.8; su.spec = 0.25;
  su.n = normalize(vN); su.ng = su.n;
  su.trans = 0.38;
  su.spec = 0.12;
  su.ao = 0.4 + 0.6*vH;
  vec3 col = shadeSurface(su, vWorld);
  col = applyAtmosphere(col, vWorld);
  outColor = vec4(col, a);
}
`;

const COVER_RES = 512;

// types: [{ cell, width, height, color, sway }] (max 8)
// fn(x, z) → [density 0..1, type index, height 0..1, tint 0..1] or null
export function groundCover(S, types, fn, { snow = 0 } = {}) {
  const data = new Uint8Array(COVER_RES * COVER_RES * 4);
  const cs = 2048 / COVER_RES;
  for (let j = 0; j < COVER_RES; j++) {
    const z = -1024 + (j + 0.5) * cs;
    for (let i = 0; i < COVER_RES; i++) {
      const x = -1024 + (i + 0.5) * cs;
      if (x * x + z * z > 996 * 996) continue;
      const v = fn(x, z);
      if (!v) continue;
      const o = (j * COVER_RES + i) * 4;
      data[o] = Math.round(clamp(v[0], 0, 1) * 255);
      data[o + 1] = v[1] * 32;
      data[o + 2] = Math.round(clamp(v[2] ?? 0.5, 0, 1) * 255);
      data[o + 3] = Math.round(clamp(v[3] ?? 0.5, 0, 1) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, COVER_RES, COVER_RES, THREE.RGBAFormat);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;

  const uType = Array.from({ length: 8 }, (_, i) => {
    const t = types[i] || types[0];
    return new THREE.Vector4(t.cell, t.width, t.height, t.sway ?? 1);
  });
  const uTint = Array.from({ length: 8 }, (_, i) => new THREE.Color((types[i] || types[0]).color));

  // three blades-of-quads crossed at 60°
  const pos = [];
  const idx = [];
  for (let q = 0; q < 3; q++) {
    const b = pos.length / 3;
    pos.push(-0.5, 0, q, 0.5, 0, q, 0.5, 1, q, -0.5, 1, q);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const rings = [
    { cell: 0.55, side: 200, fin: 0, fout: 52 },
    { cell: 1.9, side: 190, fin: 46, fout: 175 },
  ];
  const meshes = [];
  for (const ring of rings) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.instanceCount = ring.side * ring.side;
    g.boundingBox = S.box.clone();
    const mat = material(S.i, {
      vertex: COVER_VS,
      fragment: COVER_FS,
      uniforms: {
        uCamLocal: S.camLocal,
        uCoverMap: { value: tex },
        uRing: { value: new THREE.Vector4(ring.cell, ring.side, ring.fin, ring.fout) },
        uType: { value: uType },
        uTint: { value: uTint },
        uLeaf: { value: S.leafAtlas },
        uSnow: { value: snow },
      },
      side: THREE.DoubleSide,
      alphaToCoverage: true,
      name: 'cover',
    });
    const mesh = new THREE.Mesh(g, mat);
    S.add(mesh, { box: S.box, cast: false, refl: false, bake: false });
    meshes.push(mesh);
  }
  // the ring costs nothing when the camera is high above it
  S.animate((t, cam) => {
    const h = cam.y - S.ground.height(cam.x, cam.z);
    const inside = cam.x * cam.x + cam.z * cam.z < 1200 * 1200;
    meshes[0].geometry.instanceCount = inside && h < 60 && h > -5 ? rings[0].side * rings[0].side : 0;
    meshes[1].geometry.instanceCount = inside && h < 190 && h > -5 ? rings[1].side * rings[1].side : 0;
  });
  return tex;
}
