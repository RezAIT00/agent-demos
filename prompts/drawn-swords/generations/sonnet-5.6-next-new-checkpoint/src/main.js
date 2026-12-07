// Entry: window.DURATION and window.renderAt(t) draw any instant of the film on its own.
initFilm();
window.DURATION = NF / FPS;
window.renderAt = (t) => { drawFrame(Math.floor(t * FPS + 1e-4)); };
// tools: render frame f and hand back a picture of it
window.snapshot = (f, scale = 1, quality = 0.92) => {
  drawFrame(f);
  if (scale === 1) return VIEW.toDataURL('image/jpeg', quality);
  const c = cached('snap' + scale, () => mkCanvas(Math.round(W * scale), Math.round(H * scale)));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(VIEW, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
};
window.READY = true;
// opened by hand, it plays
if (!/[?&]still/.test(location.search) && !navigator.webdriver) {
  let t0 = null;
  const loop = (now) => {
    if (t0 === null) t0 = now;
    window.renderAt(((now - t0) / 1000) % window.DURATION);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
