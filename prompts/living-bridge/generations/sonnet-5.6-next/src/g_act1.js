// ------------------------------------------------------------------ shared scene helpers
class DynSolid {
  // per-frame instanced props (prey scraps, brood carried by workers ...)
  constructor(scene, baseGeo, mats, cap) {
    const g = new THREE.InstancedBufferGeometry();
    g.index = baseGeo.index;
    for (const n of ['position', 'normal', 'aCol']) g.setAttribute(n, baseGeo.attributes[n]);
    this.cap = cap; this.n = 0;
    this.attr = ['iPos', 'iQuat', 'iCol', 'iScale'].map((n, i) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * (i === 3 ? 3 : 4)), i === 3 ? 3 : 4);
      a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a;
    });
    this.geo = g; this.mesh = addMesh(scene, g, mats);
  }
  begin() { this.n = 0; }
  add(x, y, z, s, q, col, sc) {
    if (this.n >= this.cap) return;
    const k = this.n++;
    this.attr[0].array.set([x, y, z, s], k * 4); this.attr[1].array.set(q, k * 4); this.attr[2].array.set([col[0], col[1], col[2], 1], k * 4); this.attr[3].array.set(sc || [1, 1, 1], k * 3);
  }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of this.attr) a.needsUpdate = true; }
}

// Orientation for something walking on a height field.
const _terrQ = new Float32Array(4);
function terrainPose(hf, x, z, hx, hz, s, soften = 0.25) {
  const a = 0.42 * s, b = 0.34 * s;
  const yf = hf.at(x + hx * a, z + hz * a), yb = hf.at(x - hx * a, z - hz * a), yc = hf.at(x, z);
  const lx = hz, lz = -hx;
  const yl = hf.at(x + lx * b, z + lz * b), yr = hf.at(x - lx * b, z - lz * b);
  const fx = hx * 2 * a, fy = (yf - yb) * (1 - soften), fz = hz * 2 * a;
  const sx = lx * 2 * b, sy = (yl - yr) * (1 - soften), sz = lz * 2 * b;
  let ux = fy * sz - fz * sy, uy = fz * sx - fx * sz, uz = fx * sy - fy * sx;
  const ul = Math.hypot(ux, uy, uz) || 1;
  quatFromFU(fx, fy, fz, ux / ul, uy / ul, uz / ul, _terrQ, 0);
  return Math.max(yc, (yf + yb) * 0.5, (yl + yr) * 0.5);
}
function casteFor(r, r2, majors = 0.034) {
  if (r < 0.24) return { soldier: false, s: lerp(0.58, 0.74, r2), speed: 0.93 };
  if (r < 0.80) return { soldier: false, s: lerp(0.78, 1.0, r2), speed: 1.0 };
  if (r < 1 - majors) return { soldier: false, s: lerp(1.04, 1.2, r2), speed: 1.06 };
  return { soldier: true, s: lerp(1.12, 1.32, r2), speed: 0.9 };
}

// ------------------------------------------------------------------ ACT 1: the raid front
const raidFrontZ = t => -5.1 + 2.5 * t;
const raidFrontAt = (x, t) => raidFrontZ(t) - 0.032 * x * x + 2.1 * noise2(x * 0.42 + 3.1, t * 0.33) + 0.8 * noise2(x * 1.15, t * 0.7 + 9);
const LANE_END = [-13.5, -9, -5.2, -1.6, 1.9, 5.6, 10, 14.5];
function laneX(k, z) {
  const f = smooth(-34, -5, z);
  return lerp(-2 + LANE_END[k] * 0.07, LANE_END[k], f) + 1.25 * Math.sin(z * 0.23 + k * 2.1) * (0.25 + 0.75 * f);
}

