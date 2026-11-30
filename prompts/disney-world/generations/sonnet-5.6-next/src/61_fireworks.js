// ───────────────────────────── fireworks above the castle ─────────────────────────────
const FW_COL = {
  gold: [3.4, 1.55, 0.16], rose: [3.6, 0.2, 1.25], cyan: [0.1, 1.9, 3.5], violet: [1.35, 0.28, 4.1],
  lime: [0.42, 3.0, 0.34], white: [2.5, 2.35, 3.0], red: [4.0, 0.2, 0.12],
};
// burst times in seconds; launches and embers wrap around the 12 s loop
const SHELLS = [
  { t: 0.30, p: [-36, 143, -50], c: 'gold', c2: 'white', k: 'chrys', R: 27 },
  { t: 1.20, p: [38, 156, -60], c: 'rose', c2: 'gold', k: 'peony', R: 23 },
  { t: 2.20, p: [6, 172, -68], c: 'cyan', c2: 'white', k: 'ring', R: 25 },
  { t: 3.30, p: [-54, 158, -58], c: 'violet', c2: 'rose', k: 'peony', R: 21 },
  { t: 4.25, p: [31, 141, -46], c: 'lime', c2: 'gold', k: 'crackle', R: 19 },
  { t: 5.25, p: [-15, 167, -62], c: 'red', c2: 'gold', k: 'peony', R: 25 },
  { t: 5.60, p: [54, 147, -54], c: 'white', c2: 'cyan', k: 'crackle', R: 17 },
  { t: 6.95, p: [3, 163, -60], c: 'gold', c2: 'gold', k: 'willow', R: 31 },
  { t: 8.35, p: [-45, 147, -48], c: 'cyan', c2: 'violet', k: 'chrys', R: 23 },
  { t: 9.15, p: [47, 163, -62], c: 'violet', c2: 'white', k: 'ring', R: 22 },
  { t: 10.20, p: [-25, 158, -55], c: 'rose', c2: 'white', k: 'peony', R: 25 },
  { t: 10.65, p: [30, 150, -50], c: 'gold', c2: 'red', k: 'chrys', R: 25 },
  { t: 11.05, p: [1, 176, -70], c: 'white', c2: 'violet', k: 'peony', R: 28 },
  { t: 11.45, p: [-57, 137, -48], c: 'lime', c2: 'cyan', k: 'peony', R: 18 },
];
const RISE = 0.85;
const FW_DROP = 9; // keeps the highest bursts comfortably inside the frame

