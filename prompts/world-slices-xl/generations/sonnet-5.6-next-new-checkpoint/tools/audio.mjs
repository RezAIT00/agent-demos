// The soundtrack. renderAudio() runs in the page (an OfflineAudioContext) in the installed
// Chrome; the samples come back to this script, which writes the WAV master. Muxing and
// checks need no browser.
//
//   node tools/audio.mjs render [--out audio/soundtrack.wav] [--page file.html] [--twice]
//                               [--stems folder]          also write each bus on its own
//   node tools/audio.mjs mux                              add the WAV to world-slices-xl.mp4
//   node tools/audio.mjs check                            loudness, streams, slices, spectrogram
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, renameSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { ROOT, startServer, launch, openPage } from './lib.mjs';

const SR = 48000, SECONDS = 100;
const VIDEO = join(ROOT, 'world-slices-xl.mp4');
const AUDIO = join(ROOT, 'audio');
const WAV = join(AUDIO, 'soundtrack.wav');

const args = process.argv.slice(2);
const command = args[0];
const option = (name, fallback = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };

// 24-bit PCM
function writeWav(file, channels) {
  const n = channels[0].length, bytes = n * 2 * 3;
  const b = Buffer.alloc(44 + bytes);
  b.write('RIFF', 0); b.writeUInt32LE(36 + bytes, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 6, 28);
  b.writeUInt16LE(6, 32); b.writeUInt16LE(24, 34); b.write('data', 36); b.writeUInt32LE(bytes, 40);
  let at = 44;
  for (let i = 0; i < n; i++) for (const c of channels) {
    b.writeIntLE(Math.max(-8388608, Math.min(8388607, Math.round(c[i] * 8388607))), at, 3);
    at += 3;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, b);
}

async function render() {
  const out = resolve(ROOT, option('--out', 'audio/soundtrack.wav'));
  const pageFile = option('--page');
  const stems = option('--stems');
  const received = [];
  const handler = (req, res) => {
    if (pageFile && req.url.startsWith('/dev.html')) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(readFileSync(pageFile));
      return true;
    }
    if (req.method !== 'POST' || !req.url.startsWith('/samples')) return false;
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks);
      received[+new URL(req.url, 'http://x').searchParams.get('c')] = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
      res.writeHead(200);
      res.end('ok');
    });
    return true;
  };
  const { server, url } = await startServer(handler);
  const { context, close } = await launch({ width: 960, height: 540 });
  try {
    const { page, errors } = await openPage(context, `${url}/${pageFile ? 'dev.html' : 'world-slices-xl.html'}?render=1`, { log: false });
    const run = async (only) => {
      const t0 = Date.now();
      const report = await page.evaluate(async (opts) => {
        const buffer = await window.renderAudio(opts);
        for (let c = 0; c < 2; c++) {
          const r = await fetch(`/samples?c=${c}`, { method: 'POST', body: buffer.getChannelData(c) });
          if (!r.ok) throw new Error('upload failed');
        }
        return { ...buffer.report, length: buffer.length, sampleRate: buffer.sampleRate, channels: buffer.numberOfChannels };
      }, only ? { only } : {});
      report.seconds = (Date.now() - t0) / 1000;
      const channels = [received[0], received[1]];
      report.hash = createHash('sha256').update(Buffer.from(channels[0].buffer)).update(Buffer.from(channels[1].buffer)).digest('hex').slice(0, 16);
      return { report, channels };
    };
    const first = await run(null);
    const r = first.report;
    console.log(`renderAudio: ${r.channels} ch, ${r.sampleRate} Hz, ${r.length} samples (${(r.length / r.sampleRate).toFixed(3)} s) in ${r.seconds.toFixed(1)} s (${r.timing})`);
    console.log(`  ${r.lufs.toFixed(2)} LUFS, true peak ${r.truePeak.toFixed(2)} dBTP (own meter), limiter at most ${r.limiterReduction.toFixed(1)} dB, master gain ${r.masterGain.toFixed(2)}, hash ${r.hash}`);
    if (args.includes('--twice')) {
      const again = await run(null);
      let worst = 0;
      for (let c = 0; c < 2; c++) for (let i = 0; i < first.channels[c].length; i++) worst = Math.max(worst, Math.abs(first.channels[c][i] - again.channels[c][i]));
      r.repeatHash = again.report.hash;
      r.repeatWorstDifference = worst;
      console.log(`  rendered again: hash ${again.report.hash}${again.report.hash === r.hash ? ' (bit-identical)' : `, largest difference ${worst.toExponential(2)}`}`);
    }
    writeWav(out, first.channels);
    writeFileSync(out.replace(/\.wav$/, '.json'), JSON.stringify(r, null, 1));
    console.log(`  wrote ${out}`);
    if (stems) {
      for (const bus of ['bed', 'src', 'fx', 'motion', 'score']) {
        const s = await run([bus]);
        writeWav(resolve(ROOT, stems, `${bus}.wav`), s.channels);
        writeFileSync(resolve(ROOT, stems, `${bus}.json`), JSON.stringify(s.report, null, 1));
        console.log(`  stem ${bus} (${s.report.seconds.toFixed(1)} s)`);
      }
    }
    const bad = errors.filter((e) => !/X4000|AudioContext/.test(e));
    if (bad.length) console.log('page problems:', bad.slice(0, 5));
  } finally {
    await close();
    server.close();
  }
}

