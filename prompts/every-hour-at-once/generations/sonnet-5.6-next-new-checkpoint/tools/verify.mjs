// Check the page as it will ship: three.js really loads from the pinned CDN, the render interface
// exists, the same time always gives the same picture, and renderAudio() returns the score, which is
// written out as the WAV the film is muxed with.
//   node tools/verify.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { open, ROOT } from './browser.mjs';

const wav = path.join(ROOT, '.tmp', 'score.wav');
const parts = [];
const handler = (req, res) => {
  if (req.method !== 'POST' || !req.url.startsWith('/audio')) return false;
  req.on('data', (d) => parts.push(d));
  req.on('end', () => { fs.writeFileSync(wav, Buffer.concat(parts)); res.writeHead(200); res.end('ok'); });
  return true;
};

const cdnSeen = [];
async function session(label, cdn) {
  const { page, errors, close } = await open({ query: '?render=1&w=1920&h=1080&ss=1.5', width: 1920, height: 1080, profile: 'profile-verify-' + label, cdn, handler, quiet: true });
  page.on('response', (r) => { if (r.url().includes('jsdelivr')) cdnSeen.push(r.status() + ' ' + r.url()); });
  if (cdn) await page.reload({ waitUntil: 'load' });
  await page.evaluate(() => window.ready.then(() => 1));
  const grab = (t) => page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, t);
  const hash = (u) => crypto.createHash('sha1').update(u).digest('hex').slice(0, 12);
  const out = {};
  for (const t of [0, 46.5, 72.2]) out[t] = hash(await grab(t));
  const again = {};
  for (const t of [72.2, 0, 46.5]) again[t] = hash(await grab(t));
  const info = await page.evaluate(() => ({
    ready: typeof window.ready?.then, renderAt: typeof window.renderAt, renderAudio: typeof window.renderAudio,
    ui: !!document.getElementById('ui'), words: document.body.innerText.trim(),
    gpu: (() => { const gl = window.__app.pipeline.r.getContext(); return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })(),
  }));
  if (label === 'a') {
    await page.evaluate(async () => {
      const a = await window.renderAudio();
      const n = a.left.length, bytes = new ArrayBuffer(44 + n * 8), v = new DataView(bytes);
      const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      str(0, 'RIFF'); v.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 2, true); v.setUint32(24, a.sampleRate, true);
      v.setUint32(28, a.sampleRate * 8, true); v.setUint16(32, 8, true); v.setUint16(34, 32, true);
      str(36, 'data'); v.setUint32(40, n * 8, true);
      const f = new Float32Array(bytes, 44);
      for (let i = 0; i < n; i++) { f[i * 2] = a.left[i]; f[i * 2 + 1] = a.right[i]; }
      const res = await fetch('/audio', { method: 'POST', body: bytes });
      if (!res.ok) throw new Error('audio upload failed');
    });
  }
  const bad = errors.filter((e) => !/X3595|GPU stall/.test(e));
  await close();
  return { out, again, info, bad };
}

const a = await session('a', true);
console.log('cdn requests:', cdnSeen.slice(0, 6));
console.log('info:', a.info);
console.log('same session, same t:', JSON.stringify(a.out), JSON.stringify(a.again), Object.keys(a.out).every((k) => a.out[k] === a.again[k]) ? 'IDENTICAL' : 'DIFFERENT');
const b = await session('b', false);
console.log('fresh session:', JSON.stringify(b.out), Object.keys(a.out).every((k) => a.out[k] === b.out[k]) ? 'IDENTICAL' : 'DIFFERENT');
console.log('page errors:', [...a.bad, ...b.bad].slice(0, 5));
console.log('score written:', (fs.statSync(wav).size / 1e6).toFixed(1), 'MB');
