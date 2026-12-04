// ---------------------------------------------------------------------------
// planet.js — Kessra (ringed gas giant), its rings, the moon Iolu and the star.
// Everything here is analytic ray tracing in kilometres in the planet frame:
// planet centre at the origin, +Y = spin axis = ring-plane normal.
// ---------------------------------------------------------------------------
const PLANET_R = 97000;          // km (about 1.4 x Jupiter)
const OBLATE = 0.94;             // polar / equatorial radius
const RING_IN = 1.23, RING_OUT = 2.34; // in planet radii
const SUN_DIR = new THREE.Vector3(0.915, 0.335, 0.223).normalize();
const SUN_E = 5.0;               // solar irradiance (scene units)
const MOON = { pos: new THREE.Vector3(), radius: 1350 };

// Great storm (lat, lon in degrees); lon = atan2(x, z).
const STORM = { lat: 18, lon: 13, rx: 0.17, ry: 0.088 };
const dirFromLatLon = (latDeg, lonDeg) => {
  const la = latDeg * DEG, lo = lonDeg * DEG;
  return new THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
};

const srgbToLin = (v) => Math.pow(v / 255, 2.2);

// ---------------- cloud band palette (1D, indexed by latitude) ---------------
function makeBandTexture() {
  const N = 2048;
  const data = new Float32Array(N * 4);
  const rng = makeRng(0xba2d);
  // [lat from, lat to, r, g, b, turbulence]
  const bands = [
    [-90, -66, 72, 78, 84, 1.0], [-66, -57, 96, 100, 100, 0.9], [-57, -51, 150, 134, 112, 0.8],
    [-51, -45, 92, 112, 112, 0.7], [-45, -39, 186, 166, 134, 0.6], [-39, -33, 134, 96, 70, 0.75],
    [-33, -27, 204, 190, 162, 0.45], [-27, -24, 156, 122, 90, 0.8], [-24, -19, 228, 214, 184, 0.35],
    [-19, -9, 150, 104, 72, 1.0], [-9, -6.5, 196, 150, 108, 0.8], [-6.5, 6.5, 226, 205, 164, 0.55],
    [-1.4, 1.4, 190, 158, 118, 0.7], [6.5, 9, 186, 134, 92, 0.85], [9, 16, 134, 90, 62, 1.0],
    [16, 24, 224, 208, 176, 0.4], [24, 27.5, 118, 142, 138, 0.8], [27.5, 33, 205, 182, 142, 0.5],
    [33, 38, 150, 108, 76, 0.75], [38, 44, 196, 180, 150, 0.5], [44, 49, 86, 106, 110, 0.7],
    [49, 55, 160, 142, 118, 0.8], [55, 66, 104, 106, 104, 0.9], [66, 90, 70, 76, 86, 1.0],
  ];
  const col = new Array(N).fill(null).map(() => [0, 0, 0, 0]);
  for (let i = 0; i < N; i++) {
    const lat = -90 + (180 * (i + 0.5)) / N;
    for (const b of bands) if (lat >= b[0] && lat < b[1]) col[i] = [b[2], b[3], b[4], b[5]];
  }
  // soften edges
  const blurred = col.map((_, i) => {
    const acc = [0, 0, 0, 0];
    let w = 0;
    for (let k = -9; k <= 9; k++) {
      const j = clamp(i + k, 0, N - 1);
      const wk = Math.exp(-(k * k) / 24);
      for (let c = 0; c < 4; c++) acc[c] += col[j][c] * wk;
      w += wk;
    }
    return acc.map((v) => v / w);
  });
  // thin sub-bands (ringlet-like zonal striations)
  const stripes = [];
  for (let s = 0; s < 260; s++) {
    stripes.push([rng.range(-82, 82), rng.range(0.12, 1.1), rng.range(-0.2, 0.2), rng.range(-0.06, 0.06)]);
  }
  for (let s = 0; s < 340; s++) {
    stripes.push([rng.range(-70, 70), rng.range(0.06, 0.28), rng.range(-0.24, 0.2), rng.range(-0.05, 0.05)]);
  }
  // zonal striation: thin alternating lanes of darker, paler and bluish cloud
  const lanes = (period) => {
    const knots = Array.from({ length: Math.ceil(180 / period) + 3 }, () => rng.range(-1, 1));
    return (lat) => {
      const x = (lat + 90) / period, k = Math.floor(x), u = x - k, w = u * u * (3 - 2 * u);
      return knots[k] * (1 - w) + knots[k + 1] * w;
    };
  };
  const L1 = lanes(2.6), L2 = lanes(1.05), L3 = lanes(0.4);
  const laneRust = [138, 92, 62], laneTan = [182, 142, 100], laneWhite = [238, 229, 208], laneGrey = [124, 130, 132];
  for (let i = 0; i < N; i++) {
    const lat = -90 + (180 * (i + 0.5)) / N;
    const n = L1(lat) * 0.55 + L2(lat) * 0.65 + L3(lat) * 0.4;
    const c = blurred[i];
    const pick = L1(lat * 0.7 + 11);
    const to = n > 0 ? laneWhite : (pick > 0.25 ? laneGrey : pick > -0.25 ? laneTan : laneRust);
    const k = Math.min(0.68, Math.abs(n) * 0.72);
    for (let j = 0; j < 3; j++) c[j] = c[j] * (1 - k) + to[j] * k;
  }
  for (let i = 0; i < N; i++) {
    const lat = -90 + (180 * (i + 0.5)) / N;
    let m = 1, hue = 0;
    for (const s of stripes) {
      const d = (lat - s[0]) / s[1];
      if (Math.abs(d) < 3) {
        const g = Math.exp(-d * d);
        m += s[2] * g;
        hue += s[3] * g;
      }
    }
    const c = blurred[i];
    data[i * 4] = srgbToLin(c[0]) * m * (1 + hue);
    data[i * 4 + 1] = srgbToLin(c[1]) * m;
    data[i * 4 + 2] = srgbToLin(c[2]) * m * (1 - hue);
    data[i * 4 + 3] = c[3];
  }
  const tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// ---------------- vortex list for the flow field ------------------------------
function makeVortices() {
  const rng = makeRng(0x70e7);
  const list = []; // [dir, radius(rad), strength, aspect]
  list.push({ d: dirFromLatLon(STORM.lat, STORM.lon), r: 0.125, s: 1.9, a: 1.85 });
  list.push({ d: dirFromLatLon(-31, 36), r: 0.052, s: -1.25, a: 1.4 });
  list.push({ d: dirFromLatLon(-31.5, 52), r: 0.032, s: -1.1, a: 1.3 });
  list.push({ d: dirFromLatLon(37, 44), r: 0.045, s: 1.15, a: 1.5 });
  // vortex chains along band edges
  const chains = [[-45, 0.017, 17], [-39, 0.013, 21], [-24, 0.015, 15], [-9.2, 0.022, 17], [9.2, 0.024, 19],
    [24.5, 0.016, 16], [33, 0.018, 20], [44, 0.013, 22], [56, 0.02, 18], [-57, 0.022, 17]];
  chains.forEach((c, ci) => {
    const [lat, r, n] = c;
    const phase = rng.f() * 360;
    for (let i = 0; i < n; i++) {
      if (rng.chance(0.34)) continue;
      list.push({
        d: dirFromLatLon(lat + rng.range(-1.6, 1.6), phase + (i * 360) / n + rng.range(-7, 7)),
        r: r * rng.range(0.4, 1.45),
        s: (ci % 2 ? 1 : -1) * rng.range(0.4, 1.05),
        a: rng.range(1.2, 2.5),
      });
    }
  });
  return list.slice(0, 192);
}

const GLSL_SPHERE_UV = /* glsl */ `
vec2 sphereUV(vec3 p) { return vec2(atan(p.x, p.z) / (2.0 * PI) + 0.5, asin(clamp(p.y, -1.0, 1.0)) / PI + 0.5); }
vec3 uvSphere(vec2 uv) {
  float lo = (uv.x - 0.5) * 2.0 * PI, la = (uv.y - 0.5) * PI;
  return vec3(cos(la) * sin(lo), sin(la), cos(la) * cos(lo));
}`;

function bakePlanet(texW, bandTex) {
  const vort = makeVortices();
  const nV = vort.length;
  const vData = new Float32Array(nV * 2 * 4);
  vort.forEach((v, i) => {
    vData.set([v.d.x, v.d.y, v.d.z, v.r], i * 4);
    vData.set([v.s, v.a, 0, 0], (nV + i) * 4);
  });
  const vTex = new THREE.DataTexture(vData, nV, 2, THREE.RGBAFormat, THREE.FloatType);
  vTex.needsUpdate = true;

  // 1) velocity field (tangent vectors), baked once
  const velRT = makeRT(texW >> 1, texW >> 2, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping });
  const velPass = makePass(/* glsl */ `
    ${GLSL_COMMON}
    ${GLSL_SNOISE}
    ${GLSL_SPHERE_UV}
    in vec2 vUv;
    uniform sampler2D uVort;
    layout(location = 0) out vec4 o;
    float jetU(float lat) {
      float d = lat * 57.29578;
      float u = 0.0;
      u += 0.62 * exp(-pow(d / 7.0, 2.0));
      u -= 0.55 * exp(-pow((abs(d) - 11.5) / 3.2, 2.0));
      u += 0.48 * exp(-pow((d - 20.0) / 3.0, 2.0)) + 0.40 * exp(-pow((d + 20.5) / 3.0, 2.0));
      u -= 0.34 * exp(-pow((abs(d) - 29.0) / 3.0, 2.0));
      u += 0.36 * exp(-pow((abs(d) - 36.5) / 2.8, 2.0));
      u -= 0.30 * exp(-pow((abs(d) - 44.0) / 2.8, 2.0));
      u += 0.24 * exp(-pow((abs(d) - 52.0) / 3.0, 2.0));
      u += 0.07 * sin(d * 0.9) * smoothstep(75.0, 30.0, abs(d));
      return u;
    }
    void main() {
      vec3 p = uvSphere(vUv);
      float lat = asin(p.y);
      vec3 e = normalize(vec3(p.z, 0.0, -p.x) + 1e-6);
      vec3 v = e * jetU(lat) * 0.55;
      // turbulence: curl of a scalar potential on the sphere
      float band = 0.45 + 0.55 * smoothstep(0.0, 0.5, abs(sin(lat * 11.0)));
      vec3 g, acc = vec3(0.0);
      float amp = 1.0, f = 5.0;
      for (int i = 0; i < 5; i++) {
        snoiseG(p * vec3(f, f * 1.7, f) + float(i) * 7.3, g);
        acc += g * vec3(1.0, 1.7, 1.0) * amp * 0.5 / pow(f / 5.0, 0.15);
        f *= 2.05; amp *= 0.62;
      }
      v += cross(p, acc) * 0.031 * band * (1.0 + 1.4 * smoothstep(0.8, 1.25, abs(lat)));
      // ragged the eddies: each one is felt through a turbulent displacement
      vec3 ragged = vec3(snoise(p * 47.0), snoise(p * 47.0 + 11.0), snoise(p * 47.0 + 23.0))
        + 0.5 * vec3(snoise(p * 113.0 + 5.0), snoise(p * 113.0 + 17.0), snoise(p * 113.0 + 31.0));
      int n = textureSize(uVort, 0).x;
      for (int i = 0; i < ${nV}; i++) {
        vec4 a = texelFetch(uVort, ivec2(i, 0), 0);
        vec4 b = texelFetch(uVort, ivec2(i, 1), 0);
        vec3 c = a.xyz;
        float r = a.w;
        if (dot(c, p) < cos(min(r * 4.0, 3.0))) continue;
        vec3 ce = normalize(vec3(c.z, 0.0, -c.x));
        vec3 cn = cross(c, ce);
        vec3 d3 = p - c + ragged * r * 0.27;
        vec2 d = vec2(dot(d3, ce) / b.y, dot(d3, cn));
        float rr = length(d) / r;
        float swirl = b.x * rr * exp(-rr * rr * 0.9) * 1.9;
        vec2 t = vec2(-d.y, d.x) / max(length(d), 1e-6);
        v += (ce * t.x * b.y + cn * t.y) * swirl * 0.33 / b.y * 1.4;
      }
      v -= p * dot(v, p);
      o = vec4(v, 1.0);
    }`, { uVort: { value: vTex } });
  renderTiled(velPass, velRT, 4, 4);

  // 2) albedo + cloud height by backward advection through the flow
  const rt = new THREE.WebGLRenderTarget(texW, texW >> 1, {
    type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false,
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping,
  });
  rt.texture.anisotropy = 8;
  const pass = makePass(/* glsl */ `
    ${GLSL_COMMON}
    ${GLSL_SNOISE}
    ${GLSL_SPHERE_UV}
    in vec2 vUv;
    uniform sampler2D uVel, uBand;
    uniform vec3 uStormDir;
    layout(location = 0) out vec4 o;
    float fbmS(vec3 p, int oct) {
      float s = 0.0, a = 0.5;
      for (int i = 0; i < 8; i++) {
        if (i >= oct) break;
        s += a * snoise(p);
        p = p * 2.03 + vec3(3.1, 1.7, 5.9);
        a *= 0.55;
      }
      return s;
    }
    vec3 lin2srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
    void main() {
      vec3 p = uvSphere(vUv);
      vec3 q = p;
      float turbAcc = 0.0;
      const int N = 56;
      float dt = 0.0052;
      for (int i = 0; i < N; i++) {
        vec3 v = textureLod(uVel, sphereUV(q), 0.0).xyz;
        // midpoint step keeps vortices tight
        vec3 qm = normalize(q - v * dt * 0.5);
        v = textureLod(uVel, sphereUV(qm), 0.0).xyz;
        q = normalize(q - v * dt);
        turbAcc += length(v);
      }
      float lat = asin(clamp(q.y, -1.0, 1.0));
      vec3 aq = q * vec3(1.0, 4.2, 1.0);
      float wob = fbmS(q * vec3(6.0, 14.0, 6.0), 5) * 0.022 + fbmS(q * 26.0, 4) * 0.008;
      float latW = lat + wob * (0.4 + abs(sin(lat * 9.0)));
      vec4 band = texture(uBand, vec2(latW / PI + 0.5, 0.5));
      vec3 col = band.rgb;
      float turb = band.a;
      // streaky filaments carried by the flow
      float f1 = fbmS(aq * 11.0, 6);
      float f2 = fbmS(aq * vec3(1.0, 1.4, 1.0) * 34.0 + f1 * 2.0, 5);
      float f3 = fbmS(q * 120.0 + f2 * 1.5, 4);
      vec4 nb = texture(uBand, vec2((latW + 0.018 * f1) / PI + 0.5, 0.5));
      col = mix(col, nb.rgb, sat(abs(f1) * 2.2) * 0.42);
      col *= 1.0 + turb * (f2 * 0.23 + f3 * 0.10) + f1 * 0.09;
      // fine wind streaks: long east-west, very thin north-south
      float fine = fbmS(q * vec3(22.0, 190.0, 22.0) + vec3(0.0, f1 * 5.0 + f2 * 2.0, 0.0), 4);
      vec4 fb = texture(uBand, vec2((latW + 0.0055 * fine + 0.002 * f2) / PI + 0.5, 0.5));
      col = mix(col, fb.rgb, 0.45);
      col *= 1.0 + fine * (0.07 + 0.09 * turb);
      // turbulent wakes: small bright and dark cells where the jets shear hardest
      float shear = smoothstep(0.55, 0.95, turb) * smoothstep(0.1, 0.5, fbmS(q * vec3(5.0, 11.0, 5.0) + 61.0, 3));
      float cells = fbmS(q * vec3(55.0, 95.0, 55.0) + f1 * 3.0, 4);
      col = mix(col, vec3(0.66, 0.58, 0.46), smoothstep(0.2, 0.65, cells) * shear * 0.5);
      col *= 1.0 - smoothstep(0.15, 0.6, -cells) * shear * 0.3;
      // white upwelling plumes and dark barges
      float w = smoothstep(0.42, 0.78, fbmS(q * vec3(15.0, 36.0, 15.0) + 4.0, 5)) * turb;
      col = mix(col, vec3(0.80, 0.75, 0.66), w * 0.55);
      float dk = smoothstep(0.45, 0.8, fbmS(q * vec3(12.0, 40.0, 12.0) + 19.0, 4)) * turb;
      col = mix(col, vec3(0.075, 0.05, 0.045), dk * 0.5);
      // bluish festoons at the equator
      float fest = smoothstep(0.16, 0.55, fbmS(q * vec3(19.0, 30.0, 19.0) + 40.0, 4)) * exp(-pow((abs(lat) - 0.13) / 0.035, 2.0));
      col = mix(col, vec3(0.13, 0.19, 0.22), fest * 0.65);
      float h = 0.45 + 0.35 * (lum(col) - 0.25) + f2 * 0.16 + f3 * 0.05 + w * 0.35 - dk * 0.2;

      // ----- the great storm -----
      vec3 c = uStormDir;
      vec3 ce = normalize(vec3(c.z, 0.0, -c.x));
      vec3 cn = cross(c, ce);
      // use a lightly-advected coordinate so the oval keeps its shape but frays at the rim
      vec3 sp = normalize(mix(p, q, 0.30));
      vec2 d = vec2(dot(sp - c, ce) / ${STORM.rx.toFixed(3)}, dot(sp - c, cn) / ${STORM.ry.toFixed(3)});
      float wr = fbmS(sp * 31.0, 5);
      float er = length(d) + wr * 0.13;
      if (dot(p, c) > 0.7 && er < 1.9) {
        float ang = atan(d.y, d.x);
        float sw = ang + er * 5.2;
        vec2 sc = vec2(cos(sw), sin(sw)) * er;
        float sn = fbmS(vec3(sc * 4.6, er * 3.0), 6);
        float sn2 = fbmS(vec3(sc * 13.0, er * 9.0 + 3.0), 4);
        vec3 core = mix(vec3(0.36, 0.095, 0.045), vec3(0.62, 0.28, 0.13), sat(er * 1.25 + sn * 1.4));
        core *= 1.0 + sn2 * 0.34;
        core = mix(core, vec3(0.72, 0.55, 0.40), smoothstep(0.25, 0.6, sn) * smoothstep(0.35, 0.8, er) * 0.7);
        float inside = smoothstep(1.06, 0.80, er);
        float collar = exp(-pow((er - 1.17) / 0.17, 2.0));
        col = mix(col, vec3(0.74, 0.68, 0.56) * (1.0 + sn * 0.7), collar * 0.85);
        col = mix(col, core, inside);
        float rim = exp(-pow((er - 0.98) / 0.055, 2.0));
        col *= 1.0 - rim * 0.28;
        h = mix(h, 0.72 + sn * 0.3 + sn2 * 0.12 - er * 0.2, inside);
      }
      // polar haze: mottled, darker, bluish
      float pol = smoothstep(0.92, 1.28, abs(asin(p.y)));
      float mott = fbmS(p * 38.0, 5);
      col = mix(col, vec3(0.075, 0.095, 0.115) * (1.0 + mott * 1.3), pol * 0.75);
      col = max(col, vec3(0.012));
      o = vec4(lin2srgb(col), sat(h));
    }`, { uVel: { value: velRT.texture }, uBand: { value: bandTex }, uStormDir: { value: dirFromLatLon(STORM.lat, STORM.lon) } });
  renderTiled(pass, rt, 4, 4);
  renderer.setRenderTarget(null);
  velRT.dispose();
  vTex.dispose();
  return rt.texture;
}

