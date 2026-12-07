// Every surface texture is generated here in code and baked once on the GPU.
// Pair layout: A = albedo.rgb (linear, stored sqrt) + roughness; B = normal.xy, AO, extra.
import * as THREE from 'three';
import { FSQ_VERT, PRECISION, HASH, PNOISE } from './glsl.js';

export const TILE = { concrete: 4.8, stone: 3.2, metal: 2.4, bronze: 1.2, paving: 12.0, glass: 8.0 };

const HEIGHTS = {
  // height in metres; each returns also the material description via globals
  concrete: /* glsl */`
    float H(vec2 uv) {
      float by = uv.y * 30.0, b = floor(by), bf = fract(by);
      float h = (hash11(b * 3.1 + 5.0) - 0.5) * 0.0042;                       // boards sit at different depths
      h += 0.0022 * (1.0 - smoothstep(0.0, 0.05, bf)) * step(0.25, hash11(b + 9.0));   // grout fin in the gap
      h -= 0.0014 * (1.0 - smoothstep(0.0, 0.03, abs(bf - 0.985)));
      float grain = pfbm(vec2(uv.x * 10.0 + hash11(b) * 40.0, by * 5.0), vec2(10.0, 150.0), 4);
      h += (grain - 0.5) * 0.0016;
      vec2 j = fract(uv * vec2(2.0, 1.0) + vec2(0.13, 0.21));                 // formwork panel joints
      h -= 0.006 * (1.0 - smoothstep(0.0, 0.0022, min(j.x, 1.0 - j.x)));
      h -= 0.005 * (1.0 - smoothstep(0.0, 0.0022, min(j.y, 1.0 - j.y)));
      vec2 t = (fract(uv * vec2(4.0, 6.0) + vec2(0.5, 0.35)) - 0.5) / vec2(4.0, 6.0) * 4.8;   // tie holes
      float td = length(t);
      h -= 0.016 * (1.0 - smoothstep(0.020, 0.027, td));
      h += 0.0015 * smoothstep(0.022, 0.03, td) * (1.0 - smoothstep(0.03, 0.045, td));
      vec3 w = pworley(uv * 190.0, vec2(190.0));                             // blow holes
      h -= 0.004 * step(0.86, w.z) * (1.0 - smoothstep(0.08, 0.2, w.x));
      h += (pfbm(uv * 64.0, vec2(64.0), 4) - 0.5) * 0.0022;
      return h;
    }`,
  stone: /* glsl */`
    float H(vec2 uv) {
      vec2 warp = vec2(pfbm(uv * 4.0, vec2(4.0), 4), pfbm(uv * 4.0 + 17.0, vec2(4.0), 4)) - 0.5;
      float h = (pfbm(uv * 5.0 + warp * 1.6, vec2(5.0), 6) - 0.5) * 0.05;
      vec3 w = pworley(uv * 3.0 + warp * 0.9, vec2(3.0));
      h -= 0.012 * (1.0 - smoothstep(0.0, 0.035, w.y - w.x)) * smoothstep(0.42, 0.6, pfbm(uv * 6.0, vec2(6.0), 3));   // cracks
      vec3 c = pworley(uv * 22.0 + warp * 2.0, vec2(22.0));
      h += 0.006 * (c.z - 0.5) * (1.0 - smoothstep(0.2, 0.5, c.x));
      h += (pfbm(uv * 90.0, vec2(90.0), 3) - 0.5) * 0.004;
      return h;
    }`,
  metal: /* glsl */`
    float H(vec2 uv) {
      float h = (pfbm(uv * 6.0, vec2(6.0), 4) - 0.5) * 0.0009;
      for (int i = 0; i < 5; i++) {                                          // fine scratches
        float fi = float(i);
        float a = hash11(fi + 2.0) * 3.14159;
        ivec2 dir = ivec2(i == 0 ? 1 : i == 1 ? 1 : i == 2 ? 0 : i == 3 ? 2 : 1, i == 0 ? 0 : i == 1 ? 1 : i == 2 ? 1 : i == 3 ? 1 : -2);
        float along = dot(uv, vec2(dir)), across = dot(uv, vec2(-dir.y, dir.x));
        float n = pnoise(vec2(along * 6.0 + fi * 7.0, across * 220.0 + fi * 31.0), vec2(6.0, 220.0));
        h -= 0.00055 * smoothstep(0.80, 0.97, n) * step(0.55, pnoise(vec2(along * 3.0, across * 3.0) + a, vec2(3.0)));
      }
      h += (pfbm(uv * 120.0, vec2(120.0), 3) - 0.5) * 0.00025;
      return h;
    }`,
  bronze: /* glsl */`
    float H(vec2 uv) {
      float h = (pfbm(uv * 7.0, vec2(7.0), 5) - 0.5) * 0.0018;
      vec3 w = pworley(uv * 40.0, vec2(40.0));
      h -= 0.0006 * (1.0 - smoothstep(0.1, 0.35, w.x)) * step(0.6, w.z);
      h += (pfbm(uv * 100.0, vec2(100.0), 3) - 0.5) * 0.0004;
      return h;
    }`,
  paving: /* glsl */`
    float H(vec2 uv) {
      vec2 g = uv * vec2(4.0, 6.0);
      g.x += mod(floor(g.y), 2.0) * 0.5;
      vec2 f = fract(g), id = mod(floor(g), vec2(4.0, 6.0));
      vec2 e = min(f, 1.0 - f) * vec2(3.0, 2.0);                              // metres to the joint
      float joint = 1.0 - smoothstep(0.006, 0.016, min(e.x, e.y));
      float h = -0.012 * joint + (hash12(id + 3.0) - 0.5) * 0.004;
      h += (pfbm(uv * 24.0, vec2(24.0), 5) - 0.5) * 0.0022;
      vec3 w = pworley(uv * 14.0, vec2(14.0));
      h -= 0.002 * (1.0 - smoothstep(0.0, 0.03, w.y - w.x)) * step(0.62, pfbm(uv * 5.0, vec2(5.0), 3)) * (1.0 - joint);
      h += (pfbm(uv * 180.0, vec2(180.0), 3) - 0.5) * 0.0009;
      return h;
    }`,
};

