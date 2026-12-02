// Picture checks through the real page at 1920x1080, plus solo audio stems and visual event times.
import fs from 'node:fs';
import path from 'node:path';
import { launch, startServer, ROOT } from './browser.mjs';

const out = path.join(ROOT, 'checks', 'verify');
fs.mkdirSync(path.join(out, 'seams'), { recursive: true });
const posts = {};
const { srv, url } = await startServer((u, body) => { posts[u] = body; });
const { browser, page, logs } = await launch({ width: 1920, height: 1080 });
await page.goto(url + 'house.html');
await page.waitForFunction('window.__audioReady || window.__error', null, { timeout: 240000 });
const report = {};
const png = (name, dataUrl) => fs.writeFileSync(path.join(out, name), Buffer.from(dataUrl.split(',')[1], 'base64'));

await page.evaluate(() => {
  const gl = window.engine.r.getContext();
  window.grab = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, p = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p); return p; };
  window.diff = (a, b) => {
    let sum = 0, max = 0, over2 = 0, over8 = 0, nz = 0;
    for (let i = 0; i < a.length; i += 4) {
      let m = 0;
      for (let k = 0; k < 3; k++) { const d = Math.abs(a[i + k] - b[i + k]); sum += d; if (d > m) m = d; }
      if (m > max) max = m; if (m > 0) nz++; if (m > 2) over2++; if (m > 8) over8++;
    }
    const n = a.length / 4;
    return { mean: +(sum / (n * 3)).toFixed(5), max, differing: nz, over2pct: +((over2 / n) * 100).toFixed(4), over8pct: +((over8 / n) * 100).toFixed(4) };
  };
  window.renderForced = (t, visit) => { window.renderAt(t); window.engine.frame(window.camPath.state(t, visit)); };
});

report.gpu = await page.evaluate(() => window.engine.gpuName());
report.size = await page.evaluate(() => { window.renderAt(0); return [window.engine.r.domElement.width, window.engine.r.domElement.height, window.FILM.ss, window.FILM.samples]; });
report.bake = await page.evaluate(() => window.engine.bakeInfo);
console.log('GPU', report.gpu);

// ---- 1. the loop and determinism ------------------------------------------------
report.loop = await page.evaluate(() => {
  window.renderAt(0); const a = grab();
  window.renderAt(17.3);
  window.renderAt(40); const b = grab();
  window.renderAt(31.7); window.renderAt(36.9);
  window.renderAt(0); const c = grab();
  const res = { renderAt0_vs_renderAt40: diff(a, b), renderAt0_again: diff(a, c), shifted: {} };
  for (const t of [3.21, 12.5, 19.05, 27.77, 36.62, 39.99]) {
    window.renderAt(t); const p = grab(); window.renderAt(8.1); window.renderAt(t + 40); const q = grab();
    res.shifted[t] = diff(p, q);
  }
  return res;
});
png('frame_t0.png', await page.evaluate(() => { window.renderAt(0); return window.engine.r.domElement.toDataURL(); }));
png('frame_t40.png', await page.evaluate(() => { window.renderAt(40); return window.engine.r.domElement.toDataURL(); }));
console.log('loop', JSON.stringify(report.loop.renderAt0_vs_renderAt40));

