// ------------------------------------------------------------------ scene: the data hall (m)
const DATAHALL = (() => {
  const path = track([
    { t: 37.60, p: [0.04, 3.62, 12.4], q: [0.02, 1.2, 8.2], f: 64 },
    { t: 38.10, p: [-0.12, 2.02, 8.7], q: [0.16, 1.55, 3.0], f: 60 },
    { t: 38.75, p: [0.06, 1.66, 4.0], q: [0.3, 1.45, -2.2], f: 56 },
    { t: 39.35, p: [-0.34, 1.52, 1.1], q: [0.62, 1.33, -0.12], f: 50 },
    { t: 39.80, p: [0.56, 1.327, 0.045], q: [0.9, 1.322, -0.02], f: 46 },
  ]);
  const camAt = (t) => { const c = path(t); c.d = Math.max(0.06, V.len(V.sub(c.q, c.p))); return c; };
  // our light: distance still to run, measured as z along the tray then metres down the drop lead
  const head = catmull([37.6, 38.2, 38.8, 39.2, 39.55, 39.8], [14, 7.5, 1.6, 0.0, -0.9, -1.5]);

  registerScene('datahall', {
    tiles: 3,
    uniforms: () => ({ uHead: { value: 14 }, uHeadGain: { value: 1 } }),
    update(u, layer) {
      u.uHead.value = head(layer.t);
      u.uHeadGain.value = 1 - smooth(39.65, 39.8, layer.t);
    },
  });
  return { camAt };
})();