function simulateRaid(N) {
  const R = rng(4242), DT = 1 / 60, T0 = -0.5, T1 = 5.3, EVERY = 2;
  const x = new Float32Array(N), z = new Float32Array(N), h = new Float32Array(N), dist = new Float32Array(N), spd = new Float32Array(N);
  const back = new Float32Array(N), lane = new Uint8Array(N), ret = new Uint8Array(N), caste = [];
  for (let i = 0; i < N; i++) {
    const c = casteFor(R(), R(), 0.017); caste.push(c);
    lane[i] = Math.floor(R() * LANE_END.length);
    ret[i] = R() < 0.13 ? 1 : 0;
    const roll = R();
    // distance behind the leading edge: dense carpet at the front, thinner columns behind, a few outriders ahead
    back[i] = roll < 0.035 ? -R.range(0.6, 3.2) : roll < 0.66 ? Math.pow(R(), 0.92) * 9.5 : 6 + Math.pow(R(), 1.15) * 32;
    spd[i] = R.range(2.5, 3.9) * c.speed;
    const zz = ret[i] ? R.range(-38, raidFrontZ(T0) - 3) : raidFrontZ(T0) - Math.max(back[i], -2.5) + R.range(-1.2, 0.8);
    const frontish = back[i] < 8.5;
    const wide = frontish ? R.gauss() * 1.5 : R.gauss() * 0.42;
    z[i] = zz; x[i] = laneX(lane[i], zz) + wide;
    if (frontish && R() < 0.55) x[i] = R.range(-16, 16);
    h[i] = ret[i] ? Math.PI + R.range(-0.3, 0.3) : R.range(-0.4, 0.4);
    dist[i] = R() * 10;
  }
  const frames = Math.round((T1 - T0) / (DT * EVERY)) + 1;
  const cache = new Float32Array(frames * N * 4);
  const CELL = 0.9, GW = 80, GH = 96, head = new Int32Array(GW * GH), next = new Int32Array(N);
  const cellOf = i => clamp(Math.floor((x[i] + 36) / CELL), 0, GW - 1) + GW * clamp(Math.floor((z[i] + 62) / CELL), 0, GH - 1);
  const px = new Float32Array(N), pz = new Float32Array(N);
  const steps = Math.round((T1 - T0) / DT);
  let f = 0;
  for (let s = 0; s <= steps; s++) {
    const t = T0 + s * DT;
    if (s % EVERY === 0 && f < frames) {
      for (let i = 0; i < N; i++) { const o = (f * N + i) * 4; cache[o] = x[i]; cache[o + 1] = z[i]; cache[o + 2] = h[i]; cache[o + 3] = dist[i]; }
      f++;
    }
    head.fill(-1);
    for (let i = 0; i < N; i++) { const c = cellOf(i); next[i] = head[c]; head[c] = i; }
    px.fill(0); pz.fill(0);
    for (let i = 0; i < N; i++) {
      const c = cellOf(i), cx = c % GW, cz = (c / GW) | 0, ri = caste[i].s;
      let seen = 0;
      for (let dz = -1; dz <= 1 && seen < 14; dz++) for (let dx = -1; dx <= 1 && seen < 14; dx++) {
        const gx = cx + dx, gz = cz + dz;
        if (gx < 0 || gz < 0 || gx >= GW || gz >= GH) continue;
        for (let j = head[gx + GW * gz]; j >= 0 && seen < 14; j = next[j]) {
          if (j === i) continue;
          const ex = x[i] - x[j], ez = z[i] - z[j], d2 = ex * ex + ez * ez, rad = 0.36 * (ri + caste[j].s);
          if (d2 < rad * rad && d2 > 1e-7) { const d = Math.sqrt(d2), k = (rad - d) / d; px[i] += ex * k; pz[i] += ez * k; seen++; }
        }
      }
    }
    for (let i = 0; i < N; i++) {
      let want, speed = spd[i];
      const wob = noise2(i * 7.31, t * 1.7) * 0.75 + noise2(i * 3.17 + 40, t * 4.3) * 0.28;
      if (ret[i]) {
        const tx = laneX(lane[i], z[i] - 2.2);
        want = Math.atan2(tx - x[i], -2.2) + wob * 0.45;
        speed *= 0.86;
        if (z[i] < -40) { ret[i] = 0; back[i] = 12 + (i % 17); }
      } else {
        const target = raidFrontAt(x[i], t) - back[i];
        const gap = target - z[i];
        const tx = laneX(lane[i], z[i] + 2.4);
        const toLane = Math.atan2(tx - x[i], 2.4);
        // churning ants still gather into rivulets (see the sideways drift below)
        if (gap > 1.3) { want = toLane * (back[i] < 5 ? 0.55 : 1.0) + wob * 0.6; speed *= gap > 3 ? 1.15 : 1.0; }
        else if (gap > -0.7) {
          // the churning carpet: wander, with a lean towards the direction of the raid
          want = toLane * 0.25 + noise2(i * 1.93, t * 0.95) * 2.6 + wob * 0.5;
          speed *= 0.55 + 0.35 * clamp(gap + 0.5);
        } else { want = Math.PI * (noise2(i * 0.77, 0.3) > 0 ? 1 : -1) * 0.78 + wob * 0.8; speed *= 0.62; }
      }
      let dh = want - h[i]; dh -= TAU * Math.round(dh / TAU);
      h[i] += clamp(dh, -6.5 * DT, 6.5 * DT);
      if (!ret[i]) px[i] += clamp((noise2((x[i] + 0.7) * 0.5, z[i] * 0.16 + 5) - noise2((x[i] - 0.7) * 0.5, z[i] * 0.16 + 5)) * 0.2, -0.13, 0.13);
      let vx = Math.sin(h[i]) * speed + px[i] * 5.2, vz = Math.cos(h[i]) * speed + pz[i] * 5.2;
      if (x[i] > 19) vx -= (x[i] - 19) * 2.5; if (x[i] < -19) vx -= (x[i] + 19) * 2.5;
      x[i] += vx * DT; z[i] += vz * DT;
      // legs follow the distance actually walked along the heading
      dist[i] += Math.max(speed * 0.45, vx * Math.sin(h[i]) + vz * Math.cos(h[i])) * DT;
    }
  }
  const sampleOut = [0, 0, 0, 0];
  const sample = (i, t) => {
    const u = clamp((t - T0) / (DT * EVERY), 0, frames - 1.001), a = u | 0, w = u - a;
    const o = (a * N + i) * 4, p = o + N * 4;
    sampleOut[0] = lerp(cache[o], cache[p], w); sampleOut[1] = lerp(cache[o + 1], cache[p + 1], w);
    let dh = cache[p + 2] - cache[o + 2]; dh -= TAU * Math.round(dh / TAU);
    sampleOut[2] = cache[o + 2] + dh * w; sampleOut[3] = lerp(cache[o + 3], cache[p + 3], w);
    return sampleOut;
  };
  return { N, caste, sample };
}

