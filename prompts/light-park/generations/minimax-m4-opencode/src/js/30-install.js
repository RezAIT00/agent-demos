// ---------------------------------------------------------------- dynamic batches
const GLOW = new Batch(BOX, 9500, false);
const GLOWA = new Batch(BOX, 4200, false);
GLOWA.mesh.material.blending = THREE.AdditiveBlending;
GLOWA.mesh.material.transparent = true;
GLOWA.mesh.material.depthWrite = false;
GLOWA.mesh.renderOrder = 4;
const LITB = new Batch(BOX, 4200, true);
const BULBD = new BulbSet(1400);
const ORBS = new Batch(ICO, 4600, false);

function lakeEdge(a, off) {
  const k = 1 + 0.07 * Math.sin(a * 3 + 1.3) + 0.05 * Math.sin(a * 5 + 0.4) + 0.03 * Math.sin(a * 9 + 2.2);
  return [Math.cos(a) * LAKE.rx * (k + off), Math.sin(a) * LAKE.rz * (k + off)];
}

// ---------------------------------------------------------------- field of light
const ORB = new Float32Array(4600 * 5);
let ORB_N = 0;
const ORB_LIGHTS = [];
function buildField() {
  for (let z = -62; z <= -28; z += 0.82) for (let x = -50; x <= 50; x += 0.82) {
    const ix = Math.round(x * 3), iz = Math.round(z * 3);
    const jx = x + (hash2(ix, iz) - 0.5) * 0.75, jz = z + (hash2(ix + 7, iz + 3) - 0.5) * 0.75;
    if (!inField(jx, jz)) continue;
    const o = ORB_N * 5;
    ORB[o] = jx; ORB[o + 1] = groundH(jx, jz) + 0.75 + hash2(ix, iz + 11) * 0.9; ORB[o + 2] = jz;
    ORB[o + 3] = hash2(ix + 3, iz + 5); ORB[o + 4] = hash2(ix + 9, iz + 1);
    ORB_N++;
  }
  // stems
  const stem = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1, 0.09), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.03, 0.02) }), ORB_N);
  const m = new THREE.Matrix4();
  for (let i = 0; i < ORB_N; i++) {
    const o = i * 5, h = ORB[o + 1] - groundH(ORB[o], ORB[o + 2]);
    m.makeScale(1, h, 1); m.setPosition(ORB[o], ORB[o + 1] - h * 0.5, ORB[o + 2]);
    stem.setMatrixAt(i, m);
  }
  stem.frustumCulled = false;
  SCENE.add(stem);
  const step = Math.floor(ORB_N / 30);
  for (let i = 0; i < 30; i++) { const o = (i * step + 5) * 5; ORB_LIGHTS.push(ORB[o], ORB[o + 1] + 0.6, ORB[o + 2]); }
}
function orbColor(x, z, t, out) {
  const w = x * 0.045 + z * 0.032;
  const ph = w - t * 0.2 + 0.22 * Math.sin(x * 0.05 - z * 0.07 + t * 0.35);
  const g = 1.25 + 0.75 * Math.sin(w * 1.9 - t * 1.7) + 0.25 * Math.sin(x * 0.21 + z * 0.17 + t * 1.1);
  const p = pal(ph, g);
  out[0] = p[0]; out[1] = p[1]; out[2] = p[2];
}
const _oc = [0, 0, 0];
function updateField(t) {
  ORBS.begin();
  for (let i = 0; i < ORB_N; i++) {
    const o = i * 5;
    const x = ORB[o], y = ORB[o + 1], z = ORB[o + 2];
    const sw = Math.sin(t * 1.5 + x * 0.31 + z * 0.22) * 0.16 * (1 + 0.7 * Math.sin(x * 0.09 + z * 0.06 - t * 2.0));
    orbColor(x, z, t, _oc);
    const tw = 0.85 + 0.15 * Math.sin(t * 4 + ORB[o + 3] * 40);
    const on = onAt(t, Math.hypot(x, z), i);
    ORBS.add(x + sw, y, z + sw * 0.5, 0.3, 0.3, 0.3, 0, _oc[0] * tw * on, _oc[1] * tw * on, _oc[2] * tw * on);
  }
  ORBS.end();
  const on = onAt(t, 46, 5);
  for (let i = 0; i < ORB_LIGHTS.length; i += 3) {
    orbColor(ORB_LIGHTS[i], ORB_LIGHTS[i + 2], t, _oc);
    addL(ORB_LIGHTS[i], ORB_LIGHTS[i + 1], ORB_LIGHTS[i + 2], _oc[0] * 1.15 * on, _oc[1] * 1.15 * on, _oc[2] * 1.15 * on, 9.5);
  }
}