const ALBEDO = {
  concrete: /* glsl */`
    vec4 A(vec2 uv, float h) {
      float by = uv.y * 30.0, b = floor(by);
      float mott = pfbm(uv * 5.0, vec2(5.0), 6);
      float tone = 0.86 + (hash11(b * 7.7) - 0.5) * 0.22 + (mott - 0.5) * 0.75;
      vec3 col = vec3(0.235, 0.222, 0.205) * tone;
      col = mix(col, vec3(0.20, 0.19, 0.185), smoothstep(0.45, 0.7, pfbm(uv * 3.0 + 9.0, vec2(3.0), 5)));
      float streak = pfbm(vec2(uv.x * 46.0, uv.y * 3.0), vec2(46.0, 3.0), 4);
      col *= 1.0 - 0.34 * smoothstep(0.52, 0.8, streak);
      col = mix(col, vec3(0.38, 0.36, 0.33), 0.45 * smoothstep(0.66, 0.86, pfbm(vec2(uv.x * 14.0, uv.y * 8.0) + 3.0, vec2(14.0, 8.0), 5)));
      col = mix(col, vec3(0.20, 0.125, 0.07), 0.5 * smoothstep(0.7, 0.9, pfbm(vec2(uv.x * 30.0, uv.y * 4.0) + 41.0, vec2(30.0, 4.0), 4)));
      vec2 t = (fract(uv * vec2(4.0, 6.0) + vec2(0.5, 0.35)) - 0.5) / vec2(4.0, 6.0) * 4.8;
      col *= 1.0 - 0.55 * (1.0 - smoothstep(0.018, 0.028, length(t)));
      col *= 1.0 - 0.3 * smoothstep(0.001, 0.004, -h);
      col *= 0.9 + 0.2 * pfbm(uv * 220.0, vec2(220.0), 2);
      float rough = clamp(0.82 + (mott - 0.5) * 0.35 - 0.12 * smoothstep(0.55, 0.8, streak), 0.45, 0.95);
      return vec4(col, rough);
    }
    float EXTRA(vec2 uv) { return pfbm(uv * 9.0, vec2(9.0), 5); }`,
  stone: /* glsl */`
    vec4 A(vec2 uv, float h) {
      float mott = pfbm(uv * 6.0, vec2(6.0), 6);
      vec3 col = vec3(0.135, 0.128, 0.118) * (0.65 + 0.9 * mott);
      vec3 c = pworley(uv * 70.0, vec2(70.0));
      col = mix(col, vec3(0.32, 0.30, 0.27), step(0.78, c.z) * (1.0 - smoothstep(0.15, 0.4, c.x)) * 0.7);
      col *= 1.0 - 0.45 * step(c.z, 0.16) * (1.0 - smoothstep(0.2, 0.5, c.x));
      float lichen = smoothstep(0.60, 0.70, pfbm(uv * 9.0 + 5.0, vec2(9.0), 6));
      col = mix(col, vec3(0.20, 0.21, 0.14), lichen * 0.55);
      col *= 1.0 - 0.3 * smoothstep(0.5, 0.82, pfbm(vec2(uv.x * 30.0, uv.y * 2.0), vec2(30.0, 2.0), 4));
      col *= 0.8 + 0.4 * smoothstep(-0.02, 0.02, h);
      return vec4(col, clamp(0.78 + lichen * 0.12 - (mott - 0.5) * 0.2, 0.5, 0.95));
    }
    float EXTRA(vec2 uv) { return pfbm(uv * 4.0 + 2.0, vec2(4.0), 5); }`,
  metal: /* glsl */`
    vec4 A(vec2 uv, float h) {
      float n = pfbm(uv * 8.0, vec2(8.0), 6);
      float smudge = pfbm(uv * 3.0 + 11.0, vec2(3.0), 5);
      vec3 col = vec3(1.0) * (0.82 + 0.36 * n);
      col *= 1.0 - 0.13 * smoothstep(0.55, 0.8, smudge);
      col += 0.35 * smoothstep(0.0003, 0.0007, -h);
      float rough = clamp(0.42 + (smudge - 0.5) * 0.7 + (n - 0.5) * 0.25, 0.14, 0.85);
      return vec4(col * 0.5, rough);                       // a tint factor, 0.5 = neutral
    }
    float EXTRA(vec2 uv) { return pnoise(vec2(uv.x * 4.0, uv.y * 700.0), vec2(4.0, 700.0)); }`,
  bronze: /* glsl */`
    vec4 A(vec2 uv, float h) {
      float n = pfbm(uv * 5.0, vec2(5.0), 6);
      float pat = smoothstep(0.50, 0.68, pfbm(uv * 7.0 + 23.0, vec2(7.0), 6) + 0.12 * smoothstep(0.0004, -0.0006, h));
      vec3 metal = vec3(0.42, 0.26, 0.115) * (0.6 + 0.8 * n);
      vec3 verd = mix(vec3(0.055, 0.085, 0.062), vec3(0.11, 0.155, 0.105), pfbm(uv * 30.0, vec2(30.0), 3));
      vec3 col = mix(metal, verd, pat * 0.88);
      col *= 0.85 + 0.3 * pfbm(uv * 140.0, vec2(140.0), 2);
      return vec4(col, clamp(mix(0.36, 0.74, pat) + (n - 0.5) * 0.25, 0.2, 0.9));
    }
    float EXTRA(vec2 uv) { return 1.0 - smoothstep(0.50, 0.68, pfbm(uv * 7.0 + 23.0, vec2(7.0), 6)); }`,
  paving: /* glsl */`
    vec4 A(vec2 uv, float h) {
      vec2 g = uv * vec2(4.0, 6.0);
      g.x += mod(floor(g.y), 2.0) * 0.5;
      vec2 f = fract(g), id = mod(floor(g), vec2(4.0, 6.0));
      vec2 e = min(f, 1.0 - f) * vec2(3.0, 2.0);
      float joint = 1.0 - smoothstep(0.008, 0.02, min(e.x, e.y));
      float mott = pfbm(uv * 16.0, vec2(16.0), 6);
      vec3 col = vec3(0.060, 0.057, 0.054) * (0.65 + 0.8 * mott) * (0.78 + 0.44 * hash12(id + 7.0));
      vec3 c = pworley(uv * 260.0, vec2(260.0));
      col = mix(col, vec3(0.22, 0.20, 0.17), step(0.92, c.z) * (1.0 - smoothstep(0.15, 0.4, c.x)));
      col = mix(col, vec3(0.016), joint);
      float scuff = pfbm(vec2(uv.x * 60.0, uv.y * 14.0), vec2(60.0, 14.0), 4);
      float wet = smoothstep(0.56, 0.66, pfbm(uv * 4.0 + 31.0, vec2(4.0), 6));
      float rough = clamp(0.17 + (mott - 0.5) * 0.18 + 0.2 * smoothstep(0.55, 0.8, scuff), 0.07, 0.6);
      rough = mix(rough, 0.05, wet);
      rough = mix(rough, 0.85, joint);
      col *= 1.0 - 0.35 * wet;
      return vec4(col, rough);
    }
    float EXTRA(vec2 uv) { return smoothstep(0.56, 0.66, pfbm(uv * 4.0 + 31.0, vec2(4.0), 6)); }`,
};

