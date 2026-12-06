// ---------------------------------------------------------------------------
// Life: articulated citizens, trams, carts, boats, birds and the dust in the
// air.  Everything is a pure function of time.
// ---------------------------------------------------------------------------
const LIFE = { people: [], groups: [], trams: [], boats: [], flocks: [], dust: null, puffs: null };

// ------------------------------------------------------------------ the person
// parts: 0 body, 1 left leg, 2 right leg, 3 left arm, 4 right arm, 5 head
function personGeometry(hi) {
  const gb = new GB();
  const F = WORLD;
  const part = (bone, tintSlot, color = [1, 1, 1]) => { gb.set(M.PAINT, color, 0, 0, 0.78); gb.setFace(bone, tintSlot); };
  if (hi) {
    // legs and shoes
    for (const [s, bone] of [[-1, 1], [1, 2]]) {
      part(bone, 2); gb.prism(F, s * 0.11, 0, 0.07, 0.9, 0.065, 0.1, 7, { smooth: true });
      part(bone, 0, [0.09, 0.06, 0.045]); gb.box(F, s * 0.11, 0.045, 0.045, 0.13, 0.09, 0.27);
    }
    // coat
    part(0, 1); gb.lathe(F, 0, 0, [[0.02, 0.72], [0.23, 0.73], [0.19, 0.98], [0.2, 1.15], [0.235, 1.38], [0.18, 1.48], [0.07, 1.53]], 10);
    part(0, 2); gb.box(F, 0, 0.84, 0, 0.3, 0.1, 0.19);
    // scarf
    part(0, 3); gb.lathe(F, 0, 0, [[0.1, 1.46], [0.12, 1.5], [0.08, 1.55]], 10);
    gb.box(F, 0.07, 1.36, 0.19, 0.09, 0.3, 0.04);
    // arms and hands
    for (const [s, bone] of [[-1, 3], [1, 4]]) {
      part(bone, 1); gb.prism(F, s * 0.27, 0, 0.9, 1.42, 0.05, 0.075, 7, { smooth: true, top: true });
      part(bone, 0, [0.55, 0.33, 0.22]); gb.sphere(F, s * 0.27, 0.84, 0, 0.055, 6, 4, 1.3);
    }
    // head, hair, hat
    part(5, 0, [0.58, 0.35, 0.23]); gb.sphere(F, 0, 1.64, 0.005, 0.115, 10, 8, 1.12);
    part(5, 4); gb.sphere(F, 0, 1.69, -0.022, 0.118, 10, 6, 0.9);
    part(5, 3); gb.lathe(F, 0, 0, [[0.17, 1.72], [0.115, 1.735], [0.1, 1.8], [0.05, 1.83], [0.005, 1.835]], 10);
  } else {
    for (const [s, bone] of [[-1, 1], [1, 2]]) { part(bone, 2); gb.box(F, s * 0.11, 0.44, 0, 0.13, 0.88, 0.14, { skip: 'tb' }); }
    part(0, 1); gb.prism(F, 0, 0, 0.74, 1.5, 0.25, 0.2, 5, { top: true });
    for (const [s, bone] of [[-1, 3], [1, 4]]) { part(bone, 1); gb.box(F, s * 0.28, 1.14, 0, 0.09, 0.56, 0.1, { skip: 'b' }); }
    part(5, 0, [0.58, 0.35, 0.23]); gb.box(F, 0, 1.64, 0, 0.2, 0.24, 0.2, { skip: 'b' });
    part(5, 3); gb.box(F, 0, 1.78, 0, 0.24, 0.08, 0.24, { skip: 'b' });
  }
  return gb.build();
}


const personMaterial = (() => {
  let m = null;
  return () => m || (m = uberMaterial(['WALK', 'CYL'], { double: false }));
})();

function addPerson(x, phi, h, yaw, vx, vphi, kind, seed) {
  LIFE.people.push({ x, phi, h, yaw, vx, vphi, kind, seed });
}

function populate() {
  const r = rngTools(8181);
  for (const c of CROWD) addPerson(c.x, c.phi, c.h, c.yaw, 0, 0, c.kind, r());
  // walkers on every ring street
  for (let i = 0; i < N_TEETH; i++) {
    const x = toothX(i), hw = ringHalf(i), tram = TRAM_RINGS.includes(i);
    const busy = Math.abs(x + 20) < 120 || Math.abs(x - HOOK.x) < 60;
    const count = busy ? 150 : 72;
    for (let k = 0; k < count; k++) {
      const side = r.chance(0.5) ? -1 : 1;
      const dx = side * (tram ? r.range(1.65, hw - 0.2) : r.range(0.25, hw - 0.2));
      const h = Math.abs(dx) > hw - 0.45 ? 0.17 : 0.07;
      const phi = r() * TAU;
      const dir = r.chance(0.5) ? 1 : -1;
      const sp = r.chance(0.14) ? 0 : r.range(0.9, 1.7);
      addPerson(x + dx, phi, h, dir > 0 ? PI : 0, 0, dir * sp / R_CYL, sp ? 1 : 2, r());
      // couples and small groups
      if (sp && r.chance(0.2)) addPerson(x + dx + side * -0.6, phi + 0.0012, h, dir > 0 ? PI : 0, 0, dir * sp / R_CYL, 1, r());
    }
  }
  // avenue walkers (avenues run along x, broken by the canal)
  for (const phi of AVENUES) {
    for (let k = 0; k < 110; k++) {
      const west = r.chance(0.42);
      const x = west ? r.range(-450, CANAL.x0 - 48) : r.range(CANAL.x1 + 48, 450);
      const sp = r.range(0.7, 1.0), dir = r.chance(0.5) ? 1 : -1;
      addPerson(x, phi + r.range(-AVE_HALF + 0.7, AVE_HALF - 0.7) / R_CYL, 0.11, dir > 0 ? PI / 2 : -PI / 2, dir * sp, 0, 1, r());
    }
  }
}

