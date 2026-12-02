// ---------------------------------------------------------------- the mix: rooms, reverbs, master
// Where each sound lives. `places` are heard only while the listener is in that cell.
function soundPlaces() {
  const aq = (x, y, z) => { const p = AQ.toWorld(V3(x, y, z)); return () => p; };
  const at = (x, y, z) => { const p = V3(x, y, z); return () => p; };
  const lip = AQ.toWorld(V3(AQ.E.x - 1.2, AQ.E.y, 6).applyMatrix4(AQ.H));
  const wheel = aq(-1.1, 4.2, 0);
  return {
    birds0: [{ cell: 'patio', at: at(4.55, 3.0, -3.95), ref: 5.5, roll: 0.7, gain: 0.085 }, { cell: 'roof', at: at(-20, 6, -8), ref: 16, roll: 0.5, gain: 0.05 },
      { cell: 'gallery', gain: 0.016, pan: -0.7 }, { cell: 'gravity', gain: 0.009, pan: 0.5 }, { cell: 'library', gain: 0.010, pan: -0.65 }],
    birds1: [{ cell: 'patio', at: at(-4.9, 3.0, 3.7), ref: 5.5, roll: 0.7, gain: 0.07 }, { cell: 'roof', at: at(6, 5, 5), ref: 14, roll: 0.5, gain: 0.04 },
      { cell: 'gallery', gain: 0.010, pan: -0.4 }],
    channel: [{ cell: 'roof', at: aq(4.5, 4.0, 1.8), ref: 8, roll: 1.1, gain: 0.235 }],
    fall: [{ cell: 'roof', at: () => lip, ref: 9, roll: 1.25, gain: 0.27 }],
    fountain: [{ cell: 'patio', at: at(FOUNT.x, 0.7, FOUNT.z), ref: 2.2, roll: 1.1, gain: 0.115 }],
    splash: [{ cell: 'roof', at: wheel, ref: 11, roll: 0.9, gain: 0.25 }],
    creak: [{ cell: 'roof', at: wheel, ref: 11, roll: 0.9, gain: 0.13 }],
    drip: [{ cell: 'roof', at: aq(DRIP.x, 3.2, DRIP.z), ref: 12, roll: 0.8, gain: 0.13 }],
    clock: [{ cell: 'library', at: at(-2.85, 2.75, -3.25), ref: 3.6, roll: 0.8, gain: 0.37 }, { cell: 'library', at: at(2.78, 2.75, 3.15), ref: 2.0, roll: 0.9, gain: 0.09 },
      { cell: 'gallery', at: at(1.16, 1.8, -16.75), ref: 3.4, roll: 0.85, gain: 0.34 }],
    wind0: [{ cell: 'gallery', gain: 0.055, pan: -0.65 }, { cell: 'roof', gain: 0.062, pan: -0.4 }, { cell: 'gravity', gain: 0.034, pan: 0.45 }, { cell: 'patio', gain: 0.012, pan: -0.5 }, { cell: 'library', gain: 0.018, pan: -0.8 }],
    wind1: [{ cell: 'gallery', gain: 0.022, pan: -0.2 }, { cell: 'roof', gain: 0.05, pan: 0.55 }, { cell: 'gravity', gain: 0.022, pan: -0.3 }],
    purr: [{ cell: 'gravity', at: (t) => catPose(t).pos, ref: 4.2, roll: 1.5, gain: 0.122 }],
    paws: [{ cell: 'gravity', at: (t) => catPose(t).pos, ref: 4.2, roll: 1.2, gain: 0.17 }],
  };
}
// stem group, source buffer
const stemSources = (S) => ({
  birds0: ['birds', S.birds[0]], birds1: ['birds', S.birds[1]], channel: ['water', S.water[0]], fall: ['water', S.water[1]], fountain: ['water', S.water[2]],
  splash: ['wheel', S.wheel[0]], creak: ['wheel', S.wheel[1]], drip: ['wheel', S.wheel[2]], clock: ['clock', S.clock[0]], wind0: ['wind', S.wind[0]], wind1: ['wind', S.wind[1]],
  purr: ['cat', S.cat[0]], paws: ['cat', S.cat[1]],
});
const SEND = { music: 0.55, birds: 0.5, water: 0.3, wheel: 0.6, clock: 0.75, wind: 0.12, cat: 0.45, air: 0.4 };
const ROOMS = {
  open: { cells: ['patio', 'roof'], rt: 0.6, damp: 0.45, scale: 0.72, pre: 0.012, wet: 0.14 },
  gallery: { cells: ['gallery'], rt: 2.9, damp: 0.3, scale: 1.5, pre: 0.038, wet: 0.36 },
  court: { cells: ['gravity'], rt: 2.25, damp: 0.26, scale: 1.18, pre: 0.021, wet: 0.31 },
  library: { cells: ['library'], rt: 0.75, damp: 0.55, scale: 0.6, pre: 0.006, wet: 0.2 },
};

