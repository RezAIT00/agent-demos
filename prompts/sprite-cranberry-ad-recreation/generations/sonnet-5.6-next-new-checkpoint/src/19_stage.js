// ===================== shot framework =====================
const STAGE = { renderer: null, env: {} };
const SHOTS = [];
// build() returns update(t) -> { scene, cam, dof, grade, shutter, logo }
function shot(name, fromFrame, toFrame, build) {
  SHOTS.push({ name, from: fromFrame / FPS, to: toFrame / FPS, build, update: null });
}

// one instance of every character, moved between sets as the cuts require
const CAST_MAKERS = {
  boy: () => withShoulders(droneKid(), 0.82, -1.5),
  sis: () => withShoulders(sister(), 0.84, -1.58),
  teen: () => withShoulders(teen(), 0.98, -1.72),
  auntie: () => withShoulders(auntie(), 1.38, -1.85),
  teal: () => withShoulders(tealUncle(), 0.96, -1.7),
  bald: () => withShoulders(baldUncle(), 1.12, -1.75),
  jacket: () => withShoulders(jacketMan(33, '#5c2c1c', '#3c1420'), 1.06, -1.75),
  woman: () => withShoulders(buffetWoman(), 0.84, -1.75),
  beret: () => withShoulders(beretGuy(), 1.22, -1.8),
  cardigan: () => withShoulders(cardiganGuy(), 1.24, -1.8),
  grandma: () => withShoulders(grandma(), 1.18, -1.8),
  girl: () => withShoulders(littleGirl(), 0.78, -1.6),
  hero: () => withShoulders(hero(), 1.45, -1.8),
  // silhouetted backs of heads for the final tableau (own materials so they can sit in shadow)
  backA: () => dimmed(withShoulders(baldUncle(), 1.12, -1.75), 0.3),
  backB: () => dimmed(withShoulders(jacketMan(33, '#5c2c1c', '#3c1420'), 1.06, -1.75), 0.34),
  backC: () => dimmed(withShoulders(extra(4, { top: '#3a1014' }), 1.0, -1.75), 0.32),
  // the same hero posed for lounging: slimmer in profile, no standing legs, arms free of the body scale
  heroLie: () => {
    const p = withShoulders(hero(), 1.45, -1.8);
    p.legParts.forEach((m) => (m.visible = false));
    p.loose.forEach((m) => (m.visible = false));
    p.body.scale.set(0.66, 1, 0.82);
    p.body.rotation.y = -0.5;
    p.body.position.set(0.1, -0.46, -0.3); // slide the torso clear of the face
    for (const a of Object.values(p.arms)) p.g.add(a.limb.mesh, a.hand, a.cuff);
    return p;
  },
  server: () => withShoulders(server(), 0.92, -1.7),
  elderA: () => withShoulders(extra(0, { arms: true }), 1.0, -1.75),
  elderB: () => withShoulders(extra(5, { style: 'grey', top: '#6a5a4a' }), 1.0, -1.75),
  beanieA: () => withShoulders(extra(1, { top: '#3a2a3a' }), 1.0, -1.75),
  santaA: () => withShoulders(extra(4, { top: '#7a1414' }), 1.0, -1.75),
  cousinA: () => withShoulders(extra(2, { arms: true }), 1.0, -1.75),
  cousinB: () => withShoulders(extra(3, { top: '#2a4a3a' }), 1.0, -1.75),
};
function dimmed(p, k) {
  const seen = new Map();
  p.g.traverse((o) => {
    if (!o.material || o.isSprite) return;
    let m = seen.get(o.material);
    if (!m) {
      m = o.material.clone();
      m.onBeforeCompile = o.material.onBeforeCompile;
      m.customProgramCacheKey = o.material.customProgramCacheKey;
      if (m.color) m.color.multiplyScalar(k);
      if (m.envMapIntensity !== undefined) m.envMapIntensity *= k;
      if (m.clearcoat !== undefined) m.clearcoat *= k;
      seen.set(o.material, m);
    }
    o.material = m;
  });
  return p;
}
function withShoulders(p, x, y) {
  p.sx = x;
  p.sy = y;
  return p;
}
const CAST = {};
// A puppet arriving from another shot starts from a clean pose, so a frame never depends on what was drawn before it.
function C(name) {
  const p = CAST[name] || (CAST[name] = CAST_MAKERS[name]());
  if (p.owner !== STAGE.shot) {
    p.owner = STAGE.shot;
    p.face({});
    p.look();
    p.headPivot.position.set(0, -0.85, -0.05);
    p.body.scale.set(1, 1, 1);
    restArms(p);
  }
  return p;
}

