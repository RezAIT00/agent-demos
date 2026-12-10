// ───────────────────────── world layout: seven slices of land ─────────────────────────
const RED = 0, ORANGE = 1, YELLOW = 2, GREEN = 3, BLUE = 4, INDIGO = 5, VIOLET = 6;
const R_TIP = 650;         // where the exit beams first touch down
const R_END = 13000;       // beyond this the slices run into the haze
const CLOUD_TOP = -26;
const SLAB_BOTTOM = -58;

const LANDS = BANDS.map((b, i) => {
  const az0 = EDGE_AZ[i], az1 = EDGE_AZ[i + 1];
  return { i, key: b.key, az0, az1, azc: (az0 + az1) / 2, daz: az1 - az0 };
});
const gapHalf = (i, v) => Math.min(3.0, LANDS[i].daz * v * 0.06);
const halfWidth = (i, v) => LANDS[i].daz * v / 2 - gapHalf(i, v);
function world(i, u, v) { const a = LANDS[i].azc + u / v; return [v * Math.sin(a), -v * Math.cos(a)]; }
function localOf(x, z) {
  const v = Math.hypot(x, z), az = Math.atan2(x, -z);
  for (const L of LANDS) {
    if (az >= L.az0 && az < L.az1) return { i: L.i, u: (az - L.azc) * v, v };
  }
  return null;
}
// Local coordinates of a world point in a given land (even if outside it).
function toLocal(i, x, z) { const v = Math.hypot(x, z); return [(Math.atan2(x, -z) - LANDS[i].azc) * v, v]; }
// A point at the camera-relative spot, expressed in the local frame of whatever land it falls in.
function camSpot(t, fwd, right) {
  const p = relToCam(t, fwd, right, 0);
  const l = localOf(p[0], p[2]);
  return { x: p[0], z: p[2], i: l ? l.i : -1, u: l ? l.u : 0, v: l ? l.v : Math.hypot(p[0], p[2]) };
}

// ── closed-form centre lines (mirrored in GLSL below) ──
const canyonU = (v) => 11 * Math.sin((v - 4490) / 85) - 2 + 4 * Math.sin((v - 4490) / 31) * smooth(90, 260, Math.abs(v - 4500));
const roadU = (v) => 6.5 * Math.sin((v - 4700) / 41) + 2.0 * Math.sin((v - 4700) / 17);
const trackU = (v) => -1.5 + 3.0 * Math.sin((v - 4800) / 55);
const indigoRiverV = (u) => 5322 + 0.35 * u + 14 * Math.sin(u / 37);

// ── waterfall / temple / monastery anchors ──
const FALL = { u: 6, v: 5196, top: 52, width: 11 };
const TEMPLE = { u: 54, v: 5186, base: 9 };
const MONASTERY = (() => {
  const s = camSpot(31.6, 150, 24);
  return { u: clamp(s.i === VIOLET ? s.u : 20, -200, 220), v: s.v };
})();

// Islands of the blue land: [u, v, radius, height]
const ISLANDS = (() => {
  const list = [];
  const add = (t, f, r, R, H) => { const s = camSpot(t, f, r); const [u, v] = toLocal(BLUE, s.x, s.z); list.push([u, v, R, H]); };
  add(19.6, 95, -34, 24, 11);
  add(21.4, 120, 24, 30, 15);
  add(22.6, 130, -40, 20, 8);
  add(23.4, 95, 38, 17, 6);
  const r = rng(4411);
  for (let k = 0; k < 46; k++) {
    const v = r.range(1500, 11000), hw = halfWidth(BLUE, v);
    const R = r.range(10, 38);
    const u = r.range(-hw + R * 0.7, hw - R * 0.7);
    if (v > 5080 && v < 5420) continue;
    list.push([u, v, R, r.range(3, 16)]);
  }
  return list;
})();
const LIGHTHOUSE = (() => { const s = camSpot(21.9, 150, -16); const [u, v] = toLocal(BLUE, s.x, s.z); return { u, v }; })();
ISLANDS.push([LIGHTHOUSE.u, LIGHTHOUSE.v, 11, 3.2]);

