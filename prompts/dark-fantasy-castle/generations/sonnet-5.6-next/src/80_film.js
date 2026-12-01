// ---------------------------------------------------------------- the 60 second film and the guided tours
const FILM_LENGTH = 60;
// key = [time, camera x,y,z, look-at x,y,z, fov, depth-of-field strength]
const FILM_SHOTS = [
  { start: 0, end: 28, frame: null, keys: [
    // deep in the chasm mist, then up into the light of the dying sun over the sea of clouds
    [0.0, -236, -101, 528, -452, -92, 190, 52, 0],
    [2.1, -222, -66, 516, -436, -56, 176, 51, 0],
    [3.7, -168, -46, 503, -300, -32, 150, 52, 0],
    // the head turns: the causeway and the bastion stand against the sky
    [5.7, -36, -2, 482, -48, 10, 130, 55, 0],
    [7.8, 30, 21, 441, -12, 33, 40, 56, 0],
    // down along the flank, close past the wardens and the grotesques
    [9.5, 21.5, 5.4, 366, 0, 3.2, 300, 60, 0],
    [10.75, 19.2, -0.4, 316.8, 13.2, -1.15, 307.2, 48, 0.3],
    [11.75, 18.0, -0.1, 309.8, 12.2, -0.7, 303.0, 56, 0.3],
    [13.0, 12.8, 5.0, 262, -2.5, 3.6, 214, 62, 0.14],
    [13.9, 3.6, 4.4, 231, -3.2, 3.8, 207, 63, 0.22],
    [15.0, 0.6, 7.6, 196, 0.2, 5.0, 140, 60, 0.06],
    // the drawbridge falls and the portcullis climbs while we close on them
    [16.4, 0.4, 7.4, 171, 0, 6.4, 112, 57, 0],
    [18.0, 0.0, 5.6, 148, 0, 5.2, 105, 58, 0],
    [19.2, 0.0, 3.8, 127, -0.2, 3.5, 90, 63, 0],
    [20.4, 0.15, 3.2, 106, -1.2, 3.1, 68, 66, 0],
    [21.8, 0.55, 3.8, 90.2, -3.2, 3.6, 56, 65, 0.1],
    [23.2, 4.6, 5.0, 74, -5.5, 4.4, 47, 62, 0],
    [24.7, 16.5, 5.7, 55, 20, 5.0, 28, 62, 0],
    [26.2, 33.5, 5.4, 37.5, 62, 2.2, 12, 60, 0.15],
    [28.0, 52.5, 4.9, 34.6, 72, 1.5, 4, 58, 0.16],
  ] },
  { start: 28, end: 40, frame: 'cathedral', keys: [
    [28.0, 0.5, 2.6, -3.0, -0.3, 9.4, -60, 68, 0],
    [30.8, 0.15, 4.0, -15.5, -0.4, 11.0, -75, 66, 0.12],
    [33.2, 5.2, 6.3, -26.5, -2.2, 3.2, -45, 63, 0.25],
    [35.4, 2.6, 6.2, -47.5, -0.4, 3.0, -73, 60, 0.28],
    [37.6, 0.8, 6.7, -63.4, 0.0, -0.4, -76, 59, 0.3],
    [40.0, 0.2, 4.7, -67.2, 0.0, -3.5, -76.2, 60, 0.24],
  ] },
  { start: 40, end: 50, frame: null, keys: [
    // up the east flank, threading between the flying buttresses
    [40.0, 63, 7.5, -99, 41, 30, -142, 68, 0],
    [42.2, 50.5, 17.5, -113, 41, 35, -147, 70, 0],
    [44.1, 43.4, 23.8, -124.4, 41, 37.5, -153, 72, 0],
    [45.3, 43.4, 28.4, -133.0, 40.5, 43, -156, 72, 0],
    [46.6, 46.4, 41.0, -136.2, 36, 52, -164, 72, 0],
    [47.6, 50.5, 52.5, -135.0, 28, 60, -172, 68, 0],
    [48.8, 58.0, 65.0, -126.0, 16, 80, -180, 63, 0],
    [50.0, 68, 80, -109, 8, 112, -198, 60, 0],
  ] },
  { start: 50, end: 60, frame: null, keys: [
    [50.0, 12.7, 214.5, -195.5, 7.4, 215.7, -200.4, 58, 0.5],
    [51.6, 12.4, 214.4, -195.7, 8.0, 216.1, -200.0, 56, 0.55],
    [52.7, 13.9, 215.2, -194.1, 8.0, 217.0, -200.0, 57, 0.35],
    [53.8, 20.5, 219.5, -187.5, 7.0, 216.0, -201, 58, 0.12],
    [55.2, 42, 229, -163, 4, 202, -200, 57, 0],
    [57.0, 96, 205, -26, -8, 128, -166, 54, 0],
    [58.8, 140, 138, 300, -24, 78, -104, 51, 0],
    [60.0, 150, 119, 424, -30, 63, -62, 50, 0],
  ] },
];

