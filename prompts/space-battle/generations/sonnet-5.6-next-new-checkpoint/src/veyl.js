// ---------------------------------------------------------------------------
// veyl.js — the grown fleet: the Ark (1.2 km nautilus-manta flagship), Lancer
// cruisers (250 m) and Glaive interceptors (18 m). Smooth parametric shells,
// crystal spines, translucent veined membranes, smoked canopies and the tall,
// faintly luminous Veyl seen only in silhouette.
// aData = (material, growth coordinate, around coordinate, unfold flex)
// ---------------------------------------------------------------------------

// Uniforms shared by every forward (transparent) material.
const FWD_U = {
  uGDt: { value: null }, uResT: { value: new THREE.Vector2(1, 1) },
  uSunDirF: { value: SUN_DIR.clone() }, uSunColF: { value: V3(1.0, 0.955, 0.9).multiplyScalar(SUN_E) },
  uEnvF: { value: null }, uPlanetDirF: { value: V3(0, 0, -1) }, uPlanetColF: { value: V3(0.3, 0.22, 0.15) },
  uSceneCopy: { value: null },
  uRightF: { value: V3(1, 0, 0) }, uUpF: { value: V3(0, 1, 0) }, uFwdF: { value: V3(0, 0, -1) }, uProjF: { value: new THREE.Vector4(1, 1, 0, 0) },
};

const GLSL_FWD_COMMON = /* glsl */ `
uniform sampler2D uGDt;
uniform vec2 uResT;
uniform vec3 uSunDirF, uSunColF, uPlanetDirF, uPlanetColF;
uniform samplerCube uEnvF;
// discard fragments hidden behind opaque geometry; returns scene view depth
float sceneZ() { vec4 d = texture(uGDt, gl_FragCoord.xy / uResT); return d.w > 0.5 ? d.x : 1e9; }
`;

