// A binned-SAH bounding volume hierarchy over the simplified town, stored in two
// float textures and traversed in GLSL for lightning shadows and light probes.
import * as THREE from 'three';
import { M } from '../geo/mesh.js';

const W = 2048;

export function buildBVH(mesh) {
  const nt = mesh.ni / 3;
  const P = mesh.pos, I = mesh.idx;
  const cx = new Float32Array(nt), cy = new Float32Array(nt), cz = new Float32Array(nt);
  const bb = new Float32Array(nt * 6);
  for (let t = 0; t < nt; t++) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    for (let k = 0; k < 3; k++) {
      bb[t * 6 + k] = Math.min(P[a + k], P[b + k], P[c + k]);
      bb[t * 6 + 3 + k] = Math.max(P[a + k], P[b + k], P[c + k]);
    }
    cx[t] = (bb[t * 6] + bb[t * 6 + 3]) / 2;
    cy[t] = (bb[t * 6 + 1] + bb[t * 6 + 4]) / 2;
    cz[t] = (bb[t * 6 + 2] + bb[t * 6 + 5]) / 2;
  }
  const C = [cx, cy, cz];
  const order = new Int32Array(nt);
  for (let i = 0; i < nt; i++) order[i] = i;
  const nodes = [];
  const BINS = 12;
  const area = (b) => {
    const x = Math.max(0, b[3] - b[0]), y = Math.max(0, b[4] - b[1]), z = Math.max(0, b[5] - b[2]);
    return x * y + y * z + z * x;
  };
  const empty = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  const grow = (b, s, o) => {
    for (let k = 0; k < 3; k++) {
      if (s[o + k] < b[k]) b[k] = s[o + k];
      if (s[o + 3 + k] > b[k + 3]) b[k + 3] = s[o + 3 + k];
    }
  };
  const newNode = () => { nodes.push({ b: empty(), first: 0, count: 0 }); return nodes.length - 1; };
  newNode();
  const stack = [[0, 0, nt, 0]];
  const binB = [], binN = new Int32Array(BINS);
  for (let i = 0; i < BINS; i++) binB.push(empty());
  let maxDepth = 0;
  while (stack.length) {
    const [ni, start, end, depth] = stack.pop();
    if (depth > maxDepth) maxDepth = depth;
    const node = nodes[ni];
    const cmin = [1e9, 1e9, 1e9], cmax = [-1e9, -1e9, -1e9];
    for (let i = start; i < end; i++) {
      const t = order[i];
      grow(node.b, bb, t * 6);
      for (let k = 0; k < 3; k++) {
        const v = C[k][t];
        if (v < cmin[k]) cmin[k] = v;
        if (v > cmax[k]) cmax[k] = v;
      }
    }
    const n = end - start;
    if (n <= 4 || depth >= 28) { node.first = start; node.count = n; continue; }
    let best = { cost: Infinity, axis: -1, split: 0 };
    for (let axis = 0; axis < 3; axis++) {
      const ext = cmax[axis] - cmin[axis];
      if (ext < 1e-5) continue;
      for (let i = 0; i < BINS; i++) { binN[i] = 0; const e = binB[i]; e[0] = e[1] = e[2] = 1e9; e[3] = e[4] = e[5] = -1e9; }
      const scale = BINS / ext;
      for (let i = start; i < end; i++) {
        const t = order[i];
        const b = Math.min(BINS - 1, Math.floor((C[axis][t] - cmin[axis]) * scale));
        binN[b]++;
        grow(binB[b], bb, t * 6);
      }
      const rightA = new Float64Array(BINS), rightN = new Int32Array(BINS);
      let acc = empty(), cnt = 0;
      for (let i = BINS - 1; i > 0; i--) { grow(acc, binB[i], 0); cnt += binN[i]; rightA[i] = area(acc); rightN[i] = cnt; }
      acc = empty(); cnt = 0;
      for (let i = 0; i < BINS - 1; i++) {
        grow(acc, binB[i], 0);
        cnt += binN[i];
        if (!cnt || !rightN[i + 1]) continue;
        const cost = area(acc) * cnt + rightA[i + 1] * rightN[i + 1];
        if (cost < best.cost) best = { cost, axis, split: cmin[axis] + (i + 1) / scale };
      }
    }
    let mid;
    if (best.axis < 0) mid = (start + end) >> 1;
    else {
      let i = start, j = end - 1;
      const c = C[best.axis];
      while (i <= j) {
        if (c[order[i]] < best.split) i++;
        else { const tmp = order[i]; order[i] = order[j]; order[j] = tmp; j--; }
      }
      mid = i;
      if (mid === start || mid === end) mid = (start + end) >> 1;
    }
    const left = newNode();
    newNode();
    node.first = left;
    node.count = 0;
    stack.push([left, start, mid, depth + 1], [left + 1, mid, end, depth + 1]);
  }

  const nh = Math.ceil((nodes.length * 2) / W);
  const nodeData = new Float32Array(W * nh * 4);
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    nodeData.set([nd.b[0], nd.b[1], nd.b[2], nd.first, nd.b[3], nd.b[4], nd.b[5], nd.count], i * 8);
  }
  const th = Math.ceil((nt * 3) / W);
  const triData = new Float32Array(W * th * 4);
  const pack = (r, g, b) => Math.round(r) * 65536 + Math.round(g) * 256 + Math.round(b);
  for (let i = 0; i < nt; i++) {
    const t = order[i];
    const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2];
    const id = mesh.mat[a * 4];
    const col = pack(mesh.col[a * 4], mesh.col[a * 4 + 1], mesh.col[a * 4 + 2]);
    const glow = id === M.WINDOW ? 0.8 : id === M.FARWIN ? 1.2 : 0;
    triData.set([P[a * 3], P[a * 3 + 1], P[a * 3 + 2], col], i * 12);
    triData.set([P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2], glow], i * 12 + 4);
    triData.set([P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2], 0], i * 12 + 8);
  }
  const tex = (data, h) => {
    const t = new THREE.DataTexture(data, W, h, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    return t;
  };
  return { nodes: tex(nodeData, nh), tris: tex(triData, th), nodeCount: nodes.length, triCount: nt, depth: maxDepth };
}