const bakeFrag = (name, which) => /* glsl */`
${PRECISION}
${HASH}
${PNOISE}
${HEIGHTS[name]}
${ALBEDO[name]}
uniform float uTile, uSize;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec2 uv = vUv;
  float h = H(uv);
  ${which === 0 ? `
  vec4 a = A(uv, h);
  outColor = vec4(sqrt(clamp(a.rgb, 0.0, 1.0)), a.a);` : `
  float e = 1.0 / uSize;
  float hx = H(uv + vec2(e, 0.0)) - H(uv - vec2(e, 0.0));
  float hy = H(uv + vec2(0.0, e)) - H(uv - vec2(0.0, e));
  vec3 n = normalize(vec3(-hx / (2.0 * e * uTile), -hy / (2.0 * e * uTile), 1.0));
  // cavity occlusion from the neighbourhood height
  float av = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    av += H(uv + vec2(cos(a), sin(a)) * 0.006);
  }
  float ao = clamp(1.0 - max(av / 8.0 - h, 0.0) * 90.0, 0.35, 1.0);
  outColor = vec4(n.xy * 0.5 + 0.5, ao, EXTRA(uv));`}
}
`;

const GLASS_FRAG = /* glsl */`
${PRECISION}
${HASH}
${PNOISE}
in vec2 vUv;
out vec4 outColor;
// r: dust film, g: fingerprints and smears, b: droplet mask, a: droplet height
void main() {
  vec2 uv = vUv;
  float dust = pfbm(uv * 9.0, vec2(9.0), 6);
  dust = 0.5 * smoothstep(0.38, 0.8, dust);
  vec3 sp = pworley(uv * 420.0, vec2(420.0));
  dust += 0.8 * step(0.93, sp.z) * (1.0 - smoothstep(0.08, 0.28, sp.x));
  dust += 0.18 * smoothstep(0.6, 0.85, pfbm(vec2(uv.x * 60.0, uv.y * 5.0), vec2(60.0, 5.0), 4));   // rain tracks
  float prints = 0.0;
  for (int i = 0; i < 46; i++) {
    float fi = float(i);
    vec2 c = vec2(hash11(fi * 1.7 + 3.0), hash11(fi * 2.9 + 11.0));
    vec2 d = uv - c; d -= floor(d + 0.5);
    d *= 8.0;                                                    // metres
    float a = hash11(fi + 5.0) * 6.28;
    d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
    d.x *= 1.35;
    float r = length(d);
    if (r < 0.02) {
      float warp = vnoise(d * 160.0 + fi) * 0.004;
      float ridge = 0.5 + 0.5 * sin((r + warp) * 2400.0);
      prints = max(prints, ridge * (1.0 - smoothstep(0.011, 0.019, r)));
    }
    if (hash11(fi + 77.0) < 0.35) {                              // a smeared palm or sleeve
      float s = (1.0 - smoothstep(0.0, 0.28, length(d * vec2(1.0, 3.2))));
      prints = max(prints, 0.55 * s * vnoise(d * vec2(18.0, 90.0)));
    }
  }
  // condensation: droplets of three sizes, denser toward the bottom of each 4 m pane
  float pane = fract(uv.y * 2.0);
  float dens = 1.0 - smoothstep(0.05, 0.62, pane + (pfbm(uv * 14.0, vec2(14.0), 4) - 0.5) * 0.5);
  float mask = 0.0, hgt = 0.0;
  for (int k = 0; k < 3; k++) {
    float cells = k == 0 ? 130.0 : k == 1 ? 300.0 : 760.0;
    vec3 w = pworley(uv * cells, vec2(cells));
    float rad = 0.12 + 0.30 * fract(w.z * 7.3);
    float on = step(w.z, dens * (k == 2 ? 0.95 : 0.55));
    float m = on * (1.0 - smoothstep(rad * 0.8, rad, w.x));
    float hh = on * sqrt(max(0.0, 1.0 - (w.x * w.x) / (rad * rad))) * rad / (cells / 130.0);
    mask = max(mask, m);
    hgt = max(hgt, hh);
  }
  // a few runs where drops have slid
  float col = floor(uv.x * 90.0);
  if (hash11(col + 4.0) > 0.82) {
    float x = abs(fract(uv.x * 90.0) - 0.5 + (pnoise(vec2(uv.y * 40.0, col), vec2(40.0, 90.0)) - 0.5) * 0.5);
    float run = (1.0 - smoothstep(0.08, 0.14, x)) * step(pane, 0.75 * hash11(col + 9.0));
    mask = max(mask, run * 0.7);
    hgt = max(hgt, run * 0.18 * (1.0 - x * 6.0));
    dust *= 1.0 - 0.8 * (1.0 - smoothstep(0.1, 0.2, x));
  }
  outColor = vec4(clamp(dust, 0.0, 1.0), clamp(prints, 0.0, 1.0), mask, clamp(hgt * 2.2, 0.0, 1.0));
}
`;

export function bakeTextures(renderer) {
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = new THREE.Mesh(quad);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  const make = (frag, size, uniforms) => {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    });
    rt.texture.anisotropy = aniso;
    mesh.material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ_VERT, fragmentShader: frag, uniforms });
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    mesh.material.dispose();
    return rt.texture;
  };
  const out = {};
  const sizes = { concrete: 2048, stone: 1024, metal: 1024, bronze: 1024, paving: 2048 };
  for (const [name, size] of Object.entries(sizes)) {
    out[name] = make(bakeFrag(name, 0), size, { uTile: { value: TILE[name] }, uSize: { value: size } });
    out[name + 'N'] = make(bakeFrag(name, 1), size, { uTile: { value: TILE[name] }, uSize: { value: size } });
  }
  out.glass = make(GLASS_FRAG, 2048, {});
  renderer.setRenderTarget(null);
  return out;
}
