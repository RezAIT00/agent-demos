// ---------------------------------------------------------------------------
// Ship's hardware at the scale of a hand: iron and rope fittings, seizings,
// served eyes and chafing gear.
// ---------------------------------------------------------------------------

// a block: two shell cheeks, the sheave turning in the swallow on its pin,
// a rope strop in the score and an eye at the crown
function makeBlockGeo() {
  const G = new Geo();
  const cheek = z => {
    G.grid(18, 14, (i, j) => {
      const th = i / 18 * TAU, v = j / 14;                    // v: 0 inner face rim .. 1 outer crown
      const rr = v < 0.18 ? lerp(0.86, 1.0, v / 0.18) : Math.cos((v - 0.18) / 0.82 * Math.PI / 2);
      const dz = v < 0.18 ? 0 : Math.sin((v - 0.18) / 0.82 * Math.PI / 2) * 0.022;
      return { p: V3(Math.cos(th) * 0.064 * rr, Math.sin(th) * 0.108 * rr, z + Math.sign(z) * dz), u: i * 0.022, v: j * 0.008 };
    }, { mat: MAT.VARNISH, tint: [0.92, 0.82, 0.72], flip: z < 0 });
    G.add(new THREE.CircleGeometry(1, 18), new THREE.Matrix4().compose(V3(0, 0, z - Math.sign(z) * 0.0005), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), z > 0 ? Math.PI : 0), V3(0.055, 0.093, 1)), { mat: MAT.PLAIN, tint: [0.012, 0.008, 0.004], p1: 0.7 });
  };
  cheek(0.021); cheek(-0.021);
  // wooden bridges closing the shell at crown and tail
  for (const s of [-1, 1]) G.box(0.05, 0.026, 0.043, mT(0, s * 0.092, 0), { mat: MAT.VARNISH, tint: [0.8, 0.7, 0.62], bevel: 0.008 });
  // grooved lignum-vitae sheave and its iron pin with brass bush
  G.lathe([[0.016, -0.014], [0.056, -0.014], [0.060, -0.009], [0.048, 0], [0.060, 0.009], [0.056, 0.014], [0.016, 0.014]], 22, new THREE.Matrix4().makeRotationX(Math.PI / 2), { mat: MAT.PLAIN, tint: [0.048, 0.032, 0.012], p1: 0.34 });
  G.cyl(V3(0, 0, -0.047), V3(0, 0, 0.047), 0.0105, 0.0105, 10, { mat: MAT.IRON });
  for (const s of [-1, 1]) G.add(new THREE.TorusGeometry(0.016, 0.0045, 6, 16), mT(0, 0, s * 0.0445), { mat: MAT.BRASS, p1: 0.55 });
  // the strop, served and laid in the score round the shell, with its throat seizing and eye
  const strop = [];
  for (let i = 0; i <= 44; i++) { const a = i / 44 * TAU; strop.push(V3(Math.cos(a) * 0.069, Math.sin(a) * 0.115, 0)); }
  G.tube(strop, 0.0105, 7, { mat: MAT.TARP, caps: false, up: V3(0, 0, 1) });
  for (let k = 0; k < 4; k++) G.add(new THREE.TorusGeometry(0.0145, 0.0042, 5, 14), mAt(V3(0, 0.118 + k * 0.0082, 0), Math.PI / 2), { mat: MAT.TARP });
  G.add(new THREE.TorusGeometry(0.020, 0.0085, 7, 18), mT(0, 0.171, 0), { mat: MAT.IRON });
  return G.build();
}

function makeHitchGeo() {
  const G = new Geo();
  // two round turns and the crossing of a clove hitch
  for (const s of [-1, 1]) G.add(new THREE.TorusGeometry(0.030, 0.0085, 5, 10), mAt(V3(0, s * 0.014, 0), Math.PI / 2 + s * 0.25), { mat: MAT.TARP });
  G.tube([V3(0.03, -0.016, 0), V3(0.036, 0, 0.012), V3(0.03, 0.018, 0.02)], 0.0075, 5, { mat: MAT.TARP });
  return G.build();
}

