// ===================================================================================
// 12 FILM — shot list, time remap across cuts, director cameras, physical lens, shake
// ===================================================================================
// Film time t (0..15) maps to world time W. Cuts hide two forward jumps of world time:
//   shot A (0-5)  : W = t           (assembly, one continuous move)
//   shot B (5-8)  : W = t + S1      (the walk-out starts while we cut outside)
//   shots C,D     : W = t + S1 + SC (the mech is clear of the hangar facade)
//   shot E (13-15): W = t + S2      (the mech has walked out to the ridge)
const FILM = { S1: 2.0, SC: 6.0, S2: 22.0, DUR: 15, FPS: 60, SENSOR_H: 0.0140, SENSOR_W: 0.0249 };
function worldTime(t) { return t < 5 ? t : t < 8 ? t + FILM.S1 : t < 13 ? t + FILM.S1 + FILM.SC : t + FILM.S2; }
// inverse map: the film time at which world time W is on screen (null if W falls inside a cut)
function filmTimeOf(W) { const segs = [[0, 5, 0], [5, 8, FILM.S1], [8, 13, FILM.S1 + FILM.SC], [13, 15.0001, FILM.S2]]; for (const [a, b, o] of segs) { const t = W - o; if (t >= a && t < b) return t; } return null; }
const W_STOP = 14.0 + FILM.S2;          // the mech comes to rest on the ridge at film 14.0
const FINAL_HEADING = 1.24;              // profile to the hero camera, walking to frame right
const W_END = 15.2 + FILM.S2;
function filmDriver(sim) {
  const W = sim.t; const d = { speed: 0, heading: 0, run: false, headSweep: 0, headPitch: 0, ventBlast: false, accel: 0 };
  if (W < 5.0) return d;
  d.speed = 7.4; d.accel = W < 9 ? 3.6 : 2.4;
  let h = -0.33 * smootherstep(11.0, 14.2, W);
  h += (FINAL_HEADING + 0.33) * smootherstep(16.0, 27.0, W);
  d.heading = h;
  if (W > W_STOP - 1.9) { d.speed = 7.4 * (1 - smoothstep(W_STOP - 1.9, W_STOP - 0.3, W)); d.accel = 4.5; }
  if (W > W_STOP - 0.3) { const u = W - (W_STOP - 0.3); d.headSweep = 0.95 * smoothstep(0.0, 1.1, u) - 0.25 * smoothstep(1.2, 2.4, u); d.headPitch = -0.06 * smoothstep(0, 1, u); }
  if (W > W_STOP + 0.2) d.ventBlast = true;
  return d;
}
// ---- pre-run: simulate the whole film once to know where everything will be ----
class PreRun {
  constructor(terrain, mech, dock) {
    const sim = new Sim(terrain, mech, dock, { film: true, driver: filmDriver });
    this.samples = []; const steps = Math.ceil(W_END / SIM_DT);
    for (let i = 0; i < steps; i++) { sim.step(SIM_DT); if ((i + 1) % 4 === 0) { const p = sim.pose[BONES.idx.pelvis].p; this.samples.push([sim.root.p[0], p[1], sim.root.p[2], sim.root.yaw]); } }
    this.events = sim.events.slice(); this.craters = terrain.craters.slice();
    this.footfalls = this.events.filter(e => e.type === 'footfall');
    terrain.resetCraters();
  }
  sample(W) { const f = clamp(W * 60 - 1, 0, this.samples.length - 1.001); const i = Math.floor(f), u = f - i; const a = this.samples[i], b = this.samples[i + 1]; return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u), lerp(a[3], b[3], u)]; }
  rootAt(W) { const s = this.sample(W); return [s[0], s[1] - LEG.hipY, s[2]]; }
  pelvisAt(W) { const s = this.sample(W); return [s[0], s[1], s[2]]; }
  yawAt(W) { return this.sample(W)[3]; }
  rootSmooth(W, win) { let a = [0, 0, 0]; const n = 13; for (let i = 0; i < n; i++) { const s = this.sample(W + (i / (n - 1) - 0.5) * win); a = V.add(a, [s[0], s[1] - LEG.hipY, s[2]]); } return V.mul(a, 1 / n); }
}
function catmull(p0, p1, p2, p3, u) { const u2 = u * u, u3 = u2 * u; return p1.map((_, i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * u + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * u2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * u3)); }
function splineKeys(keys, t, field) {
  if (t <= keys[0].t) return keys[0][field]; if (t >= keys[keys.length - 1].t) return keys[keys.length - 1][field];
  let i = 0; while (keys[i + 1].t < t) i++;
  const k0 = keys[Math.max(i - 1, 0)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(i + 2, keys.length - 1)];
  const u = (t - k1.t) / (k2.t - k1.t); const v = (a) => Array.isArray(a) ? a : [a];
  const r = catmull(v(k0[field]), v(k1[field]), v(k2[field]), v(k3[field]), u); return Array.isArray(k1[field]) ? r : r[0];
}
// smooth deterministic "operator" noise
function opNoise(t, seed) { return Math.sin(t * 1.31 + seed) * 0.5 + Math.sin(t * 2.73 + seed * 2.1) * 0.3 + Math.sin(t * 5.9 + seed * 3.7) * 0.2; }
class Director {
  constructor(pre, terrain) { this.pre = pre; this.terrain = terrain; this.plan(); }
  plan() {
    const pre = this.pre, ff = pre.footfalls, TR = this.terrain;
    // ---- shot B: first footfall clearly outside the doors during film 6.2..7.6 ----
    const near = ff.find(e => { const ft = e.t - FILM.S1; return ft > 6.2 && ft < 7.7 && !e.concrete && e.pos[0] > DOCK.x1 + 8; }) || ff.find(e => !e.concrete) || { pos: [36, 0, 5], t: 9, yaw: 0, side: 1 };
    this.nearFF = near;
    const yaw = near.yaw; const fwd = [Math.cos(yaw), 0, Math.sin(yaw)], right = [-Math.sin(yaw), 0, Math.cos(yaw)];
    let cp = V.add(V.add(near.pos, V.mul(fwd, 5.5)), V.mul(right, near.side * 8.5)); cp[1] = TR.baseHeight(cp[0], cp[2]) + 1.25;
    this.camB = { pos: cp, foot: near.pos, side: near.side, fwd, right };
    // ---- shot E: hero camera far away looking into the sun, mech in profile on the ridge ----
    const fin = pre.rootAt(W_STOP + 1.0); fin[1] = TR.baseHeight(fin[0], fin[2]); this.finalPos = fin;
    const sunH = V.norm([WORLD.sunDir[0], 0, WORLD.sunDir[2]]); const rot = deg(-6); // keeps the dock facade (z up to +-64) outside the 35 mm frame
    const vd = [sunH[0] * Math.cos(rot) - sunH[2] * Math.sin(rot), 0, sunH[0] * Math.sin(rot) + sunH[2] * Math.cos(rot)];
    const D = 200; const ep = V.sub(fin, V.mul(vd, D));
    ep[1] = Math.max(TR.baseHeight(ep[0], ep[2]) + 1.6, fin[1] + 2.0); this.camE = { pos: ep, vd, D };
  }
  shot(t) { if (t < 5) return this.shotA(t); if (t < 8) return this.shotB(t); if (t < 11) return this.shotC(t); if (t < 13) return this.shotD(t); return this.shotE(t); }
  shotA(t) { // assembly: one continuous rising crane move, foot close-up -> legs -> torso -> arms -> head
    const K = [ // stays inside the hall: low behind the left foot (welder in the foreground), then one rising pull-back to a
      // high rear three-quarter view of the whole machine against the closed doors (clear of scaffolds at x3..13 and catwalks at |z|>28)
      { t: -0.2, p: [-3.0, 1.4, -19.0], l: [8.4, 1.8, -5.3], f: 24 },
      { t: 0.9, p: [-8.0, 3.5, -19.5], l: [8.2, 5.0, -4.0], f: 20 },
      { t: 1.9, p: [-16.0, 10.0, -20.5], l: [8.0, 14.0, -2.0], f: 16 },
      { t: 3.0, p: [-24.0, 17.0, -21.5], l: [8.0, 22.0, -1.0], f: 14 },
      { t: 4.0, p: [-29.0, 21.0, -21.0], l: [8.0, 25.0, 0.0], f: 13.5 },
      { t: 5.2, p: [-32.0, 22.5, -20.0], l: [8.0, 26.0, 0.0], f: 13 },
    ];
    const pos = splineKeys(K, t, 'p'), tgt = splineKeys(K, t, 'l'), f = splineKeys(K, t, 'f');
    return { pos, target: tgt, focal: f, focus: V.dist(pos, tgt), fstop: 2.8, hand: 0.5, shot: 'A', roll: deg(-1.2) * Math.sin(t * 0.7) };
  }
  shotB(t) { // low ground camera outside the doors; mech walks out, foot slams down a few metres from the lens
    const c = this.camB; const W = worldTime(t); const n = this.nearFF; const pel = this.pre.pelvisAt(W);
    const chest = V.add(pel, [0, 9, 0]); const footT = V.add(n.pos, [0, 1.6, 0]);
    const nt = n.t - FILM.S1; // film time of the near footfall
    const w = smoothstep(nt - 1.2, nt - 0.35, t) * (1 - smoothstep(nt + 0.35, nt + 1.4, t));
    let tgt = V.lerp(chest, footT, w * 0.93);
    // late in the shot the mech looms overhead: tilt up to keep the torso in frame
    tgt = V.lerp(tgt, V.add(pel, [0, 14, 0]), smoothstep(nt + 0.5, 8.0, t) * 0.5);
    return { pos: c.pos, target: tgt, focal: 16, focus: clamp(V.dist(c.pos, V.lerp(n.pos, pel, 0.35)), 4, 60), fstop: 5.6, hand: 0.3, shot: 'B', roll: deg(-2.0) * c.side };
  }
  shotC(t) { // mid-height tracking shot from the sunlit side
    const W = worldTime(t); const rs = this.pre.rootSmooth(W, 1.6); const yaw = this.pre.yawAt(W);
    const yawS = 0.5 * (this.pre.yawAt(W - 0.8) + this.pre.yawAt(W + 0.8));
    const right = [-Math.sin(yawS), 0, Math.cos(yawS)], fwd = [Math.cos(yawS), 0, Math.sin(yawS)];
    const pos = V.add(V.add(rs, V.mul(right, -78)), V.mul(fwd, 10 + (t - 8) * 2.0)); pos[1] = Math.max(this.terrain.baseHeight(pos[0], pos[2]) + 13.0, rs[1] + 13);
    const tgt = V.add(V.add(rs, [0, 23, 0]), V.mul(fwd, 4));
    return { pos, target: tgt, focal: 20, focus: V.dist(pos, V.add(rs, [0, 20, 0])), fstop: 5.6, hand: 0.4, shot: 'C', roll: 0 };
  }
  shotD(t) { return { cockpit: true, focal: 11, focus: 2.2, fstop: 2.8, hand: 0.0, shot: 'D' }; }
  shotE(t) {
    const c = this.camE; const W = worldTime(t); const r = this.pre.rootAt(Math.min(W, W_STOP + 2));
    const push = (t - 13) * 1.6; const pos = V.add(c.pos, V.mul(c.vd, push));
    const tgt = V.add(V.lerp(r, this.finalPos, 0.55), [0, 20, 0]); tgt[1] = this.finalPos[1] + 20;
    return { pos, target: tgt, focal: 35, focus: V.dist(pos, tgt), fstop: 5.6, hand: 0.22, shot: 'E', roll: 0 };
  }
}
// camera shake: amplitude falls with distance; arrives after the ground/air wave travel time
function cameraShake(events, pos, W) {
  let yaw = 0, pitch = 0, roll = 0, dy = 0;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]; if (e.type !== 'shake') continue; if (e.t > W) continue; if (W - e.t > 4.0) break;
    const d = V.dist(pos, e.pos); const delay = d / 340; const tau = W - e.t - delay; if (tau < 0) continue;
    const amp = e.amp / (1 + Math.pow(d / 10, 1.4)); if (amp < 0.0015) continue;
    const env = Math.exp(-tau * 3.6) * (1 - Math.exp(-tau * 60));
    const k = e.t * 13.7;
    const f1 = Math.sin(tau * TAU * 9.5 + k) * 0.6 + Math.sin(tau * TAU * 17 + k * 2) * 0.4;
    const f2 = Math.sin(tau * TAU * 7.3 + k * 3) * 0.7 + Math.sin(tau * TAU * 13 + k) * 0.3;
    pitch += amp * env * f1 * 0.04; yaw += amp * env * f2 * 0.022; roll += amp * env * Math.sin(tau * TAU * 5.1 + k * 5) * 0.03;
    dy += amp * env * Math.sin(tau * TAU * 6 + k) * 0.14;
  }
  return { yaw, pitch, roll, dy };
}
