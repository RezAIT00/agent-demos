// Checks the spine (scale, layout, score, time map, physics, kinematics, camera) and writes the
// piano/ documents from the same code.
//   node tools/spine-check.mjs            run all checks
//   node tools/spine-check.mjs --write    also rewrite piano/scaling.md, score.md,
//                                         strikes.json, time.md
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createPiano } from '../src/physics/index.js';
import { NOTES, SCALE_SUMMARY, noteName } from '../src/piano-data/scale.js';
import { layout, NOTE_PITCH, hammerPoint, BLOW, LETOFF, CHECK_GAP, UNA_CORDA_SHIFT, DAMPER_LIFT } from '../src/piano-data/layout.js';
import { score, checkPlayability, BPM } from '../src/score/score.js';
import * as T from '../src/score/time.js';
import { simulateContact } from '../src/physics/hammer.js';
import { touchTime } from '../src/physics/kinematics.js';
import { cameraAt } from '../src/film/storyboard.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const write = process.argv.includes('--write');
let failures = 0;
const check = (ok, label, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${label}${detail ? '  ' + detail : ''}`);
};

const t0 = performance.now();
const piano = createPiano();
const loadMs = performance.now() - t0;
const { physics, kinematics } = piano;
const perf = piano.performance;

// ---- scale -------------------------------------------------------------------------------
console.log('\n# scale');
check(layout.strings.length === SCALE_SUMMARY.stringCount && NOTES.length === 88, 'strings and notes',
  `${layout.strings.length} strings, 88 notes, ${layout.notes.filter((n) => n.damper).length} dampers`);
check(Math.abs(SCALE_SUMMARY.totalTensionTonnes - 20.5) < 2, 'total tension about 20 t',
  `${(SCALE_SUMMARY.totalTensionN / 1000).toFixed(1)} kN = ${SCALE_SUMMARY.totalTensionTonnes.toFixed(1)} t`);
check(SCALE_SUMMARY.Bmin > 1e-5 && SCALE_SUMMARY.Bmax < 0.03, 'inharmonicity B range',
  `${SCALE_SUMMARY.Bmin.toExponential(2)} .. ${SCALE_SUMMARY.Bmax.toExponential(2)}`);
check(SCALE_SUMMARY.centsA0 < 0 && SCALE_SUMMARY.centsA7 > 0, 'stretch tuning',
  `A0 ${SCALE_SUMMARY.centsA0.toFixed(1)} cents, A7 ${SCALE_SUMMARY.centsA7.toFixed(1)} cents (C8 ${NOTES[87].cents.toFixed(1)})`);
check(NOTES.every((n) => n.T > 600 && n.T < 2000), 'every string tension 0.6..2 kN');
check(Math.abs(NOTES[0].L - 2.01) < 0.005 && NOTES[87].L < 0.06, 'speaking lengths',
  `A0 ${NOTES[0].L.toFixed(3)} m, F2 ${NOTES[20].L.toFixed(3)} m, C8 ${(NOTES[87].L * 1000).toFixed(0)} mm`);
let lenErr = 0;
for (const s of layout.strings) {
  const L = Math.hypot(...s.bridge.map((v, i) => v - s.agraffe[i]));
  lenErr = Math.max(lenErr, Math.abs(L - NOTES[s.note - 1].L * 1000));
}
check(lenErr < 0.01, 'layout lengths equal the scale', `max error ${lenErr.toExponential(1)} mm`);

// ---- geometry ----------------------------------------------------------------------------
console.log('\n# geometry');
const inPoly = (poly, x, z) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
check(layout.strings.every((s) => [s.agraffe, s.bridge, s.hitch, s.pin].every((p) => inPoly(layout.case.inner, p[0], p[2]))),
  'all string ends inside the rim');
check(layout.strings.every((s) => inPoly(layout.soundboard.outline, s.bridge[0], s.bridge[2])), 'all bridge points on the soundboard');
const deck = Math.min(...layout.crossings.map((c) => c.yUpper - c.yLower));
check(layout.crossings.length > 100 && deck >= 14, 'bass deck crosses above the tenor deck', `${layout.crossings.length} crossings, min gap ${deck.toFixed(1)} mm`);
const segDist = (p, a, b) => {
  const ab = b.map((v, i) => v - a[i]);
  const ap = p.map((v, i) => v - a[i]);
  const t = Math.max(0, Math.min(1, ap.reduce((s, v, i) => s + v * ab[i], 0) / ab.reduce((s, v) => s + v * v, 0)));
  return Math.hypot(...ap.map((v, i) => v - ab[i] * t));
};
const points = (s) => Array.from({ length: 121 }, (_, k) => s.agraffe.map((v, i) => v + ((s.bridge[i] - v) * k) / 120));
let strutClear = 1e9;
for (const st of layout.plate.struts) {
  const ym = (st.topY + st.bottomY) / 2;
  const [a, b] = st.points.map((p) => [p[0], 0, p[2]]);
  for (const s of layout.strings) {
    for (const p of points(s)) {
      const side = segDist([p[0], 0, p[2]], a, b) - st.width / 2;
      const vert = Math.max(st.bottomY - p[1], p[1] - st.topY);
      strutClear = Math.min(strutClear, side < 0 ? vert - s.radius : Math.max(side, vert) - s.radius);
    }
  }
}
check(strutClear > 1, 'no strut touches a speaking length', `min clearance ${strutClear.toFixed(1)} mm`);
let damperClear = 1e9;
for (const nt of layout.notes) {
  const d = nt.damper;
  if (!d) continue;
  for (const s of layout.strings) {
    if (s.note === nt.note) continue;
    for (const p of points(s)) {
      const dx = p[0] - d.center[0];
      const dz = p[2] - d.center[2];
      const c = Math.cos(-d.yaw);
      const sn = Math.sin(-d.yaw);
      const lx = Math.abs(dx * c + dz * sn) - d.width / 2;
      const lz = Math.abs(-dx * sn + dz * c) - d.length / 2;
      const ly = Math.max(d.restBottom - p[1], p[1] - (d.restBottom + d.felt + d.height + DAMPER_LIFT));
      const outside = Math.max(lx, lz, ly) - s.radius;
      damperClear = Math.min(damperClear, outside);
    }
  }
}
check(damperClear > 0, 'dampers clear every other string', `min clearance ${damperClear.toFixed(2)} mm`);
let crownErr = 0;
for (const nt of layout.notes) {
  const c = hammerPoint(nt.hammer, 0);
  crownErr = Math.max(crownErr, Math.hypot(c[0] - nt.strike[0], c[1] - (nt.strike[1] - nt.radius), c[2] - nt.strike[2]));
}
check(crownErr < 0.01, 'hammer crowns meet their strings', `max error ${crownErr.toExponential(1)} mm`);
console.log(`      note pitch at the strike line ${NOTE_PITCH.toFixed(2)} mm, blow ${BLOW}, let-off ${LETOFF}, check ${CHECK_GAP}, una corda ${UNA_CORDA_SHIFT} mm`);

// ---- score -------------------------------------------------------------------------------
console.log('\n# score');
const play = checkPlayability(score);
check(play.ok, 'playable by a child', `max hand span ${play.stats.maxSpan} semitones, fastest onsets ${play.stats.minOnsetGap.toFixed(3)} s apart, fastest travel ${play.stats.maxLeapPerSecond.toFixed(0)} semitones/s`);
for (const p of play.problems) console.log('      ' + p);
const strikes = perf.strikes.map((e) => {
  const note = score.notes[e.id];
  const nd = physics.notes[e.note];
  const ft = T.filmTime(e.tau);
  const struck = nd.ids.filter((_, j) => !(e.soft && nd.k > 1 && j === 0));
  return {
    id: e.id,
    key: e.note,
    name: noteName(e.note),
    hammer: e.note,
    strings: struck,
    hand: note.hand,
    finger: note.finger,
    tau: +e.tau.toFixed(6),
    release: +note.off.toFixed(6),
    velocity: +e.vel.toFixed(3),
    sustainPedal: perf.pedalAt('sustain', e.tau + 0.2) > 0.5,
    unaCorda: e.soft,
    filmTime: +ft.toFixed(5),
    frame: Math.max(0, Math.round(ft * 60)),
    ...(note.encore ? { encore: true } : {}),
  };
});
const inFilm = strikes.filter((s) => s.filmTime < 50);
check(inFilm.length === strikes.length, 'every strike falls inside the film', `${strikes.length} strikes (${score.notes.length - 1} notes + the encore)`);
check(score.notes[0].tau === 0 && score.notes[0].name === 'E5', 'opens on one long E5', `vel ${score.notes[0].vel} m/s, held ${(score.notes[0].off).toFixed(2)} s`);
const musicEnd = score.tauLastRelease;
check(musicEnd > 28 && musicEnd < 37, 'real-time length of the piece', `${musicEnd.toFixed(1)} s at ${BPM} bpm`);
const section = (k) => score.sections[k].map((v) => T.filmTime(v).toFixed(1)).join('-');
console.log(`      film times: theme ${section('theme')}, echo ${section('echo')}, pedal ${section('pedal')}, top ${section('top')}, crescendo ${section('crescendo')}, fermata ${section('fermata')}, ending ${section('ending')}, encore hammer at ${T.filmTime(score.tauEncore).toFixed(2)}`);
check(Math.abs(T.filmTime(score.tauNextPhrase) - 36) < 0.05 && T.rate(36) === 1, 'real time again on the next phrase', `t = ${T.filmTime(score.tauNextPhrase).toFixed(2)}`);

// ---- time --------------------------------------------------------------------------------
console.log('\n# time map');
let mono = true;
let maxStep = 0;
let maxJerk = 0;
let prev = T.tau(0);
let prevLn = T.lnRate(0);
let prevD = 0;
for (let i = 1; i <= 50 * 600; i++) {
  const t = i / 600;
  const v = T.tau(t);
  if (v <= prev) mono = false;
  prev = v;
  const ln = T.lnRate(t);
  const d = (ln - prevLn) * 600;
  maxStep = Math.max(maxStep, Math.abs(ln - prevLn));
  maxJerk = Math.max(maxJerk, Math.abs(d - prevD));
  prevLn = ln;
  prevD = d;
}
check(mono, 'tau strictly increases');
check(maxStep < 0.02 && maxJerk < 0.2, 'rate and its slope are continuous', `max ln-rate step ${maxStep.toExponential(1)}, slope step ${maxJerk.toExponential(1)}`);
check(Math.abs(T.rate(0) - 1 / 1000) < 1e-12 && Math.abs(T.rate(50) - T.rate(0)) < 1e-12 && T.rate(4) === 1, 'rates: 1000x at 0 and 50, 1x at 4.0', `min rate in the dip 1/${(1 / T.rate(32)).toFixed(0)}`);
check([0.5, 1.7, 3, 12, 31, 33.3, 47, 49.9].every((t) => Math.abs(T.filmTime(T.tau(t)) - t) < 1e-6), 'filmTime inverts tau');
check(T.tau(0) === T.TAU_AT_ZERO && T.TAU_AT_ZERO > 0, 'frame 0 is after first touch', `tau(0) = ${(T.tau(0) * 1000).toFixed(2)} ms, tau(4) = ${T.tau(4).toFixed(3)} s, tau(50) = ${T.tau(50).toFixed(3)} s`);

// ---- hammer contact ----------------------------------------------------------------------
console.log('\n# hammer');
const hero = simulateContact(score.notes[0].note, score.notes[0].vel, false);
let kMax = 0;
for (let i = 0; i < hero.samples; i++) if (hero.hammer[i] > hero.hammer[kMax]) kMax = i;
check(Math.abs(T.TAU_AT_ZERO - kMax * hero.dt) < 0.1e-3, 'frame 0 is mid-contact (string bowed highest)',
  `bow ${(hero.hammer[kMax] * 1000).toFixed(2)} mm at ${(kMax * hero.dt * 1000).toFixed(2)} ms, contact ${(hero.contactTime * 1000).toFixed(2)} ms`);
const leaves = T.filmTime(hero.contactTime);
check(leaves > 0 && leaves < 1.0, 'hammer leaves the string before t = 1.0', `at t = ${leaves.toFixed(2)}`);
const ct = [1, 7, 16, 33, 53, 71, 88].map((n) => [noteName(n), simulateContact(n, 3).contactTime * 1000, simulateContact(n, 1).contactTime * 1000]);
check(ct[0][1] < 7 && ct[ct.length - 1][1] < 1 && ct.every((c) => c[2] >= c[1] - 0.05), 'contact times fall from bass to treble and shorten when harder',
  ct.map((c) => `${c[0]} ${c[1].toFixed(2)} ms (soft ${c[2].toFixed(2)})`).join(', '));

// ---- strings -----------------------------------------------------------------------------
console.log('\n# strings');
const MODES = 64;
const buf = new Float32Array(layout.strings.length * MODES);
const shapes = Array.from({ length: 32 }, (_, j) => Array.from({ length: MODES }, (_, n) => Math.sin(((n + 1) * Math.PI * (j + 0.5)) / 32)));
const maxDisp = (b, id) => {
  let m = 0;
  for (const sh of shapes) {
    let u = 0;
    for (let n = 0; n < MODES; n++) u += b[id * MODES + n] * sh[n];
    m = Math.max(m, Math.abs(u));
  }
  return m;
};
let overall = 0;
let bassMax = 0;
let trebleMax = 0;
for (let i = 0; i <= 1200; i++) {
  const t = (i / 1200) * 50;
  physics.modalState(T.tau(t), buf, MODES);
  for (const s of layout.strings) {
    const m = maxDisp(buf, s.id);
    overall = Math.max(overall, m);
    if (s.note <= 20) bassMax = Math.max(bassMax, m);
    if (s.note > 71) trebleMax = Math.max(trebleMax, m);
  }
}
// the top notes move only while the felt is on them: sample their touches finely
for (const e of perf.strikes.filter((x) => x.note > 71)) {
  for (let k = 1; k <= 60; k++) {
    physics.modalState(e.tau + k * 2e-5, buf, MODES);
    for (const id of physics.notes[e.note].ids) trebleMax = Math.max(trebleMax, maxDisp(buf, id));
  }
}
check(overall > 0.8 && overall < 6, 'honest amplitudes', `max ${overall.toFixed(2)} mm, bass ${bassMax.toFixed(2)} mm, undamped top at the touch ${trebleMax.toFixed(2)} mm`);
const c2 = physics.notes[16].ids[0];
let ride = 0;
for (let i = 0; i <= 60; i++) ride = Math.max(ride, Math.abs(physics.displacement(c2, 0.5, T.tau(30.2 + (i / 60) * 4.4))));
check(ride > 0.5, 'C2 still swings on the slow-motion ride', `mid-span ${ride.toFixed(2)} mm = ${ride.toFixed(1)} m at city scale, ${((T.tau(34.65) - T.tau(30.15)) * NOTES[15].f1).toFixed(2)} cycle(s) in the hold`);
let symPeak = 0;
for (const x of physics._sym.targets) symPeak = Math.max(symPeak, x.peak);
check(symPeak > 0.01 && symPeak < 0.5, 'sympathetic resonance present but modest', `${physics._sym.targets.length} resonant partials, peak ${symPeak.toFixed(3)} mm`);

// ---- action ------------------------------------------------------------------------------
console.log('\n# action');
kinematics.update(T.tau(0));
check(kinematics.damperLift[score.notes[0].note - 1] === DAMPER_LIFT, 'the first damper is already up at frame 0');
kinematics.update(T.tau(22));
const up = kinematics.damperLift.filter((v) => v > 4.9).length;
check(up === 71, 'sustain pedal lifts every damper', `${up} up at t = 22`);
kinematics.update(T.tau(15));
check(Math.abs(kinematics.shiftX - UNA_CORDA_SHIFT) < 1e-3, 'una corda shifts the action in the echo', `${kinematics.shiftX.toFixed(2)} mm at t = 15`);
// Picture: the hammer reaches the string at exactly the strike's tau (the renderer's shutter is
// centred on n/60). Sound: the same tau, so the same film time, at 48 kHz.
let soundOffsetMs = 0;
let hammersAgree = true;
for (const s of strikes) {
  if (s.filmTime < 0) continue;
  const before = kinematics.hammerGapAt(s.key, s.tau - 2e-4);
  const at = kinematics.hammerGapAt(s.key, s.tau + 2e-6);
  if (!(before < -0.02 && at > -0.02)) {
    hammersAgree = false;
    console.log(`      strike ${s.id} (${s.name}): hammer gap ${before.toFixed(3)} before, ${at.toFixed(3)} at contact`);
  }
  soundOffsetMs = Math.max(soundOffsetMs, Math.abs(Math.round(s.filmTime * 48000) - s.frame * 800) / 48);
}
check(hammersAgree, 'every hammer reaches its string at the strike instant the sound uses');
check(soundOffsetMs <= 1000 / 120 + 0.02, 'every strike lands on the same frame in picture and sound', `sound onset within ${soundOffsetMs.toFixed(2)} ms of the frame's instant (half a frame = 8.33)`);

// ---- loop --------------------------------------------------------------------------------
console.log('\n# loop');
const a = physics.modalState(T.tau(0), null, MODES);
const b = physics.modalState(T.tau(50), null, MODES);
let diff = 0;
for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs(a[i] - b[i]));
check(diff < 0.002, 'strings at t = 50 equal t = 0', `max modal difference ${diff.toExponential(2)} mm`);
kinematics.update(T.tau(0));
const snap = [kinematics.keyDip, kinematics.hammerGap, kinematics.damperLift].map((x) => Array.from(x)).flat().concat(kinematics.shiftX);
kinematics.update(T.tau(50));
const snap2 = [kinematics.keyDip, kinematics.hammerGap, kinematics.damperLift].map((x) => Array.from(x)).flat().concat(kinematics.shiftX);
const kd = Math.max(...snap.map((v, i) => Math.abs(v - snap2[i])));
check(kd < 0.01, 'action at t = 50 equals t = 0', `max difference ${kd.toExponential(2)} mm`);
const c0 = cameraAt(0);
const c50 = cameraAt(50);
check(Math.max(...c0.position.map((v, i) => Math.abs(v - c50.position[i]))) < 1e-6, 'camera at t = 50 equals t = 0');
let collide = null;
let fastest = 0;
let last = c0;
for (let i = 1; i <= 3000 && !collide; i++) {
  const c = cameraAt(i / 60);
  const [x, y, z] = c.position;
  const lidY = layout.lid.hingeY + (x - layout.lid.hingeX) * Math.tan(layout.lid.angle);
  if (x > -780 && x < 780 && z < -362 && y > lidY - 15 && y < lidY + 35) collide = `lid at t = ${(i / 60).toFixed(2)}`;
  if (y < 55 && inPoly(layout.case.inner, x, z)) collide = `strings at t = ${(i / 60).toFixed(2)}`;
  fastest = Math.max(fastest, (Math.hypot(...c.position.map((v, k) => v - last.position[k])) / c.focusDistance) * 60);
  last = c;
}
check(!collide, 'camera passes through neither lid nor stringing', collide ?? `fastest move ${fastest.toFixed(1)} focus distances per second`);

