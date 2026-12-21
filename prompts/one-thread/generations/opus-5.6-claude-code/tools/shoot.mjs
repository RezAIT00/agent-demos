// node tools/shoot.mjs out.png t [json opts]   |  several: --multi '[{"t":0,"out":"a.png","o":{}}]'   query via Q=...
import { chromium } from 'playwright-core'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export async function open(q = '', port = 40000 + Math.floor(Math.random() * 9000)) {
  const sv = http.createServer((a, b) => { const f = path.join(root, decodeURIComponent(a.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { b.writeHead(404); return b.end(); } b.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(b); }); await new Promise(r => sv.listen(port, '127.0.0.1', r));
  const ctx = await chromium.launchPersistentContext(path.join(root, 'tools', '.profile-' + port), { executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--no-first-run'], viewport: { width: 1100, height: 1380 } });
  const pg = ctx.pages()[0] || await ctx.newPage(); pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning' || process.env.V) console.log('[' + m.type() + ']', m.text().slice(0, 1500)); }); pg.on('pageerror', e => { console.log('[pageerror]', e.message); if (!pg.up) process.exit(2); });
  await pg.goto(`http://127.0.0.1:${port}/one-thread.html?render=1&${q}`); await pg.waitForFunction('window.ready||window.failed', null, { timeout: 240000 }); pg.up = 1; const bad = await pg.evaluate('window.failed'); if (bad) { console.log('FAILED', bad.slice(0, 3000)); await ctx.close(); sv.close(); process.exit(1); }
  return { pg, close: async () => { await ctx.close(); sv.close(); fs.rmSync(path.join(root, 'tools', '.profile-' + port), { recursive: true, force: true }); } };
}
export async function shot(pg, t, o, out) { const t0 = Date.now(); const b = await pg.evaluate(([t, o]) => { renderAt(t, o); return document.getElementById('c').toDataURL('image/png'); }, [t, o]); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, Buffer.from(b.split(',')[1], 'base64')); console.log(out, 't=' + t, Date.now() - t0 + 'ms'); }
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2); const x = await open(process.env.Q || ''); console.log(JSON.stringify(await x.pg.evaluate('info()')));
  const jobs = a[0] === '--multi' ? JSON.parse(a[1]) : [{ out: a[0], t: +a[1], o: a[2] ? JSON.parse(a[2]) : {} }]; for (const j of jobs) await shot(x.pg, j.t, j.o || {}, j.out); await x.close();
}