// ---------------------------------------------------------------- dancing fountains
const JETS = [];
for (let k = 0; k < 9; k++) { const a = (k + 0.5) / 9 * 6.2832; JETS.push({ x: Math.cos(a) * 13.5, z: Math.sin(a) * 13.5 * 0.82, a }); }
function jetHeight(k, t) {
  const s = Math.sin(t * 1.9 - k * 0.7);
  return 2.2 + 9.5 * Math.pow(Math.max(0, s), 1.4) + 1.6 * Math.max(0, Math.sin(t * 0.9 + k * 2.1));
}
function updateFountains(t) {
  const on = onAt(t, 11, 9);
  for (let k = 0; k < JETS.length; k++) {
    const J = JETS[k];
    const H = jetHeight(k, t) * (0.25 + 0.75 * on);
    const c = pal(k / 9 + t * 0.22, 1);
    const cr = c[0], cg = c[1], cb = c[2];
    GLOW.add(J.x, 0.62, J.z, 1.7, 0.14, 1.7, 0, cr * 2.2 * on, cg * 2.2 * on, cb * 2.2 * on);
    for (let i = 0; i < 34; i++) {
      const s = fract(i / 34 + t * (0.9 + 0.25 * hash2(k, i)));
      const y = 0.6 + 4 * H * s * (1 - s);
      const rad = 0.2 + 1.7 * s * (0.6 + 0.8 * hash2(k + 3, i));
      const th = i * 2.39996 + k;
      const w = 1 - s;
      const sz = 0.22 + 0.16 * hash2(k, i + 9);
      GLOW.add(J.x + Math.cos(th) * rad, y, J.z + Math.sin(th) * rad, sz, sz * 1.3, sz, 0,
        (cr * (1.1 + 1.5 * w) + 0.5 * s) * on, (cg * (1.1 + 1.5 * w) + 0.5 * s) * on, (cb * (1.1 + 1.5 * w) + 0.5 * s) * on);
    }
    addL(J.x, 0.8 + H * 0.45, J.z, cr * (1.3 + H * 0.3) * on, cg * (1.3 + H * 0.3) * on, cb * (1.3 + H * 0.3) * on, 9 + H * 0.6);
  }
}

