// The disc itself: eight wedge groups, their cut faces, broken undersides,
// hanging roots, loose rock, and the molten core at the centre.
import * as THREE from 'three';
import { R_OUTER, R_TIP, TAN_HALF, HALF_ANGLE, rotY, bearing, CORE_POS, offsetAt, GRID_SIZE } from '../config.js';
import { LIB, COMMON, SKY } from '../render/glsl.js';
import { G, uniforms } from '../render/uniforms.js';
import { cutFaceFragment } from './cutface.glsl.js';
import { CAVITIES } from './cavities.js';
import { rng, fbm, ridged, noise2, smooth, clamp, lerp, TAU } from '../lib/math.js';

const CS = Math.cos(HALF_ANGLE), SN = Math.sin(HALF_ANGLE);

export function createWedges(scene) {
  const wedges = [];
  for (let i = 0; i < 8; i++) {
    const group = new THREE.Group();
    group.name = 'wedge' + i;
    group.rotation.y = rotY(i);
    const dir = new THREE.Vector3(Math.sin(bearing(i)), 0, -Math.cos(bearing(i)));
    scene.add(group);
    wedges.push({ i, group, dir });
  }
  return wedges;
}

export function poseWedges(wedges, t) {
  const off = offsetAt(t);
  G.uOffset.value = off;
  for (const w of wedges) {
    w.group.position.copy(w.dir).multiplyScalar(off);
    w.group.updateMatrixWorld(true);
  }
  return off;
}

// depth of the broken underside beneath a local point
export function bottomAt(w, x, z) {
  const r = Math.hypot(x, z);
  const dEdge = Math.max(0, x * SN - Math.abs(z) * CS);
  const dRim = Math.max(0, R_OUTER - r);
  const dTip = Math.max(0, r - R_TIP);
  const inner = smooth(0, 430, Math.min(dEdge * 1.7, dRim * 1.25, dTip * 2.0));
  const sx = x + w * 3170, sz = z - w * 911;
  const n1 = ridged(sx * 0.0062, sz * 0.0062, 4);
  const n2 = ridged(sx * 0.021, sz * 0.021, 3);
  let b = -262 - 262 * inner - (n1 - 0.45) * 120 - (n2 - 0.5) * 42 + fbm(sx * 0.05, sz * 0.05, 3) * 9;
  b = lerp(b, -318 - (n2 - 0.5) * 46, smooth(260, 60, r));
  return clamp(b, -628, -218);
}

