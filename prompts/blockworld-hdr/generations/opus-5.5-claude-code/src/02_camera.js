// ------------------------------------------------------------- camera path --
// One continuous move: low over the river toward the waterfall and the sun,
// past the village and over the bridge, swing into the cave (ore + lava fall),
// then pull back out and crane up into the wide shot of the valley.
// [t, position, look target, vertical fov, focus distance, aperture, exposure EV, roll]
const CAM_KEYS = [
  [-1.0, [-11.6, 42.55, 98.0], [-6.0, 49.0, -50.0], 40, 60, 0.25, 0.0, 0.0],
  [ 0.0, [-11.3, 42.6,  88.0], [-6.0, 49.0, -50.0], 40, 60, 0.25, 0.0, 0.0],
  [ 2.0, [ -7.6, 43.2,  67.0], [-3.0, 48.5, -40.0], 40, 60, 0.25, 0.0, -0.01],
  [ 3.6, [ -1.6, 45.0,  45.0], [12.0, 46.0, -6.0],  42, 40, 0.4,  0.0, 0.02],
  [ 5.0, [  1.0, 47.4,  27.0], [-20.0, 47.0, 0.0],  44, 30, 0.3,  0.1, -0.05],
  [ 6.3, [-12.0, 47.2,  14.0], [-45.0, 46.5, 15.0], 45, 24, 0.5,  0.3, -0.04],
  [ 7.4, [-26.0, 47.0,  10.5], [-55.0, 46.5, 22.0], 47, 22, 0.8,  0.6, -0.02],
  [ 8.4, [-35.0, 47.0,  12.5], [-62.0, 47.0, 29.0], 48, 20, 1.0,  0.9, 0.0],
  [ 9.2, [-39.5, 47.2,  15.2], [-64.0, 47.5, 30.5], 48, 20, 1.0,  1.0, 0.01],
  [10.0, [-36.0, 48.6,  12.4], [-91.0, 47.0, 36.4], 47, 22, 0.6,  0.8, 0.02],
  [11.0, [-15.0, 54.0,  19.0], [-92.0, 40.0, -6.0], 50, 30, 0.0, 0.3, 0.01],
  [12.6, [  0.0, 72.0,  48.0], [-45.0, 58.0, -90.0], 51, 150, 0.0, 0.05, 0.0],
  [14.0, [ 18.0, 90.0,  76.0], [-40.0, 62.0, -113.0], 54, 200, 0.0, 0.0, 0.0],
  [15.0, [ 22.0, 94.0,  82.0], [-38.0, 63.0, -110.0], 54, 200, 0.0, 0.0, 0.0],
];

function hermiteKeys(t, getter) {
  const K = CAM_KEYS;
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const k0 = K[Math.max(i - 1, 0)], k1 = K[i], k2 = K[i + 1], k3 = K[Math.min(i + 2, K.length - 1)];
  const t1 = k1[0], t2 = k2[0];
  const u = clamp((t - t1) / (t2 - t1), 0, 1);
  const v0 = getter(k0), v1 = getter(k1), v2 = getter(k2), v3 = getter(k3);
  const dt = t2 - t1;
  const out = [];
  for (let c = 0; c < v1.length; c++) {
    const m1 = (v2[c] - v0[c]) / Math.max(k2[0] - k0[0], 1e-3) * dt;
    const m2 = (v3[c] - v1[c]) / Math.max(k3[0] - k1[0], 1e-3) * dt;
    const u2 = u * u, u3 = u2 * u;
    out.push((2 * u3 - 3 * u2 + 1) * v1[c] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * v2[c] + (u3 - u2) * m2);
  }
  return out;
}
function cameraAt(t) {
  const p = hermiteKeys(t, k => k[1]);
  const l = hermiteKeys(t, k => k[2]);
  const s = hermiteKeys(t, k => [k[3], k[4], k[5], k[6], k[7]]);
  return { pos: new THREE.Vector3(p[0], p[1], p[2]), target: new THREE.Vector3(l[0], l[1], l[2]), fov: s[0], focus: s[1], aperture: s[2], ev: s[3], roll: s[4] };
}
// dense samples of the path (used for tree clearance, grass placement, collision checks)
const CAM_SAMPLES = [];
for (let t = 0; t <= DURATION + 1e-6; t += 0.05) CAM_SAMPLES.push(cameraAt(t).pos);
function distToCamPath(x, y, z) {
  let best = 1e9;
  for (const p of CAM_SAMPLES) { const dx = p.x - x, dy = p.y - y, dz = p.z - z; const d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
  return Math.sqrt(best);
}
function distToCamPathXZ(x, z) {
  let best = 1e9;
  for (const p of CAM_SAMPLES) { const dx = p.x - x, dz = p.z - z; const d = dx * dx + dz * dz; if (d < best) best = d; }
  return Math.sqrt(best);
}
