// ------------------------------------------------------------------ scene: through the display (um)
const STACK = (() => {
  // continue exactly where the macro lens ended (its dive point, in micrometres)
  const origin = [THUMB.dive[0] * 1000, THUMB.dive[2] * 1000];
  registerScene('stack', {
    tiles: 2,
    uniforms: () => ({
      uOrigin: { value: new THREE.Vector2() }, uScanY: { value: 1e9 }, uHeart: { value: 0 }, uHeartScale: { value: 1000 }, uWarm: { value: 0 }, uSoftK: { value: 0 }, uBuild: { value: 1 },
    }),
    update(u, layer) {
      const p = layer.p;
      u.uOrigin.value.set(...(p.origin || origin));
      u.uScanY.value = p.scanY ?? 1e9;
      u.uHeart.value = p.heart || 0;
      u.uHeartScale.value = p.heartScale || 1000;
      u.uWarm.value = p.warm || 0;
      u.uSoftK.value = p.soft || 0;
      u.uBuild.value = p.build ?? 1;
    },
  });

  const d0 = V.norm([-0.12, 0.95, 0.3]);
  const start = V.mul(d0, 550); // matches the end of the macro dive
  // height above the emitting layer, interpolated in log space for a steady zoom
  const H = catmull([5.2, 5.55, 5.95, 6.3, 6.5, 6.8], [Math.log(start[1] + 620), Math.log(420), Math.log(95), Math.log(30), Math.log(16), Math.log(9)]);
  const camAt = (t) => {
    const s = smooth(5.2, 6.2, t);
    const h = Math.exp(H(t));
    let y = -620 + h;
    // slip between the pixels and out over the transistor layer
    const below = smooth(6.27, 6.45, t);
    y = lerp(y, -626.5, below);
    const dir = V.norm(V.lerp(d0, [-0.34, 0.62, 0.7], s));
    const q0 = [lerp(0, 46, s), -620, lerp(0, -28, s)];
    const drift = [Math.max(0, t - 5.2) * 38, 0, -Math.max(0, t - 5.2) * 54];
    const hh = Math.max(y + 620, 0);
    let p = [q0[0] + drift[0] + dir[0] / dir[1] * hh, y, q0[2] + drift[2] + dir[2] / dir[1] * hh];
    if (t < 5.45) { const k = smooth(5.2, 5.45, t); p = V.lerp([start[0], start[1], start[2]], p, k); p[1] = lerp(start[1] - (t - 5.2) * 900, p[1], k); }
    let q = [q0[0] + drift[0], -620, q0[2] + drift[2]];
    if (t < 5.45) q = V.lerp([0, 0, 0], q, smooth(5.2, 5.45, t));
    // once below the emitters, look out along the backplane
    q = V.lerp(q, [p[0] + 26, -640, p[2] - 40], below);
    // skim forward, then nose down into the substrate
    const skim = smooth(6.35, 6.82, t);
    p = V.add(p, [14 * skim, 0, -22 * skim]);
    q = V.add(q, [14 * skim, 0, -22 * skim]);
    const dive = smooth(6.62, 6.82, t);
    p = V.lerp(p, [p[0] + 6, -646, p[2] - 10], dive);
    q = V.lerp(q, [p[0] + 5, -660, p[2] - 8], dive);
    return { p, q, f: 28 + 16 * smooth(5.4, 6.1, t), d: lerp(V.len(V.sub(q, p)), 26, smooth(6.3, 6.55, t)) };
  };
  return { camAt, origin };
})();
