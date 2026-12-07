// ------------------------------------------------------------------ scene: Bilbao by night (m)
const CITY = (() => {
  const phone = [0.02, 14.3, 0.03];
  const mast = [292, 31.2, -70];
  const riverX = (z) => 152 + 20 * Math.sin(z * 0.011 + 0.8);

  const cam = track([
    { t: 12.40, p: [0.062, 14.316, 0.118], q: [0.0533, 14.340, 0.067], f: 40 },    // at the antenna slot
    { t: 12.85, p: [-0.04, 14.47, 0.40], q: [0.02, 14.28, 0.00], f: 40 },
    { t: 13.25, p: [-0.43, 14.64, 0.33], q: [0.10, 14.26, -0.04], f: 42 },
    { t: 13.70, p: [-0.60, 14.80, 0.34], q: [2.4, 13.9, -0.42], f: 44 },
    { t: 14.15, p: [1.8, 16.5, -0.1], q: [40, 14.5, -10], f: 46 },
    { t: 14.90, p: [56, 31, -12], q: [172, 10, -42], f: 48 },
    { t: 15.60, p: [126, 38, -30], q: [232, 12, -56], f: 48 },
    { t: 16.35, p: [228, 38, -52], q: [292, 28.5, -70], f: 44 },
    { t: 16.90, p: [278, 33, -66.6], q: [292, 31.0, -70], f: 40 },
    { t: 17.20, p: [289.36, 31.26, -69.37], q: [292, 31.2, -70], f: 40 },
    { t: 17.65, p: [291.17, 31.2, -69.80], q: [292, 31.2, -70], f: 40 },
    { t: 18.05, p: [290.9, 29.4, -69.0], q: [292, 28.2, -70], f: 45 },
    { t: 18.40, p: [291.55, 24.45, -69.5], q: [292.05, 23.7, -70.0], f: 50 },
  ]);
  const camAt = (t) => {
    const c = cam(t);
    c.d = t < 16.9 ? 60 : V.len(V.sub([291.7, 31.2, -69.9], c.p));
    // hold the phone sharp, then rack to the town (evenly in dioptres, as a focus puller would)
    if (t < 14.15) c.d = 1 / lerp(1 / lerp(V.len(V.sub([0.0533, 14.340, 0.067], c.p)), V.len(V.sub(phone, c.p)), smooth(12.5, 12.85, t)), 1 / 60, smooth(13.62, 14.15, t));
    if (t > 18.05) c.d = lerp(c.d, V.len(V.sub(c.q, c.p)), smooth(18.05, 18.3, t));
    return c;
  };
  const frontAt = (t) => {
    if (t < 13.7) return Math.max(0, t - 12.42) * 1.7;
    const base = (13.7 - 12.42) * 1.7;
    const ride = V.len(V.sub(camAt(t).p, phone)) + 3.0 + 17 * smooth(13.8, 14.7, t) * (1 - smooth(16.2, 16.9, t));
    return lerp(base, ride, smooth(13.7, 14.3, t));
  };

  // ---- overlays: lamps, headlights, rain
  const lampData = () => {
    const pos = [], col = [];
    const r = rng(5);
    const add = (p, c, size, halo, move = [0, 0, 0], span = 0) => { pos.push(p[0], p[1], p[2], size); col.push(c[0], c[1], c[2], halo); extra.push(move[0], move[1], move[2], span); };
    const extra = [];
    const warm = [1.0, 0.58, 0.24], white = [0.75, 0.85, 1.0];
    for (let k = -3; k <= 12; k++) {
      const x = -16 + k * 48;
      for (let z = -306; z <= 238; z += 17) {
        if (Math.abs(x - riverX(z)) < 30) continue;
        if (Math.abs(x - 16) < 20 && Math.abs(z) < 14 && r() < 0.5) continue;
        add([x + 2.2, 6.8, z], warm.map((v) => v * (0.8 + 0.4 * r())), 0.14, 1.0);
      }
    }
    for (let k = -10; k <= 8; k++) {
      const z = -8 + k * 32;
      for (let x = -119; x <= 527; x += 17) {
        if (Math.abs(x - riverX(z)) < 30) continue;
        add([x, 6.8, z + 1.8], warm.map((v) => v * (0.7 + 0.4 * r())), 0.13, 1.0);
      }
    }
    for (const zb of [-118, 24]) for (let i = -30; i <= 30; i += 7.5) for (const s of [-4.2, 4.2]) add([riverX(zb) + i, 3.4, zb + s], [0.85, 0.9, 1.0], 0.1, 0.8);
    // quay lamps
    for (let z = -300; z < 230; z += 13) for (const s of [-29, 29]) add([riverX(z) + s, 3.6, z], warm, 0.11, 0.9);
    // cars: white towards, red away
    for (let i = 0; i < 90; i++) {
      const alongZ = r() < 0.55;
      const k = Math.floor(r() * 12) - 2;
      const dir = r() < 0.5 ? 1 : -1;
      const speed = 7 + 5 * r();
      const s0 = r() * 420 - 210;
      const c = dir > 0 ? white : [1.0, 0.05, 0.02];
      for (const off of [-0.65, 0.65]) {
        const p = alongZ ? [-16 + k * 48 - dir * 1.2 + off, 0.75, s0 - 40] : [s0 + 130, 0.75, -8 + k * 32 + dir * 1.1 + off];
        const x = alongZ ? p[0] : riverX(p[2]);
        if (alongZ && Math.abs(x - riverX(p[2])) < 34) continue;
        add(p, c.map((v) => v * (dir > 0 ? 1.1 : 0.7)), 0.09, dir > 0 ? 0.8 : 0.35, alongZ ? [0, 0, dir * speed] : [dir * speed, 0, 0], 160);
      }
    }
    // the red beacon on the far hill and a few windows of far towers
    add([880, 120, -330], [1, 0.06, 0.03], 0.6, 0.6);
    return { pos: new Float32Array(pos), col: new Float32Array(col), ext: new Float32Array(extra) };
  };

  const lampMesh = () => {
    const d = lampData();
    const geo = quadGeometry(d.pos.length / 4, { aP: d.pos, aC: d.col, aM: d.ext });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aP, aC, aM;
      out vec2 vUv; out vec3 vC; out float vZ, vCore, vHalo;
      void main() {
        vec3 wp = aP.xyz;
        if (aM.w > 0.0) { float s = mod(uTime * length(aM.xyz) + dot(wp, vec3(0.37, 0.0, 0.71)), aM.w) - aM.w * 0.5; wp += normalize(aM.xyz) * s; }
        vec3 v = toView(wp);
        float px = 2.0 * uTanFov * max(v.z, 0.05) / uRes.y;
        float core = max(aP.w, px * 0.9);
        float radius = max(aP.w * 13.0, px * 6.0);
        vec3 vv = v + vec3(position.xy * radius, 0.0);
        vUv = position.xy * radius / core;
        vC = aC.rgb * min(1.0, (aP.w / core) * (aP.w / core) + 0.16);
        vCore = radius / core;
        vHalo = aC.a;
        vZ = v.z - 0.3;
        gl_Position = project(vv);
      }`, `
      in vec2 vUv; in vec3 vC; in float vZ, vCore, vHalo;
      void main() {
        float r = length(vUv);
        float edge = clamp(1.0 - r / vCore, 0.0, 1.0);
        float core = exp(-r * r * 1.6);
        float halo = vHalo * (0.055 / (1.0 + r * r * 0.18) + 0.012 * edge) * edge;
        float vis = visible(vZ, 0.4);
        float air = exp(-vZ * 0.0016);
        o = vec4(vC * (core * 13.0 + halo * 4.0) * vis * air, 0.0);
      }`);
    return new THREE.Mesh(geo, mat);
  };

  const rainMesh = (count, size, len, speed, width, gain, seed) => {
    const r = rng(seed);
    const base = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) base.set([r() * size[0], r() * size[1], r() * size[2], r()], i * 4);
    const geo = stripGeometry(count, 1, { aB: base });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aB;
      uniform vec3 uSize; uniform float uLen, uSpeed, uWidth;
      out float vA, vZ, vS, vU; out vec3 vW;
      void main() {
        vec3 b = aB.xyz;
        b.y -= uTime * uSpeed * (0.85 + 0.3 * aB.w);
        b.x += uTime * uSpeed * 0.12;
        vec3 wp = uRo + mod(b - uRo, uSize) - 0.5 * uSize;
        vec3 dir = normalize(vec3(0.12, -1.0, 0.04));
        vec3 a = toView(wp), c = toView(wp + dir * uLen * (0.7 + 0.6 * aB.w));
        vec3 v = mix(a, c, position.x);
        vec2 t = normalize((c.xy / max(c.z, 0.01) - a.xy / max(a.z, 0.01)) + vec2(1e-6, 0.0));
        float px = 2.0 * uTanFov * max(v.z, 0.02) / uRes.y;
        float w = max(uWidth, px * 0.75);
        v.xy += vec2(-t.y, t.x) * position.y * w;
        vA = min(1.0, uWidth / w) * smoothstep(0.08, 0.5, v.z);
        vZ = v.z; vS = position.y; vU = position.x; vW = wp;
        gl_Position = project(v);
      }`, `
      uniform float uGain;
      in float vA, vZ, vS, vU; in vec3 vW;
      void main() {
        float shape = (1.0 - vS * vS) * sin(3.14159 * clamp(vU, 0.02, 0.98));
        // drops flare where they cross lamp light
        vec2 g = vec2(abs(fract((vW.x + 16.0) / 48.0 + 0.5) - 0.5) * 48.0, abs(fract(vW.z / 17.0 + 0.5) - 0.5) * 17.0);
        float lamp = exp(-dot(g, g) * 0.03) * exp(-abs(vW.y - 6.0) * 0.18);
        vec3 c = vec3(0.16, 0.18, 0.24) + vec3(1.0, 0.6, 0.28) * (lamp * 1.6 + 0.1);
        o = vec4(c * shape * vA * uGain * visible(vZ, 0.05) * exp(-vZ * 0.05), 0.0);
      }`, { uSize: { value: new THREE.Vector3(...size) }, uLen: { value: len }, uSpeed: { value: speed }, uWidth: { value: width }, uGain: { value: gain } });
    return new THREE.Mesh(geo, mat);
  };

  // drops gathering and letting go: under the handrail, and off the gutter above the balcony
  const dripMesh = () => {
    const r = rng(31);
    const N = 40;
    const base = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const rail = i < 24;
      base.set(rail ? [0.43 + 0.012 * (r() - 0.5), 13.903, -1.6 + 3.2 * r(), r()] : [0.40 + 0.16 * r(), 15.7 + 0.25 * r(), -1.5 + 3.0 * r(), r()], i * 4);
    }
    const geo = stripGeometry(N, 1, { aB: base });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aB;
      out float vA, vZ, vS, vU;
      void main() {
        float T = 0.75 + 0.9 * fract(aB.w * 7.31);
        float tau = mod(uTime + aB.w * 13.7, T);
        float hang = 0.35 * T, fall = max(tau - hang, 0.0);
        float v = 9.81 * fall, R = 0.0019 * (fall > 0.0 ? 1.0 : 0.45 + 0.55 * tau / hang);
        vec3 head = aB.xyz - vec3(0.0, R + 4.905 * fall * fall, 0.0);
        vec3 tail = head + vec3(0.0, min(v * 0.011, 4.905 * fall * fall) + R * 1.3, 0.0);
        vec3 a = toView(head - vec3(0.0, R, 0.0)), c = toView(tail);
        vec3 vv = mix(a, c, position.x);
        vec2 t = normalize((c.xy / max(c.z, 0.01) - a.xy / max(a.z, 0.01)) + vec2(1e-6, 0.0));
        float px = 2.0 * uTanFov * max(vv.z, 0.02) / uRes.y;
        float w = max(R, px * 0.8);
        vv.xy += vec2(-t.y, t.x) * position.y * w;
        vA = min(1.0, R / w) * smoothstep(0.04, 0.2, vv.z) * step(aB.y - 3.2, head.y);
        vZ = vv.z; vS = position.y; vU = position.x;
        gl_Position = project(vv);
      }`, `
      in float vA, vZ, vS, vU;
      void main() {
        // a bead of water: bright rim and a point of lamp light, nearly clear in the middle
        float body = (1.0 - vS * vS) * smoothstep(0.0, 0.18, vU) * smoothstep(1.0, 0.55, vU);
        float glint = exp(-((vS + 0.35) * (vS + 0.35) * 14.0 + (vU - 0.3) * (vU - 0.3) * 40.0));
        vec3 c = vec3(0.10, 0.075, 0.055) * (0.4 + 0.9 * vS * vS) + vec3(1.0, 0.72, 0.42) * glint * 0.9;
        o = vec4(c * body * vA * visible(vZ, 0.03), 0.0);
      }`);
    return new THREE.Mesh(geo, mat);
  };

  let overlay;
  registerScene('city', {
    tiles: 4,
    uniforms: () => {
      const data = new Uint8Array(256 * 2);
      data.set(PACKET.record.subarray(0, 256), 256);
      const tex = new THREE.DataTexture(data, 256, 2, THREE.RedFormat, THREE.UnsignedByteType);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      tex.needsUpdate = true;
      // the count under the heart, already one higher: the app does not wait for the server
      const CW = 168, CH = 56;
      const c = document.createElement('canvas'); c.width = CW; c.height = CH;
      const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
      g.fillStyle = '#fff'; g.font = `600 46px ${FONT_STACK}`; g.textBaseline = 'middle'; g.fillText('42,000', 4, CH / 2 + 2);
      const src = g.getImageData(0, 0, CW, CH).data, ink = new Uint8Array(CW * CH);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) ink[y * CW + x] = src[((CH - 1 - y) * CW + x) * 4];
      const count = new THREE.DataTexture(ink, CW, CH, THREE.RedFormat, THREE.UnsignedByteType);
      count.magFilter = count.minFilter = THREE.LinearFilter; count.needsUpdate = true;
      return { tCount: { value: count }, tData: { value: tex }, uFront: { value: 0 }, uWaveGain: { value: 0 }, uCutaway: { value: 0 }, uPhone: { value: new THREE.Vector3(...phone) }, uNear: { value: 1 } };
    },
    init() {
      overlay = {
        lamps: lampMesh(),
        far: rainMesh(2600, [36, 22, 36], 0.42, 8.5, 0.004, 0.11, 11),
        near: rainMesh(900, [5, 4, 5], 0.07, 6.5, 0.0007, 0.2, 12),
        drips: dripMesh(),
      };
      overlay.scene = makeOverlayScene([overlay.lamps, overlay.far, overlay.near, overlay.drips]);
    },
    update(u, layer) {
      const t = layer.t;
      u.uFront.value = frontAt(t);
      u.uWaveGain.value = smooth(12.42, 12.7, t) * (1 - 0.75 * smooth(17.3, 18.0, t));
      u.uCutaway.value = smooth(16.85, 17.35, t);
      u.uNear.value = t < 14.5 ? 1 : 0;
    },
    overlay(engine, layer, target, jitter) {
      overlay.near.visible = layer.t < 14.2;
      overlay.drips.visible = layer.t < 14.5;
      return drawOverlay(engine, overlay.scene, layer, target, jitter);
    },
  });
  return { camAt, phone, mast, rainMesh };
})();