const FACE_VERT = /* glsl */ `
attribute vec4 aFace;
varying vec3 vW;
varying vec3 vN;
varying vec4 vFace;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix)*normal;
  vFace = aFace;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;
const DEPTH_FRAG = 'precision highp float; void main(){ gl_FragColor = vec4(1.0); }';
const SIMPLE_DEPTH_VERT = 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';

const DEPTHS = [0, 0.45, 1.1, 2.1, 3.5, 5.4, 8, 11.5, 16, 22, 29, 38, 48, 60, 74, 90, 108, 128, 150, 175, 202, 232, 265, 302, 345, 400, 470, 660];

// piecewise-linear bottom along a boundary, shared by the face and the underside mesh
const NODE = 12;
function boundaryNodes(w, from, to, pointAt) {
  const n = Math.max(2, Math.ceil((to - from) / NODE));
  const nodes = [];
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    const [x, z] = pointAt(s);
    nodes.push([s, bottomAt(w, x, z)]);
  }
  return nodes;
}
function sampleNodes(nodes, s) {
  let lo = 0, hi = nodes.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (nodes[m][0] <= s) lo = m; else hi = m;
  }
  const a = nodes[lo], b = nodes[hi];
  return lerp(a[1], b[1], clamp((s - a[0]) / (b[0] - a[0] || 1), 0, 1));
}

export function faceDefs(w) {
  const defs = [
    { key: 'A', from: R_TIP, to: R_OUTER, pointAt: (s) => [s * CS, -s * SN], normal: () => [-SN, -CS], step: 1.25, flip: false },
    { key: 'B', from: R_TIP, to: R_OUTER, pointAt: (s) => [s * CS, s * SN], normal: () => [-SN, CS], step: 1.25, flip: true },
    { key: 'R', from: -HALF_ANGLE * R_OUTER, to: HALF_ANGLE * R_OUTER, pointAt: (s) => [Math.cos(s / R_OUTER) * R_OUTER, Math.sin(s / R_OUTER) * R_OUTER], normal: (s) => [Math.cos(s / R_OUTER), Math.sin(s / R_OUTER)], step: 1.4, flip: false },
    { key: 'T', from: -HALF_ANGLE * R_TIP, to: HALF_ANGLE * R_TIP, pointAt: (s) => [Math.cos(s / R_TIP) * R_TIP, Math.sin(s / R_TIP) * R_TIP], normal: (s) => [-Math.cos(s / R_TIP), -Math.sin(s / R_TIP)], step: 1.5, flip: true },
  ];
  for (const d of defs) d.nodes = boundaryNodes(w, d.from, d.to, d.pointAt);
  return defs;
}

function buildFace(w, def, terrain, material) {
  const { from, to, pointAt, normal, step, nodes, key } = def;
  const count = Math.max(2, Math.ceil((to - from) / step));
  const ds = (to - from) / count;
  const rows = DEPTHS.length;
  const meshes = [];
  const PER = 96;
  const flats = CAVITIES.filter((c) => c.w === w && c.face === key).map((c) => ({ s: c.x / CS, y: c.y, hw: c.flatW ?? c.hw, hh: c.flatH ?? c.hh }));
  const disp = (s, y, depth) => {
    if (depth < 2.4) return 0;
    let keep = 1;
    for (const f of flats) keep *= smooth(0.6, 6, Math.max(Math.abs(s - f.s) - f.hw * 1.85, Math.abs(y - f.y) - f.hh * 1.85 - 9));
    const corner = smooth(0, 9, Math.min(s - from, to - s));
    const k = key === 'R' || key === 'T' ? 31 : key === 'A' ? 0 : 57;
    const a = fbm(s * 0.045 + k + w * 9, y * 0.075, 3);
    const b = ridged(s * 0.013 + k, y * 0.019 + w * 3, 3);
    return Math.max(0, (a * 0.9 + 0.55) * 1.1 + (b - 0.5) * 1.7) * smooth(2.4, 11, depth) * corner * keep;
  };
  for (let c0 = 0; c0 < count; c0 += PER) {
    const cols = Math.min(PER, count - c0) + 1;
    const pos = new Float32Array(cols * rows * 3);
    const nor = new Float32Array(cols * rows * 3);
    const face = new Float32Array(cols * rows * 4);
    for (let i = 0; i < cols; i++) {
      const s = from + (c0 + i) * ds;
      const [x, z] = pointAt(s);
      const [nx, nz] = normal(s);
      const top = terrain.height(w, x, z);
      // under water the beds run level beneath a rugged floor, so lay the strata from a smoothed top
      let layerTop = top;
      if (top < -2) {
        let sum = 0;
        for (let k = -6; k <= 6; k++) {
          const [qx, qz] = pointAt(clamp(s + k * 3.2, from, to));
          sum += terrain.height(w, qx, qz);
        }
        layerTop = lerp(top, sum / 13, smooth(-2, -8, top));
      }
      const bot = sampleNodes(nodes, s);
      // disc coordinates slightly inside the wedge, for surface lookups
      const ix = x - nx * 2.2, iz = z - nz * 2.2;
      const c = Math.cos(rotY(w)), sn = Math.sin(rotY(w));
      const dx = c * ix + sn * iz, dz = -sn * ix + c * iz;
      for (let j = 0; j < rows; j++) {
        const depth = DEPTHS[j];
        const y = j === rows - 1 ? bot : Math.max(top - depth, bot);
        const k = i * rows + j;
        const last = y <= bot + 0.01;
        const dp = last ? 0 : disp(s, y, top - y);
        pos[k * 3] = x - nx * dp;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = z - nz * dp;
        // analytic normal of the displaced wall
        const e = 1.6;
        const gs = last ? 0 : (disp(s + e, y, top - y) - disp(s - e, y, top - y)) / (2 * e);
        const gy = last ? 0 : (disp(s, y + e, top - y - e) - disp(s, y - e, top - y + e)) / (2 * e);
        const tx = -nz, tz = nx;      // tangent along increasing angle
        const [px1, pz1] = pointAt(Math.min(to, s + 0.5)), [px0, pz0] = pointAt(Math.max(from, s - 0.5));
        const tl = Math.hypot(px1 - px0, pz1 - pz0) || 1;
        const ux = (px1 - px0) / tl, uz = (pz1 - pz0) / tl;
        const vx = nx + ux * gs, vy = gy, vz = nz + uz * gs;
        const l = Math.hypot(vx, vy, vz) || 1;
        nor[k * 3] = vx / l;
        nor[k * 3 + 1] = vy / l;
        nor[k * 3 + 2] = vz / l;
        face[k * 4] = s;
        face[k * 4 + 1] = layerTop;
        face[k * 4 + 2] = dx;
        face[k * 4 + 3] = dz;
      }
    }
    const idx = [];
    // winding: make the outward side front-facing
    const [mx, mz] = pointAt(from + (c0 + 0.5) * ds);
    const [mx2, mz2] = pointAt(from + (c0 + 1.5) * ds);
    const [onx, onz] = normal(from + (c0 + 1) * ds);
    // (along x down) = outward  =>  keep order
    const ax = mx2 - mx, az = mz2 - mz;
    const crossX = az, crossZ = -ax;      // along × (0,-1,0)
    const keep = crossX * onx + crossZ * onz > 0;
    for (let i = 0; i < cols - 1; i++) {
      for (let j = 0; j < rows - 1; j++) {
        const a = i * rows + j, b = a + rows, c = a + 1, d = b + 1;
        if (keep) idx.push(a, b, c, b, d, c);
        else idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('aFace', new THREE.BufferAttribute(face, 4));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    meshes.push(new THREE.Mesh(geo, material));
  }
  return meshes;
}

// ---- underside ---------------------------------------------------------------
const UNDER_VERT = /* glsl */ `
varying vec3 vW;
varying vec3 vL;
void main(){
  vec4 w = modelMatrix*vec4(position, 1.0);
  vW = w.xyz; vL = position;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const UNDER_PALETTE = [
  [[0.075, 0.058, 0.052], [0.135, 0.100, 0.075], [0.045, 0.040, 0.042]],
  [[0.330, 0.210, 0.115], [0.250, 0.120, 0.065], [0.140, 0.095, 0.080]],
  [[0.045, 0.045, 0.050], [0.090, 0.062, 0.048], [0.035, 0.032, 0.036]],
  [[0.235, 0.185, 0.160], [0.150, 0.115, 0.100], [0.080, 0.065, 0.062]],
  [[0.255, 0.120, 0.060], [0.145, 0.085, 0.055], [0.055, 0.045, 0.048]],
  [[0.250, 0.110, 0.065], [0.185, 0.130, 0.085], [0.095, 0.075, 0.065]],
  [[0.320, 0.130, 0.055], [0.170, 0.095, 0.065], [0.120, 0.070, 0.058]],
  [[0.235, 0.135, 0.080], [0.095, 0.070, 0.060], [0.060, 0.048, 0.046]],
];

const UNDER_FRAG = /* glsl */ `
precision highp float;
${LIB}
uniform float uClipY;
uniform vec3 uPal[3];
varying vec3 vW;
varying vec3 vL;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
  vec3 V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.0) N = -N;
  vec3 aN = abs(N); aN = pow(aN, vec3(3.0)); aN /= dot(aN, vec3(1.0));
  float band = vL.y + (nz(vL.xz*0.0031)-0.5)*40.0;
  float id = texture(uNoise, vec2(band*0.0043, 0.21)).r;
  vec3 c = mix(uPal[0], uPal[1], smoothstep(0.35, 0.6, id));
  c = mix(c, uPal[2], smoothstep(-250.0, -470.0, band));
  float n = nz(vec2(vL.x + vL.z, vL.y)*0.013)*aN.x + nz(vL.xz*0.013)*aN.y + nz(vec2(vL.x - vL.z, vL.y)*0.013)*aN.z;
  float n2 = nz2(vec2(vL.x + vL.z, vL.y)*0.071)*(aN.x + aN.z) + nz2(vL.xz*0.071)*aN.y;
  c *= 0.55 + 0.7*n + 0.35*(n2 - 0.5);
  c *= 0.8 + 0.4*texture(uNoise, vec2(band*0.037, 0.6)).g;
  float h = n*2.4 + n2*0.7;
  vec3 Nb = bumpN(N, vW, h, 1.0);
  float rc = length(discFromWorld(vW).xz);
  vec3 emis = vec3(0.0);
  float heat = clamp(smoothstep(700.0, 90.0, rc)*smoothstep(-60.0, -300.0, vL.y) + smoothstep(-380.0, -600.0, vL.y)*0.55, 0.0, 1.0);
  if (heat > 0.0) {
    float v = 1.0 - smoothstep(0.012, 0.05, abs(nz(vec2(vL.x + vL.y*0.7, vL.z - vL.y*0.4)*0.0063) - 0.5));
    float vm = smoothstep(0.45, 0.75, nz2(vL.xz*0.0021 + vec2(uTime*0.0015, 0.0)));
    emis = vec3(3.6,0.75,0.09)*v*vm*heat + vec3(0.25,0.045,0.006)*heat*heat;
  }
  vec3 col = shadeSurface(vW, Nb, V, c, 0.9, 0.0, 0.8, sunShadow(vW, N)) + emis;
  // bounce from the sunlit cloud sea below
  col += c*vec3(0.46,0.30,0.24)*max(-N.y, 0.0)*0.9;
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;

function buildUnderside(w, defs) {
  // polar grid matched to the boundary nodes of the cut faces
  const radialNodes = defs[0].nodes.map((n) => n[0]);
  const angCount = defs[2].nodes.length - 1;
  const pos = [], idx = [];
  const nr = radialNodes.length;
  const na = angCount + 1;
  for (let i = 0; i < nr; i++) {
    const r = radialNodes[i];
    for (let j = 0; j < na; j++) {
      const a = -HALF_ANGLE + (2 * HALF_ANGLE * j) / angCount;
      let x = Math.cos(a) * r, z = Math.sin(a) * r;
      let y;
      if (j === 0) y = sampleNodes(defs[0].nodes, r);
      else if (j === na - 1) y = sampleNodes(defs[1].nodes, r);
      else if (i === nr - 1) y = sampleNodes(defs[2].nodes, a * R_OUTER);
      else if (i === 0) y = sampleNodes(defs[3].nodes, a * R_TIP);
      else {
        y = bottomAt(w, x, z);
        const jx = noise2(x * 0.11 + w, z * 0.11) * 4.5, jz = noise2(x * 0.11 - 7, z * 0.11 + w) * 4.5;
        const edge = smooth(0, 30, Math.min(r * SN - Math.abs(r * Math.sin(a)) * CS, R_OUTER - r, r - R_TIP));
        x += jx * edge; z += jz * edge;
        y += noise2(x * 0.083, z * 0.083) * 7 * edge;
      }
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < nr - 1; i++) {
    for (let j = 0; j < na - 1; j++) {
      const a = i * na + j, b = a + na, c = a + 1, d = b + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({ vertexShader: UNDER_VERT, fragmentShader: UNDER_FRAG, uniforms: uniforms({ uPal: { value: UNDER_PALETTE[w].map((c) => new THREE.Vector3(...c)) }, uClipY: G.uClipY }), side: THREE.DoubleSide });
  return new THREE.Mesh(geo, mat);
}

function rockChunkGeometry(seed) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = ridged(v.x * 1.7 + seed + v.y, v.z * 1.7 - v.y, 3);
    const m = fbm(v.x * 4 + v.y * 2 + seed, v.z * 4, 2);
    v.multiplyScalar(0.62 + n * 0.72 + m * 0.16);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const CHUNK_VERT = /* glsl */ `
attribute vec4 iA;   // position, scale
attribute vec4 iB;   // stretch, yaw, bob phase, bob amount
uniform float uTime;
varying vec3 vW;
varying vec3 vL;
void main(){
  float c = cos(iB.y), s = sin(iB.y);
  vec3 p = position*iA.w; p.y *= iB.x;
  p.xz = mat2(c, -s, s, c)*p.xz;
  p += iA.xyz;
  p.y += sin(uTime*0.21 + iB.z)*iB.w;
  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz; vL = p;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

function buildChunks(w) {
  const r = rng(4100 + w);
  const list = [];
  const place = (x, z, y, s, stretch, bob) => list.push([x, y, z, s, stretch, r() * TAU, r() * TAU, bob]);
  // stalactite clusters clinging to the underside
  for (let i = 0; i < 360; i++) {
    const rr = Math.sqrt(r.range(0.002, 1)) * (R_OUTER - 40);
    const a = r.range(-HALF_ANGLE * 0.93, HALF_ANGLE * 0.93);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (x < 70) continue;
    const s = r.range(4, 15) * (r.chance(0.06) ? 2.2 : 1);
    const edge = Math.min(x * SN - Math.abs(z) * CS, R_OUTER - rr);
    if (edge < s * 1.6) continue;
    place(x, z, bottomAt(w, x, z) - s * 0.2, s, r.range(1.3, 3.4), 0);
  }
  // broken fragments adrift below
  for (let i = 0; i < 90; i++) {
    const rr = r.range(160, R_OUTER - 60);
    const a = r.range(-HALF_ANGLE * 0.9, HALF_ANGLE * 0.9);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const s = Math.pow(r(), 2.5) * 16 + 1.2;
    place(x, z, bottomAt(w, x, z) - r.range(45, 300), s, r.range(0.7, 1.5), r.range(1, 5));
  }
  const base = rockChunkGeometry(w * 3.7);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', base.attributes.position);
  geo.setIndex(base.index);
  const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4);
  list.forEach((it, i) => {
    a.set([it[0], it[1], it[2], it[3]], i * 4);
    b.set([it[4], it[5], it[6], it[7]], i * 4);
  });
  geo.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
  geo.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4));
  geo.instanceCount = list.length;
  const mat = new THREE.ShaderMaterial({ vertexShader: CHUNK_VERT, fragmentShader: UNDER_FRAG, uniforms: uniforms({ uPal: { value: UNDER_PALETTE[w].map((c) => new THREE.Vector3(...c)) }, uClipY: G.uClipY }) });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

