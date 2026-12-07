// Build record/: the song that was cut, the code that cuts and plays it, the
// groove's parameters, the decoded-versus-original comparison, distortion tests
// with test tones through the identical chain, and timing.json (per frame).
// The same source files the page runs are imported here; nothing is re-written.
import fs from 'node:fs';
import path from 'node:path';
import { loadAudioLib, writeWav, ROOT, SRC } from './lib.mjs';

const { K, TM, Synth, Rec, Data } = await loadAudioLib(
  ['00_core.js', '20_song.js', '21_synth.js', '22_record.js', '23_soundtrack.js', '24_data.js'],
  ['K', 'U', 'TM', 'Song', 'DSP', 'Synth', 'Rec', 'Sound', 'Data']);

const out = path.join(ROOT, 'record');
fs.mkdirSync(path.join(out, 'code'), { recursive: true });
const FS = K.FS;
const data = Data.build();
const spiral = Rec.makeSpiral(data.spiralTable, data.phiE, data.phiT1, data.phiProgEnd);
const sec = data.g1 - 0.05;                       // usable programme in the cut: g in [0, sec)
const n = Math.floor(sec * FS);

// ------------------------------------------------------------- the two signals
const mix = [data.mixL.subarray(0, n), data.mixR.subarray(0, n)];
const dec = [Rec.play(data.yL, data.g0, (t) => t, n), Rec.play(data.yR, data.g0, (t) => t, n)];
writeWav(path.join(out, 'song_mix.wav'), mix);
writeWav(path.join(out, 'song_decoded_from_groove.wav'), dec);

// best gain and sub-sample lag, then residual energy
const compare = (ref, sig, keep) => {
  let best = { snr: -1e9 };
  const at = (lag) => {
    let rr = 0, rs = 0, ss = 0;
    for (let i = 2400; i < ref.length - 2400; i++) {
      if (keep && !keep(i)) continue;
      const x = i + lag, k = Math.floor(x), f = x - k;
      const s = f === 0 ? sig[k] : Rec.cubic(sig, x);
      rr += ref[i] * ref[i]; rs += ref[i] * s; ss += s * s;
    }
    const a = rs / rr, err = ss - 2 * a * rs + a * a * rr;
    return { snr: 10 * Math.log10((a * a * rr) / err), lag, gain: a, signalRms: Math.sqrt(rr), errorRms: Math.sqrt(Math.max(0, err)) };
  };
  for (let lag = -2; lag <= 2; lag += 0.25) { const r = at(lag); if (r.snr > best.snr) best = r; }
  for (let lag = best.lag - 0.2; lag <= best.lag + 0.2; lag += 0.05) { const r = at(lag); if (r.snr > best.snr) best = r; }
  return { snr_db: +best.snr.toFixed(2), lag_samples: +best.lag.toFixed(2), gain: +best.gain.toFixed(5), residual_percent: +(100 * Math.pow(10, -best.snr / 20)).toFixed(3) };
};
// dust grains are meant to differ: they are the clicks. Report with and without them.
const grainG = Rec.GRAINS.filter((g) => g.g > -0.5 && g.g < sec).map((g) => g.g);
const clean = (i) => !grainG.some((g) => i / FS > g - 0.002 && i / FS < g + 0.006);
const comparison = {
  note: 'Mix fed to the cutting lathe versus audio decoded from the groove geometry (RIAA, 45/45, elliptical tracing, velocity pickup, de-emphasis) at 1x.',
  seconds: +sec.toFixed(2), sample_rate: FS,
  left: { all: compare(mix[0], dec[0]), without_dust_clicks: compare(mix[0], dec[0], clean) },
  right: { all: compare(mix[1], dec[1]), without_dust_clicks: compare(mix[1], dec[1], clean) },
  per_4s_left: [],
};
for (let a = 0; a + 4 <= sec; a += 4) {
  comparison.per_4s_left.push({ from_s: a, ...compare(mix[0].subarray(a * FS, (a + 4) * FS), dec[0].subarray(a * FS, (a + 4) * FS)) });
}

