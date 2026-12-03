// Stern: bulkhead, main engine bells, throat glow and the engine anchors.
// Exhaust plumes belong to Film; only the metal and the throat light up here.
import * as THREE from 'three';
import { Kit, G, Builder, mesh } from './kit.js';
import { trs, V, smooth, makeRng } from './util.js';
import { PROFILE, station } from './loft.js';
import { roofDetail } from './parts.js';
import { CYAN, WARM } from './materials.js';

// main bells: [y, z, exit radius]
export const MAIN_ENGINES = [
  [17, 24, 14],
  [17, -24, 14],
  [-13, 24, 13.5],
  [-13, -24, 13.5],
  [2, 0, 9],
];

const EXIT_X = -300;

const THROAT_FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uGlow, uBoost, uTime;
varying vec3 vP;
float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
float nz(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vP.xy);
  float a = atan(vP.y, vP.x);
  // injector face: concentric rings of small orifices
  float id = floor(r * 6.0);
  float count = 6.0 + id * 9.0;
  float rf = (fract(r * 6.0) - 0.5) / 6.0;
  float af = (fract(a / 6.2831853 * count + id * 0.37) - 0.5) * 6.2831853 * r / count;
  float aa = fwidth(r) * 1.2;
  float dots = (1.0 - smoothstep(0.032 - aa, 0.05 + aa, length(vec2(rf, af)))) * step(0.17, r) * step(r, 0.96);
  float grooves = smoothstep(0.0, 0.09, abs(fract(r * 6.0 + 0.5) - 0.5));
  float swirl = nz(vec2(a * 5.0 + r * 7.0 - uTime * 3.0, r * 9.0 - uTime * 6.0));
  float core = exp(-r * r * 5.0);
  vec3 col = vec3(0.04, 0.2, 1.0) * (0.14 + 0.45 * core) * (0.7 + 0.6 * swirl) * (0.5 + 0.5 * grooves);
  col += vec3(0.5, 0.82, 1.0) * dots * (0.55 + 0.9 * core) * (0.85 + 0.3 * swirl);
  col += vec3(1.0) * exp(-r * r * 30.0) * 1.3;
  vec3 cold = vec3(0.014, 0.013, 0.012) * (0.4 + 0.6 * grooves) * (1.0 - 0.8 * dots);
  gl_FragColor = vec4(cold + col * uGlow * (3.2 + 14.0 * uBoost), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const BELL_FS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uGlow, uBoost;
varying vec3 vP;
void main() {
  #include <logdepthbuf_fragment>
  // vP.y runs 0 (throat) .. 1 (exit) along the bell
  float s = clamp(vP.y, 0.0, 1.0);
  float a = atan(vP.z, vP.x);
  float w = fwidth(a * 96.0);
  float channels = mix(0.55 + 0.45 * smoothstep(-0.35, 0.35, sin(a * 96.0)), 0.78, clamp(w * 0.35 - 0.3, 0.0, 1.0));
  float seg = fract(s * 16.0);
  float bands = 0.72 + 0.28 * smoothstep(0.04, 0.14, seg) * (1.0 - smoothstep(0.86, 0.96, seg));
  float flange = exp(-pow((fract(s * 4.0 + 0.5) - 0.5) * 34.0, 2.0)) * step(0.08, s);
  // heat staining: bronze near the throat, blue steel toward the lip
  vec3 tint = mix(vec3(0.075, 0.034, 0.018), vec3(0.016, 0.02, 0.032), smoothstep(0.08, 0.6, s));
  float sheen = 0.45 + 1.5 * pow(max(0.0, cos(a - 1.1)), 5.0) + 0.5 * pow(max(0.0, cos(a + 2.2)), 8.0);
  vec3 metal = tint * channels * bands * sheen * (1.0 - 0.3 * s) + flange * vec3(0.05, 0.045, 0.04) * sheen;
  float k = exp(-s * 6.5) + 0.075 * exp(-s * 1.5);
  vec3 hot = mix(vec3(0.5, 0.85, 1.0), vec3(0.02, 0.13, 0.75), smoothstep(0.0, 0.45, s));
  gl_FragColor = vec4(metal + hot * k * channels * bands * (1.0 - 0.75 * flange) * uGlow * (2.6 + 6.0 * uBoost), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const VS = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vP;
void main() {
  vP = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
`;

export function createGlow(uniforms) {
  const u = { uGlow: { value: 0 }, uBoost: { value: 0 }, uTime: uniforms.uTime };
  const throat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: THROAT_FS });
  const bell = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: BELL_FS, side: THREE.BackSide });
  const ring = new THREE.MeshBasicMaterial({ color: 0x000000 });
  for (const m of [throat, bell, ring]) m.userData.noShadow = true;
  return {
    throat,
    bell,
    ring,
    set(glow, boost) {
      u.uGlow.value = glow;
      u.uBoost.value = boost;
      ring.color.setRGB(0.03 * glow, 0.2 * glow * (1 + boost), 0.6 * glow * (1 + boost));
    },
  };
}

// One bell whose exit plane sits at local x=0, extending toward +X (the throat).
export function buildBell(group, kit, M, glow, x, y, z, R, length) {
  // profile along the axis: t = 0 exit .. 1 mount
  const profile = [
    [0, 1.0],
    [0.12, 0.965],
    [0.28, 0.885],
    [0.46, 0.76],
    [0.62, 0.6],
    [0.74, 0.45],
    [0.82, 0.43],
    [0.9, 0.56],
    [1.0, 0.62],
  ];
  const radiusAt = (t) => {
    for (let i = 1; i < profile.length; i++) {
      if (t <= profile[i][0]) {
        const a = profile[i - 1];
        const b = profile[i];
        return R * (a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]));
      }
    }
    return R * 0.62;
  };
  const rot = new THREE.Matrix4().makeRotationZ(-Math.PI / 2); // lathe +Y -> +X
  const place = new THREE.Matrix4().makeTranslation(x, y, z);

  const outer = new THREE.LatheGeometry(
    profile.map(([t, k]) => new THREE.Vector2(R * k, t * length)),
    48
  );
  const om = mesh(outer, M.nozzle, group);
  om.applyMatrix4(place.clone().multiply(rot));

  // glowing inner surface from the throat to the exit
  const inner = [];
  for (let i = 0; i <= 14; i++) {
    const s = i / 14;
    const t = 0.78 * (1 - s);
    inner.push(new THREE.Vector2(radiusAt(t) * 0.965, s));
  }
  const bellGeo = new THREE.LatheGeometry(inner, 48);
  const bm = new THREE.Mesh(bellGeo, glow.bell);
  bm.material.side = THREE.DoubleSide;
  // local y 0..1 maps from throat (x = 0.78 L) back to the exit (x = 0)
  bm.position.set(x + 0.78 * length, y, z);
  bm.rotation.z = Math.PI / 2;
  bm.scale.set(1, 0.78 * length, 1);
  group.add(bm);

  const throat = new THREE.Mesh(new THREE.CircleGeometry(1, 40), glow.throat);
  throat.position.set(x + 0.74 * length, y, z);
  throat.rotation.y = -Math.PI / 2;
  throat.scale.setScalar(R * 0.44);
  group.add(throat);

  // injector spokes silhouetted against the throat glow
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.35;
    const rr = R * 0.46;
    kit.beam(M.hullDark, [x + 0.715 * length, y + Math.cos(a) * rr, z + Math.sin(a) * rr], [x + 0.715 * length, y - Math.cos(a) * rr, z - Math.sin(a) * rr], R * 0.012, 6);
  }
  kit.torus(M.hullDark, [x + 0.715 * length, y, z], R * 0.24, R * 0.014, [0, Math.PI / 2, 0], null, 32);
  kit.sphere(M.nozzle, [x + 0.72 * length, y, z], R * 0.06, null, 16, 10);

  // reinforcing hoops, exit lip and ribs
  for (const t of [0.015, 0.18, 0.36, 0.55, 0.72]) {
    kit.torus(t < 0.02 ? M.hullTrim : M.hullDark, [x + t * length, y, z], radiusAt(t) + 0.18, t < 0.02 ? 0.55 : 0.36, [0, Math.PI / 2, 0], null, 48);
  }
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R * 0.94, 0.14, 6, 64), glow.ring);
  lip.rotation.y = Math.PI / 2;
  lip.position.set(x + 0.25, y, z);
  group.add(lip);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const stops = [0.015, 0.18, 0.36, 0.55, 0.72];
    for (let s = 1; s < stops.length; s++) {
      const r0 = radiusAt(stops[s - 1]) + 0.12;
      const r1 = radiusAt(stops[s]) + 0.12;
      kit.beam(M.nozzle, [x + stops[s - 1] * length, y + ca * r0, z + sa * r0], [x + stops[s] * length, y + ca * r1, z + sa * r1], 0.17, 5);
    }
  }
  // gimbal rams and feed lines
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const from = [x + length, y + ca * R * 0.9, z + sa * R * 0.9];
    const mid = [x + 0.62 * length, y + ca * (radiusAt(0.55) + 1), z + sa * (radiusAt(0.55) + 1)];
    kit.beam(M.hullTrim, from, mid, 0.5, 8);
    kit.beam(M.white, mid, [x + 0.48 * length, y + ca * radiusAt(0.48), z + sa * radiusAt(0.48)], 0.3, 8);
    kit.sphere(M.hullDark, mid, 0.75, null, 10, 8);
  }
  kit.torus(M.copper, [x + 0.88 * length, y, z], R * 0.6, 0.5, [0, Math.PI / 2, 0], null, 40);
  kit.torus(M.copper, [x + 0.95 * length, y, z], R * 0.68, 0.32, [0, Math.PI / 2, 0], null, 40);
  kit.torus(M.hullTrim, [x + length, y, z], R * 0.8, 0.9, [0, Math.PI / 2, 0], null, 40);
}

export function createEngines({ materials: M, group, uniforms, seed }) {
  const r = makeRng(seed, 'engines');
  const glow = createGlow(uniforms);
  const kit = new Kit();
  const lights = new Kit();
  const anchors = [];

  // bulkhead closing the stern cross-section
  const s = station(-262);
  const outline = [];
  for (const p of PROFILE) outline.push([p[0] * s.W, p[1] >= 0 ? p[1] * s.T : p[1] * s.B]);
  const full = [...outline, ...outline.slice(1, -1).reverse().map(([z, y]) => [-z, y])];
  const B = new Builder();
  const c = V(-261.5, 0, 0);
  for (let i = 0; i < full.length; i++) {
    const a = V(-261.5, full[i][1], full[i][0]);
    const b = V(-261.5, full[(i + 1) % full.length][1], full[(i + 1) % full.length][0]);
    // face -X
    const n = new THREE.Vector3().subVectors(a, c).cross(new THREE.Vector3().subVectors(b, c));
    if (n.x < 0) B.tri(c, a, b);
    else B.tri(c, b, a);
  }
  mesh(B.build(false), M.inner, group);
  // heavy rim and stern greebles
  for (let i = 0; i < full.length; i++) {
    const a = [-262.6, full[i][1], full[i][0]];
    const b = [-262.6, full[(i + 1) % full.length][1], full[(i + 1) % full.length][0]];
    kit.bar(M.hullTrim, a, b, 2.2, 2.2, V(1, 0, 0), null, G.chamfer());
  }
  const clear = (y, z) => MAIN_ENGINES.every(([ey, ez, er]) => Math.hypot(y - ey, z - ez) > er * 0.7);
  for (let i = 0; i < 520; i++) {
    const y = r.range(-26, 31);
    const z = r.range(-46, 46);
    if (Math.abs(z) > 50 - Math.abs(y - 3) * 0.6 || !clear(y, z)) continue;
    const kind = r();
    const dx = r.range(0.5, 3.4);
    if (kind < 0.6) kit.chamfer(r.pick([M.hullTrim, M.hullDark, M.frame]), [-262 - dx / 2, y, z], [dx, r.range(0.8, 4), r.range(0.8, 4)]);
    else if (kind < 0.8) kit.beam(r.pick([M.copper, M.hullTrim]), [-263, y, z], [-263, y + r.range(-9, 9), z + r.range(-9, 9)], r.range(0.18, 0.55), 8);
    else if (kind < 0.92) kit.sphere(r.pick([M.foil, M.hullLight]), [-262.5, y, z], r.range(0.8, 2.2), null, 14, 10);
    else lights.box(M.strip, [-264.2, y, z], [0.4, 0.4, 1.8], null, { color: (r() < 0.5 ? CYAN : WARM).clone(), lamp: [-262, r(), 0, 0] });
  }

  MAIN_ENGINES.forEach(([y, z, R]) => {
    const length = R * 2.55;
    const exit = R > 10 ? EXIT_X : EXIT_X + 6;
    buildBell(group, kit, M, glow, exit, y, z, R, Math.min(length, -262 - exit));
    const a = new THREE.Object3D();
    a.position.set(exit, y, z);
    a.userData.radius = R;
    group.add(a);
    anchors.push(a);
  });

  kit.build(group, { name: 'engineKit' });
  lights.build(group, { name: 'engineLights' });
  void roofDetail;

  // glow follows the power level; the throats flare when the film reaches ignition
  let level = 0;
  let boost = 0;
  function setPower(p) {
    level = smooth(0.6, 1.0, p);
    glow.set(level, boost);
  }
  function update(t) {
    boost = smooth(30.0, 30.45, t);
    glow.set(level, boost);
  }
  return { anchors, glow, setPower, update };
}
