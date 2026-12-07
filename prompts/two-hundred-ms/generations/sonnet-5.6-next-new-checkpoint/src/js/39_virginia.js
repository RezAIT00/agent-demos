// ------------------------------------------------------------------ scene: Virginia (m)
const VIRGINIA = (() => {
  const path = track([
    { t: 34.10, p: [-14, 15, 6170], q: [-24, 9, 5990], f: 56 },
    { t: 34.55, p: [-34, 62, 6040], q: [-52, 12, 5820], f: 56 },
    { t: 35.00, p: [-95, 340, 5600], q: [-60, 0, 5080], f: 54 },
    { t: 35.55, p: [-130, 820, 4150], q: [-40, 0, 3200], f: 54 },
    { t: 36.15, p: [-60, 720, 2100], q: [10, 0, 1050], f: 52 },
    { t: 36.75, p: [250, 300, 690], q: [130, 0, 10], f: 52 },
    { t: 37.20, p: [60, 124, 400], q: [-120, 8, 90], f: 48 },
    { t: 37.60, p: [-165, 18.4, 141], q: [-170, 0, 129], f: 56 },
  ]);
  const camAt = (t) => { const c = path(t); c.d = V.len(V.sub(c.q, c.p)); return c; };
  const headZ = catmull([34.1, 34.5, 35.0, 35.6, 36.3, 36.9, 37.6], [5990, 5720, 4650, 2850, 1050, 380, 190]);

  // ---- thin steel: transmission pylons, conductors, substation gantries, and gulls over the surf
  const steel = () => {
    const segs = [];
    const add = (a, b, w, kind = 0, seed = 0) => segs.push([a, b, w, kind, seed]);
    const sag = (a, b, drop, n, w) => {
      for (let i = 0; i < n; i++) {
        const u = i / n, v = (i + 1) / n;
        const f = (x) => [lerp(a[0], b[0], x), lerp(a[1], b[1], x) - drop * 4 * x * (1 - x), lerp(a[2], b[2], x)];
        add(f(u), f(v), w);
      }
    };
    const pylon = (x, z, h) => {
      const base = 6, top = 1.6;
      const corner = (i, y) => { const r = lerp(base, top, y / h); return [x + (i % 2 ? r : -r), y, z + (i < 2 ? -r : r)]; };
      for (let i = 0; i < 4; i++) add(corner(i, 0), corner(i, h), 0.22);
      for (let k = 0; k < 6; k++) {
        const y0 = (k / 6) * h, y1 = ((k + 1) / 6) * h;
        for (const [i, j] of [[0, 1], [1, 3], [3, 2], [2, 0]]) { add(corner(i, y0), corner(j, y1), 0.1); add(corner(j, y0), corner(i, y1), 0.1); add(corner(i, y1), corner(j, y1), 0.1); }
      }
      for (const y of [h - 7, h - 3.5, h]) add([x - 10, y, z], [x + 10, y, z], 0.18);
    };
    const line = [[470, 1500], [470, 1100], [470, 720], [468, 370]];
    for (const [x, z] of line) pylon(x, z, 38);
    for (let i = 0; i + 1 < line.length; i++) for (const dx of [-9.5, -5, 5, 9.5]) for (const y of [31, 34.5]) sag([line[i][0] + dx, y, line[i][1]], [line[i + 1][0] + dx, y, line[i + 1][1]], 7, 14, 0.05);
    for (const dx of [-9.5, 0, 9.5]) sag([468 + dx, 31, 370], [430 + dx * 3, 14, 292], 2, 8, 0.05);
    // gantries and bus bars
    for (const z of [96, 190, 292]) {
      for (let x = 362; x <= 582; x += 44) { add([x, 0, z], [x, 15, z], 0.55); add([x - 1.2, 0, z], [x, 9, z], 0.1); add([x + 1.2, 0, z], [x, 9, z], 0.1); }
      add([362, 15, z], [582, 15, z], 0.42); add([362, 13.6, z], [582, 13.6, z], 0.28);
      for (let x = 362; x < 582; x += 5.5) add([x, 13.6, z], [x + 2.75, 15, z], 0.07);
    }
    for (let x = 372; x <= 570; x += 22) { sag([x, 13.6, 96], [x, 13.6, 190], 1.2, 8, 0.07); sag([x, 13.6, 190], [x, 13.6, 292], 1.2, 8, 0.07); }
    // perimeter fence rail and posts
    const ring = [[-620, -480], [660, -480], [660, 480], [-620, 480], [-620, -480]];
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[i + 1];
      add([a[0], 2.5, a[1]], [b[0], 2.5, b[1]], 0.05);
      add([a[0], 1.3, a[1]], [b[0], 1.3, b[1]], 0.03);
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0; d < len; d += 6) { const u = d / len; add([lerp(a[0], b[0], u), 0, lerp(a[1], b[1], u)], [lerp(a[0], b[0], u), 2.6, lerp(a[1], b[1], u)], 0.05); }
    }
    // light poles along the campus road
    for (let z = -440; z <= 440; z += 55) for (const x of [-309, 289]) { add([x, 0, z], [x, 9, z], 0.13); add([x, 9, z], [x + (x < 0 ? -1.6 : 1.6), 9.1, z], 0.1); }
    // gulls
    const r = rng(303);
    for (let i = 0; i < 7; i++) {
      // well off to one side of the flight: a bird passing close to a fast lens is only a smear
      const c = [28 + r() * 90, 12 + r() * 20, 5985 + r() * 90];
      const s = 0.45 + r() * 0.2, seed = r() * 6;
      for (const side of [-1, 1]) {
        const wrist = [c[0] + side * s * 0.55, c[1] + 0.16 * s, c[2] + 0.1];
        add(c, wrist, 0.075, 1, seed);
        add(wrist, [c[0] + side * s * 1.25, c[1] - 0.02, c[2] + 0.28], 0.045, 2, seed);
      }
    }
    const N = segs.length;
    const A = new Float32Array(N * 4), B = new Float32Array(N * 4), K = new Float32Array(N * 4);
    segs.forEach(([a, b, w, kind, seed], i) => { A.set([a[0], a[1], a[2], w], i * 4); B.set([b[0], b[1], b[2], 0], i * 4); K.set([kind, seed, 0, 0], i * 4); });
    const geo = stripGeometry(N, 1, { aA: A, aB: B, aK: K });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA, aB, aK;
      out float vZ, vS, vA; out vec3 vC;
      void main() {
        vec3 a = aA.xyz, b = aB.xyz;
        float bird = step(0.5, aK.x);
        if (bird > 0.5) {
          vec3 drift = vec3(sin(uTime * 0.7 + aK.y) * 4.0, sin(uTime * 1.1 + aK.y * 2.0) * 1.2, -uTime * 2.0 + 34.0 * 2.0);
          a += drift; b += drift;
          // the wrists beat, the wing tips beat further
          float beat = sin(uTime * 7.0 + aK.y);
          if (aK.x > 1.5) { a.y += beat * 0.16; b.y += beat * 0.36; } else b.y += beat * 0.16;
        }
        vec3 va = toView(a), vb = toView(b);
        // clip to the near side of the lens
        if (va.z < 0.5 && vb.z < 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (va.z < 0.5) va = mix(va, vb, (0.5 - va.z) / (vb.z - va.z));
        if (vb.z < 0.5) vb = mix(vb, va, (0.5 - vb.z) / (va.z - vb.z));
        vec3 v = mix(va, vb, position.x);
        vec2 t = normalize(vb.xy / vb.z - va.xy / va.z + vec2(1e-7, 0.0));
        float px = 2.0 * uTanFov * v.z / uRes.y;
        float w = max(aA.w, px * 0.6);
        v.xy += vec2(-t.y, t.x) * position.y * w;
        vA = min(1.0, aA.w / w * 1.4) * exp(-v.z * 0.00018);
        vC = bird > 0.5 ? vec3(0.9, 0.82, 0.74) : vec3(0.17, 0.135, 0.11) + vec3(0.2, 0.12, 0.05) * max(0.0, position.y);
        vZ = v.z; vS = position.y;
        gl_Position = project(v);
      }`, `
      in float vZ, vS, vA; in vec3 vC;
      void main() {
        float a = vA * (1.0 - smoothstep(0.6, 1.0, abs(vS))) * visible(vZ, 1.0);
        o = vec4(vC * a, a);
      }`, {});
    return new THREE.Mesh(geo, mat);
  };

  let overlay;
  registerScene('virginia', {
    tiles: 4,
    uniforms: () => ({ uHead: { value: 6000 }, uHeadGain: { value: 1 } }),
    init() { overlay = makeOverlayScene([steel()]); },
    update(u, layer) {
      u.uHead.value = headZ(layer.t);
      u.uHeadGain.value = smooth(34.1, 34.35, layer.t) * (1 - smooth(37.25, 37.55, layer.t));
    },
    overlay(engine, layer, target, jitter) { return drawOverlay(engine, overlay, layer, target, jitter); },
  });
  return { camAt };
})();