// ---------------- ring radial profile -----------------------------------------
function makeRingTexture() {
  const N = 4096;
  const tau = new Float32Array(N);
  const col = new Float32Array(N * 3);
  const rng = makeRng(0x41b5);
  const rOf = (i) => RING_IN + ((RING_OUT - RING_IN) * (i + 0.5)) / N;
  // fine structure: many ringlets of varying width and density
  const ripples = [];
  for (let k = 0; k < 520; k++) {
    ripples.push([rng.range(RING_IN, RING_OUT), Math.pow(rng.f(), 2.5) * 0.012 + 0.0004, rng.range(-0.75, 0.9), rng.f()]);
  }
  const smoothBox = (r, a, b, e) => sstep(a - e, a + e, r) * (1 - sstep(b - e, b + e, r));
  for (let i = 0; i < N; i++) {
    const r = rOf(i);
    let t = 0;
    let c = [0, 0, 0];
    const add = (w, dens, rgb) => {
      if (w <= 0) return;
      t += w * dens;
      c = [c[0] + w * rgb[0], c[1] + w * rgb[1], c[2] + w * rgb[2]];
    };
    let wsum = 0;
    const seg = (a, b, dens, rgb, e = 0.004) => {
      const w = smoothBox(r, a, b, e);
      add(w, dens, rgb);
      wsum += w;
    };
    seg(1.235, 1.285, 0.018, [112, 100, 90]);                    // inner dust
    seg(1.29, 1.525, 0.11 + 0.05 * Math.sin(r * 150), [128, 110, 94]); // C ring
    seg(1.525, 1.66, 0.75, [178, 152, 122]);                     // inner B
    seg(1.66, 1.86, 1.9, [214, 192, 158]);                       // dense B
    seg(1.86, 1.945, 1.15, [200, 180, 150]);                     // outer B
    seg(1.955, 2.03, 0.055, [108, 98, 92], 0.003);               // Cassini-like gap
    seg(1.985, 1.991, 0.28, [150, 134, 116], 0.001);             // ringlet in gap
    seg(2.032, 2.205, 0.62, [188, 176, 160], 0.002);             // A ring
    seg(2.218, 2.262, 0.5, [178, 168, 156], 0.0012);             // outer A (after Encke gap)
    seg(2.269, 2.272, 0.35, [168, 160, 150], 0.0008);
    seg(2.318, 2.3225, 0.55, [196, 188, 176], 0.001);            // thin F-like ring
    if (wsum > 0) c = c.map((v) => v / wsum);
    let m = 1, hue = 0;
    for (const p of ripples) {
      const d = (r - p[0]) / p[1];
      if (Math.abs(d) < 3) {
        const g = Math.exp(-d * d * d * d);
        m *= 1 + p[2] * g * 0.8;
        hue += (p[3] - 0.5) * g * 0.16;
      }
    }
    const grain = 1 + 0.18 * (hashI(i, 91) - 0.5) + 0.22 * noise1(i * 0.31, 5) + 0.2 * noise1(i * 0.07, 6);
    // zones thousands, hundreds and tens of kilometres wide: translucent lanes
    // between dense bright plateaus, each with its own ice/dust colour
    const z1 = noise1(r * 21, 21), z2 = noise1(r * 67, 22), z3 = noise1(r * 233, 23), z4 = noise1(r * 13, 31), z5 = noise1(r * 47, 33);
    const zone = clamp(1 + 0.62 * z1 + 0.5 * z2 + 0.34 * z3, 0.07, 2.4);
    const lane = 1 - 0.9 * sstep(0.55, 0.82, noise1(r * 38, 27)) * sstep(0.2, 0.6, noise1(r * 9, 28) + 0.5);
    tau[i] = Math.max(0, t * clamp(m, 0.06, 3.2) * grain * zone * lane);
    const bright = clamp(0.8 + 0.3 * (m - 1) + 0.1 * noise1(i * 0.05, 12) + 0.2 * z1 + 0.19 * z2 + 0.13 * z3, 0.32, 1.28) * (0.55 + 0.45 * lane);
    const k4 = clamp(z4 * 1.3 + 0.5), k5 = sstep(0.25, 0.75, z5);
    const tint = [lerp(1.07, 0.86, k4) * lerp(1, 0.9, k5), lerp(0.98, 0.95, k4) * lerp(1, 0.86, k5), lerp(0.86, 1.05, k4) * lerp(1, 0.82, k5)];
    col[i * 3] = srgbToLin(c[0]) * bright * (1 + hue) * tint[0] * 0.86;
    col[i * 3 + 1] = srgbToLin(c[1]) * bright * tint[1] * 0.86;
    col[i * 3 + 2] = srgbToLin(c[2]) * bright * (1 - hue) * tint[2] * 0.86;
  }
  const data = new Uint16Array(N * 4);
  for (let i = 0; i < N; i++) {
    data[i * 4] = THREE.DataUtils.toHalfFloat(col[i * 3]);
    data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(col[i * 3 + 1]);
    data[i * 4 + 2] = THREE.DataUtils.toHalfFloat(col[i * 3 + 2]);
    data[i * 4 + 3] = THREE.DataUtils.toHalfFloat(tau[i]);
  }
  const tex = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// Shared by the background pass and the deferred lighting (haze in the ring plane).
const GLSL_RINGHAZE = /* glsl */ `
// Exponential dust layer around the ring plane; analytic optical path (km).
float hazeColumn(float y0, float dy, float tmax, float H) {
  // integrate exp(-|y0 + dy t| / H) dt from 0 to tmax
  if (abs(dy) < 1e-5) return tmax * exp(-abs(y0) / H);
  float y1 = y0 + dy * tmax;
  float F0 = y0 >= 0.0 ? (1.0 - exp(-y0 / H)) : -(1.0 - exp(y0 / H));
  float F1 = y1 >= 0.0 ? (1.0 - exp(-y1 / H)) : -(1.0 - exp(y1 / H));
  return abs((F1 - F0) * H / dy);
}
vec4 ringHaze(vec3 camKm, vec3 rd, float tKm, vec3 sunDir, float strength) {
  if (strength <= 0.0) return vec4(0.0, 0.0, 0.0, 1.0);
  float col = hazeColumn(camKm.y, rd.y, min(tKm, 400.0), 0.16);
  // thin dust and frost grains around the flight lane give the near field depth
  float near_ = min(tKm, 6.0) * 0.045 * exp(-abs(camKm.y) / 0.35) * (0.2 + 0.8 * exp(-abs(rd.y) * 5.0));
  float tau = (col * 0.011 + near_ * step(0.5, strength)) * strength;
  float cs = dot(rd, sunDir);
  float g = 0.72;
  float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5) / (4.0 * PI);
  vec3 L = vec3(0.86, 0.76, 0.62) * ${SUN_E.toFixed(2)} * (hg * 0.85 + 0.036);
  float T = exp(-tau);
  return vec4(L * (1.0 - T), T);
}`;

// ---------------- background shader --------------------------------------------
function makeBackgroundPass(assets) {
  const frag = /* glsl */ `
    ${GLSL_COMMON}
    ${GLSL_NOISE_TEX}
    ${GLSL_SPHERE_UV}
    ${GLSL_RINGHAZE}
    ${GLSL_CUBEFACE}
    in vec2 vUv;
    uniform vec3 uCamKm, uRight, uUp, uFwd, uSunDir, uMoonPos, uStormDir;
    uniform vec4 uProj;
    uniform vec2 uDawn;
    uniform float uTime, uPixAng, uMoonR, uHaze, uNoSun, uSteps, uSample, uRingNear;
    uniform int uCubeFace;
    uniform vec4 uSweep;     // xyz = direction on the sky of the blast, w = front radius (radians)
    uniform vec4 uSweepCol;  // rgb colour, w = strength
    uniform sampler2D uPlanetTex, uRingTex;
    uniform samplerCube uSkyCube;
    layout(location = 0) out vec4 o;

    const float R = ${PLANET_R.toFixed(1)};
    const float OB = ${OBLATE.toFixed(4)};
    const float HA = 250.0;           // atmosphere scale height (km)
    const float ATOP = 1800.0;
    const vec3 BR = vec3(2.7e-5, 7.0e-5, 1.75e-4);
    const float BM = 3.4e-5;
    const vec3 ABS = vec3(2.2e-5, 0.7e-5, 0.2e-5); // methane-like red absorption
    const float SUNE = ${SUN_E.toFixed(2)};

    float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

    vec2 sphereHit(vec3 ro, vec3 rd, float r) {
      float b = dot(ro, rd);
      vec3 qc = ro - b * rd;
      float h = r * r - dot(qc, qc);
      if (h < 0.0) return vec2(-1.0);
      h = sqrt(h);
      return vec2(-b - h, -b + h);
    }

    float chapman(float X, float h, float cz) {
      float c = sqrt(1.5707963 * (X + h));
      if (cz >= 0.0) return c / ((c - 1.0) * cz + 1.0) * exp(-h);
      float x0 = sqrt(max(0.0, 1.0 - cz * cz)) * (X + h);
      float c0 = sqrt(1.5707963 * x0);
      return 2.0 * c0 * exp(min(X - x0, 60.0)) - c / ((c - 1.0) * (-cz) + 1.0) * exp(-h);
    }
    vec3 sunTrans(vec3 p) { // p in the squashed (spherical) frame
      float r = length(p);
      float h = max(r - R, -200.0) / HA;
      float cz = dot(p / r, uSunDir);
      float od = chapman(R / HA, h, cz) * HA;
      return exp(-(BR + vec3(BM) + ABS) * od);
    }

    // ---- cloud deck ----
    vec3 animSample(vec3 n) {
      float lat = asin(clamp(n.y, -1.0, 1.0));
      float d = lat * 57.29578;
      float u = 0.62 * exp(-pow(d / 7.0, 2.0)) - 0.5 * exp(-pow((abs(d) - 11.5) / 3.2, 2.0))
              + 0.45 * exp(-pow((abs(d) - 20.0) / 3.0, 2.0)) - 0.3 * exp(-pow((abs(d) - 29.0) / 3.0, 2.0))
              + 0.3 * exp(-pow((abs(d) - 36.5) / 2.8, 2.0)) - 0.25 * exp(-pow((abs(d) - 44.0) / 2.8, 2.0));
      float a = -u * uTime * 0.00028 - uTime * 0.00006;
      // the storm turns
      vec3 c = uStormDir;
      float sd = length((n - c) * vec3(1.0, 1.9, 1.0));
      float inStorm = smoothstep(0.2, 0.09, sd);
      if (inStorm > 0.0) {
        vec3 ce = normalize(vec3(c.z, 0.0, -c.x));
        vec3 cn = cross(c, ce);
        vec2 q = vec2(dot(n - c, ce) / ${STORM.rx.toFixed(3)}, dot(n - c, cn) / ${STORM.ry.toFixed(3)});
        float th = -uTime * 0.0050 * inStorm * (1.35 - smoothstep(0.0, 1.1, length(q)) * 0.7);
        float cs = cos(th), sn = sin(th);
        q = mat2(cs, sn, -sn, cs) * q;
        n = normalize(c + ce * q.x * ${STORM.rx.toFixed(3)} + cn * q.y * ${STORM.ry.toFixed(3)} + c * (dot(n - c, c)));
        a *= 1.0 - inStorm;
      }
      float cs = cos(a), sn = sin(a);
      return vec3(cs * n.x + sn * n.z, n.y, -sn * n.x + cs * n.z);
    }

    vec4 cloudTex(vec3 n, float foot) {
      vec2 uv = sphereUV(n);
      float lod = log2(max(foot / (2.0 * PI * R / float(textureSize(uPlanetTex, 0).x)), 1.0));
      // analytic gradient avoids the seam at the wrap meridian
      float du = foot / (2.0 * PI * R * max(0.1, sqrt(1.0 - n.y * n.y)));
      float dv = foot / (PI * R);
      return textureGrad(uPlanetTex, uv, vec2(du, 0.0), vec2(0.0, dv));
    }

    float ringTauAt(float r) {
      float u = (r - ${RING_IN.toFixed(3)}) / ${(RING_OUT - RING_IN).toFixed(3)};
      if (u <= 0.0 || u >= 1.0) return 0.0;
      return textureLod(uRingTex, vec2(u, 0.5), 1.0).a;
    }

    vec3 lightning(vec3 n, float night) {
      if (night <= 0.0) return vec3(0.0);
      vec3 acc = vec3(0.0);
      vec3 cell = floor(n * 34.0);
      for (int k = 0; k < 8; k++) {
        vec3 c = cell + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1) - step(fract(n * 34.0), vec3(0.5));
        vec3 h = hash33(c);
        if (h.x < 0.86) continue;
        vec3 centre = (c + 0.2 + 0.6 * hash33(c + 5.0)) / 34.0;
        float d = length(n - centre) * 34.0;
        float period = 1.1 + h.y * 3.4;
        float ph = fract(uTime / period + h.z);
        float f = exp(-ph * 55.0) + 0.7 * exp(-abs(ph - 0.055) * 120.0) + 0.45 * exp(-abs(ph - 0.1) * 90.0);
        float tex = 0.6 + 0.8 * smoothstep(0.3, 0.75, n3(n * 33.0 + c * 0.13));
        acc += vec3(0.45, 0.58, 1.0) * f * exp(-d * d * 3.2) * tex * 0.5;
      }
      return acc * night;
    }

    vec3 planetSurface(vec3 pk, vec3 rd, float dist) {
      // pk: hit point in the squashed frame
      vec3 ns = pk / R;
      vec3 nTrue = normalize(vec3(ns.x, ns.y / OB, ns.z));
      vec3 n = normalize(ns);
      float mu = max(dot(nTrue, -rd), 0.04);
      float foot = dist * uPixAng / max(mu, 0.18);
      vec3 na = animSample(n);
      vec4 t = cloudTex(na, foot);
      vec3 alb = t.rgb;
      alb = pow(alb, vec3(2.2));
      // fine structure below the texture resolution (long lenses)
      float detailFade = smoothstep(130.0, 30.0, foot);
      float h = t.a;
      if (detailFade > 0.0) {
        vec3 q = na * vec3(1.0, 3.2, 1.0) * 41.0 + (t.rgb - 0.5) * 2.4;
        q.x += uTime * 0.004;
        float d1 = n3(q) - 0.5;
        float d2 = n3(q * 3.7 + d1 * 1.7) - 0.5;
        float d3 = n3(q * 13.0 + d2 * 2.0) - 0.5;
        float dd = d1 * 0.55 + d2 * 0.34 + d3 * 0.2 * smoothstep(90.0, 20.0, foot);
        alb *= 1.0 + dd * 0.5 * detailFade;
        h += dd * 0.35 * detailFade;
      }
      // cloud-top relief
      float e = max(foot * 2.0, 220.0) / R;
      vec3 te = normalize(vec3(n.z, 0.0, -n.x) + 1e-5);
      vec3 tn = cross(n, te);
      float he = cloudTex(animSample(normalize(n + te * e)), foot).a;
      float hn = cloudTex(animSample(normalize(n + tn * e)), foot).a;
      vec3 grad = te * (he - t.a) + tn * (hn - t.a);
      vec3 nb = normalize(nTrue - grad * min(70.0 / (e * R), 0.45));

      float mu0g = dot(nTrue, uSunDir);
      float mu0 = dot(nb, uSunDir);
      float k = 0.93;
      float diff = pow(max(mu0 * 0.7 + mu0g * 0.3, 0.0), k) * pow(mu, k - 1.0);
      diff *= smoothstep(-0.015, 0.12, mu0g);
      vec3 tsun = sunTrans(pk * (1.0 + (40.0 + 140.0 * h) / R));
      // shadow of the rings on the clouds
      float rs = 1.0;
      vec3 pw = vec3(pk.x, pk.y * OB, pk.z);
      if (pw.y * uSunDir.y < 0.0) {
        float tr = -pw.y / uSunDir.y;
        vec3 q = pw + uSunDir * tr;
        float rr = length(q.xz) / R;
        float tau = ringTauAt(rr);
        // fine radial banding inside the shadow
        float u = (rr - ${RING_IN.toFixed(3)}) / ${(RING_OUT - RING_IN).toFixed(3)};
        if (u > 0.0 && u < 1.0) {
          float du = max(foot / (R * ${(RING_OUT - RING_IN).toFixed(3)}), 1.0 / 4096.0) / max(abs(uSunDir.y), 0.2);
          tau = textureGrad(uRingTex, vec2(u, 0.5), vec2(du, 0.0), vec2(0.0)).a;
        }
        rs = exp(-tau / max(abs(uSunDir.y), 0.1));
        rs = mix(1.0, rs, 0.96);
      }
      vec3 col = alb * SUNE / PI * diff * tsun * rs * 1.16;
      // soft multiple-scattering fill just past the terminator
      col += alb * vec3(0.9, 0.5, 0.3) * SUNE * 0.0045 * smoothstep(-0.16, 0.06, mu0g) * smoothstep(0.3, 0.0, mu0g);
      // night side: ring-shine and lightning
      float night = smoothstep(0.04, -0.12, mu0g);
      col += alb * vec3(0.55, 0.5, 0.45) * 0.0055 * night * (0.35 + 0.65 * sat(1.0 - abs(nTrue.y) * 1.6));
      col += lightning(na, night) * (0.35 + alb) * 0.24;
      return col;
    }

    // in-scattering + transmittance through the shell
    void atmosphere(vec3 ro, vec3 rd, float t0, float t1, float jitter, out vec3 inscatter, out vec3 trans) {
      int N = int(uSteps);
      float cs = dot(rd, uSunDir);
      float pr = 3.0 / (16.0 * PI) * (1.0 + cs * cs);
      float g = 0.76;
      float pm = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + cs * cs)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * cs, 1.5));
      // concentrate samples around the lowest point of the ray
      float tc = clamp(-dot(ro, rd), t0, t1);
      vec3 sum = vec3(0.0);
      vec3 od = vec3(0.0);
      float prev = t0;
      for (int i = 0; i < N; i++) {
        float u = (float(i) + 1.0) / float(N);
        float x = u * 2.0 - 1.0;
        float w = x * abs(x);
        float tn = w < 0.0 ? tc + w * (tc - t0) : tc + w * (t1 - tc);
        float ds = tn - prev;
        float tm = prev + ds * jitter;
        prev = tn;
        if (ds <= 0.0) continue;
        vec3 p = ro + rd * tm;
        float h = max(length(p) - R, 0.0);
        float rho = exp(-h / HA);
        vec3 ext = (BR + vec3(BM) + ABS) * rho;
        vec3 Tv = exp(-(od + ext * ds * 0.5));
        vec3 Ts = sunTrans(p);
        // tall tenuous gas layer above the haze: pure Rayleigh, the blue rim
        float hi = exp(-h / 620.0) * 0.085 * smoothstep(0.0, 450.0, h);
        vec3 scat = (BR * pr + vec3(BM) * pm * vec3(1.0, 0.86, 0.70)) * rho + BR * pr * hi * vec3(0.55, 0.9, 1.35) * 3.0;
        vec3 ms = (BR + vec3(BM)) * rho * 0.011 * smoothstep(-0.2, 0.25, dot(normalize(p), uSunDir));
        sum += Tv * (Ts * scat + ms) * ds;
        od += ext * ds;
      }
      inscatter = sum * SUNE;
      trans = exp(-od);
    }

    vec4 ringLayer(vec3 ro, vec3 rd, out float tHit) {
      tHit = -1.0;
      if (abs(rd.y) < 1e-6) return vec4(0.0);
      float t = -ro.y / rd.y;
      if (t <= 0.0) return vec4(0.0);
      vec3 p = ro + rd * t;
      float r = length(p.xz) / R;
      float u = (r - ${RING_IN.toFixed(3)}) / ${(RING_OUT - RING_IN).toFixed(3)};
      if (u <= 0.0 || u >= 1.0) return vec4(0.0);
      tHit = t;
      float mu = max(abs(rd.y), 0.0025);
      vec2 radial = normalize(p.xz);
      float along = abs(dot(radial, normalize(rd.xz + 1e-6)));
      float footKm = t * uPixAng * mix(1.0, min(1.0 / mu, 60.0), along);
      float du = footKm / (R * ${(RING_OUT - RING_IN).toFixed(3)});
      vec4 s = textureGrad(uRingTex, vec2(u, 0.5), vec2(du, 0.0), vec2(0.0));
      float tau = s.a;
      vec3 alb = s.rgb;
      // sub-texel ringlets and azimuthal clumping when close
      float rk = r * R;
      float f1 = smoothstep(120.0, 25.0, footKm), f2 = smoothstep(22.0, 4.0, footKm), f3 = smoothstep(3.0, 0.5, footKm);
      float det = 1.0;
      if (f1 > 0.0) det *= 1.0 + (n3(vec3(rk / 2100.0, 0.31, 0.62)) - 0.5) * 1.9 * f1;
      if (f2 > 0.0) det *= 1.0 + (n3(vec3(rk / 390.0, 0.77, 0.12)) - 0.5) * 1.5 * f2;
      if (f3 > 0.0) {
        float ang = atan(p.z, p.x);
        det *= 1.0 + (n3(vec3(rk / 58.0, ang * 220.0, 0.4)) - 0.5) * 1.3 * f3;
        det *= 1.0 + (n3(vec3(p.x / 7.0, p.z / 7.0, 0.9)) - 0.5) * 1.1 * smoothstep(0.6, 0.12, footKm);
      }
      tau *= max(det, 0.05);
      // broad azimuthal clumps and faint spokes break the record-groove look
      float az = atan(p.z, p.x);
      float clump = n3(vec3(rk / 7400.0, az * 2.6, 0.18)) - 0.5;
      float spoke = n3(vec3(az * 11.0, rk / 26000.0, 0.71)) - 0.5;
      tau *= 1.0 + clump * 0.7;
      alb *= 1.0 + clump * 0.22 + spoke * 0.2 * smoothstep(0.3, 0.45, u) * smoothstep(0.7, 0.55, u);
      // inside the slab the continuous sheet gives way to real boulders
      float nearFade = smoothstep(uRingNear * 0.35, uRingNear, t);
      float alpha = (1.0 - exp(-tau / mu)) * nearFade;

      float mu0 = max(abs(uSunDir.y), 0.02);
      bool lit = (ro.y > 0.0) == (uSunDir.y > 0.0);
      float cs = dot(rd, uSunDir);
      float g = 0.68;
      float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cs, 1.5);
      float back = 0.65 + 0.7 * pow(sat(-cs * 0.5 + 0.5), 3.0);
      float dust = sat(0.55 - tau * 0.32) + 0.1;
      float P = back * (1.0 - dust * 0.4) + hg * dust * 0.9;
      float I;
      if (lit) {
        I = mu0 / (mu0 + mu) * (1.0 - exp(-tau * (1.0 / mu0 + 1.0 / mu)));
        I += 0.11 * (1.0 - exp(-tau * 2.0));
      } else {
        float d = mu0 - mu;
        if (abs(d) < 0.01) d = d < 0.0 ? -0.01 : 0.01;
        I = max(0.0, mu0 / d * (exp(-tau / mu0) - exp(-tau / mu)));
        I += 0.035 * exp(-tau * 0.8) * (1.0 - exp(-tau * 2.0));
      }
      vec3 col = alb * SUNE / PI * I * P * 0.9;
      // planet shadow across the rings
      vec3 sp = vec3(p.x, p.y / OB, p.z);
      vec3 sd = normalize(vec3(uSunDir.x, uSunDir.y / OB, uSunDir.z));
      float tc = -dot(sp, sd);
      float shadow = 1.0;
      vec3 edgeTint = vec3(0.0);
      if (tc > 0.0) {
        float d = length(sp + sd * tc) / R;
        shadow = smoothstep(0.996, 1.012, d);
        edgeTint = vec3(1.0, 0.35, 0.12) * exp(-pow((d - 1.0) / 0.006, 2.0)) * 0.12;
      }
      col *= shadow;
      col += alb * edgeTint * SUNE * 0.1 * (1.0 - exp(-tau));
      // multiply scattered ring-shine: faint, but it keeps the sheet continuous
      // through the planet's shadow
      col += alb * vec3(0.62, 0.54, 0.46) * 0.013 * (1.0 - exp(-tau * 1.5));
      // reflected planet light (stronger on the day side)
      float dayside = sat(dot(normalize(p), uSunDir) * 0.6 + 0.55);
      col += alb * vec3(0.8, 0.65, 0.48) * 0.017 * dayside * (1.0 - exp(-tau * 1.5));
      // blast light sweeping across the ring
      if (uSweepCol.w > 0.0) {
        float a = acos(clamp(dot(normalize(p - uCamKm), uSweep.xyz), -1.0, 1.0));
        float w = exp(-pow((a - uSweep.w) / 0.16, 2.0)) + 0.35 * smoothstep(uSweep.w, 0.0, a) * exp(-uSweep.w * 1.4);
        col += alb * uSweepCol.rgb * uSweepCol.w * w * (1.0 - exp(-tau * 2.0));
      }
      return vec4(col, alpha);
    }

    // ---- moon ----
    float craterH(vec3 n) {
      float h = 0.0, amp = 1.0, f = 3.0;
      for (int o = 0; o < 4; o++) {
        vec3 pp = n * f;
        vec3 ip = floor(pp);
        for (int k = 0; k < 8; k++) {
          vec3 c = ip + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1) - step(fract(pp), vec3(0.5));
          vec3 rnd = hash33(c + float(o) * 17.0);
          if (rnd.x < 0.45) continue;
          vec3 cc = c + 0.2 + 0.6 * hash33(c + 9.0);
          float rad = 0.18 + 0.32 * rnd.y;
          float d = length(pp - cc) / rad;
          if (d < 1.8) {
            float bowl = d < 1.0 ? (d * d - 1.0) : 0.0;
            float rim = exp(-pow((d - 1.05) / 0.22, 2.0));
            h += amp * (bowl * 0.7 + rim * 0.38) * rad;
          }
        }
        f *= 2.45; amp *= 0.46;
      }
      return h + (n3(n * 2.3) - 0.5) * 0.12 + (n3(n * 9.0) - 0.5) * 0.035;
    }
    vec3 moonShade(vec3 p, vec3 rd) {
      vec3 n = normalize(p - uMoonPos);
      mat3 B = basisFromN(n);
      float e = 0.006;
      float h0 = craterH(n);
      float hx = craterH(normalize(n + B[0] * e));
      float hy = craterH(normalize(n + B[1] * e));
      vec3 nb = normalize(n - (B[0] * (hx - h0) + B[1] * (hy - h0)) / e * 0.14);
      float mu0 = dot(nb, uSunDir), mu = max(dot(n, -rd), 0.02);
      float diff = max(mu0, 0.0) / (max(mu0, 0.0) + mu) * 1.6 * smoothstep(-0.02, 0.08, dot(n, uSunDir));
      vec3 alb = mix(vec3(0.36, 0.38, 0.42), vec3(0.56, 0.58, 0.6), n3(n * 1.7));
      alb = mix(alb, vec3(0.24, 0.19, 0.15), smoothstep(0.52, 0.75, n3(n * 3.1 + 4.0)) * 0.6);
      float lin = 1.0 - abs(n3(n * 4.0 + n3(n * 9.0) * 0.5) - 0.5) * 2.0;
      alb *= 1.0 - smoothstep(0.93, 0.99, lin) * 0.4;
      alb *= 1.0 + h0 * 0.35;
      vec3 planetFill = vec3(0.5, 0.4, 0.3) * 0.012 * sat(dot(n, -normalize(uMoonPos)));
      return alb * (SUNE / PI * diff + planetFill);
    }

    vec3 sunDisk(vec3 rd) {
      float c = dot(rd, uSunDir);
      float ang = acos(clamp(c, -1.0, 1.0));
      const float SR = 0.0047;
      vec3 col = vec3(0.0);
      float aa = max(uPixAng * 1.2, 0.0002);
      float disk = smoothstep(SR + aa, SR - aa, ang);
      if (disk > 0.0) {
        float x = min(ang / SR, 1.0);
        float limb = 1.0 - 0.55 * (1.0 - sqrt(max(0.0, 1.0 - x * x)));
        col += vec3(1.0, 0.945, 0.86) * 2600.0 * limb * disk;
      }
      // tight forward glare around the disc
      col += vec3(1.0, 0.9, 0.76) * (0.5 / (1.0 + pow(ang / 0.0085, 2.4)));
      return col;
    }

    void main() {
      vec3 rd;
      if (uCubeFace >= 0) rd = faceDir(uCubeFace, vUv);
      else {
        vec2 ndc = vUv * 2.0 - 1.0;
        rd = normalize(uFwd + uRight * (ndc.x + uProj.z) * uProj.x + uUp * (ndc.y + uProj.w) * uProj.y);
      }
      vec3 ro = uCamKm;
      float jitter = fract(ign(gl_FragCoord.xy) + uSample * 0.618034);

      vec3 sq = vec3(1.0, 1.0 / OB, 1.0);
      vec3 ros = ro * sq;
      vec3 rds = rd * sq;
      float scale = length(rds);
      rds /= scale;

      vec2 atm = sphereHit(ros, rds, R + ATOP);
      vec2 pl = sphereHit(ros, rds, R);
      bool hitPlanet = pl.x > 0.0;
      bool hitAtm = atm.y > 0.0;

      float tRing;
      vec4 ring = ringLayer(ro, rd, tRing);

      // deep sky
      vec3 col = texture(uSkyCube, rd).rgb;
      if (uNoSun < 0.5) col += sunDisk(rd);

      // moon
      vec2 mh = sphereHit(ro - uMoonPos, rd, uMoonR);
      bool hitMoon = mh.x > 0.0;
      if (hitMoon) col = moonShade(ro + rd * mh.x, rd);

      float tPlanetW = hitPlanet ? pl.x / scale : 1e20;
      float tAtmW = hitAtm ? max(atm.x, 0.0) / scale : 1e20;
      bool ringBehind = tRing > 0.0 && tRing > tAtmW;
      if (ringBehind && !hitPlanet) col = mix(col, ring.rgb, ring.a);
      if (hitMoon && tRing > mh.x && ringBehind) col = moonShade(ro + rd * mh.x, rd);

      if (hitAtm) {
        float t0 = max(atm.x, 0.0);
        float t1 = hitPlanet ? pl.x : atm.y;
        vec3 surf = vec3(0.0);
        if (hitPlanet) surf = planetSurface(ros + rds * pl.x, rds, pl.x);
        vec3 ins, tr;
        atmosphere(ros, rds, t0, t1, jitter, ins, tr);
        col = (hitPlanet ? surf : col) * tr + ins;
        if (uSweepCol.w > 0.0 && hitPlanet) {
          float a = acos(clamp(dot(rd, uSweep.xyz), -1.0, 1.0));
          float w = exp(-pow((a - uSweep.w) / 0.14, 2.0)) + 0.3 * smoothstep(uSweep.w, 0.0, a) * exp(-uSweep.w * 1.6);
          vec3 alb = pow(cloudTex(normalize(ros + rds * pl.x), 400.0).rgb, vec3(2.2));
          col += alb * uSweepCol.rgb * uSweepCol.w * w * 0.8;
        }
      }

      if (tRing > 0.0 && !ringBehind) col = mix(col, ring.rgb, ring.a);

      // dust haze inside the ring plane
      vec4 hz = ringHaze(ro, rd, 400.0, uSunDir, uHaze);
      col = col * hz.a + hz.rgb;

      // sunrise: the limb catches blue high up first, then burns orange low down
      // where the grazing light has lost its short wavelengths
      if (uDawn.x + uDawn.y > 0.0) {
        float sang = acos(clamp(dot(rd, uSunDir), -1.0, 1.0));
        float along = max(-dot(ros, rds), 0.0);
        float alt = length(ros + rds * along) - R;
        float above = smoothstep(-140.0, 40.0, alt);
        float blue = exp(-pow((alt - 600.0) / 430.0, 2.0)) * (exp(-sang * 2.4) + 0.2);
        float warm = exp(-pow((alt - 150.0) / 230.0, 2.0)) * (exp(-sang * 6.5) + 0.3 * exp(-sang * 1.8));
        col = mix(col, col * vec3(1.25, 0.78, 0.5), uDawn.y * sat(warm * 1.6));
        col += (vec3(0.035, 0.13, 0.62) * blue * uDawn.x * 0.85 + vec3(1.0, 0.3, 0.045) * warm * uDawn.y * 4.2) * above;
      }

      o = vec4(max(col, vec3(0.0)), 1.0);
    }`;
  const pass = makePass(frag, {
    uNoise3: { value: null }, uPlanetTex: { value: assets.planetTex }, uRingTex: { value: assets.ringTex },
    uSkyCube: { value: assets.skyCube },
    uCamKm: { value: V3() }, uRight: { value: V3(1, 0, 0) }, uUp: { value: V3(0, 1, 0) }, uFwd: { value: V3(0, 0, -1) },
    uSunDir: { value: SUN_DIR.clone() }, uMoonPos: { value: MOON.pos }, uMoonR: { value: MOON.radius },
    uStormDir: { value: dirFromLatLon(STORM.lat, STORM.lon) }, uProj: { value: new THREE.Vector4(1, 1, 0, 0) },
    uTime: { value: 0 }, uPixAng: { value: 0.001 }, uHaze: { value: 0 }, uNoSun: { value: 0 },
    uSteps: { value: 24 }, uSample: { value: 0 }, uDawn: { value: new THREE.Vector2(0, 0) }, uCubeFace: { value: -1 }, uRingNear: { value: 0.01 },
    uSweep: { value: new THREE.Vector4(0, 0, -1, 0) }, uSweepCol: { value: new THREE.Vector4(0, 0, 0, 0) },
  });
  return pass;
}
