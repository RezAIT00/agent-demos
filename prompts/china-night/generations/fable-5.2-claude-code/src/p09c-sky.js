// ───────────────────────── drone light show above the Huangpu, searchlight beams, haze ─────────────────────────
let droneColor = null;
(function drones() {
  const N = 330, C = [23, 55, -27], S = 9.5, UPV = [0, 0.853, -0.522];
  // a shape = strokes (polylines with a colour); N points are spread along them by length
  function shape(strokes) {
    const lens = strokes.map(s => { let l = 0; for (let i = 1; i < s.p.length; i++) l += Math.hypot(s.p[i][0] - s.p[i - 1][0], s.p[i][1] - s.p[i - 1][1]); return l * (s.w || 1); }), tot = lens.reduce((a, b) => a + b, 0), out = [];
    strokes.forEach((s, k) => { const n = k === strokes.length - 1 ? N - out.length : Math.max(2, Math.round(N * lens[k] / tot)), pts = s.p, cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      for (let j = 0; j < n && out.length < N; j++) { const d = (j + 0.5) / n * cum[cum.length - 1]; let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const f = (d - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); out.push([lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f), ...s.c]); } });
    while (out.length < N) out.push(out[out.length - 1].slice());
    return out.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  }
  const curve = (f, n = 40) => { const p = []; for (let i = 0; i <= n; i++) p.push(f(i / n)); return p; };
  const pink = col('#ff5fb0'), pinkL = col('#ffa8d8'), goldc = col('#ffd040'), green = col('#40e080'), red = col('#ff2a50'), orange = col('#ff7a18'), white = col('#ffffff'), cyan = col('#40d0ff');
  // lotus: five pointed petals over a leaf line
  const petal = (ang, L, w, c) => ({ c, p: curve(s => { const side = s < 0.5 ? -1 : 1, q = s < 0.5 ? s * 2 : 2 - s * 2, x = side * w * Math.sin(Math.PI * q) * (1 - 0.25 * q), y = L * q, a = ang * Math.PI / 180; return [x * Math.cos(a) + y * Math.sin(a), -0.55 - x * Math.sin(a) + y * Math.cos(a)]; }, 48) });
  const lotus = shape([petal(0, 1.45, 0.3, pink), petal(-36, 1.25, 0.27, pinkL), petal(36, 1.25, 0.27, pinkL), petal(-70, 1.0, 0.23, pink), petal(70, 1.0, 0.23, pink),
  { c: goldc, p: curve(s => [0.13 * Math.cos(s * TAU), -0.38 + 0.1 * Math.sin(s * TAU)], 16), w: 1.4 }, { c: green, p: curve(s => [-1.1 + 2.2 * s, -0.66 - 0.16 * Math.sin(Math.PI * s)]) }, { c: cyan, p: curve(s => [-0.8 + 1.6 * s, -0.95 + 0.04 * Math.sin(s * TAU * 3)]), w: 0.7 }]);
  // koi: body, forked tail, fins, eye, scale arcs
  const koi = shape([{ c: orange, p: curve(s => { const q = s < 0.5 ? s * 2 : 2 - s * 2, sg = s < 0.5 ? 1 : -0.85; return [0.82 - 1.5 * q, sg * 0.36 * Math.pow(Math.sin(Math.PI * Math.pow(q, 0.8)), 0.9) * (1 - 0.3 * q)]; }, 64) },
  { c: red, p: [[-0.66, 0.05], [-0.92, 0.3], [-1.12, 0.46], [-1.0, 0.12], [-0.94, 0], [-1.0, -0.12], [-1.12, -0.46], [-0.92, -0.3], [-0.66, -0.05]] }, { c: red, p: [[0.3, 0.36], [0.12, 0.56], [-0.08, 0.6], [-0.26, 0.34]] }, { c: red, p: [[0.34, -0.3], [0.22, -0.52], [0.02, -0.56], [-0.04, -0.32]] },
  { c: white, p: curve(s => [0.56 + 0.07 * Math.cos(s * TAU), 0.09 + 0.07 * Math.sin(s * TAU)], 12), w: 1.6 }, { c: white, p: curve(s => [0.22 + 0.14 * Math.cos(-1.2 + s * 2.4), 0.2 * Math.sin(-1.2 + s * 2.4)], 12) }, { c: white, p: curve(s => [-0.1 + 0.13 * Math.cos(-1.2 + s * 2.4), 0.17 * Math.sin(-1.2 + s * 2.4)], 12) }, { c: goldc, p: curve(s => [-0.4 + 0.11 * Math.cos(-1.2 + s * 2.4), 0.13 * Math.sin(-1.2 + s * 2.4)], 12) }]);
  // heart: double outline
  const hc = (k, c) => ({ c, p: curve(s => { const a = s * TAU; return [k * 16 * Math.pow(Math.sin(a), 3) / 15, k * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 15 + 0.08]; }, 80) });
  const heart = shape([hc(1, red), hc(0.66, col('#ff7aa0')), hc(0.3, white)]);
  const shapes = [lotus, koi, heart], avg = shapes.map(sh => { const a = [0, 0, 0]; for (const p of sh) { a[0] += p[2] / N; a[1] += p[3] / N; a[2] += p[4] / N; } return a; });
  const ph = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) ph[i] = rnd();
  let pts = null;
  LATE.push(() => { pts = makeGlowPoints(N, true); const s = pts.geometry.attributes.gsz.array; for (let i = 0; i < N; i++) { s[i * 2] = 1.15; s[i * 2 + 1] = 0; } fxGroup.add(pts); });
  light(C[0], C[1] - 14, C[2] + 3, P.white, 2.2, 36, 3); light(C[0] + 6, C[1] - 26, C[2] + 6, P.white, 1.6, 26, 3);
  const st = t => { const sg = Math.floor(t / 4) % 3, f = t / 4 - Math.floor(t / 4); return [sg, (sg + 1) % 3, sstep(0.6, 1.0, f)]; };
  droneColor = t => { const [a, b, m] = st(t); return [lerp(avg[a][0], avg[b][0], m) * 1.5, lerp(avg[a][1], avg[b][1], m) * 1.5, lerp(avg[a][2], avg[b][2], m) * 1.5]; };
  UPD.push(t => {
    if (!pts) return; const [a, b, m] = st(t), A = shapes[a], B = shapes[b], pos = pts.geometry.attributes.position.array, cl = pts.geometry.attributes.gcol.array, sw = Math.sin(Math.PI * m);
    for (let i = 0; i < N; i++) {
      const pa = A[i], pb = B[i]; let x = lerp(pa[0], pb[0], m), y = lerp(pa[1], pb[1], m);
      const wig = (a === 1 ? (1 - m) : 0) + (b === 1 ? m : 0); y += wig * 0.07 * Math.sin(TAU * t / 2 + x * 3.2);
      x += 0.012 * Math.sin(TAU * (t / 2 + ph[i * 4])) + sw * (ph[i * 4 + 1] - 0.5) * 0.5; y += 0.012 * Math.cos(TAU * (t / 3 + ph[i * 4 + 2])) + sw * (ph[i * 4 + 2] - 0.5) * 0.5; const dz = sw * (ph[i * 4 + 3] - 0.5) * 5;
      pos[i * 3] = C[0] + x * S; pos[i * 3 + 1] = C[1] + y * S * UPV[1] + dz * 0.5; pos[i * 3 + 2] = C[2] + y * S * UPV[2] + dz;
      const tw = 0.8 + 0.2 * Math.sin(TAU * (t / 1.5 + ph[i * 4 + 3])); cl[i * 3] = lerp(pa[2], pb[2], m) * 1.7 * tw; cl[i * 3 + 1] = lerp(pa[3], pb[3], m) * 1.7 * tw; cl[i * 3 + 2] = lerp(pa[4], pb[4], m) * 1.7 * tw;
    }
    pts.geometry.attributes.position.needsUpdate = true; pts.geometry.attributes.gcol.needsUpdate = true;
  });
})();