// ── terrain heights, metres. (u across, v along) per land ──
function terraceStep(t, n) {
  const q = t * n, f = q - Math.floor(q);
  return (Math.floor(q) + smooth(0.6, 0.97, f)) / n;
}
function hRed(u, v) {
  const p = 9 + 4 * fbm2(u / 45, v / 70, 4);
  const m = fbm2(u / 34 + 3.1, v / 52, 4);
  const far = smooth(5200, 7000, v);
  let top = p + smooth(0.1, 0.17, m) * (11 + 14 * far) + smooth(0.27, 0.31, m) * (9 + 22 * far);
  const wob = 2.6 * noise2(v / 13, u / 13) + 1.0 * noise2(v / 4.2, u / 4.2);
  const d = Math.abs(u - canyonU(v)) + wob;
  const fw = 8.5 + 2.2 * noise2(v / 60, 1.7), ww = fw + 17;
  const t = sat((d - fw) / (ww - fw));
  let h = lerp(-22, top, terraceStep(t, 5));
  if (d < 5) h -= 1.4 * smooth(5, 2.5, d);
  h += 0.35 * noise2(u / 3.1, v / 3.1);
  return h;
}
function hOrange(u, v) {
  const base = 7 + 6.5 * fbm2(u / 55, v / 90, 3);
  let h = base + 2.4 * fbm2(u / 17, v / 17, 3);
  const d = Math.abs(u - roadU(v));
  h = lerp(base, h, smooth(3, 11, d));
  return h;
}
function hYellow(u, v) {
  return 4 + 2.4 * fbm2(u / 70, v / 160, 3) + 0.18 * noise2(u / 3, v / 3);
}
// the lip of the waterfall cliff: buttresses and clefts, kept clean where the water drops
function cliffEdgeV(u) {
  const rough = smooth(6, 15, Math.abs(u - FALL.u));
  return FALL.v + (15 * noise2(u / 21, 0.3) + 8 * noise2(u / 7.5, 2.3) + 3.2 * noise2(u / 2.8, 5.1)) * rough + Math.abs(u - FALL.u) * 0.18;
}
function greenPlateau(u, v) {
  const vc = cliffEdgeV(u);
  return smooth(vc - 2.0, vc + 3.0, v) * smooth(-96, -62, u) * smooth(52, 30, u) * smooth(5520, 5300, v);
}
// the jungle river swings out across the flight path and broadens into a lazy reach
const GREEN_BENDS = [[4300, -20], [4900, -22], [4955, -18], [4995, -14], [5030, -12], [5060, -23], [5086, -31], [5110, -27], [5136, -10], [5162, 4], [5196, 6], [5260, 6]];
const greenBendS = monotoneSpline(GREEN_BENDS.map((k) => k[0]), GREEN_BENDS.map((k) => k[1]));
const greenRiverU = (v) => greenBendS(clamp(v, 4300, 5260));
const greenRiverW = (v) => 8.5 * smooth(5015, 5055, v) * smooth(5158, 5122, v);
function hGreen(u, v) {
  let h = 8 + 9 * fbm2(u / 60, v / 75, 4) + 2.2 * fbm2(u / 15, v / 15, 3);
  // flight corridor: keep the canopy below the camera
  h = lerp(h, 5 + 2.2 * fbm2(u / 15, v / 15, 3), smooth(5250, 5160, v) * smooth(4930, 5010, v) * 0.7);
  if (v < FALL.v + 4) {
    const dr = Math.abs(u - greenRiverU(v));
    h = lerp(-1.6, h, smooth(5, 13, dr - greenRiverW(v)));
    const dp = Math.hypot(u - FALL.u, (v - (FALL.v - 12)) * 1.1);
    h = lerp(-3, h, smooth(13, 21, dp));
  }
  const dt = Math.hypot(u - TEMPLE.u, v - TEMPLE.v);
  h = lerp(TEMPLE.base, h, smooth(22, 36, dt));
  const pl = greenPlateau(u, v);
  if (pl > 0) {
    const rim = smooth(8, 18, Math.abs(u - FALL.u));
    let top = FALL.top + 6 * fbm2(u / 30, v / 40, 3) + rim * (9 * noise2(u / 17, v / 29 + 7.7) + 3 * noise2(u / 5.5, v / 8));
    const gully = smooth(7, 3, Math.abs(u - FALL.u)) * smooth(5300, 5220, v);
    top -= 2.5 * gully;
    h = lerp(h, top, pl) + pl * (1 - pl) * 5 * noise2(u / 4, h / 5);
  }
  h += smooth(5700, 7000, v) * 40 * Math.max(0, fbm2(u / 190, v / 260, 4) + 0.1);
  return h;
}
function hBlue(u, v) {
  let h = -9.5 + 4.5 * fbm2(u / 45, v / 60, 4) + 0.9 * fbm2(u / 8, v / 8, 3);
  const reef = smooth(0.05, 0.35, fbm2(u / 28 + 9, v / 36, 3));
  h = lerp(h, -2.6 + 0.8 * noise2(u / 4, v / 4), reef * 0.85);
  for (const [iu, iv, R, H] of ISLANDS) {
    if (Math.abs(v - iv) > R * 3 || Math.abs(u - iu) > R * 3) continue;
    const wob = 1 + 0.22 * noise2((u - iu) / (R * 0.45) + iu, (v - iv) / (R * 0.45));
    const d = Math.hypot(u - iu, v - iv) / (R * wob);
    if (d < 2.6) {
      const shelf = lerp(-1.4 + 0.5 * noise2(u / 5, v / 5), h, smooth(1.15, 2.6, d));
      h = Math.max(h, shelf);
    }
    if (d < 1.25) {
      const beach = lerp(1.3, -1.2, smooth(0.78, 1.25, d));
      const hill = d < 0.8 ? H * Math.pow(1 - (d / 0.8) ** 2, 1.4) * (0.8 + 0.3 * fbm2(u / 9, v / 9, 3)) : 0;
      h = Math.max(h, beach + hill);
    }
  }
  return h;
}
function hIndigo(u, v) {
  const dr = Math.abs(v - indigoRiverV(u));
  return lerp(-4.5, 2.0, smooth(10, 12.5, dr));
}
function monasteryHill(u, v) {
  const d = Math.hypot(u - MONASTERY.u, v - MONASTERY.v);
  return 13 * smooth(70, 26, d);
}
function hViolet(u, v) {
  let h = 4 + 4.5 * fbm2(u / 80, v / 120, 3) + 0.7 * fbm2(u / 14, v / 14, 2);
  const mh = monasteryHill(u, v);
  h = lerp(h, 7, smooth(0, 6, mh)) + mh;
  const m = smooth(5950, 8100, v);
  if (m > 0) {
    const wx = u + 120 * noise2(u / 420, v / 520), wv = v + 160 * noise2(u / 380 + 7, v / 470);
    const ridge = Math.pow(ridged2(wx / 560, wv / 640, 6), 2.4);
    const mass = 0.55 + 0.75 * Math.max(0, fbm2(u / 900 + 2, v / 1500, 3) + 0.25);
    h += m * ridge * 520 * mass * smooth(R_END, 10500, v);
    h += m * 6 * noise2(u / 21, v / 21) * ridge;
  }
  return h;
}
const HEIGHT_FN = [hRed, hOrange, hYellow, hGreen, hBlue, hIndigo, hViolet];
const heightAt = (i, u, v) => HEIGHT_FN[i](u, v);
function groundAt(x, z) { const l = localOf(x, z); return l ? heightAt(l.i, l.u, l.v) : CLOUD_TOP; }

