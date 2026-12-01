// Measures the soundtrack: loudness and true peak (ffmpeg's EBU R128 meter, independent of the page's own),
// clipping, clicks, DC offset, silence, a spectrogram image for the whole piece and for every section,
// and whether each timed event is heard when the picture shows it.
//   node tools/audiocheck.mjs [castle.wav]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { launch } from './browser.mjs';
import { startServer, ROOT } from './server.mjs';
import { build } from './build.mjs';

const OUT = path.join(ROOT, 'tests', 'audio');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(ROOT, 'work'), { recursive: true });
const wav = path.resolve(ROOT, process.argv[2] || 'castle.wav');
const SR = 48000;
const lines = [];
const log = (s = '') => { console.log(s); lines.push(s); };
const db = (v) => 20 * Math.log10(v + 1e-12);

function decode(file) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), 'pipe:1'], { maxBuffer: 1 << 28 });
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const n = all.length / 2, l = new Float32Array(n), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { l[i] = all[2 * i]; r[i] = all[2 * i + 1]; }
  return [l, r];
}
const meter = (file) => {
  const err = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1 << 26 }).stderr.toString();
  const s = err.slice(err.lastIndexOf('Summary:'));
  return { lufs: +/I:\s+(-?[\d.]+) LUFS/.exec(s)[1], lra: +/LRA:\s+(-?[\d.]+) LU/.exec(s)[1], truePeak: +/Peak:\s+(-?[\d.]+) dBFS/.exec(s)[1] };
};

const SECTIONS = [['1_sun_and_mist', 0, 8], ['2_causeway', 8, 10], ['3_ward', 18, 10], ['4_cathedral', 28, 12], ['5_storm', 40, 10], ['6_beacon', 50, 10]];

log(`file: ${path.basename(wav)}`);
const m = meter(wav);
log(`ebur128: integrated ${m.lufs} LUFS, loudness range ${m.lra} LU, true peak ${m.truePeak} dBTP`);
const [L, R] = decode(wav);
log(`samples per channel: ${L.length} (${(L.length / SR).toFixed(4)} s)`);
let peak = 0, full = 0, dcL = 0, dcR = 0;
for (let i = 0; i < L.length; i++) {
  const a = Math.abs(L[i]), b = Math.abs(R[i]);
  peak = Math.max(peak, a, b);
  if (a >= 0.999) full++;
  if (b >= 0.999) full++;
  dcL += L[i]; dcR += R[i];
}
log(`sample peak ${db(peak).toFixed(2)} dBFS; samples at full scale: ${full}`);
log(`DC offset: left ${(dcL / L.length).toExponential(2)}, right ${(dcR / R.length).toExponential(2)}`);

// a click is a jump between two samples that dwarfs the jumps on both sides of it
const clicks = [];
for (const [name, c] of [['L', L], ['R', R]]) {
  const d = new Float32Array(c.length);
  for (let i = 1; i < c.length; i++) d[i] = c[i] - c[i - 1];
  const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
  for (let i = 130; i < c.length - 130; i++) {
    const v = Math.abs(d[i]);
    if (v < 0.04) continue;
    const side = Math.max(rms(i - 128, i - 2), rms(i + 3, i + 129));
    if (v > 9 * side) { clicks.push({ ch: name, t: i / SR, jump: v, ratio: v / (side + 1e-9) }); i += 480; }
  }
}
log(`isolated sample jumps (click candidates): ${clicks.length}${clicks.length ? ' at ' + clicks.slice(0, 12).map((k) => `${k.t.toFixed(3)}s ${k.ch} x${k.ratio.toFixed(0)}`).join(', ') : ''}`);
const quiet = [];
for (let s = 0; s + 4800 <= L.length; s += 4800) {
  let sum = 0;
  for (let i = s; i < s + 4800; i++) sum += L[i] * L[i] + R[i] * R[i];
  const v = db(Math.sqrt(sum / 9600));
  if (v < -55) quiet.push(`${(s / SR).toFixed(1)}s ${v.toFixed(0)}dB`);
}
log(`100 ms windows below -55 dBFS: ${quiet.length ? quiet.join(', ') : 'none'}`);

log('');
log('section            RMS dBFS   peak dBFS   L/R balance dB   spectrogram');
const spectrogram = (file, from, len, out, size = '1500x560') => execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(from), '-t', String(len), '-i', file,
  '-lavfi', `showspectrumpic=s=${size}:mode=combined:color=magma:scale=log:fscale=log:start=25:stop=18000:legend=1:drange=100`, '-frames:v', '1', out]);
