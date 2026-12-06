// Disc-wide heightfield: worker generation, GPU-derived normal and sun maps,
// CPU height queries, and a morphing quadtree mesh per wedge.
import * as THREE from 'three';
import { GRID_N, GRID_SIZE, GRID_ORIGIN, GRID_STEP, R_OUTER, R_TIP, TAN_HALF, rotY } from '../config.js';
import { G, uniforms } from '../render/uniforms.js';
import { LIB } from '../render/glsl.js';
import { fsTriangle } from '../render/pipeline.js';
import { terrainFragment } from './biomes.glsl.js';

const N = GRID_N;
const FACE_SN = Math.sin(Math.PI / 8), FACE_CS = Math.cos(Math.PI / 8);
const INSET = 2.0;
const COS = [], SIN = [];
for (let i = 0; i < 8; i++) { COS.push(Math.cos(rotY(i))); SIN.push(Math.sin(rotY(i))); }

export class Terrain {
  constructor() {
    this.heights = new Float32Array(N * N);
    this.matA = new Uint8Array(N * N * 4);
    this.matB = new Uint8Array(N * N * 4);
    this.grass = new Uint8Array(N * N);
  }

  generate(workerSource, onProgress) {
    const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
    const count = Math.max(2, Math.min(18, (navigator.hardwareConcurrency || 8) - 2));
    const bands = [];
    const bandRows = 64;
    for (let r = 0; r < N; r += bandRows) bands.push({ row0: r, rows: Math.min(bandRows, N - r) });
    // do the middle (densest) bands first so progress feels even
    bands.sort((a, b) => Math.abs(a.row0 - N / 2) - Math.abs(b.row0 - N / 2));
    let done = 0;
    return new Promise((resolve, reject) => {
      const workers = [];
      let next = 0;
      const feed = (w) => {
        if (next < bands.length) w.postMessage(bands[next++]);
      };
      for (let i = 0; i < count; i++) {
        const w = new Worker(url);
        w.onmessage = (e) => {
          const { row0, heights, matA, matB, grass } = e.data;
          this.heights.set(heights, row0 * N);
          this.matA.set(matA, row0 * N * 4);
          this.matB.set(matB, row0 * N * 4);
          this.grass.set(grass, row0 * N);
          done++;
          onProgress?.(done / bands.length);
          if (done === bands.length) {
            workers.forEach((x) => x.terminate());
            URL.revokeObjectURL(url);
            // everything outside the disc must never occlude the sun
            const lim = (R_OUTER + 14) ** 2;
            for (let j = 0; j < N; j++) {
              const Z = GRID_ORIGIN + (j + 0.5) * GRID_STEP;
              for (let k = 0; k < N; k++) {
                const X = GRID_ORIGIN + (k + 0.5) * GRID_STEP;
                if (X * X + Z * Z > lim) this.heights[j * N + k] = -1000;
              }
            }
            resolve();
          } else feed(w);
        };
        w.onerror = (err) => reject(new Error('terrain worker: ' + err.message));
        workers.push(w);
        feed(w);
      }
    });
  }

  // bilinear height at disc coordinates (matches the GPU's texture filtering)
  discHeight(X, Z) {
    let fx = (X - GRID_ORIGIN) / GRID_STEP - 0.5;
    let fz = (Z - GRID_ORIGIN) / GRID_STEP - 0.5;
    if (fx < 0) fx = 0; else if (fx > N - 1.001) fx = N - 1.001;
    if (fz < 0) fz = 0; else if (fz > N - 1.001) fz = N - 1.001;
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j;
    const k = j * N + i, h = this.heights;
    const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  }

  // height at wedge-local coordinates
  height(w, x, z) {
    // neighbouring wedges share the grid along their cut lines, so look up just inside
    const d = x * FACE_SN - Math.abs(z) * FACE_CS;
    if (d < INSET) {
      const k = INSET - d;
      x += FACE_SN * k;
      z -= (z < 0 ? -FACE_CS : FACE_CS) * k;
    }
    const c = COS[w], s = SIN[w];
    return this.discHeight(c * x + s * z, -s * x + c * z);
  }

  // slope as 1 - normal.y
  slope(w, x, z, e = 1.5) {
    const dx = this.height(w, x + e, z) - this.height(w, x - e, z);
    const dz = this.height(w, x, z + e) - this.height(w, x, z - e);
    return 1 - (2 * e) / Math.hypot(dx, 2 * e, dz);
  }