// ---------------------------------------------------------------- whale
const WHALE = [];
function buildWhale() {
  const L = 22;
  const rad = (s) => (s > 0.6 ? 3.5 * Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.6) / 0.42, 2))) : 3.5 * (0.1 + 0.9 * Math.pow(s / 0.6, 0.8)));
  const inside = (ix, y, z) => {
    const s = ix / L;
    if (s < 0 || s > 1) return false;
    if (s < 0.09 && Math.abs(y) <= 0.5 && Math.abs(z) <= 5.5 * (1 - s / 0.09) + 0.6) return true;   // fluke
    const r = rad(s);
    if (r < 0.5) return false;
    const hw = r * 0.95, hh = r * 0.8;
    if (s > 0.5 && s < 0.66 && Math.abs(y + 1.2) <= 0.5 && Math.abs(z) > hw && Math.abs(z) < hw + 3.2 * (1 - Math.abs(s - 0.58) / 0.08)) return true; // flippers
    return (y * y) / (hh * hh) + (z * z) / (hw * hw) <= 1;
  };
  for (let ix = 0; ix <= L; ix++) for (let y = -4; y <= 4; y++) for (let z = -7; z <= 7; z++) {
    if (!inside(ix, y, z)) continue;
    if (inside(ix + 1, y, z) && inside(ix - 1, y, z) && inside(ix, y + 1, z) && inside(ix, y - 1, z) && inside(ix, y, z + 1) && inside(ix, y, z - 1)) continue;
    WHALE.push((ix - L / 2) * 0.92, y * 0.92, z * 0.92, ix / L, hash3(ix, y, z));
  }
}
function updateWhale(t) {
  const px = -15 + 2.3 * t, pz = 10.5 + 2.5 * Math.sin(t * 0.32), py = 33 + 1.4 * Math.sin(t * 0.55);
  const yaw = 0.1 * Math.sin(t * 0.4), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const on = 0.07 + 0.93 * onAt(t, 12, 21);
  for (let i = 0; i < WHALE.length; i += 5) {
    const lx0 = WHALE[i], ly0 = WHALE[i + 1], lz0 = WHALE[i + 2], s = WHALE[i + 3], h = WHALE[i + 4];
    const und = Math.sin(s * 5.5 - t * 1.7) * (1.15 - s * 0.95);
    const lx = lx0, ly = ly0 + und, lz = lz0 + Math.cos(s * 4 - t * 1.2) * 0.35 * (1 - s);
    const x = px + lx * cy - lz * sy, z = pz + lx * sy + lz * cy, y = py + ly;
    const up = clamp((ly0 + 3) / 6, 0, 1);
    let r = 0.28 + (0.04 - 0.28) * up, g = 0.85 + (0.18 - 0.85) * up, b = 1.0;
    if (s > 0.72) { const f = (s - 0.72) / 0.28 * 0.7; r += (0.6 - r) * f; g += (0.22 - g) * f; b += (1.0 - b) * f; }
    const pulse = (1.15 + 0.6 * Math.sin(s * 10 - t * 2.4) + 0.3 * Math.sin(t * 1.3 + h * 20)) * 1.3 * on * (0.85 + 0.3 * h);
    GLOW.add(x, y, z, 0.8, 0.8, 0.8, yaw, r * pulse, g * pulse, b * pulse);
    LITB.add(x, y, z, 0.66, 0.66, 0.66, yaw, 0.012, 0.014, 0.02);
  }
  for (const o of [-8, 0, 8]) {
    addL(px + o * cy, py - 2.5, pz + o * sy, 0.35 * 2.4 * on, 0.8 * 2.4 * on, 1.0 * 2.4 * on, 16);
  }
}

// ---------------------------------------------------------------- koi
const KOI = [];
function buildKoi() {
  const cols = [[1.0, 0.35, 0.08], [1.0, 0.9, 0.8], [1.0, 0.12, 0.1], [1.0, 0.6, 0.15], [0.95, 0.95, 1.0]];
  for (let i = 0; i < 16; i++) {
    KOI.push({ r: rr(7.5, 17), a: rand() * 6.2832, w: (rand() < 0.5 ? -1 : 1) * rr(0.1, 0.2), c: pick(cols), c2: pick(cols), ph: rand() * 6 });
  }
}
function updateKoi(t) {
  const on = onAt(t, 9, 33);
  for (const K of KOI) {
    const a = K.a + K.w * t;
    const hx = Math.cos(a) * K.r, hz = Math.sin(a) * K.r * 0.72;
    const sgn = K.w > 0 ? 1 : -1;
    const tx = -Math.sin(a) * sgn, tz = Math.cos(a) * 0.72 * sgn;
    const tl = Math.hypot(tx, tz);
    for (let j = 0; j < 5; j++) {
      const d = j * 0.78;
      const wig = Math.sin(t * 5.2 + K.ph - j * 0.9) * 0.34 * (0.3 + j * 0.22);
      const x = hx - tx / tl * d + tz / tl * wig, z = hz - tz / tl * d - tx / tl * wig;
      const sz = [0.95, 1.05, 0.9, 0.7, 0.5][j];
      const c = j % 2 ? K.c2 : K.c;
      GLOW.add(x, 0.8, z, sz, sz * 0.75, sz * 0.8, Math.atan2(-tz, tx), c[0] * 1.9 * on, c[1] * 1.9 * on, c[2] * 1.9 * on);
    }
    addL(hx, 1.4, hz, K.c[0] * 1.5 * on, K.c[1] * 1.5 * on, K.c[2] * 1.5 * on, 4.2);
  }
}

