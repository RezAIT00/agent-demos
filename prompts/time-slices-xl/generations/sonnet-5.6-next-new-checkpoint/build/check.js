// Dev tool: fly the camera path and report anything that gets too close to the
// lens, ground clearance and speed; save a thumbnail every few seconds.
//   node check.js [--from=0 --to=100 --step=0.2 --thumbs=2 --out=flight --nobuild]
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { serve, launchArgs, CHROME } = require('./common.js');
const { build } = require('./build.js');

const root = path.resolve(__dirname, '..');
const work = path.join(root, '_work');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? '1']; }));

(async () => {
  if (!args.nobuild) await build({ quiet: true });
  const { server, port } = await serve(root);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: path.join(work, 'chrome-profile-check'), protocolTimeout: 900000, args: launchArgs });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: +(args.w || 960), height: +(args.h || 540) });
    page.on('pageerror', (e) => console.log('[pageerror]', e.message));
    await page.goto(`http://127.0.0.1:${port}/time-slices-xl.html?render=1`, { waitUntil: 'load' });
    await page.evaluate(() => window.ready);
    await page.evaluate(() => {
      const W = window.__world, F = window.__flight;
      const half = (u) => { const s = u & 0x8000 ? -1 : 1, e = (u >> 10) & 31, m = u & 1023; if (e === 0) return s * m * Math.pow(2, -24); if (e === 31) return 65504; return s * (1 + m / 1024) * Math.pow(2, e - 15); };
      window.__probe = (t) => {
        window.renderAt(t);
        const rt = W.pipeline.copy, w = rt.width, h = rt.height;
        const buf = new Uint16Array(w * h * 4);
        W.renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
        let min = 1e9, n1 = 0, n4 = 0, cnt = 0;
        for (let j = 2; j < h - 2; j += 2)
          for (let i = 2; i < w - 2; i += 2) {
            const d = half(buf[(j * w + i) * 4 + 3]);
            if (d <= 0) continue;
            cnt++;
            if (d < min) min = d;
            if (d < 2) n1++;
            if (d < 6) n4++;
          }
        const a = F.at(t), b = F.at(Math.max(0, t - 0.05));
        const speed = a.position.distanceTo(b.position) / 0.05;
        // height above the ground of whichever slice we are over
        let ground = null, slice = -1;
        for (let i = 0; i < W.slices.length; i++) {
          const S = W.slices[i];
          const l = a.position.clone().sub(S.group.position);
          const m = S.group.matrixWorld.clone().invert();
          const q = a.position.clone().applyMatrix4(m);
          if (Math.hypot(q.x, q.z) < 1000 && q.y > -300 && q.y < 520) {
            const g = Math.max(S.ground.height(q.x, q.z), 0);
            ground = q.y - g; slice = i;
          }
        }
        // horizontal clearance to every tower shaft (backface culling hides a fly-through)
        let tower = null;
        for (const S of W.slices) {
          if (!S.towerSpots) continue;
          const q = a.position.clone().applyMatrix4(S.group.matrixWorld.clone().invert());
          const base = S.HP || 196;
          if (q.y < base || q.y > base + 290) continue;
          for (const [x, z, r] of S.towerSpots) {
            const d = Math.hypot(q.x - x, q.z - z) - r;
            if (Math.hypot(q.x - x, q.z - z) < 200 && (tower === null || d < tower)) tower = d;
          }
        }
        return { t, min, f2: n1 / cnt, f6: n4 / cnt, speed, ground, slice, tower };
      };
    });
    if (args.times) {
      // --times=a,b,c : just save those frames, as the video will see them
      const dir = path.join(work, args.out || 'times');
      fs.mkdirSync(dir, { recursive: true });
      for (const t of args.times.split(',').map(Number)) {
        const url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, t);
        fs.writeFileSync(path.join(dir, `t${String(Math.round(t * 10)).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
      }
      return;
    }
    const from = +(args.from || 0), to = +(args.to || 100), step = +(args.step || 0.2), thumbs = +(args.thumbs || 2);
    const outDir = path.join(work, args.out || 'flight');
    fs.mkdirSync(outDir, { recursive: true });
    const rows = [];
    for (let k = 0; from + k * step <= to + 1e-6; k++) {
      const t = Math.round((from + k * step) * 1000) / 1000;
      const r = await page.evaluate((t) => window.__probe(t), t);
      rows.push(r);
      const bad = r.f2 > 0.004 || r.f6 > 0.12 || (r.ground !== null && r.ground < 3.5) || (r.tower !== null && r.tower < 3);
      if (bad) console.log(`t=${t.toFixed(2)} slice=${r.slice} ground=${r.ground === null ? '-' : r.ground.toFixed(1)} min=${r.min.toFixed(2)} <2m=${(r.f2 * 100).toFixed(1)}% <6m=${(r.f6 * 100).toFixed(1)}% v=${r.speed.toFixed(0)}${r.tower === null ? '' : ` tower=${r.tower.toFixed(1)}`}`);
    }
    fs.writeFileSync(path.join(outDir, 'probe.json'), JSON.stringify(rows));
    console.log('speeds (m/s) every 1 s:', rows.filter((r) => Math.abs(r.t - Math.round(r.t)) < 1e-3).map((r) => `${r.t}:${r.speed.toFixed(0)}`).join(' '));
    if (thumbs > 0)
      for (let t = from; t <= to + 1e-6; t += thumbs) {
        const url = await page.evaluate((t) => { window.renderAt(t); return document.getElementById('view').toDataURL('image/png'); }, Math.round(t * 100) / 100);
        fs.writeFileSync(path.join(outDir, `t${String(Math.round(t * 10)).padStart(4, '0')}.png`), Buffer.from(url.split(',')[1], 'base64'));
      }
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e.message || e); process.exit(1); });