// ---- hanging roots -------------------------------------------------------------
const ROOT_VERT = /* glsl */ `
attribute float aSway;
uniform float uTime;
varying vec3 vW;
varying vec3 vN;
void main(){
  vec3 p = position;
  p.x += sin(uTime*0.7 + p.z*0.13 + p.y*0.07)*aSway;
  p.z += cos(uTime*0.55 + p.x*0.11 + p.y*0.05)*aSway;
  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz; vN = mat3(modelMatrix)*normal;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;
const ROOT_FRAG = /* glsl */ `
precision highp float;
${LIB}
uniform float uClipY;
varying vec3 vW;
varying vec3 vN;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 alb = vec3(0.215,0.140,0.078)*(0.6 + 0.8*nz(vec2(vW.x + vW.z, vW.y*3.0)*0.09));
  float sh = sunShadow(vW, N);
  vec3 col = shadeSurface(vW, N, V, alb, 0.85, 0.0, 0.85, sh);
  // the same bounce fill the cut faces get, or roots in shade read as black slits in the rock
  col += alb*vec3(1.0, 0.9, 0.95)*1.25*(0.45 + 0.55*max(dot(N, V), 0.0))*(1.0 - 0.6*sh);
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;

function tube(out, pts, r0, r1, sides, sway) {
  const base = out.pos.length / 3;
  const up = new THREE.Vector3();
  const a = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const t = i / (pts.length - 1);
    const p = pts[i];
    const next = pts[Math.min(i + 1, pts.length - 1)], prev = pts[Math.max(i - 1, 0)];
    const dir = next.clone().sub(prev).normalize();
    up.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0);
    // after the first ring the frame is carried along the path, so it never twists shut
    if (i === 0) a.crossVectors(dir, up).normalize();
    else a.addScaledVector(dir, -a.dot(dir)).normalize();
    const b = new THREE.Vector3().crossVectors(dir, a);
    const rad = lerp(r0, r1, t);
    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * TAU;
      const n = a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b, Math.sin(ang));
      out.pos.push(p.x + n.x * rad, p.y + n.y * rad, p.z + n.z * rad);
      out.nor.push(n.x, n.y, n.z);
      out.sway.push(sway * t * t);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = base + i * sides + k, b = base + i * sides + ((k + 1) % sides), c = a + sides, d = b + sides;
      out.idx.push(a, b, c, b, d, c);
    }
  }
}

