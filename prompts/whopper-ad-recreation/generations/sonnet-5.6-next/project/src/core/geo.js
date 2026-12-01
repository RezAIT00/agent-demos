// Procedural geometry builders. Everything is generated from numbers; no model files.
import * as THREE from 'three';
import { noise3, fbm3, rng, clamp, lerp, smooth } from './util.js';

// Parametric grid. fn(u, v) -> { p:[x,y,z], uv?:[a,b], d?:[x,y,z,w] }
export function grid(nu, nv, fn, { wrapU = false, flip = false } = {}) {
  const n = (nu + 1) * (nv + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), dat = new Float32Array(n * 4);
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const k = j * (nu + 1) + i, u = i / nu, v = j / nv;
      const r = fn(u, v);
      pos.set(r.p, k * 3);
      uv.set(r.uv || [u, v], k * 2);
      if (r.d) dat.set([r.d[0] || 0, r.d[1] || 0, r.d[2] || 0, r.d[3] || 0], k * 4);
    }
  }
  const idx = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      if (flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aData', new THREE.BufferAttribute(dat, 4));
  g.setIndex(idx);
  g.userData.grid = { nu, nv, wrapU };
  normals(g);
  return g;
}

export function normals(g) {
  g.computeVertexNormals();
  const gi = g.userData.grid;
  if (gi) {
    const N = g.attributes.normal;
    const row = gi.nu + 1;
    if (gi.wrapU) {
      for (let j = 0; j <= gi.nv; j++) {
        const a = j * row, b = a + gi.nu;
        const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b);
        const l = Math.hypot(x, y, z) || 1;
        N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l);
      }
    }
    // collapse pole rows (all vertices coincide) to a single averaged normal
    const P = g.attributes.position;
    for (const j of [0, gi.nv]) {
      const a = j * row;
      let same = true;
      for (let i = 1; i <= gi.nu && same; i++) {
        if (Math.abs(P.getX(a + i) - P.getX(a)) + Math.abs(P.getY(a + i) - P.getY(a)) + Math.abs(P.getZ(a + i) - P.getZ(a)) > 0.5) same = false;
      }
      if (same) {
        let x = 0, y = 0, z = 0;
        for (let i = 0; i <= gi.nu; i++) { x += N.getX(a + i); y += N.getY(a + i); z += N.getZ(a + i); }
        const l = Math.hypot(x, y, z) || 1;
        for (let i = 0; i <= gi.nu; i++) N.setXYZ(a + i, x / l, y / l, z / l);
      }
    }
  }
  N_check(g);
  return g;
}
function N_check(g) {
  const N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) {
    if (!Number.isFinite(N.getX(i)) || (N.getX(i) === 0 && N.getY(i) === 0 && N.getZ(i) === 0)) N.setXYZ(i, 0, 1, 0);
  }
}

// move every vertex along its normal by fn(x,y,z,nx,ny,nz, i)
export function displace(g, fn) {
  const P = g.attributes.position, N = g.attributes.normal;
  const out = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    const d = fn(x, y, z, nx, ny, nz, i);
    out[i * 3] = x + nx * d; out[i * 3 + 1] = y + ny * d; out[i * 3 + 2] = z + nz * d;
  }
  P.array.set(out);
  P.needsUpdate = true;
  return normals(g);
}

export function warp(g, fn) {
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const r = fn(P.getX(i), P.getY(i), P.getZ(i), i);
    P.setXYZ(i, r[0], r[1], r[2]);
  }
  P.needsUpdate = true;
  return normals(g);
}

// revolve a profile [[r, y, dataX?], ...] ordered bottom-center -> top-center (around +Y)
export function lathe(profile, nTheta, { rMod = null, uvFn = null, sx = 1, sz = 1 } = {}) {
  const nv = profile.length - 1;
  return grid(nTheta, nv, (u, v) => {
    const j = Math.round(v * nv);
    const [r0, y, dx] = profile[j];
    const th = u * Math.PI * 2;
    const r = rMod ? r0 * rMod(th, y, j / nv) : r0;
    return {
      p: [Math.cos(th) * r * sx, y, -Math.sin(th) * r * sz],
      uv: uvFn ? uvFn(r0, y, u) : [u, v],
      d: [dx || 0, 0, 0, 0],
    };
  }, { wrapU: true });
}