// ------------------------------------------------- test tones, same chain ----
const fft = (re, im) => {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const w = (-2 * Math.PI) / len;
    for (let i = 0; i < N; i += len) for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + len / 2;
      const xr = re[b] * c - im[b] * s, xi = re[b] * s + im[b] * c;
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
};
const spectrum = (x, from) => {
  const N = 32768, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = (2 * Math.PI * i) / N;                 // 4-term Blackman-Harris
    re[i] = x[from + i] * (0.35875 - 0.48829 * Math.cos(a) + 0.14128 * Math.cos(2 * a) - 0.01168 * Math.cos(3 * a));
  }
  fft(re, im);
  return Array.from({ length: N / 2 }, (_, i) => re[i] * re[i] + im[i] * im[i]);
};
const lobe = (p, f) => {
  const k = Math.round((f * 32768) / FS);
  let e = 0;
  for (let i = k - 5; i <= k + 5; i++) if (i > 0 && i < p.length) e += p[i];
  return e;
};
const tone = (freqs, amps, radius) => {
  const len = Math.round(1.6 * FS), x = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let v = 0;
    for (let k = 0; k < freqs.length; k++) v += amps[k] * Math.sin((2 * Math.PI * freqs[k] * i) / FS);
    x[i] = v * Math.min(1, i / 480, (len - i) / 480);
  }
  // cut from g = -0.2 so the tone sits before the first dust grain of the song
  const cut = Rec.cut(x, x, -0.2, 1.6);
  const sp = { rOfG: () => radius };
  const y = Rec.trace(cut.dL, +1, -0.2, sp);
  // at another radius the groove passes more slowly: scale space accordingly
  return Rec.play(y, -0.2, (t) => t, len);
};
const dbfs = (v) => +(10 * Math.log10(v)).toFixed(1);
const tests = [];
for (const [name, radius] of [['outer groove, r = 146.05 mm (where the film plays)', K.R_EDGE], ['inner limit, r = 60.3 mm (worst case)', K.R_MIN]]) {
  for (const f of [315, 1000, 3150, 10000]) {
    const amp = f < 5000 ? 0.25 : 0.08;               // 0.25 = 5 cm/s reference
    const p = spectrum(tone([f], [amp], radius), 12000);
    let h = 0;
    for (let k = 2; k <= 8 && k * f < 22000; k++) h += lobe(p, k * f);
    const fund = lobe(p, f);
    let total = 0;
    for (let i = 3; i < p.length; i++) total += p[i];
    tests.push({ where: name, tone_hz: f, velocity_cm_s: +((amp / 0.25) * 5).toFixed(1), thd_percent: +(100 * Math.sqrt(h / fund)).toFixed(3), thd_plus_noise_db: dbfs(Math.max(1e-20, total - fund) / fund) });
  }
  const p = spectrum(tone([60, 7000], [0.2, 0.05], radius), 12000);        // SMPTE-style IMD
  const side = lobe(p, 7000 - 60) + lobe(p, 7000 + 60) + lobe(p, 7000 - 120) + lobe(p, 7000 + 120);
  tests.push({ where: name, tones_hz: [60, 7000], imd_percent: +(100 * Math.sqrt(side / lobe(p, 7000))).toFixed(3) });
}
comparison.test_tones = tests;
fs.writeFileSync(path.join(out, 'decoded_vs_original.json'), JSON.stringify(comparison, null, 2));

// ------------------------------------------------------------- groove numbers
let pitchMin = 1e9, pitchMax = 0;
for (let g = 0; g < sec - K.TREV; g += 0.01) {
  const p = spiral.rOfG(g) - spiral.rOfG(g + K.TREV);
  pitchMin = Math.min(pitchMin, p); pitchMax = Math.max(pitchMax, p);
}
let peakL = 0, peakR = 0, velL = 0, velR = 0;
for (let i = 1; i < data.dL.length; i++) {
  peakL = Math.max(peakL, Math.abs(data.dL[i])); peakR = Math.max(peakR, Math.abs(data.dR[i]));
  velL = Math.max(velL, Math.abs(data.dL[i] - data.dL[i - 1]) * K.FSG); velR = Math.max(velR, Math.abs(data.dR[i] - data.dR[i - 1]) * K.FSG);
}
fs.writeFileSync(path.join(out, 'groove_parameters.json'), JSON.stringify({
  scale: '1 micrometre of record = 1 metre of the city (1:1,000,000)',
  rpm: K.RPM, revolution_s: K.TREV,
  radii_um: { outside: K.R_OUTER, margin: K.R_MARGIN, first_recorded_groove_Edge: K.R_EDGE, minimum_recorded: K.R_MIN, stopping_groove: K.R_STOP, label: K.R_LABEL, centre_hole: K.R_HOLE },
  groove: { included_angle_deg: 90, depth_um: K.D0, top_width_um: 2 * K.D0, bottom_radius_um: K.R_BOTTOM },
  stylus: { type: 'elliptical', across_radius_um: K.ST_R, tracing_radius_um: K.ST_r, tracking_force_g: K.VTF_G },
  pitch_um: { lead_in_spiral: K.PITCH_COARSE, unmodulated_recording_pitch: K.PITCH_LEAD, variable_pitch_min: +pitchMin.toFixed(1), variable_pitch_max: +pitchMax.toFixed(1), minimum_land: K.LAND_MIN },
  linear_speed_at_Edge_mm_s: +((K.OMEGA * K.R_EDGE) / 1000).toFixed(1),
  recording: { standard: 'RIAA 3180 / 318 / 75 us (+3.18 us cutter pole, undone exactly on playback)', matrix: '45/45: left = inner wall, right = outer wall', reference: 'mix amplitude 0.25 = 5 cm/s wall velocity at 1 kHz', cut_sample_rate_hz: K.FSG, sample_spacing_at_Edge_um: +((K.OMEGA * K.R_EDGE) / K.FSG).toFixed(3) },
  measured_walls: { peak_displacement_um: { left: +peakL.toFixed(2), right: +peakR.toFixed(2) }, peak_velocity_cm_s: { left: +(velL / 1e4).toFixed(2), right: +(velR / 1e4).toFixed(2) } },
  needle_at_film_start: { groove_time_s: +TM.g(0).toFixed(6), radius_um: +spiral.rOfG(TM.g(0)).toFixed(1) },
}, null, 2));

