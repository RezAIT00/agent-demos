// ------------------------------------------------------------------ scene: the cable cutaway (mm)
const CABLE = (() => {
  const path = track([
    { t: 23.30, p: [2.6, 2.4, 46.0], q: [0.0, 0.2, 33.0], f: 46 },
    { t: 23.75, p: [13.0, 9.5, 41.0], q: [0.0, -0.6, 20.0], f: 44 },
    { t: 24.20, p: [31.0, 20.0, 27.0], q: [0.0, -1.5, 6.0], f: 40 },
    { t: 24.60, p: [52.0, 36.0, 4.0], q: [0.0, -4.0, -82.0], f: 46 },
  ]);
  const camAt = (t) => {
    const c = path(t);
    const aim = V.len(V.sub(c.q, c.p));
    c.d = t < 23.55 ? lerp(V.len(V.sub([0, 0.2, 38], c.p)), aim, smooth(23.3, 23.55, t)) : aim * lerp(1, 0.71, smooth(24.15, 24.6, t));
    return c;
  };

  // marine snow: flakes of detritus drifting down through the lamp light
  const snow = (count, box, size, gain, seed) => {
    const r = rng(seed);
    const base = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) base.set([r() * box, r() * box, r() * box, r()], i * 4);
    const geo = quadGeometry(count, { aB: base });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aB;
      uniform float uBox, uSize, uGain, uDrift;
      uniform vec3 uPrevRo; uniform mat3 uPrevM; uniform float uStretch;
      out vec2 vUv; out float vZ, vA, vS;
      void main() {
        vec3 b = aB.xyz;
        float s = uTime * uDrift;
        b += vec3(sin(aB.w * 37.0 + uTime * 0.4) * uBox * 0.0004, -s * (0.4 + aB.w), s * 0.25 * (aB.w - 0.5)) ;
        vec3 wp = uRo + mod(b - uRo, vec3(uBox)) - 0.5 * uBox;
        vec3 v = toView(wp);
        float rad = uSize * (0.35 + 1.4 * aB.w * aB.w);
        // defocus grows away from the focal plane
        float coc = abs(1.0 - uFocus / max(v.z, uFocus * 0.05)) * uFocus * 0.008;
        float px = 2.0 * uTanFov * max(v.z, 0.001) / uRes.y;
        float R = max(rad + coc, px * 1.1);
        vec2 dir = vec2(1.0, 0.0);
        float half_ = 0.0;
        if (uStretch > 0.5) {
          // where this flake sat one sub-frame ago
          vec3 rel = wp - uPrevRo;
          vec3 pv = vec3(dot(rel, uPrevM[0]), dot(rel, uPrevM[1]), dot(rel, uPrevM[2]));
          vec2 d = v.xy / max(v.z, 0.001) - pv.xy / max(pv.z, 0.001);
          float len = length(d) * v.z;
          if (len > 1e-6) { dir = normalize(d); half_ = min(len * 0.5, R * 30.0); }
        }
        v.xy += dir * position.x * (R + half_) + vec2(-dir.y, dir.x) * position.y * R - dir * half_;
        float smear = R / (R + half_);
        vUv = position.xy; vZ = v.z; vS = coc / (rad + coc + 1e-6);
        vA = uGain * sqrt(smear) * min(1.0, pow(rad / R, 1.5) * 1.4) * smoothstep(uFocus * 0.08, uFocus * 0.35, v.z) * exp(-v.z / (uBox * 0.28));
        gl_Position = project(v);
      }`, `
      in vec2 vUv; in float vZ, vA, vS;
      void main() {
        float r = length(vUv);
        float disc = smoothstep(1.0, 0.55 - 0.3 * (1.0 - vS), r);
        o = vec4(vec3(0.62, 0.78, 0.86) * disc * vA * visible(vZ, uFocus * 0.02), 0.0);
      }`, { uBox: { value: box }, uSize: { value: size }, uGain: { value: gain }, uDrift: { value: box * 0.012 }, uPrevRo: { value: new THREE.Vector3() }, uPrevM: { value: new THREE.Matrix3() }, uStretch: { value: 0 } });
    return new THREE.Mesh(geo, mat);
  };

  let overlay;
  registerScene('cable', {
    tiles: 3,
    uniforms: () => ({ uPulse: { value: 0 } }),
    init() { overlay = makeOverlayScene([snow(1500, 130, 0.14, 0.5, 51)]); },
    update(u, layer) { u.uPulse.value = (layer.t - 23.3) * 42.0; },
    overlay(engine, layer, target, jitter) { return drawOverlay(engine, overlay, layer, target, jitter); },
  });
  return { camAt, snow };
})();
