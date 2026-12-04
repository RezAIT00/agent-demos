// ---------------------------------------------------------------- geometry that is generated once from seeds
const SCENE = {
  NBLOCK: 28,
  NROCK: 200000,
  NDUST: 600000,
  moonBlocks() { // [drift.xyz, 0, seed.xyz, 0] per block, orbit frame (radial, tangential, normal), metres
    const rng = mulberry32(8127);
    const seeds = [];
    while (seeds.length < this.NBLOCK) {
      const p = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      const l = Math.hypot(...p);
      if (l > 1 || l < 0.2) continue;
      const s = V.mul(p, PHYS.Rm * (seeds.length < 22 ? 0.86 / l : 0.45));
      if (seeds.every(o => V.len(V.sub(o, s)) > PHYS.Rm * 0.36)) seeds.push(s);
    }
    const data = new Float32Array(this.NBLOCK * 8);
    const drift = [];
    seeds.forEach((s, i) => {
      const out = V.norm(s);
      // pulled apart along the radial direction first (that is what the tide does), then smeared along track
      const d = [out[0] * 270000 + s[0] * 0.13, out[1] * 250000 - s[0] * 0.24, out[2] * 150000];
      const jitter = 0.6 + 0.8 * rng();
      const dv = V.mul(d, jitter);
      drift.push(dv);
      data.set([dv[0], dv[1], dv[2], 0, s[0], s[1], s[2], 0], i * 8);
    });
    return { data, seeds, drift };
  },
  fragments(blocks, count, seed, kind) {
    // per piece: position, size | block, random, release time, distance to the nearest seam
    const rng = mulberry32(seed);
    const data = new Float32Array(count * 8);
    const seeds = blocks.seeds;
    let n = 0;
    while (n < count) {
      const p = [rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1];
      const l = Math.hypot(...p);
      if (l > 1) continue;
      let size;
      if (kind === 'rock') size = 3800 * Math.pow(1 - rng() * 0.999, -0.42);
      else size = 1000;
      const radius = PHYS.Rm * 0.975 - (kind === 'rock' ? size : 0);
      const pos = V.mul(p, radius);
      let d1 = 1e30, d2 = 1e30, b = 0;
      for (let k = 0; k < seeds.length; k++) {
        const s = seeds[k];
        const d = Math.hypot(pos[0] - s[0], pos[1] - s[1], pos[2] - s[2]);
        if (d < d1) { d2 = d1; d1 = d; b = k; } else if (d < d2) d2 = d;
      }
      const seam = (d2 - d1) * 0.5;
      if (kind === 'dust' && seam > 60000 && rng() > 0.35) continue;
      const surface = 1 - l;
      let release;
      if (kind === 'rock') release = 16.0 + 0.75 * rng() + 0.35 * (1 - surface);
      else release = 15.25 + 1.1 * rng() * rng() + clamp(seam / 600000) * 0.6;
      data.set([pos[0], pos[1], pos[2], size, b, rng(), release, seam], n * 8);
      n++;
    }
    return data;
  },
  icosphere(sub = 3) {
    const t = (1 + Math.sqrt(5)) / 2;
    const verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(V.norm);
    let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let s = 0; s < sub; s++) {
      const mid = new Map(), next = [];
      const m = (a, b) => {
        const key = a < b ? a * 100000 + b : b * 100000 + a;
        let v = mid.get(key);
        if (v === undefined) { v = verts.length; verts.push(V.norm(V.add(verts[a], verts[b]))); mid.set(key, v); }
        return v;
      };
      for (const [a, b, c] of faces) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
      faces = next;
    }
    const pos = new Float32Array(verts.length * 4);
    verts.forEach((v, i) => pos.set(v, i * 4));
    return { pos, index: new Uint32Array(faces.flat()), count: faces.length * 3 };
  },
  // near-field debris of the ring crossing: placed in the camera's co-moving frame at the crossing
  crossingRocks() {
    const t0 = 23.0;
    const cam = cameraAt(t0);
    const f = cam.basis.f, r = cam.basis.r, u = cam.basis.u;
    const rng = mulberry32(5150);
    const list = [];
    // hero rocks with chosen near misses: [time, right, up, radius, speed]
    const heroes = [
      [22.45, -55, -18, 15, 360], [22.72, 90, 34, 31, 420], [22.93, -30, 21, 7, 300], [23.08, 46, -52, 24, 380],
      [23.27, -210, 75, 96, 520], [23.46, 26, 19, 6, 270], [23.68, -64, -46, 18, 340],
    ];
    const add = (tc, x, y, rad, spd) => {
      const off = V.add(V.mul(r, x), V.mul(u, y));
      const vel = V.add(V.mul(f, -spd), V.add(V.mul(r, (rng() - 0.5) * 40), V.mul(u, (rng() - 0.5) * 40)));
      const axis = V.norm([rng() - 0.5, rng() - 0.5, rng() - 0.5]);
      list.push([off[0], off[1], off[2], rad, vel[0], vel[1], vel[2], tc, axis[0], axis[1], axis[2], (rng() - 0.5) * 3]);
    };
    heroes.forEach(h => add(...h));
    for (let i = 0; i < 520; i++) {
      const tc = 22.2 + rng() * 2.0;
      const ang = rng() * TAU, rad = 90 + Math.pow(rng(), 1.6) * 1700;
      // a thin sheet: tight across the plane, wide along it
      add(tc, Math.cos(ang) * rad * 1.6, Math.sin(ang) * rad * 0.55, 2 + 26 * Math.pow(rng(), 3), 260 + rng() * 260);
    }
    return { data: new Float32Array(list.flat()), count: list.length };
  },
};