function use(parent, obj) {
  if (obj.parent !== parent) parent.add(obj);
  return obj;
}
// stand a puppet so its head centre lands on pixel (px,py) of the layout camera, with head half-height hh pixels
function at(scene, name, cam, px, py, hh, z = 0, yaw = 0, roll = 0, pitch = 0) {
  const p = C(name);
  use(scene, p.g);
  p.g.position.copy(P(cam, px, py, z));
  p.g.scale.setScalar(S(cam, hh, z));
  p.g.rotation.set(pitch, yaw, roll);
  p.g.visible = true;
  return p;
}
// puppet-local point that appears at pixel (px,py), `zl` local units in front of the puppet's origin plane
function L2(p, cam, px, py, zl = 0) {
  p.g.updateMatrixWorld(true);
  const w = P(cam, px, py, p.g.position.z + zl * p.g.scale.z);
  return p.g.worldToLocal(w).toArray();
}
// pose one arm with screen-space elbow and wrist: [px, py, zLocal]. side: 'R' is screen left.
function arm(p, side, cam, elbow, wrist, pose = 'relaxed', dir, palm = [0, 0, 1], shoulder) {
  const a = p.arms[side];
  if (!a) return;
  const s = a.side;
  const sh = shoulder || [s * p.sx, p.sy, -0.05];
  const el = L2(p, cam, elbow[0], elbow[1], elbow[2] ?? 0.2);
  const wr = L2(p, cam, wrist[0], wrist[1], wrist[2] ?? 0.9);
  a.set(sh, el, wr, pose, dir, palm);
}
// arms hanging naturally
function restArms(p, t = 0, seed = 1, { out = 0.45, fwd = 0.55 } = {}) {
  const s = onTwos(t);
  for (const k of ['R', 'L']) {
    const a = p.arms[k];
    if (!a) continue;
    const d = a.side, w = wob(s * 0.6, seed + d) * 0.06;
    a.set([d * p.sx, p.sy, -0.05], [d * (p.sx + out) + w, p.sy - 1.15, 0.12], [d * (p.sx + out * 0.55) + w, p.sy - 2.15, fwd], 'relaxed', [d * -0.15, -1, 0.15], [-d, 0, 0.35]);
  }
}

function newScene(env, bg = '#140604', envI = 0.55) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  if (!STAGE.env[env]) STAGE.env[env] = makeEnv(STAGE.renderer, env);
  scene.environment = STAGE.env[env];
  scene.environmentIntensity = envI;
  return scene;
}
// key with soft shadows + back light + ambient
function lights(scene, { sky = '#ffcaa0', ground = '#3a1208', amb = 0.8, key = '#ffd6aa', keyI = 1.7, keyPos = [-5, 6, 9], back = '#ff7a1e', backI = 2.6, backPos = [5, 4, -7], shadow = true, size = 9, fill = 0.55, fillColor } = {}) {
  const h = new THREE.HemisphereLight(sky, ground, amb);
  scene.add(h);
  const k = new THREE.DirectionalLight(key, keyI);
  k.position.set(...keyPos);
  if (shadow) {
    k.castShadow = true;
    k.shadow.mapSize.set(2048, 2048);
    Object.assign(k.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.5, far: 60 });
    k.shadow.bias = -0.0006;
    k.shadow.normalBias = 0.025;
    k.shadow.radius = 5;
    k.shadow.intensity = 0.82;
  }
  scene.add(k);
  const b = new THREE.DirectionalLight(back, backI);
  b.position.set(...backPos);
  scene.add(b);
  const f = new THREE.DirectionalLight(fillColor || key, fill);
  f.position.set(2.5, 0.8, 10);
  scene.add(f);
  return { hemi: h, key: k, back: b, fill: f };
}
function point(scene, color, intensity, x, y, z, dist = 14, decay = 1.7) {
  const l = new THREE.PointLight(color, intensity, dist, decay);
  l.position.set(x, y, z);
  scene.add(l);
  return l;
}
// shared per-frame material state
function mood(kind) {
  if (kind === 'warm') {
    setRim('#ffa42a', 2.1, [0.55, 0.45, -0.3]);
    fuzzUniform.uLight.value.set('#d89468');
  } else if (kind === 'bright') {
    setRim('#e8eeff', 0.45, [-0.5, 0.45, -0.35]);
    fuzzUniform.uLight.value.set('#d8d0d0');
  } else if (kind === 'cosy') {
    setRim('#ff9440', 0.55, [-0.5, 0.45, -0.35]);
    fuzzUniform.uLight.value.set('#dca080');
  }
}
const WARM_GRADE = { exposure: 1.0, tint: [1.04, 0.98, 0.92], sat: 0.94, contrast: 1.0, lift: [0.035, 0.012, 0.006], bloom: 0.13, glow: 0.05, vignette: 0.5 };
const BRIGHT_GRADE = { exposure: 1.02, tint: [1.0, 1.0, 1.02], sat: 1.06, contrast: 1.05, lift: [0.012, 0.014, 0.022], bloom: 0.09, glow: 0.05, vignette: 0.38 };