for (const [name, from, len] of SECTIONS) {
  let s = 0, sl = 0, sr = 0, p = 0;
  for (let i = from * SR; i < (from + len) * SR; i++) { s += L[i] * L[i] + R[i] * R[i]; sl += L[i] * L[i]; sr += R[i] * R[i]; p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); }
  const img = path.join(OUT, `spectrogram_${name}.png`);
  spectrogram(wav, from, len, img);
  log(`${name.padEnd(18)} ${db(Math.sqrt(s / (2 * len * SR))).toFixed(1).padStart(8)} ${db(p).toFixed(1).padStart(11)} ${(10 * Math.log10(sl / sr)).toFixed(1).padStart(16)}   ${path.relative(ROOT, img).replaceAll('\\', '/')}`);
}
spectrogram(wav, 0, 60, path.join(OUT, 'spectrogram_whole.png'), '1800x640');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-lavfi', 'showwavespic=s=1800x360:split_channels=1:colors=0xd8a45a|0x7fa6c9', '-frames:v', '1', path.join(OUT, 'waveform.png')]);

// ---------- event timing: render the effects bus alone and find where each sound actually begins
const { server, base } = await startServer({
  '/stem': (body, q) => fs.writeFileSync(path.join(ROOT, 'work', `stem_${q.get('name')}.f32`), body),
});
build({ quiet: true });
const { browser, page } = await launch({ width: 640, height: 360 });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.goto(`${base}/castle.html?quality=low`);
await page.waitForFunction(() => window.__ready && window.__vm, null, { timeout: 300000 });
const info = await page.evaluate(async () => {
  const events = [];
  const send = async (name, a) => {
    const [l, r] = a.channelData, out = new Float32Array(l.length * 2);
    for (let i = 0; i < l.length; i++) { out[2 * i] = l[i]; out[2 * i + 1] = r[i]; }
    await fetch('/stem?name=' + name, { method: 'POST', body: out.buffer });
  };
  await send('sfx', await window.__vm.stem({ solo: 'sfx', events }));
  const out = Object.assign({ events }, window.__vm.filmInfo());
  const E = out.FILM_EVENTS;
  const near = (re, t, tol = 0.2) => events.filter((e) => re.test(e.name) && Math.abs(e.when - t) < tol).sort((a, b) => Math.abs(a.when - t) - Math.abs(b.when - t))[0];
  const wanted = [
    ['drawbridge pawl', /^clank 2/, E.drawbridge[0], 1.15], ['portcullis stop clank', /^clank 2/, E.portcullis[1] - 0.03, 1], ['drawbridge landing', /^boom/, E.drawbridge[1] - 0.05, 1],
    ['candle 1 catching', /^whoosh 0/, out.candles[0], 1.15], ['crypt stone', /^boom/, E.crypt[0], 1.3], ['beacon boom', /^boom/, E.beacon + 0.05, 0.75],
    ...out.strikes.map((s, i) => [`thunder ${i + 1} arrival`, /^thunder [01]/, s.t + s.dist / 343, 1]),
  ];
  out.templates = wanted.map(([label, re, t, rate]) => { const e = near(re, t); return e && e.when < 59.7 ? { label, when: e.when, expected: t, name: e.name, data: window.__vm.voiceHead(e.name, rate) } : null; }).filter(Boolean);
  return out;
}).catch((e) => ({ error: String(e) }));
await browser.close(); server.close();
if (info.error) { log('stem render failed: ' + info.error); process.exit(1); }