function makeMembraneMaterial(uniforms) {
  return makeMaterial({
    uniforms: Object.assign({}, FWD_U, uniforms),
    defines: { VEYL: 1 },
    vertexShader: GLSL_SHIP_VERT,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_NOISE_TEX}
      ${GLSL_FWD_COMMON}
      in vec3 vLocal, vLocalN, vWorld, vWorldN;
      in vec4 vData, vTile, vInst;
      in float vViewZ;
      uniform float uTime, uActivity, uHit, uSeed, uHero, uDetail, uUnfold;
      layout(location = 0) out vec4 o;
      void main() {
        if (vViewZ > sceneZ() + 0.02) discard;
        vec3 V = -normalize(vWorld);
        vec3 N = normalize(vWorldN);
        if (dot(N, V) < 0.0) N = -N;
        float D = uDetail;
        vec3 L = vLocal;
        float s = vData.y;   // 0 at the hull, 1 at the free edge
        float t = vData.z;   // along the membrane
        // veins fan out from the root and fork toward the edge
        float warp = n3(L / (26.0 * D) + uSeed) - 0.5;
        float warp2 = n3(L / (7.0 * D) + 0.4) - 0.5;
        float ribs = abs(fract(t * 9.0 + warp * 1.7 + warp2 * 0.35) - 0.5);
        float fw_ = fwidth(t * 9.0);
        float main_ = smoothstep(0.055 * (1.0 - s * 0.7) + fw_, 0.006, ribs);
        float side = abs(fract(t * 27.0 + s * 7.0 * sign(ribs - 0.25) + warp * 3.0) - 0.5);
        float fine = smoothstep(0.05 + fw_ * 3.0, 0.008, side) * smoothstep(0.3, 0.1, ribs) * 0.5;
        float cells = smoothstep(0.02, 0.004, abs(n3(L / (48.0 * D) + 0.2) - 0.5)) * 0.15;
        float vein = (main_ + fine + cells * s) * (1.0 - smoothstep(0.88, 1.0, s) * 0.6);
        float rate = 0.7 + uActivity * 3.0;
        float beat = 0.3 + 0.7 * pow(0.5 + 0.5 * sin((uTime * rate - s * 1.7 + t * 0.6 + uSeed) * 6.2831853), 3.0);
        vec3 vc = mix(vec3(0.05, 0.75, 1.0), vec3(0.48, 0.18, 1.0), smoothstep(0.35, 0.65, n3(L / (110.0 * D) + 0.5)));
        if (uHero > 0.5) vc = vec3(0.5, 0.1, 1.0);

        float NoV = sat(dot(N, V));
        vec3 film = thinFilm(NoV, 260.0 + 340.0 * n3(L / (84.0 * D) + 0.7) + 120.0 * s, 1.4, 1.0);
        float fres = 0.04 + 0.96 * pow(1.0 - NoV, 5.0);
        vec3 R = reflect(-V, N);
        vec3 col = textureLod(uEnvF, R, 1.5).rgb * (fres * 0.6 + film * 0.35);
        // sunlight: reflected on the lit face, scattered through when backlit
        float NoL = dot(N, uSunDirF);
        vec3 H = normalize(V + uSunDirF);
        float thick = 0.35 + 0.65 * sat(vein * 0.8 + (1.0 - s) * 0.5 + (n3(L / (60.0 * D)) - 0.5) * 0.7);
        col += uSunColF * pow(sat(dot(N, H)), 90.0) * step(0.0, NoL) * (film * 0.5 + 0.02);
        col += uSunColF * max(NoL, 0.0) * vec3(0.007, 0.010, 0.015) * (0.5 + thick);
        float back = pow(sat(dot(-V, uSunDirF) * 0.5 + 0.5), 4.0) * sat(-NoL + 0.15);
        col += uSunColF * back * mix(vec3(0.05, 0.28, 0.34), vec3(0.22, 0.09, 0.32), t) * (1.0 - thick * 0.65) * 0.9;
        col += uPlanetColF * sat(dot(-N, uPlanetDirF) * 0.5 + 0.5) * 0.05;
        col += vc * vein * beat * (1.25 + 2.2 * uActivity + 3.0 * uHit);
        col += vc * 0.03 * (1.0 - s) * (1.0 + uActivity);

        float alpha = sat(0.04 + thick * 0.17 + vein * 0.6 + fres * 0.3);
        float edge = smoothstep(1.0, 0.93, s);
        alpha *= edge * smoothstep(0.0, 0.3, uUnfold);
        col *= edge * smoothstep(0.0, 0.3, uUnfold);
        o = vec4(col, alpha);
      }`,
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// Smoked canopy glass: tinted transmission, sharp environment reflection,
// the sun glint, and analytic mirror images of nearby engines / blasts.
function makeCanopyMaterial(uniforms) {
  const refl = [], reflC = [];
  for (let i = 0; i < 12; i++) { refl.push(new THREE.Vector4()); reflC.push(new THREE.Vector4()); }
  return makeMaterial({
    uniforms: Object.assign({}, FWD_U, uniforms, { uRefl: { value: refl }, uReflC: { value: reflC }, uNumRefl: { value: 0 }, uTint: { value: V3(0.2, 0.3, 0.36) } }),
    defines: { VEYL: 1 },
    vertexShader: GLSL_SHIP_VERT,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_NOISE_TEX}
      ${GLSL_FWD_COMMON}
      in vec3 vLocal, vLocalN, vWorld, vWorldN;
      in vec4 vData, vTile, vInst;
      in float vViewZ;
      uniform float uTime;
      uniform vec4 uRefl[12];   // xyz camera-relative position, w radius
      uniform vec4 uReflC[12];  // rgb radiance
      uniform int uNumRefl;
      uniform vec3 uTint;
      layout(location = 0) out vec4 o;
      void main() {
        if (vViewZ > sceneZ() + 0.02) discard;
        vec3 V = -normalize(vWorld);
        vec3 N = normalize(vWorldN);
        if (dot(N, V) < 0.0) N = -N;
        // faint surface ripple and micro-scratches
        vec3 nn = vec3(n3(vLocal * 0.9), n3(vLocal * 0.9 + 0.37), n3(vLocal * 0.9 + 0.71)) - 0.5;
        N = normalize(N + nn * 0.018);
        float NoV = sat(dot(N, V));
        vec3 R = reflect(-V, N);
        float F = 0.045 + 0.955 * pow(1.0 - NoV, 5.0);
        vec3 col = textureLod(uEnvF, R, 0.6).rgb * F * 1.05;
        vec3 H = normalize(V + uSunDirF);
        col += uSunColF * (pow(sat(dot(N, H)), 900.0) * 9.0 + pow(sat(dot(N, H)), 60.0) * 0.015) * step(0.0, dot(N, uSunDirF));
        float scr = smoothstep(0.78, 0.83, n3(vec3(vLocal.x * 0.5, vLocal.y * 13.0 + vLocal.x * 2.0, vLocal.z * 0.7)));
        col += uSunColF * scr * pow(sat(dot(N, H)), 12.0) * 0.12;
        for (int i = 0; i < 12; i++) {
          if (i >= uNumRefl) break;
          vec3 d = uRefl[i].xyz - vWorld;
          float t = dot(d, R);
          if (t <= 0.0) continue;
          float perp = length(d - R * t);
          float ang = perp / t, size = uRefl[i].w / t;
          col += uReflC[i].rgb * F * (exp(-pow(ang / max(size, 0.004), 2.0)) + 0.18 * exp(-ang / max(size * 5.0, 0.03)));
        }
        col += vec3(0.05, 0.5, 0.7) * pow(1.0 - NoV, 4.0) * 0.12;
        // smoke: darker along the grazing flanks, a faint bronze-violet coating
        float alpha = sat(0.55 + F * 0.4 + pow(1.0 - NoV, 2.0) * 0.18);
        col += textureLod(uEnvF, R, 3.0).rgb * thinFilm(NoV, 410.0 + 90.0 * nn.x, 1.5, 1.0) * 0.018;
        o = vec4(col + uTint * 0.004, alpha);
      }`,
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

// Floating glyph holograms around the Veyl pilot / on the Ark's bridge.
function makeHoloMaterial(uniforms) {
  return makeMaterial({
    uniforms: Object.assign({}, FWD_U, uniforms),
    defines: { VEYL: 1 },
    vertexShader: GLSL_SHIP_VERT,
    fragmentShader: /* glsl */ `
      ${GLSL_COMMON}
      ${GLSL_FWD_COMMON}
      in vec3 vLocal, vLocalN, vWorld, vWorldN;
      in vec4 vData, vTile, vInst;
      in float vViewZ;
      uniform float uTime, uActivity;
      layout(location = 0) out vec4 o;
      float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
      void main() {
        if (vViewZ > sceneZ() + 0.05) discard;
        vec2 uv = vData.yz;          // panel coordinates 0..1
        float id = vData.w;
        float v = 0.0;
        float fw_ = max(fwidth(uv.x), fwidth(uv.y));
        if (id < 1.5) {
          // rotating rings with tick marks
          vec2 p = uv - 0.5;
          float r = length(p), a = atan(p.y, p.x);
          v += smoothstep(0.006 + fw_, 0.0, abs(r - 0.42)) * step(0.25, fract(a * 1.9 + uTime * 0.3));
          v += smoothstep(0.004 + fw_, 0.0, abs(r - 0.31)) * step(0.6, fract(a * 5.0 - uTime * 0.7));
          v += smoothstep(0.004 + fw_, 0.0, abs(r - 0.18));
          v += step(abs(r - 0.37), 0.025) * step(0.86, fract(a * 11.459 + uTime * 0.11)) * 0.7;
          v += smoothstep(0.008 + fw_, 0.0, seg(p, vec2(0.0), 0.3 * vec2(cos(uTime * 1.3), sin(uTime * 1.3)))) * 0.8;
        } else {
          // columns of flowing glyphs
          vec2 g = uv * vec2(7.0, 9.0) + vec2(0.0, uTime * (0.7 + id * 0.1));
          vec2 c = floor(g), f = fract(g);
          float h = hash12(c + id * 31.0);
          if (h > 0.42) {
            for (int k = 0; k < 3; k++) {
              vec3 r = hash33(vec3(c, float(k) + id));
              vec2 a = vec2(0.2 + floor(r.x * 3.0) * 0.3, 0.2 + floor(r.y * 3.0) * 0.3);
              vec2 b = r.z > 0.5 ? vec2(0.2 + floor(r.z * 6.0 - 3.0) * 0.3, a.y) : vec2(a.x, 0.2 + floor(r.z * 6.0) * 0.3);
              v += smoothstep(0.07 + fw_ * 7.0, 0.02, seg(f, a, b)) * 0.55;
            }
          }
          v *= smoothstep(0.0, 0.1, uv.x) * smoothstep(1.0, 0.9, uv.x) * smoothstep(0.0, 0.1, uv.y) * smoothstep(1.0, 0.9, uv.y);
          v += smoothstep(0.012, 0.0, abs(uv.x - 0.02)) * 0.5;
        }
        float flick = (0.85 + 0.15 * sin(uTime * 31.0 + id * 9.0) * sin(uTime * 7.0 + id)) * (id < 1.5 ? 1.5 : 1.0);
        vec3 col = mix(vec3(0.08, 0.75, 1.0), vec3(0.55, 0.25, 1.0), step(2.5, id)) * (v * 3.1 + 0.035 * smoothstep(0.5, 0.2, length(uv - 0.5))) * flick;
        o = vec4(col, 0.0);
      }`,
    side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
}

function veylShip(kind, geo, uniforms, extra = {}) {
  const material = makeShipMaterial('veyl', uniforms);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo.build(), material);
  mesh.frustumCulled = false;
  group.add(mesh);
  const ship = Object.assign({ kind, group, uniforms, material, forward: [] }, extra);
  const addForward = (g, mat, order) => {
    if (!g || !g.count) return null;
    const m = new THREE.Mesh(g.build(), mat);
    m.frustumCulled = false;
    m.userData.order = order;
    group.add(m);
    ship.forward.push(m);
    return m;
  };
  if (extra.membraneGeo) ship.membrane = addForward(extra.membraneGeo, makeMembraneMaterial(uniforms), 1);
  if (extra.holoGeo) ship.holo = addForward(extra.holoGeo, makeHoloMaterial(uniforms), 2);
  if (extra.canopyGeo) ship.canopy = addForward(extra.canopyGeo, makeCanopyMaterial(uniforms), 3);
  return ship;
}

// membrane sheet: fn(u along, v out) ; data = (28, v, u, flex)
function membraneSheet(geo, fn, nu, nv, flexFn) {
  geo.surface(fn, nu, nv, 28, { data: (u, v, p) => [v, u, flexFn ? flexFn(u, v, p) : 0] });
}

// ================================ THE ARK =====================================
const ARK = {
  C: new THREE.Vector3(-130, 90, 0), Rmax: 215, b: Math.log(2.85) / TAU, thMax: 4.7 * Math.PI, tube: 0.64, zs: 0.64,
};
function arkSpiral(th, psi, out = V3()) {
  const R = ARK.Rmax * Math.exp(ARK.b * (th - ARK.thMax));
  const phi = th - ARK.thMax - Math.PI / 2;
  const er = V3(Math.cos(phi), Math.sin(phi), 0);
  // growth ridges: asymmetric saw-tooth like a real shell
  const ph = (th * 19) / (1) + Math.sin(th * 7.3) * 1.4 + Math.sin(psi * 3 + th) * 0.5;
  const f = ph - Math.floor(ph);
  const ridge = 1 + 0.022 * (sstep(0, 0.75, f) - sstep(0.82, 1, f)) + 0.008 * Math.cos(psi * 26);
  const rt = ARK.tube * R * ridge;
  const flare = 1 + 0.12 * sstep(ARK.thMax - 0.35, ARK.thMax, th);
  out.copy(ARK.C).addScaledVector(er, R + Math.cos(psi) * rt * flare);
  out.z += Math.sin(psi) * rt * ARK.zs * flare;
  return out;
}

function buildArk() {
  const rng = makeRng(0xa27);
  const uniforms = makeShipUniforms({ uDetail: { value: 1.0 }, uSeed: { value: 0.21 }, uBreath: { value: 7 } });
  const geo = new Geo();
  const mem = new Geo();
  const holo = new Geo();

  // spiral shell core
  geo.surface((u, v) => arkSpiral(u * ARK.thMax, v * TAU), 460, 96, MAT.NACRE, {
    flip: false,
    data: (u, v) => [u * ARK.thMax * 8.0, v * 14, 0],
    matFn: (u, v) => {
      const th = u * ARK.thMax, psi = v * TAU;
      const side = Math.abs(Math.sin(psi));
      const win = Math.sin(th * 5.4) > 0.35 && side > 0.55 && side < 0.97 && Math.cos(psi) > -0.45 && th > ARK.thMax - 6.2;
      if (win) return MAT.CHAMBER;
      return Math.cos(psi) > 0.55 ? MAT.NACRE : side > 0.9 ? MAT.NACRE : MAT.OBSIDIAN;
    },
  });
  // aperture: inner mantle receding into the shell
  geo.surface((u, v) => {
    const psi = u * TAU;
    const p = arkSpiral(ARK.thMax, psi);
    const c = ARK.C.clone().add(V3(0, -ARK.Rmax, 0));
    return p.lerp(c.clone().add(V3(-40, 0, 0)), v * 0.92);
  }, 96, 8, MAT.CHAMBER, { data: (u, v) => [v * 20, u * 8, 0] });

  // head / rostrum: loft from the aperture to a flattened blade
  const apC = ARK.C.clone().add(V3(0, -ARK.Rmax, 0));
  const headAt = (t) => {
    const x = lerp(apC.x - 30, 660, t);
    const y = apC.y + 6 + 55 * Math.pow(t, 2.2) - 18 * Math.sin(t * Math.PI);
    const hy = (ARK.tube * ARK.Rmax * 0.86) * Math.pow(1 - t, 1.15) + 3;
    const hz = (ARK.tube * ARK.Rmax * ARK.zs * 1.06) * Math.pow(1 - Math.pow(t, 1.5), 0.9) + 2.5;
    return { x, y, hy, hz };
  };
  const headFn = (u, v) => {
    const h = headAt(u);
    const a = v * TAU;
    const ca = Math.cos(a), sa = Math.sin(a);
    const sc = (c, e) => Math.sign(c) * Math.pow(Math.abs(c), e);
    const f = (u * 38 + Math.sin(a * 3) * 0.7) % 1;
    const ridge = 1 + 0.03 * (sstep(0, 0.75, f) - sstep(0.82, 1, f)) + 0.06 * Math.pow(Math.max(0, Math.cos(a * 4)), 12) * Math.sin(u * Math.PI);
    return V3(h.x, h.y + sc(ca, 0.85) * h.hy * ridge, sc(sa, 0.8) * h.hz * ridge);
  };
  geo.surface(headFn, 200, 72, MAT.NACRE, {
    flip: true,
    data: (u, v) => [u * 60, v * 12, 0],
    matFn: (u, v) => {
      const a = v * TAU;
      if (u > 0.2 && u < 0.55 && Math.abs(Math.sin(a)) > 0.82 && Math.sin(u * 61) > 0.1) return MAT.CHAMBER;
      return Math.cos(a) > 0.25 ? MAT.NACRE : MAT.OBSIDIAN;
    },
  });
  // dorsal armour petals overlapping along the head
  for (let i = 0; i < 7; i++) {
    const t0 = 0.04 + i * 0.095, t1 = t0 + 0.19;
    geo.surface((u, v) => {
      const t = lerp(t0, t1, u);
      const h = headAt(t);
      const a = (v - 0.5) * (1.9 - u * 1.1);
      const lift = 5 + 20 * u * u;
      return V3(h.x, h.y + Math.cos(a) * (h.hy + lift), Math.sin(a) * (h.hz + lift * 0.55));
    }, 24, 32, MAT.NACRE, { flip: true, data: (u, v) => [u * 14 + i * 3, v * 6, 0] });
    geo.surface((u, v) => {
      const t = lerp(t0, t1, u);
      const h = headAt(t);
      const a = (v - 0.5) * (1.9 - u * 1.1);
      const shut = Math.pow(Math.sin(Math.PI * clamp(v, 0.002, 0.998)) * Math.sin(Math.PI * clamp(u * 0.996 + 0.002, 0.002, 0.998)), 0.35);
      const lift = 5 + 20 * u * u - (2.5 + 2 * u * u) * shut;
      return V3(h.x, h.y + Math.cos(a) * (h.hy + lift), Math.sin(a) * (h.hz + lift * 0.55));
    }, 24, 32, MAT.OBSIDIAN, { data: (u, v) => [u * 14, v * 6, 0] });
  }

  // manta wing-fins
  const wing = (u, side) => {
    const xle = 300 - 600 * Math.pow(u, 1.5) + 36 * Math.sin(u * Math.PI);
    const xte = -150 - 290 * Math.pow(u, 0.85) + 22 * Math.sin(u * 17) * u;
    const z = side * (55 + 505 * u);
    const y = apC.y + 20 + 190 * u * u * u - 58 * Math.sin(u * Math.PI * 0.9);
    return { xle, xte, z, y, th: 34 * Math.pow(1 - u, 0.9) + 2.2 };
  };
  for (const side of [1, -1]) {
    for (const top of [1, -1]) {
      geo.surface((u, v) => {
        const w = wing(u, side);
        const x = lerp(w.xle, Math.min(w.xte, w.xle - 4), v);
        const prof = Math.pow(Math.sin(Math.PI * Math.min(0.9996, v * 0.999 + 0.0003)), 0.55);
        // ribs radiating from the shoulder
        const rib = Math.pow(Math.max(0, Math.cos((v * 9 - u * 3.5) * Math.PI)), 14) * 11 * (1 - u * 0.75);
        const f = (v * 26 + u * 2) % 1;
        const growth = 1.3 * (sstep(0, 0.7, f) - sstep(0.8, 1, f)) * (1 - u * 0.6);
        const shut = Math.min(1, Math.min(v, 1 - v) * 22);
        return V3(x, w.y + top * (w.th * prof * 0.5 + (rib * (top > 0 ? 1 : 0.4) + growth) * shut), w.z);
      }, 120, 80, MAT.NACRE, {
        flip: side * top > 0,
        data: (u, v) => [v * 30 + u * 3, u * 9, u * u],
        matFn: (u, v) => (top > 0 ? (v < 0.62 ? MAT.NACRE : MAT.OBSIDIAN) : v < 0.2 ? MAT.NACRE : MAT.OBSIDIAN),
      });
    }
    // trailing membrane with scalloped edge
    membraneSheet(mem, (u, v) => {
      const w = wing(u * 0.98 + 0.01, side);
      const scallop = 0.72 + 0.28 * Math.abs(Math.sin(u * Math.PI * 6.5));
      const len = (60 + 170 * Math.sin(Math.PI * u * 0.92 + 0.12)) * scallop;
      return V3(Math.min(w.xte, w.xle - 4) + 6 - len * v, w.y - 24 * v * v, w.z * (1 + 0.04 * v));
    }, 130, 26, (u, v) => clamp(u * u + v * 0.35 * u));
    // membrane finlet near the tip
    membraneSheet(mem, (u, v) => {
      const w = wing(0.72 + u * 0.26, side);
      return V3(w.xle - (w.xle - w.xte) * 0.45 - v * 90 * (1 - u * 0.4), w.y + v * (85 - 40 * u), w.z * (1 + 0.05 * v));
    }, 30, 14, (u) => 0.7 + u * 0.3);
    // load-bearing spars fanning from the shoulder, and a thick leading edge
    {
      const spar = (fu, fv, r0, r1, lift) => {
        let prev = null;
        for (let i = 0; i <= 28; i++) {
          const k = i / 28;
          const u = fu(k), v = fv(k);
          const w = wing(u, side);
          const prof = Math.pow(Math.sin(Math.PI * Math.min(0.9996, v * 0.999 + 0.0003)), 0.55);
          const p = V3(lerp(w.xle, Math.min(w.xte, w.xle - 4), v), w.y + w.th * prof * 0.5 + lift * (1 - k), w.z);
          if (prev) geo.cyl(prev, p, lerp(r0, r1, (i - 1) / 28), lerp(r0, r1, k), 10, MAT.RIDGE, false, { p1: i });
          prev = p;
        }
      };
      spar((k) => k * 0.985, () => 0.015, 15, 1.6, 0);
      for (let s = 1; s <= 4; s++) spar((k) => k * (0.92 - s * 0.1), (k) => Math.min(0.96, 0.08 + s * 0.2 * Math.pow(k, 0.7) + 0.05 * s), 8.5 - s, 0.8, 5);
    }
    // wing leading-edge crystal studs
    for (let i = 0; i < 9; i++) {
      const u = 0.12 + i * 0.095;
      const w = wing(u, side);
      const base = V3(w.xle - 4, w.y, w.z);
      geo.crystal(base, base.clone().add(V3(34 - i * 2, 4, side * 6)), 4.8 - i * 0.3, 6, MAT.CRYSTAL, { p1: i });
      const vi = geo.count;
      void vi;
    }
  }

  // crown of crystal spines around the crest of the shell
  const spine = (th, psi, len, rad, lean) => {
    const base = arkSpiral(th, psi);
    const centre = arkSpiral(th, psi).lerp(arkSpiral(th, psi + Math.PI), 0.5);
    const n = base.clone().sub(centre).normalize();
    const dir = n.clone().add(lean).normalize();
    const b = base.clone().addScaledVector(n, -rad * 0.9);
    geo.crystal(b, b.clone().addScaledVector(dir, len), rad, 6, MAT.CRYSTAL, { p1: len });
    for (let k = 0; k < 4; k++) {
      const off = V3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(rad * 1.4);
      const d2 = dir.clone().add(V3(rng.range(-0.3, 0.3), rng.range(-0.3, 0.3), rng.range(-0.35, 0.35))).normalize();
      geo.crystal(b.clone().add(off), b.clone().add(off).addScaledVector(d2, len * rng.range(0.18, 0.45)), rad * rng.range(0.28, 0.5), 6, MAT.CRYSTAL, { p1: len });
    }
  };
  for (let i = 0; i < 13; i++) {
    const th = ARK.thMax - 0.45 - (i / 12) * 4.1;
    const len = 100 + 190 * Math.pow(Math.sin((i + 0.8) / 13.6 * Math.PI), 1.3) + rng.range(-20, 25);
    spine(th, 0.0, len, 9 + len * 0.032, V3(-0.15, 0.12, 0));
    if (i % 2 === 0 && i > 1) {
      for (const s of [1, -1]) spine(th + 0.12, s * 0.62, len * 0.52, 6 + len * 0.018, V3(-0.22, 0.05, s * 0.12));
    }
  }

  // seed pods and tendrils under the head
  for (let i = 0; i < 9; i++) {
    const t = 0.08 + i * 0.075;
    const h = headAt(t);
    for (const s of [1, -1]) {
      const c = V3(h.x, h.y - h.hy * 0.82, s * h.hz * 0.55);
      geo.ellipsoid(c, 30 - i * 2.2, 13 - i, 12 - i * 0.9, 24, 14, MAT.OBSIDIAN, { p1: i * 5 });
      geo.crystal(c.clone().add(V3(22 - i * 1.6, -4, 0)), c.clone().add(V3(50 - i * 3, -14, s * 3)), 3.5, 6, MAT.CRYSTAL, { p1: 30 });
    }
  }
  // tall rear sails
  for (const s of [1, -1]) {
    membraneSheet(mem, (u, v) => {
      const th = ARK.thMax - 2.4 - u * 2.3;
      const base = arkSpiral(th, s * 0.34);
      const c = ARK.C;
      const out = base.clone().sub(c).normalize();
      const len = 70 + 190 * Math.sin(Math.PI * (u * 0.85 + 0.08)) * (0.8 + 0.2 * Math.abs(Math.sin(u * 22)));
      return base.addScaledVector(out, v * len).add(V3(-v * v * 90, 0, s * v * 45));
    }, 80, 20, (u, v) => v * 0.25);
  }
  // prow lance emitter
  const tip = V3(660, headAt(1).y, 0);
  geo.ellipsoid(tip.clone().add(V3(6, 0, 0)), 15, 7, 7, 20, 12, MAT.EMITTER);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + Math.PI / 2;
    const off = V3(0, Math.sin(a) * 14, Math.cos(a) * 14);
    geo.crystal(tip.clone().add(V3(-44, 0, 0)).add(off), tip.clone().add(V3(72, off.y * 0.25, off.z * 0.25)), 7.5, 6, MAT.CRYSTAL, { p1: 20 });
  }
  // bridge blister with figures and glyphs, just above the aperture
  {
    const c = V3(230, headAt(0.4).y + headAt(0.4).hy + 6, 0);
    for (let i = 0; i < 4; i++) pilotFigure(geo, c.clone().add(V3(rng.range(-12, 12), -3, -14 + i * 9)), 4.2);
    holoPanel(holo, c.clone().add(V3(16, 3, 0)), V3(0, 0, 14), V3(0, 9, 0), 2);
  }

  const emitter = V3(740, headAt(1).y, 0);
  return veylShip('ark', geo, uniforms, { membraneGeo: mem, holoGeo: holo, emitter, drive: V3(-440, 60, 0), radius: 700, halfExtents: V3(660, 330, 600) });
}

// =============================== LANCER =======================================
function buildLancer(seed) {
  const rng = makeRng(0x1a0 + seed * 37);
  const uniforms = makeShipUniforms({ uDetail: { value: 0.3 }, uSeed: { value: hashI(seed, 5) * 7 }, uBreath: { value: 2.2 } });
  const geo = new Geo();
  const mem = new Geo();
  const L = rng.range(232, 268), twist = rng.range(0.25, 0.8) * rng.sign(), flat = rng.range(0.55, 0.74), bulge = rng.range(0.55, 0.78);
  const nRidge = rng.int(3, 5);
  const prof = (t) => {
    const w = 25 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, 0.001, 0.999), bulge)), 0.75) * (1 - 0.32 * t) + 0.6;
    return w;
  };
  const body = (u, v) => {
    const x = (u - 0.5) * L;
    const a = v * TAU;
    const tw = twist * (u - 0.5);
    const w = prof(u);
    const f = (u * 46 + Math.sin(a * 2) * 0.6) % 1;
    const ridge = 1 + 0.2 * Math.pow(Math.max(0, Math.cos(a * nRidge)), 10) * Math.sin(Math.PI * u) + 0.028 * (sstep(0, 0.75, f) - sstep(0.82, 1, f));
    const y = Math.cos(a) * w * flat * ridge, z = Math.sin(a) * w * ridge;
    return V3(x, y * Math.cos(tw) - z * Math.sin(tw), y * Math.sin(tw) + z * Math.cos(tw));
  };
  geo.surface(body, 190, 72, MAT.NACRE, {
    flip: true,
    data: (u, v) => [u * 50, v * 10, 0],
    matFn: (u, v) => {
      const a = v * TAU;
      if (u > 0.3 && u < 0.58 && Math.abs(Math.sin(a)) > 0.88 && Math.sin(u * 90) > 0.2) return MAT.CHAMBER;
      return Math.cos(a * nRidge) > -0.35 ? MAT.NACRE : MAT.OBSIDIAN;
    },
  });
  // blade petals sweeping back from the shoulders
  const nBlade = rng.int(3, 4);
  for (let k = 0; k < nBlade; k++) {
    const base = (k / nBlade) * TAU + Math.PI / nBlade;
    const len = rng.range(0.34, 0.46), reach = rng.range(20, 34);
    for (const s of [1, -1]) {
      geo.surface((u, v) => {
        const t = lerp(0.46, 0.46 - len, u);
        const tw = twist * (t - 0.5);
        // a sickle: the chord narrows to a point and the edges curl round with it
        const a = base + tw + (v - 0.5) * 0.58 * Math.pow(1 - u, 1.15) + 0.2 * u * u * Math.sign(twist);
        const r = prof(t) * lerp(flat, 1, Math.pow(Math.sin(base), 2)) + 1.5 + reach * Math.pow(u, 1.7) * (1 - Math.abs(v - 0.5) * 0.8 * (1 - u * u * u))
          + s * 0.9 * (1 - u) * Math.sin(v * Math.PI) + 4 * Math.sin(u * Math.PI);
        return V3((t - 0.5) * L - u * u * 30 - Math.pow(Math.abs(v - 0.5) * 2, 2) * 16 * Math.sin(u * Math.PI), Math.cos(a) * r, Math.sin(a) * r);
      }, 44, 14, MAT.NACRE, { flip: s < 0, data: (u, v) => [u * 20, v * 3, u * u * 0.18] });
    }
  }
  // stern membrane sails
  for (let k = 0; k < 3; k++) {
    const base = (k / 3) * TAU + 0.5;
    membraneSheet(mem, (u, v) => {
      const t = lerp(0.3, 0.02, u);
      const tw = twist * (t - 0.5);
      const a = base + tw;
      const r = prof(t) * flat + v * (36 * Math.sin(Math.PI * (u * 0.8 + 0.15))) * (0.8 + 0.2 * Math.abs(Math.sin(u * 19)));
      return V3((t - 0.5) * L - v * v * 34, Math.cos(a) * r, Math.sin(a) * r);
    }, 50, 14, (u, v) => v * 0.12);
  }
  // crystal lance at the prow
  const nose = L / 2;
  geo.ellipsoid(V3(nose + 4, 0, 0), 8, 2.6, 2.6, 16, 10, MAT.EMITTER);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + 0.4;
    const off = V3(0, Math.sin(a) * 6.5, Math.cos(a) * 6.5);
    geo.crystal(V3(nose - 36, 0, 0).add(off), V3(nose + 36, off.y * 0.2, off.z * 0.2), 2.8, 6, MAT.CRYSTAL, { p1: 40 });
  }
  // dorsal spines
  const nSp = rng.int(3, 6);
  for (let i = 0; i < nSp; i++) {
    const t = 0.34 + i * 0.07;
    const tw = twist * (t - 0.5);
    const up = V3(0, Math.cos(tw), Math.sin(tw));
    const b = V3((t - 0.5) * L, 0, 0).addScaledVector(up, prof(t) * flat * 0.9);
    const h = rng.range(12, 30), back = rng.range(20, 44), r = rng.range(1.5, 2.6);
    const tip = b.clone().addScaledVector(up, h).add(V3(-back, 0, 0));
    geo.crystal(b, tip, r, 5, MAT.CRYSTAL, { p1: 20 });
    for (let k = 0; k < 4; k++) {
      const o = V3(rng.range(-6, 6), rng.range(-2, 1), rng.range(-3, 3));
      const t2 = tip.clone().sub(b).multiplyScalar(rng.range(0.22, 0.55)).add(V3(rng.range(-5, 5), rng.range(-3, 5), rng.range(-6, 6)));
      geo.crystal(b.clone().add(o), b.clone().add(o).add(t2), r * rng.range(0.3, 0.55), 5, MAT.CRYSTAL, { p1: 20 });
    }
  }
  geo.ellipsoid(V3(-L / 2 + 5, 0, 0), 6, 5, 7, 16, 10, MAT.EMITTER, { p1: 1 });
  return veylShip('lancer', geo, uniforms, { membraneGeo: mem, emitter: V3(nose + 14, 0, 0), drive: V3(-L / 2 - 6, 0, 0), radius: L * 0.62, length: L, halfExtents: V3(L * 0.58, 40, 48) });
}

