// ───────────────────────── everything that moves (all pure functions of t) ─────────────────────────
class Actors {
  constructor(scene, material, depthMaterial) {
    this.scene = scene; this.material = material; this.depthMaterial = depthMaterial;
    this.list = [];
    this.splashes = [];     // {t0, pos, dir, power}
    this.wakes = [];
  }
  mesh(geo, shadow = true) {
    const g = geo.isBufferGeometry ? geo : geo.build();
    const m = new THREE.Mesh(g, this.material);
    m.userData.depthMat = this.depthMaterial;
    m.userData.shadow = shadow;
    this.scene.add(m);
    return m;
  }
  group(children) {
    const g = new THREE.Group();
    for (const c of children) g.add(c);
    this.scene.add(g);
    return g;
  }
  add(fn) { this.list.push(fn); }
  update(t, eye) { for (const f of this.list) f(t, eye); }
}

// a point following the camera's frame at a reference time
const camAnchor = (t, fwd, right, up) => { const p = relToCam(t, fwd, right, 0); p[1] = CAM(t).pos[1] + up; return p; };

function buildActors(A) {
  buildBalloons(A);
  buildCaravan(A);
  buildFoxes(A);
  buildFarm(A);
  buildBirds(A);
  buildSea(A);
  buildCanoes(A);
  buildTrains(A);
}

function buildBalloons(A) {
  const geos = [0, 1, 2, 3, 4, 5].map((k) => balloon(k).build());
  const r = rng(1201);
  const add = (pos, scheme, s, phase) => {
    const m = A.mesh(geos[scheme % 6]);
    m.scale.setScalar(s);
    A.add((t) => {
      m.position.set(pos[0] + 0.9 * (t - 4) * Math.sin(phase), pos[1] + 1.1 * Math.sin(t * 0.37 + phase) + 0.35 * (t - 4), pos[2] + 0.9 * (t - 4) * Math.cos(phase));
      m.rotation.y = phase + t * 0.06;
      m.rotation.z = 0.02 * Math.sin(t * 0.8 + phase);
    });
  };
  // the ones the camera weaves between
  const near = [[4.7, 38, 17, -15, 0, 1.0], [4.4, 78, -20, 6, 1, 1.0], [5.2, 66, 4, 14, 2, 0.95], [4.9, 130, 26, 4, 3, 1.05], [5.8, 150, -18, 6, 4, 1.0], [4.2, 175, 2, 18, 5, 1.0]];
  for (const [t, f, rt, up, k, s] of near) {
    const p = camAnchor(t, f, rt, up);
    add([p[0], p[1] - 12 * s, p[2]], k, s * 0.82, r() * TAU);
  }
  for (let i = 0; i < 34; i++) {
    const v = r.range(2600, 8200), hw = halfWidth(RED, v);
    const [x, z] = world(RED, r.range(-0.8, 0.8) * hw, v);
    const y = r.range(30, 150);
    if (!clearOfCamera(x, z, y + 40, 22)) continue;
    add([x, y, z], r.int(0, 5), r.range(0.8, 1.1), r() * TAU);
  }
}

function buildCaravan(A) {
  const L = RED;
  const legF = camelLeg(true).build(), legB = camelLeg(false).build();
  const bodies = [camelBody(1).build(), camelBody(2).build(), camelBody(5).build()];
  const person0 = new Geo();
  person(person0, [0, 0, 0], Math.PI / 2, lin(0xf4ecd8), lin(0x5a3a2a), lin(0x2a6ab8));
  const leader = A.mesh(person0);
  const camels = [];
  for (let i = 0; i < 9; i++) {
    const body = A.mesh(bodies[i % 3]);
    const legs = [[0.62, 0.25, legF, 0], [0.62, -0.25, legF, Math.PI], [-0.66, 0.25, legB, Math.PI * 1.5], [-0.66, -0.25, legB, Math.PI * 0.5]].map(([x, z, g, ph]) => {
      const m = A.mesh(g); m.position.set(x, 1.58, z); body.add(m); m.userData.ph = ph; return m;
    });
    camels.push({ body, legs });
  }
  const pathAt = (v) => { const u = canyonU(v) + 5.6; const [x, z] = world(L, u, v); return [x, heightAt(L, u, v), z]; };
  A.add((t) => {
    const lead = 4576 + t * 0.9;
    const put = (m, v, bobPh) => {
      const p = pathAt(v), q = pathAt(v - 1.5);
      m.position.set(p[0], p[1] + 0.04 * Math.abs(Math.sin(t * 3.4 + bobPh)), p[2]);
      m.rotation.y = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
    };
    // walking back toward the oncoming camera
    put(leader, lead, 0);
    camels.forEach((c, i) => {
      put(c.body, lead + 3.4 + i * 3.7, i);
      for (const leg of c.legs) leg.rotation.z = 0.36 * Math.sin(t * 3.4 + leg.userData.ph + i);
    });
    const lp = pathAt(lead), lq = pathAt(lead - 1.5);
    leader.rotation.y = Math.atan2(lq[0] - lp[0], lq[2] - lp[2]) - Math.PI / 2;
  });
}

