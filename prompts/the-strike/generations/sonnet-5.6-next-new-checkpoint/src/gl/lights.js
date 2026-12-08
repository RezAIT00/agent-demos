// Lanterns and lit windows: a clustered light list, cube shadow maps for the
// lanterns and a baked probe volume for light that has bounced once.
import * as THREE from 'three';
import { HEAD } from './glsl.js';
import { Pass, ViewCam, target } from './context.js';
import { BVH_GLSL } from './bvh.js';

export const GRID = { x0: -48, z0: -52, cell: 4, nx: 24, nz: 39, max: 48 };
export const PROBE = { min: [-42, 0.4, -46], step: [2.5, 2.35, 2.5], res: [34, 12, 54] };

export function buildLights(town) {
  const list = [];
  const shadowed = [];
  for (const l of town.lamps) {
    const rgb = [l.color[0] * l.intensity, l.color[1] * l.intensity, l.color[2] * l.intensity];
    const flood = l.kind === 'flood';
    const range = flood ? 62 : Math.min(38, Math.sqrt(Math.max(...rgb) / 0.008));
    list.push({ p: l.p, type: flood ? 3 : l.kind === 'bike' ? 2 : 0, rgb, range, n: l.dir || [0, -1, 0], shadow: shadowed.length, size: [0.1, 0.1] });
    shadowed.push(l);
  }
  for (const w of town.windows) {
    const k = w.intensity * (w.shop ? 1.3 : 0.75) * Math.min(6, w.w * w.h);
    const rgb = [w.color[0] * k, w.color[1] * k, w.color[2] * k];
    const range = Math.min(w.shop ? 15 : 10, Math.sqrt(Math.max(...rgb) / 0.006));
    list.push({ p: w.p, type: 1, rgb, range, n: w.n, shadow: -1, size: [w.w, w.h] });
  }
  const data = new Float32Array(list.length * 16);
  list.forEach((l, i) => {
    data.set([l.p[0], l.p[1], l.p[2], l.type, l.rgb[0], l.rgb[1], l.rgb[2], l.range, l.n[0], l.n[1], l.n[2], l.shadow, l.size[0], l.size[1], 0, 0], i * 16);
  });
  const nearest = (a) => { a.minFilter = a.magFilter = THREE.NearestFilter; a.needsUpdate = true; return a; };
  const dataTex = nearest(new THREE.DataTexture(data, 4, list.length, THREE.RGBAFormat, THREE.FloatType));

  const grid = new Float32Array(GRID.max * GRID.nx * GRID.nz).fill(-1);
  let overflow = 0;
  for (let cz = 0; cz < GRID.nz; cz++) {
    for (let cx = 0; cx < GRID.nx; cx++) {
      const x0 = GRID.x0 + cx * GRID.cell, z0 = GRID.z0 + cz * GRID.cell;
      const found = [];
      list.forEach((l, i) => {
        const dx = Math.max(x0 - l.p[0], 0, l.p[0] - x0 - GRID.cell);
        const dz = Math.max(z0 - l.p[2], 0, l.p[2] - z0 - GRID.cell);
        const d2 = dx * dx + dz * dz;
        if (d2 > l.range * l.range) return;
        found.push([i, (Math.max(...l.rgb) / (d2 + 4)) * (l.shadow >= 0 ? 4 : 1)]);
      });
      found.sort((a, b) => b[1] - a[1]);
      if (found.length > GRID.max) overflow++;
      const row = cz * GRID.nx + cx;
      for (let k = 0; k < Math.min(GRID.max, found.length); k++) grid[row * GRID.max + k] = found[k][0];
    }
  }
  const gridTex = nearest(new THREE.DataTexture(grid, GRID.max, GRID.nx * GRID.nz, THREE.RedFormat, THREE.FloatType));
  return { list, shadowed, dataTex, gridTex, overflow };
}

