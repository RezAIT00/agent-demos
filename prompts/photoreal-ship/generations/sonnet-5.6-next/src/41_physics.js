// ---------------------------------------------------------------------------
// Ship motion. The hull is sampled at 27 points on the same wave field the GPU
// draws; heave, pitch and roll are damped oscillators driven by the water,
// plus heel from the wind. Integrated with a fixed step from a fixed state.
// ---------------------------------------------------------------------------
const SIM_DT = 1 / 60;
const HULL_PTS = (() => {
  const out = [];
  for (const x of [-27, -21, -14, -7, 0, 7, 14, 21, 26.5]) {
    const hb = Math.max(hullHalf(x, 0), 0.7);
    for (const k of [-1, 0, 1]) out.push({ x, z: k * hb * 0.82, w: hb * (k === 0 ? 1.15 : 1) });
  }
  return out;
})();
const PEND_CLASS = { 1: [4.5, 0.055, 2.5], 2: [3.7, 0.065, 3.0], 3: [2.9, 0.11, 1.2], 4: [8.5, 0.09, 2.0], 5: [1.9, 0.22, 0.5] };
const CHANNELS = ['x', 'z', 'yaw', 'heave', 'pitch', 'roll', 'speed', 'rollRate', 'pitchRate', 'heaveRate', 'bowGap', 'sternGap', 'bowVel', 'sternVel', 'portWash', 'stbdWash',
  'a1r', 'a1p', 'a2r', 'a2p', 'a3r', 'a3p', 'a4r', 'a4p', 'a5r', 'a5p', 'wheel'];

class MotionSim {
  constructor(waves) { this.waves = waves; this.reset(0, 0, 0); }
  reset(t, x, z) {
    this.s = { t, x, z, yaw: 0, heave: 0, vh: 0, pitch: 0, vp: 0, roll: 0, vr: 0, tH: 0, tP: 0, bowGap: 0, bowVel: 0, sternGap: 0, sternVel: 0, init: false, pend: {} };
    for (const k in PEND_CLASS) this.s.pend[k] = { r: 0, vr: 0, p: 0, vp: 0 };
  }
  // advance one fixed step under weather W with an optional staged wave group
  step(W, focus) {
    const s = this.s, waves = this.waves, dt = SIM_DT, t = s.t + dt;
    waves.setWeather(W);
    const yaw = 0.018 * fbm1(t * 0.065, 61, 3) + 0.006 * fbm1(t * 0.23, 62, 2);
    const speed = W.speed * (1 + 0.04 * fbm1(t * 0.11, 63, 2));
    const x = s.x + Math.cos(yaw) * speed * dt, z = s.z + Math.sin(yaw) * speed * dt;
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    let sw = 0, sh = 0;
    // (heading wanders by only a degree, so the hull stations are sampled unrotated)
    const eta = waves.hullHeights(x, z, t, focus, HULL_PTS, s.eta || (s.eta = new Float64Array(HULL_PTS.length)));
    for (let i = 0; i < HULL_PTS.length; i++) { sw += HULL_PTS[i].w; sh += HULL_PTS[i].w * eta[i]; }
    const hAvg = sh / sw;
    let mx = 0, ixx = 0, mz = 0, izz = 0;
    for (let i = 0; i < HULL_PTS.length; i++) {
      const p = HULL_PTS[i], d = eta[i] - hAvg;
      mx += p.w * d * p.x; ixx += p.w * p.x * p.x; mz += p.w * d * p.z; izz += p.w * p.z * p.z;
    }
    const tPitch = clamp(mx / ixx, -0.2, 0.2) * 0.92;
    const tRoll = clamp(-mz / izz, -0.3, 0.3);
    const leeSign = Math.sin(W.windDir * DEG) >= 0 ? 1 : -1;
    const gust = fbm1(t * 0.19, 64, 3) * 0.7 + fbm1(t * 0.53, 65, 2) * 0.3;
    const heel = leeSign * W.heel * DEG * (1 + 0.3 * gust);
    if (!s.init) { s.heave = hAvg; s.pitch = tPitch; s.roll = heel; s.tH = hAvg; s.tP = tPitch; s.init = true; }
    const dtH = (hAvg - s.tH) / dt, dtP = (tPitch - s.tP) / dt;
    const wh = TAU / 6.0, wp = TAU / 5.6, wr = TAU / 11.8;
    const ah = wh * wh * (hAvg - s.heave) - 2 * 0.46 * wh * (s.vh - dtH * 0.75);
    const ap = wp * wp * (tPitch - s.pitch) - 2 * 0.40 * wp * (s.vp - dtP * 0.6);
    const ar = wr * wr * (tRoll * 0.85 + heel - s.roll) - 2 * 0.115 * wr * s.vr;
    s.vh += ah * dt; s.heave += s.vh * dt;
    s.vp += ap * dt; s.pitch += s.vp * dt;
    s.vr += ar * dt; s.roll += s.vr * dt;
    s.tH = hAvg; s.tP = tPitch;
    // ends of the ship relative to the sea (for slams, slaps and green water)
    const bowEta = (eta[24] + eta[25] + eta[26]) / 3, sternEta = (eta[0] + eta[1] + eta[2]) / 3;
    const bowGap = s.heave + 26.5 * Math.sin(s.pitch) - bowEta, sternGap = s.heave - 27 * Math.sin(s.pitch) - sternEta;
    const bowVel = (bowGap - s.bowGap) / dt, sternVel = (sternGap - s.sternGap) / dt;
    s.bowGap = bowGap; s.sternGap = sternGap;
    s.bowVel = s.t === 0 && !s.haveVel ? 0 : bowVel; s.sternVel = sternVel;
    // water surging along each side
    const port = (eta[9] + eta[12] + eta[15]) / 3 - s.heave, stbd = (eta[11] + eta[14] + eta[17]) / 3 - s.heave;
    // pendulums settle toward the apparent vertical
    for (const k in PEND_CLASS) {
      const [w0, z0, hgt] = PEND_CLASS[k], q = s.pend[k];
      const eqR = s.roll - ar * hgt / GRAV, eqP = -s.pitch + ap * hgt * 0.4 / GRAV;
      q.vr += (w0 * w0 * (eqR - q.r) - 2 * z0 * w0 * (q.vr - s.vr)) * dt; q.r += q.vr * dt;
      q.vp += (w0 * w0 * (eqP - q.p) - 2 * z0 * w0 * (q.vp + s.vp)) * dt; q.p += q.vp * dt;
    }
    s.t = t; s.x = x; s.z = z; s.yaw = yaw; s.speed = speed;
    s.portWash = port; s.stbdWash = stbd;
    return s;
  }
  record() {
    const s = this.s, P = s.pend;
    return [s.x, s.z, s.yaw, s.heave, s.pitch, s.roll, s.speed, s.vr, s.vp, s.vh, s.bowGap, s.sternGap, s.bowVel, s.sternVel, s.portWash, s.stbdWash,
      P[1].r, P[1].p, P[2].r, P[2].p, P[3].r, P[3].p, P[4].r, P[4].p, P[5].r, P[5].p, 0];
  }
}