// ---------------------------------------------------------------- giant flowers
const FLOWERS = [];
function buildFlowers() {
  const cols = [[1.0, 0.16, 0.55], [1.0, 0.5, 0.1], [0.15, 0.85, 1.0], [0.7, 0.3, 1.0], [1.0, 0.8, 0.2], [0.5, 1.0, 0.3]];
  const angs = [20, 62, 118, 160, 200, 340];
  for (let i = 0; i < 6; i++) {
    const a = angs[i] * Math.PI / 180, p = lakeEdge(a, 0.13);
    const x = Math.round(p[0]), z = Math.round(p[1]);
    const g = Math.max(getGT(x, z), 0);
    const h = 6 + (i % 3) * 1.5;
    for (let y = g + 1; y <= g + h; y++) setV(x, y, z, REED);
    setV(x + 1, g + 2, z, HEDGE); setV(x - 1, g + 3, z, HEDGE);
    FLOWERS.push({ x: x + 0.5, y: g + h + 1.2, z: z + 0.5, c: cols[i], ph: i * 1.1 });
  }
}
function updateFlowers(t) {
  for (let i = 0; i < FLOWERS.length; i++) {
    const F = FLOWERS[i];
    const d = Math.hypot(F.x, F.z);
    const on = onAt(t, d, 40 + i);
    const open = 0.5 + 0.5 * Math.sin(t * 0.95 + F.ph);
    const th = (22 + 52 * open) * Math.PI / 180;
    const ct = Math.cos(th), st = Math.sin(th);
    const c = F.c, g = (0.95 + 0.65 * open) * on;
    GLOW.add(F.x, F.y, F.z, 1.5, 1.2, 1.5, 0, 1.7 * g, 1.4 * g, 0.6 * g);
    for (let p = 0; p < 8; p++) {
      const a = p / 8 * 6.2832 + i;
      const rx = Math.cos(a), rz = Math.sin(a);
      for (let j = 0; j < 4; j++) {
        const dd = 0.9 + j * 1.0;
        const sz = [1.7, 2.0, 1.8, 1.25][j], th2 = 0.34;
        const cx = F.x + rx * ct * dd, cy = F.y + st * dd, cz = F.z + rz * ct * dd;
        const shade = j % 2 ? 0.8 : 1.0;
        GLOW.addB(cx, cy, cz,
          rx * ct * 1.0, st * 1.0, rz * ct * 1.0,
          -rx * st * th2, ct * th2, -rz * st * th2,
          -rz * sz, 0, rx * sz,
          c[0] * g * shade, c[1] * g * shade, c[2] * g * shade);
      }
    }
    addL(F.x, F.y + 1, F.z, c[0] * (0.9 + 1.6 * open) * on, c[1] * (0.9 + 1.6 * open) * on, c[2] * (0.9 + 1.6 * open) * on, 11);
  }
}

// ---------------------------------------------------------------- jellyfish lanterns
const JELLY = [];
function buildJelly() {
  const spots = [[38, -30], [44, -38], [32, -44], [47, -24], [-52, 6], [-55, -6], [-50, 34], [-40, 48], [30, 44], [36, 20], [-28, 52], [50, 22]];
  const cols = [[1.0, 0.3, 0.75], [0.65, 0.35, 1.0], [0.25, 0.9, 1.0], [1.0, 0.55, 0.3]];
  for (let i = 0; i < spots.length; i++) {
    const [x, z] = spots[i];
    JELLY.push({ x, z, y: 8 + (i % 4) * 1.6, c: cols[i % cols.length], ph: i * 1.7, r: 1.5 + (i % 3) * 0.3 });
  }
}
function updateJelly(t) {
  for (let i = 0; i < JELLY.length; i++) {
    const J = JELLY[i];
    const on = onAt(t, Math.hypot(J.x, J.z), 60 + i);
    const x = J.x + Math.sin(t * 0.23 + J.ph) * 2.4, z = J.z + Math.cos(t * 0.19 + J.ph * 1.3) * 2.4;
    const y = J.y + Math.sin(t * 0.8 + J.ph) * 1.3;
    const pulse = (0.75 + 0.25 * Math.sin(t * 2.1 + J.ph)) * on;
    const R = J.r * (1 + 0.08 * Math.sin(t * 2.1 + J.ph));
    for (let a = 0; a < 10; a++) {
      const an = a / 10 * 6.2832;
      for (let h = 0; h < 3; h++) {
        const rr2 = R * Math.cos(h * 0.62);
        GLOW.add(x + Math.cos(an) * rr2, y + R * Math.sin(h * 0.62) * 0.9, z + Math.sin(an) * rr2, 0.62, 0.5, 0.62, an,
          J.c[0] * 1.7 * pulse, J.c[1] * 1.7 * pulse, J.c[2] * 1.7 * pulse);
      }
    }
    GLOW.add(x, y + R * 0.75, z, 1.0, 0.6, 1.0, 0, J.c[0] * 2.1 * pulse, J.c[1] * 2.1 * pulse, J.c[2] * 2.1 * pulse);
    for (let q = 0; q < 5; q++) {
      const an = q / 5 * 6.2832 + 0.4;
      for (let k = 0; k < 4; k++) {
        const sw = Math.sin(t * 1.6 + J.ph + k * 0.7) * 0.22 * k;
        GLOW.add(x + Math.cos(an) * R * 0.6 + sw, y - 0.5 - k * 0.85, z + Math.sin(an) * R * 0.6 + sw * 0.5, 0.26, 0.6, 0.26, 0,
          J.c[0] * (1.5 - k * 0.22) * pulse, J.c[1] * (1.5 - k * 0.22) * pulse, J.c[2] * (1.5 - k * 0.22) * pulse);
      }
    }
    addL(x, y, z, J.c[0] * 2.0 * on, J.c[1] * 2.0 * on, J.c[2] * 2.0 * on, 8);
  }
}

