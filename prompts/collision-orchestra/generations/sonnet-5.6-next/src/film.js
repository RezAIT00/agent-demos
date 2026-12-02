// The 45 s film: camera and lighting as pure functions of time. Every cut lands on a beat (0.625 s grid).
import { lerp, mix3, clamp, smooth, smoother, polar, radialDir, add, mad, DEG } from './math.js';
import { elementByKey, STAIR, GONG, BELLS } from './layout.js';
import { BEAT } from './score.js';

export function makeFilm(machine, launches) {
  const stair = launches.find((l) => l.stair);
  const heavy = launches.find((l) => l.heavy);
  const tmp = [0, 0, 0];
  // acausal smoothing of a ball's recorded path gives a steady, deterministic follow-camera
  function follow(id, t, w) {
    const acc = [0, 0, 0];
    let sum = 0;
    for (let i = -6; i <= 6; i++) {
      const g = Math.exp(-(i * i) / 14);
      machine.sample(id, t + (i / 6) * w, tmp);
      acc[0] += tmp[0] * g; acc[1] += tmp[1] * g; acc[2] += tmp[2] * g; sum += g;
    }
    return [acc[0] / sum, acc[1] / sum, acc[2] / sum];
  }
  const azOf = (p) => Math.atan2(p[0], p[2]) / DEG;
  const el = (k) => elementByKey.get(k);
  const strikeP = (k) => el(k).strike(0, 0, 0).P;
  const ease = (u) => u * u * (3 - 2 * u);
  const path = (pts, u) => {
    const n = pts.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, x | 0), f = x - i;
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
    return [0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f));
  };

  // [start beat, shot function(u, t)]
  const S = [];
  const shot = (beat, name, fn) => S.push({ t0: beat * BEAT, name, fn });

  const bellA = strikeP('bell:A4'), bellD = strikeP('bell:D5'), bellF = strikeP('bell:F5'), bellFinal = strikeP('bell:D5');
  shot(0, 'first-ball', (u, t) => {
    const k = smoother(0.42, 1.18, t);
    return {
      pos: mix3(mix3(polar(2.05, 24, 2.12), polar(1.86, 28, 2.14), u), mix3([0.86, 2.66, 1.30], [0.90, 2.62, 1.22], u), k),
      target: mix3([0.02, 1.70, 0.0], [0.66, 1.96, -0.62], k),
      fov: lerp(30, 45, k), focus: mix3([0.2, 1.62, 0.15], bellA, smooth(0.75, 1.2, t)), aperture: 0.8,
    };
  });
  shot(3, 'first-bells', (u) => ({
    pos: mix3(polar(0.92, 112, 2.50), polar(0.96, 126, 2.46), ease(u)),
    target: polar(2.28, lerp(130, 136, ease(u)), 2.16),
    fov: 40, focus: mix3(bellD, bellF, smooth(0.45, 0.75, u)), aperture: 0.75,
  }));
  shot(6, 'tongue-drum', (u) => ({
    pos: mix3([0.28, 1.50, 1.92], [0.52, 1.40, 1.96], u),
    target: add(el('tongue:D4').c, [0.01, 0.03, -0.02]),
    fov: lerp(31, 28, u), focus: el('tongue:D4').c, aperture: 1.1,
  }));
  shot(8, 'marimba-close', (u) => ({
    pos: mix3(polar(2.40, 20, 1.34), polar(2.28, 8, 1.28), ease(u)),
    target: mix3(polar(1.68, -1, 0.99), polar(1.68, -12, 0.99), ease(u)),
    fov: 36, focus: mix3(strikeP('mar:F5'), strikeP('mar:D5'), u), aperture: 1.0,
  }));
  shot(12, 'reveal', (u) => {
    const k = 0.9 * (1 - Math.pow(1 - u, 1.9)) + 0.1 * u;
    return {
      pos: path([polar(2.75, -9, 1.40), polar(4.3, -4, 2.35), polar(5.75, 4, 3.30), polar(6.45, 10, 3.80)], k),
      target: mix3(polar(1.7, -3, 1.0), [0, 1.42, -0.3], smooth(0, 0.6, u)),
      fov: lerp(38, 42, k), focus: mix3(polar(1.7, 0, 1.0), [0, 1.4, 0], smooth(0, 0.8, u)), aperture: lerp(0.8, 0.2, smooth(0, 0.8, u)),
    };
  });
  shot(20, 'bass-toms', (u) => ({
    pos: mix3(polar(2.50, -29, 1.34), polar(2.55, -45, 1.24), ease(u)),
    target: mix3(polar(1.72, -58, 1.00), polar(1.72, -72, 1.00), ease(u)),
    fov: 38, focus: polar(1.72, lerp(-52, -66, u), 0.97), aperture: 0.85,
  }));
  shot(24, 'groove-in', (u) => ({
    pos: mix3(polar(4.95, -66, 2.85), polar(4.20, -52, 2.45), ease(u)),
    target: mix3([-0.75, 1.20, -0.35], [-0.55, 1.15, -0.1], u),
    fov: 40, focus: polar(1.75, -85, 1.2), aperture: 0.28,
  }));
  const snare = el('snare');
  shot(28, 'snare-macro', (u) => ({
    pos: mix3(polar(2.17, -98.2, 1.112), polar(2.11, -99.4, 1.100), u),
    target: add(snare.c, [0, 0.018, 0]),
    fov: 28, focus: snare.c, aperture: 1.2,
  }));
  shot(30, 'ball-height-left', (u) => ({
    pos: path([polar(1.20, -66, 1.40), polar(1.12, -84, 1.31), polar(1.12, -100, 1.28), polar(1.20, -114, 1.34)], u),
    target: path([polar(1.90, -90, 1.00), polar(1.95, -106, 1.02), polar(2.00, -120, 1.04), polar(2.05, -132, 1.12)], u),
    fov: 52, focus: path([polar(1.74, -86, 1.0), polar(1.74, -108, 1.04), polar(1.9, -124, 1.2)], u), aperture: 0.65,
  }));
  const sid = stair ? stair.ball : 1;
  shot(32, 'stair-run', (u, t) => {
    const b = follow(sid, t, 0.55), a = azOf(b);
    return {
      pos: polar(2.88, a + 9.0 - 3 * u, b[1] + 0.30),
      target: polar(2.04, azOf(b) + 1.6, b[1] - 0.045),
      fov: 31, focus: follow(sid, t, 0.12), aperture: 1.0,
    };
  });
  shot(36, 'stair-run-inside', (u, t) => {
    const b = follow(sid, t, 0.55), a = azOf(b);
    return {
      pos: polar(1.30, a - 9 + 4 * u, b[1] + 0.34),
      target: polar(2.06, a + 3.0, b[1] - 0.06),
      fov: 34, focus: follow(sid, t, 0.12), aperture: 0.95,
    };
  });
  shot(39, 'harp', (u) => ({
    pos: mix3(polar(1.62, 58, 1.76), polar(1.76, 55, 1.64), ease(u)),
    target: mix3(polar(2.24, 37, 1.24), polar(2.24, 40, 1.24), u),
    fov: 36, focus: polar(2.2, 39, 1.28), aperture: 0.9,
  }));
  shot(42, 'cymbals', (u) => ({
    pos: mix3(polar(2.86, -108, 2.34), polar(2.92, -101, 2.26), u),
    target: mix3(polar(2.02, -119, 1.57), polar(2.02, -115, 1.52), u),
    fov: 36, focus: el('crash1').c, aperture: 0.8,
  }));
  shot(44, 'weave', (u) => ({
    pos: path([polar(2.42, -42, 1.30), polar(2.20, -24, 1.19), polar(2.22, -7, 1.17), polar(2.15, 8, 1.20), polar(2.27, 19, 1.37)], u),
    target: path([polar(1.72, -22, 0.99), polar(1.70, -6, 0.99), polar(1.70, 10, 0.99), polar(1.58, 25, 0.97), polar(1.47, 33, 0.93)], u),
    fov: 52, focus: path([polar(1.74, -24, 1.0), polar(1.72, 0, 1.0), polar(1.7, 12, 1.0), polar(1.55, 30, 0.95)], u), aperture: 0.75,
  }));
  shot(48, 'spin-orbit', (u) => ({
    pos: polar(lerp(1.95, 1.72, u), lerp(34, -22, ease(u)), lerp(2.18, 2.02, u)),
    target: [0, 1.66, 0],
    fov: 48, focus: [0, 1.62, 0.45], aperture: 0.55,
  }));
  shot(52, 'cascade-wide', (u) => ({
    pos: path([polar(5.15, -34, 4.15), polar(4.75, -6, 3.80), polar(4.55, 24, 3.50)], ease(u)),
    target: [0, 1.12, -0.15],
    fov: 42, focus: [0, 1.4, 0.4], aperture: 0.2,
  }));
  shot(56, 'turret-close', (u) => ({
    pos: polar(lerp(1.62, 1.40, u), lerp(46, 64, u), lerp(1.30, 1.42, u)),
    target: [0, 1.80, 0],
    fov: 44, focus: [0.3, 1.62, 0.3], aperture: 0.7,
  }));
  const hid = 0;
  shot(58, 'the-heavy-ball', (u, t) => {
    const b = follow(hid, t, 0.07);
    const fired = heavy ? smooth(heavy.tL - 0.08, heavy.tL + 0.22, t) : 0;
    return {
      pos: mix3(polar(1.72, 124, 2.32), polar(2.00, 119, 2.20), ease(u)),
      target: mix3([0.02, 1.92, -0.42], mix3(b, GONG.geo.c, 0.45), fired),
      fov: lerp(34, 48, fired), focus: b, aperture: 0.75,
    };
  });
  shot(60, 'climax', (u, t) => {
    const shake = Math.exp(-(t - 37.5) / 0.16) * 0.016;
    const k = smooth(0, 1, u);
    return {
      pos: add(path([polar(5.55, -7, 3.45), polar(5.20, -3, 3.20), polar(4.95, 2, 3.05)], k), [shake * Math.sin(t * 83), shake * Math.sin(t * 67 + 1), 0]),
      target: [0.02, 1.34, -0.55],
      fov: 43, focus: [0, 1.5, -0.4], aperture: 0.14,
    };
  });
  shot(63, 'gong-shimmer', (u) => ({
    pos: mix3(polar(1.38, 151, 2.08), polar(1.30, 156, 1.98), u),
    target: add(GONG.geo.c, [0.0, 0.02, 0.0]),
    fov: 52, focus: GONG.geo.c, aperture: 0.6,
  }));
  shot(64, 'rails-home', (u) => ({
    pos: mix3(polar(2.00, -121, 0.80), polar(1.80, -134, 0.66), ease(u)),
    target: mix3(polar(1.00, -141, 0.33), polar(0.80, -150, 0.40), ease(u)),
    fov: 40, focus: mix3(polar(1.18, -139, 0.29), polar(1.05, -146, 0.29), u), aperture: 1.0,
  }));
  shot(68, 'last-bell', (u) => ({
    pos: mix3(polar(1.42, 124, 2.34), polar(1.30, 122, 2.30), u),
    target: add(bellFinal, [0.02, -0.07, 0.0]),
    fov: lerp(31, 29, u), focus: bellFinal, aperture: 1.0,
  }));
  shot(70, 'lights-down', (u) => ({
    pos: mix3(polar(5.30, 14, 3.05), polar(6.05, 11, 3.30), ease(u)),
    target: [0.0, 1.14, -0.3],
    fov: 41, focus: [0, 1.5, 0], aperture: 0.2,
  }));
  S.push({ t0: 45.001, name: 'end', fn: null });

  const CUTS = S.slice(0, -1).map((s) => ({ t: s.t0, name: s.name }));

  function camAt(t) {
    let i = 0;
    while (i + 2 < S.length && t >= S[i + 1].t0) i++;
    const s = S[i], dur = Math.min(45, S[i + 1].t0) - s.t0;
    const c = s.fn(clamp((t - s.t0) / dur, 0, 1), t);
    c.shot = s.name;
    return c;
  }

  // lighting cues: channel levels 0..1+
  function lightsAt(t) {
    const find = smoother(0.02, 0.85, t);
    const house = 0.10 * smooth(1.0, 2.6, t) + 0.38 * smooth(3.2, 5.0, t) + 0.52 * smooth(5.8, 9.8, t);
    const groove = smooth(14.9, 15.15, t);
    const build = smooth(30, 37.3, t);
    const flare = t >= 37.5 ? Math.exp(-(t - 37.5) / 0.34) : 0;
    const settle = smooth(39.4, 41.2, t);
    const dim = 1 - 0.94 * smoother(43.1, 44.95, t);
    return {
      turret: (0.18 + 0.82 * find) * (find > 0 ? 1 : 0.02) * (0.9 + 0.35 * build) * (1 - 0.1 * settle) * (1 - 0.80 * smoother(43.6, 45, t)),
      aim: find,
      house: house * (1 - 0.35 * settle) * dim * (1 + 0.12 * groove),
      bells: (0.95 * smooth(0.75, 1.3, t) * (1 - house) + house) * dim * (1 + 0.25 * smooth(42.2, 42.6, t) * (1 - smooth(43.8, 44.8, t))),
      rim: (0.12 + 0.88 * house) * (1 + 0.5 * build * (1 - settle)) * dim,
      gong: (house * 0.55 + 0.45 * smooth(35.8, 37.4, t)) * dim,
      flare,
      exposure: 1.0 + 0.30 * flare,
      env: (0.06 + 0.16 * find + 0.78 * house) * (0.25 + 0.75 * dim),
    };
  }
  return { camAt, lightsAt, CUTS };
}
