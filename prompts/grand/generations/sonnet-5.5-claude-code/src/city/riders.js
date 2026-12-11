// Everyone on the strings: the wave riders of the first note, tightrope commuters walking in file
// in threes along the trichords, porters and wave riders on the copper spans, and the cable cars.
// Positions come from the very modal state the strings are drawn from, so riders and wires cannot
// disagree. Everything is a function of tau and repeats every loop; in explore mode they answer
// the visitor's strikes instead of the score's.
import { buildHuman, citizenSpec, look, riderHands, handAt, CITIZEN_ATTRS, VARIANTS, POSE, FLAG, STRIDE } from './people.js';
import { builder, mat } from './util.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const smoother = (u) => {
  u = clamp(u, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};

/** The riders placed for the slow ride along the bass span (note 16, C2): s along the string. */
export const SPAN_AT = [0.2, 0.5, 0.8];

export function createRiders(ctx, shared) {
  const { THREE, layout, score, materials } = ctx;
  const loop = shared.loop;
  const rand = ctx.rng('city-riders');
  const live = ctx.quality === 'live';

  // ---- when each note is struck (the encore note is the first one, one loop later)
  const strikes = Array.from({ length: 89 }, () => []);
  for (const n of score.notes) if (!n.encore) strikes[n.note].push(n.tau);
  // the visitor's strikes, in explore mode
  const free = Array.from({ length: 89 }, () => []);
  let playing = false;
  /** Seconds since the strike of `note` that matters at L (huge if none). */
  const sinceStrike = (note, L) => {
    let best = 1e9;
    if (playing) {
      for (const s of free[note]) {
        const d = L - s;
        if (d > -0.9 && (best === 1e9 || Math.abs(d) < Math.abs(best))) best = d;
      }
      return best;
    }
    for (const s of strikes[note]) {
      let d = L - s;
      if (d > loop / 2) d -= loop;
      if (d < -loop / 2) d += loop;
      // the most relevant: the one whose window we are in
      if (d > -0.9 && d < 3.5) return d;
      if (Math.abs(d) < Math.abs(best)) best = d;
    }
    return best;
  };
  /** 0..1: crouched for a strike of `note` (just before it until a while after). */
  const gripping = (note, L, hold = 1.5) => {
    const d = sinceStrike(note, L);
    return smooth(-0.8, -0.25, d) * (1 - smooth(hold * 0.5, hold, d));
  };

  // ---- reading the strings
  const out = { u: 0, du: 0 };
  function wave(id, s) {
    out.u = 0;
    out.du = 0;
    const st = ctx.stringState;
    if (!st) return out;
    const data = st.data;
    const M = st.modes;
    const th = Math.PI * s;
    const c1 = Math.cos(th);
    let sp = 0, sc = Math.sin(th), cp = 1, cc = c1;
    const row = id * M;
    for (let i = 0; i < M; i++) {
      const q = data[row + i];
      out.u += q * sc;
      out.du += q * (i + 1) * Math.PI * cc;
      const sn = 2 * c1 * sc - sp;
      const cn = 2 * c1 * cc - cp;
      sp = sc; sc = sn; cp = cc; cc = cn;
    }
    return out;
  }

  // ---- the riders
  const riders = [];
  const colorsOf = (variant, over) => ({ ...look(THREE, rand, variant), ...(over || {}) });
  const col = (hex) => {
    const c = new THREE.Color(hex);
    return [c.r, c.g, c.b];
  };
  const pickVariant = () => [0, 1, 6, 2, 3, 0, 1, 4][Math.floor(rand() * 8)];
  const add = (r) => {
    r.variant ??= pickVariant();
    r.scale ??= VARIANTS[r.variant].child ? 0.74 : 0.96 + rand() * 0.07;
    r.seed = rand();
    r.colors = colorsOf(r.variant, r.over);
    r.flags ??= (rand() < 0.6 ? FLAG.hat : 0) | (rand() < 0.3 ? FLAG.scarf : 0);
    r.flags |= FLAG.rider;
    riders.push(r);
    return r;
  };

  // ---- 1. the wave riders of the first note: crouched and gripping on all three wires, thrown as
  // the wires whip back. ds = units along the string from the strike point toward the bridge.
  const heroNote = score.notes[0].note;
  const heroInfo = layout.notes[heroNote - 1];
  const heroString = (k) => layout.strings[heroInfo.stringIds[Math.min(k, heroInfo.stringIds.length - 1)]];
  const hero = [
    { k: 2, ds: 5.5, face: -1, A: 5.0, v: 1, far: 0.235, grip: POSE.grip, over: { aCoat: col('#e11f2a'), aPants: col('#1d2a52'), aAccent: col('#ffd23a') } },
    { k: 0, ds: -5.5, face: -1, A: 3.4, v: 0, far: 0.035, grip: POSE.crouchPole, loses: true, over: { aCoat: col('#1668c9'), aPants: col('#3a2a20'), aAccent: col('#ff7a1a') } },
    { k: 1, ds: 10, face: -1, A: 4.4, v: 6, far: 0.15, grip: POSE.crouchPole, over: { aCoat: col('#f2a814'), aPants: col('#23407a'), aAccent: col('#13a89a') } },
    { k: 0, ds: 15, face: -1, A: 5.6, v: 3, far: 0.045, grip: POSE.grip, over: { aCoat: col('#17a15c'), aPants: col('#b8244a'), aAccent: col('#f4e9cc') } },
    { k: 2, ds: 19.5, face: -1, A: 3.2, v: 2, far: 0.205, grip: POSE.crouchPole, over: { aCoat: col('#8c3cc0'), aPants: col('#e0932a'), aAccent: col('#ff4f6d') } },
    { k: 1, ds: 27, face: 1, A: 2.8, v: 4, far: 0.06, grip: POSE.crouchPole, over: { aCoat: col('#ff6a2a'), aPants: col('#22525c'), aAccent: col('#2f7dd6') } },
    { k: 2, ds: -12, face: -1, A: 2.6, v: 3, far: 0.17, grip: POSE.crouchPole, over: { aCoat: col('#e8457f'), aPants: col('#2b3a2a'), aAccent: col('#f6c431') } },
  ];
  hero.forEach((h, i) => {
    const st = heroString(h.k);
    const s0 = st.strikeS + h.ds / st.L;
    const v1 = 2.2 + rand() * 1.2;
    add({
      kind: 'hero', id: st.id, note: heroNote, s0, sFar: h.far, face: h.face, A: h.A, v1, grip: h.grip, pole: true,
      // the kink leaves the felt and reaches the farther riders a hair later
      tauL: 0.00083 + 0.000004 * Math.abs(h.ds), away: h.ds < 0 ? -1 : 1, variant: h.v, over: h.over, loses: h.loses,
      // (the loser's own hat has just left)
      flags: h.loses || i % 2 ? FLAG.scarf : FLAG.hat, scale: h.v === 4 ? 0.8 : 1.02,
    });
  });

  // ---- 2. commuters: three in file along each trichord, one behind another on the middle wire
  const damperRange = (note, st) => {
    const d = layout.notes[note - 1].damper;
    if (!d) return null;
    return [d.s - (d.length / 2 + 3) / st.L, d.s + (d.length / 2 + 3) / st.L];
  };
  const quarter = STRIDE / 4;
  const addGroup = (note, mid, half, opts = {}) => {
    const info = layout.notes[note - 1];
    const n = info.stringIds.length;
    const k = opts.k ?? Math.floor((n - 1) / 2 + (n === 2 && rand() < 0.5 ? 1 : 0));
    const id = info.stringIds[Math.min(k, n - 1)];
    const L = layout.strings[id].L;
    const halfU = Math.max(1, Math.round((half * L) / quarter)) * quarter; // units, whole strides per trip
    const speed = 0.7 + rand() * 0.35;
    const total = strikes[note].length * 0.8;
    const trips = Math.max(1, Math.round((speed * (loop - total)) / (4 * halfU)));
    const start = opts.start ?? rand();
    const count = opts.count ?? 3;
    const variant = pickVariant();
    const phase = rand() * 6.28;
    for (let i = 0; i < count; i++) {
      add({
        kind: 'walk', id, note, mid: mid + ((i - (count - 1) / 2) * 3.1 + (rand() - 0.5) * 0.4) / L, halfS: halfU / L, halfU, trips, start, L,
        stride0: phase + i * 1.9, variant: opts.variant ?? (i === 1 ? variant : pickVariant()), flags: opts.flags,
        pose: opts.pose, pole: (opts.pose ?? POSE.balance) === POSE.balance,
      });
    }
  };
  for (let note = 21; note <= 88; note++) {
    const info = layout.notes[note - 1];
    const st = layout.strings[info.stringIds[0]];
    const L = st.L;
    const d = damperRange(note, st);
    let sA = d ? d[1] : st.strikeS + 16 / L;
    if (note === heroNote) sA = Math.max(sA, 0.45);
    const sB = 1 - 13 / L;
    const len = (sB - sA) * L;
    if (len < 14) continue;
    const want = len / (live ? 330 : 112);
    const groups = Math.max(note >= 44 && note <= 72 && !live ? 1 : 0, Math.floor(want + rand()));
    for (let g = 0; g < groups; g++) {
      const seg = (sB - sA) / groups;
      const half = Math.min(seg * 0.42, (6 + rand() * 26) / L);
      const room = Math.max(0, seg - 2 * (half + 4 / L));
      addGroup(note, sA + seg * g + half + 4 / L + rand() * room, half);
    }
    // undamped strings near the treble end also carry a rider on the short agraffe side
    if (!d && L > 70 && rand() < 0.5) addGroup(note, st.strikeS * 0.5, 3 / L, { count: 1 });
  }
  // a second and third file down the first note's own strings, braced for the wave
  for (const mid of [0.5, 0.72]) addGroup(heroNote, mid, 3.5 / heroString(0).L, { start: mid === 0.5 ? 0.25 : 0.75, k: mid === 0.5 ? 1 : 0 });

  // ---- 3. porters on the copper spans, and riders on the crest of the big held note
  for (let note = 1; note <= 20; note++) {
    const info = layout.notes[note - 1];
    const st = layout.strings[info.stringIds[0]];
    const L = st.L;
    const d = damperRange(note, st);
    const sA = d ? d[1] + 20 / L : 0.15;
    const sB = 1 - 34 / L;
    if (note === 16 || note === 17) continue; // C2 is the ride; C#2 beside it stays clear and still
    const n = live ? 1 : 2 + Math.floor(rand() * 3);
    for (let g = 0; g < n; g++) {
      const seg = (sB - sA) / n;
      const half = Math.min(seg * 0.42, (15 + rand() * 40) / L);
      const k = Math.floor(rand() * info.stringIds.length);
      const porter = rand() < 0.6;
      addGroup(note, sA + seg * g + half + rand() * Math.max(0, seg - 2 * half), half, {
        k, count: porter ? 2 : 3, variant: porter ? 5 : undefined, pose: porter ? POSE.porter : POSE.balance,
        flags: porter ? FLAG.sack | (rand() < 0.7 ? FLAG.hat : 0) : (rand() < 0.5 ? FLAG.bag : 0) | FLAG.hat,
      });
    }
  }
  const flags = []; // pennants carried on the span
  {
    const info = layout.notes[15];
    // three close together at 0.425-0.444 for a close pass along the crest
    [0.425, 0.4335, 0.444, 0.575].forEach((s, i) => {
      const id = info.stringIds[i % info.stringIds.length];
      add({ kind: 'crest', id, note: 16, s0: s, face: i % 3 === 0 ? -1 : 1, variant: [6, 2, 4, 1][i], pole: true, flags: i % 2 ? FLAG.hat : FLAG.scarf });
    });
    // and a knot of riders at a fifth, half and four fifths of the span, each with a tall pennant,
    // so that the rise and fall of the string can be read from one end of it to the other
    const coats = [['#e11f2a', '#f2c11e', '#f4ead6'], ['#f2c11e', '#e11f2a', '#13a89a'], ['#13a89a', '#f4ead6', '#e11f2a']];
    const cloth = ['#ff2b20', '#ffc21e', '#19c4b0'];
    SPAN_AT.forEach((s, i) => {
      const id = info.stringIds[0];
      const L = layout.strings[id].L;
      for (let j = 0; j < 3; j++) {
        const bearer = j === 1;
        const r = add({
          kind: 'span', id, note: 16, s0: s + ((j - 1) * 3.4) / L, face: -1, bearer, pole: !bearer,
          variant: [0, 1, 6][j], over: { aCoat: col(coats[i][j]) }, flags: FLAG.scarf | (j ? 0 : FLAG.hat),
          scale: 1.05,
        });
        if (bearer) flags.push({ rider: r, color: cloth[i] });
      }
      // one more on the second wire of the pair
      add({ kind: 'span', id: info.stringIds[1], note: 16, s0: s + 5.5 / L, face: -1, pole: true, variant: 3, over: { aCoat: col('#e8457f') }, flags: FLAG.hat });
    });
  }

  // ---- 4. cable cars, hung below the copper spans
  const cars = [];
  for (const [note, k, s0, s1] of [[3, 0, 0.17, 0.9], [6, 0, 0.3, 0.8], [9, 0, 0.14, 0.75], [12, 1, 0.26, 0.86], [14, 0, 0.13, 0.7], [18, 1, 0.34, 0.92], [19, 0, 0.14, 0.88], [5, 0, 0.026, 0.045], [11, 0, 0.026, 0.05], [18, 1, 0.03, 0.06]]) {
    const info = layout.notes[note - 1];
    const id = info.stringIds[Math.min(k, info.stringIds.length - 1)];
    const L = layout.strings[id].L;
    const docked = s1 < 0.1;
    cars.push({
      id, note, s0, s1, L,
      trips: docked ? 1 : Math.max(1, Math.round((2.6 * loop) / (2 * (s1 - s0) * L))),
      start: rand(), hue: ['#d02b32', '#127f86', '#e8a11c', '#2457a8', '#6e2c8c', '#2f7d4a', '#d9496f'][cars.length % 7],
    });
  }
  // passengers ride in the open cars
  cars.forEach((car, ci) => {
    for (let i = 0; i < 3; i++) {
      add({ kind: 'car', id: car.id, note: car.note, car: ci, dz: (i - 1) * 1.15, dx: (i - 1) * 0.35, yaw: rand() * 6.28, variant: pickVariant(), flags: FLAG.hat, pose: i === 1 ? POSE.wave : POSE.idle });
    }
  });

  // ---------------------------------------------------------------- meshes
  const group = new THREE.Group();
  group.name = 'riders';
  const base = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  const spec = citizenSpec(shared.citizenUniforms);
  const byVariant = VARIANTS.map((_, v) => riders.filter((r) => r.variant === v));
  const sets = [];
  for (let v = 0; v < VARIANTS.length; v++) {
    const list = byVariant[v];
    if (!list.length) continue;
    const levels = [0, 1, 2, 3].map((lod) => {
      const geometry = buildHuman(THREE, v, lod);
      const attrs = {};
      for (const [name, size] of Object.entries(CITIZEN_ATTRS)) {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(list.length * size), size);
        a.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute(name, a);
        attrs[name] = a;
      }
      const mesh = new THREE.InstancedMesh(geometry, base, list.length);
      mesh.name = `riders-${VARIANTS[v].name}-${lod}`;
      mesh.frustumCulled = false;
      mesh.userData.castShadow = lod < 2;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      materials.animate(mesh, spec);
      group.add(mesh);
      return { mesh, attrs, count: 0 };
    });
    sets.push({ list, levels });
  }

  // ---- balance poles: rigid, four metres, plain ash with bound grips and brass weights
  const poleCount = riders.filter((r) => r.pole).length;
  const poleMeshes = (() => {
    const b = builder(THREE);
    // along x, centred
    b.rod('ash', [-2.0, 0, 0], [2.0, 0, 0], 0.036, 8);
    for (const s of [-1, 1]) {
      b.rod('band', [s * 1.52, 0, 0], [s * 1.74, 0, 0], 0.046, 8);
      b.rod('band', [s * 0.3, 0, 0], [s * 0.52, 0, 0], 0.044, 8);
      b.sphere('brass', s * 2.02, 0, 0, 0.085, 10, 8, 1.3, 1, 1);
    }
    const mats = { ash: materials.get('hardwood', 'beech', { color: '#e9c98c' }), band: materials.get('cloth', '#b8242c'), brass: materials.get('brass') };
    return Object.entries(b.geometries()).map(([key, g]) => {
      const mesh = new THREE.InstancedMesh(g, mats[key], Math.max(1, poleCount));
      mesh.name = `balancepole-${key}`;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    });
  })();
  // ---- pennants of the span riders: a tall staff and a long swallow-tailed cloth
  const pennant = (() => {
    const staff = builder(THREE);
    staff.rod('wood', [0, 0, 0], [0, 4.6, 0], 0.05, 8);
    staff.sphere('wood', 0, 4.68, 0, 0.11, 10, 8);
    const cloth = new THREE.PlaneGeometry(2.6, 1.15, 20, 6).translate(1.3, 0, 0);
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 2.6, v = p.getY(i) / 1.15;
      const tail = (1 - Math.min(1, Math.abs(v) * 2.4)) * 0.55 * smooth(0.55, 1, u);
      p.setXYZ(i, p.getX(i) - tail, 3.95 + p.getY(i) * (1 - 0.45 * u) + 0.12 * Math.sin(u * 7.5) * u, 0.24 * Math.sin(u * 9.0 + v * 2.0) * u);
    }
    cloth.computeVertexNormals();
    const staffMesh = new THREE.InstancedMesh(staff.geometry('wood'), materials.get('hardwood', 'walnut'), Math.max(1, flags.length));
    const clothMesh = new THREE.InstancedMesh(cloth, materials.get('cloth', 'instanced', { side: 'double' }), Math.max(1, flags.length));
    flags.forEach((f, i) => clothMesh.setColorAt(i, new THREE.Color(f.color)));
    for (const m of [staffMesh, clothMesh]) {
      m.name = 'pennant';
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      group.add(m);
    }
    return [staffMesh, clothMesh];
  })();

  // ---- cable car model: the gondola's roof is at y = 0, the hanger is built round its string
  const carParts = (() => {
    const b = builder(THREE);
    const floor = -2.75;
    // open gondola: floor, waist-high sides, corner posts, curved roof
    b.add('paint', new RoundedBoxGeometry(2.5, 0.28, 4.2, 2, 0.12), mat(THREE, 0, floor - 0.14, 0));
    for (const s of [-1, 1]) {
      b.add('paint', new RoundedBoxGeometry(0.14, 0.95, 4.2, 2, 0.06), mat(THREE, s * 1.2, floor + 0.48, 0));
      b.add('trim', new THREE.BoxGeometry(0.2, 0.08, 4.28), mat(THREE, s * 1.2, floor + 0.99, 0));
      for (const z of [-2.02, 0, 2.02]) b.add('brass', new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), mat(THREE, s * 1.2, floor + 1.75, z));
      for (let z = -1.6; z <= 1.61; z += 0.8) b.add('trim', new THREE.TorusGeometry(0.26, 0.04, 4, 12), mat(THREE, s * 1.29, floor + 0.46, z, Math.PI / 2));
    }
    for (const z of [-2.05, 2.05]) {
      b.add('paint', new RoundedBoxGeometry(2.4, 0.95, 0.14, 2, 0.06), mat(THREE, 0, floor + 0.48, z));
      b.add('glass', new THREE.SphereGeometry(0.17, 10, 8), mat(THREE, 0.9, floor + 1.2, z * 1.07));
      b.add('glass', new THREE.SphereGeometry(0.12, 8, 6), mat(THREE, -0.8, floor + 2.3, z * 0.98));
    }
    b.add('roof', new THREE.CylinderGeometry(1.5, 1.5, 4.5, 20, 1, false, -Math.PI * 0.32, Math.PI * 0.64), mat(THREE, 0, floor + 1.35, 0, 0, -Math.PI / 2, 0));
    b.add('roof', new THREE.BoxGeometry(2.65, 0.12, 4.5), mat(THREE, 0, floor + 2.6, 0));
    return b.geometries();
  })();
  const carMaterials = {
    paint: materials.get('paint', 'instanced'),
    trim: materials.get('paint', 'cream'),
    roof: materials.get('roofTile', 'instanced', { uTile: [0.5, 0.5], uMoss: 0.1, roughness: 0.4 }),
    brass: materials.get('brass'),
    metal: materials.get('steel', 'dark'),
    glass: materials.get('lantern', 'amber'),
  };
  const carMeshes = Object.entries(carParts).map(([key, g]) => {
    const mesh = new THREE.InstancedMesh(g, carMaterials[key], cars.length);
    mesh.name = `cablecar-${key}`;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (key === 'paint' || key === 'roof') cars.forEach((c, i) => mesh.setColorAt(i, new THREE.Color(c.hue).multiplyScalar(key === 'roof' ? 0.75 : 1)));
    group.add(mesh);
    return mesh;
  });
  // hanger: two grooved wheels on top of the string and arms round it down to the roof
  const hangers = cars.map((c) => {
    const rad = layout.strings[c.id].radius;
    c.drop = rad + 0.9;
    const b = builder(THREE);
    const side = rad + 0.65;
    for (const z of [-1.15, 1.15]) {
      b.add('brass', new THREE.TorusGeometry(0.46, 0.13, 8, 18), mat(THREE, 0, rad + 0.46, z, Math.PI / 2));
      b.rod('metal', [0, rad + 0.46, z], [side, rad + 0.46, z], 0.08, 6);
      b.rod('metal', [side, rad + 0.46, z], [side, -c.drop + 0.1, z], 0.09, 6);
      b.rod('metal', [side, -c.drop + 0.1, z], [0.2, -c.drop, z * 0.8], 0.09, 6);
    }
    b.rod('metal', [side, -c.drop + 0.1, -1.15], [side, -c.drop + 0.1, 1.15], 0.1, 6);
    const g = b.geometries();
    const hanger = new THREE.Group();
    hanger.add(new THREE.Mesh(g.brass, carMaterials.brass), new THREE.Mesh(g.metal, carMaterials.metal));
    group.add(hanger);
    return hanger;
  });

  // ---- the lost hat of the second rider: a wide felt hat, head size
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3();
  const HAT_UP = new THREE.Vector3(-0.35, 0.55, 0.76).normalize();
  const spin = new THREE.Quaternion();
  const hat = (() => {
    const b = builder(THREE);
    b.add('felt', new THREE.CylinderGeometry(0.34, 0.35, 0.035, 24));
    b.add('felt', new THREE.CylinderGeometry(0.15, 0.185, 0.2, 24), mat(THREE, 0, 0.11, 0));
    b.add('felt', new THREE.SphereGeometry(0.15, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(THREE, 0, 0.21, 0, 0, 0, 0, 1, 0.35, 1));
    b.add('band', new THREE.CylinderGeometry(0.178, 0.19, 0.07, 24, 1, true), mat(THREE, 0, 0.055, 0));
    const g = b.geometries();
    const grp = new THREE.Group();
    grp.add(new THREE.Mesh(g.felt, materials.get('felt', '#d4101f')), new THREE.Mesh(g.band, materials.get('felt', 'saffron')));
    grp.scale.setScalar(0.72);
    group.add(grp);
    return grp;
  })();

  // ---------------------------------------------------------------- per instant
  const m4 = new THREE.Matrix4();
  const pm = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const pq = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const pos = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const carPos = cars.map(() => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }));
  const camPos = new THREE.Vector3();
  const R = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, a: 0, b: 0, k: 0, phase: 0, loose: 0 };
  let tauNow = 0;

  const wrap = (tau) => ((tau % loop) + loop) % loop;
  const cycles = (hz) => (2 * Math.PI * Math.round(hz * loop) * tauNow) / loop;

  /** Put the rider on its string at parameter s. */
  function onString(r, s, face) {
    const st = layout.strings[r.id];
    const w = wave(r.id, clamp(s, 0.002, 0.998));
    R.x = st.agraffe[0] + (st.bridge[0] - st.agraffe[0]) * s;
    R.y = st.agraffe[1] + (st.bridge[1] - st.agraffe[1]) * s + w.u + st.radius - 0.05;
    R.z = st.agraffe[2] + (st.bridge[2] - st.agraffe[2]) * s;
    const dx = st.bridge[0] - st.agraffe[0], dz = st.bridge[2] - st.agraffe[2];
    R.yaw = Math.atan2(dx, dz) + (face < 0 ? Math.PI : 0);
    R.pitch = -clamp(Math.atan((w.du / st.L) * face), -0.5, 0.5) * 0.55;
    R.roll = 0;
    R.loose = 0;
  }

  /** Thrown off the wire D seconds ago: up, tumbling, limbs out, until it comes down again. */
  function thrown(r, D, launchY, A, v1, fly) {
    const h = A * (1 - Math.exp(-D / 0.0004)) + v1 * D - 4.9 * D * D;
    R.y = Math.max(R.y, launchY + h);
    const back = 1 - smooth(fly - 0.22, fly + 0.05, D);
    R.b = POSE.flail;
    R.k = smooth(0, 0.00022, D) * back;
    const early = (1 - Math.exp(-D / 0.0006)) * back;
    const tumble = Math.sin(Math.PI * clamp(D / fly, 0, 1));
    R.pitch += (r.seed - 0.5) * 1.5 * Math.max(tumble, 0.6 * early);
    R.roll = (r.seed > 0.5 ? 1 : -1) * (0.22 + 0.45 * r.seed) * Math.max(tumble, 0.7 * early);
    R.loose = early;
  }
  const flight = (A, v1) => (2 * v1) / 9.8 + Math.sqrt((v1 * v1) / 24 + A / 4.9); // airtime
  const launchCache = new Map();
  function launchHeight(r) {
    let v = launchCache.get(r);
    if (v === undefined) {
      const st = layout.strings[r.id];
      v = ctx.physics ? ctx.physics.displacement(r.id, r.s0, r.tauL) : 0;
      v += st.agraffe[1] + (st.bridge[1] - st.agraffe[1]) * r.s0 + st.radius - 0.05;
      launchCache.set(r, v);
    }
    return v;
  }

  function heroState(r, L) {
    const st = layout.strings[r.id];
    r.stride0 ??= r.seed * 6.28;
    if (playing) {
      onString(r, r.s0, r.face);
      R.a = POSE.balance;
      R.b = r.grip;
      R.phase = Math.PI / 2;
      R.k = gripping(r.note, L);
      const d = sinceStrike(r.note, L);
      const A = r.A * 0.6;
      if (d > 0 && d < flight(A, r.v1)) {
        const w = ctx.physics ? ctx.physics.displacement(r.id, r.s0, L - d) : 0;
        R.a = r.grip;
        thrown(r, d, st.agraffe[1] + (st.bridge[1] - st.agraffe[1]) * r.s0 + st.radius + w, A, r.v1, flight(A, r.v1));
      }
      return;
    }
    const Lh = L > loop - 12 ? L - loop : L;
    const D = L - r.tauL;
    const fly = flight(r.A, r.v1);
    const landAt = r.tauL + fly;
    const drift = (3.2 * r.away) / st.L;
    // where along the string, and which way the rider faces
    const goOut = smoother((L - 3.2) / 7) - smoother((L - (loop - 9)) / 7);
    const away = Lh < 0 ? 0 : smooth(r.tauL, r.tauL + 0.012, L) * (1 - smoother((L - (loop - 9)) / 7));
    const s = r.s0 + drift * away + (r.sFar - r.s0) * goOut;
    const moving = (L > 3.2 && L < 10.2) || (L > loop - 9 && L < loop - 2);
    const toward = r.sFar > r.s0 ? 1 : -1;
    let turn = 0;
    if (L > 3 && L < loop - 1.4) {
      // out facing the way they go, wait, come back, then turn to face the hammer
      const out1 = smooth(3, 3.8, L) * (1 - smooth(loop - 9.8, loop - 9, L));
      const back = smooth(loop - 9.8, loop - 9, L) * (1 - smooth(loop - 2.2, loop - 1.4, L));
      turn = (toward !== r.face ? Math.PI : 0) * out1 + (-toward !== r.face ? Math.PI : 0) * back;
    }
    onString(r, s, r.face);
    R.yaw += turn;
    R.a = POSE.balance;
    R.b = r.grip;
    R.phase = Math.PI / 2;
    if (Lh >= 0 && D > 0 && L < landAt + 0.4) {
      R.a = r.grip;
      thrown(r, D, launchHeight(r), r.A, r.v1, fly);
    } else if (moving) {
      R.k = 0;
      R.phase = (2 * Math.PI * Math.abs((r.sFar - r.s0) * goOut) * st.L) / STRIDE;
    } else {
      // standing balanced between strikes, crouched and gripping for them
      let w = 0;
      for (const t of strikes[r.note]) {
        if (t === 0) continue;
        w = Math.max(w, smooth(-0.9, -0.3, L - t) * (1 - smooth(0.6, 1.4, L - t)));
      }
      R.k = Math.max(w, 1 - smooth(2.4, 3.2, Lh), smooth(loop - 1.7, loop - 1.0, L));
    }
  }

  function walkState(r, L) {
    // the walk keeps the film's schedule: commuters stop for each strike of their own string
    const W = playing ? wrap(L) : L;
    let pause = 0;
    for (const t of strikes[r.note]) {
      if (t === 0) pause += 0.8 * (smoother((W + 0.8) / 1.6) - smoother(0.5) + smoother((W - loop + 0.8) / 1.6) - smoother((-loop + 0.8) / 1.6));
      else pause += 0.8 * (smoother((W - t + 0.8) / 1.6) - smoother((0 - t + 0.8) / 1.6));
    }
    const total = strikes[r.note].length * 0.8;
    const trip = ((((W - pause) * r.trips) / (loop - total) + r.start) % 1 + 1) % 1;
    const tri = trip < 0.5 ? trip * 2 : 2 - trip * 2;
    onString(r, r.mid + (tri - 0.5) * 2 * r.halfS, 1);
    R.yaw += Math.PI * (smooth(0.47, 0.53, trip) + smooth(0.97, 1.03, trip) + smooth(0.97, 1.03, trip + 1) - 1);
    const brace = shared.fx ? shared.fx.braceAt(R.x, R.z, tauNow) : 0;
    const d = sinceStrike(r.note, L);
    if (d > 0.02 && d < 0.6) R.y += Math.max(0, 2.1 * (d - 0.02) - 4.9 * (d - 0.02) * (d - 0.02)) * (0.4 + r.seed);
    R.a = r.pose ?? POSE.balance;
    R.b = r.pose === POSE.porter ? POSE.crouch : r.seed < 0.3 ? POSE.grip : POSE.crouchPole;
    R.k = Math.max(gripping(r.note, L), brace);
    R.phase = (2 * Math.PI * (trip * 4 * r.halfU)) / (STRIDE * r.scale) + r.stride0;
  }

  function crestState(r, L) {
    const d = playing ? sinceStrike(16, L) : L - score.tauChord;
    const sway = 6 / layout.strings[r.id].L;
    const k = Math.round(r.seed * 3 + 2);
    const ph = (2 * Math.PI * k * L) / loop + r.seed * 6.28;
    const still = playing ? 0 : 1 - smooth(-2, -1, d) * (1 - smooth(4.2, 5.4, d));
    onString(r, r.s0 + sway * Math.sin(ph) * still, r.face);
    R.a = POSE.balance;
    R.b = POSE.crouchPole;
    // they take the blow crouched, then stand up into the swing
    R.k = smooth(-0.9, -0.3, d) * (1 - smooth(1.0, 1.5, d));
    R.phase = (Math.sin(ph) * 6 * still * 2 * Math.PI) / STRIDE + (Math.PI / 2) * (1 - still);
  }

  function spanState(r, L) {
    const d = playing ? sinceStrike(16, L) : L - score.tauChord;
    onString(r, r.s0, r.face);
    R.phase = Math.PI / 2;
    if (r.bearer) {
      R.a = POSE.lamp; // arm raised to the staff, feet apart
      R.b = POSE.lamp;
      R.k = 0;
    } else {
      R.a = POSE.balance;
      R.b = POSE.crouchPole;
      R.k = smooth(-0.9, -0.3, d) * (1 - smooth(0.9, 1.4, d));
    }
  }

  function carState(c, L, o) {
    const st = layout.strings[c.id];
    const trip = ((L * c.trips) / loop + c.start) % 1;
    const tri = smoother(trip < 0.5 ? trip * 2 : 2 - trip * 2);
    const s = c.s0 + (c.s1 - c.s0) * tri;
    const w = wave(c.id, s);
    o.x = st.agraffe[0] + (st.bridge[0] - st.agraffe[0]) * s;
    o.y = st.agraffe[1] + (st.bridge[1] - st.agraffe[1]) * s + w.u;
    o.z = st.agraffe[2] + (st.bridge[2] - st.agraffe[2]) * s;
    o.yaw = Math.atan2(st.bridge[0] - st.agraffe[0], st.bridge[2] - st.agraffe[2]);
    o.pitch = -Math.atan((st.bridge[1] - st.agraffe[1] + w.du) / st.L) * 0.5;
  }

  const loser = riders.find((x) => x.loses);
  function placeHat(L) {
    heroState(loser, L);
    const flying = R.loose > 0;
    // where a hat sits on this rider's head in the current pose
    const crouched = !flying && R.k > 0.5;
    const headY = crouched ? 1.12 : 1.76;
    const headZ = crouched ? 0.5 : 0.03;
    const x0 = R.x + Math.sin(R.yaw) * headZ, y0 = R.y + headY, z0 = R.z + Math.cos(R.yaw) * headZ;
    const Lh = L > loop - 12 ? L - loop : L;
    const t0 = -0.0016;
    let x = x0, y = y0, z = z0;
    if (!playing && Lh > t0 && Lh < 20) {
      const d = Lh - t0;
      // at frame 0 it has just left the head: a metre up and to the side, brim tipped to the lens
      const fly = (1 - Math.exp(-d / 0.0019)) / 0.677;
      const late = Math.max(0, d - 0.0022);
      const drop = 3.4 * late - 4.9 * late * late;
      x = x0 - 0.8 * fly - 1.6 * late;
      y = Math.max(-80, y0 + 0.95 * fly + drop);
      z = z0 + 0.35 * fly + 0.7 * late;
      up.set(0, 1, 0).lerp(HAT_UP, Math.min(1, fly)).normalize();
      hat.quaternion.setFromUnitVectors(Y, up).multiply(spin.setFromAxisAngle(X, 2.2 * late))
        .multiply(spin.setFromAxisAngle(Y, R.yaw + 1.4 * d));
    } else {
      hat.quaternion.setFromAxisAngle(Y, R.yaw);
    }
    hat.position.set(x, y, z);
    hat.visible = !(playing && flying);
    hat.updateMatrixWorld(true);
  }

  /** The balance pole through the rider's hands, or flying beside them once let go. */
  function setPole(r, index) {
    const flail = R.b === POSE.flail;
    const [l, rt] = flail ? riderHands(R.a, R.a, 0, R.phase) : riderHands(R.a, R.b, R.k, R.phase);
    // with one hand down on the wire the pole is held by the other alone, tipped
    const grip = flail ? (R.a === POSE.grip ? 1 - R.k : 0) : R.b === POSE.grip ? R.k : 0;
    const cx = (l[0] + rt[0]) * 0.5 * (1 - grip) + l[0] * grip;
    const cy = (l[1] + rt[1]) * 0.5 * (1 - grip) + l[1] * grip;
    const cz = (l[2] + rt[2]) * 0.5 * (1 - grip) + l[2] * grip;
    // a walker corrects the balance by tipping the pole
    const side = r.seed > 0.5 ? 1 : -1;
    const tilt = (0.085 * Math.sin(cycles(0.37) + r.seed * 6.28) + 0.035 * Math.sin(cycles(0.9) + r.seed * 11)) * (flail ? 0 : 1) + 0.42 * grip * side;
    tip.set(cx + side * 1.1 * R.loose, cy + 0.9 * R.loose, cz + 0.4 * R.loose).applyMatrix4(m4);
    e.set(0.5 * R.loose, 0.9 * side * R.loose, tilt + 1.1 * side * R.loose);
    pq.setFromEuler(e).premultiply(q);
    pm.compose(tip, pq, one);
    for (const mesh of poleMeshes) pm.toArray(mesh.instanceMatrix.array, index * 16);
  }

  const bearerArm = [-2.4, 0, 0.03, -0.2];
  function setPennant(i) {
    const h = handAt(1, bearerArm, 0.07, -0.03);
    tip.set(h[0], h[1] - 1.1, h[2]).applyMatrix4(m4);
    e.set(0, R.yaw - Math.PI / 2 + 0.25 * Math.sin(cycles(0.5) + i * 2), 0);
    pm.compose(tip, pq.setFromEuler(e), one);
    for (const mesh of pennant) mesh.setMatrixAt(i, pm);
  }

  function update(state) {
    playing = !!state.freeplay;
    if (playing) {
      for (const list of free) list.length = 0;
      for (const n of state.strikes || []) if (free[n.note]) free[n.note].push(n.tau);
    }
    tauNow = state.tau;
    const L = playing ? state.tau : wrap(state.tau);
    camPos.copy(state.camera.position);
    const k = Math.tan((state.camera.fov * Math.PI) / 360) / Math.tan((40 * Math.PI) / 360);

    cars.forEach((c, i) => {
      const o = carPos[i];
      carState(c, wrap(L), o);
      e.set(o.pitch, o.yaw, 0.03 * Math.sin(cycles(0.4) + i * 2));
      q.setFromEuler(e);
      const h = hangers[i];
      h.position.set(o.x, o.y, o.z);
      h.quaternion.copy(q);
      h.updateMatrixWorld(true);
      m4.compose(pos.set(o.x, o.y - c.drop, o.z), q, scl.set(1, 1, 1));
      for (const mesh of carMeshes) mesh.setMatrixAt(i, m4);
    });
    for (const mesh of carMeshes) mesh.instanceMatrix.needsUpdate = true;

    let poles = 0;
    let flag = 0;
    for (const set of sets) {
      for (const level of set.levels) level.count = 0;
      for (const r of set.list) {
        if (r.kind === 'hero') heroState(r, L);
        else if (r.kind === 'walk') walkState(r, L);
        else if (r.kind === 'crest') crestState(r, L);
        else if (r.kind === 'span') spanState(r, L);
        else {
          const c = carPos[r.car];
          const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
          R.x = c.x + r.dx * cy + r.dz * sy;
          R.y = c.y - cars[r.car].drop - 2.75;
          R.z = c.z - r.dx * sy + r.dz * cy;
          R.yaw = r.yaw;
          R.pitch = 0;
          R.roll = 0;
          R.loose = 0;
          R.a = r.pose;
          R.b = r.pose;
          R.k = 0;
          R.phase = r.seed * 6.28;
        }
        const dx = R.x - camPos.x, dy = R.y - camPos.y, dz = R.z - camPos.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) * k;
        const lod = d < (live ? 35 : 55) ? 0 : d < (live ? 100 : 140) ? 1 : d < (live ? 240 : 360) ? 2 : d < 2400 ? 3 : -1;
        if (lod < 0) continue;
        const level = set.levels[lod];
        const j = level.count++;
        e.set(R.pitch, R.yaw, R.roll);
        q.setFromEuler(e);
        pos.set(R.x, R.y, R.z);
        if (R.loose > 0) {
          // tumble about the middle of the body, not the soles
          const blend = smooth(0, 0.25, R.loose);
          tip.set(0, 0.95 * r.scale, 0).applyQuaternion(q);
          pos.x -= tip.x * blend;
          pos.y += (0.95 * r.scale - tip.y) * blend;
          pos.z -= tip.z * blend;
        }
        m4.compose(pos, q, scl.setScalar(r.scale));
        m4.toArray(level.mesh.instanceMatrix.array, j * 16);
        const A = level.attrs;
        A.aCoat.array.set(r.colors.aCoat, j * 3);
        A.aPants.array.set(r.colors.aPants, j * 3);
        A.aAccent.array.set(r.colors.aAccent, j * 3);
        A.aSkin.array.set(r.colors.aSkin, j * 3);
        A.aHair.array.set(r.colors.aHair, j * 3);
        A.aAnim.array[j * 4] = R.a + 32 * R.b;
        A.aAnim.array[j * 4 + 1] = R.k;
        A.aAnim.array[j * 4 + 2] = R.phase;
        A.aAnim.array[j * 4 + 3] = 0;
        A.aMove.array[j * 4] = 0;
        A.aMove.array[j * 4 + 1] = 0;
        A.aMove.array[j * 4 + 2] = r.seed;
        A.aMove.array[j * 4 + 3] = r.flags;
        if (r.bearer) setPennant(flag++);
        // poles are thinner than a pixel far off: leave them out there rather than let them sparkle
        else if (r.pole && d < (live ? 170 : 420)) setPole(r, poles++);
      }
      for (const level of set.levels) {
        const n = level.count;
        level.mesh.count = n;
        level.mesh.visible = n > 0;
        if (!n) continue;
        for (const a of [level.mesh.instanceMatrix, ...Object.values(level.attrs)]) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, n * a.itemSize);
          a.needsUpdate = true;
        }
      }
    }
    for (const mesh of poleMeshes) {
      mesh.count = poles;
      mesh.visible = poles > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const mesh of pennant) {
      mesh.count = flag;
      mesh.visible = flag > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    placeHat(L);
  }

  return { group, update, count: riders.length };
}