// scripted actor following [t, x, z] keys; heading and gait come from the path itself
function makePath(keys) {
  const t0 = keys[0][0], t1 = keys[keys.length - 1][0], n = Math.ceil((t1 - t0) * 120) + 1;
  const xs = keys.map(k => [k[0], k[1]]), zs = keys.map(k => [k[0], k[2]]);
  const cum = new Float32Array(n), P = new Float32Array(n * 3);
  let px = null, pz = null, d = 0, hd = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i / 120, x = spline1(xs, t), z = spline1(zs, t);
    if (px !== null) {
      const step = Math.hypot(x - px, z - pz); d += step;
      if (step > 0.0025) { let dh = Math.atan2(x - px, z - pz) - hd; dh -= TAU * Math.round(dh / TAU); hd += dh * 0.16; }
    } else { const x2 = spline1(xs, t + 0.25), z2 = spline1(zs, t + 0.25); hd = Math.atan2(x2 - x, z2 - z); }
    cum[i] = d; P[i * 3] = x; P[i * 3 + 1] = z; P[i * 3 + 2] = hd; px = x; pz = z;
  }
  return t => {
    const u = clamp((t - t0) * 120, 0, n - 1.001), i = u | 0, w = u - i;
    const moving = (cum[i + 1] - cum[i]) * 120;
    return { x: lerp(P[i * 3], P[i * 3 + 3], w), z: lerp(P[i * 3 + 1], P[i * 3 + 4], w), h: lerp(P[i * 3 + 2], P[i * 3 + 5], w), d: lerp(cum[i], cum[i + 1], w), v: moving };
  };
}