function buildFoxes(A) {
  const g = fox().build();
  const spots = [[roadU(4726) + 0.4, 4726, 1.4, 0], [roadU(4744) - 4.5, 4742, 0, 1], [13.5, 4705, 0, 2], [roadU(4770) + 0.2, 4768, 1.1, 3], [-9, 4690, 0, 4], [roadU(4792) - 1, 4793, 0.9, 5]];
  for (const [u, v, speed, i] of spots) {
    const m = A.mesh(g);
    m.scale.setScalar(1.45);
    A.add((t) => {
      const vv = v + speed * (t - 7);
      const uu = speed ? roadU(vv) + (u - roadU(v)) : u;
      const [x, z] = world(ORANGE, uu, vv);
      m.position.set(x, heightAt(ORANGE, uu, vv) + (speed ? 0.07 * Math.abs(Math.sin(t * 9 + i)) : 0), z);
      const [x2, z2] = world(ORANGE, speed ? roadU(vv + 1) + (u - roadU(v)) : uu + Math.sin(i * 2.1), speed ? vv + 1 : vv + Math.cos(i * 2.1));
      m.rotation.y = Math.atan2(-(z2 - z), x2 - x);
      m.rotation.z = speed ? 0.06 * Math.sin(t * 9 + i) : 0;
    });
  }
  // villagers
  const r = rng(1301);
  for (let i = 0; i < 16; i++) {
    const G = new Geo();
    person(G, [0, 0, 0], 0, lin(r.pick([0xd82a2a, 0x2a5ad8, 0xf0b01a, 0x2a8a5a, 0xf4ecd8, 0x8a2a9a])), lin(r.pick([0x2a2a4a, 0x4a3020, 0x303030])), r() < 0.5 ? lin(0xe8c878) : null);
    const m = A.mesh(G);
    const pp = PUMPKIN_PATCHES[i % 3];
    const patch = i < 7;
    const u = patch ? pp[0] + r.range(-pp[2], pp[2]) : roadU(4670 + i * 13) + r.range(-1.8, 1.8);
    const v = patch ? pp[1] + r.range(-pp[3], pp[3]) : 4670 + i * 13;
    const sp = patch ? 0 : r.range(-0.9, 0.9), face = r() * TAU;
    A.add((t) => {
      const vv = v + sp * (t - 7);
      const uu = patch ? u : roadU(vv) + (u - roadU(v));
      const [x, z] = world(ORANGE, uu, vv);
      m.position.set(x, heightAt(ORANGE, uu, vv) + (sp ? 0.03 * Math.abs(Math.sin(t * 6 + i)) : 0), z);
      m.rotation.y = sp ? (sp > 0 ? Math.PI - LANDS[ORANGE].azc : -LANDS[ORANGE].azc) : face + 0.3 * Math.sin(t * 0.9 + i);
      m.rotation.x = patch ? 0.45 * Math.max(0, Math.sin(t * 1.7 + i * 2)) : 0;
    });
  }
}

