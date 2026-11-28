// WP-H2 dev scene: renders a 20 s demo film soundtrack OFFLINE, then verifies it numerically (we cannot listen).
//   node tools/shot.mjs dev/h_film --eval "window.__film" --timeout 240000
// window.__film = { demo:{stats...}, determinism, wav, isolation:{ sound: {...} }, verdict:{ checks, failed } }
import { boot } from '../dev/boot.js';
import { renderFilmAudio, renderFilm, renderFilmStems, encodeWav16, bytesToBase64, FILM_EVENT_MAP } from './offline.js';
import { SFX } from './synth.js';
import { analyse, abruptDrops, spectralBalance, drawSpectrogram } from './film-stats.js';

/** 20 s demo timeline: calm intro -> space -> warp (spool/jump/arrive) -> atmo + reentry -> touchdown -> take-off -> combat -> outro */
function demoSpec() {
  const events = [], curves = [], T = 20;
  const ev = (t, name, o = {}) => events.push({ t, name, ...o });
  ev(2.5, 'system:entered');
  ev(4.0, 'warp:request'); ev(6.4, 'warp:start'); ev(8.6, 'warp:arrived');
  ev(13.0, 'landed', { body: 1 }); ev(13.9, 'takeoff');
  ev(14.0, 'combat:wave', { count: 5 });
  for (let i = 0; i < 40; i++) ev(14.3 + i * 0.09, 'weapon:fire', { weapon: 'plasma' });                  // 11 shots/s
  const enemies = [[-260, 30, -700], [380, -60, -1200], [40, 90, -500], [-700, 10, -1800]];
  [15.2, 15.9, 16.6, 17.2].forEach((t, i) => { ev(t - 0.05, 'combat:hit', { rel: enemies[i], amount: 20 }); ev(t, 'enemy:destroyed', { rel: enemies[i], kind: ['drone', 'fighter', 'gunship', 'cruiser'][i] }); });
  ev(16.1, 'player:hit', { amount: 14 }); ev(16.8, 'player:hit', { amount: 45 }); ev(15.5, 'loot', { kind: 'credits', amount: 80 }); ev(15.7, 'loot', { kind: 'ore', amount: 3 });
  ev(17.6, 'mission:complete');
  ev(11.2, 'film:whoosh', { rel: [300, 20, -120] });
  for (let t = 0; t <= T; t += 1 / 30) {
    const idle = t < 4, cruise = t >= 6.4 && t < 8.6, entry = t >= 9 && t < 13;
    const heat = entry ? Math.sin(Math.PI * (t - 9) / 4) * 0.85 : 0;
    curves.push({
      t: +t.toFixed(4), throttle: idle ? 0.15 : cruise ? 1 : entry ? 0.45 : t < 13 ? 0.7 : t < 14 ? 0.1 : 0.85,
      speed: idle ? 80 : t < 6.4 ? 80 + (t - 4) * 400 : cruise ? 4e4 : entry ? 7000 - (t - 9) * 1500 : t < 13 ? 300 : t < 14 ? 5 : 380,
      altitude: entry ? 1.2e5 - (t - 9) * 2.9e4 : 0, atmo: entry ? sat((t - 9.3) / 2.5) * 0.8 : t >= 13 ? 0.7 : 0, heat, boost: t > 14.3 && t < 18 && Math.sin(t * 3) > 0.4 ? 1 : 0,
    });
  }
  return {
    duration: T, sampleRate: 48000, seed: 7, music: true,
    moods: [{ t: 0, mood: 'calm' }, { t: 4, mood: 'space' }, { t: 9, mood: 'atmo' }, { t: 14, mood: 'combat' }, { t: 18, mood: 'calm' }],
    shots: [{ id: 'hero', t0: 0, t1: 4 }, { id: 'warp', t0: 4, t1: 8.8 }, { id: 'descent', t0: 9, t1: 13 }, { id: 'combat', t0: 14, t1: 18 }, { id: 'title', t0: 18, t1: 20 }],
    events, curves,
  };
}
const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const hash = (a) => { let h = 2166136261; for (let i = 0; i < a.length; i += 7) h = Math.imul(h ^ (Math.round(a[i] * 32767) | 0), 16777619) >>> 0; return h.toString(16); };

