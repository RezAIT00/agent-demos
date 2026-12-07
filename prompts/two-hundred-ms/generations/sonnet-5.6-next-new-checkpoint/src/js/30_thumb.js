// ------------------------------------------------------------------ scene: thumb on the touchscreen (mm)
const THUMB = (() => {
  // pose: local +X runs from the tip toward the base, +Y is the nail side
  const X = V.norm([Math.cos(36 * DEG), Math.sin(36 * DEG), 0.2]);
  const Y0 = V.norm(V.sub([0, 1, 0], V.mul(X, X[1])));
  const Z0 = V.cross(X, Y0);
  const roll = 24 * DEG;
  const Y = V.add(V.mul(Y0, Math.cos(roll)), V.mul(Z0, -Math.sin(roll)));
  const Z = V.add(V.mul(Z0, Math.cos(roll)), V.mul(Y0, Math.sin(roll)));
  const contactXZ = [0.4, 0.8];

  // the same primitives as the shader, to find the lowest point of the pad
  const taper = (p, a, b, ra, rb) => { const pa = V.sub(p, a), ba = V.sub(b, a); const h = clamp01(V.dot(pa, ba) / V.dot(ba, ba)); return V.len(V.sub(pa, V.mul(ba, h))) - lerp(ra, rb, h); };
  const ellip = (p, r) => { const k0 = Math.hypot(p[0] / r[0], p[1] / r[1], p[2] / r[2]); const k1 = Math.hypot(p[0] / r[0] ** 2, p[1] / r[1] ** 2, p[2] / r[2] ** 2); return k0 * (k0 - 1) / k1; };
  const smin = (a, b, k) => { const h = clamp01(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
  const base = (q) => {
    let d = taper(q, [7.4, 0.7, 0], [23, 1, 0], 7.1, 9.2);
    d = smin(d, ellip(V.sub(q, [10.6, -1.7, 0]), [8.4, 6.3, 8.3]), 3.2);
    d = smin(d, ellip(V.sub(q, [25.5, 0.9, 0]), [6.5, 9.9, 10.3]), 2.6);
    d = smin(d, taper(q, [26, 0.9, 0], [47, -0.2, 0], 9.7, 10.6), 2.0);
    return d;
  };
  const toLocal = (w) => [V.dot(X, w), V.dot(Y, w), V.dot(Z, w)];
  // lowest world point of the shape relative to its local origin
  let low = { y: 1e9, x: 0, z: 0 };
  for (let x = -2; x <= 22; x += 0.25) for (let z = -8; z <= 8; z += 0.25) {
    let y = -16;
    for (let i = 0; i < 60; i++) { const d = base(toLocal([x, y, z])); if (d < 0.003) break; y += d * 0.9; if (y > 14) break; }
    if (y < low.y) low = { y, x, z };
  }

  const gapAt = (t) => {
    const hover = track([{ t: 0, g: 1.05 }, { t: 1.2, g: 0.92 }, { t: 2.2, g: 0.66 }, { t: 2.7, g: 0.34 }, { t: 3.0, g: 0.0 }]);
    if (t < 3.0) return Math.max(0, hover(t).g) + 0.018 * Math.sin(t * 7.3) * smooth(2.9, 2.2, t);
    return -0.55 * smooth(3.0, 3.32, t);
  };

  const pose = (t) => {
    const gap = gapAt(t);
    const T = [contactXZ[0] - low.x, gap - low.y, contactXZ[1] - low.z];
    return { gap, T };
  };

  // UI masks: R heart outline, G heart fill, B old count, A new count
  const uiTexture = () => {
    const W = 1536, H = 1152, k = 48;
    const px = (x) => (x + 16) * k, py = (z) => (z + 12) * k;
    const mask = (draw) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.strokeStyle = '#fff';
      draw(g);
      return g.getImageData(0, 0, W, H).data;
    };
    const hx = px(-5.2), hy = py(0.4), hs = 8.4 * k;
    const outline = mask((g) => { heartPath(g, hx, hy, hs); g.lineWidth = 0.82 * k; g.lineJoin = 'round'; g.stroke(); });
    const fill = mask((g) => { heartPath(g, hx, hy, hs); g.fill(); g.lineWidth = 0.82 * k; g.lineJoin = 'round'; g.stroke(); });
    const digits = (s) => mask((g) => { g.font = `600 ${2.9 * k}px ${FONT_STACK}`; g.textAlign = 'center'; g.fillText(s, px(-5.2), py(7.4)); });
    const a = digits('41,999'), b = digits('42,000');
    const data = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4;
      data[d] = outline[s]; data[d + 1] = fill[s]; data[d + 2] = a[s]; data[d + 3] = b[s];
    }
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    return tex;
  };

  const drops = () => {
    const R = rng(77), out = [];
    // a few hand-placed drops where the lens will see them
    const fixed = [[-10.4, 4.6, 1.05], [-12.8, -2.2, 0.62], [7.8, 6.8, 1.35], [-6.9, 8.9, 0.5], [3.1, 8.2, 0.34], [-9.4, -6.4, 0.9], [11.5, -3.5, 1.1], [-2.0, 11.8, 0.85], [-15.5, 1.5, 0.45]];
    for (const [x, z, r] of fixed) out.push(new THREE.Vector4(x, z, r, r * 0.42));
    while (out.length < 28) {
      const x = -17 + R() * 36, z = -16 + R() * 28;
      if (Math.hypot(x + 5.2, z - 0.4) < 5.6 || Math.hypot(x - 2, z - 1) < 5 || Math.hypot(x + 5.2, z - 6.8) < 3.5) continue;
      const r = 0.1 + 0.5 * R() ** 3;
      out.push(new THREE.Vector4(x, z, r, r * (0.34 + 0.18 * R())));
    }
    return out;
  };

  // ---------------- capacitive field lines
  const fieldLines = () => {
    const pitch = 3.4, c = Math.cos(0.7853981), s = Math.sin(0.7853981);
    // inverse of the shader's diamondCell rotation
    const world = (i, j) => { const u = (i + 0.5) * pitch, v = (j + 0.5) * pitch; return [c * u + s * v, -s * u + c * v]; };
    const A = [], B = [], P = [];
    const R = rng(11);
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      if ((((i + j) % 2) + 2) % 2 !== 0) continue;
      const a = world(i, j);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const b = world(i + di, j + dj);
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const dist = Math.hypot(mid[0] - contactXZ[0], mid[1] - contactXZ[1]);
        if (dist > 13 || R() < 0.12 + dist * 0.025) continue;
        const levels = dist < 7 ? 3 : 2;
        for (let l = 0; l < levels; l++) {
          const f = 0.12 + 0.2 * l, off = (R() - 0.5) * 0.7;
          A.push(a[0] + (mid[0] - a[0]) * f + off, 0.0, a[1] + (mid[1] - a[1]) * f - off, 0.35 + l * 0.55 + R() * 0.2);
          B.push(b[0] + (mid[0] - b[0]) * f + off, 0.0, b[1] + (mid[1] - b[1]) * f - off, R());
          P.push(dist, l, mid[1], 0);
        }
      }
    }
    // lines that leave the electrodes and end on the skin itself
    for (let n = 0; n < 150; n++) {
      const ang = R() * Math.PI * 2, rad = 1.2 + R() * 5.2;
      const x = contactXZ[0] + Math.cos(ang) * rad, z = contactXZ[1] + Math.sin(ang) * rad;
      A.push(x, 0, z, 0.6 + R() * 0.8);
      B.push(contactXZ[0] + Math.cos(ang) * rad * 0.28 + (R() - 0.5), 0, contactXZ[1] + Math.sin(ang) * rad * 0.28 + (R() - 0.5), R());
      P.push(rad * 0.4, 0, z, 1);
    }
    const count = A.length / 4;
    const geo = stripGeometry(count, 40, { aA: new Float32Array(A), aB: new Float32Array(B), aP: new Float32Array(P) });
    const mat = overlayMaterial(`
      in vec3 position; in vec4 aA, aB, aP;
      uniform vec3 uContact; uniform float uGap, uScanRow, uFade, uDetect;
      out float vZ, vEdge, vI, vS;
      vec3 curve(float s) {
        vec3 a = aA.xyz, b = aB.xyz;
        float h = aA.w;
        vec3 tip = vec3(uContact.x, max(uGap, 0.0) + 0.12, uContact.z);
        if (aP.w > 0.5) {
          // terminates on the finger: end point lifts to the pad surface
          vec3 end = vec3(b.x, max(uGap, 0.0) + 0.12 + 0.11 * dot(b.xz - uContact.xz, b.xz - uContact.xz), b.z);
          vec3 c1 = a + vec3(0.0, h * 0.9, 0.0), c2 = end - vec3(0.0, h * 0.5, 0.0);
          float u = 1.0 - s;
          return u * u * u * a + 3.0 * u * u * s * c1 + 3.0 * u * s * s * c2 + s * s * s * end;
        }
        vec3 c1 = a + vec3((a.x - b.x) * 0.12, h * 1.35, (a.z - b.z) * 0.12);
        vec3 c2 = b + vec3((b.x - a.x) * 0.12, h * 1.35, (b.z - a.z) * 0.12);
        // the finger is a conductor to ground: nearby field bends up into it
        float w = exp(-aP.x * aP.x / 20.0) * smoothstep(2.4, 0.2, uGap);
        c1 = mix(c1, tip + vec3((a.x - tip.x) * 0.22, 0.25, (a.z - tip.z) * 0.22), w * 0.78);
        c2 = mix(c2, tip + vec3((b.x - tip.x) * 0.22, 0.25, (b.z - tip.z) * 0.22), w * 0.78);
        float u = 1.0 - s;
        vec3 p = u * u * u * a + 3.0 * u * u * s * c1 + 3.0 * u * s * s * c2 + s * s * s * b;
        if (aP.w < 0.5) p.y = min(p.y, max(uGap, 0.0) + 0.3 + 0.13 * dot(p.xz - uContact.xz, p.xz - uContact.xz));
        return p;
      }
      void main() {
        float s = position.x;
        vec3 p = curve(s), q = curve(min(s + 0.02, 1.0)), r = curve(max(s - 0.02, 0.0));
        vec3 v = toView(p), tv = toView(q) - toView(r);
        vec2 sd = normalize(vec2(-tv.y * v.z + v.y * tv.z, tv.x * v.z - v.x * tv.z) + 1e-9);
        float px = 2.0 * uTanFov * v.z / uRes.y;
        float w = max(0.022, px * 1.35);
        v.xy += sd * position.y * w * 2.2;
        vZ = v.z; vEdge = position.y * 2.2;
        float near = exp(-aP.x * aP.x / 55.0);
        float row = exp(-pow((aP.z - uScanRow) / 1.5, 2.0));
        float flow = 0.72 + 0.28 * sin(s * 22.0 - uTime * 9.0 + aB.w * 6.28);
        float intensity = (0.2 + 0.8 * near) * (0.7 + 1.1 * row) * flow * (1.0 + 0.9 * uDetect * near);
        if (aP.w > 0.5) intensity *= 0.85 * smoothstep(2.0, 0.3, uGap);
        vI = intensity * min(1.0, 0.022 / w * 1.15) * uFade;
        vS = s;
        gl_Position = project(v);
      }`, `
      in float vZ, vEdge, vI, vS;
      void main() {
        float core = exp(-vEdge * vEdge * 2.4) + 0.12 * exp(-vEdge * vEdge * 0.55);
        float vis = visible(vZ, 0.12);
        vec3 col = vec3(1.0, 0.72, 0.36) * core * vI * 0.46 * vis;
        col *= smoothstep(0.0, 0.08, vS) * smoothstep(1.0, 0.92, vS);
        o = vec4(col, 0.0);
      }`, {
      uContact: { value: new THREE.Vector3() }, uGap: { value: 1 }, uScanRow: { value: 0 }, uFade: { value: 1 }, uDetect: { value: 0 },
    });
    return new THREE.Mesh(geo, mat);
  };

  // controller state as a function of film time
  const scanRow = (t) => { const ms = (t - T.tap) * 6.944; const ph = ms / 4.1667 - Math.floor(ms / 4.1667); return -11 + 22 * ph; };
  const detect = (t) => smooth(3.68, 3.84, t) * (1 - 0.65 * smooth(4.4, 4.8, t));

  registerScene('thumb', {
    tiles: 2,
    uniforms: () => ({
      uThumbM: { value: new THREE.Matrix3() }, uThumbT: { value: new THREE.Vector3() }, uPress: { value: 0 }, uRed: { value: 0 },
      uCountNew: { value: 0 }, uDetect: { value: 0 }, uScanRow: { value: 0 }, uDrop: { value: drops() }, uUI: { value: uiTexture() },
      uContact: { value: new THREE.Vector3(contactXZ[0], 0, contactXZ[1]) },
    }),
    init() { this.lines = makeOverlayScene([fieldLines()]); },
    update(u, layer) {
      const t = layer.t, p = pose(t);
      u.uThumbM.value.set(X[0], X[1], X[2], Y[0], Y[1], Y[2], Z[0], Z[1], Z[2]);
      u.uThumbT.value.set(...p.T);
      u.uPress.value = smooth(2.98, 3.34, t);
      u.uRed.value = smooth(T.localRed, T.localRed + 0.2, t);
      u.uCountNew.value = smooth(T.localRed + 0.02, T.localRed + 0.1, t);
      u.uDetect.value = detect(t);
      u.uScanRow.value = scanRow(t);
    },
    overlay(engine, layer, target, jitter) {
      const t = layer.t, p = pose(t);
      return drawOverlay(engine, this.lines, layer, target, jitter, (u) => {
        u.uContact.value.set(contactXZ[0], 0, contactXZ[1]);
        u.uGap.value = p.gap; u.uScanRow.value = scanRow(t); u.uDetect.value = detect(t);
        u.uFade.value = 1 - smooth(4.65, 5.0, t);
      });
    },
  });

  // ---------------- camera
  const cam = track([
    { t: 0.0, p: [-10.5, 12.4, 41.0], q: [0.2, 3.9, 0.5], f: 28 },
    { t: 1.5, p: [-13.4, 11.8, 37.4], q: [-0.9, 3.2, 0.7], f: 28 },
    { t: 3.0, p: [-17.0, 12.6, 33.0], q: [-2.6, 2.0, 0.9], f: 28 },
    { t: 3.75, p: [-18.4, 15.4, 28.6], q: [-4.2, 0.8, 1.4], f: 28 },
    { t: 4.55, p: [-16.4, 18.6, 21.4], q: [-6.0, 0.0, 1.6], f: 28 },
  ]);
  const dive = [-7.62, 0.0, 1.32];
  const focusPt = [-1.2, 1.8, 3.2];
  const T0 = 4.55, T1 = 5.2;
  const camAt = (t) => {
    if (t <= T0) { const c = cam(t); c.d = V.len(V.sub(V.lerp(focusPt, [-5.2, 0.6, 2.0], smooth(3.4, 4.1, t)), c.p)); return c; }
    // exponential zoom into one red subpixel
    const c0 = cam(T0), v0 = V.sub(c0.p, c0.q);
    const s = clamp01((t - T0) / (T1 - T0));
    const d0 = V.len(v0), d1 = 0.55;
    const dist = Math.exp(lerp(Math.log(d0), Math.log(d1), easeInOut(s) * 0.35 + s * s * 0.65));
    const dir0 = V.norm(v0), dir1 = V.norm([-0.12, 0.95, 0.3]);
    const dir = V.norm(V.lerp(dir0, dir1, easeInOut(s * 1.15)));
    const q = V.lerp(c0.q, dive, easeInOut(clamp01(s * 1.7)));
    const df = V.len(V.sub([-5.2, 0.6, 2.0], c0.p));
    return { p: V.add(q, V.mul(dir, dist)), q, f: 28, d: s < 0.35 ? lerp(df, dist, s / 0.35) : dist, r: 0 };
  };
  return { camAt, pose, contactXZ, dive };
})();