function buildRoots(w, defs, terrain) {
  const r = rng(7700 + w);
  const out = { pos: [], nor: [], sway: [], idx: [] };
  const grow = (x, y, z, nx, nz, len, rad, branches) => {
    const pts = [];
    const p = new THREE.Vector3(x, y, z);
    let vx = nx * 0.5, vz = nz * 0.5;
    const n = 7;
    for (let i = 0; i <= n; i++) {
      pts.push(p.clone());
      const step = len / n;
      p.x += vx * step * 0.35 + r.range(-1, 1) * step * 0.22;
      p.z += vz * step * 0.35 + r.range(-1, 1) * step * 0.22;
      p.y -= step * r.range(0.75, 1.05);
      vx *= 0.7; vz *= 0.7;
    }
    tube(out, pts, rad, rad * 0.16, 5, Math.min(2.2, len * 0.03));
    for (let k = 0; k < branches; k++) {
      const i = r.int(2, 5);
      grow(pts[i].x, pts[i].y, pts[i].z, r.range(-1, 1), r.range(-1, 1), len * r.range(0.28, 0.5), rad * 0.4, 0);
    }
  };
  // roots trailing from the bottom edge of every face
  for (const def of defs) {
    if (def.key === 'T') continue;
    for (let s = def.from + 20; s < def.to - 20; s += r.range(14, 46)) {
      const [x, z] = def.pointAt(s);
      const [nx, nz] = def.normal(s);
      const y = sampleNodes(def.nodes, s) + r.range(0, 8);
      grow(x - nx * 3, y, z - nz * 3, nx * 0.3, nz * 0.3, r.range(14, 74), r.range(0.28, 1.0), r.int(0, 2));
    }
  }
  // living roots spilling over the cut just below the surface
  for (const def of defs) {
    if (def.key === 'T') continue;
    for (let s = def.from + 40; s < def.to - 6; s += r.range(2.6, 9)) {
      const [x, z] = def.pointAt(s);
      if (terrain.grassAt(w, x - def.normal(s)[0] * 3, z - def.normal(s)[1] * 3) < 0.22) continue;
      const [nx, nz] = def.normal(s);
      const top = terrain.height(w, x, z);
      grow(x + nx * 0.12, top - r.range(0.35, 1.6), z + nz * 0.12, nx * 0.15, nz * 0.15, r.range(1.4, 7.5), r.range(0.025, 0.11), r.int(0, 1));
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3));
  geo.setAttribute('aSway', new THREE.Float32BufferAttribute(out.sway, 1));
  geo.setIndex(out.idx);
  geo.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({ vertexShader: ROOT_VERT, fragmentShader: ROOT_FRAG, uniforms: uniforms({ uClipY: G.uClipY }) });
  return new THREE.Mesh(geo, mat);
}