export const LIGHTS_GLSL = /* glsl */ `
uniform sampler2D uLightData;
uniform sampler2D uLightGrid;
uniform sampler2DArray uShadow;
vec4 lightFetch(int i, int k) { return texelFetch(uLightData, ivec2(k, i), 0); }
// visibility of lantern idx from P, from its cube of radial distances
float lampShadow(int idx, vec3 P, vec3 Lp, float soft) {
  vec3 d = P - Lp;
  vec3 a = abs(d);
  int face;
  float z;
  vec2 uv;
  if (a.x >= a.y && a.x >= a.z) {
    z = a.x;
    if (d.x > 0.0) { face = 0; uv = vec2(d.z, d.y); } else { face = 1; uv = vec2(-d.z, d.y); }
  } else if (a.y >= a.z) {
    z = a.y;
    if (d.y > 0.0) { face = 2; uv = vec2(d.x, d.z); } else { face = 3; uv = vec2(d.x, -d.z); }
  } else {
    z = a.z;
    if (d.z > 0.0) { face = 4; uv = vec2(-d.x, d.y); } else { face = 5; uv = vec2(d.x, d.y); }
  }
  uv = uv / z * 0.5 + 0.5;
  float dist = length(d);
  float ref = dist - (0.035 + dist * 0.007);
  float layer = float(idx * 6 + face);
  float texel = soft / 384.0;
  float s = step(ref, texture(uShadow, vec3(uv + vec2(-0.7, -0.3) * texel, layer)).r);
  s += step(ref, texture(uShadow, vec3(uv + vec2(0.3, -0.7) * texel, layer)).r);
  s += step(ref, texture(uShadow, vec3(uv + vec2(0.7, 0.3) * texel, layer)).r);
  s += step(ref, texture(uShadow, vec3(uv + vec2(-0.3, 0.7) * texel, layer)).r);
  return s * 0.25;
}
// irradiance (before the surface cosine) from light i at P
vec3 lightIrradiance(int i, vec3 P, out vec3 L, out float widen, bool shadows) {
  vec4 a = lightFetch(i, 0), b = lightFetch(i, 1), c = lightFetch(i, 2), s = lightFetch(i, 3);
  vec3 d = a.xyz - P;
  float r2 = dot(d, d);
  L = d * inversesqrt(max(r2, 1e-6));
  widen = 0.0;
  float x = r2 / (b.w * b.w);
  if (x >= 1.0) return vec3(0.0);
  float win = (1.0 - x * x);
  win *= win;
  vec3 E;
  if (a.w < 0.5) {
    E = b.rgb * win / (r2 + 0.06);
    // lantern frames and cap shade part of the sky above
    E *= mix(1.0, 0.4, smoothstep(0.2, 0.9, -L.y));
    widen = 0.004 / (r2 + 0.01);
  } else if (a.w < 1.5) {
    float area = s.x * s.y;
    float front = dot(-L, c.xyz);
    if (front <= 0.0) return vec3(0.0);
    E = b.rgb * win * front / (r2 + area * 0.33);
    widen = min(0.35, area * 0.12 / (r2 + 0.1));
  } else if (a.w < 2.5) {
    float cone = smoothstep(0.84, 0.97, dot(-L, c.xyz));
    E = b.rgb * win * (cone * 3.0 + 0.04) / (r2 + 0.08);
    widen = 0.001 / (r2 + 0.01);
  } else {
    // floodlight: a broad beam with a gentle falloff along the tower
    float cone = smoothstep(0.45, 0.93, dot(-L, c.xyz));
    E = b.rgb * win * cone / (r2 * 0.18 + 26.0);
    widen = 0.002;
  }
  if (shadows && c.w >= 0.0) E *= lampShadow(int(c.w + 0.5), P, a.xyz, 1.6);
  return E;
}
`;