(function beamsAndHaze() {
  const defs = [   // x, y, z, length, r0, r1, colour, intensity, tiltX, tiltZ, swayAmp, period, phase
    [ST_AXIS.x, SG + 632 / 14, ST_AXIS.z, 34, 0.5, 3.2, '#9fc8ff', 0.30, 0, 0, 0.10, 6, 0],
    [49.6, SG + 10.5, -25, 30, 0.3, 2.6, '#8ab8ff', 0.20, 0.25, -0.5, 0.45, 12, 0.1], [61.6, SG + 11, -25.4, 30, 0.3, 2.6, '#c0a0ff', 0.20, 0.25, 0.5, 0.45, 12, 0.6],
    [19.5, SG + 7, -22, 26, 0.3, 2.4, '#ffd08a', 0.20, -0.2, 0.55, 0.35, 6, 0.3], [22.5, SG + 9, -36, 26, 0.3, 2.4, '#ffd08a', 0.20, -0.2, 0.35, 0.35, 6, 0.8],
    [-16.2, PG + 4, 0, 22, 0.4, 2.2, '#ffc060', 0.16, 0, -0.12, 0.05, 12, 0], [-1.8, PG + 4, 0, 22, 0.4, 2.2, '#ffc060', 0.16, 0, 0.12, 0.05, 12, 0.5],
    [34.2, WL + 11.5, 26.2, 16, 0.3, 1.6, '#ffc040', 0.20, 0, 0, 0.04, 6, 0], [41.6, WL + 9.2, 24.6, 15, 0.3, 1.6, '#d0e0ff', 0.20, 0, 0, 0.04, 6, 0.5],
    [ISLETS.harbin[0] - 6, ISLETS.harbin[1] + 9, ISLETS.harbin[2] + 0.5, 20, 0.3, 2.2, '#40e0ff', 0.22, 0, 0.3, 0.3, 6, 0], [ISLETS.harbin[0] + 6, ISLETS.harbin[1] + 9, ISLETS.harbin[2] + 0.5, 20, 0.3, 2.2, '#ff60c8', 0.22, 0, -0.3, 0.3, 6, 0.5],
    [ISLETS.xian[0] - 6.5, ISLETS.xian[1] + 0.5, ISLETS.xian[2] - 3, 22, 0.3, 2.2, '#ffc050', 0.18, 0, -0.35, 0.12, 12, 0], [ISLETS.xian[0] + 6.5, ISLETS.xian[1] + 0.5, ISLETS.xian[2] - 3, 22, 0.3, 2.2, '#ffc050', 0.18, 0, 0.35, 0.12, 12, 0.5],
  ];
  LATE.push(() => {
    for (const [x, y, z, len, r0, r1, c, inten, tx, tz, amp, T, ph] of defs) {
      const g = new THREE.CylinderGeometry(r1, r0, len, 24, 1, true); g.translate(0, len / 2, 0);
      const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(c).multiplyScalar(inten) }, uLen: { value: len } }, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, fog: false,
        vertexShader: `uniform float uLen; varying float vH; varying vec3 vN; varying vec3 vV; void main(){ vH = position.y/uLen; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
        fragmentShader: `uniform vec3 uC; varying float vH; varying vec3 vN; varying vec3 vV; void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float a = pow(clamp(1.0 - vH, 0.0, 1.0), 1.5)*smoothstep(0.0, 0.04, vH)*rim; gl_FragColor = vec4(uC*a, 1.0); }` });
      const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.userData.fx = true; mesh.frustumCulled = false; fxGroup.add(mesh);
      UPD.push(t => { const s = Math.sin(TAU * (t / T + ph)); mesh.rotation.set(tx + amp * 0.4 * Math.cos(TAU * (t / T + ph)), 0, tz + amp * s); });
    }
  });
  // district haze: big soft halos so the lit quarters glow into the night air
  for (const [x, y, z, c, s, i] of [[48, 26, -30, '#6a8cff', 44, 0.07], [58, 40, -32, '#8ab0ff', 36, 0.06], [40, 22, -30, '#ff40c0', 30, 0.06], [-9, 15, -12, '#ffb040', 40, 0.07], [-9, 12, 16, '#ff5a30', 34, 0.07], [20, 15, -30, '#ffb44a', 30, 0.06], [38, 6, 25, '#ffd070', 22, 0.06], [50, 11, -15, '#70a0ff', 30, 0.05]]) glow(x, y, z, col(c), s, i);
  // soft cool uplights in the forest below the Wall (keeps the mountain readable, the Wall stays the brightest line)
  const cool = ['#3a6cff', '#2fc0a8', '#7a50ff', '#3a90ff'].map(col);
  for (let i = 0; i < 84; i++) { const x = rr(-62, 10), z = rr(-48, 10); if (!isLand(x, z)) continue; const k = ci(x, z); if (MAT[k] !== T.ROCK && TOP[k] < 11) continue; if (distPoly(x, z, RIDGE)[0] < 4) continue; light(x, TOP[k] + 2.4, z, cool[i % 4], 1.25, 10.5); }
})();