// ---- molten core -------------------------------------------------------------
const CORE_VERT = /* glsl */ `
uniform float uTime;
uniform sampler2D uNoise;
varying vec3 vW;
varying vec3 vL;
varying vec3 vN;
float n3(vec3 p){ return (texture(uNoise, p.xy*0.19 + p.z*0.07).r + texture(uNoise, p.yz*0.17 - p.x*0.05).g)*0.5; }
void main(){
  vec3 n = normalize(position);
  float d = n3(n*2.3 + vec3(0.0, uTime*0.013, 0.0))*0.7 + n3(n*6.1 - vec3(uTime*0.021, 0.0, 0.0))*0.3;
  vec3 p = position*(0.80 + d*0.40);
  vec4 w = modelMatrix*vec4(p, 1.0);
  vW = w.xyz; vL = n; vN = n;
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;
const CORE_FRAG = /* glsl */ `
precision highp float;
${COMMON}
varying vec3 vW;
varying vec3 vL;
float n3(vec3 p){
  vec3 a = abs(normalize(vL)); a /= dot(a, vec3(1.0));
  return texture(uNoise, p.yz*0.21).r*a.x + texture(uNoise, p.xz*0.21).g*a.y + texture(uNoise, p.xy*0.21).r*a.z;
}
void main(){
  vec3 p = vL*3.1;
  vec3 warp = vec3(n3(p*0.7 + uTime*0.019), n3(p.zxy*0.7 - uTime*0.016), n3(p.yzx*0.7 + uTime*0.011)) - 0.5;
  // a cooling skin broken into plates, white heat welling up through the seams
  float a1 = n3(p*1.05 + warp*1.5 + vec3(uTime*0.012));
  float a2 = n3(p.zxy*2.5 + warp*1.7 - vec3(uTime*0.02));
  float a3 = n3(p.yzx*7.5 + warp*2.0 + vec3(0.0, -uTime*0.045, 0.0));
  float seam1 = 1.0 - smoothstep(0.004, 0.034, abs(a1 - 0.5) + (a3 - 0.5)*0.03);
  float seam2 = 1.0 - smoothstep(0.002, 0.022, abs(a2 - 0.5) + (a3 - 0.5)*0.03);
  float pool = smoothstep(0.58, 0.72, n3(p*0.62 - warp*1.2 + vec3(0.0, uTime*0.014, 0.0)));
  vec3 crust = mix(vec3(0.030, 0.005, 0.003), vec3(0.34, 0.032, 0.005), smoothstep(0.40, 0.70, a2*0.5 + a3*0.5));
  crust += vec3(0.9, 0.12, 0.006)*(1.0 - smoothstep(0.0, 0.09, abs(a1 - 0.5)));
  vec3 col = crust;
  col = mix(col, vec3(4.2, 0.75, 0.04), seam2*0.85);
  col = mix(col, vec3(15.0, 6.0, 0.9), seam1);
  col = mix(col, mix(vec3(10.0, 2.6, 0.2), vec3(22.0, 12.0, 3.2), smoothstep(0.4, 0.7, a3)), pool);
  vec3 V = normalize(cameraPosition - vW);
  float rim = pow(clamp(1.0 - abs(dot(normalize(vL), V)), 0.0, 1.0), 2.5);
  col += vec3(2.4, 0.42, 0.04)*rim;
  gl_FragColor = vec4(col, 1.0);
}
`;
const HALO_VERT = /* glsl */ `
uniform float uSize;
varying vec2 vQ;
varying vec3 vW;
void main(){
  vec4 c = viewMatrix*modelMatrix*vec4(0.0,0.0,0.0,1.0);
  vQ = position.xy;
  c.xy += position.xy*uSize;
  c.z += 60.0;
  vW = (modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
  gl_Position = projectionMatrix*c;
}
`;
const HALO_FRAG = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uStrength;
varying vec2 vQ;
void main(){
  float r = length(vQ);
  if (r > 1.0) discard;
  float g = exp(-r*r*7.0)*0.85 + exp(-r*2.6)*0.16;
  g *= smoothstep(1.0, 0.55, r)*(0.94 + 0.06*sin(uTime*3.1));
  g *= mix(0.07, 1.0, smoothstep(0.14, 0.27, r));        // leave the crust itself readable
  gl_FragColor = vec4(vec3(3.2,0.92,0.18)*g*uStrength, 1.0);
}
`;

export function createCore(scene) {
  const group = new THREE.Group();
  group.position.set(...CORE_POS);
  const geo = new THREE.IcosahedronGeometry(58, 48);
  const mat = new THREE.ShaderMaterial({ vertexShader: CORE_VERT, fragmentShader: CORE_FRAG, uniforms: uniforms({}, false) });
  const sphere = new THREE.Mesh(geo, mat);
  group.add(sphere);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 230 }, uTime: G.uTime, uStrength: { value: 0.5 } },
  }));
  halo.frustumCulled = false;
  halo.layers.set(10);
  halo.renderOrder = 30;
  group.add(halo);
  scene.add(group);
  return { group, sphere, halo };
}