const FACES = [
  [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[-1, 0, 0], [0, 0, -1], [0, 1, 0]],
  [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
  [[0, 0, 1], [-1, 0, 0], [0, 1, 0]],
  [[0, 0, -1], [1, 0, 0], [0, 1, 0]],
];
export { FACES };

const DIST_VERT = /* glsl */ `precision highp float;
in vec3 position;
uniform mat4 uViewProj;
out vec3 vW;
void main() { vW = position; gl_Position = uViewProj * vec4(position, 1.0); }
`;
const DIST_FRAG = /* glsl */ `precision highp float;
in vec3 vW;
uniform vec3 uLampPos;
out vec4 o;
void main() { o = vec4(distance(vW, uLampPos), 0.0, 0.0, 1.0); }
`;

export async function renderShadows(renderer, scene, chunks, lamps, tick) {
  const S = 384;
  const rt = new THREE.WebGLArrayRenderTarget(S, S, lamps.length * 6);
  rt.texture.type = THREE.HalfFloatType;
  rt.texture.format = THREE.RedFormat;
  rt.texture.minFilter = rt.texture.magFilter = THREE.NearestFilter;
  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: DIST_VERT, fragmentShader: DIST_FRAG, side: THREE.DoubleSide,
    depthFunc: THREE.GreaterEqualDepth, uniforms: { uViewProj: { value: new THREE.Matrix4() }, uLampPos: { value: new THREE.Vector3() } },
  });
  const gl = renderer.getContext();
  const old = scene.overrideMaterial;
  scene.overrideMaterial = mat;
  const cam = new ViewCam();
  cam.aspect = 1;
  cam.vfov = 90;
  for (let i = 0; i < lamps.length; i++) {
    const p = lamps[i].p;
    mat.uniforms.uLampPos.value.set(...p);
    for (let f = 0; f < 6; f++) {
      cam.pos = p.slice();
      cam.near = 0.24;
      cam.basis(...FACES[f]).compose([1, 1]);
      mat.uniforms.uViewProj.value.copy(cam.viewProj);
      for (const c of chunks) {
        const { lo, hi } = c.geometry.userData;
        const dx = Math.max(lo[0] - p[0], 0, p[0] - hi[0]), dz = Math.max(lo[2] - p[2], 0, p[2] - hi[2]);
        c.visible = c.userData.name !== 'lamps' && c.userData.name !== 'ground' && dx * dx + dz * dz < 36 * 36 && cam.sees(lo, hi);
      }
      renderer.setRenderTarget(rt, i * 6 + f);
      gl.clearBufferfv(gl.COLOR, 0, new Float32Array([6e4, 0, 0, 0]));
      gl.clearBufferfv(gl.DEPTH, 0, new Float32Array([0]));
      renderer.render(scene, new THREE.Camera());
    }
    if (tick && i % 4 === 3) await tick(i / lamps.length);
  }
  scene.overrideMaterial = old;
  for (const c of chunks) c.visible = true;
  mat.dispose();
  return rt;
}