export const BVH_GLSL = /* glsl */ `
uniform sampler2D uBvh;
uniform sampler2D uTris;
vec4 bvhFetch(int i) { return texelFetch(uBvh, ivec2(i & 2047, i >> 11), 0); }
vec4 triFetch(int i) { return texelFetch(uTris, ivec2(i & 2047, i >> 11), 0); }
float boxEnter(vec3 ro, vec3 inv, vec3 lo, vec3 hi, float tmax) {
  vec3 a = (lo - ro) * inv, b = (hi - ro) * inv;
  vec3 mn = min(a, b), mx = max(a, b);
  float t0 = max(max(mn.x, mn.y), mn.z), t1 = min(min(mx.x, mx.y), mx.z);
  return (t1 >= max(t0, 0.0) && t0 < tmax) ? max(t0, 0.0) : 1e30;
}
float triHit(vec3 ro, vec3 rd, int tri) {
  vec3 v0 = triFetch(tri * 3).xyz, e1 = triFetch(tri * 3 + 1).xyz, e2 = triFetch(tri * 3 + 2).xyz;
  vec3 pv = cross(rd, e2);
  float det = dot(e1, pv);
  if (abs(det) < 1e-9) return 1e30;
  float inv = 1.0 / det;
  vec3 tv = ro - v0;
  float u = dot(tv, pv) * inv;
  if (u < 0.0 || u > 1.0) return 1e30;
  vec3 qv = cross(tv, e1);
  float v = dot(rd, qv) * inv;
  if (v < 0.0 || u + v > 1.0) return 1e30;
  float t = dot(e2, qv) * inv;
  return t > 0.0 ? t : 1e30;
}
// anyOnly stops at the first hit (shadows); otherwise returns the closest
float traceBVH(vec3 ro, vec3 rd, float tmax, bool anyOnly, out int hitTri) {
  hitTri = -1;
  vec3 inv = 1.0 / (rd + vec3(1e-9));
  int stack[32];
  int sp = 0;
  int node = 0;
  float best = tmax;
  vec4 n0 = bvhFetch(0), n1 = bvhFetch(1);
  if (boxEnter(ro, inv, n0.xyz, n1.xyz, best) > 1e29) return best;
  for (int iter = 0; iter < 220; iter++) {
    n0 = bvhFetch(node * 2);
    n1 = bvhFetch(node * 2 + 1);
    int count = int(n1.w);
    int first = int(n0.w);
    if (count > 0) {
      for (int i = 0; i < 28; i++) {
        if (i >= count) break;
        float t = triHit(ro, rd, first + i);
        if (t < best) { best = t; hitTri = first + i; if (anyOnly) return best; }
      }
      if (sp == 0) break;
      node = stack[--sp];
    } else {
      vec4 a0 = bvhFetch(first * 2), a1 = bvhFetch(first * 2 + 1), b0 = bvhFetch(first * 2 + 2), b1 = bvhFetch(first * 2 + 3);
      float da = boxEnter(ro, inv, a0.xyz, a1.xyz, best);
      float db = boxEnter(ro, inv, b0.xyz, b1.xyz, best);
      if (da > 1e29 && db > 1e29) {
        if (sp == 0) break;
        node = stack[--sp];
      } else if (da <= db) {
        node = first;
        if (db < 1e29 && sp < 31) stack[sp++] = first + 1;
      } else {
        node = first + 1;
        if (da < 1e29 && sp < 31) stack[sp++] = first;
      }
    }
  }
  return best;
}
`;
