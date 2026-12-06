// ---------------------------------------------------------------------------
// The score. An original waltz in D minor (3/4), written for a 50-tooth comb.
// The score becomes geometry: every note is one pluck tower. Release times are
// then *detected* from the cylinder's rotation, and drive pluck, flare, street
// pulse and sound from the same numbers.
// ---------------------------------------------------------------------------

// ---- rotation of the real thing: governed speed, gentle start, spring runs down
const RIT_T0 = 37.5, RIT_T = 6.4, RIT_P = 1.6, STOP_T = RIT_T0 + RIT_T;
const S_START = 0.33;
// musical time (seconds of steady rotation) as a function of film time
function S(t) {
  if (t < 0) return S_START + 0.45 * t;
  if (t < 1.2) { const a = t / 1.2; return S_START + 0.45 * t + 0.55 * 1.2 * (a * a * a - a * a * a * a * 0.5); }
  if (t <= RIT_T0) return t;
  const tau = Math.min(t - RIT_T0, RIT_T);
  return RIT_T0 + tau - Math.pow(tau, RIT_P + 1) / (Math.pow(RIT_T, RIT_P) * (RIT_P + 1));
}
// relative speed dS/dt (1 = governed speed)
function speedAt(t) {
  if (t < 0) return 0.45;
  if (t < 1.2) { const a = t / 1.2; return 0.45 + 0.55 * a * a * (3 - 2 * a); }
  if (t <= RIT_T0) return 1;
  if (t >= STOP_T) return 0;
  return 1 - Math.pow((t - RIT_T0) / RIT_T, RIT_P);
}
function invS(s) {
  let lo = -2, hi = STOP_T;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (S(m) < s) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const Phi = t => OMEGA * S(t);          // cylinder rotation angle

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const midiName = m => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);
function nameMidi(n) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(n);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]];
  return 12 * (Number(m[3]) + 1) + base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const BAR1 = 2.9, LAST_DOWNBEAT = 41.15;
const BAR = (LAST_DOWNBEAT - BAR1) / 24, BEAT = BAR / 3;

// "beat:note" lists, one string per bar. '+' joins notes struck together.
const MELODY = [
  /* A  */ '0:D5 1:A5 2:G5', '0:F5 1.5:G5 2:E5', '0:D5 1:F5 2:Bb5', '0:A5 2:E5',
           '0:G5 1:D6 2:C6', '0:A5 1.5:Bb5 2:G5', '0:E5 1:G5 2:C#5', '0:D5 2:A4',
  /* B  */ '0:C5 1:F5 2:A5', '0:G5 2:C6', '0:F5 1:A5 2:D6', '0:D6 1.5:C6 2:Bb5',
           '0:Bb5 1:G5 2:D6', '0:C#6 1:E6 2:A5',
  /* A' */ '0:D5+D6 1:A5 2:G5', '0:F5+A5 1.5:G5 2:E5', '0:D5+D6 1:F5 2:Bb5', '0:A5+E6 2:E5',
           '0:G5+G6 1:D6 2:C6', '0:A5+F6 1.5:Bb5 2:G5', '0:E5+E6 1:G6 2:C#6', '0:D6+F6 1:A6 2:D6',
  /* coda */ '0:D6 1:F6 2:A6', '0:G6 1:E6 2:C#6',
];
const ACCOMP = [
  '0:D3+A3 1:F4 2:A4', '0:C3 1:F4 2:A4', '0:Bb2+F3 1:F4 2:D4', '0:A2 1:E4 2:C#4',
  '0:G3+Bb3 1:D4 2:Bb4', '0:F3 1:A4 2:D4', '0:A2+G3 1:C#4 2:G4', '0:D3 1:A3 2:F4',
  '0:F3 1:A3 2:C4 2.5:F4', '0:E3 1:G3 2:C4 2.5:E4', '0:D3 1:A3 2:D4 2.5:F4', '0:Bb2 1:F4 2:D4 2.5:F4',
  '0:G3 1:Bb3 2:D4 2.5:G4', '0:A2 1:E4+G4 2:C#4',
  '0:D3+A3 1:D4+F4+A4 2:D4+F4+A4', '0:C3+C4 1:D4+F4+A4 2:D4+F4+A4',
  '0:Bb2 1:D4+F4+Bb4 2:D4+F4+Bb4', '0:A2+A3 1:C#4+E4+A4 2:C#4+E4+A4',
  '0:G3 1:Bb3+D4+G4 2:Bb3+D4+G4', '0:F3+C4 1:A3+D4+F4 2:A3+D4+F4',
  '0:A2 1:G3+C#4+E4 2:G3+C#4+E4', '0:D3+A2 1:A3+D4+F4 2:A3+D4+F4',
  '0:Bb2+F4+A4 2:D4', '0:A2 1:E4 2:G4',
];

