// For every audible film event, compute the camera position at that film time and the
// sound arrival delay d/340 s (same propagation rule the renderer uses for camera shake).
// Writes capture/audio-delays.json. usage: node capture/audio-delays.mjs
import fs from 'fs'; import path from 'path';
import { openFilm, ROOT } from './browser.mjs';
const { page, close } = await openFilm({ tag: 'delays', sub: 1 });
try {
  const r = await page.evaluate(`(() => {
    const ev = window.getEventLog().filter(e => e.film !== null && !['debris','shake','lift'].includes(e.type) || (e.type==='lift' && e.film!==null));
    const out = [];
    for (const e of ev) {
      const t = e.film; const W = worldTime(t); const a = advanceSim(W); const pose = APP.sim.renderPose(a);
      const sh = APP.director.shot(t);
      const cam = directorCamera(sh, t, W, pose, APP.sim, 16/9, [0,0]);
      const d = V.dist(cam.pos, e.pos);
      out.push({ type: e.type, kind: e.kind, film: +t.toFixed(4), shot: sh.shot, camPos: cam.pos.map(v => +v.toFixed(2)), dist: +d.toFixed(2), delay: +(d / 340).toFixed(4), energy: e.energy, size: e.size, concrete: e.concrete, side: e.side, pan: 0 });
      // stereo pan: event direction projected on camera right vector
      const right = cam.right;
      const dir = V.norm(V.sub(e.pos, cam.pos)); out[out.length-1].pan = +Math.max(-1, Math.min(1, V.dot(dir, right))).toFixed(3);
    }
    return out; })()`);
  fs.writeFileSync(path.join(ROOT, 'capture', 'audio-delays.json'), JSON.stringify(r, null, 1));
  for (const e of r) console.log(e.type.padEnd(9), (e.kind || '').padEnd(10), e.film.toFixed(3), e.shot, 'd=' + e.dist.toFixed(1), 'delay=' + e.delay.toFixed(3), 'pan=' + e.pan);
} finally { await close(); }
