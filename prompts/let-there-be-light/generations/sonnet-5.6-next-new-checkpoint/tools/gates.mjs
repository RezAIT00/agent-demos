// Finds visible pops at pass gates. For every frame at which a layer of layersFor switches on or off, renders
// the frame on the "on" side with and without that layer and measures what the switch changes.
//   node tools/gates.mjs [subframes]
import { launch, ROOT } from './cdp.mjs';
import path from 'node:path';

const SUB = Number(process.argv[2] || 8);
const b = await launch({ echo: false });
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 300000);
  const edges = await b.evaluate(`(() => {
    window.__lf = layersFor;
    const out = [], skip = new Set(['cam', 'alt', 'world', 'bg', 'fft', 'env', 'shadow']);
    let prev = __lf(0);
    for (let f = 1; f < 3600; f++) {
      const L = __lf(f / 60);
      for (const k of Object.keys(L)) if (!skip.has(k) && !!L[k] !== !!prev[k]) out.push([k, f, L[k] ? 'on' : 'off']);
      prev = L;
    }
    return out;
  })()`, 240000);
  const grab = async t => Buffer.from(await b.evaluate(`window.captureYUV(${t}, ${SUB})`, 240000), 'base64');
  const force = k => b.evaluate(`layersFor = t => { const L = window.__lf(t); L['${k}'] = false;
    L.bg = L.galVol || L.web || L.nebBg; L.fft = L.ocean || L.curl || L.spray; L.env = L.ocean || L.curl || L.terrain;
    L.shadow = L.atmo || L.env || L.spray || L.spout || L.rain; return L; }; true`);
  console.log(`${edges.length} gate edges`);
  for (const [k, f, dir] of edges) {
    const at = dir === 'on' ? f : f - 1;
    await b.evaluate('layersFor = window.__lf; true');
    const a = await grab(at / 60);
    await force(k);
    const c = await grab(at / 60);
    let sum = 0, n = 0, max = 0;
    for (let i = 0; i < 1920 * 1080; i++) { const d = Math.abs(a[i] - c[i]); sum += d; if (d > 10) n++; if (d > max) max = d; }
    console.log(`${k.padEnd(8)} ${dir.padEnd(3)} at t=${(f / 60).toFixed(3)} (f${f}): changes ${n} pixels by >10 levels, mean ${(sum / 2073600).toFixed(3)}, max ${max}${n > 400 ? '   <-- VISIBLE' : ''}`);
  }
} finally { await b.close(); }
