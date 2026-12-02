// ── village layout (globe-local coordinates, sphere centre = origin) ─────────
const R_OUT = 1.0;        // outer glass radius
const R_IN = 0.955;       // water radius
const POND = { x: 0.245, z: 0.365, rx: 0.19, rz: 0.128, y: -0.433 };
const TRACK_R = 0.668;
const STREAM = [[0.075, 0.395], [-0.03, 0.437], [-0.15, 0.468], [-0.265, 0.505], [-0.375, 0.492], [-0.47, 0.468], [-0.585, 0.488], [-0.74, 0.505]];
const PLACE = {
  cottage: { x: -0.206, z: 0.035, yaw: -0.30 },
  chapel: { x: 0.14, z: -0.285, yaw: -0.08 },
  xmas: { x: 0.318, z: 0.082 },
  lamp: { x: -0.04, z: 0.282 },
  bridge: { x: -0.152, z: 0.468 },
  snowman: { x: -0.408, z: 0.305 },
  fox: { x: -0.498, z: 0.222 },
  deer: { x: 0.525, z: 0.185 },
};
const PINES = [
  // x, z, height, radius  (kept clear of the train's loading gauge)
  [-0.430, -0.248, 0.585, 0.172],
  [-0.212, -0.462, 0.505, 0.148],
  [-0.540, -0.035, 0.360, 0.100],
  [0.438, -0.272, 0.505, 0.152],
  [0.546, -0.012, 0.340, 0.104],
  [-0.048, -0.335, 0.315, 0.100],
  [0.312, -0.468, 0.325, 0.102],
  [-0.398, -0.428, 0.300, 0.088],
  [0.082, -0.562, 0.290, 0.096],
  [-0.216, -0.742, 0.168, 0.052],
  [0.528, -0.562, 0.170, 0.050],
  [0.262, -0.728, 0.140, 0.044],
  [-0.500, -0.575, 0.150, 0.046],
];

function hillBase(x, z) {
  let h = -0.43 + 0.115 * sstep(0.06, -0.56, z);
  h += 0.028 * Math.exp(-((x + 0.5) ** 2 + (z + 0.3) ** 2) / 0.03);
  h += 0.022 * Math.exp(-((x - 0.46) ** 2 + (z + 0.34) ** 2) / 0.025);
  return h;
}
const trackY = (th) => hillBase(Math.cos(th) * TRACK_R, Math.sin(th) * TRACK_R) + 0.002;
function distPoly(poly, x, z) {
  let best = 1e9;
  for (let i = 0; i < poly.length - 1; i++) {
    const ax = poly[i][0], az = poly[i][1], bx = poly[i + 1][0], bz = poly[i + 1][1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}
const pondDist = (x, z) => {
  const a = Math.atan2(z - POND.z, x - POND.x);
  const wob = 1 + 0.055 * Math.sin(a * 3 + 1.2) + 0.035 * Math.sin(a * 5 + 4.0);
  return Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) / wob;
};
// smooth ground height (used by physics, placement and the mesh)
function groundH(x, z) {
  let h = hillBase(x, z) + (fbm(x * 8.3 + 4.1, 0.3, z * 8.3 + 9.2, 3) - 0.44) * 0.03;
  const r = Math.hypot(x, z);
  const td = Math.abs(r - TRACK_R);
  if (td < 0.062) h = lerp(h, trackY(Math.atan2(z, x)), sstep(0.062, 0.03, td));
  const pd = pondDist(x, z);
  if (pd < 1.5) {
    const bank = Math.exp(-(((pd - 1.17) / 0.12) ** 2)) * 0.011;
    h = lerp(h, POND.y - 0.012, sstep(1.16, 0.97, pd)) + bank;
  }
  const sd = distPoly(STREAM, x, z);
  if (sd < 0.062 && pd > 0.98) {
    h -= 0.022 * sstep(0.05, 0.022, sd);
    h += 0.004 * Math.exp(-(((sd - 0.052) / 0.009) ** 2));
  }
  if (r > 0.755) h -= sstep(0.755, 0.86, r) * 0.055;
  return h;
}
const gy = (x, z) => groundH(x, z);

// ── collision proxies for the snow (globe-local) ─────────────────────────────
const COLL = [];
const collBox = (m, hx, hy, hz, round = 0.006) => COLL.push({ type: 'box', m: m.clone(), h: [hx, hy, hz], round });
const collRoof = (m, halfLen, halfSpan, rise) => COLL.push({ type: 'roof', m: m.clone(), halfLen, halfSpan, rise }); // ridge along local X
const collCone = (x, y, z, r1, r2, h) => COLL.push({ type: 'cone', p: [x, y, z], r1, r2, h });
const collSphere = (x, y, z, r) => COLL.push({ type: 'sphere', p: [x, y, z], r });
const collCapsule = (a, b, r) => COLL.push({ type: 'capsule', a, b, r });

// animated things collected here: each is fn(t, state)
const ANIM = [];
// positions of warm lights inside the globe, in globe-local coords
const VLIGHTS = {};