function buildPeople(cylGroup) {
  populate();
  const geoHi = personGeometry(true), geoLo = personGeometry(false);
  const mat = personMaterial();
  const buckets = new Map();
  for (const p of LIFE.people) {
    const s = Math.floor(mod(p.phi, TAU) / TAU * NSEC) % NSEC;
    const k = Math.floor(clamp((p.x + 500) / 1000, 0, 0.9999) * NSLAB);
    const key = s * NSLAB + k;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(p);
  }
  for (const [key, list] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
    const n = list.length;
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
    list.forEach((p, i) => {
      A.set([p.x, p.phi, p.h, p.yaw], i * 4);
      B.set([p.vx, p.vphi, p.seed, p.kind], i * 4);
      const s = p.seed;
      C.set([Math.floor(fract(s * 7.13) * 12), Math.floor(fract(s * 13.7) * 5), Math.floor(fract(s * 23.9) * 6), 0], i * 4);
    });
    const attrs = { aInstA: new THREE.InstancedBufferAttribute(A, 4), aInstB: new THREE.InstancedBufferAttribute(B, 4), aInstC: new THREE.InstancedBufferAttribute(C, 4) };
    const s = Math.floor(key / NSLAB), k = key % NSLAB;
    const centre = cylPos(-500 + 200 * (k + 0.5), (s + 0.5) / NSEC * TAU, R_CYL + 15);
    const sphere = new THREE.Sphere(centre, 190);
    const make = geo => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = geo.index;
      for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
      for (const name in attrs) g.setAttribute(name, attrs[name]);
      g.instanceCount = n;
      g.boundingSphere = sphere;
      const m = makeMesh(g, mat, cylGroup, { cast: true });
      return m;
    };
    const hi = make(geoHi), lo = make(geoLo);
    LIFE.groups.push({ hi, lo, centre, radius: 120 });
  }
}