function ringbolt(G, p, n, size = 1, lie = 0.9) {
  const up = n.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), up);
  const m = new THREE.Matrix4().compose(p, q, V3(size, size, size));
  G.lathe([[0, 0], [0.036, 0], [0.034, 0.008], [0.018, 0.012], [0.017, 0.03], [0, 0.034]], 12, m, { mat: MAT.IRON });
  G.add(new THREE.TorusGeometry(0.046, 0.0105, 7, 18), m.clone().multiply(mT(0, 0.034, 0.028 * lie)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2 * lie)), { mat: MAT.IRON });
}
function boltHead(G, p, n, r = 0.022) {
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), n.clone().normalize());
  G.lathe([[r * 1.5, 0], [r * 1.45, 0.004], [r, 0.006], [r * 0.9, 0.014], [r * 0.5, 0.019], [0, 0.02]], 10, new THREE.Matrix4().compose(p, q, V3(1, 1, 1)), { mat: MAT.IRON });
}
// horn cleat: two feet and a pair of horns
function hornCleat(G, p, along, out, size = 1, mat = MAT.VARNISH) {
  const a = along.clone().normalize(), o = out.clone().normalize();
  const at = (t, h) => p.clone().addScaledVector(a, t * size).addScaledVector(o, h * size);
  G.tube([at(-0.19, 0.085), at(-0.10, 0.095), at(0, 0.088), at(0.10, 0.095), at(0.19, 0.085)], t => (0.016 + 0.018 * Math.sin(Math.PI * t)) * size, 9, { mat });
  for (const s of [-0.055, 0.055]) G.tube([at(s * 1.25, 0.0), at(s, 0.09)], t => (0.027 - 0.008 * t) * size, 8, { mat });
  for (const s of [-0.075, 0.075]) boltHead(G, at(s, 0.006), o, 0.009 * size);
}
function cleatCoil(G, p, along, out, drop, seed) {
  const rnd = mulberry32(seed);
  const a = along.clone().normalize(), o = out.clone().normalize();
  // figure-of-eight turns on the horns, then the bight coiled down beneath
  for (let k = 0; k < 4; k++) {
    const s = k % 2 ? 1 : -1;
    G.tube(spline([p.clone().addScaledVector(a, -0.13 * s).addScaledVector(o, 0.07), p.clone().addScaledVector(a, -0.02 * s).addScaledVector(o, 0.12 + k * 0.008).add(V3(0, 0.02, 0)), p.clone().addScaledVector(a, 0.13 * s).addScaledVector(o, 0.07).add(V3(0, -0.02, 0))], 10), 0.0125, 5, { mat: MAT.HEMP });
  }
  for (let k = 0; k < 3; k++) {
    const w = 0.07 + rnd() * 0.05, h = drop * (0.7 + rnd() * 0.45), loop = [];
    for (let i = 0; i <= 18; i++) { const t = i / 18 * TAU; loop.push(p.clone().addScaledVector(a, Math.sin(t) * w * (0.5 + 0.5 * (1 - Math.cos(t)) / 2)).addScaledVector(o, 0.075 + k * 0.016).add(V3(0, -(1 - Math.cos(t)) / 2 * h, 0))); }
    G.tube(loop, 0.0125, 5, { mat: MAT.HEMP, caps: false });
  }
}

