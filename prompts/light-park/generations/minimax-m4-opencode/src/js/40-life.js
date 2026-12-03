// ---------------------------------------------------------------- people
class Route {
  constructor(pts, closed) {
    this.p = pts; this.closed = closed; this.len = [0];
    const n = pts.length, m = closed ? n : n - 1;
    for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % n]; this.len.push(this.len[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.total = this.len[this.len.length - 1];
  }
  at(s, out) {
    if (this.closed) s = ((s % this.total) + this.total) % this.total;
    else { const k = Math.floor(s / this.total); s -= k * this.total; if (k % 2 === 1) s = this.total - s; }
    const L = this.len;
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (L[mid] <= s) lo = mid; else hi = mid; }
    const a = this.p[lo], b = this.p[(lo + 1) % this.p.length];
    const l = L[lo + 1] - L[lo], f = l > 0 ? (s - L[lo]) / l : 0;
    out.x = a[0] + (b[0] - a[0]) * f; out.z = a[1] + (b[1] - a[1]) * f;
    out.tx = (b[0] - a[0]) / (l || 1); out.tz = (b[1] - a[1]) / (l || 1);
    return out;
  }
}
const BODY = new Batch(BOX, 560, true);
const HEAD = new Batch(BOX, 560, true);
const P = [];
const CLOTHES = [0xff6a6a, 0x6aa0ff, 0xffd860, 0x6ae89a, 0xff8ac8, 0xffffff, 0xa87aff, 0xffa050, 0x5ae0f0, 0xc8c8d8, 0x5a78c8, 0xe8d8b8].map(srgb);
const SKINS = [0xe8b890, 0xc68e62, 0x8a5a3c, 0xf0c8a0].map(srgb);
function addWalker(route, s0, speed, lat, scale, opt = {}) {
  P.push({ route, s0, speed, lat, scale, c: pick(CLOTHES), s: pick(SKINS), ph: rand() * 6.2832, stick: opt.stick || null, balloon: opt.balloon || null, fy: opt.fy });
}
function addStander(x, z, yaw, scale, opt = {}) {
  P.push({ x, z, yaw, scale, c: opt.c || pick(CLOTHES), s: pick(SKINS), ph: rand() * 6.2832, stick: opt.stick || null, balloon: opt.balloon || null, fy: opt.fy });
}
const _rp = { x: 0, z: 0, tx: 0, tz: 0 };
const BALLOON_COLS = PAL.map((c) => [c[0] * 1.5, c[1] * 1.5, c[2] * 1.5]);
function buildPeople() {
  const prom = new Route(PROMENADE, true);
  for (let i = 0; i < 92; i++) {
    const kid = i % 5 === 0;
    addWalker(prom, rand() * prom.total, (rand() < 0.5 ? -1 : 1) * rr(1.1, 2.0), rr(-0.85, 0.85), kid ? 0.66 : rr(0.92, 1.05),
      { stick: kid ? pick(BALLOON_COLS) : null, balloon: i % 6 === 1 ? pick(BALLOON_COLS) : null });
  }
  for (let i = 0; i < 74; i++) {
    const a = rand() * 6.2832, g = 0.93 + rand() * 0.05;
    const x = Math.cos(a) * 30 * g, z = Math.sin(a) * 23 * g;
    const kid = i % 6 === 0;
    addStander(x, z, Math.atan2(-z, -x) + rr(-0.3, 0.3), kid ? 0.66 : rr(0.92, 1.05), { stick: kid ? pick(BALLOON_COLS) : null, balloon: i % 5 === 0 ? pick(BALLOON_COLS) : null });
  }
  const tun = [];
  for (let z = -31; z <= 31; z += 1) tun.push([tunnelX(z), z]);
  const rtun = new Route(tun, false);
  for (let i = 0; i < 36; i++) {
    const kid = i % 6 === 0;
    addWalker(rtun, rand() * rtun.total * 2, (rand() < 0.5 ? -1 : 1) * rr(1.2, 2.1), rr(-2.2, 2.2), kid ? 0.66 : rr(0.92, 1.05),
      { stick: kid ? pick(BALLOON_COLS) : null, balloon: i % 7 === 0 ? pick(BALLOON_COLS) : null });
  }
  for (let pi = 1; pi < PATHS.length; pi++) {
    const r = new Route(PATHS[pi].pts, false);
    const n = pi < 6 ? 9 : 8;
    for (let i = 0; i < n; i++) {
      const kid = i % 4 === 0;
      addWalker(r, rand() * r.total * 2, (rand() < 0.5 ? -1 : 1) * rr(1.1, 1.9), rr(-0.6, 0.6), kid ? 0.66 : rr(0.92, 1.05),
        { stick: kid ? pick(BALLOON_COLS) : null, balloon: i % 5 === 0 ? pick(BALLOON_COLS) : null });
    }
  }
  const ring = [];
  for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832; ring.push([CANOPY.x + Math.cos(a) * CANOPY.r, CANOPY.z + Math.sin(a) * CANOPY.r]); }
  const rring = new Route(ring, true);
  for (let i = 0; i < 12; i++) addWalker(rring, rand() * rring.total, (rand() < 0.5 ? -1 : 1) * rr(0.9, 1.5), rr(-0.4, 0.4), rr(0.92, 1.05), { fy: 9, balloon: i % 4 === 0 ? pick(BALLOON_COLS) : null });
  // couples on the footbridge
  for (const s of [-2.6, 0, 2.6]) for (const side of [-0.45, 0.45]) {
    addStander(FOOTBRIDGE.x + FOOTBRIDGE.tx * s + FOOTBRIDGE.tz * side, FOOTBRIDGE.z + FOOTBRIDGE.tz * s - FOOTBRIDGE.tx * side, Math.atan2(-FOOTBRIDGE.tz, -FOOTBRIDGE.tx) + (side > 0 ? 0.5 : -0.5), 1.0, { fy: 1, balloon: s === 0 && side > 0 ? pick(BALLOON_COLS) : null });
  }
  // food stall customers
  for (let i = 0; i < 18; i++) {
    const x = -11.5 + (i / 17) * 23 + rr(-0.4, 0.4), z = 30.4 + rr(0, 1.2);
    const kid = i % 5 === 0;
    addStander(x, z, Math.PI / 2 + rr(-0.3, 0.3), kid ? 0.66 : rr(0.92, 1.05), { stick: kid ? pick(BALLOON_COLS) : null, balloon: i % 4 === 0 ? pick(BALLOON_COLS) : null });
  }
  // ferris wheel plaza, carousel, station, tower base
  for (let i = 0; i < 16; i++) {
    const a = rand() * 6.2832, r = rr(3, 6.5);
    addStander(FERRIS.x + Math.cos(a) * r, FERRIS.z + 4 + Math.sin(a) * r * 0.6, Math.PI + rr(-0.6, 0.6), i % 4 === 0 ? 0.66 : rr(0.92, 1.05), { balloon: i % 4 === 1 ? pick(BALLOON_COLS) : null, stick: i % 4 === 0 ? pick(BALLOON_COLS) : null });
  }
  for (let i = 0; i < 12; i++) {
    const a = rand() * 6.2832, r = rr(8.3, 10.5);
    addStander(CAROUSEL.x + Math.cos(a) * r, CAROUSEL.z + Math.sin(a) * r, Math.atan2(-Math.sin(a), -Math.cos(a)), i % 4 === 0 ? 0.66 : rr(0.92, 1.05), { balloon: i % 3 === 0 ? pick(BALLOON_COLS) : null, stick: i % 4 === 0 ? pick(BALLOON_COLS) : null });
  }
  for (let i = 0; i < 6; i++) addStander(19.6 + i * 0.95, 33.6, Math.PI + rr(-0.2, 0.2), rr(0.92, 1.05), { fy: 2 });
  for (let i = 0; i < 8; i++) { const a = rand() * 6.2832, r = rr(1, 3); addStander(Math.cos(a) * r, Math.sin(a) * r, Math.atan2(-Math.sin(a), -Math.cos(a)), rr(0.92, 1.05), { fy: 3, balloon: i % 3 === 0 ? pick(BALLOON_COLS) : null }); }
}
function updatePeople(t) {
  BODY.begin(); HEAD.begin();
  for (let i = 0; i < P.length; i++) {
    const p = P[i];
    let x, z, y, yaw;
    if (p.route) {
      p.route.at(p.s0 + t * p.speed, _rp);
      x = _rp.x - _rp.tz * p.lat; z = _rp.z + _rp.tx * p.lat;
      yaw = Math.atan2(-_rp.tz, _rp.tx) + (p.speed < 0 ? Math.PI : 0);
      y = (p.fy !== undefined ? p.fy : groundH(x, z)) + Math.abs(Math.sin(t * Math.abs(p.speed) * 2.4 + p.ph)) * 0.1;
    } else {
      x = p.x; z = p.z; y = p.fy !== undefined ? p.fy : groundH(x, z);
      yaw = p.yaw + 0.22 * Math.sin(t * 0.8 + p.ph);
    }
    const sc = p.scale;
    BODY.add(x, y + 1.0 * sc, z, 0.82 * sc, 2.0 * sc, 0.56 * sc, yaw, p.c[0], p.c[1], p.c[2]);
    HEAD.add(x, y + 2.42 * sc, z, 0.78 * sc, 0.78 * sc, 0.78 * sc, yaw, p.s[0], p.s[1], p.s[2]);
    if (p.stick) {
      const w = t * 6.5 + p.ph;
      const c = p.stick;
      GLOW.add(x + Math.cos(w) * 0.55, y + 2.2 * sc + 0.3 * Math.sin(w * 1.3), z + Math.sin(w) * 0.55, 0.14, 0.9, 0.14, w, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6);
    }
    if (p.balloon) {
      const c = p.balloon;
      GLOW.add(x + 0.4 + 0.18 * Math.sin(t * 1.1 + p.ph), y + 4.0 * sc + 0.14 * Math.sin(t * 1.7 + p.ph), z + 0.2, 0.85, 1.0, 0.85, 0, c[0], c[1], c[2]);
    }
  }
}

