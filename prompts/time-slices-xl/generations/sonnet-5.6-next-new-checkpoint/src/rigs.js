// ───────────────────────────────────────────────────────────────────────────
// Articulated people and animals. A model is lofted around a small skeleton;
// every joint is posed in the vertex shader from a gait phase. Walkers read
// their route from a path texture, so legs advance exactly with distance.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_FRAG_HEADER, GLSL_DITHER } from './glsl.js';
import { material, ctx } from './gfx.js';
import { GLSL_PATH } from './paths.js';
import { rng, TAU, clamp, lerp } from './util.js';

export const SKIN = 0, CLOTH = 1, FUR = 2, SCALE = 3, FEATHER = 4, GLOSS = 5, GLOW = 6, MEMBRANE = 7, HIDE = 8, HORN = 9;
const MAXB = 20;

// ── geometry builder ──────────────────────────────────────────────────────
export class Body {
  constructor() {
    this.bones = [];
    this.p = [];
    this.n = [];
    this.c = [];
    this.b = []; // bone0, bone1, weight, kind
    this.s = []; // palette slot
    this.i = [];
    this.v = 0;
    this._bone = [0, 0, 0];
    this._col = [1, 1, 1];
    this._slot = 0;
    this._kind = 0;
    this.detail = 1;
    this.sub = 1; // ring subdivisions for lofts
  }
  joint(pivot, parent = -1) {
    this.bones.push({ pivot, parent });
    return this.bones.length - 1;
  }
  bone(a, b = a, w = 0) {
    this._bone = [a, b, w];
    return this;
  }
  paint(color, kind = SKIN, slot = 0) {
    const c = color instanceof THREE.Color ? color : new THREE.Color(color);
    this._col = [c.r, c.g, c.b];
    this._kind = kind;
    this._slot = slot;
    return this;
  }
  vert(x, y, z, nx, ny, nz, b0 = this._bone[0], b1 = this._bone[1], w = this._bone[2], col = this._col) {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(col[0], col[1], col[2]);
    this.b.push(b0, b1, w, this._kind);
    this.s.push(this._slot);
    return this.v++;
  }
  tri(a, b, c) {
    this.i.push(a, b, c);
  }
  // loft of elliptical rings: rings = [{p:[x,y,z], ry, rz, b, b2, w, col}]
  loft(rings, seg = 8, capStart = true, capEnd = true) {
    if (this.sub > 1 && rings.length > 2) rings = this.refine(rings, this.sub);
    const n = rings.length;
    const ids = [];
    const T = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const r = rings[i];
      const a = rings[Math.max(0, i - 1)].p, b = rings[Math.min(n - 1, i + 1)].p;
      const run = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 1e-3);
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      // how fast the section swells or narrows here, to lean the normals
      const rp = rings[Math.max(0, i - 1)], rq = rings[Math.min(n - 1, i + 1)];
      const taper = clamp((rq.ry + rq.rz - rp.ry - rp.rz) / 2 / run, -1.2, 1.2);
      // keep the cross-section's "side" axis close to +z
      V.set(0, 0, 1);
      if (Math.abs(T.z) > 0.92) V.set(1, 0, 0);
      U.crossVectors(V, T).normalize();
      V.crossVectors(T, U).normalize();
      const row = [];
      for (let s = 0; s < seg; s++) {
        const t = (s / seg) * TAU;
        const cs = Math.cos(t), sn = Math.sin(t);
        const x = r.p[0] + U.x * cs * r.ry + V.x * sn * r.rz;
        const y = r.p[1] + U.y * cs * r.ry + V.y * sn * r.rz;
        const z = r.p[2] + U.z * cs * r.ry + V.z * sn * r.rz;
        let nx = U.x * cs / Math.max(r.ry, 1e-3) + V.x * sn / Math.max(r.rz, 1e-3);
        let ny = U.y * cs / Math.max(r.ry, 1e-3) + V.y * sn / Math.max(r.rz, 1e-3);
        let nz = U.z * cs / Math.max(r.ry, 1e-3) + V.z * sn / Math.max(r.rz, 1e-3);
        let l = Math.hypot(nx, ny, nz) || 1;
        nx = nx / l - T.x * taper;
        ny = ny / l - T.y * taper;
        nz = nz / l - T.z * taper;
        l = Math.hypot(nx, ny, nz) || 1;
        row.push(this.vert(x, y, z, nx / l, ny / l, nz / l, r.b ?? this._bone[0], r.b2 ?? r.b ?? this._bone[1], r.w ?? 0, r.col || this._col));
      }
      ids.push(row);
    }
    for (let i = 0; i < n - 1; i++)
      for (let s = 0; s < seg; s++) {
        const a = ids[i][s], b = ids[i][(s + 1) % seg], c = ids[i + 1][(s + 1) % seg], d = ids[i + 1][s];
        this.i.push(a, b, c, a, c, d);
      }
    const cap = (i, dirSign) => {
      const r = rings[i];
      const o = rings[i === 0 ? 1 : n - 2].p;
      T.set(r.p[0] - o[0], r.p[1] - o[1], r.p[2] - o[2]).normalize();
      const rad = Math.min(r.ry, r.rz) * 0.6;
      const c = this.vert(r.p[0] + T.x * rad, r.p[1] + T.y * rad, r.p[2] + T.z * rad, T.x, T.y, T.z, r.b ?? this._bone[0], r.b2 ?? r.b ?? this._bone[1], r.w ?? 0, r.col || this._col);
      for (let s = 0; s < seg; s++) {
        const a = ids[i][s], b = ids[i][(s + 1) % seg];
        if (dirSign < 0) this.i.push(c, b, a);
        else this.i.push(c, a, b);
      }
    };
    if (capStart) cap(0, -1);
    if (capEnd) cap(n - 1, 1);
    return this;
  }
  // Catmull-Rom between the authored rings, blending bone weights across them
  refine(rings, steps) {
    const n = rings.length;
    const weights = (r) => {
      const b0 = r.b ?? this._bone[0], b1 = r.b2 ?? r.b ?? this._bone[1], w = r.w ?? 0;
      const m = new Map();
      m.set(b0, 1 - w);
      m.set(b1, (m.get(b1) || 0) + w);
      return m;
    };
    const cr = (p0, p1, p2, p3, t) => p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    const out = [rings[0]];
    for (let i = 0; i < n - 1; i++) {
      const r0 = rings[Math.max(i - 1, 0)], r1 = rings[i], r2 = rings[i + 1], r3 = rings[Math.min(i + 2, n - 1)];
      const skinned = r1.b !== undefined || r2.b !== undefined;
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        if (k === steps) {
          out.push(r2);
          break;
        }
        const ring = {
          p: [0, 1, 2].map((c) => cr(r0.p[c], r1.p[c], r2.p[c], r3.p[c], t)),
          ry: Math.max(0.004, cr(r0.ry, r1.ry, r2.ry, r3.ry, t)),
          rz: Math.max(0.004, cr(r0.rz, r1.rz, r2.rz, r3.rz, t)),
          col: t < 0.5 ? r1.col : r2.col,
        };
        if (skinned) {
          const a = weights(r1), b = weights(r2);
          const mix = new Map();
          for (const [key, v] of a) mix.set(key, (mix.get(key) || 0) + v * (1 - t));
          for (const [key, v] of b) mix.set(key, (mix.get(key) || 0) + v * t);
          const top = [...mix].sort((x, y) => y[1] - x[1]).slice(0, 2);
          const total = top.reduce((sum, e) => sum + e[1], 0) || 1;
          ring.b = top[0][0];
          ring.b2 = top[1] ? top[1][0] : top[0][0];
          ring.w = top[1] ? top[1][1] / total : 0;
        } else ring.w = lerp(r1.w ?? 0, r2.w ?? 0, t);
        out.push(ring);
      }
    }
    return out;
  }
  // tapered limb from a to b
  limb(a, b, r0, r1, seg = 6, squash = 1, mid = null) {
    const m = mid || [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    return this.loft([
      { p: a, ry: r0, rz: r0 * squash },
      { p: m, ry: (r0 + r1) / 2 * 1.04, rz: (r0 + r1) / 2 * squash * 1.04 },
      { p: b, ry: r1, rz: r1 * squash },
    ], seg);
  }
  ball(c, rx, ry, rz, ws = 8, hs = 6) {
    const ids = [];
    for (let j = 0; j <= hs; j++) {
      const phi = (j / hs) * Math.PI;
      const row = [];
      for (let i = 0; i <= ws; i++) {
        const th = (i / ws) * TAU;
        const nx = Math.sin(phi) * Math.cos(th), ny = Math.cos(phi), nz = Math.sin(phi) * Math.sin(th);
        row.push(this.vert(c[0] + nx * rx, c[1] + ny * ry, c[2] + nz * rz, nx, ny, nz));
      }
      ids.push(row);
    }
    for (let j = 0; j < hs; j++)
      for (let i = 0; i < ws; i++) {
        const a = ids[j][i], b = ids[j][i + 1], c2 = ids[j + 1][i + 1], d = ids[j + 1][i];
        this.i.push(a, b, c2, a, c2, d);
      }
    return this;
  }
  box(c, w, h, d) {
    const x0 = c[0] - w / 2, x1 = c[0] + w / 2, y0 = c[1] - h / 2, y1 = c[1] + h / 2, z0 = c[2] - d / 2, z1 = c[2] + d / 2;
    const f = (a, b, cc, dd, n) => {
      const i0 = this.vert(...a, ...n), i1 = this.vert(...b, ...n), i2 = this.vert(...cc, ...n), i3 = this.vert(...dd, ...n);
      this.i.push(i0, i1, i2, i0, i2, i3);
    };
    f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    return this;
  }
  // thin double-sided sheet through a list of points (fan)
  sheet(pts, bones) {
    const a = new THREE.Vector3(...pts[0]);
    const n = new THREE.Vector3(...pts[1]).sub(a).cross(new THREE.Vector3(...pts[2]).sub(a)).normalize();
    const ids = pts.map((p, k) => {
      const bn = bones ? bones[k] : null;
      return this.vert(p[0], p[1], p[2], n.x, n.y, n.z, bn ? bn[0] : this._bone[0], bn ? bn[1] : this._bone[1], bn ? bn[2] : this._bone[2]);
    });
    for (let k = 1; k < ids.length - 1; k++) this.i.push(ids[0], ids[k], ids[k + 1]);
    return this;
  }
  cone(base, tip, r, seg = 5) {
    return this.loft([{ p: base, ry: r, rz: r }, { p: tip, ry: 0.004, rz: 0.004 }], seg, true, false);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.b, 4));
    g.setAttribute('aSlot', new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.v > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingBox();
    return g;
  }
}