// builds every wedge's solid body; returns hooks for the countries to carve chambers
export function buildDisc(wedges, terrain, shadows) {
  const faceMats = [];
  for (const W of wedges) {
    const w = W.i;
    const defs = faceDefs(w);
    W.faces = defs;
    const mkMat = (side) => {
      const u = uniforms({
        uCavity: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
        uCavityKind: { value: [0, 0, 0] },
        uDike: { value: new THREE.Vector4(w === 2 ? 1420 : -1e6, -22, 1, 0) },
        uFaceSide: { value: side },
        uDry: { value: [1, 4, 6].includes(w) ? 0.65 : w === 2 ? 0.5 : 0 },
        uClipY: G.uClipY,
      }, true, ['uSplatA', 'uSplatB', 'uGrassMask']);
      const m = new THREE.ShaderMaterial({ vertexShader: FACE_VERT, fragmentShader: cutFaceFragment(w, LIB), uniforms: u });
      return m;
    };
    const mats = { A: mkMat(-1), B: mkMat(1), R: mkMat(0) };
    mats.T = mats.R;
    W.faceMats = mats;
    faceMats.push(mats);
    const depthMat = new THREE.ShaderMaterial({ vertexShader: SIMPLE_DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide, colorWrite: false });
    for (const def of defs) {
      for (const mesh of buildFace(w, def, terrain, mats[def.key])) {
        mesh.name = 'face' + w + def.key;
        W.group.add(mesh);
        shadows.register(mesh, depthMat, 0b1110);
      }
    }
    const under = buildUnderside(w, defs);
    W.group.add(under);
    W.group.add(buildChunks(w));
    W.group.add(buildRoots(w, defs, terrain));

    // carve a chamber into a face. s = distance along the face from the apex
    W.carve = (face, s, y, hw, hh, kind = 0) => {
      const m = mats[face];
      const slot = m.uniforms.uCavity.value.findIndex((v) => v.z === 0);
      if (slot < 0) throw new Error('too many chambers on one face');
      m.uniforms.uCavity.value[slot].set(s, y, hw, hh);
      m.uniforms.uCavityKind.value[slot] = kind;
    };
    W.facePoint = (face, s, inset = 0) => {
      const def = defs.find((d) => d.key === face);
      const [x, z] = def.pointAt(s);
      const [nx, nz] = def.normal(s);
      return new THREE.Vector3(x - nx * inset, 0, z - nz * inset);
    };
    W.faceS = (x) => x / CS;
    for (const c of CAVITIES) if (c.w === w && c.kind < 2) W.carve(c.face, c.x / CS, c.y, c.hw, c.hh, c.kind);
  }
}