class MotionTrack {
  constructor(waves, weatherAt, focus, t0, t1) {
    const sim = new MotionSim(waves);
    // find where the ship must start so that she is at the origin at t = 0
    let x0 = 0, z0 = 0;
    for (let t = t0; t < 0; t += SIM_DT) { const W = weatherAt(Math.max(t, 0)); x0 -= W.speed * SIM_DT; }
    sim.reset(t0, x0, z0);
    const n = Math.ceil((t1 - t0) / SIM_DT) + 2, C = CHANNELS.length;
    const data = new Float64Array(n * C);
    let W = null, lastW = -1e9;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * SIM_DT;
      if (t - lastW > 0.1) { W = weatherAt(Math.max(t, 0)); lastW = t; }
      sim.step(W, focus);
      data.set(sim.record(), i * C);
    }
    this.t0 = t0 + SIM_DT; this.n = n; this.C = C; this.data = data;
    this.detectEvents();
  }
  sample(t) {
    const f = clamp((t - this.t0) / SIM_DT, 0, this.n - 2), i = Math.floor(f), a = f - i, C = this.C, o = {};
    for (let c = 0; c < C; c++) o[CHANNELS[c]] = this.data[i * C + c] * (1 - a) + this.data[(i + 1) * C + c] * a;
    return o;
  }
  // impacts of the bow and counter, taken from the same samples the picture uses
  detectEvents() {
    const C = this.C, ch = n => CHANNELS.indexOf(n);
    const find = (vi, gi, thresh, sep) => {
      const ev = [];
      let last = -1e9;
      for (let i = 2; i < this.n - 2; i++) {
        const v = this.data[i * C + vi];
        if (v < -thresh && v <= this.data[(i - 1) * C + vi] && v <= this.data[(i + 1) * C + vi]) {
          const t = this.t0 + i * SIM_DT;
          if (t - last > sep) { ev.push({ t, v: -v, strength: clamp((-v - thresh) / 2.6 + 0.25, 0.2, 1.2), gap: this.data[i * C + gi] }); last = t; }
          else if (ev.length && -v > ev[ev.length - 1].v) { ev[ev.length - 1] = { t, v: -v, strength: clamp((-v - thresh) / 2.6 + 0.25, 0.2, 1.2), gap: this.data[i * C + gi] }; last = t; }
        }
      }
      return ev;
    };
    this.slams = find(ch('bowVel'), ch('bowGap'), 1.05, 2.4);
    this.slaps = find(ch('sternVel'), ch('sternGap'), 0.8, 2.0);
  }
}
const pendDir = (m, cls, phase, t) => {
  const r = m['a' + cls + 'r'], p = m['a' + cls + 'p'];
  // each hanging thing has a little life of its own on top of the ship's swing
  const jr = 0.012 * Math.sin(t * PEND_CLASS[cls][0] * 0.97 + phase * 2.1), jp = 0.007 * Math.sin(t * PEND_CLASS[cls][0] * 1.04 + phase * 3.7);
  return V3(Math.sin(p + jp), -1, Math.sin(r + jr)).normalize();
};
function shipMatrix(m, out) {
  const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -m.yaw);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), m.pitch));
  q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), m.roll));
  // laden to her marks: the design waterline sits a little below the boot-top
  return out.compose(V3(0, m.heave - 0.30, 0), q, V3(1, 1, 1));
}
