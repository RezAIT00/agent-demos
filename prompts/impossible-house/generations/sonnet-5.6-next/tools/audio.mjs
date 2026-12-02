// Export renderAudio() to a 48 kHz 24-bit WAV:  node audio.mjs [out.wav] [--solo=name] [--fresh]
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith('--')) || path.join(ROOT, 'house.wav');
const solo = (args.find((a) => a.startsWith('--solo=')) || '').slice(7) || null;
const fresh = args.includes('--fresh');

export function writeWav24(file, interleaved, channels, rate) {
  const n = interleaved.length, data = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    let v = Math.round(Math.max(-1, Math.min(1, interleaved[i])) * 8388607);
    data.writeIntLE(v, i * 3, 3);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * channels * 3, 28); h.writeUInt16LE(channels * 3, 32); h.writeUInt16LE(24, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
}

const got = {};
const { srv, url } = await startServer((u, body) => { got[u] = body; });
const { browser, page, logs } = await launch({ width: 640, height: 360 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const t0 = Date.now();
const info = await page.evaluate(async ({ solo, fresh }) => {
  const a = await window.renderAudio({ solo, fresh });
  const inter = new Float32Array(a.length * 2);
  for (let i = 0; i < a.length; i++) { inter[i * 2] = a.left[i]; inter[i * 2 + 1] = a.right[i]; }
  await fetch('/pcm', { method: 'POST', body: inter.buffer });
  // determinism: two calls return the same samples
  const b = await window.renderAudio({ solo, fresh });
  let diff = 0; for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs(a.left[i] - b.left[i]), Math.abs(a.right[i] - b.right[i]));
  return { ...a.info, events: a.info.events, length: a.length, rate: a.sampleRate, secondCallMaxDiff: diff, crossings: window.camPath.crossings };
}, { solo, fresh });
const raw = got['/pcm'];
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
writeWav24(out, pcm, 2, 48000);
fs.writeFileSync(out.replace(/\.wav$/, '.f32'), raw);
fs.writeFileSync(out.replace(/\.wav$/, '.json'), JSON.stringify(info));
console.log('wrote', out, 'frames', info.length, 'lufs', info.lufs, 'pre', info.preLoudness, 'samplePeak', info.samplePeak, 'repeatDiff', info.secondCallMaxDiff, 'in', ((Date.now() - t0) / 1000).toFixed(1), 's');
const bad = logs.filter((l) => /\[error\]|pageerror/i.test(l) && !/404/.test(l)).slice(0, 8);
if (bad.length) console.log(bad.join('\n').slice(0, 3000));
await browser.close(); srv.close();