function buildFarm(A) {
  const L = YELLOW;
  // windmill sails
  const rotor = A.mesh(windmillRotor());
  const wa = LANDS[L].azc + WINDMILL.u / WINDMILL.v;
  const [wx, wz] = world(L, WINDMILL.u, WINDMILL.v);
  const wy = heightAt(L, WINDMILL.u, WINDMILL.v) - 0.2;
  const g = new THREE.Group();
  g.position.set(wx, wy + 12.9, wz);
  g.rotation.y = -wa;
  A.scene.add(g);
  A.scene.remove(rotor); g.add(rotor);
  rotor.position.set(0, 0, 4.45);
  A.add((t) => { rotor.rotation.z = 0.55 + t * 0.95; });
  // combine
  const body = A.mesh(combineBody());
  const reel = A.mesh(combineReel());
  A.scene.remove(reel); body.add(reel);
  reel.position.set(5.9, 1.45, 0);
  A.add((t) => {
    const v = combineV(t) - 6.0;
    const [x, z] = world(L, COMBINE.u, v);
    const [x2, z2] = world(L, COMBINE.u, v + 1);
    body.position.set(x, heightAt(L, COMBINE.u, v) + 0.02 * Math.sin(t * 17), z);
    body.rotation.y = Math.atan2(-(z2 - z), x2 - x);
    reel.rotation.z = -t * 3.4;
  });
  // distant windmills turn too
  const farRotor = windmillRotor().build();
  FAR_MILLS.forEach((mill, i) => {
    const [x, z] = world(L, mill.u, mill.v);
    const hub = new THREE.Group();
    hub.position.set(x, heightAt(L, mill.u, mill.v) + 12.9 * mill.s, z);
    hub.rotation.y = mill.rot;
    hub.scale.setScalar(mill.s);
    A.scene.add(hub);
    const m = A.mesh(farRotor, false);
    A.scene.remove(m); hub.add(m);
    m.position.set(0, 0, 4.45);
    A.add((t) => { m.rotation.z = i * 0.7 + t * 0.9; });
  });
}

function buildBirds(A) {
  const bodies = [0, 1, 2].map((k) => macawBody(k).build()), wings = [0, 1, 2].map((k) => macawWing(k).build());
  const bird = (kind, bodyGeo, wingGeo) => {
    const body = A.mesh(bodyGeo, false);
    const wl = A.mesh(wingGeo, false), wr = A.mesh(wingGeo, false);
    A.scene.remove(wl); A.scene.remove(wr);
    body.add(wl); body.add(wr);
    wl.position.set(0.04, 0.05, 0.08); wr.position.set(0.04, 0.05, -0.08);
    wr.scale.z = -1;
    return { body, wl, wr };
  };
  // macaw flocks that cross the lens
  const flocks = [
    // time, start offset (fwd,right,up), end offset, count, size
    [13.5, [34, -26, -4], [11, 15, 0.5], 9, 2.3, 2.6],
    [15.7, [16, 20, -2], [42, -24, 2], 11, 2.1, 3.0],
    [17.6, [26, -22, 2], [18, 16, -2], 8, 2.2, 2.6],
    [12.9, [60, 8, -8], [40, -30, -2], 14, 1.8, 3.2],
  ];
  const r = rng(1401);
  for (const [tc, a, b, n, size, dur] of flocks) {
    const pa = camAnchor(tc, a[0], a[1], a[2]), pb = camAnchor(tc, b[0], b[1], b[2]);
    for (let i = 0; i < n; i++) {
      const kind = r() < 0.55 ? 0 : r() < 0.7 ? 1 : 2;
      const { body, wl, wr } = bird(kind, bodies[kind], wings[kind]);
      const off = [r.range(-5, 5), r.range(-2.2, 2.2), r.range(-5, 5)], ph = r() * TAU, rate = r.range(15, 19);
      const sz = size * r.range(0.85, 1.12);
      A.add((t) => {
        const f = (t - tc) / dur + 0.5 + (i % 3) * 0.03;
        const vis = t > tc - dur && t < tc + dur;
        body.visible = vis;
        if (!vis) return;
        const vx = pb[0] - pa[0], vz = pb[2] - pa[2];
        body.position.set(lerp(pa[0], pb[0], f) + off[0], lerp(pa[1], pb[1], f) + off[1] + 0.35 * Math.sin(t * 2.2 + ph), lerp(pa[2], pb[2], f) + off[2]);
        body.rotation.set(0, Math.atan2(-vz, vx), 0.08 * Math.sin(t * 2.2 + ph));
        body.scale.setScalar(sz);
        // a close pass is thrilling, a wing across the whole lens is not
        // a bird about to meet the lens ducks under it, smoothly and always the same way
        const cp = CAM(clamp(t, 0, FILM_T)), eye = cp.pos, p = body.position;
        const fw = camBasis(cp).f, fl = Math.hypot(fw[0], fw[2]) || 1;
        const dx = p.x - eye[0], dz = p.z - eye[2];
        const ahead = (dx * fw[0] + dz * fw[2]) / fl, side = (dz * fw[0] - dx * fw[2]) / fl;
        const meet = smooth(11, 6, Math.abs(side)) * smooth(26, 17, ahead) * smooth(-12, -5, ahead);
        if (p.y > eye[1] - 9) p.y = lerp(p.y, eye[1] - 9, meet);
        const flap = Math.sin(t * rate * 0.62 + ph);
        wl.rotation.x = -flap * 0.85; wr.rotation.x = flap * 0.85;
      });
    }
  }
  // gulls over the sea and doves over the monastery
  const gb = gullBody().build(), gw = gullWing().build();
  const gulls = [];
  for (let i = 0; i < 28; i++) {
    const { body, wl, wr } = bird(0, gb, gw);
    const s = camSpot(r.range(20, 24), r.range(25, 140), r.range(-45, 45));
    const cx = s.x, cz = s.z, cy = r.range(7, 26), R = r.range(6, 20), w = r.range(0.25, 0.55) * r.sign(), ph = r() * TAU;
    A.add((t) => {
      const a = ph + t * w;
      body.position.set(cx + Math.cos(a) * R, cy + Math.sin(t * 0.7 + ph) * 1.6, cz + Math.sin(a) * R);
      body.rotation.set(Math.sign(w) * 0.28, Math.atan2(-Math.cos(a) * w, -Math.sin(a) * w), 0);
      body.scale.setScalar(1.7);
      const flap = Math.sin(t * 7 + ph) * smooth(-0.2, 0.5, Math.sin(t * 0.9 + ph * 3));
      wl.rotation.x = -0.12 - flap * 0.65; wr.rotation.x = 0.12 + flap * 0.65;
    });
  }
}