  _index(w, x, z) {
    const c = COS[w], s = SIN[w];
    const X = c * x + s * z, Z = -s * x + c * z;
    let i = Math.floor((X - GRID_ORIGIN) / GRID_STEP), j = Math.floor((Z - GRID_ORIGIN) / GRID_STEP);
    i = i < 0 ? 0 : i >= N ? N - 1 : i;
    j = j < 0 ? 0 : j >= N ? N - 1 : j;
    return j * N + i;
  }

  // weight (0..1) of material channel ch at a local position
  material(w, x, z, ch) {
    const k = this._index(w, x, z) * 4;
    return (ch < 4 ? this.matA[k + ch] : this.matB[k + ch - 4]) / 255;
  }

  grassAt(w, x, z) {
    return this.grass[this._index(w, x, z)] / 255;
  }

  // clear ground cover under buildings, roads and props (wedge-local circle or box)
  clearGrass(w, x, z, rx, rz = rx, yaw = null, keep = 0) {
    const r = Math.max(rx, rz) * (yaw === null ? 1 : 1.42);
    const c = COS[w], s = SIN[w];
    const X = c * x + s * z, Z = -s * x + c * z;
    const i0 = Math.max(0, Math.floor((X - r - GRID_ORIGIN) / GRID_STEP)), i1 = Math.min(N - 1, Math.ceil((X + r - GRID_ORIGIN) / GRID_STEP));
    const j0 = Math.max(0, Math.floor((Z - r - GRID_ORIGIN) / GRID_STEP)), j1 = Math.min(N - 1, Math.ceil((Z + r - GRID_ORIGIN) / GRID_STEP));
    const cy = yaw === null ? 1 : Math.cos(yaw), sy = yaw === null ? 0 : Math.sin(yaw);
    for (let j = j0; j <= j1; j++) {
      const wz = GRID_ORIGIN + (j + 0.5) * GRID_STEP;
      for (let i = i0; i <= i1; i++) {
        const wx = GRID_ORIGIN + (i + 0.5) * GRID_STEP;
        const lx = c * wx - s * wz - x, lz = s * wx + c * wz - z;
        let inside;
        if (yaw === null) inside = lx * lx / (rx * rx) + lz * lz / (rz * rz) <= 1;
        else {
          // same convention as three.js rotation.y
          const u = cy * lx - sy * lz, v = sy * lx + cy * lz;
          inside = Math.abs(u) <= rx && Math.abs(v) <= rz;
        }
        if (inside) {
          const k = j * N + i;
          this.grass[k] = Math.min(this.grass[k], keep * 255);
        }
      }
    }
    this.grassDirty = true;
  }

  createTextures(renderer) {
    const h = new THREE.DataTexture(this.heights, N, N, THREE.RedFormat, THREE.FloatType);
    h.magFilter = h.minFilter = THREE.LinearFilter;
    h.needsUpdate = true;
    G.uHeight.value = h;
    const mk = (data, format) => {
      const t = new THREE.DataTexture(data, N, N, format, THREE.UnsignedByteType);
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.anisotropy = 8;
      t.needsUpdate = true;
      return t;
    };
    G.uSplatA.value = mk(this.matA, THREE.RGBAFormat);
    G.uSplatB.value = mk(this.matB, THREE.RGBAFormat);
    G.uGrassMask.value = mk(this.grass, THREE.RedFormat);
    this.normalMap = this._bakeNormals(renderer);
    G.uSunHeight.value = this._bakeSun(renderer);
  }

  updateGrassTexture() {
    if (!this.grassDirty) return;
    G.uGrassMask.value.needsUpdate = true;
    this.grassDirty = false;
  }

