// ---------------------------------------------------------------------------
// world assembly: zones, capsules, mechs, lights and all motion.
// Global frame = capsule 1 space (metres). Capsule k has scale 20^(k-1).
// ---------------------------------------------------------------------------
const LOOP = 40.0;
const SUN = V3(-0.84, 0.34, 0.178).normalize(); // 21 degrees above the giant's horizon
const SCALE = [0, 1, 20, 400, 8000, 160000]; // metres per capsule unit; [5] = mech4 base unit
const ORIGIN = [null];
{
  let o = V3(0, 0, 0);
  ORIGIN.push(o.clone());
  for (let k = 2; k <= 4; k++) { o = o.clone().addScaledVector(P_HEAD, -SCALE[k]); ORIGIN.push(o.clone()); }
}
const MECH4_ROOT = ORIGIN[4].clone().add(V3(0, -4.35 * SCALE[5], 0));
const MECH4_FEET_Y = MECH4_ROOT.y - 5.0 * SCALE[5];
const R_PLANET = 6.371e6;
const PLANET_C = V3(ORIGIN[4].x, MECH4_FEET_Y - R_PLANET, ORIGIN[4].z);
// the loop: the giant's pilot is the first little mech, seated at the heart of capsule 4
const POD_LOCAL = V3(0, -2.35, -1.6);
const POD_G = ORIGIN[4].clone().addScaledVector(POD_LOCAL, SCALE[4]);

// ---------------------------------------------------------------- motion law
const SQ20 = Math.sqrt(20);
const G_T0 = 5.35;            // when the pilot starts to raise its hand
const GDELAY = [0];
for (let k = 1; k <= 4; k++) GDELAY.push(GDELAY[k - 1] + 0.15 * Math.pow(SQ20, k));
function gesture0(tau) { return smoother(0, 1.0, tau) * (1 - smoother(2.55, 3.55, tau)); }
// each tier replays the pilot's control signal, later by D_k and slower by sqrt(20)^k
function gestureTier(k, t, t0 = G_T0) { return gesture0((t - t0 - GDELAY[k]) / Math.pow(SQ20, k)); }

function pilotCurl(t) { return t < 20 ? lerp(0.32, 1.0, smoother(0.78, 1.25, t)) : lerp(1.0, 0.32, smoother(38.5, 39.65, t)); }
function pilotHeadYaw(t) { return t < 20 ? 0.36 * (1 - smoother(1.9, 4.1, t)) : 0.36 * smoother(36.6, 39.4, t); }
function pilotIris(t) {
  const hunting = (s) => 0.128 + 0.02 * Math.sin(TAU * 1.25 * s) + 0.006 * Math.sin(TAU * 3.25 * s);
  if (t < 0.93) return hunting(t);
  if (t < 20) {
    const u = (t - 0.93) / 0.13;
    const target = 0.08;
    if (u < 1) return lerp(hunting(0.93), target, u * u * (3 - 2 * u));
    const d = t - 1.06;
    return target - 0.011 * Math.exp(-d * 9) * Math.sin(d * 34);
  }
  return lerp(0.08, hunting(t - LOOP), smoother(37.2, 39.2, t));
}
function eyeFlare(t) { // soft swell when the iris snaps
  const a = Math.exp(-Math.pow((t - 1.12) / 0.17, 2));
  return 1 + 1.15 * a;
}
// welding bursts (periodic)
function weldOn(t) {
  const win = (a, b) => smooth(a, a + 0.18, t) * (1 - smooth(b - 0.25, b, t));
  return Math.max(win(-1, 4.9), win(6.0, 8.7), win(9.6, 13.2), win(37.7, 41.5));
}
function weldFlicker(t) { return 0.86 + 0.09 * Math.sin(TAU * 2.25 * t) + 0.05 * Math.sin(TAU * 1.55 * t + 1.7); }