// ---- speed -------------------------------------------------------------------------------
console.log('\n# speed');
const times = [0.2, 3, 8, 15, 22, 26, 28, 31, 40];
let worst = 0;
let total = 0;
for (let r = 0; r < 5; r++) {
  for (const t of times) {
    const s = performance.now();
    physics.modalState(T.tau(t) + r * 1e-5, buf, MODES);
    const ms = performance.now() - s;
    worst = Math.max(worst, ms);
    total += ms;
  }
}
const s1 = performance.now();
const bridge = physics.bridgeSignal({ tau0: -0.2, tau1: T.tau(50) + 0.05 });
const bridgeMs = performance.now() - s1;
check(worst < 20 && bridgeMs < 30000, 'fast enough', `load ${loadMs.toFixed(0)} ms, one string state ${(total / (5 * times.length)).toFixed(2)} ms (worst ${worst.toFixed(1)}), bridge signal ${(bridge.length / bridge.sampleRate).toFixed(1)} s in ${(bridgeMs / 1000).toFixed(1)} s`);
let finite = true;
for (const g of bridge.groups) for (let i = 0; i < g.force.length; i += 7) if (!Number.isFinite(g.force[i])) finite = false;
check(finite, 'bridge force is finite');

// ---- live --------------------------------------------------------------------------------
console.log('\n# live');
const live = createPiano({ live: true });
const out = new Float32Array(layout.strings.length * MODES);
let now = 10;
live.physics.setPedal('soft', 1, 9);
live.physics.addStrike(40, 2.5, now + touchTime(2.5));
live.kinematics.update(now + touchTime(2.5) - 0.002);
const rising = live.kinematics.hammerGap[39];
live.physics.modalState(now + 0.3, out, MODES);
const sounding = Math.max(...live.physics.notes[40].ids.map((id) => maxDisp(out, id)));
live.physics.release(40, now + 0.5);
live.physics.modalState(now + 2.5, out, MODES);
const damped = Math.max(...live.physics.notes[40].ids.map((id) => maxDisp(out, id)));
check(rising < 0 && rising > -BLOW && sounding > 0.1 && damped < 0.02, 'a note played live sounds, then its damper stops it',
  `hammer gap ${rising.toFixed(1)} mm in flight, ${sounding.toFixed(2)} mm ringing, ${damped.toExponential(1)} mm after release`);