  _pass(renderer, target, frag, u) {
    const mat = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }', fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false });
    const mesh = new THREE.Mesh(fsTriangle, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    renderer.setRenderTarget(target);
    renderer.render(scene, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
    renderer.setRenderTarget(null);
    mat.dispose();
  }

  _bakeNormals(renderer) {
    const rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 8 });
    this._pass(renderer, rt, /* glsl */ `
      precision highp float;
      uniform sampler2D uH;
      varying vec2 vUv;
      float wedgeOf(ivec2 q){
        vec2 d = (vec2(q) + 0.5)*${GRID_STEP.toFixed(6)} - ${(GRID_SIZE / 2).toFixed(1)};
        return mod(floor(atan(d.x, -d.y)/0.78539816 + 0.5), 8.0);
      }
      // never difference across a cut line into the neighbouring wedge
      float sampleH(ivec2 q, float own, float h){
        return wedgeOf(q) == own ? texelFetch(uH, q, 0).r : h;
      }
      void main(){
        ivec2 p = ivec2(gl_FragCoord.xy);
        float h = texelFetch(uH, p, 0).r;
        float own = wedgeOf(p);
        #define S(dx,dy) sampleH(clamp(p + ivec2(dx,dy), ivec2(0), ivec2(${N - 1})), own, h)
        float l = S(-1,0), r = S(1,0), d = S(0,-1), u = S(0,1);
        if (l < -900.0) l = h; if (r < -900.0) r = h; if (d < -900.0) d = h; if (u < -900.0) u = h;
        vec3 n = normalize(vec3(l - r, ${(2 * GRID_STEP).toFixed(5)}, d - u));
        // cavity occlusion from a ring of samples
        float occ = 0.0;
        for (int i = 0; i < 8; i++) {
          float a = float(i)*0.785398;
          for (int k = 1; k <= 3; k++) {
            float rad = float(k*k)*1.4;
            float s = S(int(round(cos(a)*rad)), int(round(sin(a)*rad)));
            if (s > -900.0) occ += clamp((s - h)/(rad*${GRID_STEP.toFixed(5)}*1.6 + 0.6), 0.0, 1.0)/3.0;
          }
        }
        float ao = clamp(1.0 - occ/8.0*1.25, 0.25, 1.0);
        gl_FragColor = vec4(n.xz*0.5+0.5, ao, 1.0 - n.y);
      }`, { uH: { value: G.uHeight.value } });
    return rt.texture;
  }

  _bakeSun(renderer) {
    const S = 2048;
    const rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const sun = G.uSunDir.value;
    const hl = Math.hypot(sun.x, sun.z);
    this._pass(renderer, rt, /* glsl */ `
      precision highp float;
      uniform sampler2D uH;
      uniform vec2 uDir;
      uniform float uTan;
      varying vec2 vUv;
      void main(){
        float shadowH = -2000.0;
        float d = 2.4;
        for (int i = 0; i < 96; i++) {
          vec2 uv = vUv + uDir*d/${GRID_SIZE.toFixed(1)};
          float h = textureLod(uH, uv, 0.0).r;
          shadowH = max(shadowH, h - d*uTan);
          d += max(2.2, d*0.062);
          if (d > 1700.0) break;
        }
        gl_FragColor = vec4(shadowH, 0.0, 0.0, 1.0);
      }`, { uH: { value: G.uHeight.value }, uDir: { value: new THREE.Vector2(sun.x / hl, sun.z / hl) }, uTan: { value: sun.y / hl } });
    return rt.texture;
  }
}