boot(async (engine, p) => {
  const out = (window.__film = { checks: [], failed: [] });
  const check = (name, ok, detail) => { out.checks.push(`${ok ? 'PASS' : 'FAIL'} ${name}${detail !== undefined ? ' ' + JSON.stringify(detail) : ''}`); if (!ok) out.failed.push(name); };
  const t0 = performance.now();
  const spec = demoSpec();
  const r = await renderFilmAudio(spec);
  out.renderMs = Math.round(performance.now() - t0);
  const st = analyse(r.left, r.right, r.sampleRate);
  out.demo = { ...st, info: r.info };
  out.eventMap = Object.keys(FILM_EVENT_MAP).length;

  // ---- global checks on the full mix ------------------------------------------------------------------------------------------------------
  check('length is exactly duration * sampleRate', r.left.length === 20 * 48000 && r.right.length === 20 * 48000, r.left.length);
  check('peak <= 0.95', st.peak <= 0.9501, st.peak);
  check('no clipped samples (|x| >= 0.999)', st.clippedSamples === 0, st.clippedSamples);
  check('no DC offset (|mean| < 1e-3)', Math.abs(+st.dc.left) < 1e-3 && Math.abs(+st.dc.right) < 1e-3, st.dc);
  check('silent first / last sample (exact fade-in/out)', Math.abs(r.left[0]) < 1e-6 && Math.abs(r.right[0]) < 1e-6 && Math.abs(r.left[r.left.length - 1]) < 1e-6, [r.left[0], r.left[r.left.length - 1]]);
  check('not silent: RMS between -34 and -12 dBFS', st.rmsDb > -34 && st.rmsDb < -12, st.rmsDb);
  check('sensible crest factor (8..30 dB)', st.crestDb > 8 && st.crestDb < 30, st.crestDb);
  const A = st.spectrum.aWeighted;
  check('sub-bass (<60 Hz) share of raw power < 35 % (headroom / loudness budget)', st.spectrum.subShare < 35, st.spectrum.subShare);
  const Rw = st.spectrum.raw;
  check('raw balance: low (<250 Hz) 45..78 %, mid (250-3k) 10..40 %, high (>3k) 4..28 %', Rw.low_lt250 > 45 && Rw.low_lt250 < 78 && Rw.mid_250_3k > 10 && Rw.mid_250_3k < 40 && Rw.high_gt3k > 4 && Rw.high_gt3k < 28, Rw);
  check('A-weighted (what you hear): low 3..35 %, mid 35..75 %, high 10..42 %', A.low_lt250 > 3 && A.low_lt250 < 35 && A.mid_250_3k > 35 && A.mid_250_3k < 75 && A.high_gt3k > 10 && A.high_gt3k < 42, A);
  check('stereo balance within 3 dB and a real stereo image (correlation < 0.97)', Math.abs(st.stereo.balanceDb) < 3 && st.stereo.correlation < 0.97, st.stereo);
  check('no abrupt cut-offs (>=24 dB fall in 2 ms) in the full mix', st.drops.left.count === 0 && st.drops.right.count === 0, st.drops);
  const sec = st.perSecondDb;
  check('intro fades in (second 0 quieter than the 4-9 s section)', sec[0] < Math.max(...sec.slice(4, 9)) - 3, [sec[0], sec.slice(4, 9)]);
  check('outro fades out (last second >= 12 dB below the loudest)', sec[sec.length - 1] < Math.max(...sec) - 12, [sec[sec.length - 1], Math.max(...sec)]);
  check('combat section is the dense one (14-18 s RMS > intro)', Math.max(...sec.slice(14, 18)) > sec[1], sec);

  // ---- determinism + WAV encoding --------------------------------------------------------------------------------------------------------
  const r2 = await renderFilmAudio(spec);
  let maxDiff = 0, nDiff = 0; for (let i = 0; i < r.left.length; i++) { const d = Math.max(Math.abs(r.left[i] - r2.left[i]), Math.abs(r.right[i] - r2.right[i])); if (d > maxDiff) maxDiff = d; if (d > 0) nDiff++; }
  out.determinism = { a: hash(r.left), b: hash(r2.left), identical: hash(r.left) === hash(r2.left) && hash(r.right) === hash(r2.right), maxAbsDiff: maxDiff, differingSamples: nDiff };
  check('deterministic: two renders agree to < -80 dBFS (1e-4) sample by sample', maxDiff < 1e-4, out.determinism);
  // visual QA: spectrogram + waveform of the 20 s demo with the event / cinema markers (shows the risers, hits, beds, fades)
  const marks = spec.events.filter((e) => ['warp:request', 'warp:start', 'warp:arrived', 'landed', 'takeoff', 'combat:wave', 'mission:complete', 'enemy:destroyed', 'player:hit'].includes(e.name)).map((e) => ({ t: e.t, label: e.name.replace(/^[a-z]+:/, '') }))
    .concat(r.info.cinema.filter((c) => c.sound !== 'whoosh').map((c) => ({ t: c.t, label: '*' + c.sound })));
  const cv = drawSpectrogram(r.left, r.right, r.sampleRate, 1200, marks); cv.id = 'spec'; cv.style.cssText = 'position:fixed;left:0;top:0;z-index:5'; document.body.appendChild(cv);
  const b64 = await renderFilm(spec);
  window.__demoWav = b64;
  const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const dv = new DataView(u8.buffer);
  let wpk = 0; for (let o = 44; o < u8.length; o += 2) wpk = Math.max(wpk, Math.abs(dv.getInt16(o, true)));
  out.wav = { bytes: u8.length, riff: String.fromCharCode(...u8.subarray(0, 4)), wave: String.fromCharCode(...u8.subarray(8, 12)), channels: dv.getUint16(22, true), rate: dv.getUint32(24, true), bits: dv.getUint16(34, true), dataBytes: dv.getUint32(40, true), peakInt16: wpk, base64Chars: b64.length };
  check('WAV header: RIFF/WAVE, 2 ch, 48000 Hz, 16 bit, size = 44 + n*4', out.wav.riff === 'RIFF' && out.wav.wave === 'WAVE' && out.wav.channels === 2 && out.wav.rate === 48000 && out.wav.bits === 16 && out.wav.bytes === 44 + 20 * 48000 * 4, out.wav);
  check('WAV peak <= 0.95 * 32767 (+dither)', wpk <= Math.round(0.95 * 32767) + 2, wpk);

  // ---- stems ------------------------------------------------------------------------------------------------------------------------------
  const stemsB64 = await renderFilmStems(spec);
  const dec = (b) => { const bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const dv = new DataView(u.buffer), n = (u.length - 44) / 4, Lc = new Float32Array(n), Rc = new Float32Array(n); for (let i = 0; i < n; i++) { Lc[i] = dv.getInt16(44 + 4 * i, true) / 32767; Rc[i] = dv.getInt16(46 + 4 * i, true) / 32767; } return { L: Lc, R: Rc, n }; };
  const S = { sfx: dec(stemsB64.sfx), engine: dec(stemsB64.engine), music: dec(stemsB64.music) };
  const sub = {};
  for (const k of ['sfx', 'engine', 'music']) { const a = analyse(S[k].L, S[k].R, 48000); sub[k] = { samples: S[k].n, peak: a.peak, rmsDb: a.rmsDb, subShare: a.spectrum.subShare, aW: a.spectrum.aWeighted }; }
  let sp = 0, dq = 0, fq = 0; for (let i = 0; i < S.sfx.n; i++) { const sl = S.sfx.L[i] + S.engine.L[i] + S.music.L[i], sr2 = S.sfx.R[i] + S.engine.R[i] + S.music.R[i]; sp = Math.max(sp, Math.abs(sl), Math.abs(sr2)); const d = sl - r.left[i]; dq += d * d; fq += r.left[i] * r.left[i]; }
  sub.sum = { peak: +sp.toFixed(4), diffVsFullMixDb: +(10 * Math.log10((dq + 1e-20) / (fq + 1e-20))).toFixed(1) };
  out.stems = sub;
  check('stems: three 48 kHz stereo WAVs of exactly duration * sampleRate, non-silent', S.sfx.n === 960000 && S.engine.n === 960000 && S.music.n === 960000 && sub.sfx.rmsDb > -60 && sub.engine.rmsDb > -60 && sub.music.rmsDb > -60, sub);
  check('stems add up (unity gain) to the mastered mix: peak <= 0.952 and within -40 dB of the full-mix render', sp <= 0.952 && sub.sum.diffVsFullMixDb < -40, sub.sum);
  const nm = await renderFilmAudio({ ...spec, music: false });
  out.noMusic = { rmsDb: analyse(nm.left, nm.right, nm.sampleRate).rmsDb };
  check('music:false renders the SFX+engine bed only (quieter than the full mix)', out.noMusic.rmsDb < st.rmsDb, out.noMusic);

  // ---- every sound alone: silence before, no cut-off clicks, finishes ---------------------------------------------------------------------
  const iso = {}; let isoFail = [];
  const names = Object.keys(SFX);
  for (const name of names) {
    const s = await renderFilmAudio({ duration: 6, seed: 3, events: [{ t: 1, name, ...(name === 'riser' || name === 'sub_swell' ? { dur: 2 } : {}) }], music: false, engine: false, cinema: false, fadeIn: 0, fadeOut: 0, glue: false });
    const a0 = Math.round(0.9 * 48000), a1 = Math.round(1.0 * 48000);
    let pre = 0, at = 0, post = 0, pk = 0; for (let i = 0; i < a0; i++) pre = Math.max(pre, Math.abs(s.left[i]), Math.abs(s.right[i]));
    for (let i = a1 - 24; i < a1 + 24; i++) at = Math.max(at, Math.abs(s.left[i] - s.left[i - 1]));       // step right at the start sample
    for (let i = s.left.length - 4800; i < s.left.length - 100; i++) post = Math.max(post, Math.abs(s.left[i]), Math.abs(s.right[i]));
    for (let i = 0; i < s.left.length; i++) pk = Math.max(pk, Math.abs(s.left[i]), Math.abs(s.right[i]));
    const dr = abruptDrops(s.left, 48000), dr2 = abruptDrops(s.right, 48000);
    iso[name] = { peak: +pk.toFixed(3), preSilence: +pre.toExponential(1), tail100ms: +post.toExponential(1), drops: dr.count + dr2.count };
    if (pre > 1e-4 || post > 2e-3 || dr.count + dr2.count > 0) isoFail.push(name);
  }
  out.isolation = iso;
  check(`all ${names.length} sounds: silent before, finished by 6 s, no cut-off clicks`, isoFail.length === 0, isoFail.map((n) => ({ n, ...iso[n] })));

  // ---- event boundary: render with an extra event and make sure the region BEFORE it is unchanged (no pre-ringing / clicks) ---------------------
  const base = await renderFilmAudio({ ...demoSpec(), music: false, fadeIn: 0, targetRmsDb: null });      // (global RMS levelling would legitimately rescale everything)
  const plus = await renderFilmAudio({ ...demoSpec(), music: false, fadeIn: 0, targetRmsDb: null, events: demoSpec().events.concat([{ t: 10.0, name: 'explosion', size: 2 }]) });
  let diff = 0, firstDiff = -1; const lim = Math.round(9.99 * 48000);
  for (let i = 0; i < lim; i++) { const d = Math.abs(base.left[i] - plus.left[i]); if (d > 1e-4) { diff++; if (firstDiff < 0) firstDiff = i; } }   // 1e-4 = above the renderer's own float noise floor (see determinism.maxAbsDiff)
  out.boundary = { changedSamplesBefore: diff, firstChanged: firstDiff < 0 ? null : +(firstDiff / 48000).toFixed(4) };
  check('adding an event does not alter anything before it (no pre-echo / clicks)', diff === 0, out.boundary);

  // ---- robustness: odd / minimal specs must never throw ----------------------------------------------------------------------------------
  const rob = {};
  try {
    const m0 = await renderFilmAudio({ duration: 3 });
    const m1 = await renderFilmAudio({ duration: 4, events: [{ t: NaN, name: 'explosion' }, { name: 'explosion' }, { t: 1, name: 'no:such:event' }, { t: 1.5, name: 'explosion', rel: { x: 5, y: 0, z: -40 } }, { t: 2, name: 'enemy:destroyed', pos: [100, 0, -300], kind: 'cruiser' }, { t: 99, name: 'explosion' }, null], moods: [{ t: 0, mood: 'nope' }], curves: [{ t: 0 }, { t: 2, throttle: 1, speed: 300, atmo: 1, heat: 1 }] });
    rob.minimal = { peak: analyse(m0.left, m0.right, 48000).peak, odd: analyse(m1.left, m1.right, 48000).peak, events: m1.info.events, counts: m1.info.counts };
    const flat = await renderFilmAudio({ duration: 2, curves: [{ t: 0, throttle: 0, speed: 0, altitude: 0, atmo: 0, heat: 0 }], cinema: false });
    rob.flatCurve = analyse(flat.left, flat.right, 48000).rmsDb;
  } catch (e) { rob.error = String((e && e.stack) || e); }
  out.robust = rob;
  check('robustness: empty / malformed specs render without throwing, no NaN', !rob.error && Number.isFinite(rob.minimal && rob.minimal.odd) && rob.minimal.odd <= 0.95, rob);

  // ---- scale: a real 60 s film (WP-I records ~1-2 k events + 1.8 k curve samples) ---------------------------------------------------------------
  const big = demoSpec(); big.duration = 60; big.events = []; big.curves = []; big.moods = []; big.shots = [{ id: 'hero', t0: 0, t1: 8 }, { id: 'combat', t0: 8, t1: 14.6 }, { id: 'warp', t0: 14.6, t1: 22.15 }, { id: 'arrive', t0: 22.15, t1: 26.4 }, { id: 'approach', t0: 26.4, t1: 32 }, { id: 'descent', t0: 32, t1: 39.5 }, { id: 'low', t0: 39.5, t1: 54 }, { id: 'land', t0: 54, t1: 57 }, { id: 'title', t0: 57, t1: 60 }];
  const moodOf = { hero: 'calm', combat: 'combat', warp: 'space', arrive: 'calm', approach: 'space', descent: 'atmo', low: 'atmo', land: 'calm', title: 'calm' };
  big.moods = big.shots.map((s) => ({ t: s.t0, mood: moodOf[s.id], shot: s.id }));
  for (let t = 8; t < 14.5; t += 0.08) big.events.push({ t, name: 'combat:hit', rel: [((t * 97) % 600) - 300, 20, -800], amount: 20 });
  for (let i = 0; i < 6; i++) big.events.push({ t: 9 + i, name: 'enemy:destroyed', rel: [i * 90 - 200, 10, -700 - i * 100], kind: ['drone', 'fighter', 'gunship'][i % 3] });
  big.events.push({ t: 14.6, name: 'warp:request' }, { t: 17.0, name: 'warp:start' }, { t: 20.2, name: 'warp:arrived' }, { t: 54.4, name: 'landed', body: 1 }, { t: 40.0, name: 'player:hit', amount: 12 }, { t: 33, name: 'system:entered' });
  for (let i = 0; i < 1400; i++) big.events.push({ t: 0.2 + i * 0.041, name: 'ui:menu' });                       // noise: events with no sound must be ignored cheaply
  for (let t = 0; t <= 60; t += 1 / 30) { const d = t >= 32 && t < 39.5, low = t >= 39.5 && t < 54; big.curves.push({ t: +t.toFixed(4), throttle: d ? 0.4 : low ? 0.6 : 0.8, speed: d ? 6000 - (t - 32) * 700 : low ? 150 : 400, altitude: 0, atmo: d ? 0.4 : low ? 0.9 : 0, heat: d ? Math.sin(Math.PI * (t - 32) / 7.5) * 0.8 : 0 }); }
  const t1 = performance.now(); const bigR = await renderFilmAudio(big); const bigMs = Math.round(performance.now() - t1);
  const bst = analyse(bigR.left, bigR.right, 48000);
  window.__bigWav = bytesToBase64(encodeWav16(bigR.left, bigR.right, 48000, 7));                                   // for auditioning by a human (scratch script saves it)
  const cv2 = drawSpectrogram(bigR.left, bigR.right, 48000, 1200, big.shots.map((s) => ({ t: s.t0, label: s.id }))); cv2.id = 'spec60'; cv2.style.cssText = 'position:fixed;left:0;top:400px;z-index:5'; document.body.appendChild(cv2);
  out.scale = { seconds: 60, events: big.events.length, renderMs: bigMs, peak: bst.peak, rmsDb: bst.rmsDb, crestDb: bst.crestDb, clipped: bst.clippedSamples, spectrum: bst.spectrum.raw, aW: bst.spectrum.aWeighted, sub: bst.spectrum.subShare, stereo: bst.stereo, drops: bst.drops.left.count + bst.drops.right.count, perSecondDb: bst.perSecondDb, cinema: bigR.info.cinema, counts: bigR.info.counts };
  check('60 s film (1.4 k ignorable events + 90 combat events) renders in < 45 s', bigMs < 45000, bigMs);
  check('60 s film: peak <= 0.95, no clipping, no DC, no cut-off drops', bst.peak <= 0.9501 && bst.clippedSamples === 0 && Math.abs(+bst.dc.left) < 1e-3 && bst.drops.left.count + bst.drops.right.count === 0, { peak: bst.peak, clipped: bst.clippedSamples, dc: bst.dc, drops: bst.drops });
  check('60 s film: ends in silence (last 10 ms RMS < 1e-4)', +bst.endRms < 1e-4, bst.endRms);

  out.verdict = out.failed.length ? `FAILED: ${out.failed.join(', ')}` : 'ALL CHECKS PASSED';
  out.checks.push(out.verdict);
});