// rounded slab cross-section: radius R, thickness T (centred at y=0), edge roundness e, squareness n
export function slabProfile(R, T, e, nFace = 18, nEdge = 20, n = 2.4) {
  const pts = [];
  const h = T / 2;
  for (let i = 0; i < nFace; i++) pts.push([((R - e) * i) / nFace, -h, 1]);
  for (let i = 0; i <= nEdge; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / nEdge;
    const c = Math.cos(a), s = Math.sin(a);
    pts.push([R - e + e * Math.pow(Math.max(c, 0), 2 / n), h * Math.sign(s) * Math.pow(Math.abs(s), 2 / n), Math.abs(a) > 1.25 ? 1 : 0]);
  }
  for (let i = nFace - 1; i >= 0; i--) pts.push([((R - e) * i) / nFace, h, 1]);
  return pts;
}

// ---------- burger parts (units: bun radius ~ 500) ----------
export function crownGeo(R = 500, Hh = 330, seed = 1, { skirt = 0.1, flat = 0.78 } = {}) {
  const prof = [];
  // underside
  for (let i = 0; i < 12; i++) prof.push([(R * 0.9 * i) / 12, 0, 0]);
  prof.push([R * 0.93, 2, 0]); prof.push([R * 0.965, 8, 0]); prof.push([R * 0.99, 20, 0.02]); prof.push([R * 1.0, Hh * skirt * 0.6, 0.05]);
  const N = 60;
  for (let i = 1; i <= N; i++) {
    const t = (i / N) * (Math.PI / 2);
    const r = R * Math.pow(Math.max(Math.cos(t), 0), flat);
    const y = Hh * skirt * 0.6 + (Hh - Hh * skirt * 0.6) * Math.pow(Math.sin(t), 1.08);
    prof.push([r, y, Math.pow(Math.sin(t), 1.0)]);
  }
  const off = seed * 13.7;
  const g = lathe(prof, 220, { rMod: (th) => 1 + 0.018 * noise3(Math.cos(th) * 1.7 + off, Math.sin(th) * 1.7, off) });
  displace(g, (x, y, z) => fbm3(x * 0.006 + off, y * 0.006, z * 0.006, 3) * 9 + noise3(x * 0.024, y * 0.03 + off, z * 0.024) * 2.2);
  // gentle asymmetry of the dome
  warp(g, (x, y, z) => [x, y * (1 + 0.05 * noise3(x * 0.0022 + off, 0.3, z * 0.0022)), z]);
  g.userData.crown = { R, Hh, skirt, flat, off };
  return g;
}

// instanced sesame seeds lying on a crown made by crownGeo
export function sesameTransforms(g, count, seed, { size = 1, minH = 0.2 } = {}) {
  const r = rng(seed);
  const P = g.attributes.position, N = g.attributes.normal, D = g.attributes.aData, idx = g.index.array;
  const tris = [], areas = [];
  let total = 0;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t], i1 = idx[t + 1], i2 = idx[t + 2];
    const h = (D.getX(i0) + D.getX(i1) + D.getX(i2)) / 3;
    if (h < minH) continue;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2);
    const area = b.clone().sub(a).cross(c.clone().sub(a)).length() * 0.5 * (h < 0.4 ? 0.45 : 1);
    if (area <= 0) continue;
    total += area; tris.push(i0, i1, i2); areas.push(total);
  }
  const out = [], pts = [];
  const minD = Math.sqrt(total / count) * 0.62 ;
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const x = r() * total;
    let lo = 0, hi = areas.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (areas[m] < x) lo = m + 1; else hi = m; }
    const i0 = tris[lo * 3], i1 = tris[lo * 3 + 1], i2 = tris[lo * 3 + 2];
    let u = r(), v = r();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const p = new THREE.Vector3().fromBufferAttribute(P, i0).multiplyScalar(1 - u - v)
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(P, i1), u).addScaledVector(new THREE.Vector3().fromBufferAttribute(P, i2), v);
    if (pts.some((q) => q.distanceTo(p) < minD)) continue;
    const n = new THREE.Vector3().fromBufferAttribute(N, i0).add(new THREE.Vector3().fromBufferAttribute(N, i1)).add(new THREE.Vector3().fromBufferAttribute(N, i2)).normalize();
    pts.push(p.clone());
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * Math.PI * 2));
    const k = size * (0.82 + 0.36 * r());
    const m = new THREE.Matrix4().compose(p.addScaledVector(n, 2.2 * k), q, new THREE.Vector3(k, k * (0.85 + 0.3 * r()), k * (0.85 + 0.25 * r())));
    out.push(m);
  }
  return out;
}

