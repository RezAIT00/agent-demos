// ============================================================================
// The stage: everything that exists, and how it is posed at a moment in time.
// ============================================================================
class Stage {
  constructor(renderer, pipeline) {
    this.r = renderer;
    this.p = pipeline;
    this.scene = new THREE.Scene();        // G-buffer scene
    this.root = new THREE.Group();         // floating origin (explore mode)
    this.scene.add(this.root);
    this.record = new THREE.Group();       // everything that turns
    this.record.matrixAutoUpdate = false;
    this.fixed = new THREE.Group();        // stylus, arm, room
    this.root.add(this.record, this.fixed);
    this.lightScene = new THREE.Scene();
    this.lightRoot = new THREE.Group();
    this.lightScene.add(this.lightRoot);
    this.fwdScene = new THREE.Scene();
    this.fwdRoot = new THREE.Group();
    this.fwdScene.add(this.fwdRoot);
    this.meshes = [];
    this.casters = new Set();
    this.world = {
      gScene: this.scene, gMeshes: this.meshes, casters: this.casters,
      lightScene: this.lightScene, lightMats: [], fwdScene: this.fwdScene, fwdMats: [],
      roomCenter: new THREE.Vector3(), roomRadius: 800000,
    };
    this.lightRec = new THREE.Group();     // lights and glows that ride the record
    this.lightRec.matrixAutoUpdate = false;
    this.lightRoot.add(this.lightRec);
    this.fwdRec = new THREE.Group();
    this.fwdRec.matrixAutoUpdate = false;
    this.fwdRoot.add(this.fwdRec);
    this.scatters = [];
    this.lightScatters = [];
    this.glowMat = null;
    this._frustum = new THREE.Frustum();
    this._pm = new THREE.Matrix4();
    this._camRec = new THREE.Vector3();
    this.parts = [];                       // { update(t, cam, info) }
    this.recordAngleOverride = null;
  }

  add(mesh, group, { cast = false } = {}) {
    group.add(mesh);
    this.meshes.push(mesh);
    if (cast) this.casters.add(mesh);
    return mesh;
  }

  async build(step) {
    const lampPos = (() => {
      const r = new THREE.Vector3(Math.cos(0.7575), 0, Math.sin(0.7575)), f = new THREE.Vector3(-r.z, 0, r.x);
      return World.spindle.clone().addScaledVector(r, -700000).addScaledVector(f, 106000).setY(190000);
    })();
    this.lampPos = lampPos;
    SHARED.uLamp.value.copy(lampPos);
    this.world.roomCenter.copy(World.spindle).setY(-20000);

    await step('pressing the vinyl');
    // true groove geometry wherever the camera comes close
    const path = [];
    for (let t = 0; t <= 44; t += 0.25) {
      const p = Cam.pose(t).pos.clone().applyMatrix4(World.recordMatrix(t).invert());
      const a = Math.atan2(p.x, p.z + World.r0);
      path.push({ s: a * World.r0, c: Math.hypot(p.x, p.z + World.r0) - World.r0, y: p.y });
    }
    const region = { s0: -3840, s1: 7680, j0: World.jMin, j1: 15 };
    this.region = region;
    const dist = (s0, s1, cLo, cHi) => {
      let d = 1e12;
      for (const q of path) {
        const ds = Math.max(0, s0 - q.s, q.s - s1), dc = Math.max(0, cLo - q.c, q.c - cHi);
        d = Math.min(d, Math.hypot(ds, dc, Math.max(0, q.y)));
      }
      return d;
    };
    const vinyl = [];
    const turnSets = [[region.j0, 3], [4, 8], [9, region.j1]];
    for (let s0 = region.s0; s0 < region.s1; s0 += Surface.SEG) {
      for (const [ja, jb] of turnSets) {
        const cHi = World.R(ja - 1, 0) - World.r0, cLo = World.R(jb, 0) - World.r0;
        const d = dist(s0, s0 + Surface.SEG, cLo, cHi);
        const step_ = d < 240 ? 1.0 : d < 800 ? 3.0 : d < 2400 ? 6.0 : 14.0;
        const m = Surface.buildSegment(s0, s0 + Surface.SEG, step_, ja, jb);
        this.add(m, this.record, { cast: d < 1500 });
        vinyl.push(m);
      }
      await step();
    }
    this.vinyl = vinyl;

    await step('printing the label');
    const wiggleRange = [region.s0 - 6000, region.s1 + 9000];
    this.disc = Surface.buildDisc({
      pipeline: this.p, region, wiggleRange,
      wiggle: Surface.wiggleTexture(...wiggleRange),
      band: Surface.bandTexture(World.data.env),
      label: Art.label(),
    });
    this.add(this.disc.mesh, this.record);

    for (const mod of MODULES) { await step(mod.name); mod.build(this); }

    await step('lighting the lamp');
    this.p.captureSky();
    this.update(0, null, null, { sample: 0, seed: 0 });
    this.p.captureEnv(this.world, new THREE.Vector3(0, 60000, 0), 256);
  }

