// Drives the live page the way a viewer would and checks every control.
//   node tests/test.mjs            (build first with: node tools/build.mjs)
// Writes tests/output.txt, tests/results.json and tests/screenshots/*.png.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { startServer, launch, openPage, root } from '../tools/lib.mjs';

const dir = path.join(root, 'tests');
const shotsDir = path.join(dir, 'screenshots');
fs.rmSync(shotsDir, { recursive: true, force: true });
fs.mkdirSync(shotsDir, { recursive: true });

const SHOT_T = [0, 4.5, 9, 13.5, 18, 21, 24, 34, 38, 43, 47, 50, 56];
const log = [];
const say = (s) => { console.log(s); log.push(s); };
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok: !!ok, detail });
  say(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- static checks
const html = fs.readFileSync(path.join(root, 'battle.html'), 'utf8');
const urls = [...new Set(html.match(/https?:\/\/[^\s"'`)\\]+/g) || [])].filter((u) => !u.startsWith('http://www.w3.org/'));
check('battle.html: only external dependency is pinned three.js on jsdelivr', urls.length > 0 && urls.every((u) => /^https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.\d+\.\d+\//.test(u)), urls.join(', '));
check('battle.html: no Math.random()', !/Math\.random\s*\(/.test(html));
check('battle.html: no data: URIs or base64 blobs', !/data:[a-z]+\/[a-z0-9.+-]+[;,]/i.test(html) && !/base64/i.test(html) && !/[A-Za-z0-9+/]{400,}={0,2}/.test(html));
check('battle.html: no fetch/XHR of asset files', !/\bfetch\s*\(|XMLHttpRequest|new\s+Image\s*\(|TextureLoader|FontLoader|AudioLoader|GLTFLoader/.test(html));

const srv = await startServer();
const { browser, page, logs } = await launch({ width: 1920, height: 1080 });
try {
  const t0 = Date.now();
  await openPage(page, srv.url + '/battle.html');
  check('page initialises', true, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const gpu = await page.evaluate(() => {
    const gl = document.getElementById('view').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
  });
  check('WebGL runs on the NVIDIA GPU', /NVIDIA/.test(gpu), gpu);

  const st = () => page.evaluate(() => ({ ...window.__player.state }));
  const audio = () => page.evaluate(() => window.__player.audio);
  const settle = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  // statistics of what is on screen right now (drawn through a small 2D canvas)
  const look = () => page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => {
      const P = window.__player;
      P.state.dirty = true;
      requestAnimationFrame(() => {
        const c = document.createElement('canvas');
        c.width = 96; c.height = 54;
        const g = c.getContext('2d');
        g.drawImage(document.getElementById('view'), 0, 0, 96, 54);
        const d = g.getImageData(0, 0, 96, 54).data;
        let sum = 0, max = 0;
        const small = [];
        for (let i = 0; i < d.length; i += 4) {
          const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          sum += l; max = Math.max(max, l); small.push(Math.round(l));
        }
        resolve({ mean: sum / small.length, max, small });
      });
    });
  }));
  const differ = (a, b) => a.small.reduce((s, v, i) => s + Math.abs(v - b.small[i]), 0) / a.small.length;
  const shot = (name) => page.screenshot({ path: path.join(shotsDir, name + '.png') });

  // ------------------------------------------------------------- start & sound
  check('start screen offers "Play the film"', await page.isVisible('[data-testid=begin]'));
  await shot('00_start_screen');
  await page.click('[data-testid=begin]');
  const s0 = Date.now();
  await page.waitForFunction(() => window.__player.state.soundState === 'ready' || window.__player.state.soundState === 'failed', null, { timeout: 120000 });
  check('soundtrack is synthesised on first click', (await st()).soundState === 'ready', `${((Date.now() - s0) / 1000).toFixed(1)} s`);
  await sleep(1500);
  const a1 = await audio(), p1 = await st();
  await sleep(2000);
  const a2 = await audio(), p2 = await st();
  check('audio context is running with a 60 s buffer', a2.context === 'running' && a2.playing && Math.abs(a2.buffer - 60) < 0.01, `${a2.context}, ${a2.buffer.toFixed(3)} s`);
  const drift = Math.abs((p2.t - p1.t) - (a2.time - a1.time));
  check('picture follows the audio clock', p2.playing && p2.t > p1.t && drift < 0.08, `picture +${(p2.t - p1.t).toFixed(3)} s, audio +${(a2.time - a1.time).toFixed(3)} s`);

  // --------------------------------------------------------------- play / pause
  await page.click('[data-testid=play]');
  const q1 = await st();
  await sleep(900);
  const q2 = await st();
  check('pause stops picture and sound', !q2.playing && Math.abs(q2.t - q1.t) < 1e-6 && !(await audio()).playing, `t=${q2.t.toFixed(2)}`);
  await page.click('[data-testid=play]');
  await sleep(900);
  const q3 = await st();
  check('play resumes from the same point', q3.playing && q3.t > q2.t + 0.5 && (await audio()).playing, `t=${q3.t.toFixed(2)}`);
  await page.click('[data-testid=play]');

  // ------------------------------------------------------------------ scrubber
  for (const t of [2.4, 17.25, 33.1, 59.2]) {
    await page.$eval('[data-testid=scrubber]', (el, v) => { el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }, Math.round(t * 1000));
    await settle();
    const s = await st();
    const label = await page.textContent('[data-testid=time]');
    check(`scrubber seeks to ${t} s`, Math.abs(s.t - t) < 0.002 && label.startsWith(t.toFixed(2).padStart(5, '0')), label.trim());
  }
  // drag with the real mouse as well
  const box = await (await page.$('[data-testid=scrubber]')).boundingBox();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  const drag = (await st()).t;
  check('scrubber can be dragged with the mouse', Math.abs(drag - 45) < 1.5, `t=${drag.toFixed(2)}`);

  // ----------------------------------------------------------------- shot list
  let prev = null;
  for (let i = 0; i < 13; i++) {
    await page.click(`[data-testid=shot-${i + 1}]`);
    await settle();
    const s = await st();
    const sub = await page.textContent('.sub');
    const jumped = Math.abs(s.t - (SHOT_T[i] + 0.001)) < 0.01 && sub.startsWith(`Shot ${i + 1} of 13`);
    // look a second into the shot, where there is something to see
    await page.evaluate((t) => window.__player.seek(t), SHOT_T[i] + (i === 0 ? 3.2 : i === 11 ? 1.2 : 1.6));
    await settle();
    const view = await look();
    const changed = prev ? differ(prev, view) : 99;
    prev = view;
    check(`shot list: ${sub.replace(/^Shot \d+ of 13 — /, '')} (${i + 1}/13)`, jumped && view.mean > 3 && view.max > 80 && changed > 3, `t=${s.t.toFixed(2)}, mean luma ${view.mean.toFixed(0)}, differs from previous by ${changed.toFixed(0)}`);
    await shot(`shot_${String(i + 1).padStart(2, '0')}`);
  }

  // ------------------------------------------------------------------- cameras
  await page.evaluate(() => window.__player.seek(15.6));
  await page.click('[data-testid=cam-director]');
  await settle();
  const directorView = await look();
  check('director camera is the default', (await st()).mode === 'director');
  await shot('cam_director');

  for (const [mode, name] of [['hero', 'Hero Glaive'], ['ark', 'Ark'], ['dread', 'Dreadnought']]) {
    await page.evaluate((m) => window.__player.seek(m === 'hero' ? 25.5 : 15.6), mode);
    await page.click('[data-testid=cam-director]');
    await settle();
    const base = await look();
    await page.click(`[data-testid=cam-${mode}]`);
    await settle();
    const v = await look();
    const diff = differ(base, v);
    check(`follow camera: ${name}`, (await st()).mode === mode && diff > 2.5 && v.max > 60, `differs from director by ${diff.toFixed(0)}`);
    await shot(`cam_follow_${mode}`);
    // it follows the ship while the film runs
    const before = await look();
    await page.evaluate(() => window.__player.play(true));
    await sleep(900);
    await page.evaluate(() => window.__player.play(false));
    await settle();
    const after = await look();
    check(`follow camera: ${name} keeps working while playing`, differ(before, after) > 0.3 && after.max > 60);
    // and can be orbited with the mouse
    const o0 = await page.evaluate((m) => ({ az: window.__player.orbit[m].az, el: window.__player.orbit[m].el }), mode);
    await page.mouse.move(960, 450);
    await page.mouse.down();
    await page.mouse.move(1120, 500, { steps: 6 });
    await page.mouse.up();
    const o1 = await page.evaluate((m) => ({ az: window.__player.orbit[m].az, el: window.__player.orbit[m].el }), mode);
    check(`follow camera: ${name} orbits on drag`, Math.abs(o1.az - o0.az) > 0.1);
  }

  // free-fly, paused
  await page.evaluate(() => window.__player.seek(7.6));
  await page.click('[data-testid=cam-free]');
  await settle();
  const free = () => page.evaluate(() => { const f = window.__player.free; return { x: f.pos.x, y: f.pos.y, z: f.pos.z, yaw: f.yaw, pitch: f.pitch, speed: f.speed, focal: f.focal }; });
  const moved = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  check('free-fly camera engages', (await st()).mode === 'free' && await page.isVisible('[data-testid=fly-speed]'));
  const view0 = await look();
  for (const key of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyQ']) {
    const f0 = await free();
    await page.keyboard.down(key);
    await sleep(350);
    await page.keyboard.up(key);
    const f1 = await free();
    check(`free-fly: ${key.slice(3)} moves the camera (paused)`, moved(f0, f1) > 20 && !(await st()).playing, `${moved(f0, f1).toFixed(0)} m`);
  }
  const f2 = await free();
  await page.mouse.move(900, 500);
  await page.mouse.down();
  await page.mouse.move(1180, 440, { steps: 8 });
  await page.mouse.up();
  await page.evaluate(() => document.pointerLockElement && document.exitPointerLock());
  const f3 = await free();
  check('free-fly: mouse looks around', Math.abs(f3.yaw - f2.yaw) > 0.05 || Math.abs(f3.pitch - f2.pitch) > 0.05, `yaw ${(f3.yaw - f2.yaw).toFixed(2)} rad`);
  await page.$eval('[data-testid=fly-speed]', (el) => { el.value = '850'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const f4 = await free();
  check('free-fly: speed control changes speed', f4.speed > f3.speed * 1.5, `${f3.speed.toFixed(0)} -> ${f4.speed.toFixed(0)} m/s`);
  const w0 = await free();
  await page.keyboard.down('KeyS');
  await sleep(500);
  await page.keyboard.up('KeyS');
  const view1 = await look();
  check('free-fly: the view changes as the camera moves', differ(view0, view1) > 2 && moved(w0, await free()) > 100);
  await shot('cam_free_paused');
  await page.evaluate(() => window.__player.play(true));
  const w1 = await free(), tp = (await st()).t;
  await page.keyboard.down('KeyD');
  await sleep(600);
  await page.keyboard.up('KeyD');
  const w2 = await free(), tp2 = (await st()).t;
  check('free-fly: works while the film is playing', moved(w1, w2) > 50 && tp2 > tp + 0.3, `moved ${moved(w1, w2).toFixed(0)} m while t advanced ${(tp2 - tp).toFixed(2)} s`);
  await shot('cam_free_playing');
  await page.evaluate(() => window.__player.play(false));
  await page.click('[data-testid=cam-director]');
  await page.evaluate(() => window.__player.seek(15.6));
  await settle();
  check('returning to director restores the film camera', differ(directorView, await look()) < 2);

  // --------------------------------------------------------------- slow motion
  for (const speed of [1, 0.25, 0.05]) {
    await page.evaluate(() => window.__player.seek(13.6));
    await page.click(`[data-testid="speed-${speed}"]`);
    await page.evaluate(() => window.__player.play(true));
    await sleep(500);
    const s1 = await st(), w = Date.now();
    await sleep(2000);
    const s2 = await st(), wall = (Date.now() - w) / 1000;
    const rate = (s2.t - s1.t) / wall;
    await page.evaluate(() => window.__player.play(false));
    check(`slow motion ${speed}x`, s2.speed === speed && Math.abs(rate - speed) < speed * 0.15 + 0.005, `measured ${rate.toFixed(3)}x`);
  }
  await page.click('[data-testid="speed-1"]');

  // ------------------------------------------------------------------- quality
  const bench = {};
  for (const [name, w, h] of [['performance', 960, 540], ['high', 1920, 1080], ['ultra', 2400, 1350]]) {
    await page.click(`[data-testid=q-${name}]`);
    await page.evaluate(() => window.__player.seek(15.6));
    await settle();
    const res = (await page.textContent('[data-testid=fps] .hint')).trim();
    // warm up shaders, then time synchronous frames across the film
    await page.evaluate(() => { for (const t of [3, 7.6, 11, 15.6, 20, 23, 25.9, 31.4, 35.9, 41.4, 45, 48.2, 51, 53.9, 57.6]) window.__player.benchmark(t, 2); });
    const ms = {};
    for (const t of [3, 7.6, 11, 15.6, 20, 23, 25.9, 31.4, 35.9, 41.4, 45, 48.2, 51, 53.9, 57.6]) ms[t] = await page.evaluate((t) => window.__player.benchmark(t, 30), t);
    // real playback, frames actually presented
    const live = [];
    for (const from of [13.8, 24.2, 50.2]) {
      await page.evaluate((from) => { window.__player.seek(from); window.__player.play(true); }, from);
      await sleep(3000);
      live.push(await page.evaluate(() => window.__player.state.fps));
      await page.evaluate(() => window.__player.play(false));
    }
    const vals = Object.values(ms);
    bench[name] = { resolution: res, msMean: vals.reduce((a, b) => a + b, 0) / vals.length, msWorst: Math.max(...vals), perShot: ms, playingFps: live };
    const minLive = Math.min(...live);
    check(`quality ${name}`, (await st()).quality === name && res.startsWith(`${w}`), `${res.split(' ')[0]}, playing ${live.map((v) => v.toFixed(0)).join('/')} fps, frame cost mean ${bench[name].msMean.toFixed(1)} ms worst ${bench[name].msWorst.toFixed(1)} ms`);
    if (name === 'high') check('High holds at least 30 fps at 1920x1080', minLive >= 30 && bench.high.msWorst < 33.3, `slowest playback ${minLive.toFixed(0)} fps, worst frame ${bench.high.msWorst.toFixed(1)} ms`);
    await shot(`quality_${name}`);
  }
  await page.click('[data-testid=q-high]');

  // ---------------------------------------------------- photo mode, mute, keys
  await page.evaluate(() => window.__player.seek(15.6));
  await page.click('[data-testid=photo]');
  await sleep(1200);
  const hidden = await page.evaluate(() => getComputedStyle(document.getElementById('ui')).display === 'none');
  check('photo mode hides the interface', hidden && (await st()).photo);
  check('photo mode refines the paused frame', (await st()).still);
  await sleep(1800);
  await shot('photo_mode');
  await page.keyboard.press('KeyH');
  check('H brings the interface back', await page.evaluate(() => getComputedStyle(document.getElementById('ui')).display !== 'none') && !(await st()).photo);
  await page.click('[data-testid=mute]');
  const m1 = (await st()).muted;
  await page.click('[data-testid=mute]');
  check('mute toggles', m1 === true && (await st()).muted === false);
  await page.evaluate(() => { document.activeElement && document.activeElement.blur(); window.__player.seek(10); });
  await page.keyboard.press('Space');
  await sleep(300);
  const k1 = (await st()).playing;
  await page.keyboard.press('Space');
  check('Space plays and pauses', k1 && !(await st()).playing);
  await page.evaluate(() => window.__player.seek(10));
  await page.keyboard.press('ArrowRight');
  const k2 = (await st()).t;
  await page.keyboard.press('ArrowLeft');
  check('arrow keys step through the film', k2 > 10.5 && Math.abs((await st()).t - 10) < 0.05, `+${(k2 - 10).toFixed(2)} s`);
  await page.setViewportSize({ width: 800, height: 600 });
  await page.click('[data-testid=toggle-panels]');
  check('panels open on a narrow window', await page.isVisible('[data-testid=shot-1]') && await page.isVisible('[data-testid=cam-free]'));
  await shot('narrow_window');
  await page.click('[data-testid=toggle-panels]');
  await page.setViewportSize({ width: 1920, height: 1080 });

  // -------------------------------------------------------------- determinism
  // Two contexts are checked, because they do not behave the same:
  //  1. a freshly loaded page (how the film is rendered): pixels must be equal;
  //  2. this page, after the whole interactive session above: playing at several
  //     quality levels leaves the GPU in a state where a frame can come out with
  //     a few pixels off by one 8-bit step. The cause was not found (see
  //     NOTES.md), so that case is held to a stated tolerance instead.
  // The first grab of each time is kept in the page and later grabs compared.
  const grab = (pg, t) => pg.evaluate((t) => {
    window.renderAt(t);
    const gl = document.getElementById('view').getContext('webgl2');
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const kept = (window.__kept = window.__kept || {});
    if (!kept[t]) { kept[t] = px; return { size: `${w}x${h}`, first: true, pixels: 0, max: 0 }; }
    const ref = kept[t];
    let n = 0, max = 0;
    for (let i = 0; i < px.length; i += 4) {
      const d = Math.max(Math.abs(px[i] - ref[i]), Math.abs(px[i + 1] - ref[i + 1]), Math.abs(px[i + 2] - ref[i + 2]));
      if (d) { n++; max = Math.max(max, d); }
    }
    return { size: `${w}x${h}`, first: false, pixels: n, max };
  }, t);
  // The second pass gives every frame a different predecessor, including the
  // pairs where state could carry over: the cockpit and chase shots straight
  // before the closing shot, and a long-lens frame (distant turrets) after it.
  const times = [2.5, 12.0, 14.6, 25.9, 28.4, 29.9, 36.0, 41.4, 53.9, 58.2];
  const second = [28.4, 58.2, 14.6, 29.9, 58.2, 2.5, 53.9, 12.0, 41.4, 25.9, 36.0];
  const third = times.slice().reverse().concat([28.4, 28.4, 28.4]);
  const orders = async (pg) => {
    let size = '';
    for (const t of times) size = (await grab(pg, t)).size;
    const out = [];
    for (const t of [...second, ...third]) out.push(Object.assign({ t }, await grab(pg, t)));
    const off = out.filter((r) => r.pixels);
    return {
      size, compared: out.length, exact: out.length - off.length,
      worstDelta: off.reduce((m, r) => Math.max(m, r.max), 0),
      worstPixels: off.reduce((m, r) => Math.max(m, r.pixels), 0),
      at: [...new Set(off.map((r) => r.t))],
    };
  };
  const describe = (r) => `${r.exact}/${r.compared} identical at ${r.size}${r.at.length ? `, others off by at most ${r.worstDelta}/255 on at most ${r.worstPixels} pixels (t = ${r.at.join(', ')})` : ''}`;

  const used = await orders(page);
  check('renderAt(t) after interactive use repeats within 1/255 on under 0.02 % of pixels', used.worstDelta <= 1 && used.worstPixels < 415, describe(used));

  const clean = await page.context().newPage();
  clean.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  clean.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await openPage(clean, srv.url + '/battle.html');
  const fresh = await orders(clean);
  check('renderAt(t) gives identical pixels in any order (freshly loaded page)', fresh.exact === fresh.compared, describe(fresh));
  await clean.close();

  const audioHash = () => page.evaluate(async () => {
    window.__sound.reset();
    const a = await window.renderAudio();
    const d1 = await crypto.subtle.digest('SHA-256', new Uint8Array(a.left.buffer.slice(0)));
    const d2 = await crypto.subtle.digest('SHA-256', new Uint8Array(a.right.buffer.slice(0)));
    const hex = (d) => [...new Uint8Array(d)].map((v) => v.toString(16).padStart(2, '0')).join('');
    return { sr: a.sampleRate, n: a.left.length, ch: a.numberOfChannels, hash: hex(d1) + hex(d2) };
  });
  const h1 = await audioHash(), h2 = await audioHash();
  check('renderAudio() returns 60 s of 48 kHz stereo, identical every call', h1.sr === 48000 && h1.n === 2880000 && h1.ch === 2 && h1.hash === h2.hash, `${h1.n} frames, sha256 ${h1.hash.slice(0, 16)}`);

  const errors = logs.filter((l) => l.startsWith('[error]') || l.startsWith('pageerror'));
  check('no console errors during the whole run', errors.length === 0, errors.slice(0, 3).join(' | ').slice(0, 300));

  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify({ gpu, results, bench }, null, 1));
  say('');
  say('Frame cost per quality (synchronous GPU-finished frames):');
  for (const [k, v] of Object.entries(bench)) say(`  ${k.padEnd(12)} ${v.resolution.split(' ')[0].padEnd(10)} mean ${v.msMean.toFixed(1)} ms (${(1000 / v.msMean).toFixed(0)} fps)  worst ${v.msWorst.toFixed(1)} ms  playing ${v.playingFps.map((x) => x.toFixed(0)).join('/')} fps`);
} catch (e) {
  check('test run completed', false, String(e.stack || e).slice(0, 600));
} finally {
  const passed = results.filter((r) => r.ok).length;
  say('');
  say(`${passed}/${results.length} checks passed`);
  fs.writeFileSync(path.join(dir, 'output.txt'), log.join('\n') + '\n');
  await browser.close();
  srv.close();
  process.exitCode = passed === results.length ? 0 : 1;
}