// ----------------------------------------------------------------------- trams
function tramGeometry(k) {
  const gb = new GB();
  const F = WORLD;
  const livery = [col('#8f2b23'), col('#215451'), col('#b4812b'), col('#2d4372')][k % 4];
  const cream = col('#d6c28c');
  // the car body is 15 m long, driving along local z
  gb.set(M.PAINT, livery, 0, 0, 0.35);
  gb.box(F, 0, 1.05, 0, 2.3, 0.95, 14.2);
  gb.set(M.PAINT, cream, 0, 0, 0.4);
  gb.box(F, 0, 2.91, 0, 2.3, 0.22, 14.2);
  // cream waist panels, lined out in brass
  for (let z = -6.21; z <= 6.22; z += 1.38) for (const s of [-1, 1]) {
    gb.set(M.PAINT, cream, 0, 0, 0.35); gb.box(F, s * 1.16, 1.18, z, 0.02, 0.5, 1.02);
    gb.set(M.PAINT, livery, 0, 0, 0.35); gb.box(F, s * 1.172, 1.18, z, 0.012, 0.36, 0.86);
    gb.set(M.BRASS, [1, 0.84, 0.52]); gb.box(F, s * 1.15, 2.52, z, 0.03, 0.05, 1.2);
  }
  gb.set(M.PAINT, livery, 0, 0, 0.35);
  for (let z = -6.9; z <= 6.91; z += 1.38) for (const s of [-1, 1]) gb.box(F, s * 1.1, 2.15, z, 0.1, 1.3, 0.16);
  // open sides: a lit toplight in every bay, a brass transom, benches and riders
  gb.set(M.EMIT, [1.0, 0.66, 0.32], 0, 0, 6);
  for (let z = -6.21; z <= 6.22; z += 1.38) for (const s of [-1, 1]) gb.box(F, s * 1.08, 2.66, z, 0.03, 0.24, 1.2);
  gb.set(M.BRASS, [1, 0.84, 0.52]);
  for (const s of [-1, 1]) { gb.box(F, s * 1.1, 2.52, 0, 0.05, 0.045, 13.8); gb.box(F, s * 1.15, 1.555, 0, 0.09, 0.05, 13.9); }
  const coats = ['#8e2f28', '#2f4d6e', '#3f5a3a', '#a0702c', '#5b3a62', '#c9b48a', '#7a4630', '#33545c'].map(h => col(h));
  for (let b = 0; b < 10; b++) {
    const z = -6.21 + b * 1.38;
    gb.set(M.TIMBER, [0.95, 0.62, 0.38], 0, 0.4);
    gb.box(F, 0, 1.78, z - 0.42, 1.9, 0.5, 0.07);
    gb.box(F, 0, 1.56, z - 0.17, 1.9, 0.07, 0.45);
    for (const x of [-0.7, -0.22, 0.26, 0.72]) {
      const j = hash2(b * 5.7 + k * 1.3, x * 11);
      if (j > 0.62) continue;
      const px = x + (j - 0.3) * 0.1, pz = z - 0.2, c = coats[Math.floor(j * 997) % coats.length];
      gb.set(M.PAINT, c, 0, 0, 0.8);
      gb.box(F, px, 1.83, pz, 0.34, 0.48, 0.23);
      gb.sphere(F, px, 2.05, pz, 0.19, 10, 6);
      gb.set(M.PAINT, [0.40, 0.23, 0.14], 0, 0, 0.7);
      gb.sphere(F, px, 2.33, pz + 0.01, 0.125, 10, 8);
      gb.set(M.PAINT, j < 0.3 ? [0.035, 0.022, 0.015] : coats[Math.floor(j * 131) % coats.length], 0, 0, 0.8);
      gb.sphere(F, px, 2.385, pz - 0.015, 0.132, 10, 6);
      if (j < 0.2) gb.box(F, px, 2.44, pz, 0.32, 0.03, 0.3);
    }
  }
  // the lamp strip along the ceiling
  gb.set(M.EMIT, [1.0, 0.78, 0.46], 0, 0, 6);
  gb.box(F, 0, 2.78, 0, 0.3, 0.04, 12.8);
  // advertisement boards and a lined-out cant rail
  gb.set(M.PAINT, livery, 0, 0, 0.35);
  for (const s of [-1, 1]) gb.box(F, s * 1.156, 2.91, 0, 0.012, 0.15, 14.0);
  for (const s of [-1, 1]) for (const z of [-3.45, 0, 3.45]) {
    gb.set(M.BRASS, [1, 0.84, 0.52]); gb.box(F, s * 1.17, 2.91, z, 0.012, 0.2, 2.2);
    gb.set(M.PAINT, [0.02, 0.03, 0.055], 0, 0, 0.35); gb.box(F, s * 1.182, 2.91, z, 0.008, 0.15, 2.08);
    gb.set(M.PAINT, cream, 0, 0, 0.5);
    for (let c = 0; c < 9; c++) gb.box(F, s * 1.19, 2.91, z - 0.8 + c * 0.2, 0.004, 0.08, c % 4 === 3 ? 0.05 : 0.12);
  }
  // rounded ends
  for (const s of [-1, 1]) {
    gb.set(M.PAINT, livery, 0, 0, 0.35);
    gb.lathe(F, 0, s * 7.1, [[1.15, 0.58], [1.15, 1.52]], 8, { a0: s > 0 ? -PI / 2 : PI / 2, arc: PI });
    gb.set(M.EMIT, [1.0, 0.66, 0.32], 0, 0, 6);
    gb.lathe(F, 0, s * 7.1, [[1.1, 1.52], [1.08, 2.8]], 6, { a0: s > 0 ? -0.72 : PI - 0.72, arc: 1.44 });
    // the driver at the controller
    gb.set(M.PAINT, [0.03, 0.045, 0.09], 0, 0, 0.8);
    gb.box(F, 0.1, 1.97, s * 7.55, 0.44, 0.86, 0.26);
    gb.set(M.PAINT, [0.40, 0.23, 0.14], 0, 0, 0.7); gb.sphere(F, 0.1, 2.55, s * 7.56, 0.13, 10, 8);
    gb.set(M.PAINT, [0.03, 0.045, 0.09], 0, 0, 0.6); gb.sphere(F, 0.1, 2.63, s * 7.54, 0.135, 10, 6);
    gb.box(F, 0.1, 2.62, s * 7.66, 0.2, 0.02, 0.14);
    gb.set(M.BRASS, [1, 0.84, 0.52]); gb.box(F, -0.3, 1.9, s * 7.95, 0.22, 0.75, 0.2);
    // window posts round the platform, and the destination box
    gb.set(M.PAINT, livery, 0, 0, 0.35);
    for (const a of [-1.05, -0.35, 0.35, 1.05]) gb.box(F, Math.sin(a) * 1.1, 2.16, s * (7.1 + Math.cos(a) * 1.1), 0.09, 1.28, 0.09);
    gb.set(M.BRASS, [1, 0.84, 0.52]); gb.box(F, 0, 3.0, s * 8.24, 1.0, 0.3, 0.08);
    gb.set(M.PAINT, [0.02, 0.03, 0.05], 0, 0, 0.3); gb.box(F, 0, 3.0, s * 8.285, 0.88, 0.2, 0.02);
    gb.set(M.PAINT, cream, 0, 0, 0.4);
    gb.lathe(F, 0, s * 7.1, [[1.15, 2.8], [1.15, 3.02]], 12, { a0: s > 0 ? -PI / 2 : PI / 2, arc: PI });
    gb.set(M.PAINT, [0.055, 0.075, 0.072], 0, 0, 0.62);
    gb.lathe(F, 0, s * 7.1, [[1.19, 3.02], [1.18, 3.1], [0.74, 3.35], [0.05, 3.42]], 12, { a0: s > 0 ? -PI / 2 : PI / 2, arc: PI });
    gb.set(M.EMIT, [1.0, 0.85, 0.55], 0, 0, 3);
    gb.sphere(F, 0, 1.2, s * 8.26, 0.17, 8, 6);
    gb.set(M.BRASS, [1, 0.84, 0.52]);
    gb.box(F, 0, 0.66, s * 8.2, 1.7, 0.16, 0.22);
  }
  // dark canvas roof with a glazed clerestory
  gb.set(M.PAINT, [0.055, 0.075, 0.072], 0, 0, 0.62);
  gb.box(F, 0, 3.06, 0, 2.42, 0.08, 14.3);
  gb.box(F, 0, 3.47, 0, 1.5, 0.08, 11.2);
  gb.set(M.PAINT, cream, 0, 0, 0.4);
  gb.box(F, 0, 3.26, 0, 1.34, 0.34, 10.9);
  gb.set(M.EMIT, [1.0, 0.7, 0.36], 0, 0, 6);
  for (let z = -5.0; z <= 5.01; z += 0.77) for (const s of [-1, 1]) gb.box(F, s * 0.675, 3.28, z, 0.02, 0.2, 0.55);
  gb.set(M.AGED, [0.8, 0.7, 0.5]);
  for (const z of [-3.9, -1.9, 3.9]) gb.box(F, 0, 3.55, z, 0.5, 0.1, 0.9);
  gb.set(M.BRASS, [1, 0.84, 0.52]);
  for (const y of [1.54, 0.62]) for (const s of [-1, 1]) gb.box(F, s * 1.17, y, 0, 0.05, 0.1, 14.3);
  gb.beam(F, [0, 3.3, -1], [0, 4.55, 1.2], 0.09);
  gb.beam(F, [0, 3.3, 3.4], [0, 4.55, 1.2], 0.09);
  gb.beam(F, [-0.7, 4.58, 1.2], [0.7, 4.58, 1.2], 0.08);
  gb.set(M.STEEL, [0.3, 0.3, 0.33]);
  for (const z of [-4.8, 4.8]) {
    gb.box(F, 0, 0.45, z, 1.8, 0.36, 2.6);
    for (const s of [-1, 1]) for (const dz of [-0.8, 0.8]) gb.lathe(axisFrame(s * 0.75, 0.38, z + dz), 0, 0, [[0.02, -0.09], [0.37, -0.08], [0.37, 0.08], [0.02, 0.09]], 12);
  }
  return gb.build();
}

