// ───────────────────────────────────────────────────────────────────────────
// Closed routes sampled into a float texture; anything that travels reads its
// position and heading from here in the vertex shader, as a function of time.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Polyline } from './util.js';

export const PATH_N = 512;

export class PathSet {
  constructor() {
    this.paths = [];
    this.tex = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
  }
  // points: [[x,y,z], ...] — treated as a closed loop
  add(points, opts = {}) {
    const pts = points.map((p) => (p.isVector3 ? p.clone() : new THREE.Vector3(p[0], p[1], p[2])));
    const closed = opts.closed !== false;
    const line = new Polyline(pts, closed);
    const id = this.paths.length;
    const box = new THREE.Box3().setFromPoints(line.pts);
    this.paths.push({ id, line, length: line.length, box });
    return id;
  }
  // an out-and-back loop from an open route, keeping to one side each way
  addLane(points, offset = 1.2, opts = {}) {
    const pts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const side = (i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z;
      const l = Math.hypot(dx, dz) || 1;
      return [-dz / l, dx / l];
    };
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const s = side(i);
      out.push([pts[i].x + s[0] * offset, pts[i].y, pts[i].z + s[1] * offset]);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const s = side(i);
      out.push([pts[i].x - s[0] * offset, pts[i].y, pts[i].z - s[1] * offset]);
    }
    return this.add(out, opts);
  }
  at(id, s, out = new THREE.Vector3()) {
    return this.paths[id].line.at(s, out);
  }
  tangent(id, s, out = new THREE.Vector3()) {
    return this.paths[id].line.tangent(s, out);
  }
  length(id) {
    return this.paths[id].length;
  }
  build() {
    const h = Math.max(1, this.paths.length);
    const data = new Float32Array(PATH_N * h * 4);
    const p = new THREE.Vector3();
    this.paths.forEach((path, row) => {
      for (let i = 0; i < PATH_N; i++) {
        path.line.at((i / (PATH_N - 1)) * path.length * 0.999999, p);
        const k = (row * PATH_N + i) * 4;
        data[k] = p.x;
        data[k + 1] = p.y;
        data[k + 2] = p.z;
        data[k + 3] = path.length;
      }
    });
    this.tex.image = { data, width: PATH_N, height: h };
    this.tex.dispose();
    this.tex.needsUpdate = true;
    return this.tex;
  }
}

export const GLSL_PATH = /* glsl */ `
uniform highp sampler2D uPathTex;
uniform vec4 uSignal;     // period, block length, offset, unused
float signalTravel(float t, float phase){
  // platoons advance exactly one block per green, then wait at the stop lines
  float u = t/uSignal.x + phase;
  float k = floor(u), f = fract(u);
  float g = clamp(f/(uSignal.w > 0.0 ? uSignal.w : 0.56), 0.0, 1.0);
  g = g*g*(3.0-2.0*g);
  return (k + g)*uSignal.y;
}
void pathSample(float row, float s, out vec3 pos, out vec3 dir){
  int r = int(row + 0.5);
  float len = texelFetch(uPathTex, ivec2(0, r), 0).w;
  float u = fract(s/len)*511.0;
  int i = int(u);
  float f = u - float(i);
  vec3 a = texelFetch(uPathTex, ivec2(i, r), 0).xyz;
  vec3 b = texelFetch(uPathTex, ivec2(i+1 > 511 ? 1 : i+1, r), 0).xyz;
  vec3 p0 = texelFetch(uPathTex, ivec2(i-1 < 0 ? 510 : i-1, r), 0).xyz;
  vec3 p3 = texelFetch(uPathTex, ivec2(i+2 > 511 ? i+2-511 : i+2, r), 0).xyz;
  pos = mix(a, b, f);
  vec3 d0 = b - p0, d1 = p3 - a;
  dir = mix(d0, d1, f);
  float L = length(dir);
  dir = L > 1e-5 ? dir/L : vec3(1,0,0);
}
`;
