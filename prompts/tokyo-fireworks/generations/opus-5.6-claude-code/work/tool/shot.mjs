// node shot.mjs out_prefix "t1,t2,..." [ss] [cam json]
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.resolve('../..'); const [, , out, ts, ss = '2', camj] = process.argv; const port = 41000 + Math.floor(Math.random() * 8000);
const srv = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': p.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(p).pipe(r); }).listen(port, '127.0.0.1');
const b = await chromium.launchPersistentContext(path.resolve('./profile_shot'), { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog'] });
const p = await b.newPage(); p.on('console', m => { const s = m.text(); if (!/DevTools|favicon/.test(s)) console.log('[' + m.type() + ']', s.slice(0, 1800)); }); p.on('pageerror', e => console.log('PAGEERR', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
await p.goto(`http://127.0.0.1:${port}/tokyo-fireworks.html?render=1&ss=${ss}`); try { await p.waitForFunction('window.ready===true', null, { timeout: 90000 }); } catch (e) { console.log('not ready'); await b.close(); srv.close(); process.exit(1); }
console.log(await p.evaluate(() => gpuName()));
if (process.env.EV) console.log('eval', await p.evaluate(process.env.EV));
const cams = camj ? JSON.parse(camj) : null; let i = 0;
for (const t of ts.split(',').map(Number)) for (const c of cams || [null]) { const r = await p.evaluate(({ t, c }) => { const a = performance.now(); if (c) __cam(...c, t); else renderAt(t); if (window.__MIR) __mir(); const cv = document.getElementById('c'); const u = cv.toDataURL('image/png'); return { u, ms: performance.now() - a, info: __info() }; }, { t, c }); fs.writeFileSync(`${out}_${c ? 'c' + (i++) : 't' + t.toFixed(2)}.png`, Buffer.from(r.u.split(',')[1], 'base64')); console.log(t, r.ms.toFixed(0) + 'ms', JSON.stringify(r.info)); }
await b.close(); srv.close(); process.exit(0);