// hero tram the camera rides beside on ring 24
const HERO_TRAM = { ring: 24, phi0: 0, v: 7.6 };
HERO_TRAM.phi0 = deg(308.6) - HERO_TRAM.v / R_CYL * 14.5;

function buildTrams(cylGroup) {
  const geos = [0, 1, 2, 3].map(tramGeometry);
  const mat = uberMaterial([]);
  const r = rngTools(404);
  for (const ring of TRAM_RINGS) {
    const count = 4;
    const dir = ring === HERO_TRAM.ring ? 1 : (r.chance(0.5) ? 1 : -1);
    const v = ring === HERO_TRAM.ring ? HERO_TRAM.v : r.range(4, 7);
    const base = ring === HERO_TRAM.ring ? HERO_TRAM.phi0 : r() * TAU;
    for (let k = 0; k < count; k++) {
      const m = makeMesh(geos[(ring + k) % 4], mat, cylGroup);      // matrix set by hand each frame
      LIFE.trams.push({ m, x: toothX(ring), phi0: base + k / count * TAU, w: dir * v / R_CYL });
    }
  }
}

// ----------------------------------------------------------------------- boats
function boatGeometry(k) {
  const gb = new GB();
  const F = WORLD;
  const hull = [col('#6d2f22'), col('#244a3c'), col('#28385e')][k % 3];
  const sec = [[-4.4, 0.05], [-3.6, 0.85], [-2, 1.25], [1.5, 1.25], [3.2, 0.9], [4.4, 0.05]];
  gb.set(M.PAINT, hull, 0, 0, 0.45);
  for (let i = 0; i < sec.length - 1; i++) {
    const [z0, w0] = sec[i], [z1, w1] = sec[i + 1];
    for (const s of [-1, 1]) {
      const a = [s * w0 * 0.6, -0.25, z0], b = [s * w1 * 0.6, -0.25, z1], c = [s * w1, 0.55, z1], d = [s * w0, 0.55, z0];
      if (s > 0) gb.quad(a, b, c, d, [[0, 0], [1, 0], [1, 1], [0, 1]]); else gb.quad(b, a, d, c, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  gb.set(M.TIMBER, [0.9, 0.65, 0.42], 0, k * 0.2);
  for (let i = 0; i < sec.length - 1; i++) {
    const [z0, w0] = sec[i], [z1, w1] = sec[i + 1];
    gb.quad([-w0, 0.4, z0], [-w1, 0.4, z1], [w1, 0.4, z1], [w0, 0.4, z0], [[0, z0], [0, z1], [2 * w1, z1], [2 * w0, z0]], [0, 1, 0]);
  }
  if (k % 3 === 0) {
    gb.set(M.PAINT, col('#d9c690'), 0, 0, 0.6); gb.box(F, 0, 0.95, -0.6, 1.8, 1.1, 3.2);
    gb.set(M.EMIT, [1, 0.64, 0.28], 0, 0, 0); for (const s of [-1, 1]) for (const z of [-1.6, -0.6, 0.4]) gb.box(F, s * 0.91, 1.05, z, 0.03, 0.45, 0.55);
    gb.set(M.PAINT, hull, 0, 0, 0.5); gb.box(F, 0, 1.55, -0.6, 2.0, 0.14, 3.4);
  } else {
    gb.set(M.TIMBER, [0.7, 0.5, 0.3]);
    for (let i = 0; i < 6; i++) gb.box(F, (hash1(i + k) - 0.5) * 1.3, 0.72, -2 + i * 0.75, 0.62, 0.6, 0.62);
  }
  gb.set(M.PAINT, col('#2b2a30'), 0, 0, 0.8); gb.prism(F, 0, 2.7, 0.4, 1.65, 0.2, 0.16, 7);
  gb.set(M.PAINT, col('#b87a50'), 0, 0, 0.7); gb.sphere(F, 0, 1.85, 2.7, 0.14, 8, 6);
  gb.set(M.BRASS); gb.beam(F, [0, 0.4, 3.6], [0, 1.4, 3.6], 0.07);
  gb.set(M.EMIT, [1, 0.62, 0.24], 0, 0, 0); gb.sphere(F, 0, 1.52, 3.6, 0.17, 8, 6);
  return gb.build();
}
function buildBoats(cylGroup) {
  const geos = [0, 1, 2].map(boatGeometry);
  const mat = uberMaterial([]);
  const r = rngTools(606);
  for (let k = 0; k < 22; k++) {
    const m = makeMesh(geos[k % 3], mat, cylGroup);
    const lane = k % 2 ? 1 : -1;
    // one boat is placed to pass under the camera over the canal
    const phi0 = k === 0 ? deg(309) : r() * TAU;
    LIFE.boats.push({ m, x: (CANAL.x0 + CANAL.x1) / 2 + lane * 1.7, phi0: k === 0 ? phi0 - 17.5 * 1.3 / R_CYL : phi0, w: lane * 1.3 / R_CYL, seed: r() });
  }
}

const _e1 = V3(), _e2 = V3(), _e3 = V3(), _p = V3();
// place a vehicle standing on the cylinder, heading along +/- phi
function setOnCylinder(m, x, phi, h, dir, bob = 0) {
  const c = Math.cos(phi), s = Math.sin(phi);
  const up = _e2.set(0, c, -s);
  const fwd = _e3.set(0, -s, -c).multiplyScalar(dir);       // direction of increasing phi
  const right = _e1.crossVectors(up, fwd);
  m.matrix.makeBasis(right, up, fwd);
  const r = R_CYL + h + bob;
  m.matrix.setPosition(x, r * c, -r * s);
  m.matrixWorldNeedsUpdate = true;
}

// ----------------------------------------------------------------------- birds
function birdGeometry() {
  const gb = new GB();
  gb.set(M.PAINT, [1, 1, 1], 0, 0, 0.7);
  const tri = (a, b, c, wing) => {
    const pts = [a, b, c];
    const n = norm3(cross3([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const ids = pts.map((p, i) => { gb.setFace(wing[i], 0); return gb.v(p[0], p[1], p[2], n[0], Math.abs(n[1]), n[2], 0, 0); });
    gb.tri(ids[0], ids[1], ids[2]);
  };
  tri([0, 0, 0.55], [-0.12, 0, -0.1], [0.12, 0, -0.1], [0, 0, 0]);
  tri([-0.12, 0, -0.1], [0, 0, -0.55], [0.12, 0, -0.1], [0, 0, 0]);
  for (const s of [-1, 1]) {
    tri([s * 0.1, 0, 0.18], [s * 0.62, 0, 0.02], [s * 0.1, 0, -0.14], [0, 0.55, 0]);
    tri([s * 0.62, 0, 0.02], [s * 1.15, 0, -0.26], [s * 0.1, 0, -0.14], [0.55, 1, 0]);
  }
  return gb.build();
}
function buildBirds(cylGroup) {
  const geo = birdGeometry();
  const mat = uberMaterial(['BIRD', 'CYL'], { double: true });
  const r = rngTools(909);
  const flock = (count, def) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = geo.index;
    for (const name in geo.attributes) g.setAttribute(name, geo.attributes[name]);
    const A = new Float32Array(count * 4);
    const birds = [];
    for (let i = 0; i < count; i++) {
      const light = r() < 0.5;
      A.set([r() * TAU, r.range(2.6, 3.8), light ? 0.75 : 0.18, light ? 0.72 : 0.17], i * 4);
      birds.push({ a: r() * TAU, b: r(), c: r(), d: r() });
    }
    g.setAttribute('aBird', new THREE.InstancedBufferAttribute(A, 4));
    const mesh = new THREE.InstancedMesh(g, mat, count);
    mesh.userData.cast = false;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cylGroup.add(mesh);
    LIFE.flocks.push({ mesh, birds, ...def });
  };
  // the flock that bursts off a roof when the first note sounds
  const bx = HOOK.x - 16, bphi = HOOK.phi - deg(2.6);
  flock(70, { type: 'burst', x: bx, phi: bphi, h: 27, t0: 0.40 });
  // wheeling flocks over the city
  for (const [x, a, h, rad] of [[-300, 338, 62, 26], [-150, 318, 55, 20], [-40, 312, 46, 16], [20, 40, 70, 30], [180, 330, 58, 22], [-420, 20, 75, 24], [330, 90, 66, 28], [-90, 120, 52, 18]])
    flock(34, { type: 'wheel', x, phi: deg(a), h, rad, speed: r.range(0.35, 0.6) * (r() < 0.5 ? -1 : 1) });
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = V3(), _v = V3(), _w = V3();
function placeBird(mesh, i, x, phi, h, vx, vup, vphi, scale, bank = 0) {
  const c = Math.cos(phi), s = Math.sin(phi), r = R_CYL + h;
  const er = _e2.set(0, c, -s), et = _w.set(0, -s, -c);
  const fwd = _e3.set(vx + 0, er.y * vup + et.y * vphi, er.z * vup + et.z * vphi).normalize();
  const right = _e1.crossVectors(er, fwd).normalize();
  const up = _v.crossVectors(fwd, right);
  if (bank) { right.addScaledVector(up, bank).normalize(); up.crossVectors(fwd, right); }
  _m4.makeBasis(right, up, fwd);
  _m4.scale(_s.set(scale, scale, scale));
  _m4.setPosition(x, r * c, -r * s);
  mesh.setMatrixAt(i, _m4);
}

function updateBirds(t) {
  for (const f of LIFE.flocks) {
    f.birds.forEach((b, i) => {
      if (f.type === 'burst') {
        const tau = t - f.t0 - b.b * 0.22;
        const spread = 6;
        const x0 = f.x + (b.c - 0.5) * 9, phi0 = f.phi + (b.d - 0.5) * 0.045;
        if (tau <= 0) {
          // sitting on the roof ridge, shuffling
          placeBird(f.mesh, i, x0, phi0, f.h + Math.max(0, Math.sin(t * 7 + b.a * 9)) * 0.12, Math.cos(b.a), 0, Math.sin(b.a), 0.55);
        } else {
          const e = 1 - Math.exp(-tau * 1.6);
          const vx = (-7 + Math.cos(b.a) * spread) , vp = (Math.sin(b.a) * spread - 3), vu = 5 + b.d * 5;
          const x = x0 + vx * (e / 1.6 + tau * 0.55);
          const arc = vp * (e / 1.6 + tau * 0.55);
          const h = f.h + vu * (1 - Math.exp(-tau * 0.55)) / 0.55 * 0.9 + Math.sin(tau * 3 + b.a) * 0.5;
          placeBird(f.mesh, i, x, phi0 + arc / (R_CYL + h), Math.min(h, 62), vx, vu * Math.exp(-tau * 0.55), vp, 0.7);
        }
      } else {
        const a = b.a + t * f.speed * (0.9 + b.b * 0.2);
        const rr = f.rad * (0.65 + b.c * 0.7);
        const x = f.x + Math.cos(a) * rr;
        const h = f.h + (b.d - 0.5) * 8 + Math.sin(a * 2 + b.b * 6) * 2.5;
        const phi = f.phi + Math.sin(a) * rr / R_CYL;
        const sg = Math.sign(f.speed);
        placeBird(f.mesh, i, x, phi, h, -Math.sin(a) * sg, 0.12 * Math.cos(a * 2), Math.cos(a) * sg, 0.8, -0.35 * sg);
      }
    });
    f.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------------ dust
// house-sized glittering flakes drifting in the box's air
function buildFlakes(scene) {
  const n = 356;
  const r = rngTools(31337);
  const base = [];
  const verts = [];
  const k = 7;
  for (let i = 0; i < k; i++) {
    const a0 = i / k * TAU, a1 = (i + 1) / k * TAU;
    const R = j => 0.55 + 0.45 * hash1(j % k * 3.7);
    verts.push(0, 0, 0, Math.cos(a0) * R(i), Math.sin(a0) * R(i), (hash1(i) - 0.5) * 0.35, Math.cos(a1) * R(i + 1), Math.sin(a1) * R(i + 1), (hash1((i + 1) % k) - 0.5) * 0.35);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
  let i = 0;
  // a few great flakes drift above the first tooth, catching the light in the opening frame
  for (; i < 16; i++) {
    A.set([HOOK.x + r.range(-52, 52), r.range(269, 304), r.range(2, 48), r.range(0.35, 1.25)], i * 4);
    B.set([r() * TAU, r() * TAU, r.range(0.12, 0.4), r()], i * 4);
  }
  while (i < n) {
    const x = r.range(-770, 770), y = r.range(-120, 395), z = r.range(-390, 600);
    if (Math.hypot(y, z) < 275 && Math.abs(x) < 540) continue;
    if (Math.abs(x) < 500 && z > -20 && y < R_TIP + z * TB + 20 && y > R_TIP + z * TB - 30) continue;
    A.set([x, y, z, r.range(1.1, 4.8) * (r() < 0.07 ? 2.0 : 1)], i * 4);
    B.set([r() * TAU, r() * TAU, r.range(0.15, 0.55), r()], i * 4);
    i++;
  }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
  g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTime, uTune: G.uTune, uSunDir: G.uSunDir, uFade: { value: 1 }, uRipple: { value: new THREE.Vector4(0, 0, 0, -10) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 aA, aB;
      uniform float uTime, uTune; uniform vec3 uSunDir; uniform vec4 uRipple; uniform float uFade;
      varying vec3 vC; varying float vA; varying vec2 vP;
      mat3 rot(vec3 k, float a){ float c=cos(a), s=sin(a), o=1.-c;
        return mat3(o*k.x*k.x+c, o*k.x*k.y+k.z*s, o*k.z*k.x-k.y*s, o*k.x*k.y-k.z*s, o*k.y*k.y+c, o*k.y*k.z+k.x*s, o*k.z*k.x+k.y*s, o*k.y*k.z-k.x*s, o*k.z*k.z+c); }
      void main(){
        vec3 c = aA.xyz + vec3(sin(uTime*.11+aB.x)*14., sin(uTime*.07+aB.y)*9. - uTime*.35, cos(uTime*.09+aB.x*1.7)*14.);
        // the shock from the first great note ripples through the dust
        float age = uTune - uRipple.w;
        if(age > 0. && age < 2.5){
          vec3 d = c - uRipple.xyz; float dist = length(d); float front = age*170.;
          float k = exp(-pow((dist-front)/28.,2.)) * exp(-age*1.3);
          c += d/max(dist,1.)*k*13.;
        }
        vec3 axis = normalize(vec3(sin(aB.y*3.), cos(aB.x*2.), sin(aB.x+aB.y)));
        mat3 R = rot(axis, aB.y + uTime*aB.z*(aB.w>.5?1.:-1.));
        vec3 p = c + R*position*aA.w;
        vec3 n = R*vec3(0.,0.,1.);
        vec3 V = normalize(cameraPosition - c);
        if(dot(n,V)<0.) n=-n;
        float spec = pow(max(dot(reflect(-V,n), uSunDir),0.), 22.);
        float spec2 = pow(max(dot(reflect(-V,n), normalize(vec3(.62,.38,.68))),0.), 30.);
        float d = length(cameraPosition - c);
        float near = smoothstep(14., 70., d);
        vC = vec3(1.0,.74,.46)*(.10 + spec*5.5 + spec2*4.) ;
        vA = (.13 + spec*.45) * near * uFade;
        vP = position.xy;
        gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying float vA; varying vec2 vP;
      void main(){ float e = 1.-smoothstep(.35,.95,length(vP)); float a = vA*(.45+.55*e); gl_FragColor = vec4(vC*a, a*.55); }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.userData.cast = false;
  scene.add(mesh);
  LIFE.dust = mesh;
}

// short-lived grit: trickles, the shock ring, and a puff at every release
function buildPuffs(scene) {
  const r = rngTools(2718);
  const P = [], V = [], T = [];                 // start+birth, velocity+life, size+kind
  const add = (p, birth, v, life, size, kind) => { P.push(p[0], p[1], p[2], birth); V.push(v[0], v[1], v[2], life); T.push(size, kind, r(), r()); };
  for (const n of NOTES) {
    const hero = n === HOOK;
    const count = hero ? 64 : 10;
    for (let i = 0; i < count; i++) {
      const a = r() * TAU, s = r.range(1, hero ? 11 : 5);
      add([n.x + (r() - 0.5) * 3, R_PICK - 0.5 + (r() - 0.5), -0.5 + (r() - 0.5)], n.t + r() * 0.04,
        [Math.cos(a) * s, Math.abs(Math.sin(a)) * s * 0.45 - 1, -Math.abs(Math.sin(a)) * s - r.range(2, 12)],
        r.range(0.5, hero ? 1.3 : 1.1), r.range(0.1, 0.3), 0);
    }
  }
  // dust trickling off the straining hero tooth
  const t0 = TEETH[HOOK.tooth];
  for (let i = 0; i < 520; i++) {
    const side = r() < 0.5 ? -1 : 1;
    const s = r.range(0.5, 46);
    const u = r() < 0.82 ? side * r.range(8.3, 9.1) : r.range(-8, 8);
    const birth = r.range(-1.6, 0.42);
    const lift = 7.6 * bendShape(1 - s / t0.L);
    add([t0.x + u, R_TIP + s * SB + lift - 0.2, s * CB], birth, [(r() - 0.5) * 0.8, -r.range(0.5, 3), (r() - 0.5) * 0.8], r.range(0.7, 1.6), r.range(0.05, 0.17), 1);
  }
  // grit squeezed out where the pick bears on the steel, streaming down past the balcony
  for (let i = 0; i < 420; i++) {
    const birth = r.range(-1.5, 0.4);
    const z = clamp((0.4 - birth) * 36, 0, 30);
    add([t0.x + (r() - 0.5) * 1.4, R_PICK - 0.6 - z * z / 510, z + (r() - 0.5) * 1.2], birth,
      [(r() - 0.5) * 3.2, -r.range(0.2, 2.6), (r() - 0.5) * 3.2 - 1.0], r.range(0.6, 1.5), r.range(0.04, 0.14), 1);
  }
  // the shock ripple
  for (let i = 0; i < 760; i++) {
    // a flat ring racing outward through the dusty air, in the plane of the comb
    const a = r() * TAU, el = (r() - 0.5) * 0.22, s = r.range(60, 74);
    add([t0.x + (r() - 0.5) * 3, R_TIP + 8.5 + (r() - 0.5) * 2, 2], 0.40 + r() * 0.02,
      [Math.cos(a) * Math.cos(el) * s, Math.sin(el) * s * 0.5 + Math.sin(a) * s * 0.18, Math.sin(a) * Math.cos(el) * s], r.range(0.4, 0.85), r.range(0.05, 0.17), 2);
  }
  const n = P.length / 4;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4));
  g.setAttribute('aV', new THREE.InstancedBufferAttribute(new Float32Array(V), 4));
  g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 4));
  g.instanceCount = n;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: G.uTune },
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 aP, aV, aT; uniform float uTime;
      varying vec2 vQ; varying float vA; varying vec3 vC;
      void main(){
        float age = uTime - aP.w;
        if(age < 0. || age > aV.w){ gl_Position = vec4(2.,2.,2.,1.); vA=0.; return; }
        float u = age/aV.w;
        float drag = aT.y > 1.5 ? 2.6 : 1.4;
        vec3 p = aP.xyz + aV.xyz*(1.-exp(-age*drag))/drag;
        if(aT.y > .5 && aT.y < 1.5) p.y -= 6.5*age*age;      // grit falling toward the axis
        else p.y -= 1.2*age*age;
        float grow = aT.y > .5 && aT.y < 1.5 ? 1. : 1. + u*(aT.y > 1.5 ? .9 : 1.8);
        float size = aT.x*grow;
        vec4 mv = viewMatrix*vec4(p,1.);
        size = max(size, -mv.z*.0011);
        mv.xy += position.xy*size;
        vQ = position.xy;
        vA = smoothstep(0., .08, u)*(1.-u)*(aT.y > 1.5 ? .34 : aT.y > .5 ? .8 : .17);
        vA *= smoothstep(2., 9., -mv.z);
        vC = mix(vec3(.95,.62,.34), vec3(1.5,1.1,.7), step(.86, aT.z));
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying float vA; varying vec3 vC;
      void main(){ float d = length(vQ); if(d>1.) discard; float a = vA*(1.-d*d); gl_FragColor = vec4(vC*a, a*.8); }`,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.userData.cast = false;
  scene.add(mesh);
  LIFE.puffs = mesh;
}

function buildLife(scene, cylGroup) {
  buildPeople(cylGroup);
  buildTrams(cylGroup);
  buildBoats(cylGroup);
  buildBirds(cylGroup);
  buildFlakes(scene);
  buildPuffs(scene);
  const hp = V3(HOOK.x, R_TIP + 4, 0);
  LIFE.dust.material.uniforms.uRipple.value.set(hp.x, hp.y, hp.z, 0.40);
}

// camLocal: camera position in cylinder-local space, for citizen level of detail
function updateLife(t, camLocal, roomness, tm, rot) {
  for (const g of LIFE.groups) {
    const d = camLocal.distanceTo(g.centre);
    g.hi.visible = d < 215;
    g.lo.visible = d >= 215 && d < 900 && roomness < 0.55;
  }
  for (const tr of LIFE.trams) setOnCylinder(tr.m, tr.x, tr.phi0 + tr.w * t, 0.09, Math.sign(tr.w));
  for (const b of LIFE.boats) setOnCylinder(b.m, b.x, b.phi0 + b.w * t, -0.8, Math.sign(b.w), Math.sin(t * 1.7 + b.seed * 9) * 0.05);
  updateBirds(t);
  LIFE.dust.material.uniforms.uFade.value = 1 - smooth(0.2, 0.75, roomness) * 0.85;
  // facade windows near the hook tower rattle after the great note
  const age = tm - 0.40;
  const p = cylPos(HOOK.x, HOOK.phi + rot, R_CYL + 20);
  G.uRattle.value.set(p.x, p.y, p.z, age > 0 && age < 3 ? Math.exp(-age / 0.55) : 0);
}