function buildFireworks() {
  const fx = new Billboards(26000, 'glow');
  fx.mesh.renderOrder = 8;
  fxScene.add(fx.mesh);
  const lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 260, 1.15); scene.add(l); return l; });

  const shells = SHELLS.map((s, si) => {
    const rng = makeRng(2000 + si);
    const n = s.k === 'peony' ? 230 : s.k === 'ring' ? 150 : s.k === 'willow' ? 130 : s.k === 'crackle' ? 190 : 170;
    const parts = [];
    const tilt = new THREE.Euler(rng.range(0.9, 1.3), rng.range(-0.5, 0.5), rng.range(-0.4, 0.4));
    for (let i = 0; i < n; i++) {
      let d;
      if (s.k === 'ring' && i < 96) d = V3(Math.cos((i / 96) * TAU), Math.sin((i / 96) * TAU), 0).applyEuler(new THREE.Euler(rng.range(-0.02, 0.02) + tilt.x * 0.35, tilt.y, tilt.z));
      else {
        const k = (i + 0.5) / n, el = Math.acos(1 - 2 * k), az = i * 2.399963;
        d = V3(Math.sin(el) * Math.cos(az), Math.cos(el), Math.sin(el) * Math.sin(az));
      }
      const core = s.k === 'ring' ? i >= 96 : i % 4 === 0;
      const speed = (core ? 0.52 : 1) * rng.range(s.k === 'crackle' ? 0.55 : 0.9, s.k === 'crackle' ? 1.12 : 1.06);
      parts.push({ d, speed, col: FW_COL[core ? s.c2 : s.c], tw: rng(), life: rng.range(0.85, 1.12) });
    }
    return { ...s, p: [s.p[0], s.p[1] - FW_DROP, s.p[2]], parts, life: s.k === 'willow' ? 2.9 : s.k === 'chrys' ? 2.25 : 1.95, trail: s.k === 'willow' ? 9 : s.k === 'chrys' ? 6 : s.k === 'crackle' ? 2 : 4, gap: s.k === 'willow' ? 0.085 : 0.045 };
  });

  const pos = (s, q, tau, out) => {
    const drag = s.k === 'willow' ? 1.9 : 3.1;
    const e = (1 - Math.exp(-drag * tau)) * s.R * 1.16 * q.speed * (s.k === 'willow' ? 0.92 : 1);
    const fall = (s.k === 'willow' ? 4.6 : 2.5) * tau * tau;
    return out.set(s.p[0] + q.d.x * e, s.p[1] + q.d.y * e - fall, s.p[2] + q.d.z * e);
  };
  const a = V3(0, 0, 0), b = V3(0, 0, 0);
  onFrame((t) => {
    fx.begin();
    const glows = [];
    const tick = Math.round(t * 30) % 360;
    shells.forEach((s, si) => {
      const tau = (t - s.t + T_LOOP) % T_LOOP;
      // rising comet before the burst
      const pre = tau - (T_LOOP - RISE);
      if (pre >= 0) {
        for (let j = 0; j < 16; j++) {
          const u = (pre - j * 0.028) / RISE;
          if (u < 0) break;
          const k = 1 - (1 - u) * (1 - u);
          const x = lerp(s.p[0] * 0.35, s.p[0], k) + Math.sin(u * 23 + si) * 0.35 * (j / 16);
          const y = lerp(66, s.p[1], k), z = lerp(-36, s.p[2], k);
          const f = 1 - j / 16;
          fx.add(x, y, z, 0.95 * f + 0.25, 4.6 * f, 2.5 * f, 0.9 * f, 0.95 * f, j);
        }
      }
      if (tau > s.life * 1.15) return;
      // burst flash
      if (tau < 0.34) {
        const f = (1 - tau / 0.34) ** 2;
        const c = FW_COL[s.c];
        fx.add(s.p[0], s.p[1], s.p[2], s.R * (0.55 + tau), c[0] * 0.085, c[1] * 0.085, c[2] * 0.085, f, 0);
        fx.add(s.p[0], s.p[1], s.p[2], 1.6, 2.4, 2.1, 1.9, f, 0);
      }
      const energy = Math.exp(-tau * 1.7) * smooth(0, 0.05, tau); // drives the rooftop colour wash
      if (energy > 0.03) glows.push([energy, s]);
      for (let i = 0; i < s.parts.length; i++) {
        const q = s.parts[i];
        const life = s.life * q.life;
        if (tau > life) continue;
        // sparks start dim while they still overlap, so a young shell never reads as a solid disc
        const fade = (1 - smooth(life * 0.42, life, tau)) * (0.05 + 0.95 * smooth(0.05, 0.32, tau));
        let tw = 1;
        if (tau > life * (s.k === 'crackle' ? 0.2 : 0.55)) tw = hash3(i, tick, si) > 0.38 ? 1.35 : s.k === 'crackle' ? 0.06 : 0.35;
        const hot = tau < 0.16 ? (1 - tau / 0.16) * 0.45 : 0;
        for (let j = 0; j <= s.trail; j++) {
          const tj = tau - j * s.gap;
          if (tj <= 0 || (j > 0 && tj < 0.09)) break;
          pos(s, q, tj, a);
          pos(s, q, Math.max(0, tj - 0.04), b);
          const dx = a.x - b.x, dy = a.y - b.y;
          const sp = Math.hypot(dx, dy);
          const k = 1 - j / (s.trail + 1);
          const bright = fade * (j === 0 ? tw : 0.55 * k) * (1 + hot);
          if (bright < 0.015) continue;
          const stretch = 1 + Math.min(4.2, sp * 1.8);
          fx.add(a.x, a.y, a.z, (j === 0 ? 0.82 : 0.58 * (0.45 + 0.55 * k)) * (s.k === 'willow' ? 0.9 : 1),
            (q.col[0] + hot * 2) * bright, (q.col[1] + hot * 2) * bright, (q.col[2] + hot * 2) * bright, 1, q.tw, stretch, dx, dy);
        }
      }
    });
    fx.end();
    // the two brightest bursts wash the castle and rooftops in colour
    glows.sort((x, y) => y[0] - x[0]);
    lights.forEach((l, i) => {
      const g = glows[i];
      if (!g) { l.intensity = 0; return; }
      const c = FW_COL[g[1].c];
      const m = Math.max(c[0], c[1], c[2]);
      l.color.setRGB(c[0] / m, c[1] / m, c[2] / m);
      l.position.set(g[1].p[0], g[1].p[1] - 8, g[1].p[2] + 22);
      l.intensity = 330 * g[0];
    });
  });
}
BUILDERS.push(['fireworks', buildFireworks]);