// Water bodies other than the open sea: y level of the water surface.
const RED_RIVER_Y = -22.55, GREEN_RIVER_Y = -0.55, INDIGO_RIVER_Y = -0.9;

// ── yellow fields: 0 sunflowers, 1 ripe wheat, 2 stubble (cut), 3 track, 4 meadow with poppies ──
const COMBINE = { u: -7.2, v0: 4860, speed: 2.6, width: 7.4, from: 4838 };
const combineV = (t) => COMBINE.v0 + COMBINE.speed * (t - 9);
function yellowField(u, v) {
  const tr = Math.abs(u - trackU(v));
  if (tr < 1.5) return 3;
  const k = Math.floor((v + 11 * noise2(u / 31, v / 53)) / 58);
  const side = u > trackU(v) ? 1 : 0;
  let type = hash2i(k, side, 17) < 0.55 ? 0 : 1;
  if (v > 4780 && v < 4856) type = side ? 1 : 0;
  if (v >= 4856 && v < 4932) type = side ? 0 : 1;
  if (v >= 4932 && v < 5010) type = side ? 0 : 0;
  const border = Math.abs(((v + 11 * noise2(u / 31, v / 53)) % 58) - 0);
  if (border < 2.2 && !(v > 4840 && v < 4940)) type = 4;
  if (tr < 3.0) type = 4;
  return type;
}
// violet: lavender rows run along this local direction (radians from +v toward +u)
const LAV_ANGLE = 31 * DEG;
const LAV_SPACING = 2.1;
const lavRowCoord = (u, v) => (u * Math.cos(LAV_ANGLE) - (v - 5360) * Math.sin(LAV_ANGLE)) / LAV_SPACING;