// whales and boats; splashes and wakes are recorded for the particle and water passes
const BREACHES = (() => {
  const hero = camSpot(22.4, 25, 5.5);
  const far = camSpot(20.4, 85, -20);
  const far2 = camSpot(24.1, 70, 16);
  const yaw = CAM(22.35).yaw;
  return [
    { t0: 21.35, dur: 2.55, x: hero.x, z: hero.z, head: yaw + 1.75, h: 9.6, len: 11, s: 1.22 },
    { t0: 19.4, dur: 2.4, x: far.x, z: far.z, head: yaw - 1.3, h: 7.0, len: 11, s: 0.8 },
    { t0: 23.2, dur: 2.4, x: far2.x, z: far2.z, head: yaw + 2.7, h: 6.5, len: 10, s: 0.7 },
  ];
})();
const BOATS = (() => {
  const r = rng(1501);
  const list = [];
  const add = (t, f, rt, head, k) => { const s = camSpot(t, f, rt); list.push({ x: s.x, z: s.z, head, k, t0: t, speed: r.range(2.2, 3.6) }); };
  const yaw = CAM(21).yaw;
  add(20.2, 34, -9, yaw + 1.2, 1);
  add(21.0, 78, -9, yaw - 1.9, 3);
  add(22.9, 34, -11, yaw + 1.4, 5);
  add(23.6, 40, 12, yaw + 2.2, 3);
  add(22.0, 120, -6, yaw + 0.4, 0);
  add(24.4, 90, -22, yaw - 0.8, 5);
  add(19.8, 150, 36, yaw + 2.9, 4);
  add(23.0, 190, 8, yaw - 2.4, 1);
  for (let i = 0; i < 22; i++) {
    const v = r.range(2000, 9000), hw = halfWidth(BLUE, v);
    if (v > 5050 && v < 5450) continue;
    const [x, z] = world(BLUE, r.range(-0.7, 0.7) * hw, v);
    if (groundAt(x, z) > -3) continue;
    list.push({ x, z, head: r() * TAU, k: r.int(0, 5), t0: 0, speed: r.range(1.5, 3) });
  }
  return list;
})();
function boatPos(b, t) {
  const d = (t - b.t0) * b.speed;
  return [b.x + Math.sin(b.head) * d, 0, b.z - Math.cos(b.head) * d];
}
function whalePose(w, t) {
  // a breach: rises nose-first, twists, and falls on its side
  const f = (t - w.t0) / w.dur;
  const along = (f - 0.5) * w.len;
  const y = -4.8 + (w.h + 4.8) * Math.sin(Math.PI * clamp(f, 0, 1) * 0.94 + 0.03) - (f > 1 ? (f - 1) * 14 : 0) + (f < 0 ? f * 8 : 0);
  const pitch = lerp(1.3, -0.25, smooth(0.12, 0.92, f));
  const roll = lerp(0.0, 1.75, smooth(0.28, 0.9, f));
  return { x: w.x + Math.sin(w.head) * along, y, z: w.z - Math.cos(w.head) * along, pitch, roll, vis: f > -0.25 && f < 1.35 };
}
function buildSea(A) {
  const whaleGeo = humpback().build();
  for (const w of BREACHES) {
    const m = A.mesh(whaleGeo);
    m.rotation.order = 'YZX';
    m.scale.setScalar(w.s);
    A.add((t) => {
      const p = whalePose(w, t);
      m.visible = p.vis;
      m.position.set(p.x, p.y, p.z);
      m.rotation.set(p.roll, Math.PI / 2 - w.head, p.pitch);
    });
    const e = whalePose(w, w.t0 + w.dur * 0.1), x = whalePose(w, w.t0 + w.dur * 0.88);
    A.splashes.push({ t0: w.t0 + w.dur * 0.07, x: e.x, z: e.z, power: 0.7 * w.s });
    A.splashes.push({ t0: w.t0 + w.dur * 0.88, x: x.x, z: x.z, power: 1.25 * w.s });
  }
  // a pod rolling at the surface further off
  const pod = [[20.8, 55, 24], [22.9, 100, -26], [24.0, 130, 30]];
  for (let i = 0; i < pod.length; i++) {
    const s = camSpot(...pod[i]);
    const m = A.mesh(whaleGeo);
    m.rotation.order = 'YZX';
    m.scale.setScalar(0.75);
    const head = i * 2.1 + 0.6;
    A.add((t) => {
      const ph = t * 0.9 + i * 2;
      m.position.set(s.x + Math.sin(head) * (t - 22) * 1.6, -1.35 + 0.55 * Math.sin(ph), s.z - Math.cos(head) * (t - 22) * 1.6);
      m.rotation.set(0, Math.PI / 2 - head, 0.09 * Math.cos(ph));
    });
  }
  const boats = [0, 1, 2, 3, 4, 5].map((k) => sailboat(k).build());
  for (const b of BOATS) {
    const m = A.mesh(boats[b.k]);
    m.rotation.order = 'YXZ';
    A.add((t) => {
      const p = boatPos(b, t);
      m.position.set(p[0], 0.12 + 0.14 * Math.sin(t * 1.6 + b.x), p[2]);
      m.rotation.set(0.07 + 0.03 * Math.sin(t * 1.1 + b.z), Math.PI / 2 - b.head, 0.025 * Math.sin(t * 1.6 + b.x + 1));
    });
  }
}