export function sesameGeo() {
  // flattened teardrop, length 30, width 17, height 8
  const g = grid(20, 12, (u, v) => {
    const th = u * Math.PI * 2, ph = (v - 0.5) * Math.PI;
    const cx = Math.cos(ph) * Math.cos(th), cz = -Math.cos(ph) * Math.sin(th), cy = Math.sin(ph);
    const taper = 1 - 0.32 * smooth(0.0, 1.0, cx);
    return { p: [cx * 17 * (1 + 0.1 * smooth(0.5, 1, cx)), cy * 5.4, cz * 9.6 * taper] };
  }, { wrapU: true });
  return g;
}

export function heelGeo(R = 500, Hh = 150, seed = 2) {
  const prof = [];
  for (let i = 0; i < 10; i++) prof.push([(R * 0.84 * i) / 10, 0, 0]);
  const edge = [[0.88, 0.005], [0.915, 0.025], [0.94, 0.06], [0.962, 0.12], [0.978, 0.2], [0.99, 0.32], [0.998, 0.45], [1.0, 0.58], [0.998, 0.7], [0.99, 0.8], [0.978, 0.88], [0.958, 0.94], [0.93, 0.98], [0.9, 0.998]];
  for (let k = 0; k < edge.length - 1; k++) {
    for (let s = 0; s < 3; s++) {
      const t = s / 3;
      prof.push([R * lerp(edge[k][0], edge[k + 1][0], t), Hh * lerp(edge[k][1], edge[k + 1][1], t), lerp(edge[k][1], edge[k + 1][1], t)]);
    }
  }
  prof.push([R * 0.9, Hh, 1]);
  for (let i = 8; i >= 0; i--) prof.push([(R * 0.88 * i) / 9, Hh * (1.0 + 0.02 * (1 - i / 9)), 1]);
  const off = seed * 7.9;
  const g = lathe(prof, 200, { rMod: (th, y) => 1 + 0.016 * noise3(Math.cos(th) * 2.1 + off, Math.sin(th) * 2.1, y * 0.004) });
  displace(g, (x, y, z) => fbm3(x * 0.011 + off, y * 0.016, z * 0.011, 3) * 5.5 + noise3(x * 0.05, y * 0.05, z * 0.05 + off) * 1.4);
  return g;
}

export function pattyGeo(R = 505, T = 120, seed = 3, { lump = 1, nTheta = 560, rough = 1 } = {}) {
  const off = seed * 5.31;
  const prof = slabProfile(R, T, T * 0.62, 56, 46, 2.7);
  const g = lathe(prof, nTheta, {
    rMod: (th, y) => 1 + rough * (0.026 * noise3(Math.cos(th) * 2.4 + off, Math.sin(th) * 2.4, off)
      + 0.014 * noise3(Math.cos(th) * 9 + off, Math.sin(th) * 9, y * 0.02)
      + 0.007 * noise3(Math.cos(th) * 23, Math.sin(th) * 23 + off, y * 0.04)),
  });
  displace(g, (x, y, z) => {
    const a = fbm3(x * 0.014 + off, y * 0.02, z * 0.014, 3);
    const b = noise3(x * 0.045, y * 0.05 + off, z * 0.045);
    const c = noise3(x * 0.1 + off, y * 0.1, z * 0.1);
    const d = Math.abs(noise3(x * 0.031, y * 0.034 + off, z * 0.031 + off));
    return lump * (a * T * 0.1 + (Math.abs(b) - 0.35) * 6.0 + (d - 0.3) * 9.0 + c * 1.2);
  });
  return g;
}

export function discGeo(R, T, seed = 4, { crinkle = 0, crinkleW = 46, edgeWave = 0, edgeN = 0, e = null, nTheta = 160, wobble = 3, sx = 1, sz = 1 } = {}) {
  const off = seed * 3.17;
  const prof = slabProfile(R, T, e ?? T * 0.45, 24, 14, 3.2);
  const g = lathe(prof, nTheta, {
    sx, sz,
    rMod: (th) => 1 + 0.02 * noise3(Math.cos(th) * 1.8 + off, Math.sin(th) * 1.8, off) + (edgeN ? edgeWave * (Math.abs(Math.sin((th * edgeN) / 2)) - 0.6) : 0),
    uvFn: (r, y, u) => [r / R, u],
  });
  warp(g, (x, y, z) => {
    let dy = noise3(x * 0.006 + off, z * 0.006, off) * wobble * 3;
    if (crinkle) dy += crinkle * Math.sin((x / crinkleW) * Math.PI * 2 + noise3(x * 0.004, z * 0.004, off) * 1.2);
    return [x, y + dy, z];
  });
  return g;
}