// ── orange: pumpkin patches beside the village road [u, v, halfU, halfV] ──
const PUMPKIN_PATCHES = [[12, 4718, 7, 13], [-13, 4776, 7, 14], [12, 4832, 6, 11], [-12, 4640, 6, 10]];
function pumpkinPatch(u, v) {
  let w = 0;
  for (const [pu, pv, hu, hv] of PUMPKIN_PATCHES) w = Math.max(w, smooth(hu + 1.2, hu - 1.2, Math.abs(u - pu)) * smooth(hv + 1.2, hv - 1.2, Math.abs(v - pv)));
  return w;
}
// ── indigo: city blocks on a 23 x 31 m grid, some left as parks ──
const CITY_BU = 23, CITY_BV = 31, CITY_STREET = 5.2;
const cityBlock = (u, v) => [Math.floor((u + 200) / CITY_BU), Math.floor(v / CITY_BV)];
const isPark = (iu, iv) => hash2i(iu, iv, 5) < 0.13;
function parkWeight(u, v) { const [a, b] = cityBlock(u, v); return isPark(a, b) ? 1 : 0; }
// ── violet: where lavender grows, the paths between, and meadows ──
const JACARANDA_AVENUE = (() => { const s = camSpot(32.2, 70, 6); return { u: s.u, v: s.v }; })();
const WISTERIA = (() => {
  // two pergola tunnels laid along the camera's low pass
  const pts = [];
  for (let t = 30.45; t <= 31.46; t += 0.1) { const p = CAM(t).pos; const [u, v] = toLocal(VIOLET, p[0], p[2]); pts.push([u, v]); }
  return pts;
})();
function distToPath(u, v, pts) {
  let d = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const dx = bx - ax, dy = by - ay;
    const t = sat(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1));
    d = Math.min(d, Math.hypot(u - ax - dx * t, v - ay - dy * t));
  }
  return d;
}
function violetPaths(u, v) {
  let d = distToPath(u, v, WISTERIA);
  d = Math.min(d, Math.abs((v - JACARANDA_AVENUE.v) - 0.35 * (u - JACARANDA_AVENUE.u)) * 0.944);
  d = Math.min(d, Math.abs(u - MONASTERY.u - 14 * Math.sin((v - MONASTERY.v) / 60)) + (v > MONASTERY.v ? 1e9 : 0));
  return d;
}
function violetWeights(u, v, h) {
  const path = smooth(3.2, 2.2, violetPaths(u, v));
  const mtn = smooth(22, 40, h);
  const dm = Math.hypot(u - MONASTERY.u, v - MONASTERY.v);
  const patch = fbm2(u / 120 + 11, v / 160, 3);
  let lav = smooth(-0.22, -0.16, patch);
  if (v > 5280 && v < 5600 && Math.abs(u) < 190) lav = 1;
  lav *= (1 - mtn) * smooth(30, 36, dm) * (1 - path) * smooth(900, 1200, v);
  lav *= smooth(4.5, 6.5, violetPaths(u, v));
  const meadow = (1 - lav) * (1 - path) * (1 - mtn);
  return { lav, path, meadow };
}

// GLSL copies of the closed-form lines used by the terrain shader.
const LAYOUT_GLSL = /* glsl */`
float canyonU(float v){ return 11.0*sin((v-4490.0)/85.0)-2.0+4.0*sin((v-4490.0)/31.0)*smoothstep(90.0,260.0,abs(v-4500.0)); }
float roadU(float v){ return 6.5*sin((v-4700.0)/41.0)+2.0*sin((v-4700.0)/17.0); }
float trackU(float v){ return -1.5+3.0*sin((v-4800.0)/55.0); }
float indigoRiverV(float u){ return 5322.0+0.35*u+14.0*sin(u/37.0); }
float lavRow(float u,float v){ return (u*${Math.cos(LAV_ANGLE).toFixed(6)}-(v-5360.0)*${Math.sin(LAV_ANGLE).toFixed(6)})/${LAV_SPACING.toFixed(3)}; }
`;