  // How the world is lit and graded at film time t. The live page's explore mode
  // asks for the look that belongs to its viewing distance instead.
  filmLook(t) {
    return {
      roomMix: U.smooth(43.5, 47.5, t),
      fog: 1 - U.smooth(45, 50, t),
      veil: 1 - U.smooth(44.5, 52.0, t),
      high: 1 - U.smooth(41.2, 43.6, t),                 // the cartridge comes out of the dark
      exposure: U.lerp(1.25, 1.0, U.smooth(46, 54, t)),
      roomRadius: U.lerp(260000, 800000, U.smooth(50, 56, t)),
      // as time accelerates the lanterns smear into lines of light; from altitude
      // (3-18 s) they are lifted a little so the whole city glitters
      glowGain: 1 + 1.3 * U.smooth(4.0, 9.0, t) * (1 - U.smooth(15.5, 18.5, t)) + 5.5 * U.smooth(41.0, 45.5, t) * (1 - U.smooth(49.0, 53.0, t)) - 0.55 * U.smooth(52.0, 56.0, t),
      // threads of lantern light while time runs fast; a faint sheen once the room is back
      cityGlow: 1 + 0.9 * U.smooth(4.0, 9.0, t) * (1 - U.smooth(15.5, 18.5, t)) + 3.4 * U.smooth(41.5, 44.5, t) * (1 - U.smooth(48.0, 53.0, t)) - 0.4 * U.smooth(53.0, 57.0, t),
      ambient: 1 + 1.1 * U.smooth(42.5, 45.0, t) * (1 - U.smooth(49.5, 53.0, t)),      // a soft fill on the cartridge
      trails: 1.35 * U.smooth(41.6, 44.2, t) * (1 - 0.82 * U.smooth(47.0, 50.5, t)) * (1 - U.smooth(51.0, 54.0, t)),
      motes: 1 - U.smooth(44.0, 50.0, t),
      bloom: U.lerp(0.075, 0.11, U.smooth(45, 52, t)),
    };
  }

  // choose level of detail and cull everything that comes in numbers
  cull(t, cam, info) {
    const inv = this._pm.copy(this.record.matrix).invert();
    this._camRec.copy(cam.position).sub(this.root.position).applyMatrix4(inv);
    const m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      .multiply(new THREE.Matrix4().makeTranslation(this.root.position.x, this.root.position.y, this.root.position.z))
      .multiply(this.record.matrix);
    const f = this._frustum.setFromProjectionMatrix(m);
    f.planes[4].copy(f.planes[0]);          // side planes only: depth is reversed
    f.planes[5].copy(f.planes[1]);
    // how far the record turns under the camera while the shutter is open
    const slack = Math.min(4000, info.spin * 2 * (1 - info.ride) * World.r0);
    for (const s of this.scatters) s.update(this._camRec, f, info.lodScale ?? 1, slack);
    for (const s of this.lightScatters) s.update(this._camRec, f, info.lodScale ?? 1, slack + 30);
  }

  // info may override: theta (record angle), g (groove time at the needle),
  // rate (record speed / 33 1/3), spin (rad per 1/120 s), ride (camera rides the
  // record), look, rainT.
  update(t, cam, pose, info) {
    const theta = info.theta ?? World.recordAngle(t);
    const g = info.g ?? TM.g(t);
    const rate = info.rate ?? TM.rate(t);
    const spin = info.spin ?? Math.abs(World.recordAngle(t + 1 / 240) - World.recordAngle(t - 1 / 240));
    const ride = info.ride ?? Cam.recWeight(t);
    const look = info.look ?? this.filmLook(t);
    const i = { ...info, theta, g, rate, spin, ride, look, rainT: info.rainT ?? 4 + g };
    this.look = look;
    World.recordMatrix(t, this.record.matrix, theta);
    this.record.matrixWorldNeedsUpdate = true;
    SHARED.uTime.value = t;
    this.disc.uniforms.uRot.value.setFromMatrix4(this.record.matrix);
    this.disc.uniforms.uCityGlow.value = look.cityGlow;
    this.disc.uniforms.uBlur.value = spin;
    this.lightRec.matrix.copy(this.record.matrix);
    this.fwdRec.matrix.copy(this.record.matrix);
    this.lightRec.matrixWorldNeedsUpdate = this.fwdRec.matrixWorldNeedsUpdate = true;
    for (const part of this.parts) part.update(t, cam, i, rate);
    if (cam) {
      if (i.sample === 0) this.cull(t, cam, i);
      if (this.glowMat) {
        const u = this.glowMat.uniforms;
        u.uPix.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / this.p.size.y;
        u.uSpindle.value.copy(World.spindle).add(this.root.position);
        u.uBlur.value = (spin * 2 * (1 - ride) * 2) / Math.max(1, i.samples || 1);
        u.uFarFade.value = 1;
        u.uGain.value = look.glowGain;
      }
    }

    // the stylus presses its dimple into the walls
    const n = World.needleAtG(g);
    SHARED.uContact.value.set(n.s, n.radius - World.r0 + n.u, n.y - K.ST_R / Math.SQRT2, rate < 0.02 ? 1 : 0);

    this.p.u.fog.value.z = look.fog;
    this.p.u.veil.value = look.veil;
    this.p.u.high.value = look.high;
    this.p.u.exposure.value = look.exposure;
    this.p.u.ambient.value = look.ambient;
    const py = pose ? Math.max(0, pose.pos.y) : 0;
    return {
      seed: i.seed,
      cityShadows: look.roomMix < 0.999,
      roomShadows: look.roomMix > 0.001,
      shadowMode: look.roomMix,
      shadowStart: py > 20 ? py * 0.7 : 0,
      aoAmount: 1,
      roomCenter: this.world.roomCenter,
      roomRadius: look.roomRadius,
      roomSoft: 0.0045,
    };
  }
}
