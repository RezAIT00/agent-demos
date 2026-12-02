// The delivery render: soundtrack from renderAudio(), then 2700 frames from renderAt() piped into ffmpeg.
//   node render.mjs            full film -> ../orchestra.wav, ../orchestra.mp4
//   node render.mjs --audio    soundtrack only
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { launch, ROOT } from './browser.mjs';
import { writeWav24 } from './wav.mjs';

const audioOnly = process.argv.includes('--audio');
const W = 1920, H = 1080, FPS = 60, SECONDS = 45, FRAMES = FPS * SECONDS;
const WAV = path.join(ROOT, 'orchestra.wav');
const MP4 = path.join(ROOT, 'orchestra.mp4');
fs.mkdirSync(path.join(ROOT, 'qa'), { recursive: true });

let ffmpeg = null, received = 0, pcm = null;
const onPost = async (url, body) => {
  if (url.pathname === '/audio') { pcm = body; return; }
  if (url.pathname === '/frame') {
    const i = Number(url.searchParams.get('i'));
    if (i !== received) throw new Error(`frame ${i} arrived, expected ${received}`);
    if (body.length !== W * H * 4) throw new Error('bad frame size ' + body.length);
    received++;
    if (!ffmpeg.stdin.write(body)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
  }
};

const t0 = Date.now();
const app = await launch({ query: `capture=1&w=${W}&h=${H}&ss=1.5`, onPost });
const info = await app.page.evaluate(() => ({
  gpu: window.orchestra.gpu(), timing: window.orchestra.timing,
  matched: window.orchestra.verification.matched, notes: window.orchestra.SCORE.length,
  worstMs: window.orchestra.verification.worstMs, extra: window.orchestra.verification.extra.length,
}));
console.log('page ready in', app.loadMs, 'ms', JSON.stringify(info));
if (/swiftshader|llvmpipe|software/i.test(info.gpu)) throw new Error('software WebGL: ' + info.gpu);
const report = { ...info, loadMs: app.loadMs };

// ---- soundtrack: renderAudio() twice (cached result and a completely fresh synthesis) must be bit-identical
const audio = await app.page.evaluate(async () => {
  const hash = async (a, b) => {
    const joined = new Uint8Array(a.byteLength + b.byteLength);
    joined.set(new Uint8Array(a.buffer), 0); joined.set(new Uint8Array(b.buffer), a.byteLength);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', joined))).map((x) => x.toString(16).padStart(2, '0')).join('');
  };
  const t = performance.now();
  const a = await window.renderAudio();
  const ms = performance.now() - t;
  const fresh = await window.orchestra.renderSoundtrack();
  const h1 = await hash(a.left, a.right), h2 = await hash(fresh.L, fresh.R);
  const body = new Float32Array(a.length * 2);
  body.set(a.left, 0); body.set(a.right, a.length);
  await fetch('/audio', { method: 'POST', body: body.buffer });
  return { sampleRate: a.sampleRate, length: a.length, stats: a.stats, ms, h1, h2 };
});
const floats = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
writeWav24(WAV, floats.subarray(0, audio.length), floats.subarray(audio.length), audio.sampleRate);
console.log('audio', audio.length, 'samples @', audio.sampleRate, 'synth', Math.round(audio.ms), 'ms', JSON.stringify(audio.stats));

// ---- export the collision log of this very run for the checks and the score-vs-collision plot
const log = await app.page.evaluate(() => {
  const { machine, verification, elements, solver, SCORE } = window.orchestra;
  const hits = [];
  machine.events.forEach((e, i) => { if (e.type === 'hit' && e.tuned && e.t >= 0) hits.push({ i, t: e.t, key: elements[e.el].key, inst: elements[e.el].inst, freq: elements[e.el].freq, el: e.el, ball: e.ball, vn: e.vn, J: e.J, dur: e.dur, depth: e.depth, p: e.p, u: e.u, v: e.v }); });
  const counts = {};
  for (const e of machine.events) { const k = e.type + (e.type === 'clack' ? ':' + e.where : e.type === 'hit' ? ':' + (e.tuned ? 'tuned' : e.mat) : ''); counts[k] = (counts[k] || 0) + 1; }
  return {
    columns: 'time s, ball id, object, contact point m, impact speed m/s, impulse N s',
    hits,
    all: machine.events.filter((e) => e.t >= 0 && e.t < 45 && (e.type === 'hit' || e.type === 'ballball')).map((e) => [+e.t.toFixed(6), e.ball, e.obj || ('ball ' + e.other), e.p.map((x) => +x.toFixed(4)), +e.vn.toFixed(4), e.J !== undefined ? +e.J.toFixed(5) : null]),
    counts,
    score: SCORE.map((n) => ({ t: n.t, key: n.key, v: n.v, chain: n.chain || null })),
    rows: verification.rows.map((r) => ({ t: r.t, key: r.key, err: r.err, hit: r.ev ? r.ev.t : null })),
    extra: verification.extra.length,
    launches: solver.launches.length, trials: solver.trials, balls: machine.N, minHopper: machine.minHopper,
    stair: solver.stairResult.ok,
  };
});
fs.writeFileSync(path.join(ROOT, 'qa', 'collision_log.json'), JSON.stringify(log));
console.log('renderAudio determinism: fresh synthesis identical =', audio.h1 === audio.h2, audio.h1.slice(0, 16));
report.audio = audio;

if (!audioOnly) {
  // ---- renderAt determinism: same instants, visited in different orders, must hash identically
  const probe = [1.25, 18.1333, 25.1667, 37.5167, 12.4, 33.0, 42.5167];
  const hashes = async (order) => {
    const out = {};
    for (const t of order) {
      const px = await app.page.evaluate((time) => { window.renderAt(time); const c = document.getElementById('view'); return c.toDataURL('image/png'); }, t);
      out[t] = crypto.createHash('sha256').update(px).digest('hex').slice(0, 16);
    }
    return out;
  };
  const a = await hashes(probe);
  const b = await hashes([...probe].reverse());
  await app.page.evaluate(() => window.renderAt(44.9));
  const c = await hashes([probe[3], probe[0], probe[5], probe[1], probe[6], probe[2], probe[4]]);
  const same = probe.every((t) => a[t] === b[t] && a[t] === c[t]);
  console.log('renderAt determinism over', probe.length, 'instants x 3 orders: identical =', same, same ? '' : JSON.stringify({ a, b, c }));
  report.renderAtDeterministic = same;
  report.renderAtHashes = a;

  ffmpeg = spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-i', WAV,
    '-vf', 'vflip,scale=in_range=full:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
    '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1',
    '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-ac', '2',
    '-t', String(SECONDS), '-movflags', '+faststart', MP4,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((resolve, reject) => ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg exit ' + code)))));
  const start = Date.now();
  for (let f0 = 0; f0 < FRAMES; f0 += 60) {
    await app.page.evaluate(async ([from, to, fps]) => {
      for (let f = from; f < to; f++) {
        window.renderAt(f / fps);
        const px = window.orchestra.readPixels();
        const r = await fetch('/frame?i=' + f, { method: 'POST', body: px });
        if (!r.ok) throw new Error(await r.text());
      }
    }, [f0, Math.min(FRAMES, f0 + 60), FPS]);
    if (f0 % 300 === 0) console.log(`frame ${f0 + 60}/${FRAMES}  ${((Date.now() - start) / 1000).toFixed(0)} s`);
  }
  ffmpeg.stdin.end();
  await done;
  report.frames = received;
  report.captureSeconds = (Date.now() - start) / 1000;
  console.log('captured', received, 'frames in', report.captureSeconds.toFixed(1), 's');
}
report.pageErrors = app.errors.filter((e) => !/404/.test(e));
await app.close();
report.totalSeconds = (Date.now() - t0) / 1000;
fs.writeFileSync(path.join(ROOT, 'qa', 'render_report.json'), JSON.stringify(report, null, 2));
console.log('done in', report.totalSeconds.toFixed(1), 's; page errors:', report.pageErrors.length);
