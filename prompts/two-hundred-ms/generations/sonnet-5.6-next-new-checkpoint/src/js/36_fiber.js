// ------------------------------------------------------------------ scene: the fibre core (um)
const FIBER = (() => {
  // camera: from the gel outside, through coating and cladding, along the core, and back out
  const keys = [
    // t, radius from the axis, angle, look-ahead distance, look radius, fov
    [20.30, 620, 2.55, 260, 0, 52],
    [20.62, 215, 2.40, 130, 0, 54],
    [20.92, 42, 2.20, 60, 0, 60],
    [21.25, 10.5, 1.95, 34, -3.5, 60],
    [22.10, 6.2, 1.15, 28, -5.0, 66],
    [22.60, 9.5, 0.55, 34, -3.0, 62],
    [22.95, 40, 0.45, 60, 0, 64],
    [23.30, 880, 0.62, 520, 0, 52],
  ];
  const ts = keys.map((k) => k[0]);
  const logr = catmull(ts, keys.map((k) => Math.log(k[1])));
  const ang = catmull(ts, keys.map((k) => k[2]));
  const ahead = catmull(ts, keys.map((k) => k[3]));
  const lr = catmull(ts, keys.map((k) => k[4]));
  const fov = catmull(ts, keys.map((k) => k[5]));
  // axial progress of the lens (um)
  const zc = (t) => 120 * (t - 20.3) + 30 * Math.max(0, t - 21.0);
  const camAt = (t) => {
    const r = Math.exp(logr(t)), a = ang(t);
    const z = zc(t);
    const p = [r * Math.cos(a), r * Math.sin(a), z];
    const q = [lr(t) * Math.cos(a), lr(t) * Math.sin(a), z + ahead(t)];
    const d = r > 40 ? Math.hypot(r, r > 300 ? 200 : 60) : 14;
    return { p, q, f: fov(t), d };
  };
  // the pattern runs a little ahead of the lens, slowly enough to be followed symbol by symbol and
  // never to flicker: under three symbols a second pass any point of the picture
  const travel = (t) => (t > 40 ? 3600 + 418 * (t - 44.2) : t > 30 ? 1500 + 368 * (t - 33.5) : zc(t) + 36 * (t - 20.3));
  const carrier = (t) => (t > 40 ? 3600 + 530 * (t - 44.2) : t > 30 ? 1500 + 480 * (t - 33.5) : zc(t) + 150 * (t - 20.3));

  // the second visit: still in the glass as the far shore comes up, faster than before
  const rideR = catmull([33.4, 33.5, 33.72, 33.98, 34.15], [Math.log(110), Math.log(46), Math.log(7.5), Math.log(8.0), Math.log(90)]);
  const rideCam = (t) => {
    const r = Math.exp(rideR(t)), a = 0.9 - (t - 33.5) * 1.9;
    const z = 1500 + 330 * (t - 33.5);
    const lr = -4 * (1 - smooth(20, 44, r));
    return { p: [r * Math.cos(a), r * Math.sin(a), z], q: [lr * Math.cos(a), lr * Math.sin(a), z + lerp(30, 70, smooth(12, 40, r))], f: 66, d: r > 40 ? r : 14 };
  };

  // third visit: the push crossing to New York
  const nyR = catmull([44.1, 44.2, 44.45, 45.0, 45.2, 45.4], [Math.log(130), Math.log(70), Math.log(8.5), Math.log(7.0), Math.log(18), Math.log(120)]);
  const nyCam = (t) => {
    const r = Math.exp(nyR(t)), a = 3.7 + (t - 44.2) * 1.7;
    const z = 3600 + 380 * (t - 44.2);
    const lr = -4 * (1 - smooth(20, 44, r));
    return { p: [r * Math.cos(a), r * Math.sin(a), z], q: [lr * Math.cos(a), lr * Math.sin(a), z + lerp(30, 70, smooth(12, 40, r))], f: 66, d: r > 40 ? r : 14 };
  };

  // ---- the signal: 16-QAM symbols of our ciphertext, plus 95 neighbours as false-colour threads
  let overlay;
  const threads = () => {
    const N = 96;
    const info = new Float32Array(N * 4);
    const r = rng(77);
    for (let i = 0; i < N; i++) info.set([i, r(), r(), i === 47 ? 1 : 0], i * 4);
    const data = new Uint8Array(256);
    data.set(PACKET.record.subarray(0, 256));
    const tex = new THREE.DataTexture(data, 256, 1, THREE.RedFormat, THREE.UnsignedByteType);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    const make = (count, segs, attr, glow) => {
      const geo = stripGeometry(count, segs, { aI: attr });
      const mat = overlayMaterial(`
        in vec3 position; in vec4 aI;
        uniform sampler2D tSym; uniform float uTravel, uLen, uWidth, uGainV; uniform int uLen2;
        out vec3 vC; out float vS, vZ, vA, vSym, vBase, vPeak;
        vec2 qam(float k, float seed) {
          // 16-QAM point for symbol k: ours from the ciphertext, the others pseudo-random
          float v;
          if (seed < 0.0) {
            int idx = int(mod(floor(k / 2.0), float(uLen2)));
            float b = floor(texelFetch(tSym, ivec2(idx, 0), 0).r * 255.0 + 0.5);
            v = mod(k, 2.0) < 0.5 ? floor(b / 16.0) : mod(b, 16.0);
          } else v = floor(hash11(k * 0.173 + seed * 91.7) * 15.999);
          float I = floor(v / 4.0), Q = mod(v, 4.0);
          return vec2(I - 1.5, Q - 1.5) / 1.5;
        }
        // position along the symbol stream: the whole part numbers the symbol
        float symAt(float z) {
          float ours = aI.w;
          float sl = ours > 0.5 ? 17.0 : 15.0 + 12.0 * aI.z;
          return (uTravel - z) / sl + (ours > 0.5 ? 0.0 : aI.z * 7.0);
        }
        vec3 path(float z) {
          float ours = aI.w;
          float seed = ours > 0.5 ? -1.0 : aI.y;
          float s = symAt(z);
          float k = floor(s), f = fract(s);
          vec2 a = qam(k, seed), b = qam(k + 1.0, seed);
          vec2 e = mix(a, b, smoothstep(0.62, 1.0, f));
          if (ours > 0.5) return vec3(e * 1.7, z);
          // the neighbouring channels fill the mode around ours
          float ang = aI.x * 2.39996 + z * 0.0035;
          float rad = 2.7 + 2.6 * sqrt(aI.y);
          vec2 c = vec2(cos(ang), sin(ang)) * rad;
          return vec3(c + e * 0.3, z);
        }
        // false colour for the C band: neighbouring wavelengths, neighbouring hues
        vec3 band(float x) {
          vec3 a = vec3(0.36, 0.07, 0.30), b = vec3(0.74, 0.09, 0.12), c = vec3(0.86, 0.33, 0.05);
          return x < 0.5 ? mix(a, b, x * 2.0) : mix(b, c, x * 2.0 - 1.0);
        }
        void main() {
          float u = position.x;
          float z = uRo.z - 14.0 + u * u * uLen + u * 60.0;
          vec3 p = path(z), p2 = path(z + 0.35), p0 = path(z - 0.35);
          vec3 v = toView(p), a = toView(p0), b = toView(p2);
          vec2 t = normalize(b.xy / max(b.z, 0.05) - a.xy / max(a.z, 0.05) + vec2(1e-6, 0.0));
          float px = 2.0 * uTanFov * max(v.z, 0.1) / uRes.y;
          // the amplitude of each symbol sets how bright and full its pulse is
          float s = symAt(z);
          vec2 e = qam(floor(s), aI.w > 0.5 ? -1.0 : aI.y);
          float amp = length(e) / 1.4143;
          float pulse = exp(-pow((fract(s) - 0.4) * 6.5, 2.0));
          float w0 = uWidth * (aI.w > 0.5 ? 3.0 : 1.2) * (0.3 + 2.0 * pulse * (0.45 + 0.75 * amp));
          float w = max(w0, px * 0.8);
          v.xy += vec2(-t.y, t.x) * position.y * w;
          vec3 col = aI.w > 0.5 ? vec3(1.0, 0.66, 0.27) * 2.5 : band(aI.x / 95.0) * 0.72 + 0.012;
          vC = col * uGainV * min(1.0, w0 / w * 1.7);
          vBase = aI.w > 0.5 ? 0.17 : 0.06;
          vPeak = (aI.w > 0.5 ? 1.7 : 1.6) * (0.3 + 0.85 * amp);
          vSym = s;
          vA = exp(-max(v.z - 8.0, 0.0) / (aI.w > 0.5 ? 150.0 : 80.0)) * smoothstep(0.8, 6.0, v.z);
          vS = position.y; vZ = v.z;
          gl_Position = project(v);
        }`, `
        uniform float uSoft;
        in vec3 vC; in float vS, vZ, vA, vSym, vBase, vPeak;
        void main() {
          float prof = uSoft > 0.5 ? exp(-vS * vS * 3.5) * 0.17 : (1.0 - vS * vS * 0.8) * smoothstep(1.0, 0.5, abs(vS));
          // each symbol is a pulse of its own on a faint continuous carrier
          float pulse = exp(-pow((fract(vSym) - 0.4) * 6.5, 2.0));
          o = vec4(vC * prof * (vBase + vPeak * pulse) * vA * visible(vZ, 4.0), 0.0);
        }`, { tSym: { value: tex }, uTravel: { value: 0 }, uLen: { value: 330 }, uWidth: { value: glow ? 0.34 : 0.034 }, uGainV: { value: 1 }, uSoft: { value: glow ? 1 : 0 }, uLen2: { value: Math.min(256, PACKET.record.length) } });
      return new THREE.Mesh(geo, mat);
    };
    const ours = new Float32Array([47, 0, 0, 1]);
    return makeOverlayScene([make(N, 700, info, false), make(1, 900, ours, true)]);
  };

  registerScene('fiber', {
    tiles: 3,
    uniforms: () => ({ uTravel: { value: 0 }, uSlow: { value: 0 }, uGlass: { value: 1 }, uBundle: { value: 1 } }),
    init() { overlay = threads(); },
    update(u, layer) {
      const r = Math.hypot(layer.cam.p[0], layer.cam.p[1]);
      u.uTravel.value = carrier(layer.t) % 21000;
      u.uSlow.value = travel(layer.t) % 21000;
      u.uBundle.value = smooth(30, 78, r);
    },
    overlay(engine, layer, target, jitter) {
      const t = layer.t;
      return drawOverlay(engine, overlay, layer, target, jitter, (u) => {
        u.uTravel.value = travel(t) % 21000;
        u.uGainV.value = t > 30 ? 1 : smooth(20.45, 20.9, t) * (1 - smooth(23.0, 23.25, t));
      });
    },
  });
  return { camAt, rideCam, nyCam };
})();