const PROBE_FRAG = HEAD + BVH_GLSL + /* glsl */ `
uniform int uFirst;
uniform float uWeight;
uniform vec3 uSky;
uniform int uLampCount;
` + 'LIGHTS_PLACEHOLDER' + /* glsl */ `
in vec2 vUv;
layout(location = 0) out vec4 oR;
layout(location = 1) out vec4 oG;
layout(location = 2) out vec4 oB;
layout(location = 3) out vec4 oSky;
layout(location = 4) out vec4 oBad;
const int RAYS = 192;
void main() {
  ivec2 pix = ivec2(gl_FragCoord.xy);
  int ix = pix.x % ${PROBE.res[0]};
  int iy = pix.x / ${PROBE.res[0]};
  int iz = pix.y;
  vec3 ro = vec3(${PROBE.min.map((v) => v.toFixed(3)).join(', ')}) + vec3(float(ix), float(iy), float(iz)) * vec3(${PROBE.step.map((v) => v.toFixed(3)).join(', ')});
  vec4 r = vec4(0.0), g = vec4(0.0), b = vec4(0.0), sky = vec4(0.0);
  float bad = 0.0;
  for (int k = 0; k < 6; k++) {
    int n = uFirst + k;
    float y = 1.0 - 2.0 * (float(n) + 0.5) / float(RAYS);
    float rr = sqrt(max(0.0, 1.0 - y * y));
    float phi = float(n) * 2.39996323;
    vec3 rd = vec3(cos(phi) * rr, y, sin(phi) * rr);
    int tri;
    float t = traceBVH(ro, rd, 160.0, false, tri);
    vec4 basis = vec4(0.282095, 0.488603 * rd);
    vec3 radiance = vec3(0.0);
    float vis = 0.0;
    float tg = rd.y < -0.001 ? -ro.y / rd.y : 1e30;
    vec3 P, Nh, alb;
    float glow = 0.0;
    bool hit = false;
    if (tri >= 0 && t < tg) {
      P = ro + rd * t;
      vec4 v0 = triFetch(tri * 3), e1 = triFetch(tri * 3 + 1), e2 = triFetch(tri * 3 + 2);
      Nh = normalize(cross(e1.xyz, e2.xyz));
      if (dot(Nh, rd) > 0.0) { Nh = -Nh; if (glow == 0.0 && t < 2.0) bad += 1.0; }
      float c = v0.w;
      vec3 rgb = vec3(floor(c / 65536.0), floor(mod(c, 65536.0) / 256.0), mod(c, 256.0)) / 255.0;
      alb = rgb * rgb;
      glow = e1.w;
      hit = true;
    } else if (tg < 160.0) {
      P = ro + rd * tg;
      Nh = vec3(0.0, 1.0, 0.0);
      alb = vec3(0.07, 0.062, 0.055);
      t = tg;
      hit = true;
    }
    if (hit) {
      if (glow > 0.0) radiance = alb * glow;
      else {
        vec3 E = uSky * 0.5 * (0.5 + 0.5 * Nh.y);
        vec3 Q = P + Nh * 0.06;
        ivec2 cell = ivec2(floor((Q.xz - vec2(${GRID.x0.toFixed(1)}, ${GRID.z0.toFixed(1)})) / ${GRID.cell.toFixed(1)}));
        if (cell.x >= 0 && cell.y >= 0 && cell.x < ${GRID.nx} && cell.y < ${GRID.nz}) {
          for (int i = 0; i < 24; i++) {
            int li = int(texelFetch(uLightGrid, ivec2(i, cell.y * ${GRID.nx} + cell.x), 0).r);
            if (li < 0) break;
            vec3 L;
            float w;
            vec3 e = lightIrradiance(li, Q, L, w, true);
            E += e * max(dot(Nh, L), 0.0);
          }
        }
        radiance = alb * E / PI;
      }
    } else {
      vis = 1.0;
      radiance = uSky * (0.6 + 0.8 * pow(1.0 - saturate1(rd.y), 3.0));
    }
    r += basis * radiance.r;
    g += basis * radiance.g;
    b += basis * radiance.b;
    sky += basis * vis;
  }
  oR = r * uWeight;
  oG = g * uWeight;
  oB = b * uWeight;
  oSky = sky * uWeight;
  oBad = vec4(bad / float(RAYS), 0.0, 0.0, 1.0);
}
`;