// ---------------------------------------------------------------- light train
const TRAIN = { s0: 0, speed: 8.5, cars: 4 };
const _tp = { x: 0, z: 0, tx: 0, tz: 0 };
function trackSNear(x, z) { polyDist(TRACK, x, z, true); return _ps; }
function updateTrain(t) {
  const on = onAt(t, 34, 71);
  const cols = [[0.75, 0.1, 0.08], [0.1, 0.3, 0.75], [0.1, 0.55, 0.2], [0.8, 0.6, 0.1]];
  for (let c = 0; c < TRAIN.cars; c++) {
    trackAt(TRAIN.s0 + t * TRAIN.speed - c * 5.7, _tp);
    const yaw = Math.atan2(-_tp.tz, _tp.tx);
    const cx = _tp.x, cz = _tp.z;
    LITB.add(cx, 2.3, cz, 4.7, 1.9, 2.3, yaw, cols[c][0], cols[c][1], cols[c][2]);
    LITB.add(cx, 3.45, cz, 4.9, 0.4, 2.5, yaw, 0.12, 0.13, 0.16);
    LITB.add(cx, 1.45, cz, 4.2, 0.5, 1.9, yaw, 0.05, 0.05, 0.06);
    for (let w = -1; w <= 1; w++) {
      const ox = _tp.tx * w * 1.35, oz = _tp.tz * w * 1.35;
      for (const sd of [-1, 1]) {
        GLOW.add(cx + ox + _tp.tz * sd * 1.17, 2.55, cz + oz - _tp.tx * sd * 1.17, 0.85, 0.75, 0.1, yaw, 2.4 * on, 1.75 * on, 0.85 * on);
      }
    }
    for (let w = -1; w <= 1; w += 2) {
      const ox = _tp.tx * w * 2.1, oz = _tp.tz * w * 2.1;
      GLOW.add(cx + ox + _tp.tz * 1.22, 3.3, cz + oz - _tp.tx * 1.22, 0.28, 0.28, 0.28, 0, 2.6 * on, 1.9 * on, 1.0 * on);
      GLOW.add(cx + ox - _tp.tz * 1.22, 3.3, cz + oz + _tp.tx * 1.22, 0.28, 0.28, 0.28, 0, 2.6 * on, 1.9 * on, 1.0 * on);
    }
    if (c === 0) {
      GLOW.add(cx + _tp.tx * 2.42, 2.0, cz + _tp.tz * 2.42, 0.3, 0.6, 0.6, yaw, 3.2 * on, 3.0 * on, 2.4 * on);
      addL(cx + _tp.tx * 7, 2.2, cz + _tp.tz * 7, 2.6 * on, 2.4 * on, 1.8 * on, 10);
    }
    if (c % 2 === 0) addL(cx, 2.6, cz, 2.2 * on, 1.6 * on, 0.75 * on, 7.5);
  }
}