// ---------------------------------------------------------------- build
function buildWorld(progress) {
  const W = { zones: [], capsules: [null], mechs: [] };
  const zone = (k, o) => makeZone('z' + k, o);
  const Z = [null,
    zone(1, { sunE: [13.5, 11.4, 9.0], mer: CANOPY[1].mer, seedT: CANOPY[1].seedT, ribW: CANOPY[1].ribW, ambUp: [0.20, 0.30, 0.52], ambDn: [0.16, 0.10, 0.07] }),
    zone(2, { sunE: [6.4, 6.2, 6.2], mer: CANOPY[2].mer, seedT: CANOPY[2].seedT, ribW: CANOPY[2].ribW, ambUp: [0.22, 0.34, 0.55], ambDn: [0.12, 0.11, 0.09], wear: 0.95 }),
    zone(3, { sunE: [9.8, 8.6, 7.1], mer: CANOPY[3].mer, seedT: CANOPY[3].seedT, ribW: CANOPY[3].ribW, ambUp: [0.28, 0.40, 0.65], ambDn: [0.16, 0.09, 0.08], wear: 0.9 }),
    zone(4, { sunE: [10.2, 8.8, 7.2], mer: CANOPY[4].mer, seedT: CANOPY[4].seedT, ribW: CANOPY[4].ribW, ambUp: [0.26, 0.34, 0.70], ambDn: [0.14, 0.10, 0.12], wear: 0.85 }),
    zone(5, { sunE: [15.0, 14.2, 13.0], gobo: 0, ambUp: [0.012, 0.016, 0.03], ambDn: [0.10, 0.20, 0.42], wear: 0.8 }),
  ];
  W.zones = Z;
  W.glassLens = makeLensGlass();
  W.holoMat = HOLO_MAT();

  const lightRig = (z, pal, power) => {
    z.light(V3(-3.6, 3.2, -4.6), pal[0], 46 * power, 0.9);
    z.light(V3(4.4, -0.6, -3.9), pal[1], 26 * power, 0.7);
    z.light(V3(-5.2, 0.2, 1.4), pal[2], 26 * power, 1.0);
    z.light(V3(6.2, 3.0, 2.2), pal[3], 30 * power, 1.0);
    z.light(V3(0.5, 6.0, 6.5), [0.55, 0.72, 1.0], 70 * power, 3.0);
    z.light(V3(0.0, -5.4, 1.6), [0.15, 0.55, 1.0], 9 * power, 1.2);
    z.light(V3(-2.2, -3.0, -7.0), [1.0, 0.52, 0.1], 15 * power, 0.8);
    z.light(V3(5.8, -3.6, 3.4), pal[4], 14 * power, 0.8);
  };

  // ---------------- capsules
  for (let k = 1; k <= 4; k++) {
    progress(0.1 + k * 0.14);
    const z = Z[k], zm = z.material, mt = mats(k);
    const cap = { k, group: new THREE.Group(), zone: z, update: [] };
    cap.group.name = 'capsule' + k;
    cap.interior = new THREE.Group();
    cap.group.add(cap.interior);
    cap.interior.add(buildWalls(k, zm, mt, 100 * k + 1), buildFrame(k, zm, mt, 100 * k + 2), buildDeck(k, zm, mt, 100 * k + 3), buildCradle(k, zm, mt, 100 * k + 4), buildGantries(k, zm, mt, 100 * k + 5));
    cap.shell = buildShell(k, Z[k + 1].material, mats(k), 100 * k + 6);
    cap.group.add(cap.shell);
    cap.glass = makeGlass(k, z.u);
    cap.group.add(cap.glass.group);
    // the pilot
    const pk = k - 1;
    const mech = buildMech({ tier: pk, zone: z, stock: [1.0, 1.09, 1.2, 1.32][pk], detail: [1.0, 1.0, 1.15, 1.25][pk], lens: pk === 0, glassMat: W.glassLens });
    mech.root.position.copy(PELVIS);
    cap.interior.add(mech.root);
    cap.pilot = mech;
    W.mechs[pk] = mech;
    W.capsules.push(cap);
  }
  const C1 = W.capsules[1];

  // ---------------- capsule 1: welder, drones, holograms, eye glow
  {
    const zm = Z[1].material, mt = mats(1);
    C1.interior.add(buildWelder(zm, mats(1), V3(3.7, 7.0, -4.6), V3(2.9, 5.6, -2.6), V3(1.6, 4.35, -1.35), WELD_TIP, 501));
    C1.interior.add(buildWelder(zm, mats(1), V3(-5.6, 3.4, -6.2), V3(-4.4, 4.0, -4.0), V3(-2.7, 3.0, -3.2), V3(-1.85, 1.7, -3.05), 502));
    const drones = [];
    const spots = [[-4.2, 2.4, -3.4, 0.0], [4.6, 0.2, -2.2, 0.4], [-3.4, -1.8, 2.0, 0.72], [3.0, 4.4, 1.6, 0.18]];
    for (let i = 0; i < spots.length; i++) {
      const d = buildDrone(zm, mats(1), 520 + i);
      d.scale.setScalar(i === 0 ? 1.15 : 0.9);
      C1.interior.add(d);
      drones.push({ d, p: spots[i] });
    }
    C1.update.push((t) => {
      for (const { d, p } of drones) {
        const ph = p[3] * TAU;
        d.position.set(p[0] + 0.28 * Math.sin((TAU * 4 * t) / LOOP + ph), p[1] + 0.16 * Math.sin((TAU * 7 * t) / LOOP + ph * 2), p[2] + 0.2 * Math.cos((TAU * 3 * t) / LOOP + ph));
        d.rotation.set(0.05 * Math.sin((TAU * 7 * t) / LOOP), Math.atan2(-d.position.x, -d.position.z - 2), 0.04 * Math.sin((TAU * 9 * t) / LOOP + ph));
      }
    });
    // soft glow inside the lens, swelling when the iris snaps
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.27, 64), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: `out vec2 vU; void main(){ vU = uv*2.0 - 1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `precision highp float; in vec2 vU; uniform float uK; layout(location=0) out vec4 o; void main(){ float r = length(vU); float g = exp(-r*r*9.0)*0.8 + exp(-pow((r - 0.55)*9.0, 2.0))*0.18; o = vec4(vec3(0.04, 0.78, 1.0)*g*uK, 1.0); }`,
      uniforms: { uK: { value: 1 } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    glow.position.set(0, 0, 0.45);
    glow.layers.set(1);
    glow.renderOrder = 4;
    C1.pilot.parts.head.add(glow);
    C1.update.push((t) => { glow.material.uniforms.uK.value = 0.15 * eyeFlare(t); });

    const holo = (pos, size, cols, seed, yaw, pitch) => {
      const h = buildHolo(W.holoMat, size, cols, seed);
      h.position.copy(pos); h.rotation.set(pitch, yaw, 0);
      C1.interior.add(h);
      C1.update.push((t) => h.userData.spin(t));
      return h;
    };
    const cy = [0.05, 0.85, 1.0], mg = [1.0, 0.12, 0.62], am = [1.0, 0.55, 0.06], vi = [0.45, 0.2, 1.0];
    holo(V3(2.55, -1.0, 0.7), 0.55, [cy, am, cy], 601, -0.7, -0.2);
    holo(V3(-2.55, -1.1, 0.8), 0.6, [mg, vi, mg], 602, 0.7, -0.2);
    holo(V3(-4.9, 1.5, -2.9), 1.25, [cy, vi, cy], 603, 0.9, 0.05);
    holo(V3(4.7, 2.5, -4.3), 1.0, [am, mg, am], 604, -0.8, 0.1);
    holo(V3(0.0, 1.15, -3.38), 1.25, [vi, cy, mg], 605, 0, 0).scale.setScalar(1.0);

    const z = Z[1];
    // light 0 is the welding arc (it casts shadows)
    z.light(WELD_TIP, [1.0, 0.70, 0.40], 10.5, 0.05, (t, p, c) => { c.multiplyScalar(weldOn(t) * weldFlicker(t) + 0.05); });
    z.light(V3(0, 1.0, -1.36), [0.06, 0.8, 1.0], 0.07, 0.06, (t, p, c) => c.multiplyScalar(eyeFlare(t)));
    z.light(V3(0, 1.0, -1.12), [0.06, 0.75, 1.0], 0.09, 0.12, (t, p, c) => c.multiplyScalar(eyeFlare(t)));
    lightRig(z, [[0.55, 0.18, 1.0], [1.0, 0.12, 0.58], [0.08, 0.82, 0.78], [1.0, 0.62, 0.28], [0.95, 0.85, 0.4]], 1.0);
    z.light(V3(2.6, 1.9, 0.6), [1.0, 0.78, 0.55], 2.6, 0.5);
    z.light(V3(-2.4, 0.6, -0.4), [0.1, 0.8, 0.95], 2.4, 0.4);
    z.light(V3(-1.9, 2.2, -2.9), [0.75, 0.25, 1.0], 3.6, 0.25);
  }
  // ---------------- capsule 2: the hall
  {
    const cap = W.capsules[2], zm = Z[2].material;
    cap.interior.add(buildHallExtras(cap, zm, mats(2), 700));
    const mt = mats(2);
    cap.interior.add(buildWelder(zm, mt, V3(4.6, 6.4, -5.6), V3(3.8, 5.0, -3.4), V3(2.4, 4.0, -2.2), V3(1.25, 3.2, -1.3), 701));
    cap.interior.add(buildWelder(zm, mt, V3(-6.8, -0.5, -4.8), V3(-5.2, 1.2, -3.2), V3(-3.8, 0.6, -2.2), V3(-2.6, -0.4, -2.0), 702));
    const drones = [];
    for (let i = 0; i < 14; i++) {
      const d = buildDrone(zm, mt, 720 + i);
      d.scale.setScalar(0.34);
      cap.interior.add(d);
      drones.push({ d, a: hash11(i + 3) * TAU, r: 3.4 + hash11(i + 31) * 3.0, y: -2 + hash11(i + 57) * 6, s: 1 + (i % 3) });
    }
    cap.update.push((t) => { for (const o of drones) { const a = o.a + (TAU * o.s * t) / LOOP * (o.s % 2 ? 1 : -1) * 0.5; o.d.position.set(Math.sin(a) * o.r, o.y + 0.2 * Math.sin((TAU * 5 * t) / LOOP + o.a), Math.cos(a) * o.r * 0.8 - 1.5); o.d.rotation.y = a + (o.s % 2 ? PI / 2 : -PI / 2); } });
    const holo = (pos, size, cols, seed, yaw) => { const h = buildHolo(W.holoMat, size, cols, seed); h.position.copy(pos); h.rotation.y = yaw; cap.interior.add(h); cap.update.push((t) => h.userData.spin(t)); };
    holo(V3(2.8, -0.9, 0.8), 0.6, [[1, 0.55, 0.06], [0.05, 0.85, 1], [1, 0.55, 0.06]], 731, -0.7);
    holo(V3(-2.8, -0.9, 0.8), 0.6, [[0.2, 1, 0.55], [1, 0.12, 0.62], [0.2, 1, 0.55]], 732, 0.7);
    holo(V3(-5.8, 2.0, -2.2), 1.2, [[0.45, 0.2, 1], [0.05, 0.85, 1], [0.45, 0.2, 1]], 733, 1.1);
    holo(V3(5.6, 3.1, -3.4), 1.1, [[1, 0.12, 0.62], [1, 0.55, 0.06], [1, 0.12, 0.62]], 734, -1.0);
    Z[2].light(V3(1.25, 3.2, -1.3), [1.0, 0.7, 0.45], 8, 0.1, (t, p, c) => c.multiplyScalar(0.55 + 0.45 * weldFlicker(t + 3)));
    lightRig(Z[2], [[0.62, 0.22, 1.0], [1.0, 0.55, 0.1], [0.06, 0.85, 0.72], [1.0, 0.72, 0.4], [1.0, 0.2, 0.5]], 0.8);
  }
  // ---------------- capsules 3 and 4: worlds inside heads
  for (const k of [3, 4]) {
    progress(0.72 + (k - 3) * 0.08);
    const cap = W.capsules[k], zm = Z[k].material, mt = mats(k);
    cap.landscape = buildLandscape(cap, zm, mt, k, 800 + k);
    cap.interior.add(cap.landscape);
    const holo = (pos, size, cols, seed, yaw) => { const h = buildHolo(W.holoMat, size, cols, seed); h.position.copy(pos); h.rotation.y = yaw; cap.interior.add(h); cap.update.push((t) => h.userData.spin(t)); };
    holo(V3(2.9, -0.9, 0.9), 0.6, k === 3 ? [[1, 0.6, 0.1], [1, 0.15, 0.25], [1, 0.6, 0.1]] : [[0.55, 0.25, 1], [1, 0.65, 0.15], [0.55, 0.25, 1]], 840 + k, -0.7);
    holo(V3(-2.9, -0.9, 0.9), 0.6, [[0.05, 0.85, 1], [1, 0.6, 0.1], [0.05, 0.85, 1]], 850 + k, 0.7);
    holo(V3(-6.0, 2.6, -2.6), 1.1, k === 3 ? [[1, 0.55, 0.06], [1, 0.1, 0.3], [1, 0.55, 0.06]] : [[0.5, 0.2, 1], [0.1, 0.8, 1], [0.5, 0.2, 1]], 860 + k, 1.1);
    lightRig(Z[k], k === 3
      ? [[0.55, 0.2, 1.0], [1.0, 0.62, 0.16], [0.08, 0.8, 0.85], [1.0, 0.45, 0.22], [1.0, 0.12, 0.22]]
      : [[0.5, 0.2, 1.0], [1.0, 0.62, 0.2], [0.1, 0.62, 1.0], [1.0, 0.78, 0.5], [0.8, 0.2, 1.0]], k === 3 ? 0.9 : 0.8);
  }

  // lightning lights the metal of the storm cockpit
  Z[4].light(V3(0, 0, 0), [0.62, 0.55, 1.0], 1.0, 1.6, (t, p, c) => {
    const s = lightningState(t);
    if (s.f) { p.set(s.f.c[0], FLOOR_Y + 0.55, s.f.c[1]); c.set(0.62, 0.55, 1.0).multiplyScalar(s.e * 28); } else c.set(0, 0, 0);
  });

  // ---------------- the giant on the planet
  progress(0.9);
  const m4 = buildMech({ tier: 4, zone: Z[5], stock: 1.5, detail: 1.35, seated: false });
  m4.root.name = 'giant';
  W.mechs[4] = m4;
  W.giant = m4;

  // ---------------- the little cockpit at the heart of the giant (the loop)
  {
    const pod = new THREE.Group();
    pod.name = 'podShell';
    const mt = mats(4);
    pod.add(buildShell(1, Z[4].material, mt, 990));
    const b = new Builder(991);
    // pedestal and thick control lines running to the giant's yokes
    b.cyl(5.0, 6.0, 48, 0.5, M(0, -13.0, -1.0), mt.gun);
    b.ring(8.5, 5.0, 1.2, 64, 0.25, M(0, -15.8, -1.0), mt.accent);
    b.boltCircle(V3(0, -15.15, -1.0), V3(0, 1, 0), 7.4, 40, 0.3, mt.chrome);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; b.sphere(0.28, 10, 8, M(Math.sin(a) * 8.6, -15.5, Math.cos(a) * 8.6 - 1.0), emit(i % 2 ? [1, 0.7, 0.25] : [0.4, 0.5, 1.0], 12)); }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      const s = Math.sin(a), c = Math.cos(a);
      b.tube([V3(s * 4.5, -12, c * 4.5 - 1), V3(s * 16, -17, c * 16), V3(s * 50, -30 - i, c * 44 + 6), V3(s * 150, -62, c * 130 + 30)], 0.9, 14, 90, i % 2 ? mt.cableK : (i % 4 === 0 ? mt.accentPlain : mt.foil), { rib: 1.4 });
    }
    pod.add(b.mesh(Z[4].material, 'podBase'));
    // approach guidance: rings of light strung along the way in, each flown through in turn
    const cam = makeCamera();
    const lit = HOLO_MAT();
    lit.uniforms.uGain.value = 2.4;
    const hues = [[[0.05, 0.85, 1], [0.45, 0.2, 1]], [[1, 0.12, 0.62], [1, 0.55, 0.06]], [[0.2, 1, 0.55], [0.05, 0.85, 1]], [[1, 0.55, 0.06], [1, 0.12, 0.62]], [[0.45, 0.2, 1], [0.05, 0.85, 1]]];
    W.diveRings = [33.95, 34.45, 34.95, 35.45, 35.95].map((ti, i) => {
      const c = cam(ti);
      const h = buildHolo(lit, c.d * 0.27, hues[i], 640 + i, true);
      h.position.copy(c.pos).sub(POD_G).addScaledVector(c.up, c.d * 0.05);
      h.quaternion.setFromUnitVectors(V3(0, 0, 1), c.fwd.clone().negate());
      pod.add(h);
      return h;
    });
    pod.visible = false;
    C1.group.add(pod);
    W.podShell = pod;
  }

  // ---------------- motion
  W.explore = null; // gesture override for explore mode
  W.animate = function (t, st) {
    G_UNI.uTime.value = t;
    const giantT = t;
    for (let k = 1; k <= 4; k++) {
      const cap = W.capsules[k];
      for (const f of cap.update) f(t);
    }
    const gs = (k) => (st && st.gestureAt ? st.gestureAt(k) : gestureTier(k, t));
    for (const h of W.diveRings) h.userData.spin(t * 3);
    W.mechs[0].pose({ gesture: gs(0), curl: pilotCurl(t), headYaw: pilotHeadYaw(t), headPitch: -0.02 + 0.015 * Math.sin((TAU * 3 * t) / LOOP), iris: pilotIris(t) });
    for (let k = 1; k <= 3; k++) W.mechs[k].pose({ gesture: gs(k), curl: 1 });
    // the giant is still carrying out a gesture the pilot made minutes ago
    const g4 = st && st.gestureAt ? Math.max(0.8, st.gestureAt(4)) : 0.80 + 0.012 * ((giantT - 28) / 40);
    W.giant.pose({ gesture: g4 });
    for (let k = 1; k <= 5; k++) W.zones[k].sync(t);
  };
  return W;
}