function composeNotes() {
  const out = [];
  const add = (s, name, vel, role) => out.push({ s, midi: nameMidi(name), vel, role });
  const parse = (str, bar, vel, role) => {
    for (const tok of str.split(' ')) {
      const [b, names] = tok.split(':');
      const list = names.split('+');
      list.forEach((n, k) => {
        let v = vel;
        if (role === 'melody' && list.length > 1 && k !== 0) v *= 0.82;
        if (role === 'acc' && Number(b) === 0 && k === 0) v = vel * 1.35;
        add(BAR1 + bar * BAR + Number(b) * BEAT, n, v, Number(b) === 0 && k === 0 && role === 'acc' ? 'bass' : role);
      });
    }
  };
  add(S(0.4), 'A5', 1.15, 'hook');                    // the hook: one huge bright note
  add(BAR1 - BEAT, 'A4', 0.7, 'melody');              // pickup
  MELODY.forEach((m, i) => parse(m, i, i >= 14 && i < 22 ? 1.0 : 0.9, 'melody'));
  ACCOMP.forEach((m, i) => parse(m, i, i >= 14 && i < 22 ? 0.46 : 0.5, 'acc'));
  // final rolled chord, Picardy third, then one last high D
  add(LAST_DOWNBEAT, 'D3', 0.85, 'bass');
  add(LAST_DOWNBEAT + 0.030, 'A4', 0.55, 'acc');
  add(LAST_DOWNBEAT + 0.060, 'F#5', 0.7, 'melody');
  add(S(43.02), 'D6', 0.8, 'melody');
  out.sort((a, b) => a.s - b.s || a.midi - b.midi);
  return out;
}

const SCORE = (() => {
  const notes = composeNotes();
  const GAP = 0.9;                                    // min spacing on one tooth (contact lasts ~0.87 s)
  const pitches = [...new Set(notes.map(n => n.midi))].sort((a, b) => a - b);
  const need = new Map(), count = new Map();
  for (const p of pitches) {
    const last = [];
    for (const n of notes) if (n.midi === p) {
      let k = last.findIndex(v => n.s - v >= GAP);
      if (k < 0) { k = last.length; last.push(-1e9); }
      last[k] = n.s;
    }
    need.set(p, last.length);
    count.set(p, notes.filter(n => n.midi === p).length);
  }
  let total = [...need.values()].reduce((a, b) => a + b, 0);
  if (total > N_TEETH) console.warn('score needs more teeth than the comb has', total);
  while (total < N_TEETH) {
    let best = null, bv = -1;
    for (const p of pitches) {
      const k = need.get(p), c = count.get(p);
      if (c > k && c / k > bv) { bv = c / k; best = p; }
    }
    if (best === null) break;
    need.set(best, need.get(best) + 1); total++;
  }
  const teeth = [];
  for (const p of pitches) for (let k = 0; k < need.get(p) && teeth.length < N_TEETH; k++) teeth.push({ midi: p });
  while (teeth.length < N_TEETH) teeth.push({ midi: pitches[pitches.length - 1] });
  const rnd = mulberry32(9911);
  teeth.forEach((th, i) => {
    th.index = i; th.x = toothX(i); th.name = midiName(th.midi);
    th.freq = 440 * Math.pow(2, (th.midi - 69) / 12) * Math.pow(2, (rnd() * 5 - 2.5) / 1200);
    const u = i / (N_TEETH - 1);
    th.L = 400 * Math.pow(150 / 400, u);              // 400 m bass ... 150 m treble
    th.thick = lerp(8, 5, u);
    th.visF = lerp(5.5, 11.5, u);                     // visual vibration rate (Hz)
    th.visTau = lerp(0.85, 0.42, u);
    th.notes = [];
  });
  const lastUse = teeth.map(() => -1e9);
  notes.forEach((n, id) => {
    let best = -1;
    for (const th of teeth) if (th.midi === n.midi && (best < 0 || lastUse[th.index] < lastUse[best])) best = th.index;
    lastUse[best] = n.s;
    n.tooth = best; n.id = id;
    // the geometry: angle around the cylinder chooses the moment (frame aligned)
    const f = Math.round(invS(n.s) * FPS);
    n.phi = mod(-OMEGA * S(f / FPS), TAU);
    n.x = teeth[best].x;
  });
  // detection: when does the rotation bring each pick to the release point (theta = 0)?
  for (const n of notes) {
    const target = mod(-n.phi / OMEGA, PERIOD);
    const t = invS(target);
    n.frame = Math.round(t * FPS);
    n.t = Math.abs(t * FPS - n.frame) < 0.02 ? n.frame / FPS : t;
  }
  notes.sort((a, b) => a.t - b.t || a.midi - b.midi);
  notes.forEach((n, id) => { n.id = id; teeth[n.tooth].notes.push(n); });
  return { notes, teeth };
})();
const NOTES = SCORE.notes, TEETH = SCORE.teeth;
const N_TOWERS = NOTES.length;
const HOOK = NOTES.find(n => n.role === 'hook');