// ---------------------------------------------------------------------------
const VERT = /* glsl */ `
uniform sampler2D uHeight;
uniform sampler2D uNoise;
uniform vec3 uViewPos;
uniform float uOffset;
uniform vec2 uRot;           // cos, sin of the wedge yaw
uniform vec3 uViewLocal;     // viewer in wedge-local coordinates
attribute vec4 iNode;        // x0, z0, size, morph end
attribute float aSkirt;
varying vec3 vW;
varying vec2 vDisc;          // where this point really is, for everything painted procedurally
varying vec2 vMap;           // the same, kept just inside the cut line, for the baked maps

const float RO = ${R_OUTER.toFixed(1)};
const float RT = ${R_TIP.toFixed(1)};
const float TH = ${TAN_HALF.toFixed(8)};

vec2 clampWedge(vec2 p){
  float cs = ${Math.cos(Math.PI / 8).toFixed(8)}, sn = ${Math.sin(Math.PI / 8).toFixed(8)};
  if (p.x <= 0.0 || abs(p.y) > p.x*TH) {
    vec2 d = vec2(cs, p.y >= 0.0 ? sn : -sn);
    p = d*max(dot(p, d), 0.0);
  }
  float r = length(p);
  if (r > RO) p *= RO/r;
  if (r < RT) p = r > 1e-3 ? p*(RT/r) : vec2(RT, 0.0);
  return p;
}
// neighbouring wedges share the grid along their cut lines, so look up just inside
vec2 inset(vec2 p){
  const float cs = ${Math.cos(Math.PI / 8).toFixed(8)}, sn = ${Math.sin(Math.PI / 8).toFixed(8)};
  float d = p.x*sn - abs(p.y)*cs;
  if (d < 2.0) p += vec2(sn, p.y < 0.0 ? cs : -cs)*(2.0 - d);
  return p;
}
vec2 toDisc(vec2 l){ l = inset(l); return vec2(uRot.x*l.x + uRot.y*l.y, -uRot.y*l.x + uRot.x*l.y); }
float heightAt(vec2 d){ return textureLod(uHeight, d/${GRID_SIZE.toFixed(1)} + 0.5, 0.0).r; }

void main(){
  float size = iNode.z;
  float cell = size/32.0;
  vec2 g = position.xz;                      // 0..32 grid coordinates
  vec2 p = clampWedge(iNode.xy + g*cell);
  float y0 = heightAt(toDisc(p));
  float dist = distance(uViewLocal, vec3(p.x, y0, p.y));
  float morph = clamp((dist - iNode.w*0.80)/(iNode.w*0.18), 0.0, 1.0);
  vec2 gm = g - mod(g, 2.0)*morph;
  p = clampWedge(iNode.xy + gm*cell);
  vec2 d = toDisc(p);
  float h = heightAt(d);
  if (aSkirt > 0.5) {
    h -= min(1.2 + size*0.035, 14.0);
    // on the cut lines the skirt must hang behind the carved face, never in front of it
    if (abs(p.y) - p.x*TH > -0.05) p += vec2(${Math.sin(Math.PI / 8).toFixed(8)}, p.y < 0.0 ? ${Math.cos(Math.PI / 8).toFixed(8)} : -${Math.cos(Math.PI / 8).toFixed(8)})*3.4;
    float rr = length(p);
    if (rr > RO - 0.05) p *= (RO - 3.4)/rr;
  }
  vec4 w = modelMatrix*vec4(p.x, h, p.y, 1.0);
  vW = w.xyz;
  vMap = d;
  vDisc = vec2(uRot.x*p.x + uRot.y*p.y, -uRot.y*p.x + uRot.x*p.y);
  gl_Position = projectionMatrix*viewMatrix*w;
}
`;

const DEPTH_FRAG = 'precision highp float; void main(){ gl_FragColor = vec4(1.0); }';

function gridGeometry() {
  const Q = 32;
  const pos = [], skirt = [], idx = [];
  for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { pos.push(i, 0, j); skirt.push(0); }
  for (let j = 0; j < Q; j++) {
    for (let i = 0; i < Q; i++) {
      const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1;
      if ((i + j) & 1) idx.push(a, c, b, b, c, d);
      else idx.push(a, c, d, a, d, b);
    }
  }
  // skirts hide hairline cracks between nodes and at the cut edges
  const edge = (pts, flip) => {
    const base = pos.length / 3;
    for (const [i, j] of pts) { pos.push(i, 0, j); skirt.push(1); }
    for (let k = 0; k < pts.length - 1; k++) {
      const [i0, j0] = pts[k], [i1, j1] = pts[k + 1];
      const a = j0 * (Q + 1) + i0, b = j1 * (Q + 1) + i1, c = base + k, d = base + k + 1;
      if (flip) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  };
  const r = [...Array(Q + 1).keys()];
  edge(r.map((i) => [i, 0]), true);
  edge(r.map((i) => [i, Q]), false);
  edge(r.map((j) => [0, j]), false);
  edge(r.map((j) => [Q, j]), true);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aSkirt', new THREE.Float32BufferAttribute(skirt, 1));
  g.setIndex(idx);
  return g;
}

const LEAF = 32;
const ROOT = 512;
const SPLIT_K = 2.7;

// the same programs the renderer will use, so they can compile while content is still being built
export function terrainPrograms() {
  const colors = [];
  for (let w = 0; w < 8; w++) colors.push(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: terrainFragment(w, LIB), uniforms: {} }));
  const depth = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DEPTH_FRAG, uniforms: {}, side: THREE.DoubleSide, colorWrite: false });
  return { colors, depth };
}