// Hermite spline through unevenly spaced keys, with tangents tamed so the camera never overshoots
function hermiteKeys(keys, t, col, settleEnd) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(col, col + 3);
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(col, col + 3);
  let i = 0; while (i < n - 2 && keys[i + 1][0] <= t) i++;
  const k0 = keys[i], k1 = keys[i + 1], h = k1[0] - k0[0], u = (t - k0[0]) / h;
  const tangent = (j) => {
    const prev = keys[Math.max(j - 1, 0)], next = keys[Math.min(j + 1, n - 1)], at = keys[j];
    const out = [0, 0, 0];
    if (settleEnd && j === n - 1) return out;
    const dp = [], dn = [];
    for (let c = 0; c < 3; c++) {
      dp.push(j > 0 ? (at[col + c] - prev[col + c]) / (at[0] - prev[0]) : (next[col + c] - at[col + c]) / (next[0] - at[0]));
      dn.push(j < n - 1 ? (next[col + c] - at[col + c]) / (next[0] - at[0]) : dp[c]);
    }
    for (let c = 0; c < 3; c++) out[c] = (next[col + c] - prev[col + c]) / ((next[0] - prev[0]) || 1);
    const m = Math.hypot(...out), lim = 2.1 * Math.min(Math.hypot(...dp), Math.hypot(...dn));
    if (m > lim && m > 1e-6) for (let c = 0; c < 3; c++) out[c] *= lim / m;
    return out;
  };
  const m0 = tangent(i), m1 = tangent(i + 1);
  const u2 = u * u, u3 = u2 * u;
  return [0, 1, 2].map((c) => (2 * u3 - 3 * u2 + 1) * k0[col + c] + (u3 - 2 * u2 + u) * h * m0[c] + (-2 * u3 + 3 * u2) * k1[col + c] + (u3 - u2) * h * m1[c]);
}
function scalarKeys(keys, t, col) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0][col];
  if (t >= keys[n - 1][0]) return keys[n - 1][col];
  let i = 0; while (i < n - 2 && keys[i + 1][0] <= t) i++;
  return lerp(keys[i][col], keys[i + 1][col], ease((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
}
function frameOf(name) { return name === 'cathedral' ? cathedralFrame() : name === 'cloister' ? cloisterFrame() : null; }

function shotCamera(shots, t, settle = true) {
  let s = shots[0];
  for (const sh of shots) if (t >= sh.start) s = sh;
  const fr = frameOf(s.frame);
  const last = s === shots[shots.length - 1];
  const at = (tt, col) => {
    const v = hermiteKeys(s.keys, tt, col, settle && last);
    return fr ? fr.pt(v[0], v[1], v[2]) : V3(v[0], v[1], v[2]);
  };
  const p = at(t, 1), q = at(t, 4);
  // bank gently into the turns
  const d = 0.35;
  const a = at(clamp(t - d, s.start, s.end), 1), b = at(clamp(t + d, s.start, s.end), 1);
  const accel = V3(a.x + b.x - 2 * p.x, 0, a.z + b.z - 2 * p.z).multiplyScalar(1 / (d * d));
  const fwd = q.clone().sub(p).setY(0).normalize();
  const lateral = accel.x * -fwd.z + accel.z * fwd.x;
  const edge = smooth(s.start, s.start + 0.8, t) * smooth(s.end, s.end - 0.8, t);
  const roll = clamp(-lateral * 0.0022, -0.055, 0.055) * edge;
  return { p, q, roll, fov: scalarKeys(s.keys, t, 7), aperture: scalarKeys(s.keys, t, 8), focus: p.distanceTo(q), shot: shots.indexOf(s) };
}

const FILM_STRIKES = [
  { id: 701, t: 39.25, pos: V3(-420, -50, -330), strength: 0.75 },
  { id: 702, t: 41.7, pos: V3(-150, -40, -430), strength: 1.0 },
  { id: 703, t: 44.15, pos: V3(-110, -45, -300), strength: 0.85 },
  { id: 704, t: 46.55, pos: V3(-196, -18, -250), strength: 1.0 },
  { id: 705, t: 48.7, pos: V3(-60, -45, -480), strength: 0.95 },
  { id: 706, t: 52.9, pos: V3(-262, -44, -210), strength: 0.8 },
  { id: 707, t: 54.55, pos: V3(238, -40, -330), strength: 0.7 },
];
function filmFlash(t) {
  let best = null;
  for (const s of FILM_STRIKES) {
    const a = strikeFlash(t - s.t) * s.strength;
    if (a > 0.004 && (!best || a > best.amount)) best = { amount: a, strike: s };
  }
  if (!best) return null;
  const dir = best.strike.pos.clone().sub(V3(8, 0, -140)).setY(0).normalize().multiplyScalar(0.72).setY(0.7).normalize();
  return { amount: best.amount, dir, pos: best.strike.pos, id: best.strike.id };
}
const FILM_CANDLE_TIMES = [31.3, 31.95, 32.6, 33.25, 33.9, 34.55, 35.35];
const FILM_EVENTS = {
  bell: 27.15, crowsA: 21.05, crowsB: 25.0, beacon: 51.45,
  drawbridge: [13.3, 17.5], portcullis: [15.7, 19.35], crypt: [36.15, 39.75], candles: FILM_CANDLE_TIMES,
};

// the weather and light of the film at time t
function filmEnvironment(t) {
  const storm = smooth(37.2, 43.2, t);
  const brk = smooth(53.6, 59.4, t);
  let w = mixWeather(WEATHERS.clear, WEATHERS.storm, storm);
  w.cover = lerp(WEATHERS.clear.cover, WEATHERS.storm.cover, storm) - brk * 0.2;
  w.rain *= 1 - smooth(54.5, 58.8, t) * 0.92;
  w.fog = lerp(w.fog, 1.0, brk * 0.8);
  w.mist = lerp(w.mist, 1.0, brk);
  w.dark *= 1 - brk * 0.55;
  const hour = lerp(17.52, 17.68, t / 60);
  const amount = storm * (1 - brk * 0.93);
  const over = amount > 0.001 ? Object.assign({ amount }, PRESETS.thunderstorm.over) : {};
  const g0 = Object.assign({}, GRADE_DEFAULT, PRESETS.dyingsun.grade), g1 = Object.assign({}, GRADE_DEFAULT, PRESETS.thunderstorm.grade);
  const grade = {};
  for (const k of Object.keys(g0)) grade[k] = Array.isArray(g0[k]) ? g0[k].map((v, i) => lerp(v, g1[k][i], amount)) : lerp(g0[k], g1[k], amount);
  const env = computeEnvironment(hour, w, over, grade, { sunBreak: brk });
  // clear air for the first sight of the sun above the clouds; the chasm mist gathers as the road appears
  const air = smooth(2.4, 7.0, t);
  env.mist *= 0.12 + 0.88 * air;
  env.fogDensity *= 0.45 + 0.55 * air;
  // storm shots are opened up so the stone still reads; the beacon is met by a closing iris
  env.exposure *= 1 + brk * 0.02 + smooth(4, 0, t) * 0.04 + storm * (1 - brk) * smooth(39.6, 40.6, t) * 0.52;
  env.exposure *= 1 - 0.40 * smooth(51.4, 52.4, t) * smooth(55.6, 53.6, t);
  // the shaded face of the gatehouse
  env.exposure *= 1 + 0.16 * smooth(13.6, 15.4, t) * smooth(20.6, 19.2, t);
  return env;
}

// How close a startled bird ever comes to the film camera, over its whole flight.
function closestToCamera(flock, c, scratch) {
  let best = Infinity;
  for (let tau = 0; tau < c.dur; tau += 0.12) {
    const when = c.t0 + c.delay + tau;
    if (when >= FILM_SHOTS[0].end) break;
    best = Math.min(best, flock.path(c, tau, scratch).distanceTo(shotCamera(FILM_SHOTS, when).p));
  }
  return best;
}
// Turn any bird that would brush past the lens onto another heading. The answer depends only on the bird and its
// start time, so it is worked out once and remembered.
const crowHeadings = new Map();
function keepCrowsOffTheLens(flock) {
  const scratch = V3();
  flock.crows.forEach((c, i) => {
    if (c.t0 < 0) return;
    const key = i + ':' + c.t0;
    let plan = crowHeadings.get(key);
    if (plan === undefined) {
      const base = c.away.clone();
      plan = null;
      for (const turn of [0, 0.9, -0.9, 1.8, -1.8, 2.7]) {
        c.away.copy(base).applyAxisAngle(V3(0, 1, 0), turn);
        if (closestToCamera(flock, c, scratch) > 8) { plan = turn; break; }
      }
      c.away.copy(base);
      crowHeadings.set(key, plan);
    }
    if (plan === null) c.t0 = -1e9;
    else if (plan) c.away.applyAxisAngle(V3(0, 1, 0), plan);
  });
}

// set every moving thing to where it stands at film time t (no memory of earlier frames)
function poseFilm(game, t) {
  const W = game.W;
  const set = (id, v) => { const m = W.mech.get(id); if (m.value !== v) { m.set(v); W.shadowVersion++; } };
  for (const m of W.mech.list) {
    let v = m.initial;
    if (m.id === 'drawbridge') v = invLerp(...FILM_EVENTS.drawbridge, t);
    else if (m.id === 'portcullis') v = invLerp(...FILM_EVENTS.portcullis, t);
    else if (m.id === 'crypt') v = invLerp(...FILM_EVENTS.crypt, t);
    else if (m.id === 'gate-doors' || m.id === 'cathedral-doors') v = 1;
    set(m.id, v);
  }
  W.lights.forEach((l, i) => { l.lit = game.initialLit[i]; l.power = 1; l.ramp = 0; });
  W.candelabra.forEach((c, i) => { c.lit = t >= FILM_CANDLE_TIMES[i]; c.power = c.lit ? 0.15 + 0.85 * smooth(0, 0.55, t - FILM_CANDLE_TIMES[i]) : 1; });
  const b = W.beacon;
  b.lit = t >= FILM_EVENTS.beacon;
  b.power = b.lit ? clamp(smooth(0, 1.6, t - FILM_EVENTS.beacon) * (1 + 0.22 * Math.exp(-Math.max(0, t - FILM_EVENTS.beacon - 1.1) * 1.4)), 0.02, 1.15) : 1;
  for (const l of W.lights) if (l.coals) l.coals.material = l.lit ? W.coalLit : W.coalDead;
  W.bell.ringT = FILM_EVENTS.bell;
  W.barricade.knockT = -99;
  game.fx.crows.reset();
  if (t >= FILM_EVENTS.crowsA) game.fx.crows.startle(V3(2, 1, 62), 44, FILM_EVENTS.crowsA);
  if (t >= FILM_EVENTS.crowsB) game.fx.crows.startle(V3(56, 1, 22), 30, FILM_EVENTS.crowsB);
  keepCrowsOffTheLens(game.fx.crows);
  game.env = filmEnvironment(t);
  game.wetness = smooth(39.4, 45.6, t) * (1 - 0.62 * smooth(53.8, 59.2, t));
  game.time = t;
  game.flash = filmFlash(t);
  for (const sw of W.swingers) sw.update(t, game.env.wind);
  poseBell(W, t);
  poseBarricade(W, t);
}

function applyShotCamera(camera, c) {
  camera.position.copy(c.p);
  camera.up.set(0, 1, 0);
  camera.lookAt(c.q);
  camera.rotateZ(c.roll);
  camera.fov = c.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

// ---------------------------------------------------------------- three shorter guided walks
const TOURS = {
  siege: {
    title: 'The Siege Road', length: 44,
    captions: [[0.5, 'The Pale Causeway', 'Four hundred paces of road over nothing at all'], [11, 'What the Besiegers Left', 'An engine that never loosed its last stone'], [27, 'The Vigil Gate', 'It was opened from within'], [35, 'The Last Stand', 'Read it by where they fell']],
    cues: [[16.5, (g) => g.W.mech.get('drawbridge').go(1)], [22.5, (g) => g.W.mech.get('portcullis').go(1)], [24, (g) => g.W.mech.get('gate-doors').go(1)]],
    shots: [{ start: 0, end: 44, keys: [
      [0, 0.5, 4.2, 538, -3, 9, 360, 62, 0], [7, 4.6, 6.5, 432, -3, 4, 340, 62, 0], [13.5, 4.4, 4.6, 233, -3.2, 3.2, 210, 62, 0.2], [18, 3.4, 7.0, 192, 0.6, 3.0, 156, 61, 0.15],
      [23, -0.6, 7.6, 170, 0, 6, 116, 60, 0], [28, 0.0, 4.4, 138, 0, 4.4, 100, 62, 0], [32.5, 0.2, 3.2, 107, -0.6, 2.8, 80, 66, 0], [37, 1.3, 3.9, 93.5, -2.2, 0.9, 85.5, 62, 0.3], [44, 6.8, 4.6, 78, -5.5, 3.4, 48, 62, 0],
    ] }],
  },
  flame: {
    title: 'The Last Flame', length: 58,
    captions: [[0.5, 'Cathedral of the Last Flame', 'Raised so the dying sun would never be without a home'], [11, 'The Fallen Keeper', 'He held the flame aloft until the vault gave way'], [24, 'Beneath the Altar', 'Seven lights open the way'], [35, 'Cloister of the Quiet Keepers', 'The fountain stopped the year the tree turned to stone'], [47, 'The Drowned Cistern', 'The aqueduct still weeps into the dark']],
    cues: [[0, (g) => g.W.mech.get('cathedral-doors').go(1)], [19, (g) => { g.W.candelabra.forEach((c, i) => g.pending.push({ at: g.time + i * 0.45, fn: () => { if (!c.lit) { c.lit = true; g.onCandle(c); } } })); }]],
    shots: [
      { start: 0, end: 34, frame: 'cathedral', keys: [
        [0, 1.5, 7.5, 17, 0, 13, -10, 66, 0], [5, 0.3, 3.1, -3.5, 0, 9.5, -60, 68, 0], [12, 5.6, 6.0, -27, -1.8, 2.8, -38, 62, 0.25], [18.5, 2.0, 7.0, -50, 0, 15, -84, 62, 0.15],
        [24, 0.6, 4.8, -63.5, 0, 0.8, -76, 60, 0.28], [29, 0.15, 1.3, -69.8, 0, -3.6, -79, 66, 0.1], [34, 0.4, -3.5, -81.0, 0, -4.1, -89.4, 62, 0.35],
      ] },
      { start: 34, end: 46, frame: 'cloister', keys: [[34, 13.4, 3.3, 13.2, -3, 2.2, -4, 64, 0], [40, 5.0, 3.7, 14.0, -11.6, 1.8, 9.4, 60, 0.25], [46, -1.5, 3.1, 11.5, 7.4, 4.2, -7, 62, 0.15]] },
      { start: 46, end: 58, keys: [[46, -101.2, -7.6, -47.4, -106, -9.2, -64, 66, 0], [51, -108.3, -8.2, -52, -108, -9.2, -74, 66, 0.15], [58, -108.1, -8.5, -69, -107, -9.0, -92, 64, 0.2]] },
    ],
  },
  ascent: {
    title: 'The Ascent', length: 56,
    captions: [[0.5, 'The Great Keep', 'Where the Unlit King held court'], [9, 'The Counterweight Lift', 'Stone falls so that someone may rise'], [17, 'The Hall of the Empty Seat', 'He left his crown upon the cushion'], [29, 'The West Gallery', 'One knight stayed to watch the sun'], [40, "Vael's Needle", 'The beacon has not burned in an age']],
    cues: [[0, (g) => g.W.mech.get('keep-doors').go(1)], [9.5, (g) => g.W.mech.get('lift').go(1)], [49, (g) => g.igniteBeacon()]],
    shots: [
      { start: 0, end: 17, keys: [[0, 8.5, 5.0, -92, 8, 12, -116, 66, 0], [6, 7.6, 3.2, -120.5, 6, 4.6, -150, 68, 0], [10, 1.0, 4.6, -131, -13, 3.2, -123, 64, 0.15], [17, -3.0, 9.0, -133, -14, 16, -123, 64, 0.1]] },
      { start: 17, end: 28, keys: [[17, 7.2, 25.6, -119.5, 8.2, 29, -162, 70, 0], [23, 6.5, 26.4, -140, 8, 26.4, -164, 62, 0.15], [28, 9.6, 25.8, -151.5, 8, 25.0, -163.5, 56, 0.3]] },
      { start: 28, end: 40, keys: [[28, -19.5, 24.6, -110.6, -26, 22.8, -111.6, 60, 0.35], [33, -22.5, 24.2, -110.0, -27, 22.7, -112.8, 56, 0.35], [40, -21.0, 26.5, -110.4, -110, 6, 10, 66, 0]] },
      { start: 40, end: 56, keys: [[40, 58, 62, -168, 8, 82, -200, 62, 0], [46, 30, 190, -158, 6, 200, -200, 60, 0], [50, 21, 219, -186, 8, 215.4, -200, 58, 0.25], [56, 31, 224, -172, 2, 214, -204, 62, 0]] },
    ],
  },
};
