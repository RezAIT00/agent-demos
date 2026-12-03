// Measures what nobody here can hear: loudness, peaks, clipping, gaps, clicks, A/V timing and cue alignment.
//   node audio/verify.mjs            (checks audio/army-ants.wav and army-ants-sound.mp4; writes audio/verify-report.json)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SR, FPS, SPF, LEN, Biquad, toDb } from './dsp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const WAV = path.join(HERE, 'army-ants.wav'), MP4 = path.join(ROOT, 'army-ants-sound.mp4'), SILENT = path.join(ROOT, 'army-ants.mp4');
const sheet = JSON.parse(fs.readFileSync(path.join(HERE, 'cue-sheet.json'), 'utf8'));
const tplBuf = fs.readFileSync(path.join(ROOT, 'work', 'hit-templates.f32'));
const templates = new Float32Array(tplBuf.buffer, tplBuf.byteOffset, tplBuf.length / 4);
const report = {};
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
const decode = file => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), n = all.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
  return { L, R, n };
};
const ebu = file => {
  const out = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr;
  const summary = out.slice(out.lastIndexOf('Summary:'));
  const grab = re => Number((summary.match(re) || [])[1]);
  return { integratedLUFS: grab(/I:\s+(-?[\d.]+) LUFS/), loudnessRangeLU: grab(/LRA:\s+(-?[\d.]+) LU/), truePeakDBTP: grab(/Peak:\s+(-?[\d.]+) dBFS/) };
};
const probe = file => JSON.parse(run('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=index,codec_type,codec_name,profile,width,height,r_frame_rate,pix_fmt,sample_rate,channels,duration,bit_rate,nb_frames,nb_read_packets,start_time:format=duration,size,bit_rate', '-of', 'json', file]).stdout);

// ---- files and loudness
report.wav = { ...ebu(WAV), probe: probe(WAV) };
report.mp4 = { ...ebu(MP4), probe: probe(MP4) };
const videoMd5 = f => run('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:v:0', '-c', 'copy', '-f', 'md5', '-']).stdout.trim();
report.picture = { silentOriginalSha256: sha(SILENT), originalVideoStreamMd5: videoMd5(SILENT), soundVideoStreamMd5: videoMd5(MP4) };
report.picture.videoStreamIdentical = report.picture.originalVideoStreamMd5 === report.picture.soundVideoStreamMd5;

// ---- clipping, gaps, clicks
const wav = decode(WAV), aac = decode(MP4);
const stats = a => {
  let clipped = 0, peak = 0;
  for (const ch of [a.L, a.R]) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v >= 0.999) clipped++; if (v > peak) peak = v; }
  return { samples: a.n, samplePeakDBFS: +toDb(peak).toFixed(2), clippedSamples: clipped };
};
report.wav.signal = stats(wav); report.mp4.signal = stats(aac);
{
  const win = Math.round(0.02 * SR), levels = [];
  for (let s = 0; s + win <= wav.n; s += win) { let e = 0; for (let i = s; i < s + win; i++) e += wav.L[i] ** 2 + wav.R[i] ** 2; levels.push({ t: s / SR, db: 10 * Math.log10(e / (2 * win) + 1e-12) }); }
  const body = levels.filter(l => l.t >= 0.1 && l.t < 23.7);
  const quiet = body.reduce((a, b) => (b.db < a.db ? b : a));
  report.gaps = { windowMs: 20, checked: '0.10-23.70 s', quietestDBFS: +quiet.db.toFixed(1), quietestAt: +quiet.t.toFixed(2), windowsBelowMinus50: body.filter(l => l.db < -50).length };
  report.fades = { firstSample: Math.max(Math.abs(wav.L[0]), Math.abs(wav.R[0])), lastSample: Math.max(Math.abs(wav.L[wav.n - 1]), Math.abs(wav.R[wav.n - 1])), first10msDBFS: +levels[0].db.toFixed(1), last20msDBFS: +levels[levels.length - 1].db.toFixed(1) };
}
{
  // a click is a sample-to-sample jump far outside what its surroundings do
  let worstStep = 0, worstAt = 0; const spikes = [];
  for (const ch of [wav.L, wav.R]) {
    const d = new Float32Array(wav.n); for (let i = 1; i < wav.n; i++) d[i] = ch[i] - ch[i - 1];
    let sum = 0; const half = 960;
    for (let i = 0; i < Math.min(wav.n, half); i++) sum += d[i] * d[i];
    for (let i = 0; i < wav.n; i++) {
      if (i + half < wav.n) sum += d[i + half] ** 2; if (i - half - 1 >= 0) sum -= d[i - half - 1] ** 2;
      const rms = Math.sqrt(Math.max(sum, 0) / (2 * half + 1)), a = Math.abs(d[i]);
      if (a > worstStep) { worstStep = a; worstAt = i / SR; }
      if (a > 0.25 && a > 14 * rms) spikes.push(+(i / SR).toFixed(4));
    }
  }
  const nearHit = t => sheet.some(s => s.bus !== 'bed' && t >= s.sample / SR - 0.002 && t <= s.sample / SR + 0.04);
  report.clicks = { largestSampleStep: +worstStep.toFixed(3), at: +worstAt.toFixed(3), isolatedSpikes: spikes.length, spikesAwayFromAnyCue: spikes.filter(t => !nearHit(t)).length, examples: spikes.slice(0, 8) };
  const edge = (a, i) => Math.max(Math.abs(a.L[i] - a.L[i - 1]), Math.abs(a.R[i] - a.R[i - 1]));
  report.clicks.stepAtHardCut = +edge(wav, 150 * SPF).toFixed(4);
}