function buildCanoes(A) {
  const L = GREEN;
  const geos = [0, 1, 2].map((k) => canoe(k).build());
  const pg = paddle().build();
  const starts = [5074, 5094, 5116, 5056, 5132, 4930];
  starts.forEach((v0, i) => {
    const m = A.mesh(geos[i % 3]);
    const paddles = [-1.5, 1.7].map((x, j) => { const p = A.mesh(pg, false); A.scene.remove(p); m.add(p); p.position.set(x + 0.2, 0.5, j ? -0.55 : 0.55); return p; });
    A.add((t) => {
      const v = v0 + (i % 2 ? -1 : 1) * 1.3 * (t - 15);
      const lane = (i % 2 ? -1 : 1) * (1.6 + 0.45 * greenRiverW(v) * (0.4 + 0.6 * ((i * 0.618) % 1)));
      const u = greenRiverU(v) + lane;
      const [x, z] = world(L, u, v);
      const [x2, z2] = world(L, greenRiverU(v + (i % 2 ? -1 : 1)) + lane, v + (i % 2 ? -1 : 1));
      m.position.set(x, GREEN_RIVER_Y + 0.28, z);
      m.rotation.y = Math.atan2(-(z2 - z), x2 - x);
      paddles.forEach((p, j) => { p.rotation.z = 0.6 * Math.sin(t * 3.2 + i + j * 0.3); p.rotation.x = (j ? -1 : 1) * 0.35; });
    });
  });
}