export class TerrainRenderer {
  constructor(terrain, wedges, shadows) {
    this.terrain = terrain;
    this.wedges = [];
    this.bounds = new Map();
    const base = gridGeometry();
    const MAX = 900;
    for (let w = 0; w < 8; w++) {
      const geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', base.attributes.position);
      geo.setAttribute('aSkirt', base.attributes.aSkirt);
      geo.setIndex(base.index);
      const data = new Float32Array(MAX * 4);
      const attr = new THREE.InstancedBufferAttribute(data, 4);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('iNode', attr);
      geo.instanceCount = 0;
      const shared = {
        uRot: { value: new THREE.Vector2(COS[w], SIN[w]) },
        uViewLocal: { value: new THREE.Vector3() },
      };
      const u = uniforms({ ...shared, uNormalMap: { value: terrain.normalMap }, uClipY: G.uClipY }, true, ['uHeight', 'uSplatA', 'uSplatB', 'uGrassMask']);
      const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: terrainFragment(w, LIB), uniforms: u });
      const depth = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: DEPTH_FRAG, uniforms: uniforms({ ...shared }, false, ['uHeight']), side: THREE.DoubleSide, colorWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.name = 'terrain' + w;
      wedges[w].group.add(mesh);
      shadows.register(mesh, depth, 0b1111);
      this.wedges.push({ w, geo, attr, data, mesh, shared, group: wedges[w].group });
    }
  }

  _minmax(w, x0, z0, size) {
    const key = w * 1e12 + (x0 + 4000) * 1e7 + (z0 + 4000) * 1e3 + size;
    let b = this.bounds.get(key);
    if (b) return b;
    let lo = 1e9, hi = -1e9;
    const n = 8;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = x0 + (i / n) * size, z = z0 + (j / n) * size;
        if (x < 0 || Math.abs(z) > x * TAN_HALF + 8) continue;
        const h = this.terrain.height(w, x, z);
        if (h < -900) continue;
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      }
    }
    if (lo > hi) { lo = -10; hi = 10; }
    b = [lo - 4, hi + 4];
    this.bounds.set(key, b);
    return b;
  }

  _outside(x0, z0, size) {
    const x1 = x0 + size, z1 = z0 + size;
    if (x1 <= 0) return true;
    // entirely beyond one of the radial cut lines
    if (z0 > x1 * TAN_HALF) return true;
    if (z1 < -x1 * TAN_HALF) return true;
    // beyond the rim
    const nx = Math.max(x0, 0), nz = z0 > 0 ? z0 : z1 < 0 ? z1 : 0;
    return nx * nx + nz * nz > R_OUTER * R_OUTER;
  }

  update(viewWorld, lodScale = 1) {
    const v = new THREE.Vector3();
    for (const W of this.wedges) {
      v.copy(viewWorld);
      W.group.worldToLocal(v);
      W.shared.uViewLocal.value.copy(v);
      let n = 0;
      const data = W.data;
      const visit = (x0, z0, size) => {
        if (this._outside(x0, z0, size)) return;
        const [lo, hi] = this._minmax(W.w, x0, z0, size);
        const dx = Math.max(x0 - v.x, 0, v.x - x0 - size);
        const dz = Math.max(z0 - v.z, 0, v.z - z0 - size);
        const dy = Math.max(lo - v.y, 0, v.y - hi);
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (size > LEAF && d < size * 0.5 * SPLIT_K * 2 * lodScale * 0.5) {
          const h = size / 2;
          visit(x0, z0, h); visit(x0 + h, z0, h); visit(x0, z0 + h, h); visit(x0 + h, z0 + h, h);
          return;
        }
        if (n < data.length / 4) {
          data[n * 4] = x0;
          data[n * 4 + 1] = z0;
          data[n * 4 + 2] = size;
          data[n * 4 + 3] = size * SPLIT_K * lodScale;
          n++;
        }
      };
      for (let x = 0; x < 2304; x += ROOT) for (let z = -1024; z < 1024; z += ROOT) visit(x, z, ROOT);
      W.geo.instanceCount = n;
      W.attr.clearUpdateRanges();
      W.attr.addUpdateRange(0, n * 4);
      W.attr.needsUpdate = true;
    }
  }
}