let STEM_CACHE = null;
async function renderSoundtrack(path, { solo = null, fresh = false, progress = null } = {}) {
  const say = async (m, f) => { progress?.(m, f); await yieldFrame(); };
  if (!STEM_CACHE || fresh) STEM_CACHE = await synthStems(path, progress);
  const { S, ev } = STEM_CACHE;
  await say('Mixing: rooms', 0.76);
  const track = listenerTrack(path);
  const buses = {};
  for (const s of STEMS) buses[s] = [buf(), buf()];
  // the score follows you from room to room, but sits back a little in the big stone spaces
  const level = { patio: 1.0, gallery: 0.92, gravity: 0.96, roof: 1.0, library: 0.9 };
  {
    const ctrl = new Float32Array(track.N);
    for (let i = 0; i < track.N; i++) { let a = 0, w = 0; for (const n in level) { a += track.pres[n][i] * level[n]; w += track.pres[n][i]; } ctrl[i] = a / (w || 1); }
    const g = upsample(ctrl);
    for (let i = 0; i < NS; i++) { buses.music[0][i] = S.music[0][i] * g[i]; buses.music[1][i] = S.music[1][i] * g[i]; }
  }
  const src = stemSources(S), places = soundPlaces();
  // `solo` may name a whole stem ('wheel') or a single source ('drip'), for the sync and spectrum checks
  const soloKey = solo && src[solo] ? solo : null;
  for (const key in src) {
    const [stem, mono] = src[key];
    if (soloKey && key !== soloKey) continue;
    spatialise(track, mono, places[key], buses[stem][0], buses[stem][1]);
  }
  for (let i = 0; i < NS; i++) { buses.air[0][i] = S.air[0][i] * 0.05; buses.air[1][i] = S.air[0][(i + NS - 331) % NS] * 0.05; }
  const use = soloKey ? [src[soloKey][0]] : solo ? [solo] : STEMS;
  const L = buf(), R = buf();
  for (const s of use) for (let i = 0; i < NS; i++) { L[i] += buses[s][0][i]; R[i] += buses[s][1][i]; }
  let k = 0;
  for (const [name, room] of Object.entries(ROOMS)) {
    await say(`Mixing: ${name} reverb`, 0.8 + 0.035 * k++);
    const ctrl = new Float32Array(track.N);
    for (let i = 0; i < track.N; i++) ctrl[i] = room.cells.reduce((a, c) => a + track.pres[c][i], 0);
    const gate = upsample(ctrl);
    const inL = buf(), inR = buf();
    for (const s of use) { const g = SEND[s]; for (let i = 0; i < NS; i++) { inL[i] += buses[s][0][i] * g * gate[i]; inR[i] += buses[s][1][i] * g * gate[i]; } }
    const [wl, wr] = fdn(inL, inR, room);
    for (let i = 0; i < NS; i++) { L[i] += wl[i] * room.wet; R[i] += wr[i] * room.wet; }
  }
  await say('Mastering', 0.94);
  const hpL = filterLoop(L, biquad('hp', 30, 0.707)), hpR = filterLoop(R, biquad('hp', 30, 0.707));
  const info = { solo, events: ev };
  if (!solo) {
    // loudness to -16 LUFS, true peak held under -2 dBTP so the AAC encode stays under -1
    const ceiling = Math.pow(10, -2.1 / 20);
    for (let pass = 0; pass < 3; pass++) {
      const l = loudness(hpL, hpR);
      const g = Math.pow(10, (-16.0 - l) / 20);
      for (let i = 0; i < NS; i++) { hpL[i] *= g; hpR[i] *= g; }
      limit(hpL, hpR, ceiling);
      if (pass === 0) info.preLoudness = l;
    }
    info.lufs = loudness(hpL, hpR);
  }
  let pk = 0; for (let i = 0; i < NS; i++) pk = Math.max(pk, Math.abs(hpL[i]), Math.abs(hpR[i]));
  info.samplePeak = pk;
  progress?.('Ready', 1);
  return { sampleRate: SR, length: NS, channels: [hpL, hpR], info };
}
