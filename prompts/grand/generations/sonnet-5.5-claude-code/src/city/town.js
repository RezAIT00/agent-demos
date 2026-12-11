// The town: streets running with the spruce grain like field rows, two rows of houses between
// each pair, cross lanes, plazas, paving. Everything stays on the soundboard, clear of the works
// and under the strings.
import { TYPES, typeHeight, buildHouse, houseGlows, roofSpot } from './houses.js';
import { PLAZAS, STREET_GAP, STREET_W, GRAIN, ACROSS, toUV, fromUV, pathDist } from './plan.js';
import { lodField, mat, builder } from './util.js';
import { BLAST_GLSL } from './fx.js';

const WALLS = ['#bd6c55', '#2d7678', '#bd8a38', '#85689f', '#6c9e80', '#bd6c55', '#2d7678', '#bd8a38', '#85689f', '#6c9e80', '#a86472', '#486f9a', '#c2b194', '#b9994e'];
const ROOFS = ['#6c3322', '#6c3322', '#59271c', '#2b3342', '#1c4634', '#1e3a58', '#674616', '#401f35', '#703519'];
const TRIMS = ['#cfc0a0', '#c9ccc4', '#cfc0a0', '#2f6f73', '#3a4a8c', '#c9a650'];
const DOORS = ['#1f6b66', '#7a1f2b', '#2b3f7a', '#d28a1e', '#3d6b32', '#5a2e6e', '#a8452a'];
const FLOWERS = ['#e0357a', '#f0501e', '#f2c11e', '#f5f0ea', '#9a4fd0', '#e8283c'];
// neighbourhoods keep to their own colours, as old towns do, with the odd house that does not
// mix: how likely each house type is there (cottage, townhouse, narrow, shop, terrace, balcony,
// tower, wing, bakery, hall, campanile, rotunda)
const DISTRICTS = [
  { walls: ['#bd6c55', '#bd8a38', '#b9994e', '#c2b194', '#bd6c55'], roofs: ['#6c3322', '#6c3322', '#59271c', '#703519'], mix: [14, 22, 16, 6, 12, 14, 4, 6, 2, 2, 1.2, 0.8] },
  { walls: ['#2d7678', '#6c9e80', '#486f9a', '#c2b194', '#2d7678'], roofs: ['#2b3342', '#2b3342', '#1e3a58', '#252b3a'], mix: [3, 12, 24, 4, 12, 22, 11, 4, 0, 3, 2.4, 1.2] },
  { walls: ['#85689f', '#a86472', '#c2b194', '#85689f', '#9a85b5'], roofs: ['#401f35', '#2b3342', '#56242e', '#59271c'], mix: [8, 18, 22, 6, 8, 18, 6, 8, 2, 2, 1.0, 3] },
  { walls: ['#6c9e80', '#bd8a38', '#c2b194', '#73895a', '#b9994e'], roofs: ['#1c4634', '#1c4634', '#22563f', '#6c3322'], mix: [32, 18, 4, 6, 8, 2, 1, 16, 12, 1, 0.5, 0.5] },
  { walls: ['#c2b194', '#bd6c55', '#b39466', '#a86d48', '#cabfa6'], roofs: ['#674616', '#6c3322', '#5c2d18', '#703519'], mix: [10, 14, 6, 22, 10, 6, 2, 10, 12, 7, 0.6, 1.2] },
];
const hash2 = (i, j) => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const districtAt = (x, z) => {
  const wx = x + 46 * Math.sin(z * 0.017) + 20 * Math.sin(z * 0.051 + x * 0.013);
  const wz = z + 46 * Math.sin(x * 0.019) + 20 * Math.sin(x * 0.047);
  return DISTRICTS[Math.floor(hash2(Math.floor(wx / 150), Math.floor(wz / 150)) * DISTRICTS.length)];
};
/** 0..1 smooth hills of building height over the plan, some 140 across. */
const riseAt = (x, z) => {
  const u = x / 140, v = z / 140;
  const i = Math.floor(u), j = Math.floor(v);
  let a = u - i, b = v - j;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  const l = hash2(i, j) + (hash2(i + 1, j) - hash2(i, j)) * a;
  const m = hash2(i, j + 1) + (hash2(i + 1, j + 1) - hash2(i, j + 1)) * a;
  return l + (m - l) * b;
};