export async function bakeProbes(renderer, bvh, lights, shadowTex, skyColor, tick) {
  const [nx, ny, nz] = PROBE.res;
  const W = nx * ny, H = nz;
  const rt = target(W, H, { type: THREE.FloatType, filter: THREE.NearestFilter, count: 5 });
  const frag = PROBE_FRAG.replace('LIGHTS_PLACEHOLDER', LIGHTS_GLSL);
  const pass = new Pass(frag, {
    uBvh: { value: bvh.nodes }, uTris: { value: bvh.tris }, uLightData: { value: lights.dataTex }, uLightGrid: { value: lights.gridTex },
    uShadow: { value: shadowTex }, uFirst: { value: 0 }, uWeight: { value: (4 * Math.PI) / 192 }, uSky: { value: new THREE.Vector3(...skyColor) }, uLampCount: { value: lights.shadowed.length },
  });
  pass.material.blending = THREE.CustomBlending;
  pass.material.blendSrc = THREE.OneFactor;
  pass.material.blendDst = THREE.OneFactor;
  pass.material.blendSrcAlpha = THREE.OneFactor;
  pass.material.blendDstAlpha = THREE.OneFactor;
  renderer.setRenderTarget(rt);
  renderer.setClearColor(0x000000, 0);
  renderer.clear(true, false, false);
  for (let first = 0, i = 0; first < 192; first += 6, i++) {
    pass.uniforms.uFirst.value = first;
    pass.render(renderer, rt);
    if (tick && i % 4 === 3) await tick(first / 192);
  }
  // three r170 only reads attachment 0, so pick the others with readBuffer
  const gl = renderer.getContext();
  const read = (k) => {
    const buf = new Float32Array(W * H * 4);
    renderer.setRenderTarget(rt);
    gl.readBuffer(gl.COLOR_ATTACHMENT0 + k);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, buf);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    renderer.setRenderTarget(null);
    return buf;
  };
  const tex = [read(0), read(1), read(2), read(3)];
  const bad = read(4);
  // probes buried inside walls borrow from their open neighbours
  const valid = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) valid[i] = bad[i * 4] < 0.16 ? 1 : 0;
  const at = (x, y, z) => z * W + y * nx + x;
  let invalid = 0;
  for (let i = 0; i < W * H; i++) invalid += 1 - valid[i];
  for (let pass_ = 0; pass_ < 4; pass_++) {
    const next = valid.slice();
    for (let z = 0; z < nz; z++) {
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const i = at(x, y, z);
          if (valid[i]) continue;
          const nb = [];
          if (x > 0 && valid[at(x - 1, y, z)]) nb.push(at(x - 1, y, z));
          if (x < nx - 1 && valid[at(x + 1, y, z)]) nb.push(at(x + 1, y, z));
          if (y > 0 && valid[at(x, y - 1, z)]) nb.push(at(x, y - 1, z));
          if (y < ny - 1 && valid[at(x, y + 1, z)]) nb.push(at(x, y + 1, z));
          if (z > 0 && valid[at(x, y, z - 1)]) nb.push(at(x, y, z - 1));
          if (z < nz - 1 && valid[at(x, y, z + 1)]) nb.push(at(x, y, z + 1));
          if (!nb.length) continue;
          for (const t of tex) for (let c = 0; c < 4; c++) { let s = 0; for (const j of nb) s += t[j * 4 + c]; t[i * 4 + c] = s / nb.length; }
          next[i] = 1;
        }
      }
    }
    valid.set(next);
  }
  const out = tex.map((buf) => {
    const t = new THREE.DataTexture(buf, W, H, THREE.RGBAFormat, THREE.FloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  });
  rt.dispose();
  pass.material.dispose();
  return { r: out[0], g: out[1], b: out[2], sky: out[3], invalid };
}

export const PROBE_GLSL = /* glsl */ `
uniform sampler2D uProbeR;
uniform sampler2D uProbeG;
uniform sampler2D uProbeB;
uniform sampler2D uProbeSky;
vec4 probeAt(sampler2D tex, vec3 g) {
  float y0 = min(floor(g.y), ${(PROBE.res[1] - 2).toFixed(1)});
  float f = g.y - y0;
  vec2 uv = vec2((g.x + 0.5 + y0 * ${PROBE.res[0].toFixed(1)}) / ${(PROBE.res[0] * PROBE.res[1]).toFixed(1)}, (g.z + 0.5) / ${PROBE.res[2].toFixed(1)});
  return mix(texture(tex, uv), texture(tex, uv + vec2(${(1 / PROBE.res[1]).toFixed(8)}, 0.0)), f);
}
// returns weight of the volume at P (0 outside) and fills the grid coordinate
float probeCoord(vec3 P, out vec3 g) {
  vec3 q = (P - vec3(${PROBE.min.map((v) => v.toFixed(3)).join(', ')})) / vec3(${PROBE.step.map((v) => v.toFixed(3)).join(', ')});
  vec3 hi = vec3(${PROBE.res.map((v) => (v - 1).toFixed(1)).join(', ')});
  vec3 out_ = max(max(-q, q - hi), vec3(0.0));
  g = clamp(q, vec3(0.0), hi);
  return clamp(1.0 - max(out_.x, max(out_.y, out_.z)) * 0.25, 0.0, 1.0);
}
float shIrr(vec4 c, vec3 n) { return max(0.0, 0.886227 * c.x + 1.023328 * dot(c.yzw, n)); }
`;