// onion slice: ring with rounded-rectangular wall cross-section
export function ringGeo(Ro, wall, T, seed = 5, { sx = 1, sz = 1, arc = 1, wob = 1 } = {}) {
  const off = seed * 2.73;
  const sec = [];
  const NS = 36;
  for (let i = 0; i <= NS; i++) {
    const a = (i / NS) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    sec.push([Math.sign(c) * Math.pow(Math.abs(c), 0.5) * wall / 2, Math.sign(s) * Math.pow(Math.abs(s), 0.55) * T / 2]);
  }
  return grid(220, NS, (u, v) => {
    const th = u * Math.PI * 2 * arc;
    const j = Math.round(v * NS);
    const wm = 1 + 0.12 * noise3(Math.cos(th) * 2 + off, Math.sin(th) * 2, 0.5);
    const r = Ro - wall / 2 + sec[j][0] * wm + wob * 14 * noise3(Math.cos(th) * 1.3, Math.sin(th) * 1.3 + off, 0.1);
    const y = sec[j][1] + wob * 9 * noise3(Math.cos(th) * 1.9 + off, Math.sin(th) * 1.9, 2.0);
    return { p: [Math.cos(th) * r * sx, y, -Math.sin(th) * r * sz], uv: [sec[j][0] / wall + 0.5, u], d: [0, 0, 0, 0] };
  }, { wrapU: arc === 1, flip: true });
}

// ruffled lettuce leaf: from base (v=0) outward along +X to the frilled edge (v=1); Y is up.
export function leafGeo({ len = 300, width = 320, lift = 40, droop = 70, frill = 42, nf = 4.5, seed = 6, curl = 0.35, nu = 90, nv = 56 } = {}) {
  const off = seed * 4.41;
  const r = rng(seed * 31 + 7);
  const ph1 = r() * 6.28, ph2 = r() * 6.28;
  return grid(nu, nv, (u, v) => {
    const s = u - 0.5;
    const edgeShape = 1 + 0.22 * noise3(u * 3.3 + off, 0.2, off) + 0.1 * noise3(u * 9 + off, 1.7, off) + 0.045 * noise3(u * 26, 3.1, off);
    const L = len * (1 - 0.35 * Math.pow(Math.abs(s) * 2, 2.4)) * lerp(1, edgeShape, smooth(0.55, 1, v));
    const x = v * L;
    const wv = width * (0.28 + 0.72 * Math.pow(Math.sin(Math.min(1, v * 0.78 + 0.08) * Math.PI * 0.58), 0.9));
    let z = s * wv;
    const amp = frill * Math.pow(v, 1.7);
    const w1 = 0.55 * Math.sin(u * Math.PI * 2 * nf * 0.8 + ph1 + noise3(u * 3, v * 2, off) * 2.6) + 1.15 * noise3(u * nf * 2.1 + off, v * 2.2, off);
    const w2 = 1.3 * noise3(u * nf * 4.6, v * 4.2 + off, off + 3);
    let y = lift * Math.sin(v * Math.PI * 0.75) - droop * v * v + amp * (0.72 * w1 + 0.34 * w2) + curl * width * s * s * (0.4 + v)
      + noise3(x * 0.018 + off, z * 0.018, off) * 16 + noise3(x * 0.05, z * 0.05 + off, 1.0) * 5;
    const xx = x + amp * 0.35 * Math.cos(u * Math.PI * 2 * nf * 1.4 + ph2);
    z += amp * 0.2 * Math.cos(u * Math.PI * 2 * nf + ph1);
    return { p: [xx, y, z], uv: [u, v], d: [0, noise3(u * 3, v * 3, off + 9), 0, 0] };
  });
}

