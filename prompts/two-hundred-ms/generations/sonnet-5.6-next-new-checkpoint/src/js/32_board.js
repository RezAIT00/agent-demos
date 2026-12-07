// ------------------------------------------------------------------ scene: logic board (mm)
const BOARD = (() => {
  registerScene('board', {
    tiles: 2,
    uniforms: () => ({ uGlow: { value: 1 } }),
    update(u, layer) { u.uGlow.value = 0.8 + 0.35 * Math.sin(layer.t * 9.0) * 0.4 + 0.2; },
  });
  const cam = track([
    { t: 6.8, p: [13.0, 17.0, 23.0], q: [-1.0, 0.0, 1.0], f: 36 },
    { t: 7.25, p: [10.2, 6.6, 15.8], q: [-0.4, 0.4, 3.2], f: 38 },
    { t: 7.7, p: [2.7, 0.55, 9.9], q: [-0.2, 0.16, 5.8], f: 40 },
    { t: 8.05, p: [1.05, 0.15, 8.45], q: [0.05, 0.12, 4.0], f: 48 },
    { t: 8.4, p: [0.24, 0.115, 5.7], q: [-0.02, 0.19, 3.3], f: 55 },
  ]);
  const camAt = (t) => {
    const c = cam(t);
    // line up with a gap between two columns of solder balls (pitch 0.42 mm) before flying under the package
    const x = lerp(c.p[0], 0.84, smooth(7.75, 8.07, t));
    c.q[0] += x - c.p[0];
    c.p[0] = x;
    // end by lifting the lens up into the underside of the package
    const up = smooth(8.22, 8.4, t);
    c.p = V.lerp(c.p, [c.p[0], 0.205, c.p[2] - 0.18], up);
    c.q = V.lerp(c.q, [c.p[0] - 0.02, 0.9, c.p[2] - 0.5], up);
    c.d = V.len(V.sub(c.q, c.p));
    c.d = lerp(c.d, 1.05, smooth(7.9, 8.05, t)) * (1 - 0.5 * smooth(8.16, 8.34, t));
    return c;
  };
  return { camAt };
})();