// ---- 2. every doorway: the same instant seen from both rooms, and the video frames across it ------
const crossings = await page.evaluate(() => window.camPath.crossings);
report.seams = [];
for (let k = 0; k < crossings.length; k++) {
  const c = crossings[k];
  const r = await page.evaluate((c) => {
    window.renderForced(c.t, c.from); const a = grab();
    const urlA = window.engine.r.domElement.toDataURL();
    window.renderForced(c.t, c.to); const b = grab();
    const urlB = window.engine.r.domElement.toDataURL();
    const same = diff(a, b);
    // consecutive video frames around the switch, to compare with ordinary motion
    const f = Math.ceil(c.t * 60), frames = [];
    for (let i = f - 6; i <= f + 5; i++) { window.renderAt(i / 60); frames.push(grab()); }
    const steps = frames.slice(1).map((x, i) => diff(frames[i], x).mean);
    const across = steps[5];
    const around = [steps[3], steps[4], steps[6], steps[7]];
    // heat map of the same-instant difference, 16x gain
    const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(1920, 1080);
    for (let y = 0; y < 1080; y++) for (let x = 0; x < 1920; x++) {
      const s = ((1079 - y) * 1920 + x) * 4, d = (y * 1920 + x) * 4;
      for (let j = 0; j < 3; j++) img.data[d + j] = Math.min(255, Math.abs(a[s + j] - b[s + j]) * 16);
      img.data[d + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { same, switchFrame: f, stepAcross: across, stepsAround: around, allSteps: steps, ratio: +(across / (around.reduce((p, q) => p + q, 0) / 4)).toFixed(3), urlA, urlB, heat: cv.toDataURL() };
  }, c);
  const tag = `${k}_${c.name.replace(/[^a-z]+/gi, '-')}`;
  png(`seams/${tag}_before.png`, r.urlA); png(`seams/${tag}_after.png`, r.urlB); png(`seams/${tag}_diff_x16.png`, r.heat);
  delete r.urlA; delete r.urlB; delete r.heat;
  report.seams.push({ ...c, ...r });
  console.log('seam', c.name, c.t, JSON.stringify(r.same), 'step ratio', r.ratio);
}

// ---- 3. recursion depth in the room that contains itself --------------------------
report.recursion = await page.evaluate(() => {
  const P = window.engine.portals, res = {};
  for (const t of [35.3, 35.62]) {
    window.renderAt(t);
    const stats = { ...P.stats };
    let prev = null; const levels = [];
    for (let L = 0; L <= 16; L++) {
      P.maxDepth = L; window.renderAt(t); const img = grab();
      if (prev) { let n = 0; for (let i = 0; i < img.length; i += 4) if (Math.max(Math.abs(img[i] - prev[i]), Math.abs(img[i + 1] - prev[i + 1]), Math.abs(img[i + 2] - prev[i + 2])) > 6) n++; levels.push({ level: L, pixelsChanged: n }); }
      prev = img;
    }
    P.maxDepth = 12;
    P.droneOnly = -1; window.renderAt(t); const none = grab(); const drone = [];
    for (let k = 1; k <= 12; k++) {
      P.droneOnly = k; window.renderAt(t); const img = grab();
      let n = 0; for (let i = 0; i < img.length; i += 4) if (Math.max(Math.abs(img[i] - none[i]), Math.abs(img[i + 1] - none[i + 1]), Math.abs(img[i + 2] - none[i + 2])) > 10) n++;
      drone.push({ level: k, dronePixels: n });
    }
    P.droneOnly = null;
    res[t] = { rendererMaxLevel: stats.maxLevel, maxDepthSetting: P.maxDepth, levels, drone };
  }
  return res;
});
png('recursion_t35.30.png', await page.evaluate(() => { window.renderAt(35.3); return window.engine.r.domElement.toDataURL(); }));
console.log('recursion', JSON.stringify(report.recursion[35.3].levels.map((l) => l.pixelsChanged)), 'drone', JSON.stringify(report.recursion[35.3].drone.map((l) => l.dronePixels)));

// ---- 4. the special viewpoint: with the join switched off, the picture should not change ---------
report.stairEye = await page.evaluate(() => {
  const st = window.camPath.state(32.66);
  const eyeError = st.pos.distanceTo(window.camPath.visits.length && window.engine.cells.roof ? st.pos.clone().set(-15, 22, -15) : st.pos);
  window.renderAt(32.66); const a = grab();
  const stair = window.engine.cells.roof.portals.filter((p) => p.name === 'stair-join');
  stair.forEach((p) => (p.enabled = false));
  window.renderAt(32.66); const b = grab();
  stair.forEach((p) => (p.enabled = true));
  const cv = document.createElement('canvas'); cv.width = 1920; cv.height = 1080;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(1920, 1080);
  for (let y = 0; y < 1080; y++) for (let x = 0; x < 1920; x++) {
    const s = ((1079 - y) * 1920 + x) * 4, d = (y * 1920 + x) * 4;
    for (let j = 0; j < 3; j++) img.data[d + j] = Math.min(255, Math.abs(a[s + j] - b[s + j]) * 16);
    img.data[d + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return { cameraDistanceFromSpecialPoint: +eyeError.toFixed(6), joinOnVsOff: diff(a, b), heat: cv.toDataURL() };
});
png('stair_special_view_join_on_vs_off_x16.png', report.stairEye.heat); delete report.stairEye.heat;
png('stair_special_view.png', await page.evaluate(() => { window.renderAt(32.66); return window.engine.r.domElement.toDataURL(); }));
console.log('stair eye', JSON.stringify(report.stairEye));

// ---- 5. what the video shows, frame by frame: when do the visual events happen? ------------------
report.visualEvents = await page.evaluate(() => {
  const cells = window.engine.cells, lib = cells.library, roof = cells.roof, grav = cells.gravity;
  // find the moving parts in the scene graph
  const find = (cell, pred) => { const o = []; cell.solid.traverse((n) => { if (pred(n)) o.push(n); }); return o; };
  const ev = { tick: [], drip: [], splash: [], paw: [] };
  let prevSec = null, prevDrop = null, prevAngle = null, prevPaw = null;
  const secondHands = find(lib, (n) => n.isGroup && n.children.length === 1 && n.position.z === 0.116);
  const wheel = find(roof, (n) => n.isGroup && Math.abs(n.position.x + 1.1) < 1e-6 && Math.abs(n.position.y - 4.2) < 1e-6)[0];
  const drop = find(roof, (n) => n.isMesh && n.geometry.boundingSphere && n.geometry.boundingSphere.radius < 0.05)[0];
  const legs = grav.cat.userData.legs;
  for (let f = -2; f < 2400; f++) {
    const tau = (((f / 60) % 40) + 40) % 40;
    lib.update(tau, {}); roof.update(tau, {}); grav.update(tau, {});
    const sec = secondHands[0].rotation.z;
    if (f >= 0 && prevSec !== null) { const d = Math.abs(Math.atan2(Math.sin(sec - prevSec), Math.cos(sec - prevSec))); const dp = ev._lastTickFrame; if (d > 0.012 && (dp === undefined || f - dp > 30)) { ev.tick.push(f / 60); ev._lastTickFrame = f; } }
    prevSec = sec;
    if (f >= 0 && prevDrop === true && drop.visible === false) ev.drip.push(f / 60);
    prevDrop = drop.visible;
    // a paddle reaches the 95 degree splash point every thirtieth of a turn
    const seg = (Math.PI * 2) / 12;
    const phase = Math.floor((-(wheel.rotation.z - (95 * Math.PI) / 180) + 1e-9) / seg);
    if (f >= 0 && prevAngle !== null && phase !== prevAngle) ev.splash.push(f / 60);
    prevAngle = phase;
    const down = legs.map((L) => L.paw.position.y < 0.0181);
    if (f >= 0 && prevPaw) down.forEach((d, i) => { if (d && !prevPaw[i]) ev.paw.push(f / 60); });
    prevPaw = down;
  }
  delete ev._lastTickFrame;
  ev.paw.sort((a, b) => a - b);
  ev.found = { secondHands: secondHands.length, wheel: !!wheel, drop: !!drop, legs: legs.length };
  return ev;
});
console.log('visual events', Object.fromEntries(Object.entries(report.visualEvents).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])).tick, JSON.stringify(report.visualEvents.found));

// ---- 6. when is each event actually on screen?  (room the camera is in) -------------------------
report.cameraRoomByFrame = await page.evaluate(() => Array.from({ length: 2400 }, (_, f) => window.camPath.visits[window.camPath.visitAt(f / 60)].name));

// ---- 7. a pixel check of the clock: first frame in which the second hand visibly moves -------------
report.clockPixels = await page.evaluate(() => {
  const out = [];
  for (const k of [35, 38]) {
    // screen box around the north clock's dial, from the camera at that moment
    const st = window.camPath.state(k);
    window.renderAt(k);
    const V = window.engine.viewMatrix(st), PM = window.engine.proj;
    const c = st.pos.clone().set(-2.85, 2.75, -3.18).applyMatrix4(V).applyMatrix4(PM);
    const cx = Math.round((c.x * 0.5 + 0.5) * 1920), cy = Math.round((c.y * 0.5 + 0.5) * 1080);
    const diffs = [];
    let prev = null;
    // freeze the camera at second k and let only the clock run, so that any change is the hand
    for (let i = -4; i <= 4; i++) {
      const tau = k + i / 60;
      const s = window.camPath.state(k); s.tau = tau;
      window.engine.frame(s);
      const img = grab();
      if (prev) {
        let n = 0;
        for (let y = cy - 34; y <= cy + 34; y++) for (let x = cx - 34; x <= cx + 34; x++) {
          if (x < 0 || y < 0 || x >= 1920 || y >= 1080) continue;
          const j = (y * 1920 + x) * 4;
          if (Math.abs(img[j] - prev[j]) + Math.abs(img[j + 1] - prev[j + 1]) > 40) n++;
        }
        diffs.push({ frameOffset: i, changedPixels: n });
      }
      prev = img;
    }
    const first = diffs.find((d) => d.changedPixels > 20) || { frameOffset: null };
    out.push({ tick: k, dialAt: [cx, 1080 - cy], diffs, firstMovingFrameOffset: first.frameOffset });
  }
  return out;
});
console.log('clock pixels', JSON.stringify(report.clockPixels.map((c) => [c.tick, c.firstMovingFrameOffset, c.diffs.map((d) => d.changedPixels)])));

// ---- 8. audio: fresh synthesis twice (determinism), and solo stems for the sync test -------------
report.audio = await page.evaluate(async () => {
  const a = await window.renderAudio({ fresh: true });
  const b = await window.renderAudio({ fresh: true });
  const c = await window.renderAudio();
  let ab = 0, ac = 0;
  for (let i = 0; i < a.length; i++) { ab = Math.max(ab, Math.abs(a.left[i] - b.left[i]), Math.abs(a.right[i] - b.right[i])); ac = Math.max(ac, Math.abs(a.left[i] - c.left[i]), Math.abs(a.right[i] - c.right[i])); }
  return { freshVsFreshMaxDiff: ab, freshVsPageMaxDiff: ac, length: a.length, sampleRate: a.sampleRate, lufs: a.info.lufs };
});
console.log('audio determinism', JSON.stringify(report.audio));
for (const solo of ['clock', 'splash', 'drip', 'paws', 'music']) {
  await page.evaluate(async (solo) => {
    const a = await window.renderAudio({ solo });
    const m = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) m[i] = (a.left[i] + a.right[i]) * 0.5;
    await fetch('/solo_' + solo, { method: 'POST', body: m.buffer });
  }, solo);
  fs.writeFileSync(path.join(out, `solo_${solo}.f32`), posts['/solo_' + solo]);
}
report.pageErrors = logs.filter((l) => /\[error\]|pageerror/i.test(l) && !/404/.test(l)).slice(0, 8);
fs.writeFileSync(path.join(out, 'picture_checks.json'), JSON.stringify(report, null, 1));
console.log('page errors:', report.pageErrors.length ? report.pageErrors.join(' | ') : 'none');
await browser.close(); srv.close();