// =============================== GLAIVE =======================================
// tall, slender seated figure; luminous only at its edges. c = hips, +X forward.
function pilotFigure(geo, c, k = 1) {
  const P = (x, y, z) => V3(c.x + x * k, c.y + y * k, c.z + z * k);
  const M = MAT.PILOT;
  // smooth tapered tube through a Catmull-Rom path
  const limb = (pts, radii, seg = 10) => {
    const path = new THREE.CatmullRomCurve3(pts);
    const n = 14;
    let prev = path.getPoint(0), pr = radii[0];
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const q = path.getPoint(u);
      const f = u * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(f));
      const r = lerp(radii[j], radii[j + 1], f - j);
      geo.cyl(prev, q, pr * k, r * k, seg, M, false);
      if (i < n) geo.ellipsoid(q, r * k, r * k, r * k, 8, 6, M);
      prev = q; pr = r;
    }
  };
  // mantled torso: elliptical sections, narrow waist, wide thin shoulders
  const sec = [[0.0, 0.15, 0.17, -0.02], [0.09, 0.095, 0.125, -0.035], [0.2, 0.07, 0.095, -0.055], [0.3, 0.095, 0.14, -0.065],
    [0.39, 0.1, 0.2, -0.075], [0.445, 0.07, 0.235, -0.085], [0.485, 0.045, 0.13, -0.08], [0.51, 0.028, 0.05, -0.07]];
  geo.surface((u, v) => {
    const f = v * (sec.length - 1), j = Math.min(sec.length - 2, Math.floor(f)), t = f - j;
    const A = sec[j], B = sec[j + 1];
    const a = u * TAU;
    const fold = 1 + 0.07 * Math.sin(a * 7 + v * 5) * (1 - v);
    return P(lerp(A[3], B[3], t) + Math.cos(a) * lerp(A[1], B[1], t) * fold, lerp(A[0], B[0], t), -Math.sin(a) * lerp(A[2], B[2], t) * fold);
  }, 40, 42, M);
  // high collar rising behind the neck
  for (const flip of [false, true]) {
    geo.surface((u, v) => {
      const w = (u - 0.5) * 2;
      const h = 0.44 + v * 0.23 * (1 - 0.55 * w * w);
      const x = -0.12 - v * 0.075 + w * w * 0.07 * (1 - v * 0.4);
      return P(x, h, w * (0.17 - 0.07 * v));
    }, 18, 12, M, { flip });
  }
  // long neck, elongated head, tapering face
  limb([P(-0.075, 0.49, 0), P(-0.05, 0.58, 0), P(-0.025, 0.66, 0)], [0.032, 0.025, 0.03]);
  geo.ellipsoid(P(-0.015, 0.745, 0), 0.082 * k, 0.125 * k, 0.072 * k, 28, 20, M);
  limb([P(0.0, 0.72, 0), P(0.035, 0.66, 0), P(0.045, 0.625, 0)], [0.055, 0.028, 0.008]);
  // swept crest, three blades
  limb([P(0.02, 0.84, 0), P(-0.09, 0.9, 0), P(-0.21, 0.92, 0), P(-0.34, 0.885, 0)], [0.04, 0.05, 0.028, 0.003]);
  for (const s of [1, -1]) {
    limb([P(-0.02, 0.8, s * 0.05), P(-0.11, 0.825, s * 0.085), P(-0.25, 0.81, s * 0.095)], [0.022, 0.017, 0.002], 6);
    // arms reaching to the control horns, long fingers
    limb([P(-0.08, 0.43, s * 0.215), P(-0.03, 0.31, s * 0.27), P(0.04, 0.19, s * 0.27)], [0.04, 0.026, 0.021], 8);
    limb([P(0.04, 0.19, s * 0.27), P(0.2, 0.2, s * 0.22), P(0.37, 0.255, s * 0.15)], [0.022, 0.02, 0.012], 8);
    for (let f = 0; f < 3; f++) {
      limb([P(0.37, 0.255, s * 0.15), P(0.43, 0.285 + f * 0.012, s * (0.135 + f * 0.022)), P(0.49, 0.262 + f * 0.016, s * (0.115 + f * 0.036))], [0.0085, 0.006, 0.002], 5);
    }
    // drawn-up knees
    limb([P(0.0, 0.03, s * 0.09), P(0.22, 0.13, s * 0.15), P(0.42, 0.17, s * 0.15)], [0.065, 0.045, 0.034], 8);
    limb([P(0.42, 0.17, s * 0.15), P(0.58, 0.03, s * 0.13), P(0.72, -0.06, s * 0.11)], [0.034, 0.025, 0.016], 8);
  }
}
function holoPanel(geo, c, ex, ey, id) {
  const a = c.clone().addScaledVector(ex, -0.5).addScaledVector(ey, -0.5);
  const b = a.clone().add(ex), cc = b.clone().add(ey), d = a.clone().add(ey);
  const n = V3().crossVectors(ex, ey).normalize();
  const i0 = geo.v(a, n, 28, 0, 0, id), i1 = geo.v(b, n, 28, 1, 0, id), i2 = geo.v(cc, n, 28, 1, 1, id), i3 = geo.v(d, n, 28, 0, 1, id);
  geo.i.push(i0, i1, i2, i0, i2, i3);
}

