// Determinism and seam check, at the capture settings (?render=1&ss=1.5).
//  - the same t gives the same pixels again, after other frames were drawn in between
//  - it also does so in a freshly loaded page (chunks are captured in separate browsers)
//  - renderAt(30) is identical to renderAt(0)
//  - frames around the seam change no faster than their neighbours
//  - renderAudio() twice gives the same samples
import { chromium } from 'playwright-core';
import { startServer, GPU_ARGS } from './server.mjs';

const { server, base } = await startServer(() => {});
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: GPU_ARGS });
const open = async () => {
  const page = await browser.newPage();
  page.setDefaultTimeout(240000);
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`${base}/ouroboros.html?render=1&ss=1.5`);
  await page.waitForFunction(() => window.ready !== undefined);
  await page.evaluate(() => window.ready);
  await page.evaluate(() => {
    const kept = new Map();
    window.__grab = (t, key) => {
      window.renderAt(t);
      const c = document.querySelector('canvas'), gl = c.getContext('webgl2');
      const px = new Uint8Array(c.width * c.height * 4);
      gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (key) kept.set(key, px);
      let h = 2166136261;
      for (let i = 0; i < px.length; i++) h = Math.imul(h ^ px[i], 16777619);
      return h >>> 0;
    };
    window.__diff = (a, b) => {
      const x = kept.get(a), y = kept.get(b);
      let sum = 0, max = 0, n = 0;
      for (let i = 0; i < x.length; i++) { if ((i & 3) === 3) continue; const d = Math.abs(x[i] - y[i]); sum += d; if (d > max) max = d; if (d) n++; }
      return { mean: sum / (x.length * 0.75), max, differing: n };
    };
  });
  return page;
};
try {
  const times = [0, 2.0, 5.3, 8.0, 14.5, 16.0, 23.5, 27.0, 1799 / 60];
  const a = await open();
  const first = [];
  for (const t of times) first.push(await a.evaluate(t => window.__grab(t, 'first_' + t), t));
  const again = [];
  for (const t of [...times].reverse()) again.unshift(await a.evaluate(t => window.__grab(t, 'again_' + t), t));
  const b = await open();
  const fresh = [];
  for (const t of times) fresh.push(await b.evaluate(t => window.__grab(t), t));
  times.forEach((t, i) => console.log(`t=${t.toFixed(4)}  first ${first[i]}  again ${again[i]}  new page ${fresh[i]}  ${first[i] === again[i] && first[i] === fresh[i] ? 'same' : 'DIFFERENT'}`));
  for (let i = 0; i < times.length; i++) if (first[i] !== again[i]) console.log('difference at', times[i], await a.evaluate(t => window.__diff('first_' + t, 'again_' + t), times[i]));

  const h30 = await a.evaluate(() => window.__grab(30, 's30'));
  const h0 = await a.evaluate(() => window.__grab(0, 's0'));
  console.log(`renderAt(30) ${h30}  renderAt(0) ${h0}  ${h30 === h0 ? 'identical' : 'DIFFERENT'}`, JSON.stringify(await a.evaluate(() => window.__diff('s30', 's0'))));

  const seq = [1794, 1795, 1796, 1797, 1798, 1799, 0, 1, 2, 3, 4, 5];
  for (const f of seq) await a.evaluate(f => window.__grab(f / 60, 'f' + f), f);
  const steps = [];
  for (let i = 1; i < seq.length; i++) {
    const d = await a.evaluate(([x, y]) => window.__diff('f' + x, 'f' + y), [seq[i - 1], seq[i]]);
    steps.push(`${seq[i - 1]}->${seq[i]}: ${d.mean.toFixed(3)}`);
  }
  console.log('mean change per frame across the seam:', steps.join('  '));

  const au = await a.evaluate(async () => {
    const hash = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return h >>> 0; };
    const [l, r] = await window.renderAudio();
    return [l.length, r.length, hash(l), hash(r)];
  });
  const au2 = await b.evaluate(async () => {
    const hash = f => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let h = 2166136261; for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return h >>> 0; };
    const [l, r] = await window.renderAudio();
    return [l.length, r.length, hash(l), hash(r)];
  });
  console.log('audio', au.join(' '), '| second page', au2.join(' '), au.join() === au2.join() ? 'same' : 'DIFFERENT');
} catch (e) { console.log('ERROR', e.message); }
finally { await browser.close(); server.close(); }
