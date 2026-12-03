// ---------------------------------------------------------------- cue probe
// Appended to a temporary copy of the film by extract_cues.mjs. It reads the same simulation data and
// timing functions the picture uses, and projects every event through that frame's camera.
window.__extractCues = function () {
  const NF = FPS * FILM_LEN;
  const A1 = SETS.raid.probe, A2 = SETS.bridge.probe, A3 = SETS.nest.probe;
  const frameOf = t => Math.ceil(t * FPS - 1e-6); // first frame whose picture shows an event at time t
  const r3 = v => Math.round(v * 1000) / 1000, r4 = v => Math.round(v * 10000) / 10000;
  const cams = {};
  const camAt = (set, t) => {
    const key = set + ':' + t.toFixed(4);
    let c = cams[key];
    if (!c) {
      placeCamera(SETS[set].pose(t));
      c = cams[key] = { pos: camera.position.clone(), view: camera.matrixWorldInverse.clone(), proj: camera.projectionMatrix.clone() };
    }
    return c;
  };
  const _v = new THREE.Vector3();
  // screen position (-1..1), distance to the lens, and whether it is in frame
  const see = (set, t, x, y, z, margin = 1.05) => {
    const c = camAt(set, t);
    const d = Math.hypot(x - c.pos.x, y - c.pos.y, z - c.pos.z);
    _v.set(x, y, z).applyMatrix4(c.view);
    if (_v.z > -0.1) return { d: r3(d), pan: 0, sy: 0, vis: 0 };
    _v.applyMatrix4(c.proj);
    return { d: r3(d), pan: r3(clamp(_v.x, -1.4, 1.4)), sy: r3(_v.y), vis: Math.abs(_v.x) < margin && Math.abs(_v.y) < margin ? 1 : 0 };
  };
  const out = { fps: FPS, length: FILM_LEN, shots: SHOTS.map(s => ({ ...s })), dissolves: DISSOLVES.map(d => ({ at: d.at, half: d.half })) };
  const dis = DISSOLVES[0];
  const disFrames = []; for (let n = 0; n < NF; n++) if (Math.abs(n / FPS - dis.at) < dis.half) disFrames.push(n);
  out.dissolveFrames = [disFrames[0], disFrames[disFrames.length - 1]];

  // ------------------------------------------------ ACT 1: the raid
  {
    const { RAID, heroes, crickets, spiders, hf } = A1;
    const field = [];
    for (let n = 0; n < 150; n++) {
      const t = n / FPS;
      let W = 0, WL = 0, WR = 0, near = 0, count = 0, close = 0, loom = 0;
      for (let i = 0; i < RAID.N; i++) {
        const a = RAID.sample(i, t), x = a[0], z = a[1], d0 = a[3];
        const d1 = RAID.sample(i, Math.max(0, t - 1 / FPS))[3];
        const speed = n ? (d0 - d1) * FPS : 2;
        const p = see('raid', t, x, hf.at(x, z) + 0.2, z, 1.15);
        if (!p.vis) continue;
        const w = RAID.caste[i].s * clamp(speed / 2.2, 0.15, 1.3) / (1 + (p.d / 4.2) ** 2);
        const pan = clamp(p.pan, -1, 1);
        W += w; WL += w * (1 - pan) / 2; WR += w * (1 + pan) / 2; count++;
        if (p.d < 7) near++;
        if (p.d < 4.5) close++;
        loom += 1 / (1 + (p.d / 8) ** 4); // steep: dominated by the ants that fill the lower frame
      }
      const front = see('raid', t, 0, 0.3, raidFrontZ(t));
      field.push({ n, W: r3(W), WL: r3(WL), WR: r3(WR), count, near, close, loom: r3(loom), frontDist: front.d });
    }
    out.raidField = field;

    const crick = [];
    crickets.forEach((K, ci) => {
      let from = K.start;
      K.hops.forEach((hop, hi) => {
        const [t0, tx, tz, hh, dur] = hop;
        const f0 = from;
        const at = q => {
          const x = lerp(f0[0], tx, q), z = lerp(f0[1], tz, q);
          return [x, lerp(hf.at(f0[0], f0[1]), hf.at(tx, tz), q) + 0.72 * K.s + 4 * hh * q * (1 - q), z];
        };
        from = [tx, tz];
        if (t0 >= 5) return;
        let best = null, anyVis = 0;
        for (let k = 0; k <= 60; k++) {
          const tt = t0 + dur * k / 60;
          if (tt >= 5) break;
          const p = see('raid', frameOf(tt) / FPS, ...at(k / 60), 1.2);
          anyVis |= p.vis;
          if (!best || p.d < best.d) best = { ...p, t: r4(tt) };
        }
        const take = see('raid', frameOf(t0) / FPS, ...at(0), 1.15), land = see('raid', frameOf(t0 + dur) / FPS, ...at(1), 1.15);
        crick.push({ id: ci, hop: hi, size: K.s, t0: r4(t0), t1: r4(t0 + dur), f0: frameOf(t0), f1: frameOf(t0 + dur), height: hh, take, land, closest: best, anyVis });
      });
    });
    out.crickets = crick;

    // spiders: alternating tetrapod touchdowns, solved from the same phase the picture poses them with
    const steps = [], scurry = [];
    spiders.forEach((K, si) => {
      const DT = 1 / 960;
      let prev = null, moving = false;
      for (let t = 0; t < 5.0; t += DT) {
        const p = K.path(t), phase = p.d / (1.43 * K.s), walk = clamp(p.v / 1.2);
        const ph = [];
        for (const side of [-1, 1]) for (let k = 0; k < 4; k++) ph.push(fract(phase + ((k + (side > 0 ? 0 : 1)) % 2) * 0.5 + k * 0.03));
        if (prev && walk > 0.3) ph.forEach((v, li) => {
          if (v < prev[li] - 0.5) {
            const fr = frameOf(t), s = see('raid', Math.min(149, fr) / FPS, p.x, hf.at(p.x, p.z) + 0.4, p.z, 1.15);
            if (s.vis && fr < 150) steps.push({ id: si, leg: li, t: r4(t), size: K.s, walk: r3(walk), pan: s.pan, d: s.d });
          }
        });
        prev = ph;
        const go = p.v > (moving ? 0.9 : 1.6);
        if (go && !moving) {
          const fr = frameOf(t), s = see('raid', Math.min(149, fr) / FPS, p.x, hf.at(p.x, p.z) + 0.4, p.z, 1.15);
          if (fr < 150) scurry.push({ id: si, t: r4(t), frame: fr, size: K.s, pan: s.pan, d: s.d, vis: s.vis });
        }
        moving = go;
      }
    });
    out.spiderSteps = steps; out.scurries = scurry;

    // hero ants near the lens: each foot's touchdown, from the vertex shader's gait phase
    const glslHash = p => { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); };
    const heroSteps = [];
    heroes.forEach((H, hi) => {
      const DT = 1 / 960;
      let prev = null;
      for (let t = 0; t < 5.0; t += DT) {
        const p = H.path(t), phase = p.d / (CYCLE_LEN * H.s), walk = clamp(p.v / 1.1);
        const ph = [];
        for (let leg = 0; leg < 6; leg++) ph.push(fract(phase + (leg % 2 === 0 ? 0 : 0.5) + (glslHash(H.seed * 91.7 + leg * 1.37) - 0.5) * 0.07));
        if (prev && walk > 0.3) ph.forEach((v, leg) => {
          if (v < prev[leg] - 0.5) {
            const fr = frameOf(t), s = see('raid', Math.min(149, fr) / FPS, p.x, hf.at(p.x, p.z) + 0.1, p.z, 1.05);
            if (s.vis && s.d < 7.5 && fr < 150) heroSteps.push({ id: hi, leg, t: r4(t), size: H.s, pan: s.pan, d: s.d, walk: r3(walk) });
          }
        });
        prev = ph;
      }
    });
    out.heroSteps = heroSteps;
    const hs = heroes[0];
    out.heroJaws = [['opening', 1.5], ['wide open', 1.95], ['closing', 2.5], ['shut', 2.95]].map(([label, t]) => {
      const p = hs.path(t); return { label, t, frame: frameOf(t), ...see('raid', frameOf(t) / FPS, p.x, hf.at(p.x, p.z) + 0.4, p.z) };
    });
  }

  // ------------------------------------------------ ACT 2: the bridge
  {
    const { slots, traffic } = A2;
    const T0 = SHOTS[1].from, TEND = dis.at + dis.half;
    const latches = [], releases = [];
    const pose = { q: [0, 0, 0, 1] };
    slots.forEach((s, i) => {
      for (const [kind, ul, list] of [['latch', s.tj, latches], ['release', s.tl, releases]]) {
        const t = T0 + ul;
        if (!isFinite(t) || t < T0 || t >= TEND) continue;
        slotPose(s, ul, pose);
        const fr = frameOf(t), p = see('bridge', fr / FPS, pose.x, pose.y, pose.z, 1.1);
        list.push({ slot: i, kind, t: r4(t), frame: fr, layer: s.layer, u: r3(s.u), ...p });
      }
    });
    latches.sort((a, b) => a.t - b.t); releases.sort((a, b) => a.t - b.t);
    out.latches = latches; out.releases = releases;

    // first unbroken line of hooked ants from one leaf margin to the other
    const st = slots.map(() => ({ q: [0, 0, 0, 1] }));
    let spanFrame = null, crossFrame = null;
    const bridgeFrames = [];
    const sm = [0, 0, 0], tp = [0, 0, 0];
    for (let n = T0 * FPS; n < NF && n / FPS < TEND; n++) {
      const t = n / FPS, u = t - T0, zc = bridgeZ(u), w = bridgeW(u);
      const xs = [];
      let hooked = 0;
      slots.forEach((s, i) => {
        slotState(s, u, st[i]);
        if (st[i].vis && st[i].link > 0.85) { hooked++; if (Math.abs(s.p - zc) <= w / 2 + 0.3) xs.push(st[i].x); }
      });
      if (spanFrame === null && xs.length > 3) {
        const xa = innerX(LEAVES2[0], zc), xb = innerX(LEAVES2[1], zc);
        const line = [xa, ...xs.filter(x => x > xa - 0.3 && x < xb + 0.3).sort((a, b) => a - b), xb];
        let gap = 0; for (let k = 1; k < line.length; k++) gap = Math.max(gap, line[k] - line[k - 1]);
        if (gap < 0.6) spanFrame = n;
      }
      let W = 0, WL = 0, WR = 0, onDeck = 0;
      traffic.list.forEach((a, i) => {
        traffic.sample(i, u, sm);
        trafficPos(a, sm[0], u, sm[2], tp);
        const from = LEAVES2[a.dir > 0 ? 0 : 1], to = LEAVES2[a.dir > 0 ? 1 : 0];
        const span = Math.abs(innerX(to, tp[2]) - innerX(from, tp[2]));
        const deck = sm[0] > 0.15 && sm[0] < span && sm[2] < 0.2;
        if (deck && crossFrame === null && spanFrame !== null && n >= spanFrame) crossFrame = n;
        if (deck) onDeck++;
        const p = see('bridge', t, tp[0], tp[1], tp[2], 1.15);
        if (!p.vis) return;
        const wgt = (1 - sm[2] * 0.5) / (1 + (p.d / 2.8) ** 2), pan = clamp(p.pan, -1, 1);
        W += wgt; WL += wgt * (1 - pan) / 2; WR += wgt * (1 + pan) / 2;
      });
      const c = camAt('bridge', t).pos, cPrev = camAt('bridge', t - 1 / FPS).pos;
      const mid = see('bridge', t, 0, -0.4, zc);
      bridgeFrames.push({ n, W: r3(W), WL: r3(WL), WR: r3(WR), onDeck, hooked, camSpeed: r3(c.distanceTo(cPrev) * FPS), camToBridge: mid.d, bridgeZ: r3(zc), bridgeWidth: r3(w), slide: r3((bridgeZ(u + 0.05) - bridgeZ(u - 0.05)) / 0.1) });
    }
    out.spanFrame = spanFrame; out.firstCrossingFrame = crossFrame; out.bridgeFrames = bridgeFrames;

    // traffic footfalls: two tripods per gait cycle, phase = distance walked, exactly as drawn
    const steps = [];
    const DT = 1 / 480;
    traffic.list.forEach((a, i) => {
      const sz = a.c.s * 0.86;
      let prev = null;
      for (let u = 0; u < TEND - T0; u += DT) {
        traffic.sample(i, u, sm);
        const phase = sm[1] / (CYCLE_LEN * sz), ph = [fract(phase), fract(phase + 0.5)];
        if (prev) for (let k = 0; k < 2; k++) if (ph[k] < prev[k] - 0.5) {
          const t = T0 + u, fr = frameOf(t);
          if (fr / FPS >= TEND) continue;
          trafficPos(a, sm[0], u, sm[2], tp);
          const p = see('bridge', fr / FPS, tp[0], tp[1], tp[2], 1.1);
          if (p.vis && p.d < 13) steps.push([r4(t), p.pan, p.d, r3(a.seed), sm[2] > 0.5 ? 1 : 0]);
        }
        prev = ph;
      }
    });
    steps.sort((a, b) => a[0] - b[0]);
    out.bridgeSteps = steps; // [time, pan, distance, voice seed, waiting]

    // recruits walking into their slots and leavers walking away: same gait, same phase source
    const rsteps = [];
    const rs = { q: [0, 0, 0, 1] };
    slots.forEach(s => {
      let prev = null;
      for (let u = 0; u < TEND - T0; u += DT) {
        slotState(s, u, rs);
        if (!rs.vis || rs.walk < 0.3 || rs.appear < 0.5) { prev = null; continue; }
        const phase = rs.dist / (CYCLE_LEN * s.s), ph = [fract(phase), fract(phase + 0.5)];
        if (prev) for (let k = 0; k < 2; k++) if (ph[k] < prev[k] - 0.5) {
          const t = T0 + u, fr = frameOf(t);
          if (fr / FPS >= TEND) continue;
          const p = see('bridge', fr / FPS, rs.x, rs.y, rs.z, 1.1);
          if (p.vis && p.d < 13) rsteps.push([r4(t), p.pan, p.d, r3(s.seed), 0]);
        }
        prev = ph;
      }
    });
    rsteps.sort((a, b) => a[0] - b[0]);
    out.recruitSteps = rsteps;
  }

  // ------------------------------------------------ ACTS 3 and 4: the nest
  {
    const { shell, chains, flies, lampFlies, interior } = A3;
    const T3 = T_ACT3, T4 = T_ACT4;
    const N = shell.N;
    const nest = [];
    const startF = Math.floor((dis.at - dis.half) * FPS);
    for (let n = startF; n < NF; n++) {
      const t = n / FPS, u = t - T3, s = t - T4, open = s > 0 ? winOpen(s) : 0;
      let filled = 0, arrived = 0, walkW = 0, walkL = 0, walkR = 0, latchW = 0, latchL = 0, latchR = 0, moved = 0;
      for (let i = 0; i < N; i++) {
        const m = shell.meta[i];
        if (u >= m.T) filled++;
        const justIn = m.T <= u && m.T > u - 1 / FPS;
        const walking = u >= m.T - m.D && u < m.T;
        if (!justIn && !(walking && i % 6 === 0)) continue;
        const p = see('nest', t, shell.pos[i * 3] * squishX(u), shell.pos[i * 3 + 1], shell.pos[i * 3 + 2] * squishZ(u), 1.15);
        if (!p.vis) continue;
        const w = 1 / (1 + (p.d / 16) ** 2), pan = clamp(p.pan, -1, 1);
        if (justIn) { arrived++; latchW += w; latchL += w * (1 - pan) / 2; latchR += w * (1 + pan) / 2; }
        else { walkW += w * 6; walkL += w * 3 * (1 - pan); walkR += w * 3 * (1 + pan); }
      }
      // how much of the front wall is on the move as the window parts or closes
      const dOpen = (winOpen(Math.max(0, s + 1 / 60)) - winOpen(Math.max(0, s - 1 / 60))) * 30;
      if (open > 0.001 && Math.abs(dOpen) > 0.02) for (let i = 0; i < N; i += 3) {
        const m = shell.meta[i];
        if (!m.win || u < m.T) continue;
        const k = clamp((open * 1.28 - m.win.e - m.win.j + 0.02) / 0.30);
        if (k > 0.02 && k < 0.98) moved += 3;
      }
      const c = camAt('nest', t).pos;
      const face = Math.hypot(c.x - WIN.x, c.y - WIN.y, c.z - FACE_Z);
      const centre = see('nest', t, 0, 8, 0);
      const queen = see('nest', t, interior.qpos.x, interior.qpos.y + 0.4, interior.qpos.z);
      // brood in frame, per chamber heap
      const brood = [];
      if (open > 0.5) for (const [key, ci] of [['larva', 1], ['larva', 3], ['egg', 2], ['pupa', 4]]) {
        const ch = CHAMBERS[ci], p = see('nest', t, ch.c[0], ch.c[1] - ch.r[1] * 0.4, ch.c[2]);
        if (p.vis) brood.push({ kind: key, d: p.d, pan: p.pan });
      }
      nest.push({ n, filled: r4(filled / N), arrived, walkW: r3(walkW), walkL: r3(walkL), walkR: r3(walkR), latchW: r3(latchW), latchL: r3(latchL), latchR: r3(latchR), open: r4(open), moved, camToFace: r3(face), camToNest: centre.d, nestPan: centre.pan, queen, brood });
    }
    out.nestFrames = nest;

    const births = [];
    chains.forEach((c, ci) => {
      const levels = Math.floor(c.len / 0.23);
      for (let k = 0; k < levels; k++) for (let w = 0; w < (k < levels * 0.72 ? 3 : k < levels * 0.9 ? 2 : 1); w++) {
        const born = c.ts + k * c.rate + w * 0.09, t = T3 + born + 0.45; // fully hooked once settled
        if (born < -0.2 || t < 11.73 || t >= 18) continue;
        const fr = frameOf(t);
        const p = see('nest', fr / FPS, c.base[0], c.base[1] - k * 0.23, c.base[2] * squishZ(t - T3), 1.1);
        if (p.vis) births.push([r4(t), p.pan, p.d, ci, k]);
      }
    });
    births.sort((a, b) => a[0] - b[0]);
    out.chainLinks = births;

    // firefly flashes: the peak of each pulse, with how bright it reads on screen
    const flashes = [];
    const scan = (list, boost, gated, name) => list.forEach((f, i) => {
      for (let k = -2; k < 40; k++) {
        const t = (k + 0.4 - f.off) * f.period;
        if (t < 12 || t >= 23.95) continue;
        const u = t - T3, s = t - T4, on = smooth(1.7, 4.8, u);
        if (on <= 0) continue;
        const vis = gated ? smooth(i / list.length * 0.8, i / list.length * 0.8 + 0.2, on) : on;
        const q = fireflyAt(f, t), open = s > 0 ? winOpen(s) : 0;
        const inWin = open > 0 && q.z > FACE_Z - 5 ? smooth(1.45, 1.05, winE(q.x, q.y)) : 0;
        const k2 = q.i * vis * boost * (1 - Math.min(1, open * 1.6) * inWin);
        if (k2 < 0.25) continue;
        const fr = frameOf(t), p = see('nest', fr / FPS, q.x, q.y, q.z, 0.98);
        if (!p.vis) continue;
        flashes.push({ t: r4(t), frame: fr, pan: p.pan, sy: p.sy, d: p.d, bright: r3(k2 * f.size * 30 / Math.max(6, p.d)), kind: name, id: i });
      }
    });
    scan(lampFlies, 1.35, false, 'near'); scan(flies, 1.0, true, 'swarm');
    flashes.sort((a, b) => a.t - b.t);
    out.flashes = flashes;

    // the queen's breathing, from the same sine that scales her gaster
    const breaths = [];
    for (let k = 0; k < 40; k++) {
      const t = (Math.PI / 2 - 0.4 + TAU * k) / 3.4;
      if (t < 18 || t >= 24 || winOpen(t - T4) < 0.8) continue;
      const fr = frameOf(t), p = see('nest', fr / FPS, interior.qpos.x - 0.9, interior.qpos.y + 0.5, interior.qpos.z);
      if (p.vis) breaths.push({ t: r4(t), frame: fr, ...p });
    }
    out.queenBreaths = breaths;

    // majors at the doors: the frame their jaws come shut, and the peak of each lunge
    const jaws = [], lunges = [];
    interior.soldierSpots.forEach((m, i) => {
      const featured = !!m.up;
      for (const [list, w, ph, target] of [[jaws, 3.7, m.seed * 23, 1.5 * Math.PI], [lunges, 2.4, m.seed * 17, 0.5 * Math.PI]]) {
        for (let k = -8; k < 40; k++) {
          const t = (target + TAU * k - ph) / w;
          if (t < 18 || t >= 24 || winOpen(t - T4) < 0.85) continue;
          const fr = frameOf(t), p = see('nest', fr / FPS, m.x, m.y - 0.1, m.z + 0.2, 0.96);
          if (p.vis) list.push({ id: i, featured, t: r4(t), frame: fr, size: m.s, ...p });
        }
      }
    });
    jaws.sort((a, b) => a.t - b.t); lunges.sort((a, b) => a.t - b.t);
    out.jawSnaps = jaws; out.lunges = lunges;

    const firstOpen = nest.find(f => f.open > 0.001), wide = nest.find(f => f.open >= 1.0);
    const closeStart = nest.find(f => f.n > (T4 + 3) * FPS && f.open < 1.039), sealed = nest.find(f => f.n > (T4 + 4) * FPS && f.open <= 0.001);
    out.window = { firstOpenFrame: firstOpen.n, wideFrame: wide.n, closingFrame: closeStart.n, sealedFrame: sealed.n };
    const chainStart = Math.min(...chains.map(c => c.ts));
    out.marks = {
      firstFireflyFrame: flashes.length ? flashes[0].frame : null,
      curtainHalfFrame: (nest.find(f => f.filled >= 0.5) || {}).n, curtainFullFrame: (nest.find(f => f.filled >= 0.999) || {}).n,
      floorStrandsFrame: frameOf(T3 + 3.1), firstChainTime: r3(T3 + chainStart),
      queenClosestFrame: nest.reduce((best, f) => (f.open > 0.9 && f.queen.vis && f.queen.d < best.d ? { d: f.queen.d, n: f.n } : best), { d: 1e9, n: 0 }).n,
    };
  }
  return out;
};