function buildAct1() {
  const scene = new THREE.Scene();
  const sky = addSkyDome(scene);
  const { hf } = buildLitter(scene, { seed: 11, x0: -30, x1: 30, z0: -46, z1: 20, leaves: 640, moss: 13, droplets: 620, dropZ: [-22, 14], twigs: 44, clear: (x, z) => Math.abs(x) < 3.4 && z > -3 && z < 11 });
  addBackgroundPlants(scene, { seed: 31, center: V3(0, 0, -16), count: 46, rMin: 29, rMax: 52, yMin: 2, yMax: 13, sizeMin: 7, sizeMax: 17, arc: [Math.PI * 0.86, Math.PI * 2.14] });
  addBackgroundPlants(scene, { seed: 32, center: V3(0, 0, -4), count: 15, rMin: 19, rMax: 28, yMin: 0.5, yMax: 4.5, sizeMin: 5, sizeMax: 10, arc: [Math.PI * 0.9, Math.PI * 2.1] });
  addFerns(scene, [{ x: -17, y: 0, z: -15, s: 11 }, { x: 18, y: 0, z: -21, s: 13 }, { x: -12, y: 0, z: -33, s: 10 }, { x: 12, y: 0, z: -9, s: 7 }, { x: 4, y: 0, z: -43, s: 12 }, { x: -22, y: 0, z: 1, s: 9 }], 77);
  addTrunks(scene, [{ x: -21, z: -47, y: -2, r: 4.5 }, { x: 24, z: -52, y: -2, r: 3.6 }, { x: 7, z: -66, y: -2, r: 5 }], 5);

  const env = antEnv(hf);
  const workers = new AntField(scene, 'worker', env, [150, 1100, 3600, 6200]);
  const soldiers = new AntField(scene, 'soldier', env, [24, 90, 260, 420]);
  const RAID = simulateRaid(5200);
  const scraps = new DynSolid(scene, CRUMB_GEO, solidMaterials(4, { noise: 5, instanced: true }), 900);
  const carriers = new Uint8Array(RAID.N);
  { const R = rng(91); for (let i = 0; i < RAID.N; i++) carriers[i] = R() < 0.42 ? 1 : 0; }

  const heroes = [
    { caste: 'soldier', s: 1.36, seed: 0.117, path: makePath([[-0.5, 2.7, -1.0], [0.4, 2.15, 0.6], [1.2, 1.55, 2.5], [1.75, 1.34, 3.35], [2.35, 1.30, 3.62], [3.0, 1.12, 4.35], [3.8, 1.55, 6.0], [4.7, 2.8, 7.6], [5.4, 3.8, 8.4]]), mand: t => 0.15 + 0.85 * smooth(1.5, 1.95, t) * smooth(2.95, 2.5, t) },
    { caste: 'worker', s: 1.12, seed: 0.523, path: makePath([[-0.5, -3.9, 1.0], [0.4, -2.2, 2.7], [1.3, -0.9, 4.3], [2.1, -1.7, 5.7], [3.0, -2.9, 7.2], [4.0, -2.4, 9.0], [5.4, -1.6, 11]]) },
    { caste: 'worker', s: 0.95, seed: 0.781, path: makePath([[-0.5, 0.2, 0.9], [0.6, -0.45, 3.3], [1.3, 0.15, 4.5], [2.2, -0.5, 5.6], [3.0, -0.1, 7.1], [4.2, -0.9, 9.4], [5.4, -1.2, 11.2]]) },
    { caste: 'worker', s: 1.05, seed: 0.301, path: makePath([[-0.5, -1.7, -3.2], [1.2, -1.0, 0.4], [2.4, -1.25, 3.3], [3.1, -0.65, 5.2], [3.9, -0.2, 6.8], [4.6, 0.5, 8.2], [5.4, 0.8, 10]]) },
    { caste: 'worker', s: 0.82, seed: 0.911, path: makePath([[-0.5, 4.8, 1.6], [0.8, 3.0, 3.4], [1.8, 2.7, 5.1], [2.9, 1.9, 6.1], [4.0, 0.75, 7.6], [5.4, 0.4, 9.6]]) },
  ];

  // prey
  const crickets = [
    { c: makeCricket(3), s: 0.7, start: [-1.35, 2.15], hops: [[0.5, -0.55, 2.95, 1.35, 0.44], [1.55, -2.3, 3.9, 1.9, 0.48], [2.75, -4.9, 7.6, 3.0, 0.55]] },
    { c: makeCricket(8), s: 0.66, start: [3.25, 0.3], hops: [[0.1, 3.0, 2.5, 1.3, 0.4], [1.0, 2.75, 4.9, 1.7, 0.42], [2.05, 4.6, 6.9, 2.4, 0.48], [3.0, 8.5, 9.5, 3.0, 0.55]] },
    { c: makeCricket(15), s: 0.66, start: [3.9, -0.9], hops: [[0.9, 3.4, 0.4, 1.4, 0.4], [2.12, -1.5, 2.9, 2.5, 0.62], [3.2, -3.4, 5.8, 2.4, 0.5]] },
    { c: makeCricket(21), s: 0.72, start: [-6.4, -1.4], hops: [[0.85, -4.3, 1.3, 2.4, 0.46], [2.2, -5.6, 4.4, 2.6, 0.5], [3.7, -6.2, 8.6, 3.0, 0.55]] },
    { c: makeCricket(28), s: 0.6, start: [6.4, -0.8], hops: [[0.45, 5.0, 1.6, 2.2, 0.46], [2.5, 4.6, 4.6, 2.3, 0.45], [3.9, 7.3, 7.9, 2.5, 0.5]] },
    { c: makeCricket(33), s: 0.64, start: [-0.2, -1.6], hops: [[1.45, -0.9, 0.7, 1.9, 0.42], [2.75, 0.35, 3.9, 2.2, 0.44], [3.5, 1.45, 10.4, 3.9, 0.68]] },
    { c: makeCricket(39), s: 0.5, start: [7.0, -8.0], hops: [[0.8, 5.2, -5.4, 2.4, 0.42], [1.9, 6.6, -2.5, 2.6, 0.44], [3.1, 6.0, 0.6, 2.4, 0.45], [4.2, 7.8, 3.8, 2.4, 0.5]] },
    { c: makeCricket(45), s: 0.55, start: [-7.5, -6.5], hops: [[0.4, -5.8, -3.8, 2.6, 0.45], [1.6, -7.0, -1.1, 2.5, 0.45], [2.9, -5.2, 1.7, 2.4, 0.45], [4.4, -6.9, 5.3, 2.4, 0.48]] },
  ];
  const spiders = [
    { c: makeSpider(5), s: 0.78, path: makePath([[-0.5, -5.6, -0.6], [0.35, -4.1, 0.9], [0.85, -3.3, 1.5], [1.4, -1.75, 3.05], [2.1, -1.65, 3.15], [2.8, -2.4, 4.8], [3.6, -4.4, 6.6], [5.4, -7.5, 9.5]]) },
    { c: makeSpider(12), s: 0.64, path: makePath([[-0.5, 4.8, -1.2], [0.4, 3.9, 0.9], [0.95, 3.75, 1.1], [1.9, 3.1, 2.5], [2.6, 3.3, 2.7], [3.5, 3.9, 4.9], [5.4, 6.4, 9.4]]) },
    { c: makeSpider(19), s: 0.58, path: makePath([[-0.5, 0.9, -5.4], [1.2, -0.3, -1.6], [1.9, -0.25, -1.4], [2.7, 0.5, 1.4], [3.5, -1.2, 3.8], [4.1, -1.35, 4.0], [5.4, -3.6, 8.8]]) },
    { c: makeSpider(23), s: 0.52, path: makePath([[-0.5, 8.0, -7.0], [1.5, 6.6, -3.0], [2.4, 6.6, -2.7], [3.4, 5.6, 1.5], [4.4, 6.4, 4.5], [5.4, 5.6, 8]]) },
  ];
  for (const k of crickets) { k.c.group.scale.setScalar(k.s); scene.add(k.c.group); }
  for (const k of spiders) { k.c.group.scale.setScalar(k.s); scene.add(k.c.group); }
  const motes = makeMotes(7, 420, [-14, 14, 0.5, 9, -26, 9]);
  const glints = [];
  { const R = rng(61); for (let i = 0; i < 90; i++) { const a = R.range(-1.25, 1.25), r = R.range(34, 60); glints.push({ x: Math.sin(a) * r, y: R.range(3, 24), z: -10 - Math.cos(a) * r, s: R.range(0.08, 0.3), k: R.range(0.4, 1.6), ph: R() * 9 }); } }

  const tmpQ = new Float32Array(4), _mq = new THREE.Quaternion(), _mq2 = new THREE.Quaternion();
  function placeCritter(group, x, y, z, heading, tiltS) {
    terrainPose(hf, x, z, Math.sin(heading), Math.cos(heading), tiltS, 0.45);
    group.position.set(x, y, z);
    group.quaternion.set(_terrQ[0], _terrQ[1], _terrQ[2], _terrQ[3]);
  }

  function update(ts) {
    let t = ts;
    workers.begin(); soldiers.begin(); scraps.begin();
    for (let i = 0; i < RAID.N; i++) {
      const a = RAID.sample(i, t), c = RAID.caste[i], x = a[0], z = a[1], hd = a[2], d = a[3];
      if (z < -47) continue;
      const hx = Math.sin(hd), hz = Math.cos(hd);
      let y = terrainPose(hf, x, z, hx, hz, c.s);
      const climb = (i % 11 === 0) ? 0.13 * c.s : (i % 7) * 0.006;
      y += climb;
      const field = c.soldier ? soldiers : workers;
      const seed = fract(i * 0.618034 + 0.13);
      field.add(x, y, z, c.s, _terrQ, 0, d / (CYCLE_LEN * c.s) + seed, 1, seed, 0, c.soldier ? 0.35 + 0.4 * Math.max(0, Math.sin(t * 5 + i)) : 0.12, 1, -1, i % 11 === 0 ? 0 : 1);
      // returning raiders haul scraps of prey slung under the body
      if (carriers[i] && Math.cos(hd) < -0.55 && !c.soldier) {
        const p = quatApply(_terrQ, 0, 0, 0.13 * c.s, 0.58 * c.s);
        const pale = i % 3 === 0;
        scraps.add(x + p[0], y + p[1], z + p[2], 0.1 * c.s * (0.8 + (i % 5) * 0.14), _terrQ, pale ? [0.82, 0.74, 0.52] : [0.45, 0.25, 0.1], [0.8, 0.55, 1.7]);
      }
    }
    for (const H of heroes) {
      const p = H.path(t), y = terrainPose(hf, p.x, p.z, Math.sin(p.h), Math.cos(p.h), H.s);
      const walk = clamp(p.v / 1.1);
      (H.caste === 'soldier' ? soldiers : workers).add(p.x, y + 0.012, p.z, H.s, _terrQ, 0, p.d / (CYCLE_LEN * H.s), walk, H.seed, 0, H.mand ? H.mand(t) : 0.2, 1, -1, 1, 1.6);
    }
    workers.end(); soldiers.end(); scraps.end();

    t = VIEW.time + (ts - VIEW.time) * 0.22;
    for (const K of crickets) {
      let from = K.start, to = K.start, q = -1, hop = null, next = null, prevEnd = -9;
      for (const hp of K.hops) {
        const [t0, tx, tz, , dur] = hp;
        if (t >= t0 + dur) { from = [tx, tz]; prevEnd = t0 + dur; continue; }
        if (t >= t0) { hop = hp; q = (t - t0) / dur; } else next = hp;
        break;
      }
      let x, z, y, air = 0, ext = 0, pitch = -0.06, heading;
      if (hop) {
        const [, tx, tz, hh] = hop;
        x = lerp(from[0], tx, q); z = lerp(from[1], tz, q);
        const gy = lerp(hf.at(from[0], from[1]), hf.at(tx, tz), q);
        y = gy + 0.72 * K.s + 4 * hh * q * (1 - q);
        air = smooth(0, 0.18, q) * smooth(1, 0.78, q); ext = smooth(0.0, 0.14, q) * smooth(0.75, 0.35, q);
        pitch = lerp(-0.55, 0.38, q) * air - 0.06;
        heading = Math.atan2(tx - from[0], tz - from[1]);
      } else {
        x = from[0]; z = from[1];
        const nx = next ? next[1] : x + 1, nz = next ? next[2] : z + 3;
        heading = Math.atan2(nx - from[0], nz - from[1]) + 0.35 * Math.sin(K.s * 20 + from[0]) * (next ? smooth(0.35, 0.0, t - (next[0] - 0.35)) : 1);
        const crouch = next ? smooth(next[0] - 0.22, next[0], t) : 0, land = smooth(0.25, 0, t - prevEnd);
        y = hf.at(x, z) + (0.72 - 0.2 * crouch - 0.2 * land) * K.s + Math.sin(t * 13 + K.s * 30) * 0.008;
        pitch = -0.06 - 0.12 * crouch + 0.1 * land;
      }
      placeCritter(K.c.group, x, y, z, heading, hop ? 0.2 : 2.2 * K.s);
      if (hop) K.c.group.quaternion.setFromAxisAngle(V3(0, 1, 0), heading);
      poseCricket(K.c, t, air, ext, pitch);
    }
    for (const K of spiders) {
      const p = K.path(t);
      const y = hf.at(p.x, p.z) + 0.66 * K.s;
      placeCritter(K.c.group, p.x, y, p.z, p.h, 2.4 * K.s);
      poseSpider(K.c, t, p.d / (1.43 * K.s), clamp(p.v / 1.2));
    }
  }

  const gy = (x, z) => litterBase(x, z);
  function pose(t) {
    const pos = splineN([[-0.3, [-1.4, 3.95, 9.5]], [0, [-1.3, 3.85, 9.45]], [1.5, [-0.45, 2.95, 9.2]], [2.6, [0.1, 2.9, 9.15]], [3.8, [0.55, 4.5, 12.2]], [5.0, [0.35, 5.7, 15.0]], [5.4, [0.32, 5.9, 15.5]]], t, 3);
    const tgt = splineN([[-0.3, [0.3, 0.45, -0.1]], [0, [0.35, 0.45, 0.0]], [1.5, [0.75, 0.45, 1.75]], [2.6, [0.75, 0.52, 2.65]], [3.8, [0.35, 0.3, 4.5]], [5.0, [0.1, 0.1, 6.2]], [5.4, [0.1, 0.1, 6.6]]], t, 3);
    const base = gy(0, 6) * 0.6;
    pos[1] += base; tgt[1] += base;
    const focus = spline1([[0, 9.6], [0.7, 8.7], [1.5, 6.4], [1.95, 5.85], [2.5, 5.6], [3.1, 5.6], [3.7, 8.3], [4.4, 9.7], [5.0, 10.3], [5.4, 10.4]], t);
    const jx = noise2(t * 1.3, 4.1) * 0.035, jy = noise2(t * 1.7, 9.2) * 0.028;
    return { pos: [pos[0] + jx, pos[1] + jy, pos[2]], target: [tgt[0] + jx * 0.5, tgt[1] + jy * 0.4, tgt[2]], fov: 34, focus, aperture: spline1([[0, 11], [1.6, 12], [3.0, 12], [4.2, 8.5], [5.4, 8]], t), maxCoc: 26, band: 0.22 };
  }
  function envF(t) {
    return {
      sunDir: [-0.52, 0.66, -0.54], sunColor: [7.4, 5.9, 3.8], skyAmb: [0.52, 0.74, 0.72], groundAmb: [0.22, 0.17, 0.085],
      envSky: [3.4, 4.1, 3.3], envCanopy: [0.11, 0.21, 0.075], dapple: [0.19, 0.485, 0.115, 0.80], dappleOfs: [t * 0.035 + 2.3, t * 0.022 + 1.1, 24, 0],
      volDapple: [0.2, 0.56, 0.075, 1],
      fogColor: [0.062, 0.115, 0.082], fogSun: [0.26, 0.21, 0.095], fogStart: 21, fogDensity: 0.012, fogBase: 0, fogFalloff: 0.1,
      volColor: [1.15, 0.94, 0.55], volDensity: 0.0078, volBase: 1.0, volFalloff: 0.07, volMax: 55, volG: 0.5,
      exposure: 1.18, bloom: 0.055, bloomThresh: 1.5, sat: 1.08, contrast: 0.22, vignette: 0.36,
      shadowTint: [0.93, 1.02, 1.04], highTint: [1.05, 1.0, 0.93], lift: [0.004, 0.008, 0.008],
      aoRadA: 0.3, aoRadB: 1.3, aoPower: 1.0,
    };
  }
  function glows(t) {
    drawMotes(motes, t, [1.5, 1.25, 0.65]);
    for (const g of glints) GLOWS.add(g.x, g.y, g.z, g.s, g.k * 2.2 * (0.85 + 0.15 * Math.sin(t * 2 + g.ph)), g.k * 2.8, g.k * 1.8, 0);
  }
  sky.uGapAmt.value = 1;
  const shadow = t => ({ center: V3(0, 0.5, -3 + t * 1.1), half: 21 });
  return { name: 'raid', scene, update, pose, env: envF, glows, shadow, workers, soldiers };
}