const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_packets', '-show_entries', 'stream=index,codec_type,codec_name,profile,width,height,r_frame_rate,nb_read_packets,sample_rate,channels,bit_rate,duration:format=duration,size', '-of', 'json', file], { maxBuffer: 1 << 26 }).toString());
const videoHash = (file) => execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v:0', '-c', 'copy', '-f', 'md5', '-']).toString().trim();

function mux() {
  const before = videoHash(VIDEO);
  const out = VIDEO.replace(/\.mp4$/, '.muxed.mp4');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', VIDEO, '-i', WAV, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2', '-movflags', '+faststart', out], { stdio: 'inherit' });
  const after = videoHash(out);
  if (before !== after) throw new Error(`video stream changed: ${before} -> ${after}`);
  renameSync(out, VIDEO);
  console.log(`muxed. video stream ${before} (unchanged)`);
}

const decode = (file) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a:0', '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  const f = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const n = f.length / 2, l = new Float32Array(n), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { l[i] = f[i * 2]; r[i] = f[i * 2 + 1]; }
  return [l, r];
};

const ebur128 = (file) => {
  const text = spawnSync('ffmpeg', ['-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { maxBuffer: 1 << 26 }).stderr.toString();
  const summary = text.slice(text.lastIndexOf('Summary:'));
  const value = (re) => +(re.exec(summary) || [])[1];
  return { lufs: value(/I:\s+(-?[\d.]+) LUFS/), range: value(/LRA:\s+(-?[\d.]+) LU/), peak: value(/Peak:\s+(-?[\d.]+) dBFS/) };
};

// where a slice really starts, found by sliding its own waveform over the track
async function onset(mono, expected, variant) {
  const { CALLS } = await import(new URL('../src/audio/calls.js', import.meta.url));
  const [l, r] = CALLS.slice(variant);
  const N = 9600;
  const template = new Float64Array(N);
  for (let i = 0; i < N; i++) template[i] = (l[i] + r[i]) / 2;
  const diff = (x) => { const y = new Float64Array(x.length); for (let i = 1; i < x.length; i++) y[i] = x[i] - x[i - 1]; return y; };
  const t = diff(template);
  let norm = 0;
  for (let i = 0; i < N; i++) norm += t[i] * t[i];
  const from = Math.round((expected - 0.15) * SR), to = Math.round((expected + 0.15) * SR);
  const seg = diff(Float64Array.from(mono.subarray(from, to + N)));
  let best = 0, at = 0;
  for (let k = 0; k < to - from; k++) {
    let dot = 0, e = 0;
    for (let i = 0; i < N; i++) { dot += seg[k + i] * t[i]; e += seg[k + i] * seg[k + i]; }
    const score = dot / Math.sqrt(norm * e + 1e-20);
    if (score > best) { best = score; at = k; }
  }
  return { time: (from + at) / SR, score: best };
}

async function check() {
  // --wav checks a different master (without the video), for work in progress
  const alone = option('--wav');
  const wav = alone ? resolve(ROOT, alone) : WAV;
  const report = JSON.parse(readFileSync(wav.replace(/\.wav$/, '.json'), 'utf8'));
  const muxed = !alone && probe(VIDEO).streams.some((s) => s.codec_type === 'audio');
  const files = [['WAV master', wav], ...(muxed ? [['AAC in the MP4', VIDEO]] : [])];
  for (const [name, file] of files) {
    const e = ebur128(file);
    const [l, r] = decode(file);
    let peak = 0, dcl = 0, dcr = 0;
    for (let i = 0; i < l.length; i++) { peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); dcl += l[i]; dcr += r[i]; }
    let first = 0;
    while (first < l.length && Math.abs(l[first]) < 0.003 && Math.abs(r[first]) < 0.003) first++;
    console.log(`${name}: ${e.lufs} LUFS integrated, LRA ${e.range} LU, true peak ${e.peak} dBTP; sample peak ${(20 * Math.log10(peak)).toFixed(2)} dBFS; DC ${(dcl / l.length).toExponential(1)} / ${(dcr / l.length).toExponential(1)}; ${l.length} samples (${(l.length / SR).toFixed(3)} s); sound from ${(first / SR).toFixed(3)} s`);
  }
  const info = probe(muxed ? VIDEO : wav);
  for (const s of info.streams) {
    console.log(s.codec_type === 'video'
      ? `  video: ${s.codec_name} ${s.profile} ${s.width}x${s.height} ${s.r_frame_rate} fps, ${s.nb_read_packets} frames, ${(+s.duration).toFixed(6)} s`
      : `  audio: ${s.codec_name} ${s.profile || ''} ${s.sample_rate} Hz ${s.channels} ch ${(s.bit_rate / 1000).toFixed(0)} kb/s, ${(+s.duration).toFixed(6)} s`);
  }
  console.log(`  file: ${info.format.size} bytes, ${info.format.duration} s`);
  // loudness over time, one value per two seconds, from the WAV
  const [l, r] = decode(wav);
  const row = [];
  for (let k = 0; k < 50; k++) {
    let s = 0;
    for (let i = k * 2 * SR; i < (k + 1) * 2 * SR; i++) s += l[i] * l[i] + r[i] * r[i];
    row.push(`${k * 2}:${(10 * Math.log10(s / (4 * SR) + 1e-12)).toFixed(0)}`);
  }
  console.log('  RMS dBFS by 2 s window: ' + row.join(' '));
  // three slices well apart, against their frames
  const track = muxed ? decode(VIDEO) : [l, r];
  const mono = new Float32Array(track[0].length);
  for (let i = 0; i < mono.length; i++) mono[i] = (track[0][i] + track[1][i]) / 2;
  const strong = report.crossings.map((x, i) => ({ ...x, i })).filter((x) => x.gain > 0.8 && x.frame / 30 > 15 && x.frame / 30 < 93);
  const picks = (option('--slices') ? option('--slices').split(',').map((t) => strong.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a))) : [strong[0], strong[Math.floor(strong.length / 2)], strong[strong.length - 1]]);
  for (const x of picks) {
    const found = await onset(mono, x.frame / 30, x.i % 3);
    console.log(`  slice at frame ${x.frame} (${(x.frame / 30).toFixed(4)} s): onset found at ${found.time.toFixed(4)} s, off by ${((found.time - x.frame / 30) * 1000).toFixed(1)} ms, match ${found.score.toFixed(2)}`);
  }
  const png = join(dirname(wav), 'spectrogram.png');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wav, '-lavfi', 'showspectrumpic=s=2000x1000:legend=1:scale=log:fscale=log:color=intensity:drange=100', png]);
  console.log(`  spectrogram -> ${png}`);
}

if (command === 'render') await render();
else if (command === 'mux') mux();
else if (command === 'check') await check();
else console.log('usage: node tools/audio.mjs render|mux|check');
