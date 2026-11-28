// WP-F3 verification: drive the REAL game build through the integrated 'dogfight' scenario (hud=0), start the dogfight director, step frames, grab shots/f3_dogfight_*.png
// and print director metrics (cuts, kills, clearance to ships, FOV range, camera jumps).
//   node src/player/f3_grab.mjs [--page f_ascendant] [--frames 1500] [--seed 5] [--dseed 7] [--max 8] [--w 1280 --h 720] [--opts '{"cutEvery":[2.2,4]}'] [--prefix f3_dogfight]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
const o = { page: 'f_ascendant', frames: 1500, seed: 5, dseed: 7, max: 8, w: 1280, h: 720, opts: '{}', prefix: 'f3_dogfight', chunk: 6 };
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const k = a.slice(2); const v = argv[++i]; o[k] = typeof o[k] === 'number' ? +v : v; } }

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.wasm': 'application/wasm', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'); const p = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
  if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end('nf'); } res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = process.env.ASC_BROWSER || ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => fs.existsSync(p));
const gpuFile = path.join(ROOT, '_orchestration', 'gpu_args.txt');
const gpuArgs = fs.existsSync(gpuFile) ? fs.readFileSync(gpuFile, 'utf8').trim().split(/\s+/).filter(Boolean) : [];
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--force-device-scale-factor=1'] });
let code = 0;
try {
  const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await page.goto(`http://127.0.0.1:${port}/${o.page}.html?scenario=dogfight&seed=${o.dseed}&hud=0&frames=0&fresh=1&mute=1&w=${o.w}&h=${o.h}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 200 });
  fs.mkdirSync(path.join(ROOT, 'shots'), { recursive: true });
  console.log('state at ready:', JSON.stringify(await page.evaluate(() => { const e = window.engine, c = e.combat; return { time: +e.time.toFixed(2), frame: e.frame, combat: !!c, demo: !!(c && c.demoPilot && c.demoPilot.enabled), enemies: c ? c.enemies.filter((x) => !x.dead).length : -1, kills: c ? c.kills : -1, mode: e.player.ship.mode, errors: (window.__errors || []).slice(0, 3).map((x) => String(x).slice(0, 140)), health: window.__modules && window.__modules.health }; })));
  // the integrated 'dogfight' scenario normally leaves demoPilot flying; if it did not (scenario error), replicate its body with the public scenario API
  const ok = await page.evaluate(() => !!(window.engine.combat && window.engine.combat.demoPilot && window.engine.combat.demoPilot.enabled));
  if (!ok) {
    console.log('note: dogfight scenario did not start the demo pilot -> fallback: scenario(combat) + demoPilot.enable + 360 frames');
    await page.evaluate(async (dseed) => { const g = window.__game, e = window.engine; await g.scenario('combat', { settle: 20 }); e.combat.demoPilot.enable({ seed: dseed, autoSpawn: true, difficulty: 0.45, protect: true, boost: true, fire2: true }); await g.step(360, 1 / 60); }, o.dseed);
  }
  // start the director + instrumentation
  await page.evaluate(({ seed, opts }) => {
    const e = window.engine, p = e.player, rig = p.camera;
    window.__f3 = { log: [], kills: 0, minClear: 1e9, minAlt: 1e9, fovMin: 1e9, fovMax: 0, maxJump: 0, prevRel: null, prevShot: '', cuts: [] };
    e.on('enemy:destroyed', () => { window.__f3.kills++; });
    rig.shot('dogfight', Object.assign({ seed }, JSON.parse(opts)));
    e.addSystem({ order: 99, update() {
      const F = window.__f3, c = e.combat, P = p.ship, d = rig.director; if (!d) return;
      const L = (p.model && p.model.length) || 26;
      let minC = 1e9;
      if (c && c.enemies) for (const en of c.enemies) { if (en.dead) continue; const dd = en.pos.distanceTo(rig.pos) - (en.radius || 10); if (dd < minC) minC = dd; }
      minC = Math.min(minC, P.pos.distanceTo(rig.pos) - ((p.model && p.model.radius) || 13));
      F.minClear = Math.min(F.minClear, minC);
      F.fovMin = Math.min(F.fovMin, rig.fov); F.fovMax = Math.max(F.fovMax, rig.fov);
      const rel = rig.pos.clone().sub(P.pos);
      if (F.prevRel && d.shot === F.prevShot) { const j = rel.distanceTo(F.prevRel); F.maxJump = Math.max(F.maxJump, j); if (j > 70) (F.jumps = F.jumps || []).push([+e.time.toFixed(2), d.shot, +j.toFixed(0), +d.blend.toFixed(2)]); }
      F.prevRel = rel; if (d.shot !== F.prevShot) { F.cuts.push([+e.time.toFixed(2), d.shot, +d.blend.toFixed(2)]); } F.prevShot = d.shot;
    } });
  }, { seed: o.seed, opts: o.opts });
  const seen = new Set(); const grabs = []; let killGrabs = 0; let f = 0;
  while (f < o.frames && grabs.length < o.max) {
    await page.evaluate(async (n) => { await window.__game.step(n, 1 / 60); }, o.chunk); f += o.chunk;
    const st = await page.evaluate(() => { const r = window.engine.player.camera; const d = r.director; return d ? { shot: d.shot, t: d.t, kills: d.kills, blend: d.blend, fov: r.fov, slow: r.slowmo } : null; });
    if (!st) continue;
    const want = (st.shot === 'kill' ? (killGrabs < 2 && !seen.has('kill' + st.kills)) : !seen.has(st.shot)) && st.blend >= 0.55 || (st.shot === 'kill' && killGrabs < 2 && !seen.has('kill' + st.kills));
    if (want) {
      // a few frames in, so the blend / punch has settled a little (flythrough: until the ship is passing)
      const extra = st.shot === 'flythrough' ? 24 : st.shot === 'kill' ? 8 : 14;
      await page.evaluate(async (n) => { await window.__game.step(n, 1 / 60); }, extra); f += extra;
      const st2 = await page.evaluate(() => { const r = window.engine.player.camera; return { fov: r.fov, slow: r.slowmo, shot: r.director && r.director.shot }; });
      st.fov = st2.fov; st.slow = st2.slow; st.shot = st2.shot || st.shot;
      const out = path.join(ROOT, 'shots', `${o.prefix}_${String(grabs.length).padStart(2, '0')}_${st.shot}.png`);
      await page.screenshot({ path: out });
      grabs.push(`${path.basename(out)} (frame ${f}, shot ${st.shot}, fov ${st.fov.toFixed(0)}, slowmo ${st.slow})`);
      if (st.shot === 'kill') { killGrabs++; seen.add('kill' + st.kills); } else seen.add(st.shot);
    }
  }
  const F = await page.evaluate(() => ({ ...window.__f3, prevRel: null }));
  console.log('grabs:\n  ' + grabs.join('\n  '));
  console.log(`frames stepped ${f}; kills ${F.kills}; min camera clearance to any ship hull ${F.minClear.toFixed(1)} m; fov ${F.fovMin.toFixed(0)}..${F.fovMax.toFixed(0)}; max per-frame camera offset change (same shot) ${F.maxJump.toFixed(1)} m`);
  console.log('cut timeline (t, shot, blend):', JSON.stringify(F.cuts.slice(0, 40)));
  console.log('jumps > 70 m inside one shot (t, shot, metres, blend):', JSON.stringify((F.jumps || []).slice(0, 20)));
  if (errs.length) { console.log('page errors:', [...new Set(errs)].join(' | ')); code = 2; }
} catch (e) { console.error('grab failed:', e.message); code = 3; } finally { await browser.close().catch(() => {}); server.close(); }
process.exit(code);