live.physics.setPedal('soft', 0, now + 2.5);
let slowest = 0;
let liveFinite = true;
const r = ((seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(1);
for (let i = 0; i < 400; i++) {
  now += 0.4;
  const n = 1 + Math.floor(r() * 88);
  const vel = 1 + r() * 3;
  const s = performance.now();
  if (i % 40 === 0) live.physics.setPedal('sustain', (i / 40) % 2, now);
  live.physics.addStrike(n, vel, now + touchTime(vel), { off: now + 0.5 });
  live.physics.modalState(now + 0.1, out, MODES);
  live.kinematics.update(now + 0.1);
  if (i > 20) slowest = Math.max(slowest, performance.now() - s);
  if (i % 37 === 0) liveFinite &&= out.every(Number.isFinite);
}
check(liveFinite && live.performance.strikes.length < 260, 'a long live session stays finite and bounded',
  `${live.performance.strikes.length} strikes kept after 400`);
// then ordinary playing: 60 frames a second, five notes a second
let frameSum = 0;
let frameWorst = 0;
for (let i = 0; i < 600; i++) {
  now += 1 / 60;
  const s = performance.now();
  if (i % 12 === 0) {
    const vel = 1 + r() * 3;
    live.physics.addStrike(1 + Math.floor(r() * 88), vel, now + touchTime(vel), { off: now + 0.5 });
  }
  live.physics.modalState(now, out, MODES);
  live.kinematics.update(now);
  const ms = performance.now() - s;
  frameSum += ms;
  frameWorst = Math.max(frameWorst, ms);
}
check(frameSum / 600 < 8, 'live physics leaves room for the picture', `${(frameSum / 600).toFixed(2)} ms per frame on average, worst ${frameWorst.toFixed(1)} ms`);

if (write) writeDocs();
console.log(failures ? `\n${failures} check(s) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);

// ---- documents ---------------------------------------------------------------------------
function writeDocs() {
  const dir = join(root, 'piano');
  mkdirSync(dir, { recursive: true });

  // strikes.json
  writeFileSync(join(dir, 'strikes.json'), JSON.stringify({
    fps: 60,
    frames: 3000,
    tauAtFrame0: T.TAU_AT_ZERO,
    note: 'frame = video frame whose instant (n/60) is nearest the hammer touching the string. The first strike is already in contact at frame 0 (negative filmTime); the encore (last entry) is that same touch again, so the loop closes on it.',
    strikes,
  }, null, 1) + '\n');

  // score.md
  const pedalState = (s) => `${s.sustainPedal ? 'sustain' : ''}${s.sustainPedal && s.unaCorda ? ' + ' : ''}${s.unaCorda ? 'una corda' : ''}` || '-';
  const rows = strikes.map((s) => `| ${s.id} | ${score.notes[s.id].bar} | ${s.hand}${s.finger} | ${s.name} (${s.key}) | ${s.hammer} | ${s.strings.join(' ')} | ${s.tau.toFixed(3)} | ${s.release.toFixed(3)} | ${s.velocity.toFixed(2)} | ${score.notes[s.id].dyn} | ${pedalState(s)} | ${s.filmTime.toFixed(3)} | ${s.frame} |`);
  const barText = [];
  for (let bar = 1; bar <= 17; bar++) {
    const ns = score.notes.filter((n) => n.bar === bar);
    if (!ns.length) continue;
    const line = (hand) => ns.filter((n) => n.hand === hand).map((n) => n.name).join(' ') || 'rest';
    barText.push(`| ${bar === 17 ? 'encore' : bar} | ${line('R')} | ${line('L')} |`);
  }
  writeFileSync(join(dir, 'score.md'), `# The piece

An original piece written for this film: C major, 3/4, quarter note = ${BPM}. ${strikes.length - 1} notes, about ${score.tauLastRelease.toFixed(0)} s at real speed, then the first note again as the encore.
Right hand carries the tune; the left hand is a plain broken-chord accompaniment. No chord or stretch wider than an octave in either hand, nothing faster than eighth notes.

Form: one long E5 (bar 1) - theme (2-6) - soft echo with the una corda (7-8) - sustain pedal passage (9-11) - bell figure in the undamped top (12) - crescendo (13) - fortissimo chord under a fermata, pedal down (14) - quiet ending (15-16) - encore.

| bar | right hand | left hand |
|---|---|---|
${barText.join('\n')}

Pedals (tau seconds; down = 1):
sustain ${score.pedals.sustain.map((e) => `${e.value ? 'down' : 'up'} ${e.tau.toFixed(2)}`).join(', ')};
una corda ${score.pedals.soft.map((e) => `${e.value ? 'down' : 'up'} ${e.tau.toFixed(2)}`).join(', ')}.

## Every note

Key and hammer are piano numbers 1..88 (A0 = 1). Strings are ids 0..${layout.strings.length - 1} from bass to treble; with the una corda the hammer misses the bass-side string of each unison, which then sounds in sympathy. Velocity is the hammer speed at the string in m/s.

| # | bar | hand, finger | key | hammer | strings struck | start tau | release tau | vel | dyn | pedals | film s | frame |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
${rows.join('\n')}
`);

  // time.md
  const secs = [];
  for (let s = 0; s <= 50; s++) {
    const r = T.rate(s);
    secs.push(`| ${s} | ${s * 60 > 2999 ? 2999 : s * 60} | ${T.tau(s).toFixed(6)} | ${r.toFixed(6)} | ${r > 0.999 ? '1x' : (1 / r).toFixed(1) + 'x slow'} |`);
  }
  const frameRows = strikes.map((s) => {
    if (s.filmTime < 0) {
      const enc = strikes[strikes.length - 1];
      return `| ${s.id} | ${s.name} | already in contact at frame 0 | 0 | the touch of the encore (frame ${enc.frame}) heard through the loop | - |`;
    }
    const sample = Math.round(s.filmTime * 48000);
    return `| ${s.id} | ${s.name} | ${s.filmTime.toFixed(4)} | ${s.frame} | ${sample} | ${((sample - s.frame * 800) / 48).toFixed(2)} |`;
  });
  writeFileSync(join(dir, 'time.md'), `# One clock

tau(t) is the piano's real time at film time t. tau = 0 is the instant the first hammer touches its string; frame 0 shows tau = ${(T.TAU_AT_ZERO * 1000).toFixed(2)} ms (mid-contact, the string at its highest).
rate = dtau/dt, built as exp of quintic ramps so it has no corners (src/score/time.js). Picture and sound both read tau(t); nothing else changes pitch or timing.

| film span | what happens | slow motion |
|---|---|---|
| 0 - ${T.RAMP_UP[1]} s | ramp from the strike to real time | ${T.SLOW_OPEN}x to 1x |
| ${T.RAMP_UP[1]} - ${T.DIP.down[0]} s | real time | 1x |
| ${T.DIP.down[0]} - ${T.DIP.up[1]} s | fermata chord: down by ${T.DIP.hold[0]} s, held to ${T.DIP.hold[1]} s, back at ${T.DIP.up[1]} s | to ${T.SLOW_HELD}x |
| ${T.DIP.up[1]} - ${T.RAMP_DOWN[0]} s | next phrase, ending, applause | 1x |
| ${T.RAMP_DOWN[0]} - 50 s | mirror of the opening, closing the loop | 1x to ${T.SLOW_OPEN}x |

## tau and rate at every second

| t (s) | frame | tau (s) | rate | |
|---|---|---|---|---|
${secs.join('\n')}

## Strikes: the same frame in picture and sound

A strike has one instant, tau of contact, and so one film time. The hammer in the picture and the string in the soundtrack both start from it; no offset is added anywhere. Frame n is rendered with a shutter centred on n/60 s, so the frame of a strike is round(film s x 60), and the audio onset (48 kHz, 800 samples per frame) falls within half a frame of that instant. Largest measured: ${soundOffsetMs.toFixed(2)} ms.

For the soundtrack: the bridge starts to move one wave transit after the touch (under 1 ms of piano time for the top two thirds, several ms in the bass). In the slow opening that transit is long in film time. It is the physics, not a sync error.

| # | note | film s | frame | audio onset sample | onset minus frame instant, ms |
|---|---|---|---|---|---|
${frameRows.join('\n')}
`);

  // scaling.md
  const table = layout.strings.map((s) => {
    const n = NOTES[s.note - 1];
    const det = physics.notes[s.note].detune[s.k];
    return `| ${s.id} | ${n.name} (${n.note}) | ${s.k + 1}/${s.count} | ${(n.L * 1000).toFixed(1)}${n.src.L === 'published' ? '*' : ''} | ${n.wound ? 'wound' : 'plain ' + n.gauge} | ${(n.d * 1000).toFixed(3)} | ${n.wound ? (n.dWrap * 1000).toFixed(3) : '-'} | ${(n.dOuter * 1000).toFixed(2)} | ${n.wound ? n.F.toFixed(2) : '1.00'} | ${n.T.toFixed(0)} | ${(n.f1 * 2 ** (det / 1200)).toFixed(3)} | ${(n.cents + det).toFixed(2)} | ${n.B.toExponential(2)} |`;
  });
  const curve = [];
  for (let i = 0; i < 88; i += 8) {
    curve.push('| ' + NOTES.slice(i, i + 8).map((n) => `${n.name} ${n.cents >= 0 ? '+' : ''}${n.cents.toFixed(1)}`).join(' | ') + ' |');
  }
  writeFileSync(join(dir, 'scaling.md'), `# String scale: a 274 cm concert grand after the Steinway D

${layout.strings.length} strings: notes 1-8 single wound, 9-20 double wound, 21-88 triple plain. Total tension ${(SCALE_SUMMARY.totalTensionN / 1000).toFixed(1)} kN (${SCALE_SUMMARY.totalTensionTonnes.toFixed(1)} tonnes), against about 210 kN for a modern concert grand (Conklin, KTH) and "up to 20 tons" (Steinway).
B from ${SCALE_SUMMARY.Bmin.toExponential(2)} to ${SCALE_SUMMARY.Bmax.toExponential(2)}.

## What is published, and what is derived

No single public source gives all 88 notes of any concert grand. This scale is assembled from published values and honest interpolation; every number is computed in src/piano-data/scale.js.

| quantity | published points used | between and beyond them |
|---|---|---|
| plain wire gauge, notes 21-88 | Steinway Model D stringing scale: 13.5 to 21, with the count of notes per gauge [1] | assigned counting down from C8; the counts total exactly 68 = notes 21-88 |
| gauge to diameter | US music-wire sizes [2] | none |
| speaking length | longest string 201 cm [3]; F2 (the lowest on the long bridge) 183 cm [4]; D#1 1945, C2 1600, F3 961, C#5 326, G6 124 mm (measured on a D) [5]; top note 53 mm (Overs' 225 cm grand) [4] | monotone cubic through them (log length for plain wire); E2 = 1460 mm assumed. * marks a published point |
| bass core diameter | D#1 1.48, C2 0.950 mm [5] | A0 1.6 and E2 0.975 mm assumed, monotone cubic |
| bass tension | D#1 1781 N, C2 865 N [5] | smooth curve (A0 1850, F1 900, E2 855 N assumed) |
| bass winding | - | derived: wrap factor F = mass/(core mass) from T = 4 L^2 f0^2 mu. The result reproduces the published F of D#1 (5.73) as ${NOTES[6].F.toFixed(2)} and of C2 (3.55) as ${NOTES[15].F.toFixed(2)}. Wrap wire size assumes one layer of copper |
| plain tension | F3 774, C#5 684, G6 587 N measured [5] | derived from L, diameter and pitch: ${NOTES[32].T.toFixed(0)}, ${NOTES[52].T.toFixed(0)}, ${NOTES[70].T.toFixed(0)} N here, higher because the published gauge chart [1] is heavier than the wires measured in [5] |
| hammer mass, felt K and p | D#1, C2, F3, C#5, G6 [5] (12 g at D#1 down to 6.8 g at G6); 3.5 g at the top [6] | monotone cubic; A0 extrapolated; K and p above G6 extend the published trend (K to 1.8e12 at C8) |
| striking point | x/L = 0.129, 0.125, 0.120, 0.120, 0.121 at the five notes of [5] | falls to 1/14 at C8 (1/12 to 1/17 in good grands [7]) |
| damper compass | the Steinway D has 71 dampers, A0 to G6 [8] | notes 72-88 undamped |

Spot check on F2: 1.194 mm wire, 183 cm, ${NOTES[20].T.toFixed(0)} N is about 36% of breaking strain, as Overs reports for the D's F2 [4].

## Pitch and inharmonicity

B = pi^3 E d^4 / (64 T L^2), E = 2.0e11 Pa [5], d the core diameter (Fletcher 1964 [9]); partials f_n = n f0 sqrt(1 + B n^2); f1 = f0 sqrt(1 + B).

### Stretch (Railsback [10]) derived from B

Octaves are tuned by matching partials: 6:3 in the bass, 4:2 in the middle, 2:1 in the treble, blended; the 88 offsets are the smooth least-squares solution with A4 = 440 Hz. Result: A0 ${SCALE_SUMMARY.centsA0.toFixed(1)} cents, A7 ${SCALE_SUMMARY.centsA7.toFixed(1)} cents, C8 ${NOTES[87].cents.toFixed(1)} cents. The bass stretch is small because this long scale has very little bass inharmonicity.

| | | | | | | | |
|---|---|---|---|---|---|---|---|
${curve.join('\n')}

Unisons are mistuned a fraction of a cent (seeded): the beat and double decay of coupled strings.

## Action figures

Blow distance ${BLOW} mm (45-47 [11]); let-off ${LETOFF} mm (1-3 [11]); backcheck holds the head ${CHECK_GAP} mm below the string; key dip 10 mm; una corda shift ${UNA_CORDA_SHIFT} mm (reported 1/8 to 3/16 inch [12]); damper lift ${DAMPER_LIFT} mm. Contact lasts about 4 ms in the bass and under 1 ms at the top, shorter when struck harder (Askenfelt and Jansson [13]).

## Sources

1. Steinway stringing scales, Model D: https://www.steinwayreference.com/steinway-stringing-scales/
2. Roslau piano wire sizes (inch and mm): https://howardpianoindustries.com/roslau-piano-wire-sizes-12-21-1-lb-coils
3. Steinway Model D specification: https://www.steinway.com/pianos/steinway/grand/model-d
4. R. Overs, sample scaling charts (D: F21 at 183 cm, about 36% of breaking strain): https://www.overspianos.com.au/chrts.html
5. J. Chabassier, A. Chaigne, P. Joly, "Modeling and simulation of a grand piano", J. Acoust. Soc. Am. 134, 648 (2013), Table III (Steinway D): https://perso.ensta.fr/~touze/PDF/Batwoman/chabassier-jasa.pdf
6. H. Conklin, "The hammers", KTH Five Lectures on the Acoustics of the Piano: https://www.speech.kth.se/music/5_lectures/conklin/thehammers.html
7. H. Conklin, "Where should the hammer hit the string?": https://www.speech.kth.se/music/5_lectures/conklin/whereshould.html
8. "How many dampers does a piano have?" (a single, informal source): https://art-facts.blogspot.com/2009/07/how-many-dampers-does-piano-have.html
9. H. Fletcher, "Normal vibration frequencies of a stiff piano string", J. Acoust. Soc. Am. 36, 203 (1964).
10. O. L. Railsback, "Scale temperament as applied to piano tuning", J. Acoust. Soc. Am. 9, 274 (1938).
11. A. Askenfelt, E. Jansson, "Timing in the action", KTH Five Lectures: https://www.speech.kth.se/music/5_lectures/askenflt/timing.html
12. Piano World forum on the soft-pedal shift: https://forum.pianoworld.com/ubbthreads.php/topics/2001736/johnlewisgrant.html
13. A. Askenfelt, E. Jansson, "String contact duration and dynamic level": https://www.speech.kth.se/music/5_lectures/askenflt/stricont.html
14. Total load of a concert grand, about 210 000 N: https://www.speech.kth.se/music/5_lectures/conklin/thecastiron.html

## Every string

f1 includes the stretch and the unison mistuning; "cents" is its offset from equal temperament. * after a length marks a published value. F is mass per metre relative to the bare core.

| id | note (key) | string | length mm | wire (gauge) | core d mm | wrap wire mm | outer mm | F | T N | f1 Hz | cents | B |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
${table.join('\n')}
`);
  console.log('\nwrote piano/scaling.md, score.md, strikes.json, time.md');
}
