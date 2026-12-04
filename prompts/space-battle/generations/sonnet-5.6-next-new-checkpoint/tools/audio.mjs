// Render the soundtrack through window.renderAudio() in the built page and
// write it as a 48 kHz stereo 24-bit WAV.
// node tools/audio.mjs [--out battle.wav] [--check-determinism] [--no-build]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { startServer, launch, openPage, root } from './lib.mjs';

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const out = path.resolve(root, outIdx >= 0 ? args[outIdx + 1] : 'battle.wav');
const check = args.includes('--check-determinism');
if (!args.includes('--no-build')) execSync('node tools/build.mjs', { cwd: root, stdio: 'inherit' });

export function writeWav24(file, pcm /* interleaved Float32 */, sr = 48000) {
  const n = pcm.length;
  const data = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-8388608, Math.min(8388607, Math.round(pcm[i] * 8388607)));
    data.writeIntLE(v, i * 3, 3);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 6, 28); h.writeUInt16LE(6, 32); h.writeUInt16LE(24, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

let pcm = null;
const srv = await startServer((url, body) => {
  pcm = new Float32Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
});
const { browser, page } = await launch();
try {
  await openPage(page, srv.url + '/battle.html');
  const run = (opts) => page.evaluate(async (opts) => {
    const t0 = performance.now();
    const a = opts ? await window.__sound.render(window.__app.battle, opts) : await window.renderAudio();
    const inter = new Float32Array(a.left.length * 2);
    for (let i = 0; i < a.left.length; i++) { inter[2 * i] = a.left[i]; inter[2 * i + 1] = a.right[i]; }
    await fetch('/pcm', { method: 'POST', body: inter });
    return { ms: performance.now() - t0, sr: a.sampleRate, frames: a.left.length, stats: window.__sound.stats };
  }, opts || null);
  const info = await run();
  fs.mkdirSync(path.join(root, 'work', 'audio'), { recursive: true });
  fs.writeFileSync(path.join(root, 'work', 'audio_marks.json'), JSON.stringify(info.stats.marks, null, 1));
  const { marks, ...stats } = info.stats;
  console.log(JSON.stringify({ ms: info.ms, sr: info.sr, frames: info.frames, ...stats }), marks.length, 'sync marks');
  const hash = (x) => crypto.createHash('sha256').update(Buffer.from(x.buffer)).digest('hex');
  const first = hash(pcm);
  writeWav24(out, pcm);
  console.log('wrote', path.basename(out), 'sha256(float)', first.slice(0, 16));
  // effects without the score, for the sync measurement
  await run({ noScore: true });
  writeWav24(path.join(root, 'work', 'audio', 'effects_only.wav'), pcm);
  if (check) {
    await page.evaluate(() => window.__sound.reset());
    await run();
    const second = hash(pcm);
    console.log('second synthesis sha256', second.slice(0, 16), second === first ? 'IDENTICAL' : 'DIFFERENT');
  }
} finally {
  await browser.close();
  srv.close();
}