// soft square cheese slice draping over a disc of radius Rp
export function cheeseGeo(half, T, Rp, { drop = 0.9, maxDrop = 160, seed = 8, corner = 34 } = {}) {
  const off = seed * 1.93;
  const N = 110;
  const shape = (u, v, top) => {
    let x = (u - 0.5) * 2 * half, z = (v - 0.5) * 2 * half;
    // rounded square corners
    const ax = Math.abs(x), az = Math.abs(z), c = half - corner;
    if (ax > c && az > c) {
      const dx = ax - c, dz = az - c, l = Math.hypot(dx, dz), m = Math.max(dx, dz);
      const k = m / (l || 1);
      x = Math.sign(x) * (c + dx * k); z = Math.sign(z) * (c + dz * k);
    }
    const rr = Math.hypot(x, z);
    const over = Math.max(0, rr - Rp * (0.97 + 0.05 * noise3(x * 0.005, z * 0.005, off)));
    const sag = -Math.min(maxDrop, over * drop + over * over * 0.004);
    const pull = 1 - Math.min(0.12, over * 0.0006);
    const y = sag + noise3(x * 0.007 + off, z * 0.007, off) * 6 + (top ? T / 2 : -T / 2);
    return { p: [x * pull, y, z * pull], uv: [u, v], d: [Math.min(1, over / 120), 0, 0, 0] };
  };
  const top = grid(N, N, (u, v) => shape(u, v, true), { flip: true });
  const bot = grid(N, N, (u, v) => shape(u, v, false));
  const side = grid(N * 4, 2, (u, v) => {
    const s = (u * 4) % 4, k = Math.floor(s) % 4, t = s - Math.floor(s);
    const uvs = [[t, 0], [1, t], [1 - t, 1], [0, 1 - t]][u === 1 ? 0 : k];
    const a = shape(uvs[0], uvs[1], true), b = shape(uvs[0], uvs[1], false);
    return { p: [lerp(b.p[0], a.p[0], v), lerp(b.p[1], a.p[1], v), lerp(b.p[2], a.p[2], v)], uv: uvs, d: a.d };
  });
  return merge([top, bot, side]);
}

// flat ribbon / tube along a polyline. wFn(t), tFn(t): half width / half thickness
export function ribbon(points, wFn, tFn, { n = 160, ns = 28, sq = 1.0, up = [0, 1, 0], wave = null, ends = true, noiseAmp = 0, seed = 9, closed = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'centripetal');
  const upv = new THREE.Vector3(...up).normalize();
  const off = seed * 6.1;
  const frames = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    let side = new THREE.Vector3().crossVectors(tg, upv);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const nrm = new THREE.Vector3().crossVectors(side, tg).normalize();
    frames.push({ p, tg, side, nrm });
  }
  return grid(n, ns, (u, v) => {
    const i = Math.round(u * n), f = frames[i];
    const a = v * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    const cap = ends ? Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, Math.abs(u - 0.5) * 2 - 0.94) / 0.06, 2))) : 1;
    const w = wFn(u) * cap, th = tFn(u) * cap;
    const cx = Math.sign(c) * Math.pow(Math.abs(c), sq) * w, cy = Math.sign(s) * Math.pow(Math.abs(s), sq) * th;
    const p = f.p.clone().addScaledVector(f.side, cx).addScaledVector(f.nrm, cy);
    if (wave) { const o = wave(u, cx / (w || 1)); p.addScaledVector(f.nrm, o); }
    if (noiseAmp) p.addScaledVector(f.nrm, noise3(p.x * 0.03 + off, p.y * 0.03, p.z * 0.03) * noiseAmp);
    return { p: [p.x, p.y, p.z], uv: [u, cx / (2 * (w || 1)) + 0.5], d: [0, 0, 0, 0] };
  });
}

export function blobGeo(rx, ry, rz, seed = 10, amp = 0.12, freq = 1.6, detail = 48) {
  const off = seed * 2.11;
  return grid(detail * 2, detail, (u, v) => {
    const th = u * Math.PI * 2, ph = (v - 0.5) * Math.PI;
    const x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z = -Math.cos(ph) * Math.sin(th);
    const k = 1 + amp * fbm3(x * freq + off, y * freq, z * freq, 3) * 2;
    return { p: [x * rx * k, y * ry * k, z * rz * k], uv: [u, v] };
  }, { wrapU: true });
}