// ---- A/V timing: where does the decoded AAC sit against the WAV it was made from?
const xlag = (a, b, from, len, maxLag) => {
  let best = -2, lag = 0;
  for (let k = -maxLag; k <= maxLag; k++) {
    let ab = 0, aa = 0, bb = 0;
    for (let i = from; i < from + len; i++) { const x = a.L[i] + a.R[i], y = (b.L[i + k] || 0) + (b.R[i + k] || 0); ab += x * y; aa += x * x; bb += y * y; }
    const c = ab / Math.sqrt(aa * bb + 1e-20); if (c > best) { best = c; lag = k; }
  }
  return { lagSamples: lag, correlation: +best.toFixed(4) };
};
report.avSync = [2, 6.4, 12, 18.1, 23.5].map(t => ({ atSeconds: t, ...xlag(wav, aac, Math.round(t * SR), 14400, 2400) }));
const startOf = (p, type) => Number(p.streams.find(s => s.codec_type === type).start_time);
report.avStartTimes = { video: startOf(report.mp4.probe, 'video'), audio: startOf(report.mp4.probe, 'audio') };

// ---- cue alignment. Two measurements per headline hit, each searching +-2 picture frames for its dry waveform:
//  isolated: (mix with hits) - (mix without hits), both rendered by synth.mjs: only the hits remain, nothing masks them
//  in the MP4: the same search in the decoded audio of the finished file, under everything else
const render = (file, ...flags) => {
  execFileSync(process.execPath, [path.join(HERE, 'synth.mjs'), '--premaster=' + file, ...flags], { stdio: ['ignore', 'ignore', 'inherit'] });
  const b = fs.readFileSync(file); fs.rmSync(file);
  return new Float32Array(b.buffer, b.byteOffset, LEN * 2);
};
const withHits = render(path.join(ROOT, 'work', 'pm-all.f32')), without = render(path.join(ROOT, 'work', 'pm-muted.f32'), '--mute-hits');
const only = new Float32Array(LEN); for (let i = 0; i < LEN; i++) only[i] = (withHits[i] - without[i] + withHits[LEN + i] - without[LEN + i]) / 2;
const prep = x => { const h = new Biquad('hp', 90, 0.707), out = new Float32Array(x.length); let last = 0; for (let i = 0; i < x.length; i++) { const v = h.p(x[i]); out[i] = v - 0.9 * last; last = v; } return out; }; // high-pass plus pre-emphasis sharpens attacks
const mono = new Float32Array(aac.n); for (let i = 0; i < aac.n; i++) mono[i] = (aac.L[i] + aac.R[i]) / 2;
const heard = prep(mono), isolated = prep(only);
const SEARCH = SPF * 2;
// Each template carries 20 ms of leading silence. Without it a ringing note correlates just as well with its own
// later cycles (an exponential decay is self-similar); with it, a late match must also explain the real onset.
const LEAD = 960;
const locate = (signal, tpl, tt, sample) => {
  let best = 0, lag = 0;
  for (let k = -SEARCH; k <= SEARCH; k++) {
    const from = sample + k - LEAD;
    let xy = 0, yy = 0;
    for (let i = 0; i < tpl.length; i++) { const y = signal[from + i] || 0; xy += tpl[i] * y; yy += y * y; }
    const c = xy / Math.sqrt(tt * yy + 1e-20); if (c > best) { best = c; lag = k; }
  }
  return { lag, r: +best.toFixed(3) };
};
const hits = sheet.filter(s => s.tplOffset !== undefined).map(s => {
  const dry = prep(Float32Array.from(templates.subarray(s.tplOffset, s.tplOffset + s.tplLength))).subarray(0, Math.min(s.tplLength, 4800));
  const tpl = new Float32Array(LEAD + dry.length); tpl.set(dry, LEAD);
  let tt = 0; for (const v of tpl) tt += v * v;
  return { frame: s.frame, label: s.label, isolated: locate(isolated, tpl, tt, s.sample), mp4: locate(heard, tpl, tt, s.sample) };
});
const summarise = key => {
  const found = hits.filter(h => h[key].r >= 0.2);
  return {
    located: found.length, within2ms: found.filter(h => Math.abs(h[key].lag) <= 96).length, withinOneFrame: found.filter(h => Math.abs(h[key].lag) < SPF).length,
    maxAbsLagSamples: Math.max(...found.map(h => Math.abs(h[key].lag))), exactSample: found.filter(h => h[key].lag === 0).length, within4samples: found.filter(h => Math.abs(h[key].lag) <= 4).length,
    notLocated: hits.filter(h => h[key].r < 0.2).map(h => `f${h.frame} ${h.label} (r=${h[key].r})`),
    moreThan2msOff: found.filter(h => Math.abs(h[key].lag) > 96).map(h => `f${h.frame} ${h.label}: ${h[key].lag} samples (r=${h[key].r})`),
  };
};
// The decisive test: render each hit ALONE through the whole chain, subtract the no-hit render, and find the first
// sample where that one sound appears (above 2 % of its own peak). It must fall inside its picture frame.
const renderAsync = (file, flag) => new Promise((ok, fail) => {
  const p = spawn(process.execPath, [path.join(HERE, 'synth.mjs'), '--premaster=' + file, flag], { stdio: ['ignore', 'ignore', 'inherit'] });
  p.on('close', code => {
    if (code !== 0) return fail(new Error('render failed: ' + flag));
    const b = fs.readFileSync(file); fs.rmSync(file); ok(new Float32Array(b.buffer, b.byteOffset, LEN * 2));
  });
});
const queue = sheet.filter(s => s.hit !== undefined), onsets = [];
const worker = async id => {
  for (let s = queue.shift(); s; s = queue.shift()) {
    const solo = await renderAsync(path.join(ROOT, 'work', `pm-solo-${id}.f32`), '--only-hit=' + s.hit);
    const from = Math.max(0, s.sample - SPF), to = Math.min(LEN, s.sample + 3 * SPF);
    let peak = 0; for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(solo[i] - without[i]), Math.abs(solo[LEN + i] - without[LEN + i]));
    let first = -1; for (let i = from; i < to; i++) if (Math.max(Math.abs(solo[i] - without[i]), Math.abs(solo[LEN + i] - without[LEN + i])) > 0.02 * peak) { first = i; break; }
    onsets.push({ frame: s.frame, label: s.label, onsetSample: first, expectedSample: s.sample, offsetSamples: first - s.sample, offsetMs: +((first - s.sample) / SR * 1000).toFixed(2), inItsFrame: first >= s.sample && first < s.sample + SPF });
  }
};
await Promise.all([0, 1, 2, 3].map(worker));
onsets.sort((a, b) => a.frame - b.frame);
const offs = onsets.map(o => o.offsetSamples).sort((a, b) => a - b);
report.alignment = {
  hitsOnSheet: hits.length,
  everyCueIsScheduledOnItsFrameBoundary: sheet.filter(s => s.bus !== 'bed').every(s => s.sample === s.frame * SPF),
  soloOnsets: { tested: onsets.length, insideTheirOwnFrame: onsets.filter(o => o.inItsFrame).length, medianOffsetMs: +(offs[offs.length >> 1] / 48).toFixed(3), latestOffsetMs: +(offs[offs.length - 1] / 48).toFixed(2), earliestOffsetSamples: offs[0], over2ms: onsets.filter(o => o.offsetSamples > 96).map(o => `f${o.frame} ${o.label}: +${o.offsetMs} ms`), outsideFrame: onsets.filter(o => !o.inItsFrame), onsets },
  searchAllHitsTogether: summarise('isolated'), searchInFinishedMp4: summarise('mp4'), hits,
};
fs.writeFileSync(path.join(HERE, 'verify-report.json'), JSON.stringify(report, null, 1));

const brief = { wav: { ...report.wav, probe: undefined }, mp4: { ...report.mp4, probe: undefined }, mp4Probe: report.mp4.probe, wavProbe: report.wav.probe.format, picture: report.picture, gaps: report.gaps, fades: report.fades, clicks: report.clicks, avSync: report.avSync, avStartTimes: report.avStartTimes, alignment: { ...report.alignment, hits: undefined, soloOnsets: { ...report.alignment.soloOnsets, onsets: undefined } } };
console.log(JSON.stringify(brief, null, 1));
