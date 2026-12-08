// ============================================================================
//  END-CARD OVERLAY, PLAYBACK UI, BOOT
// ============================================================================
function buildOverlay() {
  const c = mkCanvas(W, H), x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  const cx = W * 0.5, cy = H * 0.51;
  // original end-card mark for the invented brand: emblem, wordmark, tagline
  x.save();
  x.shadowColor = 'rgba(30,0,10,0.55)'; x.shadowBlur = 22; x.shadowOffsetY = 6;
  drawBrandEmblem(x, cx, cy - 120, 2.6);
  drawBrandWord(x, cx, cy + 20, 150, '#ffffff', null);
  x.font = '600 64px "Segoe UI","Trebuchet MS",Arial,sans-serif'; x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('sparkling', cx, cy + 130);
  x.restore();
  // legal line
  x.font = '15px "Arial Narrow",Arial,sans-serif'; x.fillStyle = 'rgba(205,205,205,0.9)'; x.textAlign = 'center';
  x.fillText('Unofficial recreation study. Not an advertisement.', W * 0.5, H * 0.893);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.premultiplyAlpha = true; t.needsUpdate = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}

SHOTS.sort((a, b) => a.f0 - b.f0);

// -------- boot: build every stage once so timing is stable --------
async function boot() {
  overlayTex = buildOverlay();
  const only = new URLSearchParams(location.search).get('only');
  const keep = only ? only.split(',') : null;
  const names = [...new Set(SHOTS.map((s) => s.stage))].filter((n) => !keep || keep.includes(n));
  const loading = document.getElementById('loading');
  for (const n of names) {
    loading.textContent = 'building set: ' + n + '…';
    await new Promise((r) => setTimeout(r, 0));
    getStage(n);
  }
  // warm up shader compilation per shot
  // (start and middle of each shot, so props that only appear mid-shot also get their programs built)
  for (const s of SHOTS) { if (keep && !keep.includes(s.stage)) continue; for (const f of [s.f0 + 0.5, (s.f0 + s.f1) / 2, s.f1 - 1.5]) { renderAt(f / FPS); await new Promise((r) => setTimeout(r, 0)); } }
  loading.style.display = 'none';
  if (!keep) renderAt(0);
  window.__ready = true;
}

// -------- playback --------
const aud = document.getElementById('aud');
const btn = document.getElementById('play'), scrub = document.getElementById('scrub'), timeEl = document.getElementById('time'), hud = document.getElementById('hud'), ui = document.getElementById('ui');
let playing = false, playT = 0, wallStart = 0, tStart = 0, rafId = 0, fpsAcc = [], lastFrameWall = 0;
function curTime() {
  if (!playing) return playT;
  if (!aud.paused && aud.readyState >= 2 && !aud.error) return aud.currentTime;
  return tStart + (performance.now() - wallStart) / 1000;
}
function setTime(t) {
  playT = clamp(t, 0, DURATION);
  if (playing) { tStart = playT; wallStart = performance.now(); try { aud.currentTime = playT; } catch (e) {} }
  else { try { aud.currentTime = playT; } catch (e) {} }
  draw(playT);
}
function draw(t) {
  const info = renderAt(Math.min(t, DURATION - 1e-4));
  scrub.value = t.toFixed(3);
  timeEl.textContent = `${t.toFixed(2)} / ${DURATION.toFixed(2)}`;
  if (!hud.classList.contains('off')) {
    const now = performance.now(); if (lastFrameWall) { fpsAcc.push(1000 / (now - lastFrameWall)); if (fpsAcc.length > 30) fpsAcc.shift(); } lastFrameWall = now;
    const fps = fpsAcc.length ? fpsAcc.reduce((a, b) => a + b, 0) / fpsAcc.length : 0;
    const s = info.shot;
    hud.textContent = `shot ${s.n}/18  ${s.name}\nstage ${s.stage}\nt ${t.toFixed(3)} s   frame ${Math.floor(t * FPS)}\nshot ${(s.f0 / FPS).toFixed(3)}-${(s.f1 / FPS).toFixed(3)} s\nrender scale ${QUALITY.scale}   ${fps.toFixed(0)} fps`;
  }
}
function loop() {
  if (!playing) return;
  let t = curTime();
  if (t >= DURATION - 1e-3 || aud.ended) { // loop on end
    t = 0; tStart = 0; wallStart = performance.now(); try { aud.currentTime = 0; aud.play().catch(() => {}); } catch (e) {}
  }
  playT = t; draw(t);
  rafId = requestAnimationFrame(loop);
}
function play() {
  if (playing) return;
  if (playT >= DURATION - 0.01) playT = 0;
  playing = true; tStart = playT; wallStart = performance.now();
  try { aud.currentTime = playT; } catch (e) {}
  aud.play().catch(() => {});
  btn.innerHTML = '&#10074;&#10074; Pause';
  loop();
}
function pause() {
  if (!playing) return;
  playT = curTime(); playing = false; aud.pause(); cancelAnimationFrame(rafId);
  btn.innerHTML = '&#9654; Play'; draw(playT);
}
btn.onclick = () => (playing ? pause() : play());
scrub.oninput = () => setTime(parseFloat(scrub.value));
window.addEventListener('keydown', (e) => {
  if (e.key === 'h' || e.key === 'H') hud.classList.toggle('off');
  if (e.key === ' ') { e.preventDefault(); playing ? pause() : play(); }
  if (e.key === 'ArrowRight') setTime(curTime() + (e.shiftKey ? 1 : 1 / FPS));
  if (e.key === 'ArrowLeft') setTime(curTime() - (e.shiftKey ? 1 : 1 / FPS));
});
let idleT = 0;
window.addEventListener('mousemove', () => { ui.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => playing && ui.classList.add('idle'), 2200); });
if (!QUALITY.final) {
  // live preview: render at a reduced internal resolution for >=30 fps
  QUALITY.scale = parseFloat(urlq.get('scale') || '0.6');
  RW = Math.round(W * QUALITY.scale); RH = Math.round(H * QUALITY.scale); allocTargets();
}
window.__boot = boot();