// Inflate a star-convex 2D outline (in XY, viewed from +Z) into a puffy slab with front face toward +Z.
// prof(s) gives height (0..1) at normalized radius s (0 centre .. 1 edge)
export function inflate(outline, { h = 40, prof = (s) => Math.pow(Math.max(0, 1 - Math.pow(s, 6)), 0.35), nr = 60, nt = 240, back = 0, noise = 0, nf = 0.02, seed = 11, edgeJitter = 0 } = {}) {
  let cx = 0, cy = 0;
  for (const p of outline) { cx += p[0]; cy += p[1]; }
  cx /= outline.length; cy /= outline.length;
  const curve = new THREE.CatmullRomCurve3(outline.map((p) => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal');
  const ring = [];
  for (let i = 0; i <= nt; i++) {
    const p = curve.getPointAt((i % nt) / nt);
    const j = edgeJitter ? 1 + edgeJitter * noise3(p.x * 0.05, p.y * 0.05, seed) : 1;
    ring.push([(p.x - cx) * j, (p.y - cy) * j]);
  }
  // orientation check so that the front face points to +Z
  let area = 0;
  for (let i = 0; i < nt; i++) area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  const front = grid(nt, nr, (u, v) => {
    const i = Math.round(u * nt);
    const s = 1 - v;
    const x = cx + ring[i][0] * s, y = cy + ring[i][1] * s;
    let z = h * prof(s) - back;
    if (noise) z += fbm3(x * nf, y * nf, seed, 3) * noise * smooth(1.0, 0.9, s);
    return { p: [x, y, z], uv: [x, y], d: [s, 0, 0, 0] };
  }, { wrapU: true, flip: area < 0 });
  return front;
}

export function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), dat = new Float32Array(nv * 4), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
    if (g.attributes.aData) dat.set(g.attributes.aData.array, vo * 4);
    const src = g.index.array;
    for (let i = 0; i < src.length; i++) idx[io + i] = src[i] + vo;
    vo += c; io += src.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('aData', new THREE.BufferAttribute(dat, 4));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// rounded-rectangle outline in the XZ plane: returns points with outward normals
export function roundRectPath(w, d, r, perCorner = 24, perSide = 40) {
  const pts = [];
  const corners = [[w / 2 - r, d / 2 - r, 0], [-(w / 2 - r), d / 2 - r, Math.PI / 2], [-(w / 2 - r), -(d / 2 - r), Math.PI], [w / 2 - r, -(d / 2 - r), -Math.PI / 2]];
  for (let c = 0; c < 4; c++) {
    const [cx, cz, a0] = corners[c];
    for (let i = 0; i <= perCorner; i++) {
      const a = a0 + (i / perCorner) * (Math.PI / 2);
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) });
    }
    const next = corners[(c + 1) % 4];
    const a1 = a0 + Math.PI / 2;
    const sx = cx + Math.cos(a1) * r, sz = cz + Math.sin(a1) * r;
    const ex = next[0] + Math.cos(a1) * r, ez = next[1] + Math.sin(a1) * r;
    for (let i = 1; i < perSide; i++) {
      const t = i / perSide;
      pts.push({ x: lerp(sx, ex, t), z: lerp(sz, ez, t), nx: Math.cos(a1), nz: Math.sin(a1) });
    }
  }
  pts.push(pts[0]);
  return pts;
}

// sweep a cross-section [[outwardOffset, height], ...] along a rounded rectangle
export function sweepRoundRect(w, d, r, section) {
  const path = roundRectPath(w, d, r);
  const n = path.length - 1, m = section.length - 1;
  return grid(n, m, (u, v) => {
    const q = path[Math.round(u * n)], s = section[Math.round(v * m)];
    return { p: [q.x + q.nx * s[0], s[1], q.z + q.nz * s[0]], uv: [u, v] };
  }, { wrapU: true });
}

// flat rounded rectangle (XZ plane, facing +Y) with uv spanning its bounding box
export function roundRectPlane(w, d, r) {
  const path = roundRectPath(w, d, r);
  const n = path.length - 1;
  return grid(n, 30, (u, v) => {
    const q = path[Math.round(u * n)];
    const s = 1 - v;
    const x = q.x * s, z = q.z * s;
    return { p: [x, 0, z], uv: [x / w + 0.5, 0.5 + z / d] };
  }, { wrapU: true, flip: true });
}

export function plane(w, h, nx = 1, ny = 1) {
  return grid(nx, ny, (u, v) => ({ p: [(u - 0.5) * w, (v - 0.5) * h, 0], uv: [u, v] }));
}

export { clamp, lerp };