const rawStem = fs.readFileSync(path.join(ROOT, 'work', 'stem_sfx.f32'));
const stem = new Float32Array(rawStem.buffer, rawStem.byteOffset, rawStem.byteLength / 4);
const stemWav = path.join(ROOT, 'work', 'stem_sfx.wav');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', path.join(ROOT, 'work', 'stem_sfx.f32'), stemWav]);
spectrogram(stemWav, 0, 60, path.join(OUT, 'spectrogram_effects_only.png'), '1800x640');
const WIN = 480; // 10 ms
const env = [];
for (let s = 0; s + WIN <= stem.length / 2; s += WIN) { let v = 0; for (let i = s; i < s + WIN; i++) v += stem[2 * i] ** 2 + stem[2 * i + 1] ** 2; env.push(db(Math.sqrt(v / (2 * WIN)))); }
// onset: the first 10 ms window that stands clearly above the third of a second before the expected moment
function onset(t) {
  const i0 = Math.round(t * 100);
  const before = env.slice(Math.max(0, i0 - 35), Math.max(1, i0 - 6)).sort((a, b) => a - b);
  const floor = before[Math.floor(before.length * 0.9)] ?? -120;
  for (let i = i0 - 6; i < i0 + 80 && i < env.length; i++) if (env[i] > Math.max(floor + 4, -52)) return { at: i / 100, floor, level: Math.max(...env.slice(i, i + 25)) };
  return null;
}
const E = info.FILM_EVENTS;
const rows = [
  ['drawbridge chains start', E.drawbridge[0], 'picture: the bridge begins to fall'],
  ['drawbridge lands', E.drawbridge[1] - 0.05, 'picture: the bridge meets the pier'],
  ['portcullis starts', E.portcullis[0], 'picture: the grate begins to rise'],
  ['portcullis stops', E.portcullis[1] - 0.03, 'picture: the grate stops'],
  ['first crows burst', E.crowsA + info.crowDelay[0], 'picture: the first bird leaves its perch'],
  ['second crows burst', E.crowsB + info.crowDelay[1], 'picture: the first graveyard bird leaves its perch'],
  ['cathedral bell', E.bell, 'picture: ward, looking to the chapel'],
  ['first candelabrum', info.candles[0], 'picture: first flame appears'],
  ['crypt stone starts', E.crypt[0], 'picture: the altar slides'],
  ['crypt stone stops', E.crypt[1] - 0.06, 'picture: the altar stops'],
  ['beacon catches', E.beacon, 'picture: the brazier flares'],
];
info.strikes.forEach((s, i) => rows.push([`thunder ${i + 1} (${s.dist.toFixed(0)} m, flash ${s.t.toFixed(2)}s)`, s.t + s.dist / 343, `distance / 343 m/s = ${(s.dist / 343).toFixed(2)} s after the flash`]));
log('');
log('event timing, measured on a render of the effects bus alone');
log('event                                      expected   heard    error    level');
let late = 0, found = 0;
for (const [name, t, note] of rows) {
  if (t > 59.7) { log(`${name.padEnd(42)} ${t.toFixed(2).padStart(7)}s   after the end of the film`); continue; }
  const o = onset(t);
  if (!o) { log(`${name.padEnd(42)} ${t.toFixed(2).padStart(7)}s   not separable from what is already sounding (${note})`); continue; }
  found++;
  const err = (o.at - t) * 1000;
  if (Math.abs(err) > 80) late++;
  log(`${name.padEnd(42)} ${t.toFixed(2).padStart(7)}s ${o.at.toFixed(2).padStart(7)}s ${(err >= 0 ? '+' : '') + err.toFixed(0)} ms  ${o.level.toFixed(0)} dB (before ${o.floor.toFixed(0)})`);
}
log(`onsets found ${found}; later than 80 ms by this energy measure: ${late} (it lags where an earlier sound's tail holds the level up; see the waveform match below)`);
log('');
// where, to the sample, does each key sound sit in the mix? match its own waveform against the effects render
log('waveform match: each key sound searched for within 0.4 s of its cue in the effects render');
log('sound                         picture      cue    found   found-picture   match');
const mono = new Float32Array(stem.length / 2);
for (let i = 1; i < mono.length; i++) mono[i] = stem[2 * i] - stem[2 * i - 2];
for (const t of info.templates) {
  // the first 120 ms of the source; HRTF and distance filtering leave its timing within a few milliseconds
  const raw = Float32Array.from(t.data), tpl = raw.map((v, i) => v - (i ? raw[i - 1] : 0));
  const dec = 1, tl = Math.floor(tpl.length / dec);
  let best = -2, bestAt = 0, e0 = 0;
  for (let i = 0; i < tl; i++) e0 += tpl[i * dec] ** 2;
  for (let lag = Math.round((t.when - 0.4) * SR); lag < Math.round((t.when + 0.4) * SR); lag++) {
    if (lag < 0 || lag + tpl.length >= mono.length) continue;
    let xy = 0, yy = 0;
    for (let i = 0; i < tl; i++) { const y = mono[lag + i * dec]; xy += tpl[i * dec] * y; yy += y * y; }
    const r = Math.abs(xy) / Math.sqrt(e0 * yy + 1e-20);
    if (r > best) { best = r; bestAt = lag; }
  }
  const off = (bestAt / SR - t.expected) * 1000;
  if (best < 0.4) { log(`${t.label.padEnd(28)} ${t.expected.toFixed(3).padStart(8)} ${t.when.toFixed(3).padStart(8)}        -   masked or soft attack: no reliable match (r=${best.toFixed(2)})`); continue; }
  log(`${t.label.padEnd(28)} ${t.expected.toFixed(3).padStart(8)} ${t.when.toFixed(3).padStart(8)} ${(bestAt / SR).toFixed(3).padStart(8)} ${((off >= 0 ? '+' : '') + off.toFixed(1)).padStart(10)} ms    r=${best.toFixed(2)}`);
}
log('');
log('picture side: flash first visible at ' + info.strikes.map((s) => (s.flash === null ? '-' : s.flash.toFixed(2))).join(', '));
log('scheduled sounds by name: ' + Object.entries(info.events.reduce((a, e) => { const k = e.name.split(' ')[0]; a[k] = (a[k] || 0) + 1; return a; }, {})).map(([k, v]) => `${k} ${v}`).join(', '));
fs.writeFileSync(path.join(OUT, 'report.txt'), lines.join('\n') + '\n');
fs.writeFileSync(path.join(OUT, 'events.json'), JSON.stringify(info, null, 1));
