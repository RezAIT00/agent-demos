// The delivered page, opened from disk with three.js from jsDelivr, against the delivered film.  node tools/compare.mjs [t,t,...]
// SHIFT=1 compares with the next frame instead, to see that the times line up.
// Every time is rendered twice, forwards and backwards through the list; both pictures have to be the same bytes, and close to the MP4's frame.
import { chromium } from 'playwright-core'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { ROOT } from './build.mjs';
const ts = (process.argv[2] || '0,4.5,8,12.5,16,20,25.5,30,33,36.5,39.9833333').split(',').map(Number), w = 1080, h = 1350, net = new Set();
const ctx = await chromium.launchPersistentContext(path.join(ROOT, '.work', 'edge-lead'), { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, viewport: { width: w, height: h }, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--force_high_performance_gpu'] });
try { const p = ctx.pages()[0] || await ctx.newPage(); p.on('request', r => { const u = r.url(); if (/^http/.test(u)) net.add(u); });
  await p.goto('file:///' + ROOT.replace(/\\/g, '/') + `/the-zipper.html?render=1&w=${w}&ss=1.5&subs=32`); await p.evaluate(() => window.ready);
  const shot = t => p.evaluate(async ([t, w, h]) => { await window.renderAt(t); const Z = window.Z, gl = Z.E.gl, b = new Uint8Array(w * h * 4); Z.E.r.setRenderTarget(null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.slice(f.result.indexOf(',') + 1)); f.readAsDataURL(new Blob([b])); }); }, [t, w, h]).then(s => Buffer.from(s, 'base64'));
  const A = []; for (const t of ts) A.push(await shot(t)); const B = []; for (const t of [...ts].reverse()) B.unshift(await shot(t));
  ts.forEach((t, i) => { const a = A[i], b = B[i]; let n = 0, mx = 0; for (let k = 0; k < a.length; k++) { const d = Math.abs(a[k] - b[k]); if (d) { n++; if (d > mx) mx = d; } }
    const f = Math.round(t * 60) + (+process.env.SHIFT || 0), m = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(Math.max(0, (f - .4) / 60)), '-i', path.join(ROOT, 'the-zipper.mp4'), '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 26 }).stdout;
    let s = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = ((h - 1 - y) * w + x) * 4, r = (y * w + x) * 3; s += Math.abs(a[q] - m[r]) + Math.abs(a[q + 1] - m[r + 1]) + Math.abs(a[q + 2] - m[r + 2]); }
    console.log(`t=${t}  twice: ${n} values differ, at most ${mx}   against the film: mean ${(s / (w * h * 3)).toFixed(2)} of 255`); });
  console.log('files from the net:', [...net].join(' ')); } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; } finally { await ctx.close(); }