function buildHardware(ship, G, R, decor) {
  const inward = p => V3(0, 0, -Math.sign(p.z || 1));
  // every eyebolt in the rig gets real iron: a ringbolt on deck and bulwarks, a strap band aloft
  const banded = new Set();
  for (const f of R.fitList) {
    if (f.fn || !f.used || !f.attach) continue;
    const a = f.attach, p = f.p;
    if (f.type !== 'eyebolt' && f.type !== 'cleat') continue;
    if (a.type === 'bulwark') ringbolt(G, p, inward(p), 0.95, 0.35);
    else if (a.type === 'deck') ringbolt(G, V3(p.x, walkDeckY(p.x, p.z), p.z), V3(0, 1, 0), 1.15, 0.75);
    else if (a.type === 'hull') { const side = Math.sign(p.z); ringbolt(G, p, V3(side ? 0 : 1, 0, side), 1.25, 0.3); boltHead(G, p.clone().add(V3(-0.12, 0, 0)), V3(side ? 0 : 1, 0, side)); }
    else if (a.type === 'mast') {
      const key = `${a.mast}:${a.sec}:${Math.round(p.y / 0.3)}`;
      ringbolt(G, p.clone().add(V3(0, 0, 0)), V3(p.x - mastXAt(a.mast, p.y, a.sec), 0, p.z || 0.001), 0.62, 0.15);
      if (!banded.has(key)) {
        banded.add(key);
        const rr = MASTS[a.mast].r * (a.sec === 0 ? lerp(1, 0.8, p.y / MASTS[a.mast].cap) : a.sec === 1 ? 0.52 : 0.28) + 0.012;
        G.add(new THREE.CylinderGeometry(rr, rr, 0.075, 28, 1, true), mT(mastXAt(a.mast, p.y, a.sec), p.y, 0), { mat: MAT.IRON });
        for (let k = 0; k < 8; k++) { const q = (k + 0.5) / 8 * TAU; boltHead(G, V3(mastXAt(a.mast, p.y, a.sec) + Math.cos(q) * rr, p.y, Math.sin(q) * rr), V3(Math.cos(q), 0, Math.sin(q)), 0.011); }
      }
    }
  }
  // chainplates: bolted through the wales, with channel fastenings
  for (const f of R.fitList) {
    if (!f.attach || f.attach.type !== 'chainplate') continue;
    const { x, y, z } = f.attach, side = Math.sign(z);
    const dir = f.dir;
    for (let k = 0; k < 3; k++) {
      const t = 0.55 + k * 0.2, yy = lerp(y - 0.18, y - 0.95, t), xx = lerp(x, x - dir.x * 0.4, t);
      boltHead(G, V3(xx, yy, side * (hullHalf(xx, yy) + 0.065)), V3(0, 0, side), 0.024);
    }
    boltHead(G, V3(x + 0.12, y - 0.04, side * (hullHalf(x, y) + 0.42)), V3(0, 1, 0), 0.017);
    // iron strop round the lower deadeye running into the plate
    G.tube([V3(x - 0.055, y + 0.06, z), V3(x, y - 0.075, z), V3(x + 0.055, y + 0.06, z)], 0.014, 7, { mat: MAT.IRON });
  }
  // cleats along the bulwarks between the pin rails, some with their falls made up
  let seed = 5;
  const bulwarkSpots = [-30.2, -25.9, -18.0, -15.2, -9.4, -4.6, -0.4, 6.1, 7.3, 17.2, 19.2, 27.4];
  for (const side of [-1, 1]) for (const x of bulwarkSpots) {
    const y = deckAt(x) + 0.62;
    if (x > 28.5) continue;
    const z = side * (hullHalf(x, y) - 0.19);
    hornCleat(G, V3(x, y, z), V3(1, 0, 0), V3(0, 0, -side), 1.0, seed % 3 === 0 ? MAT.IRON : MAT.VARNISH);
    if (seed % 2 === 0) cleatCoil(G, V3(x, y, z), V3(1, 0, 0), V3(0, 0, -side), Math.min(0.48, y - deckAt(x) - 0.05), seed);
    seed++;
  }
  // kevels: great timber cleats on the quarters and at the fore rigging
  for (const side of [-1, 1]) for (const x of [-28.0, -17.1, 20.0, 24.6]) {
    const y = deckAt(x) + 0.5, z = side * (hullHalf(x, y) - 0.2);
    G.tube([V3(x - 0.42, y + 0.22, z - side * 0.07), V3(x - 0.2, y + 0.1, z - side * 0.03), V3(x + 0.2, y + 0.1, z - side * 0.03), V3(x + 0.42, y + 0.22, z - side * 0.07)], t => 0.038 + 0.03 * Math.sin(Math.PI * t), 10, { mat: MAT.BLACKWOOD });
    for (const dx of [-0.17, 0.17]) { sweepRect(G, [V3(x + dx, deckAt(x), z + side * 0.03), V3(x + dx, y + 0.1, z - side * 0.02)], 0.11, 0.11, { mat: MAT.BLACKWOOD }); boltHead(G, V3(x + dx, y + 0.1, z - side * 0.085), V3(0, 0, -side), 0.02); }
  }
  // cleats on the lower masts
  for (const m of ['fore', 'main', 'mizzen']) for (const s of [-1, 1]) {
    const y = deckAt(MASTS[m].x0) + 2.1, rr = MASTS[m].r;
    hornCleat(G, V3(mastXAt(m, y), y, s * rr), V3(0, 1, 0), V3(0, 0, s), 0.8, MAT.VARNISH);
    cleatCoil(G, V3(mastXAt(m, y), y - 0.1, s * rr), V3(1, 0, 0), V3(0, 0, s), 0.42, 40 + (s > 0 ? 1 : 0) + y);
  }
  // bull's-eye fairleads seized to the lower shrouds
  for (const r of R.ropes) {
    if (!/^shroud /.test(r.name)) continue;
    const a = R.P(r.nodes[0]), b = R.P(r.nodes[1]);     // masthead .. upper deadeye
    const dir = V3().subVectors(a, b).normalize();
    const idx = Number(r.name.split(' ').pop());
    if (idx % 2 === 0) {
      const p = V3().copy(b).addScaledVector(dir, 1.35 + (idx % 3) * 0.22);
      const m = mAlong(p, dir);
      G.lathe([[0.02, -0.035], [0.062, -0.028], [0.07, 0], [0.062, 0.028], [0.02, 0.035], [0.027, 0]], 16, m.clone().multiply(mT(0, 0, Math.sign(a.z || 1) * -0.085)).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), { mat: MAT.VARNISH, tint: [0.55, 0.45, 0.35] });
      for (let k = -1; k <= 1; k += 2) G.add(new THREE.TorusGeometry(0.043, 0.0085, 5, 14), mAlong(p.clone().addScaledVector(dir, k * 0.05), dir).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), { mat: MAT.TARP });
    }
    // throat and quarter seizings above each deadeye
    for (const [off, turns] of [[0.14, 5], [0.34, 4]]) {
      const c = V3().copy(b).addScaledVector(dir, off);
      for (let k = 0; k < turns; k++) G.add(new THREE.TorusGeometry(0.043, 0.0085, 5, 12), mAlong(c.clone().addScaledVector(dir, k * 0.0165), dir).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), { mat: MAT.TARP });
    }
    // the tail of the shroud turned up and stopped back
    G.tube([b.clone().addScaledVector(dir, 0.05).add(V3(0.04, 0, 0)), b.clone().addScaledVector(dir, 0.42).add(V3(0.042, 0, 0))], 0.022, 6, { mat: MAT.TARP });
  }
  // ---- served eyes and chafing gear, drawn as extra rope -----------------------
  const rnd = mulberry32(8123);
  const serve = (r, f0, f1, rad) => {
    const a = R.P(r.nodes[0]), b = R.P(r.nodes[r.nodes.length - 1]);
    decor.push({ a: V3().lerpVectors(a, b, f0), b: V3().lerpVectors(a, b, f1), r: rad, mat: 2 });
  };
  const baggy = (p, axis, r) => {
    // a bolster of unlaid yarns that stops a sail chafing through on the stay
    const u = V3().crossVectors(axis, V3(0, 0, 1)).normalize(), v = V3().crossVectors(axis, u).normalize();
    for (let i = 0; i < 190; i++) {
      const t = (rnd() - 0.5) * 0.62, ang = rnd() * TAU, len = r * (0.55 + rnd() * 0.65) * (1 - Math.pow(Math.abs(t) / 0.36, 4));
      const base = p.clone().addScaledVector(axis, t);
      const tip = base.clone().addScaledVector(u, Math.cos(ang) * len).addScaledVector(v, Math.sin(ang) * len).addScaledVector(axis, (rnd() - 0.5) * 0.14);
      tip.y -= rnd() * 0.04;
      decor.push({ a: base, b: tip, r: 0.0042 + rnd() * 0.003, mat: rnd() < 0.7 ? 1 : 0 });
    }
  };
  for (const r of R.ropes) {
    if (r.kind !== 'standing') continue;
    if (/^shroud /.test(r.name)) serve(r, 0.0, 0.16, 0.043);
    if (/stay$/.test(r.name) && !/backstay|bobstay|martingale/.test(r.name)) { serve(r, 0.0, 0.10, r.r * 1.35); serve(r, 0.90, 1.0, r.r * 1.35); }
    if (/^backstay /.test(r.name)) {
      serve(r, 0.0, 0.07, r.r * 1.4);
      const idx = Number(r.name.split(' ').pop());
      const a = R.P(r.nodes[0]), b = R.P(r.nodes[1]);
      const m = r.name.split(' ')[1];
      if (idx < 2 && MASTS[m]) {
        // where the course and lower topsail yards swing against the backstays
        for (const yy of [MASTS[m].top + 0.4, MASTS[m].cap + 3.1 + idx * 0.7]) {
          const f = (yy - a.y) / (b.y - a.y);
          if (f > 0.05 && f < 0.95) baggy(V3().lerpVectors(a, b, f), V3().subVectors(b, a).normalize(), 0.12);
        }
      }
    }
    if (/main stay|fore stay|main topmast stay/.test(r.name)) {
      const a = R.P(r.nodes[0]), b = R.P(r.nodes[1]);
      for (const f of [0.36, 0.47]) baggy(V3().lerpVectors(a, b, f), V3().subVectors(b, a).normalize(), 0.13);
    }
  }
  // lifting rings and hatch lashing eyes in the deck, scuppers at the waterways
  for (const [x, z] of [[-8.95, -2.2], [-5.25, -2.2], [-5.25, 2.2], [-3.0, -2.6], [8.3, -1.35], [10.35, 1.35], [13.6, -1.6], [17.6, 0], [-13.4, 0.9], [-24.0, -1.9], [-30.1, -1.5], [23.2, 1.9], [26.0, -1.6]]) ringbolt(G, V3(x, walkDeckY(x, z) + 0.004, z), V3(0, 1, 0), 0.9, 0.92);
  for (const side of [-1, 1]) for (let x = -14.6; x < 19.5; x += 3.9) {
    const w = hullHalf(x, sheerY(x)) - 0.145, y = sheerY(x) + 0.032;
    G.box(0.2, 0.055, 0.03, mT(x, y, side * w), { mat: MAT.PLAIN, tint: [0.002, 0.002, 0.002], p1: 0.95 });
    G.add(new THREE.TorusGeometry(0.075, 0.012, 6, 16, Math.PI), mAt(V3(x, y - 0.01, side * (w - 0.004)), 0, side > 0 ? Math.PI : 0), { mat: MAT.BRONZE || MAT.BRASS, p1: 0.05 });
  }
}
