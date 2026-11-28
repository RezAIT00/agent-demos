// WP-F dev probe: replicate the integrator's 'low' phase flight probe (scenario low, 180 frames, then 600 frames of thrustFwd) in the REAL build, with the ground-assist look-ahead
// ON and OFF (fresh page each), and print the worst second difference of ground altitude plus the frames around it.
//   node src/player/f_lowprobe.mjs [--page f_ascendant] [--variants on,off]
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST = path.join(ROOT, 'dist');
const argv = process.argv.slice(2);
const o = { page: 'f_ascendant', variants: 'on,off', seed: 7, w: 1920, h: 1080, legs: 0, legframes: 900 };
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
const browser = await chromium.launch({ executablePath: exe, headless: true, args: [...gpuArgs, '--use-angle=d3d11', '--use-gl=angle', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion', '--hide-scrollbars', '--mute-audio', '--force-device-scale-factor=1'] });
let code = 0;
try {
  for (const variant of o.variants.split(',')) {
    const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:${port}/${o.page}.html?seed=${o.seed}&frames=0&fresh=1&hud=1&w=${o.w}&h=${o.h}&mute=1&`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 100 });
    await page.evaluate(() => window.__game.scenario('low'));
    await page.evaluate(([n, dt]) => window.__game.step(n, dt), [180, 1 / 60]);
    if (o.legs > 0) {   // boosted legs with NO steering input, different headings over the real terrain (soak-test reproduction)
      const res = await page.evaluate(async ([variant, legs, frames]) => {
        const e = window.engine, p = e.player, s = p.ship, out = [];
        if (variant === 'off') p._groundAvoid = function () { this._avoidA = 0; };
        const pos0 = s.pos.clone(), q0 = s.quat.clone(), Q = s.quat.constructor;
        for (let leg = 0; leg < legs; leg++) {
          const q = new Q().setFromAxisAngle(s.up.clone().normalize(), leg * 2 * Math.PI / legs).multiply(q0);
          p.teleport(pos0.clone(), q, s.vel.clone().multiplyScalar(0));
          e.input.inject({ thrustFwd: 1, boost: 1 });
          let minAgl = 1e9, maxSp = 0, f = 0, deadAt = -1, avoidFrames = 0, minHull = 1e9;
          for (f = 0; f < frames; f++) {
            await e.stepAsync(1 / 60);
            if (f > 120) minAgl = Math.min(minAgl, s.groundAlt);
            maxSp = Math.max(maxSp, s.speed); if (p._avoidA > 0) avoidFrames++;
            minHull = Math.min(minHull, p.stats.hull);
            if (s.mode === 'dead') { deadAt = f; break; }
          }
          out.push({ leg, dead: deadAt >= 0, deadAt, minAgl: +minAgl.toFixed(0), maxSp: +maxSp.toFixed(0), hull: +p.stats.hull.toFixed(0), shield: +p.stats.shield.toFixed(0), minHull: +minHull.toFixed(0), avoidFrames, mode: s.mode });
        }
        e.input.inject({ thrustFwd: 0, boost: 0 });
        return out;
      }, [variant, o.legs, o.legframes]);
      for (const r of res) console.log(`[${variant}] leg ${r.leg}: ${r.dead ? 'DEAD at frame ' + r.deadAt : 'alive'} | min AGL ${r.minAgl} m, max speed ${r.maxSp} m/s, hull ${r.hull} shield ${r.shield} (lowest hull ${r.minHull}), assist frames ${r.avoidFrames}, mode ${r.mode}`);
      console.log(`[${variant}] boosted legs dead: ${res.filter((r) => r.dead).length} of ${res.length}`);
      await ctx.close(); continue;
    }
    const r = await page.evaluate(async (variant) => {
      const e = window.engine, p = e.player, s = p.ship;
      if (variant === 'off') p._groundAvoid = function () { this._avoidA = 0; };
      e.input.inject({ thrustFwd: 1, boost: 0 });
      const rec = [], poss = [];
      for (let i = 0; i < 600; i++) { await e.stepAsync(1 / 60); poss.push(s.pos.clone()); rec.push([Number.isFinite(s.groundAlt) ? s.groundAlt : s.altitude, s.speed, p._avoidA || 0, s.altitude, s.mode, p.stats.hull + p.stats.shield]); }
      e.input.inject({ thrustFwd: 0 });
      let worst = 0, wi = 0, sum = 0, n = 0;
      const d2 = [0, 0];
      for (let i = 2; i < rec.length; i++) { const d = Math.abs(rec[i][0] - 2 * rec[i - 1][0] + rec[i - 2][0]); d2.push(d); sum += d; n++; if (d > worst) { worst = d; wi = i; } }
      const top = d2.map((d, i) => [d, i]).sort((a, b) => b[0] - a[0]).slice(0, 6).map((x) => `${x[1]}:${x[0].toFixed(2)}`);
      const around = []; for (let i = Math.max(0, wi - 4); i <= Math.min(rec.length - 1, wi + 3); i++) around.push(`f${i} agl ${rec[i][0].toFixed(1)} v ${rec[i][1].toFixed(0)} avoid ${rec[i][2].toFixed(1)} alt ${rec[i][3].toFixed(0)}`);
      const minAlt = Math.min(...rec.map((x) => x[0])), maxAlt = Math.max(...rec.map((x) => x[0]));
      const avoidFrames = rec.filter((x) => x[2] > 0).length;
      // fine terrain profile (1 m steps) along the straight segment through the worst frame: relief or pop?
      const body = s.nearest && s.nearest.body, fine = [];
      if (body) {
        const A = poss[wi - 2], B = poss[wi], L = A.distanceTo(B), N = Math.round(L * 2), tmp = { altitude: 0, groundAlt: 0, seaAlt: null, normal: A.clone(), up: A.clone(), biome: 0, onWater: false };
        let h0 = null;
        for (let k = 0; k <= N; k++) {
          const P = A.clone().lerp(B, k / N);
          const g = p._groundAt(body, tmp, P);
          const rad = P.distanceTo(body.centerUniv) - g.altitude;
          if (h0 === null) h0 = rad;
          fine.push(+(rad - h0).toFixed(2));
        }
      }
      return { worst, wi, mean: sum / n, minAlt, maxAlt, speed: rec[rec.length - 1][1], top, around, avoidFrames, hull: rec[rec.length - 1][5], mode: rec[rec.length - 1][4], fine };
    }, variant);
    console.log(`[${variant}] |d2 alt| worst ${r.worst.toFixed(3)} at f${r.wi} (mean ${r.mean.toFixed(4)}) alt ${r.minAlt.toFixed(1)}..${r.maxAlt.toFixed(1)} speed->${r.speed.toFixed(0)} avoidFrames ${r.avoidFrames} hull+shield ${r.hull.toFixed(0)} mode ${r.mode}`);
    console.log(`   top spikes: ${r.top.join('  ')}`);
    for (const l of r.around) console.log('   ' + l);
    if (r.fine && r.fine.length) console.log(`   terrain height (m, 0.5 m steps over the ${(r.fine.length / 2).toFixed(0)} m before the worst frame): ${r.fine.join(' ')}`);
    await ctx.close();
  }
} catch (e) { console.error('probe failed:', e.message); code = 3; }
await browser.close(); server.close();
process.exit(code);