// ---------------------------------------------------------------- boats, swans, owl, moths
const BOATS = [
  { cx: -15, cz: 2, r: 5.2, a: 0.4, w: 0.13 }, { cx: -13, cz: 3, r: 3.4, a: 2.6, w: -0.17 },
  { cx: 15, cz: -1, r: 5.0, a: 1.2, w: -0.12 }, { cx: 13.5, cz: -2.5, r: 3.2, a: 4.0, w: 0.16 },
];
function updateBoats(t) {
  const on = onAt(t, 14, 800);
  for (let i = 0; i < BOATS.length; i++) {
    const B = BOATS[i], a = B.a + B.w * t;
    const x = B.cx + Math.cos(a) * B.r, z = B.cz + Math.sin(a) * B.r * 0.8;
    const s = B.w > 0 ? 1 : -1;
    const tx = -Math.sin(a) * s, tz = Math.cos(a) * 0.8 * s, tl = Math.hypot(tx, tz);
    const yaw = Math.atan2(-tz / tl, tx / tl);
    const bob = 0.05 * Math.sin(t * 1.4 + i);
    LITB.add(x, 0.72 + bob, z, 3.0, 0.5, 1.35, yaw, 0.32, 0.2, 0.12);
    LITB.add(x + tx / tl * 1.7, 0.85 + bob, z + tz / tl * 1.7, 0.7, 0.5, 0.9, yaw, 0.28, 0.17, 0.1);
    LITB.add(x + tx / tl * 1.35, 1.6 + bob, z + tz / tl * 1.35, 0.14, 1.5, 0.14, 0, 0.2, 0.15, 0.1);
    GLOW.add(x + tx / tl * 1.35, 2.45 + bob, z + tz / tl * 1.35, 0.5, 0.6, 0.5, 0, 2.6 * on, 1.8 * on, 0.8 * on);
    addL(x + tx / tl * 1.35, 2.6, z + tz / tl * 1.35, 2.2 * on, 1.5 * on, 0.65 * on, 6);
    for (const o of [-0.75, 0.55]) {
      const px = x + tx / tl * o, pz = z + tz / tl * o;
      BODY.add(px, 1.55 + bob, pz, 0.8, 1.4, 0.55, yaw, CLOTHES[(i * 3 + (o > 0 ? 1 : 0)) % CLOTHES.length][0], CLOTHES[(i * 3 + (o > 0 ? 1 : 0)) % CLOTHES.length][1], CLOTHES[(i * 3 + (o > 0 ? 1 : 0)) % CLOTHES.length][2]);
      HEAD.add(px, 2.6 + bob, pz, 0.76, 0.76, 0.76, yaw, SKINS[(i + (o > 0 ? 1 : 0)) % 4][0], SKINS[(i + (o > 0 ? 1 : 0)) % 4][1], SKINS[(i + (o > 0 ? 1 : 0)) % 4][2]);
    }
  }
}
const SWANS = [[-17, -4, 2.6, 0.1], [12, 6, 3.0, -0.09], [-6, -11, 2.2, 0.12], [18, 2, 2.0, 0.1], [-11, 9, 2.4, -0.11]];
function updateSwans(t) {
  for (let i = 0; i < SWANS.length; i++) {
    const S = SWANS[i], a = i * 1.9 + t * S[3];
    const x = S[0] + Math.cos(a) * S[2], z = S[1] + Math.sin(a) * S[2] * 0.7;
    const s = S[3] > 0 ? 1 : -1;
    const tx = -Math.sin(a) * s, tz = Math.cos(a) * 0.7 * s, tl = Math.hypot(tx, tz);
    const yaw = Math.atan2(-tz / tl, tx / tl);
    LITB.add(x, 0.85, z, 1.5, 0.6, 0.85, yaw, 0.85, 0.85, 0.88);
    LITB.add(x + tx / tl * 0.75, 1.45, z + tz / tl * 0.75, 0.3, 1.0, 0.3, yaw, 0.85, 0.85, 0.88);
    LITB.add(x + tx / tl * 0.95, 2.0, z + tz / tl * 0.95, 0.42, 0.36, 0.36, yaw, 0.85, 0.85, 0.88);
    LITB.add(x + tx / tl * 1.25, 1.95, z + tz / tl * 1.25, 0.3, 0.16, 0.2, yaw, 0.9, 0.45, 0.05);
  }
}
const OWL = { x: 17.5, z: 29.2 };
function updateOwl(t) {
  const g = getGT(17, 27) + 1;
  const y = g + 6.2, hy = 0.7 * Math.sin(t * 0.7);
  LITB.add(OWL.x, y, OWL.z, 0.8, 1.1, 0.7, 0, 0.36, 0.24, 0.14);
  LITB.add(OWL.x, y + 0.85, OWL.z, 0.85, 0.7, 0.75, hy, 0.42, 0.29, 0.17);
  const c = Math.cos(hy), s = Math.sin(hy);
  const blink = (Math.sin(t * 1.3) > 0.96) ? 0.15 : 1;
  for (const e of [-0.22, 0.22]) GLOW.add(OWL.x + e * c + 0.39 * s, y + 0.92, OWL.z - e * s + 0.39 * c, 0.18, 0.18 * blink, 0.06, hy, 2.6, 2.0, 0.5);
  LITB.add(OWL.x, y + 1.28, OWL.z, 0.5, 0.18, 0.3, hy, 0.3, 0.2, 0.12);
}
function updateMoths(t) {
  for (let i = 0; i < LAMPS.length; i += 3) {
    const x = LAMPS[i], y = LAMPS[i + 1], z = LAMPS[i + 2];
    const on = onAt(t, Math.hypot(x, z), 900 + i);
    for (let k = 0; k < 3; k++) {
      const a = t * (3.2 + k * 0.9) + i + k * 2.1, r = 0.8 + 0.45 * Math.sin(t * 2.3 + k + i);
      GLOW.add(x + Math.cos(a) * r, y + 0.2 + 0.4 * Math.sin(t * 4.1 + k * 1.7 + i), z + Math.sin(a) * r, 0.16, 0.1, 0.16, a, 1.5 * on, 1.45 * on, 1.3 * on);
    }
  }
}