// ---------------------------------------------------------------- sky lanterns
const LANTERNS = [];
function buildLanterns() {
  for (let i = 0; i < 150; i++) {
    const a = rand() * 6.2832, r = Math.sqrt(rand()) * 0.8;
    LANTERNS.push({
      x: Math.cos(a) * LAKE.rx * r, z: Math.sin(a) * LAKE.rz * r, L: 0.75 + (i / 150) * 10.6 + rand() * 0.5,
      v: rr(3.2, 5.0), ph: rand() * 6.2832, hero: -1, sz: rr(0.7, 0.95),
    });
  }
  for (let i = 0; i < 12; i++) {
    LANTERNS.push({
      x: rr(-12, 12), z: rr(-6, 12), L: rr(2.5, 6.5), v: 0, ph: rand() * 6.2832, hero: i, sz: rr(0.8, 1.05),
      ex: (i % 2 ? 1 : -1) * rr(15, 34), ey: rr(-2, 12), ez: rr(34, 58),
    });
  }
}
const _cam = { p: new THREE.Vector3(), f: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3() };
function updateLanterns(t) {
  let li = 0;
  for (let i = 0; i < LANTERNS.length; i++) {
    const L = LANTERNS[i];
    const dt = t - L.L;
    if (dt <= 0) continue;
    let x, y, z;
    if (L.hero >= 0) {
      const e = Math.pow(clamp(dt / (14 - L.L), 0, 1), 0.85), s = e * e * (3 - 2 * e);
      const tx = _cam.p.x + _cam.f.x * L.ez + _cam.r.x * L.ex + _cam.u.x * L.ey;
      const ty = _cam.p.y + _cam.f.y * L.ez + _cam.r.y * L.ex + _cam.u.y * L.ey;
      const tz = _cam.p.z + _cam.f.z * L.ez + _cam.r.z * L.ex + _cam.u.z * L.ey;
      x = lerp(L.x, tx, s) + Math.sin(t * 0.9 + L.ph) * 0.8;
      y = lerp(1.2, ty, s) + Math.sin(t * 1.1 + L.ph) * 0.5;
      z = lerp(L.z, tz, s);
    } else {
      x = L.x + dt * 0.45 + Math.sin(t * 0.7 + L.ph) * 0.9;
      y = 1.0 + dt * L.v;
      z = L.z + dt * 0.9 + Math.cos(t * 0.55 + L.ph) * 0.9;
    }
    const fade = clamp(dt * 2.5, 0, 1);
    const fl = 0.85 + 0.15 * Math.sin(t * 9 + L.ph * 3);
    const s = L.sz;
    GLOW.add(x, y + 0.5 * s, z, 0.78 * s, 0.98 * s, 0.78 * s, L.ph, 1.9 * fade * fl, 0.7 * fade * fl, 0.19 * fade * fl);
    GLOW.add(x, y + 0.02, z, 0.36 * s, 0.3 * s, 0.36 * s, L.ph, 3.2 * fade * fl, 2.1 * fade * fl, 0.8 * fade * fl);
    if (L.hero < 0 && y < 30 && li < 44) { addL(x, y, z, 1.9 * fade, 0.85 * fade, 0.26 * fade, 6.5); li++; }
  }
}

// ---------------------------------------------------------------- fireflies
const FLIES = [];
function buildFlies() {
  let tries = 0;
  while (FLIES.length < 80 && tries++ < 4000) {
    const a = rand() * 6.2832, p = lakeEdge(a, rr(-0.02, 0.1));
    const ds = Math.min(polyDist(STREAM_IN, p[0], p[1], false), polyDist(STREAM_OUT, p[0], p[1], false));
    const ne = (a > 5.2 || a < 0.8 || (a > 2.6 && a < 3.5));
    if (!ne && ds > 2.6) continue;
    if (ds > 2.6 && !(a > 5.2 || a < 0.8)) continue;
    FLIES.push({ x: p[0], z: p[1], y: rr(1.2, 2.6), ph: rand() * 6.2832, sp: rr(0.5, 1.3) });
  }
}
function updateFlies(t) {
  for (const F of FLIES) {
    const x = F.x + Math.sin(t * F.sp + F.ph) * 1.3 + Math.sin(t * 0.31 + F.ph * 2) * 0.8;
    const z = F.z + Math.cos(t * F.sp * 0.8 + F.ph * 1.7) * 1.3;
    const y = F.y + Math.sin(t * F.sp * 1.3 + F.ph * 0.6) * 0.6;
    const b = Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + F.ph * 5), 2) * 2.8 + 0.25;
    GLOW.add(x, y, z, 0.17, 0.17, 0.17, 0, 0.75 * b, 1.0 * b, 0.25 * b);
  }
}