// car bodies, only where the lens is close enough to see more than their lamps
function buildTraffic(A, cars) {
  const geo = cityCar().build(), MAX = 700;
  const m = new THREE.InstancedMesh(geo, A.material, MAX);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.userData.depthMat = A.depthMaterial; m.userData.shadow = true; m.frustumCulled = false;
  const paints = [0xc8c8d4, 0xa81c28, 0xd89a18, 0x14988c, 0x6a7088, 0x1c1828, 0x2c4ab0, 0xb84a14].map((h) => new THREE.Color(h));
  m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  m.count = 0;
  A.scene.add(m);
  const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const azc = LANDS[INDIGO].azc;
  const riverV = (u) => 5322 + 0.35 * u + 14 * Math.sin(u / 37);
  A.add((t, eye) => {
    let n = 0;
    const [ex, ey, ez] = eye ? [eye.x, eye.y, eye.z] : [0, 1e4, 0];
    const er = Math.hypot(ex, ez), eu = (Math.atan2(ex, -ez) - azc) * er;
    const far = ey < 420 && Math.abs(eu) < 520;
    for (let i = 0; far && i < cars.length && n < MAX; i++) {
      const c = cars[i];
      const s = (((c.seed * c.range + t * c.speed) % c.range) + c.range) % c.range;
      let u = c.u + (c.mode ? s : 0), v = c.v + (c.mode ? 0 : s);
      if (Math.abs(v - er) > 330 || Math.abs(u - eu) > 330 || s < 2 || s > c.range - 2) continue;
      // the lamps sit at one end of the body
      const dir = Math.sign(c.speed), shift = dir * (c.tail ? 2.05 : -2.05);
      if (c.mode) u += shift; else v += shift;
      const dr = Math.abs(v - riverV(u));
      if (!c.bridge && dr < 14) continue;
      const a = azc + u / v;
      const dx = dir * (c.mode ? Math.cos(a) : Math.sin(a)), dz = dir * (c.mode ? Math.sin(a) : -Math.cos(a));
      p.set(v * Math.sin(a), 2.0 + (dr < 13 ? 0.55 * smooth(13, 8, dr) : 0), -v * Math.cos(a));
      q.setFromAxisAngle(up, Math.atan2(-dz, dx));
      m.setMatrixAt(n, mat.compose(p, q, one));
      m.setColorAt(n, paints[(i >> 1) % paints.length]);
      n++;
    }
    m.count = n;
    m.visible = n > 0;
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor.needsUpdate = true;
  });
}

function buildTrains(A) {
  const L = INDIGO;
  const head = trainCar(true).build(), car = trainCar(false).build();
  const lines = [[VIADUCT_VS[0], 17, 27.0, 6, -1], [VIADUCT_VS[1], 13, 28.2, 5, 1]];
  for (const [v, speed, tc, n, dir] of lines) {
    for (let i = 0; i < n; i++) {
      const m = A.mesh(i === 0 || i === n - 1 ? head : car);
      A.add((t) => {
        const span = 2 * halfWidth(L, v);
        const u = dir * ((t - tc) * speed - i * 10.2);
        const vis = Math.abs(u) < span / 2 - 5;
        m.visible = vis;
        if (!vis) return;
        const a = LANDS[L].azc + u / v;
        const [x, z] = world(L, u, v);
        m.position.set(x, 2.0 + 15 + 0.3, z);
        m.rotation.y = -a + (dir < 0 ? Math.PI : 0) + (i === n - 1 ? Math.PI : 0);
      });
    }
  }
}