export function createTown(ctx, shared) {
  const { THREE, materials: M, lights, layout } = ctx;
  const plan = shared.plan;
  const r = ctx.rng('city-town');
  const pick = (a) => a[Math.floor(r() * a.length)];
  const live = ctx.quality === 'live';

  // extent of the region in street coordinates
  let uMin = 1e9, uMax = -1e9, vMin = 1e9, vMax = -1e9;
  for (const [x, z] of layout.soundboard.outline) {
    const [u, v] = toUV(x, z);
    uMin = Math.min(uMin, u); uMax = Math.max(uMax, u);
    vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
  }

  const houses = [];
  const avenues = []; // u positions of the broad ways that cross the grain
  for (let u = uMin + 95; u < uMax; u += 150 + hash2(Math.round(u), 3) * 70) avenues.push(u);
  const streets = []; // { u0, u1, v }
  const gardens = []; // spots between and behind the houses
  const k0 = Math.floor(vMin / STREET_GAP);
  const k1 = Math.ceil(vMax / STREET_GAP);
  const lanesOf = (k) => {
    const list = [];
    for (let u = uMin + ((k * 37) % 61 + 61) % 61; u < uMax; u += 58 + ((((k * 13 + Math.round(u)) % 23) + 23) % 23)) list.push(u);
    return list;
  };

  const footprintOk = (uc, vc, w, d, height) => {
    const [x, z] = fromUV(uc, vc);
    const rad = Math.hypot(w, d) / 2;
    if (plan.plazaAt(x, z, rad * 0.8)) return null;
    for (const [du, dv] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [0, 0]]) {
      const [px, pz] = fromUV(uc + du, vc + dv);
      if (!plan.inRegion(px, pz, 0.3)) return null;
      if (!plan.clearOfWorks(px, pz, 0.6)) return null;
    }
    if (!plan.clearOfWorks(x, z, Math.min(w, d) / 2)) return null;
    if (!plan.onOneLevel(x, z, Math.hypot(w, d) / 2 - 0.3)) return null;
    if (plan.headroom(x, z, rad) < height) return null;
    // nothing tall under the market galleries that hang from the long bridge
    if (height > 16.5 && pathDist(layout.bridges.long.path, x, z)[0] < layout.bridges.long.width / 2 + 5.5 + rad) return null;
    return [x, z];
  };

  for (let k = k0; k <= k1; k++) {
    const v = k * STREET_GAP;
    // the street itself, in runs of valid ground
    let start = null;
    let startLevel = null;
    for (let u = uMin; u <= uMax + 3; u += 3) {
      const [x, z] = fromUV(u, v);
      const ok = u <= uMax && plan.inRegion(x, z, 2.2) && plan.clearOfWorks(x, z, 1.4) && plan.onOneLevel(x, z, 2.2);
      const level = ok ? plan.levelAt(x, z) : null;
      if (start !== null && level !== startLevel) {
        if (u - 3 - start > 6) streets.push({ u0: start, u1: u - 3, v });
        start = null;
      }
      if (ok && start === null) {
        start = u;
        startLevel = level;
      }
    }
    const lanes = lanesOf(k);
    for (const side of [0, 1]) {
      let u = uMin + r() * 4;
      while (u < uMax) {
        if (hash2(Math.floor((u + 13 * (k & 1)) / 44), Math.floor(k / 3)) < 0.07) {
          const vc = side === 0 ? v + STREET_W / 2 + 3.2 : v + STREET_GAP - STREET_W / 2 - 3.2;
          const [gx, gz] = fromUV(u + 2, vc);
          if (plan.inRegion(gx, gz, 2) && plan.clearOfWorks(gx, gz, 2) && !plan.plazaAt(gx, gz, 2)) gardens.push({ x: gx, z: gz, kind: 'park', side, u: u + 2, v: vc });
          u += 4.2;
          continue;
        }
        // what is built here follows the neighbourhood; how tall, the hills of the skyline
        const [px, pz] = fromUV(u + 3, side === 0 ? v + STREET_W / 2 + 3 : v + STREET_GAP - STREET_W / 2 - 3);
        const mix = districtAt(px, pz).mix;
        let roll = r() * mix.reduce((a, b) => a + b, 0);
        let ti = 0;
        while (ti < mix.length - 1 && (roll -= mix[ti]) > 0) ti++;
        const scale = 0.86 + r() * 0.24;
        const sx = scale * (0.86 + r() * 0.34);
        const sz = scale * (0.92 + r() * 0.14);
        const sy = Math.max(0.74, Math.min(1.36, scale * (0.66 + 0.68 * riseAt(px, pz)) * (0.9 + r() * 0.2)));
        let placed = false;
        for (const cand of [ti, 4, 0]) {
          const t = TYPES[cand];
          const w = t.w * sx;
          const d = t.d * sz;
          const uc = u + w / 2;
          if (lanes.some((l) => Math.abs(l - uc) < w / 2 + 1.9)) continue;
          if (avenues.some((l) => Math.abs(l - uc) < w / 2 + 5.5)) continue;
          const vc = side === 0 ? v + STREET_W / 2 + d / 2 + 0.15 : v + STREET_GAP - STREET_W / 2 - d / 2 - 0.15;
          // under a low string the same house is built lower
          let tall = sy;
          let at = footprintOk(uc, vc, w, d, typeHeight(t) * tall + 0.4);
          if (!at && tall > 0.82) at = footprintOk(uc, vc, w, d, typeHeight(t) * (tall = 0.82) + 0.4);
          if (!at) continue;
          const [x, z] = at;
          const dir = side === 0 ? -1 : 1;
          const yaw = Math.atan2(ACROSS[0] * dir, ACROSS[1] * dir) + (r() - 0.5) * 0.05;
          houses.push({ type: cand, x, y: plan.groundY(x, z) - 0.03, z, yaw, scale: Math.min(sx, sz), sx, sy: tall, sz, u: uc, v: vc, w, d, street: v + (side ? STREET_GAP : 0), side });
          // terraces stand shoulder to shoulder; now and then an alley cuts between them
          u += w + 0.1 + r() * 0.5 + (r() < 0.12 ? 2.2 : 0);
          // now and then a gap with a little yard
          if (r() < 0.07) {
            const [gx, gz] = fromUV(u + 1.6, vc);
            if (plan.inRegion(gx, gz, 2) && plan.clearOfWorks(gx, gz, 2) && !plan.plazaAt(gx, gz, 2)) gardens.push({ x: gx, z: gz, kind: 'yard', side, u: u + 1.6, v: vc });
            u += 3.4;
          }
          placed = true;
          break;
        }
        if (!placed) {
          const vc = side === 0 ? v + STREET_W / 2 + 3 : v + STREET_GAP - STREET_W / 2 - 3;
          const [gx, gz] = fromUV(u + 1.5, vc);
          if (r() < 0.5 && plan.inRegion(gx, gz, 1.2) && plan.clearOfWorks(gx, gz, 1.2) && !plan.plazaAt(gx, gz, 1)) gardens.push({ x: gx, z: gz, kind: 'waste', side, u: u + 1.5, v: vc });
          u += 2.6;
        }
      }
    }
  }

  // ---------------------------------------------------------------- instances
  const group = new THREE.Group();
  group.name = 'town';
  const glass = M.get('windowGlass');
  const farGlass = M.get('windowGlass', { uGlow: 2.2, uLit: 0.66 });
  const wallSpec = {
    key: 'city-wall-foot',
    pars: 'varying float vFoot;',
    position: 'vFoot = position.y;',
    fragmentPars: 'varying float vFoot;',
    fragment: 'diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(0.0, 3.8, vFoot));',
  };
  const glassSpec = {
    key: 'city-window-wave',
    uniforms: { uTau: ctx.uniforms.uTau, uBlast: shared.fx.uniform },
    pars: `uniform float uTau; varying float vFlare;\n${BLAST_GLSL}`,
    position: /* glsl */ `
      vec4 hit = blastHit(instanceMatrix[3].xz);
      vFlare = hit.y >= 0.0 ? hit.x * (1.0 - smoothstep(0.1, 0.9, hit.y)) : 0.0;`,
    fragmentPars: 'varying float vFlare;',
    fragment: 'totalEmissiveRadiance *= 1.0 + 1.8 * vFlare;',
  };
  const matFor = (key, t, far = false) => {
    switch (key) {
      case 'wall': return { material: M.get('plaster', 'instanced'), color: 'wall', spec: wallSpec };
      case 'roof': return { material: M.get('roofTile', 'instanced'), color: 'roof' };
      case 'trim': return { material: M.get('paint', 'instanced'), color: 'trim' };
      case 'door': return { material: M.get('paint', 'instanced', { roughness: 0.46 }), color: 'door' };
      case 'glass': return { material: far ? farGlass : glass, spec: glassSpec };
      case 'stone': return { material: M.get('stone', { color: [0.4, 0.31, 0.22] }) };
      case 'wood': return { material: M.get('hardwood', 'beech', { clearcoat: 0.15 }) };
      case 'metal': return { material: M.get('brass', 'old') };
      case 'brick': return { material: M.get('plaster', 'terracotta') };
      case 'flower': return { material: M.get('foliage', 'instanced'), color: 'flower' };
      case 'leaf': return { material: M.get('foliage') };
      case 'awning': return { material: M.get('awning', t.awning) };
      default: throw new Error(`city: no material for house part ${key}`);
    }
  };
  const color = (hex, j = 0.06, fade = 0, dim = 0) => {
    const c = new THREE.Color(hex);
    // weathered: some houses paler or darker than their neighbours
    c.offsetHSL((r() - 0.5) * 0.035, (r() - 0.5) * j - fade * r(), (r() - 0.5) * j - dim * r());
    return c;
  };
  const items = TYPES.map(() => []);
  const roofs = [];
  for (const h of houses) {
    const t = TYPES[h.type];
    const m = mat(THREE, h.x, h.y, h.z, h.yaw, 0, 0, h.sx, h.sy, h.sz);
    items[h.type].push({
      x: h.x, y: h.y + (typeHeight(t) * h.sy) / 2, z: h.z,
      r: Math.hypot(h.w, h.d, typeHeight(t) * h.sy) * 0.55,
      matrix: m,
      colors: (() => {
        const d = r() < 0.2 ? null : districtAt(h.x, h.z);
        const whitewash = r() < 0.07;
        const wall = color(whitewash ? '#c9c0ac' : pick(d ? d.walls : WALLS), 0.1, 0.12, 0.07);
        const roof = color(pick(d ? d.roofs : ROOFS), 0.1, 0.14, 0.07);
        // (the M pair is what the lid mirror sees: dimmer, so the lamps and windows carry it)
        return { wall, roof, wallM: wall.clone().multiplyScalar(0.55), roofM: roof.clone().multiplyScalar(0.45), trim: color(pick(TRIMS)), door: color(pick(DOORS)), flower: color(pick(FLOWERS)) };
      })(),
    });
    // a lamp on the street side
    const [front] = houseGlows(h.type);
    const p = new THREE.Vector3(front[0], front[1], front[2]).applyMatrix4(m);
    lights.addGlow({ position: [p.x, p.y, p.z], color: r() < 0.82 ? '#ffa53a' : pick(['#ff6a3a', '#ffd070', '#ff7aa8', '#7ad0ff']), intensity: 0.85, radius: 8 });
    const spot = roofSpot(h.type);
    if (spot) {
      const s = new THREE.Vector3(...spot).applyMatrix4(m);
      roofs.push({ x: s.x, y: s.y, z: s.z, yaw: h.yaw, scale: h.scale });
    }
  }
  const fields = [];
  TYPES.forEach((t, ti) => {
    if (!items[ti].length) return;
    const geos = [0, 1, 2].map((l) => buildHouse(THREE, ti, l));
    const parts = (lod, cast) => Object.entries(geos[lod]).map(([key, geometry]) => ({ geometry, ...matFor(key, t, lod === 2), cast }));
    const levels = live
      ? [
          { dist: 45, cap: 40, parts: parts(0, true) },
          { dist: 220, parts: parts(1, true) },
          { dist: 1500, parts: parts(2, false) },
        ]
      : [
          { dist: 65, cap: 45, parts: parts(0, true) },
          { dist: 170, cap: 300, parts: parts(1, true) },
          { dist: 6000, parts: parts(2, true) },
        ];
    const mirror = Object.entries(geos[2]).map(([key, geometry]) => {
      const part = { geometry, ...matFor(key, t) };
      if (key === 'wall' || key === 'roof') part.color += 'M';
      return part;
    });
    fields.push(lodField(ctx, group, { name: `house-${t.name}`, items: items[ti], levels, mirror, keep: 40 }));
  });

  // ---------------------------------------------------------------- paving
  const cells = new Map();
  const cell = (x, z) => {
    const key = `${Math.floor(x / 220)},${Math.floor(z / 220)}`;
    let b = cells.get(key);
    if (!b) cells.set(key, (b = builder(THREE)));
    return b;
  };
  const lift = (x, z, h) => [x, plan.groundY(x, z) + h, z];
  const strip = (key, u0, u1, v0, v1, h) => {
    const n = Math.max(1, Math.ceil((u1 - u0) / 7));
    for (let i = 0; i < n; i++) {
      const a = u0 + ((u1 - u0) * i) / n;
      const c = u0 + ((u1 - u0) * (i + 1)) / n;
      const p = fromUV(a, v0), q = fromUV(c, v0), s = fromUV(c, v1), t = fromUV(a, v1);
      cell(p[0], p[1]).quad(key, lift(p[0], p[1], h), lift(q[0], q[1], h), lift(s[0], s[1], h), lift(t[0], t[1], h));
    }
  };
  // GRAIN x ACROSS points up, so quads (u0 v0, u1 v0, u1 v1, u0 v1) face +y
  void GRAIN;
  for (const s of streets) {
    const half = STREET_W / 2 - 0.35;
    strip('cobble', s.u0, s.u1, s.v - half, s.v + half, 0.1);
    for (const side of [-1, 1]) {
      const v = s.v + side * (half + 0.17);
      strip('kerb', s.u0, s.u1, v - 0.17, v + 0.17, 0.24);
    }
  }
  for (let k = k0; k < k1; k++) {
    for (const u of lanesOf(k)) {
      const v0 = k * STREET_GAP + STREET_W / 2 - 0.35;
      const v1 = (k + 1) * STREET_GAP - STREET_W / 2 + 0.35;
      const [x0, z0] = fromUV(u, v0);
      const [x1, z1] = fromUV(u, v1);
      const [xm, zm] = fromUV(u, (v0 + v1) / 2);
      if (!(plan.inRegion(x0, z0, 1) && plan.inRegion(x1, z1, 1) && plan.clearOfWorks(xm, zm, 3) && plan.clearOfWorks(x0, z0, 2) && plan.clearOfWorks(x1, z1, 2))) continue;
      if (!(plan.onOneLevel(xm, zm, 3) && plan.levelAt(x0, z0) === plan.levelAt(x1, z1))) continue;
      strip('cobble', u - 1.4, u + 1.4, v0, v1, 0.09);
    }
  }
  for (const u of avenues) {
    for (let v = vMin; v < vMax; v += 4) {
      const [x, z] = fromUV(u, v + 2);
      if (!plan.inRegion(x, z, 4.5) || !plan.clearOfWorks(x, z, 3.6) || !plan.onOneLevel(x, z, 4.2) || plan.plazaAt(x, z, 2)) continue;
      const p = fromUV(u - 3.6, v), q = fromUV(u + 3.6, v), s = fromUV(u + 3.6, v + 4), t = fromUV(u - 3.6, v + 4);
      cell(x, z).quad('kerb', lift(p[0], p[1], 0.18), lift(q[0], q[1], 0.18), lift(s[0], s[1], 0.18), lift(t[0], t[1], 0.18));
    }
  }
  for (const p of PLAZAS) {
    const rings = Math.max(4, Math.round(p.r / 3));
    const seg = Math.max(24, Math.round(p.r * 2.2));
    for (let i = 0; i < rings; i++) {
      const a = (p.r * i) / rings;
      const c = (p.r * (i + 1)) / rings;
      const key = i === rings - 1 ? 'kerb' : i % 3 === 1 ? 'rose' : i % 3 === 2 ? 'blue' : 'cobble';
      for (let j = 0; j < seg; j++) {
        const t0 = (j / seg) * Math.PI * 2;
        const t1 = ((j + 1) / seg) * Math.PI * 2;
        const q = (rad, th) => [p.x + Math.cos(th) * rad, p.z + Math.sin(th) * rad];
        const A = q(a, t0), B = q(c, t0), C = q(c, t1), D = q(a, t1);
        const mid = q((a + c) / 2, (t0 + t1) / 2);
        if (!plan.inRegion(mid[0], mid[1], 0.5) || !plan.clearOfWorks(mid[0], mid[1], 0.4)) continue;
        if (new Set([A, B, C, D].map((c) => plan.levelAt(c[0], c[1]))).size > 1) continue;
        const h = i === rings - 1 ? 0.3 : 0.16;
        cell(p.x, p.z).quad(key, lift(A[0], A[1], h), lift(D[0], D[1], h), lift(C[0], C[1], h), lift(B[0], B[1], h));
      }
    }
  }
  // the plot each house stands on: dark ground, so that blocks read as blocks from above
  for (const h of houses) {
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
    const at = (a, b) => {
      const x = h.x + a * c + b * s, z = h.z - a * s + b * c;
      return [x, h.y + 0.09, z];
    };
    const w = h.w / 2 + 0.7, front = h.d / 2 + 0.35, back = -h.d / 2 - 1.5;
    cell(h.x, h.z).quad('plot', at(-w, front), at(w, front), at(w, back), at(-w, back));
  }
  const paving = {
    plot: M.get('stone', { color: [0.075, 0.055, 0.045] }),
    cobble: M.get('stone', { color: [0.19, 0.14, 0.105] }),
    kerb: M.get('stone', { color: [0.30, 0.23, 0.17] }),
    rose: M.get('stone', 'rose'),
    blue: M.get('stone', 'blue'),
  };
  for (const b of cells.values()) {
    for (const [key, g] of Object.entries(b.geometries())) {
      const mesh = new THREE.Mesh(g, paving[key]);
      mesh.name = `paving-${key}`;
      mesh.userData.castShadow = false;
      group.add(mesh);
    }
  }

  return { group, fields, houses, streets, gardens, roofs, avenues, vRange: [vMin, vMax] };
}