function buildGlaiveGeometry(variant) {
  const rng = makeRng(0x91a + variant);
  const geo = new Geo();
  const mem = new Geo();
  const holo = new Geo();
  const canopy = new Geo();
  const span = 8.4 + variant * 0.35, horn = 2.1 + variant * 0.12;
  const le = (a) => 1.9 + 6.4 * Math.pow(a, horn);
  const te = (a) => -4.9 + 13.2 * Math.pow(a, 1.75);
  for (const side of [1, -1]) {
    for (const top of [1, -1]) {
      geo.surface((u, v) => {
        const xl = le(u), xt = Math.min(te(u), xl - 0.03);
        const x = lerp(xl, xt, v);
        const th = (0.78 * Math.pow(1 - u, 0.8) + 0.035) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(0.9995, v * 0.999 + 0.0004))), 0.62);
        const f = (v * 13 + u * 1.5) % 1;
        const growth = 0.022 * (sstep(0, 0.7, f) - sstep(0.8, 1, f)) * (1 - u);
        const y = -0.12 + 0.55 * u * u + top * (th * 0.5 + growth * Math.min(1, Math.min(v, 1 - v) * 20));
        return V3(x, y, side * (0.55 + span * u * (1 - 0.05 * u)));
      }, 64, 36, MAT.NACRE, {
        flip: side * top > 0,
        data: (u, v) => [v * 11 + u * 2, u * 7, 0],
        matFn: (u, v) => (top > 0 ? (v < 0.42 ? MAT.NACRE : MAT.OBSIDIAN) : v < 0.2 ? MAT.NACRE : MAT.OBSIDIAN),
      });
    }
    // razor edge strip
    for (let i = 0; i < 24; i++) {
      const u0 = i / 24, u1 = (i + 1) / 24;
      const p = (u) => V3(le(u), -0.12 + 0.55 * u * u, side * (0.55 + span * u * (1 - 0.05 * u)));
      geo.cyl(p(u0), p(u1), 0.075 * (1 - u0 * 0.35), 0.075 * (1 - u1 * 0.35), 6, MAT.RIDGE, false);
    }
    // horn emitters
    const tipP = V3(le(1), 0.43, side * (0.55 + span * 0.95));
    const root = V3(le(1), 0.43, side * (0.55 + span * 0.95));
    geo.crystal(root.clone().add(V3(-0.5, 0, -side * 0.06)), root.clone().add(V3(1.5, 0.04, side * 0.03)), 0.12, 6, MAT.CRYSTAL, { p1: 3 });
    geo.ellipsoid(root.clone().add(V3(-0.1, 0, 0)), 0.2, 0.09, 0.1, 10, 8, MAT.EMITTER);
    // small membrane fins
    membraneSheet(mem, (u, v) => {
      const a = 0.14 + u * 0.4;
      const z = side * (0.55 + span * a);
      return V3(te(a) + 0.15 - v * (1.7 * Math.sin(Math.PI * (u * 0.85 + 0.1))) * (0.75 + 0.25 * Math.abs(Math.sin(u * 15))), -0.12 + 0.55 * a * a - v * v * 0.2, z);
    }, 24, 8);
    membraneSheet(mem, (u, v) => V3(-3.2 - u * 2.2 - v * v * 1.7, 0.5 + v * (1.9 - u * 0.8), side * (0.55 + v * 0.9 + u * 0.1)), 14, 10);
  }
  // central spindle with a recessed cockpit
  const spindle = (u, v) => {
    const x = lerp(-6.4, 6.4, u);
    const a = v * TAU;
    const t = Math.sin(Math.PI * clamp(Math.pow(u, 0.9), 0.0005, 0.9995));
    const w = 1.12 * Math.pow(t, 0.62) + 0.03;
    let h = 0.86 * Math.pow(t, 0.7) + 0.02;
    const cock = sstep(-0.2, 0.6, x) * (1 - sstep(3.4, 4.3, x));
    let y = Math.cos(a) * h;
    if (y > 0) y = lerp(y, Math.min(y, 0.22 + 0.2 * Math.pow(Math.abs(Math.sin(a)), 2)), cock);
    const f = (u * 30 + Math.sin(a * 2) * 0.4) % 1;
    const r = 1 + 0.025 * (sstep(0, 0.75, f) - sstep(0.82, 1, f));
    return V3(x, y * r, Math.sin(a) * w * r);
  };
  geo.surface(spindle, 96, 48, MAT.NACRE, {
    flip: true,
    data: (u, v) => [u * 26, v * 6, 0],
    matFn: (u, v) => (Math.cos(v * TAU) > 0.75 && u > 0.52 && u < 0.8 ? MAT.OBSIDIAN : Math.abs(Math.sin(v * TAU * 2)) > 0.55 ? MAT.NACRE : MAT.OBSIDIAN),
  });
  // smoked canopy: a long teardrop, pointed forward, over a sunken cockpit
  const CX = 1.55, CF = 2.25, CR = 1.35, CW = 0.64, CH = 0.9, CY = 0.35;
  const canX = (ca) => CX + (ca > 0 ? Math.pow(ca, 0.9) * CF : ca * CR);
  const canopyPt = (a, ph) => {
    const ca = Math.cos(a), x = canX(Math.cos(ph) * ca);
    const fwdT = sstep(1.7, 3.8, x);
    return V3(x, CY + Math.pow(Math.max(0, Math.sin(ph)), 0.92) * CH * (1 - 0.42 * fwdT), -Math.cos(ph) * Math.sin(a) * CW * (1 - 0.3 * fwdT));
  };
  for (let i = 0; i < 48; i++) {
    const p = (k) => {
      const q = canopyPt((k / 48) * TAU, 0);
      q.y += 0.05 * Math.cos((k / 48) * TAU * 2);
      return q;
    };
    geo.cyl(p(i), p(i + 1), 0.055, 0.055, 7, MAT.RIDGE, false);
  }
  canopy.surface((u, v) => canopyPt(u * TAU, v * (Math.PI / 2)), 72, 24, MAT.OBSIDIAN, {});
  // two grown ribs across the glass
  for (const xr of [0.6, 2.55]) {
    let prev = null;
    for (let i = 0; i <= 20; i++) {
      const ph = (i / 20) * Math.PI;
      // find the section of the canopy at x = xr
      const rel = xr > CX ? Math.pow((xr - CX) / CF, 1 / 0.9) : -(CX - xr) / CR;
      const cph = Math.max(Math.abs(rel), Math.abs(Math.cos(ph)));
      const b = Math.acos(clamp(cph, 0, 1));
      const ang = Math.acos(clamp(rel / Math.max(Math.cos(b), 1e-3), -1, 1)) * (i <= 10 ? -1 : 1);
      const q = canopyPt(ang, b);
      q.y += 0.008;
      if (prev) geo.cyl(prev, q, 0.01, 0.01, 6, MAT.RIDGE, false);
      prev = q;
    }
  }
  // cockpit tub: dark liner that hides the hull skin under the glass
  geo.surface((u, v) => {
    const a = u * TAU;
    const q = canopyPt(a, 0);
    const x = lerp(CX, q.x, v), z = q.z * v;
    return V3(x, 0.305 + 0.045 * Math.pow(v, 6), z);
  }, 72, 8, MAT.TUB, { flip: true });
  // seat: a thin curved shell cupping the back
  for (const flip of [false, true]) {
    geo.surface((u, v) => {
      const w = (u - 0.5) * 2;
      return V3(0.93 - v * 0.2 + w * w * 0.2, 0.31 + v * 0.34 * (1 - 0.5 * w * w), w * (0.3 - 0.16 * v));
    }, 20, 16, MAT.TUB, { flip });
  }
  pilotFigure(geo, V3(1.24, 0.31, 0), 0.96);
  for (const s of [1, -1]) {
    geo.cyl(V3(2.12, 0.3, s * 0.3), V3(1.73, 0.54, s * 0.15), 0.03, 0.014, 8, MAT.RIDGE);
    geo.ellipsoid(V3(1.72, 0.548, s * 0.147), 0.008, 0.008, 0.008, 6, 5, MAT.EMITTER);
  }
  // glyph holograms arrayed around the pilot
  holoPanel(holo, V3(2.36, 0.86, 0), V3(0.03, 0, 0.5), V3(-0.09, 0.37, 0), 1);
  holoPanel(holo, V3(1.82, 0.86, -0.4), V3(0.52, 0, 0.05), V3(0, 0.33, 0.09), 2);
  holoPanel(holo, V3(2.28, 0.6, -0.36), V3(0.36, 0, 0.09), V3(0, 0.19, 0.06), 3);
  holoPanel(holo, V3(1.98, 0.57, 0.4), V3(0.32, 0, -0.07), V3(0, 0.17, -0.06), 2);
  holoPanel(holo, V3(1.9, 0.72, 0.17), V3(0.02, 0, 0.16), V3(-0.03, 0.15, 0), 1);
  holoPanel(holo, V3(1.05, 0.9, -0.42), V3(0.34, 0, -0.03), V3(0, 0.26, 0.07), 3);
  // stern drive nodes
  geo.ellipsoid(V3(-6.0, 0, 0), 0.42, 0.3, 0.34, 14, 10, MAT.EMITTER);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * TAU + Math.PI / 2;
    geo.crystal(V3(-5.1, Math.sin(a) * 0.5, Math.cos(a) * 0.55), V3(-7.6, Math.sin(a) * 0.75, Math.cos(a) * 0.8), 0.17, 6, MAT.CRYSTAL, { p1: 2 });
  }
  void rng;
  return { geo, mem, holo, canopy, span };
}

const GLAIVE_CACHE = [];
function buildGlaive(index, hero = false) {
  const variant = hero ? 0 : 1 + (index % 3);
  if (!GLAIVE_CACHE[variant]) GLAIVE_CACHE[variant] = buildGlaiveGeometry(variant);
  const g = GLAIVE_CACHE[variant];
  const uniforms = makeShipUniforms({
    uDetail: { value: 0.045 }, uSeed: { value: hero ? 0.5 : hashI(index, 9) * 11 }, uHero: { value: hero ? 1 : 0 }, uBreath: { value: 0.06 },
  });
  return veylShip('glaive', g.geo, uniforms, {
    membraneGeo: g.mem, holoGeo: g.holo, canopyGeo: g.canopy, radius: 11, drive: V3(-6.6, 0, 0),
    emitters: [V3(9.6, 0.45, 0.55 + g.span * 0.95), V3(9.6, 0.45, -(0.55 + g.span * 0.95))], halfExtents: V3(9, 3, 10),
  });
}
