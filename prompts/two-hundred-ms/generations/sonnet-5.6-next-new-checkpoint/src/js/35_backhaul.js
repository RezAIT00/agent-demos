// ------------------------------------------------------------------ scenes: duct, switching room, landing shore
const BACKHAUL = (() => {
  // ---- duct (m)
  const ductCam = (t) => {
    const s = t - 18.4;
    const z = -s * 1.9 - 0.9 * s * s;
    const p = [0.012 * Math.sin(s * 5.0) - 0.006, 0.006 - 0.012 * smooth(18.4, 18.8, t), z];
    return { p, q: [-0.004, -0.024, z - 0.19], f: 62, d: 0.12 };
  };
  registerScene('duct', {
    tiles: 2,
    uniforms: () => ({ uPulse: { value: 0 } }),
    update(u, layer) { u.uPulse.value = ductCam(layer.t).p[2] + 0.32 - (layer.t - 18.4) * 1.9; },
  });

  // ---- switching room (m)
  const roomTrack = track([
    { t: 18.85, p: [0.46, 2.90, 1.55], q: [-0.14, 2.30, -1.2], f: 55 },
    { t: 19.12, p: [0.26, 2.38, -1.10], q: [-0.35, 1.75, -3.8], f: 55 },
    { t: 19.30, p: [0.16, 1.80, -2.80], q: [-0.62, 1.35, -4.6], f: 52 },
    { t: 19.45, p: [-0.36, 1.37, -4.02], q: [-0.70, 1.28, -4.50], f: 50 },
  ]);
  const roomCam = (t) => { const c = roomTrack(t); c.d = V.len(V.sub(c.q, c.p)); return c; };
  const cords = () => {
    const r = rng(23);
    const N = 520;
    const A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const side = r() < 0.5 ? -0.615 : 0.615;
      const z = -10 + r() * 11;
      const y = 0.4 + r() * 1.6;
      const z2 = z + (r() - 0.5) * 0.6;
      const y2 = y + (r() - 0.5) * 0.45;
      const col = r() < 0.68 ? 0 : r() < 0.6 ? 1 : 2;
      A.set([side, y, z, 0.03 + 0.2 * r() * r()], i * 4);
      B.set([side, y2, z2, col], i * 4);
      C.set([0.035 + 0.05 * r(), r(), 0, 0], i * 4);
    }
    const geo = stripGeometry(N, 18, { aA: A, aB: B, aC: C });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA, aB, aC;
      out float vS, vZ, vCol, vU, vZw;
      vec3 curve(float u) {
        vec3 p = mix(aA.xyz, aB.xyz, u);
        float k = 4.0 * u * (1.0 - u);
        p.y -= aA.w * k;
        p.x -= sign(aA.x) * aC.x * min(1.0, k * 2.2);
        return p;
      }
      void main() {
        float u = position.x;
        vec3 a = toView(curve(u)), b = toView(curve(min(1.0, u + 0.02))), c = toView(curve(max(0.0, u - 0.02)));
        vec2 t = normalize(b.xy / max(b.z, 0.01) - c.xy / max(c.z, 0.01) + vec2(1e-6, 0.0));
        float px = 2.0 * uTanFov * max(a.z, 0.02) / uRes.y;
        float w = max(0.0017, px * 0.7);
        a.xy += vec2(-t.y, t.x) * position.y * w;
        vS = position.y; vZ = a.z; vCol = aB.w; vU = u; vZw = curve(u).z;
        gl_Position = project(a);
      }`, `
      in float vS, vZ, vCol, vU, vZw;
      void main() {
        vec3 base = vCol < 0.5 ? vec3(0.62, 0.40, 0.015) : (vCol < 1.5 ? vec3(0.02, 0.28, 0.36) : vec3(0.5, 0.5, 0.52));
        float c = sqrt(max(0.0, 1.0 - vS * vS));
        float spec = pow(max(0.0, 1.0 - abs(vS - 0.35)), 18.0);
        float lamps = 0.55 + 0.45 * cos(vZw * 2.618);
        vec3 col = base * (0.05 + 0.2 * c) * lamps + vec3(0.6, 0.7, 0.85) * spec * 0.12 * lamps;
        float a = visible(vZ, 0.01) * 0.98;
        o = vec4(col * a, a);
      }`);
    return new THREE.Mesh(geo, mat);
  };
  let roomOverlay;
  registerScene('exchange', {
    tiles: 2,
    uniforms: () => ({ uPulse: { value: 0 } }),
    init() { roomOverlay = makeOverlayScene([cords()]); },
    update(u, layer) { u.uPulse.value = roomCam(layer.t).p[2] - 0.2 - (layer.t - 18.85) * 5.0; },
    overlay(engine, layer, target, jitter) { return drawOverlay(engine, roomOverlay, layer, target, jitter); },
  });

  // ---- the shore (m)
  const shore = track([
    { t: 19.45, p: [-1.0, 7.0, 22.0], q: [4.5, 2.4, 9.0], f: 48 },
    { t: 19.78, p: [-0.6, 4.2, 11.5], q: [2.6, 1.9, 3.5], f: 52 },
    { t: 20.08, p: [1.2, 1.25, 2.6], q: [-0.4, 0.2, -3.2], f: 50 },
    { t: 20.30, p: [-0.05, 0.34, -0.55], q: [-0.45, -0.05, -3.0], f: 54 },
  ]);
  const shoreCam = (t) => { const c = shore(t); c.d = V.len(V.sub(c.q, c.p)); return c; };
  let shoreOverlay;
  registerScene('coast', {
    tiles: 3,
    uniforms: () => ({ uPulse: { value: 0 } }),
    init() { shoreOverlay = makeOverlayScene([CITY.rainMesh(2200, [20, 12, 20], 0.34, 8.5, 0.0025, 0.14, 31), CITY.rainMesh(500, [5, 4, 5], 0.1, 7.5, 0.0008, 0.2, 32)]); },
    update(u, layer) { u.uPulse.value = (layer.t - 19.55) * 15.0; },
    overlay(engine, layer, target, jitter) { return drawOverlay(engine, shoreOverlay, layer, target, jitter); },
  });
  return { ductCam, roomCam, shoreCam };
})();