// --------------------------------------------------------------- timing.json
const clicks = Rec.GRAINS.map((g, id) => {
  const t = TM.tOfG(g.g);
  return { id, tag: g.tag, film_t_s: +t.toFixed(4), frame: Math.round(t * 60), groove_time_s: +g.g.toFixed(6), wall: ['left (inner)', 'right (outer)', 'both'][g.wall], visual_size_um: +g.size.toFixed(1), tip_deflection_um: +g.h.toFixed(3), length_um: g.len, sound: g.tag === 'passing' ? 'decoded click (sub-audible at 10,000x) + city-side crack on this frame' : g.tag === 'needle' ? 'decoded click (sub-audible at 10,000x) + city-side crack on this frame' : 'decoded from the groove' };
}).filter((c) => c.film_t_s >= 0 && c.film_t_s < K.FILM);
const rows = [];
for (let f = 0; f < 3600; f++) {
  const t = f / 60, g = TM.g(t), phi = spiral.phiOfG(g), radius = spiral.rOfPhi(phi);
  const yl = Rec.cubic(data.yL, (g - data.g0) * K.FSG), yr = Rec.cubic(data.yR, (g - data.g0) * K.FSG);
  rows.push([
    f, +t.toFixed(4), +(1 / TM.rate(t)).toFixed(3), +g.toFixed(7),
    +((phi - data.phiE) / (2 * Math.PI)).toFixed(7), +radius.toFixed(3),
    +((yl + yr) / Math.SQRT2).toFixed(4), +((yl - yr) / Math.SQRT2).toFixed(4),
    clicks.filter((c) => c.frame === f).map((c) => c.id),
  ]);
}
const head = {
  fps: 60, frames: 3600,
  time_map: `0-40 s at 10,000x slow motion; 40-50 s log10(rate) = -4 (1 - e(x))^p with p = ${TM.kShape.toFixed(5)}; real time from 50 s. The needle reaches the Edge (groove time 0) at t = 50.000 s.`,
  columns: ['frame', 'film_t_s', 'slow_motion_factor', 'groove_time_s (0 = Edge of the Song)', 'revolutions_from_Edge', 'needle_radius_um', 'stylus_lateral_um (+ outward)', 'stylus_vertical_um (+ up)', 'click_ids_on_this_frame'],
};
fs.writeFileSync(path.join(out, 'timing.json'),
  `{\n"info": ${JSON.stringify(head)},\n"clicks": [\n${clicks.map((c) => JSON.stringify(c)).join(',\n')}\n],\n"per_frame": [\n${rows.map((r) => JSON.stringify(r)).join(',\n')}\n]\n}\n`);

for (const f of ['00_core.js', '20_song.js', '21_synth.js', '22_record.js', '23_soundtrack.js', '24_data.js']) {
  fs.copyFileSync(path.join(SRC, f), path.join(out, 'code', f));
}
console.log(JSON.stringify({ left: comparison.left, right: comparison.right, per4s: comparison.per_4s_left.map((x) => x.snr_db), tests }, null, 1));
console.log('clicks in film:', clicks.length, ' pitch um', pitchMin.toFixed(1), pitchMax.toFixed(1), ' peak um', peakL.toFixed(2), peakR.toFixed(2));
