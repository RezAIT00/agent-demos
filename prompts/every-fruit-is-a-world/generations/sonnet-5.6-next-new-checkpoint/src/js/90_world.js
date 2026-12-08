// ---------------------------------------------------------------- assemble the whole film
const KNIFE_AT = (t) => { const v = knifeTrack(t); return V3(v[0], Math.max(0.2, v[1]), v[2]); };
const CUT_KIN = (a, b, extra = {}) => [Object.assign({ th0: a[0], om0: a[1], pre: 1.3, opt: { damp: 5, settle: 80 } }, extra), Object.assign({ th0: b[0], om0: b[1], pre: 1.3, opt: { damp: 5, settle: 80 } }, extra)];
const T_IMPACT = 37.5;

async function buildWorld(film, progress = () => {}) {
  const scene = new THREE.Scene();
  const fruits = {}, juice = [];
  const step = async (k) => { progress(k); await new Promise((r) => setTimeout(r, 0)); };
  buildKitchen(scene);
  buildGarnish(scene);
  const knife = buildKnife(scene);
  await step(0.12);
  const at = (k) => ({ x: LAYOUT[k].x, z: LAYOUT[k].z, yaw: LAYOUT[k].yaw });
  fruits.kiwi = buildKiwi(scene, Object.assign(at('kiwi'), {
    tOpen: -0.1,
    kin: [{ th0: 0.72, om0: 13, pre: 1.5, opt: { damp: 4, settle: 40 } }, { th0: 0.10, om0: 0.8, delay: 2.35, pre: 3.0 }],
  }));
  await step(0.3);
  fruits.dragon = buildDragon(scene, Object.assign(at('dragon'), { tOpen: 10.0, kin: CUT_KIN([0.65, 20], [0.7, 22]) }));
  await step(0.45);
  fruits.melon = buildMelon(scene, Object.assign(at('melon'), { tOpen: 15.0, kin: CUT_KIN([0.62, 18], [0.66, 20], { pre: 1.4 }) }));
  await step(0.6);
  fruits.orange = buildOrange(scene, Object.assign(at('orange'), { tOpen: 20.0, kin: CUT_KIN([0.68, 20], [0.65, 18]) }));
  await step(0.72);
  fruits.pom = buildPom(scene, Object.assign(at('pom'), { tOpen: 25.0, kin: CUT_KIN([0.7, 21], [0.65, 19]) }));
  await step(0.82);

  // fig, passion fruit and lime wait on the board already open (one half shown)
  for (const k of ['fig', 'passion', 'lime']) {
    const f = buildSmall(scene, k, Object.assign(at(k), { tOpen: -100 }));
    const p = V3().setFromMatrixPosition(f.restMatrix(0));
    f.center.x += LAYOUT[k].x - p.x; f.center.z += LAYOUT[k].z - p.z;
    f.halves[1].visible = false; f.halves[1].userData.off = true;
    fruits[k] = f;
  }
  await step(0.9);

  // whole fruit waiting in the bowl (click one in explore mode)
  const bowl = [];
  const inBowl = (src, dx, dy, dz, yaw) => {
    const f = cloneFruit(scene, fruits[src], { x: BOWL.x + dx, z: BOWL.z + dz, yaw, tOpen: 1e9 });
    f.halves[1].visible = true;
    f.center.y = BOWL.floor + dy;
    f.home = { x: f.center.x, y: f.center.y, z: f.center.z, yaw };
    fruits['bowl_' + src] = f; bowl.push(f);
  };
  inBowl('dragon', -4, 2, -34, 0.45);
  inBowl('orange', 44, 5, 22, 1.9);
  inBowl('pom', -40, 4, 30, 0.3);
  inBowl('kiwi', 16, 12, 62, 1.15);
  inBowl('lime', 50, 38, -24, 2.4);
  inBowl('passion', -6, 56, 14, 0.9);
  inBowl('fig', -56, 38, -8, 1.3);

  // the second kiwi face has its own still lake: the drop only lands in one
  const lakeMat = fruits.kiwi.fx.lakeMat;
  const still = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: lakeMat.vertexShader, fragmentShader: lakeMat.fragmentShader, uniforms: Object.assign({}, lakeMat.uniforms, { uDrop: { value: new THREE.Vector4(0, 0, 0, -100) } }) });
  still.userData.depth = lakeMat.userData.depth;
  fruits.kiwi.worlds[1].traverse((o) => { if (o.isMesh && o.material === lakeMat) o.material = still; });

  // juice
  const cut = (k, seed, tint, height, t0, t1, extra = {}) => juice.push(new CutJuice(scene, fruits[k], KNIFE_AT, Object.assign({ seed, tint, heightFn: height, t0, t1 }, extra)));
  cut('kiwi', 11, '#e2ff86', kiwiHeight, -0.35, 2.4, { nLig: 15, nSpray: 190 });
  cut('dragon', 12, '#ff6fc0', dragonHeight, 9.1, 10.9);
  cut('melon', 13, '#ff7a70', melonHeight, 14.1, 15.9, { nSpray: 200 });
  cut('orange', 14, '#ffa62e', orangeHeight, 19.1, 20.9);
  cut('pom', 15, '#ff4a66', pomHeight, 24.1, 25.9);

  const kiwiRest = fruits.kiwi.restMatrix(0);
  const lake = V3(0.6, KIWI.lake, -0.6).applyMatrix4(kiwiRest);
  lakeMat.uniforms.uDrop.value.set(0.6, -0.6, 1.9, T_IMPACT);
  const drop = new LastDrop(scene, lake, T_IMPACT, { h: 34, R: 1.9 });

  // wet patches of juice on the board
  const spot = (i, x, z, r, a, col) => { JUICE_SPOTS.pos[i].set(x, z, r, a); const c = C3(col); JUICE_SPOTS.col[i].set(c.r, c.g, c.b); };
  spot(0, 2, 20, 16, 0.8, '#c9e060'); spot(1, -8, -16, 9, 0.7, '#c9e060');
  spot(2, 128, -96, 22, 0.8, '#d8207a'); spot(3, -20, -188, 26, 0.7, '#e03030');
  spot(4, -160, -24, 14, 0.7, '#e07018'); spot(5, -98, 118, 18, 0.75, '#b01830');

  const rig = new CameraRig(fruits);
  const world = {
    scene, fruits, knife, rig, juice, drop, bowl, lake, explore: null,
    pose(t) {
      GU.uTime.value = t;
      for (const f of Object.values(fruits)) {
        f.update(t);
        if (f.fx) for (const u of f.fx.updaters) u.update(t);
      }
      for (const j of juice) j.update(t);
      drop.update(t);
      if (this.explore) this.explore.pose(t); else poseKnife(knife, t);
      const c = window.__cam ? window.__cam(t) : (this.explore ? this.explore.camera() : rig.eval(t));
      this.lastCam = c;
      const fov = c.fov ?? 20.4;
      const frameH = 2 * c.dist * Math.tan((fov * DEG) / 2);
      const fwd = c.target.clone().sub(c.pos).setY(0).normalize();
      const mood = this.explore ? this.explore.mood(c) : moodAt(window.__moodT ?? t, fruits);
      return {
        mood,
        pos: c.pos, target: c.target, up: V3(0, 1, 0), fov, aperture: c.aperture, focus: c.dist,
        near: Math.max(1.5, c.dist * 0.08), exposure: c.exposure * mood.ex, warm: 0.25,
        shadowCenter: c.target.clone().addScaledVector(fwd, frameH * 0.25),
        shadowRadius: clamp(frameH * 1.25, 16, 380),
        sunDir: mood.sunDir, sunSoft: 0.028, skyStrength: 1.0,
      };
    },
  };
  await step(1.0);
  return world;
}