function scoreJSON() {
  return {
    title: 'Music Box City - original waltz in D minor',
    timeSignature: '3/4', tempoBPM: +(60 / BEAT).toFixed(2),
    revolutionSeconds: PERIOD, cylinderStopsAt: STOP_T, filmSeconds: DURATION, fps: FPS,
    notes: NOTES.map(n => ({
      time: +n.t.toFixed(6), frame: n.frame, tooth: n.tooth, pitch: midiName(n.midi), midi: n.midi,
      frequencyHz: +TEETH[n.tooth].freq.toFixed(3), towerId: n.id, role: n.role,
      towerAxialPositionM: +n.x.toFixed(1), towerAngleDeg: +(n.phi * 180 / PI).toFixed(4),
    })),
    comb: TEETH.map(t => ({ tooth: t.index, pitch: t.name, xM: t.x, lengthM: +t.L.toFixed(1), street: t.name + ' Ring' })),
  };
}

// ---------------- the pluck: one function for tooth, lantern, street and sound
const CONTACT_S = (() => {              // arc distance upstream at which the pick first touches
  const b = 2 * R_TIP * SB, c = R_TIP * R_TIP - R_PICK * R_PICK;
  return (-b + Math.sqrt(b * b - 4 * c)) / 2;
})();
const CONTACT_TH = Math.asin(CONTACT_S * CB / R_PICK);

function lastReleased(list, t) {        // index of last note with n.t <= t
  let lo = 0, hi = list.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].t <= t + 1e-6) lo = m + 1; else hi = m; }
  return lo - 1;
}
const bendShape = xi => xi <= 0 ? 0 : (3 * xi * xi - xi * xi * xi) * 0.5;

// tip deflection (metres, + = away from the cylinder) of tooth i at time t
function toothDeflection(i, t) {
  const th = TEETH[i], list = th.notes;
  const k = lastReleased(list, t);
  let vib = 0;
  if (k >= 0) {
    const tau = Math.max(0, t - list[k].t);
    vib = PLUCK_D * Math.exp(-tau / th.visTau) * Math.cos(TAU * th.visF * tau);
  }
  const nx = list[k + 1];
  if (nx) {
    const theta = wrapPi(nx.phi + Phi(t));
    if (theta >= -CONTACT_TH - 1e-4 && theta <= 1e-5) {
      const z = R_PICK * Math.sin(-theta), y = R_PICK * Math.cos(theta);
      const d = y - (R_TIP + z * TB);
      if (d > 0) {
        const s = z / CB;
        const c = d / Math.max(0.3, bendShape(1 - s / th.L));
        const prog = clamp(1 - s / CONTACT_S);
        return c + vib * Math.exp(-prog * 14) * clamp(1 - c / PLUCK_D);
      }
    }
  }
  return vib;
}
// how hard tooth i is being strained right now (0..1), for creaks and shake
function toothStrain(i, t) {
  const list = TEETH[i].notes, nx = list[lastReleased(list, t) + 1];
  if (!nx) return 0;
  const theta = wrapPi(nx.phi + Phi(t));
  return theta >= -CONTACT_TH && theta <= 1e-5 ? clamp(1 + theta / CONTACT_TH) : 0;
}
const flareAt = (n, t) => { const tau = t - n.t; return tau < -1e-6 ? 0 : Math.exp(-Math.max(0, tau) / 0.5); };
function spireFlex(n, t) {               // backwards bend while straining, then a damped wobble
  const tau = t - n.t;
  if (tau >= -1e-6) return tau > 2 ? 0 : -Math.exp(-tau / 0.28) * Math.cos(TAU * 5.2 * tau);
  const theta = wrapPi(n.phi + Phi(t));
  return theta >= -CONTACT_TH && theta <= 0 ? -clamp(1 + theta / CONTACT_TH) : 0;
}
function ringPulses(t, out) {
  for (let i = 0; i < N_TEETH; i++) {
    const list = TEETH[i].notes;
    let v = 0;
    for (let k = lastReleased(list, t); k >= 0; k--) {
      const tau = t - list[k].t;
      if (tau > 2.5) break;
      v += Math.exp(-Math.max(0, tau) / 0.42);
    }
    out[i] = Math.min(1.25, v);
  }
  return out;
}
