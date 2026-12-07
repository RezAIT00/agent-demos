// ------------------------------------------------------------------ scene: the server (mm)
const SERVER = (() => {
  const path = track([
    { t: 39.80, p: [118, 34, -378], q: [92, 11, -300], f: 50 },
    { t: 40.15, p: [96, 86, -262], q: [-20, 4, -105], f: 52 },
    { t: 40.52, p: [-178, 92, -102], q: [-80, 6, -34], f: 50 },
    { t: 40.86, p: [-52, 104, 70], q: [-8, 0, 214], f: 52 },
    { t: 41.20, p: [3, 11.5, 251], q: [0, 3, 262.5], f: 46 },
  ]);
  const camAt = (t) => { const c = path(t); c.d = Math.max(4, V.len(V.sub(c.q, c.p))); return c; };
  // millimetres our data has run along the board
  const head = catmull([39.8, 40.15, 40.45, 40.7, 40.95, 41.2], [10, 150, 285, 380, 520, 640]);

  registerScene('server', {
    tiles: 3,
    uniforms: () => ({ uHead: { value: 0 }, uHeadGain: { value: 1 } }),
    update(u, layer) { u.uHead.value = head(layer.t); u.uHeadGain.value = 1; },
  });
  return { camAt };
})();