// ── shaders ───────────────────────────────────────────────────────────────
const VS = /* glsl */ `
uniform float uTime;
uniform vec3 uCamLocal;
uniform float uBake;
uniform vec4 uLodRange;
uniform vec4 uPiv[${MAXB}];     // pivot xyz, parent
uniform vec4 uAng[${MAXB}];     // bias, amp, phase, axis (+10: one-sided)
uniform vec4 uAng2[${MAXB}];    // 2nd harmonic amp, phase, slow amp, slow rate
uniform vec4 uRoot;             // bob, bob phase, stride (m), rate (cycles/s)
uniform vec4 uRoot2;            // height offset, roll, pitch, head-look amp
uniform vec3 uPal[24];          // 0-7 primary, 8-15 secondary, 16-19 skin, 20-23 hair
uniform float uAdapt;           // adaptive cloth: waves of colour travel up the body
in vec3 aColor;
in vec4 aBone;
in float aSlot;
#ifdef PATHED
in vec4 iPath;     // row, start s, speed, lateral
in vec4 iVar;      // scale, flags, tint, seed
uniform float uSignalMode;
${GLSL_PATH}
#else
in vec4 iPos;
in vec4 iScl;
#endif
out vec3 vWorld;
out vec3 vObj;
out vec3 vN;
out vec3 vColor;
flat out int vKind;
out float vFade;
out float vSeed;

void spin(inout vec3 p, inout vec3 n, vec3 piv, float a, int axis){
  float c = cos(a), s = sin(a);
  vec3 d = p - piv;
  if(axis == 0){ d.xy = vec2(c*d.x - s*d.y, s*d.x + c*d.y); n.xy = vec2(c*n.x - s*n.y, s*n.x + c*n.y); }
  else if(axis == 1){ d.yz = vec2(c*d.y - s*d.z, s*d.y + c*d.z); n.yz = vec2(c*n.y - s*n.z, s*n.y + c*n.z); }
  else { d.xz = vec2(c*d.x - s*d.z, s*d.x + c*d.z); n.xz = vec2(c*n.x - s*n.z, s*n.x + c*n.z); }
  p = piv + d;
}
void pose(inout vec3 p, inout vec3 n, int b, float cyc, float seed){
  for(int k=0;k<5;k++){
    if(b < 0) break;
    vec4 A = uAng[b], B = uAng2[b], P = uPiv[b];
    int ax = int(A.w + 0.5);
    float w = sin(6.2831853*(cyc + A.z));
    if(ax >= 10){ ax -= 10; w = max(w, 0.0); }
    float ang = A.x + A.y*w + B.x*sin(12.566371*(cyc + B.y)) + B.z*sin(uTime*B.w + seed*37.0 + float(b));
    if(abs(ang) > 1e-4) spin(p, n, P.xyz, ang, ax);
    b = int(floor(P.w + 0.5));
  }
}

void main(){
  vec3 base, dir = vec3(1,0,0);
  float sc, seed, tint, cyc, yaw = 0.0, moving = 1.0;
#ifdef PATHED
  float s = iPath.y + iPath.z*uTime;
  float stride = max(uRoot.z, 0.05);
  float travelled = iPath.z*uTime;
  if(iVar.y > 0.5){
    travelled = signalTravel(uTime, iPath.z);
    s = iPath.y + travelled;
  }
  pathSample(iPath.x, s, base, dir);
  sc = iVar.x; seed = iVar.w; tint = iVar.z;
  cyc = travelled/(stride*sc) + seed + uTime*uRoot.w;
  if(iVar.y > 0.5 && abs(signalTravel(uTime + 0.25, iPath.z) - travelled) < 0.02){ moving = 0.0; cyc = seed; }
#else
  base = iPos.xyz; yaw = iPos.w; sc = iScl.x; seed = iScl.w; tint = iScl.z;
  cyc = uTime*uRoot.w*(0.85 + 0.3*fract(seed*9.1)) + seed;
#endif
  vec3 p = position, n = normal;
  int b0 = int(aBone.x + 0.5), b1 = int(aBone.y + 0.5);
  if(moving < 0.5){
    // standing at the kerb: only breathing
  } else if(aBone.z > 0.001){
    vec3 p2 = p, n2 = n;
    pose(p, n, b0, cyc, seed);
    pose(p2, n2, b1, cyc, seed);
    p = mix(p, p2, aBone.z); n = normalize(mix(n, n2, aBone.z));
  } else pose(p, n, b0, cyc, seed);
  p.y += (uRoot.x*sin(12.566371*(cyc + uRoot.y)) + uRoot2.x)*moving;
  if(uRoot2.y != 0.0) spin(p, n, vec3(0.0), uRoot2.y*sin(uTime*0.7 + seed*20.0), 1);
  if(uRoot2.z != 0.0) spin(p, n, vec3(0.0), uRoot2.z*sin(uTime*0.9 + seed*11.0), 0);
  p *= sc;
  vec2 h;
#ifdef PATHED
  h = normalize(dir.xz + vec2(1e-5));
  float pitch = clamp(dir.y/max(length(dir.xz), 0.2), -0.6, 0.6);
  p = base + vec3(h.x*p.x - h.y*(p.z + iPath.w), p.y + p.x*pitch, h.y*p.x + h.x*(p.z + iPath.w));
  n = vec3(h.x*n.x - h.y*n.z, n.y, h.y*n.x + h.x*n.z);
#else
  float cy = cos(yaw), sy = sin(yaw);
  p = vec3(cy*p.x + sy*p.z, p.y, -sy*p.x + cy*p.z) + base;
  n = vec3(cy*n.x + sy*n.z, n.y, -sy*n.x + cy*n.z);
#endif
  float d = distance(base, uCamLocal);
  float fin = uLodRange.y > uLodRange.x ? clamp((d - uLodRange.x)/(uLodRange.y - uLodRange.x), 0.0, 1.0) : 1.0;
  float fout = clamp((d - uLodRange.z)/(uLodRange.w - uLodRange.z + 1e-3), 0.0, 1.0);
  vFade = 1.0;
  if(fout > 0.0) vFade = -(1.0 - fout);
  else if(fin < 1.0) vFade = fin;
  if(fin <= 0.0 || fout >= 1.0) vFade = 0.0;
  if(uBake > 0.5) vFade = 0.0;

  // clothing, skin and hair drawn from palettes per individual
  int slot = int(aSlot + 0.5);
  vec3 col = aColor;
  float hs = fract(sin(seed*91.7)*4375.85), ht = fract(sin(seed*47.3)*2193.41);
  if(slot == 1) col *= uPal[int(hs*7.999)];
  else if(slot == 2) col *= uPal[8 + int(ht*7.999)];
  else if(slot == 3) col *= uPal[16 + int(fract(hs*13.0)*3.999)];
  else if(slot == 4) col *= uPal[20 + int(fract(ht*17.0)*3.999)];
  else col *= 0.86 + 0.28*tint;
  if(uAdapt > 0.0 && (slot == 1 || slot == 2)){
    float wv = position.y*0.55 - uTime*0.22 + seed*3.0 + position.x*0.2;
    vec3 hue = 0.5 + 0.45*cos(6.2831853*(wv*0.45 + seed + vec3(0.0, 0.33, 0.67)));
    col = mix(col, hue*(slot == 1 ? 0.75 : 0.3), uAdapt*(0.45 + 0.4*smoothstep(0.2, 0.8, sin(wv*6.2831853)*0.5 + 0.5)));
  }
  vColor = col;
  vKind = int(aBone.w + 0.5);
  vSeed = seed;
  vObj = position;
  vec4 wp = modelMatrix*vec4(p, 1.0);
  vWorld = wp.xyz;
  vN = mat3(modelMatrix)*n;
  gl_Position = projectionMatrix*viewMatrix*wp;
  if(vFade == 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const FS = /* glsl */ `
${GLSL_FRAG_HEADER}
${GLSL_DITHER}
uniform float uScale;       // metres per detail cell
uniform vec3 uPattern;      // colour of stripes / belly
uniform vec2 uCounter;      // belly height (object y), stripe strength
in vec3 vWorld;
in vec3 vObj;
in vec3 vN;
in vec3 vColor;
flat in int vKind;
in float vFade;
in float vSeed;
layout(location=0) out vec4 outColor;
void main(){
  if(vWorld.y < uClipY) discard;
  ditherFade(vFade);
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vWorld);
  if(!gl_FrontFacing && (vKind == 7 || vKind == 1)) N = -N;
  float fp = max(length(fwidth(vObj))*0.8, 1e-4);
  float near1 = 1.0 - smoothstep(0.012, 0.05, fp/uScale*0.25);
  Surf su = newSurf();
  vec3 alb = vColor;
  float rough = 0.75, trans = 0.0, spec = 0.5;
  vec3 emit = vec3(0.0), bump = vec3(0.0);
  vec3 q = vObj + vSeed*7.0;
  if(vKind == 0){
    alb *= 0.92 + 0.16*vnoise(vec2(q.x*28.0, q.y*28.0 + q.z*19.0));
    rough = 0.62; trans = 0.12;
  } else if(vKind == 1){
    float weave = (sin(q.y*520.0)*sin((q.x + q.z)*520.0))*0.5;
    float fold = vnoise(vec2((q.x + q.z)*14.0, q.y*3.5));
    alb *= 0.80 + 0.34*fold + weave*0.10*near1;
    rough = 0.9; spec = 0.2;
    bump = vec3(vnoise(vec2(q.x*13.0, q.y*4.0)) - 0.5, 0.0, vnoise(vec2(q.z*13.0 + 7.0, q.y*4.0)) - 0.5)*0.7;
  } else if(vKind == 2){
    // shaggy coat: long vertical locks
    float a = vnoise(vec2((q.x*1.3 + q.z)*19.0/uScale, q.y*2.4/uScale));
    float b = vnoise(vec2((q.x - q.z*1.2)*53.0/uScale, q.y*7.0/uScale));
    alb *= 0.55 + 0.65*a + 0.35*(b - 0.5)*near1;
    rough = 0.95; spec = 0.15; trans = 0.22;
    bump = vec3(a - 0.5, (b - 0.5)*0.4, vnoise(vec2(q.z*23.0/uScale, q.y*3.0/uScale)) - 0.5)*1.4;
  } else if(vKind == 3){
    // scales: cellular bumps with darker seams, coarser folds beneath
    vec3 c = q*9.0/uScale;
    vec2 uv = vec2(c.x + c.z*0.5, c.y + c.z*0.35);
    vec2 i = floor(uv), f = fract(uv);
    float md = 8.0; vec2 mv = vec2(0.0); float id = 0.0;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 g = vec2(x, y); vec2 o = hash22(i + g);
      vec2 r = g + o - f; float d = dot(r, r);
      if(d < md){ md = d; mv = r; id = hash12(i + g + 3.7); }
    }
    float seam = smoothstep(0.28, 0.55, md);
    float folds = vnoise(vec2(q.x*5.0/uScale, q.y*1.5/uScale));
    alb *= mix(1.0, 0.78 + 0.44*id - seam*0.35, near1)*(0.78 + 0.44*folds);
    rough = 0.6; spec = 0.45;
    bump = vec3(-mv.x, -mv.y, -mv.x*0.5)*1.1*near1 + vec3(folds - 0.5, 0.0, 0.0)*0.8;
  } else if(vKind == 4){
    float rows = fract(q.y*11.0/uScale + vnoise(vec2(q.x*9.0, q.z*9.0)/uScale)*1.3);
    float barb = vnoise(vec2((q.x + q.z)*60.0/uScale, q.y*8.0/uScale));
    alb *= 0.7 + 0.45*rows + 0.2*(barb - 0.5)*near1;
    rough = 0.7; trans = 0.3;
    bump = vec3(0.0, rows - 0.5, 0.0)*1.2*near1;
  } else if(vKind == 5){
    rough = 0.18; spec = 1.0;
  } else if(vKind == 6){
    emit = alb*(2.6 + 1.2*sin(uTime*3.0 + vSeed*31.0 + vObj.y*5.0));
    alb *= 0.15;
  } else if(vKind == 7){
    float vein = vnoise(vec2(q.x*16.0, q.z*3.0));
    alb *= 0.75 + 0.5*vein;
    rough = 0.55; trans = 1.1;
  } else if(vKind == 8){
    float wr = vnoise(vec2(q.x*7.0/uScale, q.y*16.0/uScale)) ;
    float wr2 = vnoise(vec2((q.z + q.x)*34.0/uScale, q.y*30.0/uScale));
    alb *= 0.74 + 0.4*wr + 0.2*(wr2 - 0.5)*near1;
    rough = 0.85;
    bump = vec3(wr2 - 0.5, wr - 0.5, 0.0)*near1;
  } else {
    float ring = fract((q.x + q.y)*14.0);
    alb *= 0.85 + 0.3*ring*near1;
    rough = 0.4; spec = 0.8;
  }
  // markings: dorsal stripes and a pale underside
  if(uCounter.y > 0.0 && (vKind == 3 || vKind == 4 || vKind == 2)){
    float stripe = smoothstep(0.55, 0.75, vnoise(vec2(q.x*2.6/uScale, q.y*0.5/uScale + q.z*0.4)))*smoothstep(uCounter.x, uCounter.x + 0.6*uScale, vObj.y);
    alb = mix(alb, uPattern, stripe*uCounter.y);
  }
  if(uCounter.x > -50.0 && vKind != 9 && vKind != 6){
    float belly = smoothstep(0.35, -0.65, normalize(vN).y)*step(vObj.y, uCounter.x + uScale);
    alb = mix(alb, alb*1.7 + 0.03, belly*0.5);
  }
  su.albedo = alb; su.rough = rough; su.trans = trans; su.spec = spec; su.emit = emit;
  su.ng = N;
  su.n = normalize(N + bump*0.55);
  su.ao = 0.55 + 0.45*smoothstep(-0.9, 0.5, normalize(vN).y);
  vec3 col = shadeSurface(su, vWorld);
  // fur and feathers catch a warm rim from the low sun
  if(vKind == 2 || vKind == 4){
    float rim = pow(clamp(1.0 - dot(su.n, V), 0.0, 1.0), 2.5)*pow(max(dot(-V, uSunDir)*0.5 + 0.5, 0.0), 2.0);
    col += alb*uSunColor*rim*0.5;
  }
  col = applyAtmosphere(col, vWorld);
  outColor = vec4(col, 1.0);
}
`;

const DEPTH = /* glsl */ `
void main(){}
`;

// ── creature sets ─────────────────────────────────────────────────────────
const DEF_PAL = () => Array.from({ length: 24 }, () => new THREE.Color(1, 1, 1));

export function palette({ a = [0xffffff], b = a, skin = [0xd09a76, 0xb77a54, 0x8a5536, 0xe3b291], hair = [0x1b120c, 0x3a2414, 0x6b4a26, 0x8f8a84] } = {}) {
  const out = [];
  for (let i = 0; i < 8; i++) out.push(new THREE.Color(a[i % a.length]));
  for (let i = 0; i < 8; i++) out.push(new THREE.Color(b[i % b.length]));
  for (let i = 0; i < 4; i++) out.push(new THREE.Color(skin[i % skin.length]));
  for (let i = 0; i < 4; i++) out.push(new THREE.Color(hair[i % hair.length]));
  return out;
}

// anim: { bones: { index: [bias, amp, phase, axis, amp2, phase2, slowAmp, slowRate] }, bob, bobPhase, stride, rate, y, roll, pitch }
function boneUniforms(body, anim) {
  const piv = [], a = [], a2 = [];
  for (let i = 0; i < MAXB; i++) {
    const b = body.bones[i];
    piv.push(b ? new THREE.Vector4(b.pivot[0], b.pivot[1], b.pivot[2], b.parent) : new THREE.Vector4(0, 0, 0, -1));
    const v = anim.bones?.[i] || [];
    a.push(new THREE.Vector4(v[0] || 0, v[1] || 0, v[2] || 0, v[3] || 0));
    a2.push(new THREE.Vector4(v[4] || 0, v[5] || 0, v[6] || 0, v[7] || 0));
  }
  return { piv, a, a2 };
}

const LODS = {
  person: [[0, 0, 34, 44], [34, 44, 130, 160], [130, 160, 700, 850]],
  beast: [[0, 0, 90, 115], [90, 115, 340, 420], [340, 420, 2600, 3000]],
  giant: [[0, 0, 220, 270], [220, 270, 800, 950], [800, 950, 6000, 7000]],
  small: [[0, 0, 28, 36], [28, 36, 90, 110], [90, 110, 300, 360]],
  flyer: [[0, 0, 80, 100], [80, 100, 420, 500], [420, 500, 2000, 2400]],
};

// model: fn(lod) → Body. opts: { lods: 'person'|…, pal, scale (detail), pattern, belly, stripes, cast }
export class Creature {
  constructor(S, name, model, anim, opts = {}) {
    this.S = S;
    this.name = name;
    this.anim = anim;
    this.opts = opts;
    this.static = [];
    this.pathed = new Map();
    this.bodies = [model(0), model(1), model(2)];
    this.geos = this.bodies.map((b) => b.geometry());
    this.bands = LODS[opts.lods || 'beast'];
    S.creatureSets ||= [];
    S.creatureSets.push(this);
  }
  // a stationary individual (idling, working, sitting…)
  place(x, z, yaw = null, scale = 1, y = null) {
    const r = this.S.rand;
    this.static.push({ x, y: y ?? this.S.ground.height(x, z), z, yaw: yaw ?? r() * TAU, scale, tint: r(), seed: r() });
    return this;
  }
  // count individuals travelling a path (id from S.paths)
  walk(pathId, count, { speed = 1.3, spread = 0.4, scale = 1, scaleVar = 0.08, start = null, gap = null, signal = false, phase = 0, lateral = 0, jitter = 0.06 } = {}) {
    const r = this.S.rand;
    const len = this.S.paths.length(pathId);
    const box = this.S.paths.paths[pathId].box;
    const cx = Math.floor((box.min.x + box.max.x) / 2 / 160), cz = Math.floor((box.min.z + box.max.z) / 2 / 160);
    const big = box.max.x - box.min.x > 500 || box.max.z - box.min.z > 500;
    const key = big ? 'big' : `${cx},${cz}`;
    let g = this.pathed.get(key);
    if (!g) this.pathed.set(key, (g = { list: [], box: new THREE.Box3() }));
    g.box.union(box);
    for (let i = 0; i < count; i++) {
      const s = start !== null ? start + i * (gap ?? 2) : ((i + r.range(0.1, 0.9)) / count) * len;
      g.list.push({
        row: pathId,
        s,
        speed: signal ? phase : speed * (1 + r.range(-jitter, jitter)),
        lat: lateral + r.range(-spread, spread),
        scale: scale * (1 + r.range(-scaleVar, scaleVar)),
        flag: signal ? 1 : 0,
        tint: r(),
        seed: r(),
      });
    }
    return this;
  }
  material(lod, pathed, uLod) {
    const S = this.S;
    const o = this.opts;
    const u = boneUniforms(this.bodies[lod], this.anim);
    const an = this.anim;
    const uniforms = {
      uCamLocal: S.camLocal,
      uLodRange: uLod,
      uPiv: { value: u.piv },
      uAng: { value: u.a },
      uAng2: { value: u.a2 },
      uRoot: { value: new THREE.Vector4(an.bob || 0, an.bobPhase || 0, an.stride || 1, an.rate || 0) },
      uRoot2: { value: new THREE.Vector4(an.y || 0, an.roll || 0, an.pitch || 0, 0) },
      uPal: { value: o.pal || DEF_PAL() },
      uAdapt: { value: o.adapt || 0 },
      uScale: { value: o.scale || 1 },
      uPattern: { value: new THREE.Color(o.pattern || 0x1a1208) },
      uCounter: { value: new THREE.Vector2(o.belly ?? -100, o.stripes || 0) },
    };
    if (pathed) {
      uniforms.uPathTex = { value: S.paths.tex };
      uniforms.uSignal = { value: new THREE.Vector4(...(o.signal || [24, 90, 0, 0.46])) };
      uniforms.uSignalMode = { value: 0 };
    }
    return material(S.i, {
      vertex: VS,
      fragment: FS,
      depthFragment: DEPTH,
      uniforms,
      defines: pathed ? { PATHED: '' } : {},
      side: o.side ?? THREE.FrontSide,
      name: pathed ? 'creature-path' : 'creature',
    });
  }
  build() {
    const S = this.S;
    if (this.static.length) {
      const set = S.instances({
        name: this.name,
        cell: this.opts.cell || 192,
        lods: this.geos.map((geometry, l) => ({
          geometry,
          material: (uLod) => this.material(l, false, uLod),
          range: this.bands[l],
          cast: l < 2,
          refl: l < 2,
        })),
      });
      for (const a of this.static) set.add(a.x, a.y, a.z, a.yaw, a.scale, 1, a.tint, a.seed);
    }
    if (!this.pathed.size) return;
    for (let l = 0; l < 3; l++) {
      const uLod = { value: new THREE.Vector4(...this.bands[l]) };
      const mat = this.material(l, true, uLod);
      const base = this.geos[l];
      const reach = Math.max(base.boundingBox.max.y, base.boundingBox.max.x, -base.boundingBox.min.x) * 1.4;
      for (const g of this.pathed.values()) {
        const n = g.list.length;
        const iPath = new Float32Array(n * 4);
        const iVar = new Float32Array(n * 4);
        g.list.forEach((a, k) => {
          iPath.set([a.row, a.s, a.speed, a.lat], k * 4);
          iVar.set([a.scale, a.flag, a.tint, a.seed], k * 4);
        });
        const geo = new THREE.InstancedBufferGeometry();
        for (const name in base.attributes) geo.setAttribute(name, base.attributes[name]);
        geo.setIndex(base.index);
        geo.setAttribute('iPath', new THREE.InstancedBufferAttribute(iPath, 4));
        geo.setAttribute('iVar', new THREE.InstancedBufferAttribute(iVar, 4));
        geo.instanceCount = n;
        const box = g.box.clone().expandByScalar(reach + 3);
        geo.boundingBox = box;
        const mesh = new THREE.Mesh(geo, mat);
        S.add(mesh, { box, min: this.bands[l][0], max: this.bands[l][3], cast: l < 2, refl: l < 2, bake: false });
      }
    }
  }
}

export function buildCreatures(S) {
  for (const c of S.creatureSets || []) c.build();
}
