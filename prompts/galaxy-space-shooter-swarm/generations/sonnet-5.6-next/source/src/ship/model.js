// WP-E ShipModel: turns a generated kit into meshes + materials and implements the runtime API of contract 4.5.
import * as THREE from 'three';
import { getHullTextures } from './textures.js';
import {
  makeUniforms, makeHullMaterial, makeGreebleMaterial, makeInteriorMaterial, makeStripMaterial, makeGlassMaterial, makePlasmaMaterial,
  buildPlasmaGeometry, makeShellShieldMaterial, buildNavGeometry, makeNavMaterial, JETS,
} from './materials.js';
import { mergeList } from './loft.js';
import { getShipEnvironment, makeShipEnvironment, ENV_SUN } from './env.js';

const V3 = THREE.Vector3;
const GEO_CACHE = new Map();
const hash01 = (x) => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** RCS thruster layout (ship-local). Empty for kits flagged noRcs. */
export function rcsDefs(kit) {
  if (kit.noRcs) return [];
  if (kit.rcs) return kit.rcs;
  const k = kit.k, L = kit.L, tx = kit.wingTipX, defs = [];
  const add = (p, d) => defs.push({ pos: p, dir: d });
  const nz = -L * 0.36, tz = L * 0.4;
  add([0, 0.46 * k, nz], [0, 1, 0]); add([0, -0.4 * k, nz], [0, -1, 0]); add([0.95 * k, 0, nz], [1, 0, 0]); add([-0.95 * k, 0, nz], [-1, 0, 0]);
  add([0, 1.2 * k, tz], [0, 1, 0]); add([0, -1.0 * k, tz], [0, -1, 0]); add([2.2 * k, 0.2 * k, tz], [1, 0, 0]); add([-2.2 * k, 0.2 * k, tz], [-1, 0, 0]);
  add([tx * 0.97, 0.15 * k, 2.6 * k], [0, 1, 0]); add([tx * 0.97, -0.4 * k, 2.6 * k], [0, -1, 0]); add([-tx * 0.97, 0.15 * k, 2.6 * k], [0, 1, 0]); add([-tx * 0.97, -0.4 * k, 2.6 * k], [0, -1, 0]);
  return defs;
}

/** kit -> merged geometries (cached per key; shared between models) */
function bakeGeos(kit, key) {
  let c = GEO_CACHE.get(key);
  if (c) return c;
  c = {
    hull: mergeList(kit.hull), metal: mergeList(kit.metal), cock: mergeList(kit.cock), glass: mergeList(kit.glass), strips: mergeList(kit.strips),
    plasma: buildPlasmaGeometry(kit.jets.concat(rcsDefs(kit).map((d, i) => ({ pos: d.pos, dir: d.dir, radius: 0.17 * Math.max(0.4, kit.k), length: 2.2 * Math.max(0.4, kit.k), idx: 8 + i, kind: 1, segs: [8, 4] }))).concat((kit.vents || []).map((v, i) => ({ pos: v.pos, dir: v.dir, radius: v.radius, length: v.length, idx: (kit.noRcs ? 8 : 20) + i, kind: 1, segs: [8, 4] }))), kit.plasmaSegs), nav: buildNavGeometry(kit.nav), gearParts: kit.gear ? kit.gear.map((g) => ({ ...g, geo: mergeList(g.geos) })) : [],
    rings: (kit.rings || []).map((r) => ({ metal: mergeList(r.metal), strips: mergeList(r.strips), speed: r.speed })),
  };
  GEO_CACHE.set(key, c);
  return c;
}

export class ShipModel {
  constructor(kit, key, opts = {}) {
    this.kit = kit;
    this.tier = kit.tier;
    this.length = kit.L;
    this.radius = kit.radius;
    this.hardpoints = kit.hardpoints;
    this.engines = kit.engines;
    this.cockpitEye = kit.cockpitEye;
    this.chaseOffset = kit.chaseOffset;
    this.gearHeight = kit.gearHeight;
    this.hostile = !!opts.hostile;
    this.group = new THREE.Group();
    this.group.name = 'ShipModel';
    this.U = makeUniforms();
    const U = this.U;
    const tex = getHullTextures();
    const geos = (this._geos = bakeGeos(kit, key));
    const emissiveHex = new THREE.Color().setRGB(kit.accent[0], kit.accent[1], kit.accent[2]);
    this._mats = [];
    const mk = (m) => { this._mats.push(m); return m; };
    const hullTint = opts.hullColor ?? 0xffffff;
    this.hullMat = mk(makeHullMaterial(tex, U, { emissive: emissiveHex, emissiveIntensity: opts.emissiveIntensity ?? 10, color: hullTint, clearcoat: opts.clearcoat ?? 0.85, envMapIntensity: 0.85 }));
    this.metalMat = mk(makeHullMaterial(tex, U, { emissive: emissiveHex, emissiveIntensity: 5, color: opts.metalColor ?? 0xffffff, metal: true, roughness: 0.4, clearcoat: 0 }));
    const add = (geo, mat, name, order = 0) => {
      if (!geo) return null;
      const m = new THREE.Mesh(geo, mat); m.name = name; if (order) m.renderOrder = order;
      this.group.add(m); return m;
    };
    this.hullMesh = add(geos.hull, this.hullMat, 'hull');
    this.metalMesh = add(geos.metal, this.metalMat, 'metal');
    this.cockMat = mk(makeInteriorMaterial(tex, U, { emissive: emissiveHex }));
    this.cockMesh = add(geos.cock, this.cockMat, 'cockpit');
    this.stripMat = mk(makeStripMaterial(U));
    this.stripMesh = add(geos.strips, this.stripMat, 'strips');
    // instanced greebles
    if (kit.boxes.length) {
      this.greebleMat = mk(makeGreebleMaterial(U)); if (opts.hullColor != null) this.greebleMat.color.setHex(opts.hullColor);
      const box = (GEO_CACHE.get('unitbox') || (GEO_CACHE.set('unitbox', new THREE.BoxGeometry(1, 1, 1)), GEO_CACHE.get('unitbox')));
      const im = new THREE.InstancedMesh(box, this.greebleMat, kit.boxes.length);
      const m4 = new THREE.Matrix4(), c = new THREE.Color();
      kit.boxes.forEach((b, i) => { m4.compose(b.p, b.q, b.s); im.setMatrixAt(i, m4); im.setColorAt(i, c.setRGB(b.c[0], b.c[1], b.c[2])); });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.name = 'greebles';
      this.group.add(im); this.greebleMesh = im;
    }
    this.glassMat = mk(makeGlassMaterial({ tint: opts.glassTint ?? 0x0a2c48 }));
    this.glassMesh = add(geos.glass, this.glassMat, 'canopy', 10);
    // plasma / rcs / glow
    this.plasmaMat = mk(makePlasmaMaterial(U, kit.info.plasma));
    this.plasmaMesh = add(geos.plasma, this.plasmaMat, 'plasma', 12);
    this.navMat = mk(makeNavMaterial(U));
    this.navMesh = add(geos.nav, this.navMat, 'nav', 13);
    // landing gear (hidden when stowed) + spinning energy rings
    this.legs = [];
    for (const g of geos.gearParts) {
      const grp = new THREE.Group(); grp.position.set(...g.pivot); grp.name = 'gear_' + g.name;
      const mesh = new THREE.Mesh(g.geo, this.metalMat); grp.add(mesh); grp.visible = false;
      this.group.add(grp); this.legs.push(grp);
    }
    this.ringGroups = [];
    for (const r of geos.rings) {
      const grp = new THREE.Group(); grp.userData.speed = r.speed;
      if (r.metal) grp.add(new THREE.Mesh(r.metal, this.metalMat));
      if (r.strips) grp.add(new THREE.Mesh(r.strips, this.stripMat));
      this.group.add(grp); this.ringGroups.push(grp);
    }
    // magnetic stabilisers (T4/T5): pivoting blades, folded back at rest, unfold on boost
    this.stabs = []; this.stab = 0;
    for (const s of (kit.stabs || [])) {
      const grp = new THREE.Group(); grp.position.set(...s.pivot); grp.userData.side = s.side; grp.rotation.y = -s.side * 0.5; grp.name = 'stabiliser';
      const mesh = new THREE.Mesh(s.geo, this.hullMat); mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
      this.group.add(grp); this.stabs.push(grp);
    }
    // shield (created lazily on first setShield(>0) / hitShield)
    this.shieldMesh = null; this.shieldGeo = null; this.shieldMat = null;
    // shadow flags (only matter if the renderer + sun light have shadows enabled, see REQUESTS in the WP-E report)
    for (const m of [this.hullMesh, this.metalMesh, this.cockMesh, this.greebleMesh]) if (m) { m.castShadow = true; m.receiveShadow = true; }
    for (const g of this.legs) g.children.forEach((c) => { c.castShadow = true; c.receiveShadow = true; });
    for (const g of this.ringGroups) g.children.forEach((c) => { if (c.material === this.metalMat) { c.castShadow = true; c.receiveShadow = true; } });
    this.shieldHits = []; for (let i = 0; i < 6; i++) this.shieldHits.push({ age: 9, s: 0 });
    this._hitIdx = 0;

    // state
    this.t = 0; this.throttle = 0; this.tThrottle = 0; this.boost = 0; this.tBoost = false; this.shield = 1; this.damage = 0; this.gear = 0; this.tGear = 0; this.lights = 1; this.tLights = 1;
    this._prevQ = new THREE.Quaternion(); this._dq = new THREE.Quaternion(); this._hasPrev = false; this._omega = new V3(); this._alpha = new V3(); this._manual = null;
    this._envQ = new THREE.Quaternion(); this._envE = new THREE.Euler(); this._sunLocal = new V3();
    this._shipUniv = new V3(); this._bd = new V3(); this._bInv = new THREE.Quaternion(); this._bTimer = 0; this._bK = 0; this._bDirU = new V3(0, -1, 0);
    this._setupRCS();
    this._applyEnv();
    U.uEngZ.value = kit.L * 0.5;
    U.uEngCol.value.setRGB(...kit.info.plasma.mid);
    U.uRimCol.value.setRGB(kit.accent[0], kit.accent[1], kit.accent[2]); U.uRim.value = this.hostile ? 1.0 : 0.85;
    U.uScaleK.value = 26 / Math.max(1, kit.L); this._flash = 0;
    this.dying = 0; this._ventBase = kit.noRcs ? 8 : 20; this._nVents = Math.min((kit.vents || []).length, kit.noRcs ? 16 : 4);
    if (this.hostile) { U.uBright.value = 2.7; this.plasmaMat.uniforms.uIntensity.value = 1.9; }
    this._applyPlasmaJets();
  }

  _applyEnv() {
    const env = getShipEnvironment();
    if (!env) return;
    for (const m of this._mats) if (m.isMeshStandardMaterial) { m.envMap = env; m.needsUpdate = true; }
    this._envApplied = true;
  }

  _setupRCS() {
    const defs = rcsDefs(this.kit);
    this.rcs = defs.map((d, i) => {
      const r = new V3(...d.pos), thr = new V3(...d.dir).multiplyScalar(-1);
      const tau = new V3().crossVectors(r, thr);
      const l = tau.length();
      return { idx: 8 + i, thrust: thr, tau: l > 1e-4 ? tau.multiplyScalar(1 / l) : tau, k: 0 };
    });
  }

  _applyPlasmaJets() { const u = this.plasmaMat.uniforms; this._jet = new Float32Array(24); this._jv = [u.uJ0.value, u.uJ1.value, u.uJ2.value, u.uJ3.value, u.uJ4.value, u.uJ5.value]; }

  // ---------------------------------------------------------------- contract API
  setThrottle(v) { this.tThrottle = Math.max(0, Math.min(1, v)); }
  setBoost(b) { this.tBoost = !!b; }
  setGear(v) { this.tGear = Math.max(0, Math.min(1, v)); }
  /** Shield shell = the ship's own hull geometry inflated a few cm along normals; created on the first hit, drawn ONLY while a 0.6 s ripple is alive. */
  _ensureShield() {
    if (this.shieldMesh) return;
    const kit = this.kit;
    this.shieldMat = makeShellShieldMaterial(kit.info.shield, this.hostile ? [1.0, 0.75, 0.6] : [0.9, 1.0, 1.6], kit.L); this._mats.push(this.shieldMat);
    { const u = this.shieldMat.uniforms; this._hv = [u.uH0.value, u.uH1.value, u.uH2.value, u.uH3.value, u.uH4.value, u.uH5.value]; this._hs = new Float32Array(6); }
    this.shieldMesh = new THREE.Mesh(this._geos.hull, this.shieldMat); this.shieldMesh.renderOrder = 14; this.shieldMesh.visible = false; this.shieldMesh.name = 'shield';
    this.group.add(this.shieldMesh);
  }
  /** 0..1 shield strength: scales the hit ripple. 0 => hits show nothing and the shell is never drawn. */
  setShield(v) { this.shield = Math.max(0, Math.min(1, v)); }
  /** dirLocal: ship-local direction from the ship centre toward the impact. The ripple starts at the hull point furthest along that direction. */
  hitShield(dirLocal, strength = 1) {
    if (this.shield <= 0.001) return;
    this._ensureShield();
    const pos = this._geos.hull.attributes.position.array, n = pos.length;
    let dx = dirLocal.x, dy = dirLocal.y, dz = dirLocal.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    let best = -1e30, bi = 0;
    for (let i = 0; i < n; i += 3) { const sc = pos[i] * dx + pos[i + 1] * dy + pos[i + 2] * dz; if (sc > best) { best = sc; bi = i; } }
    const h = this.shieldHits[this._hitIdx]; this._hitIdx = (this._hitIdx + 1) % 6;
    h.age = 0; h.s = Math.max(0.25, Math.min(1.6, strength));
    h.p = (h.p || new V3()).set(pos[bi], pos[bi + 1], pos[bi + 2]);
    this.shieldMesh.visible = true;
  }
  /** 0..1 hull damage: scorching + glowing cracks, sparks (>0.25) and venting jets (>0.3). 0 also clears the dying state (model pooling). */
  setDamage(v) { const nv = Math.max(0, Math.min(1, v)); if (nv > this.damage + 0.01) this._flash = 1; this.damage = nv; if (this.damage <= 0.001) this.dying = 0; this.U.uDamage.value = Math.max(this.damage, this.dying * 0.9); this.U.uDying.value = this.dying; }
  /** Death throes 0..1 (call every frame before the explosion): lights and engines flicker out, cracks glow white-hot, every vent and spark fires. */
  setDying(t) { this.dying = Math.max(0, Math.min(1, t)); this.U.uDamage.value = Math.max(this.damage, this.dying * 0.9); this.U.uDying.value = this.dying; }
  setLights(b) { this.tLights = b ? 1 : 0; }
  /** Optional: drive RCS explicitly. rot = desired angular accel (rad/s^2, ship axes), lin = desired linear accel dir (ship axes), both ~unit scale. */
  setManeuver(rx = 0, ry = 0, rz = 0, lx = 0, ly = 0, lz = 0) {
    const m = this._man || (this._man = new Float32Array(6));
    m[0] = rx; m[1] = ry; m[2] = rz; m[3] = lx; m[4] = ly; m[5] = lz;
    this._manualOn = !!(rx || ry || rz || lx || ly || lz);
  }
  /** Hide canopy glass + frame in first-person view. */
  setCockpitView(on) { if (this.glassMesh) this.glassMesh.visible = !on; }

  update(dt, engine) {
    const U = this.U;
    this.t += dt; U.uTime.value = this.t;
    const kt = 1 - Math.exp(-dt * 7);
    this.throttle += (this.tThrottle - this.throttle) * kt;
    this.boost += ((this.tBoost ? 1 : 0) - this.boost) * (1 - Math.exp(-dt * 4));
    this.gear += Math.max(-dt * 0.6, Math.min(dt * 0.6, this.tGear - this.gear));
    { const g = this.gear, e = g * g * (3 - 2 * g);
      for (let i = 0; i < this.legs.length; i++) { const leg = this.legs[i]; leg.visible = g > 0.01; leg.rotation.x = -(1 - e) * Math.PI * 0.5; leg.scale.y = 0.5 + 0.5 * e; } }
    for (let i = 0; i < this.ringGroups.length; i++) { const rg = this.ringGroups[i]; rg.rotation.z += rg.userData.speed * dt; }
    if (this.stabs.length) { this.stab += ((this.tBoost ? 1 : 0) - this.stab) * (1 - Math.exp(-dt * 4.5)); for (let i = 0; i < this.stabs.length; i++) { const sg = this.stabs[i]; sg.rotation.y = -sg.userData.side * 0.5 * (1 - this.stab); } }
    this.lights += (this.tLights - this.lights) * (1 - Math.exp(-dt * 10));
    U.uLights.value = this.lights * (1 - this.dying * 0.9 * (hash01(Math.floor(this.t * 13)) > 0.55 ? 1 : 0));
    U.uDamage.value = Math.max(this.damage, this.dying * 0.9); U.uDying.value = this.dying;
    this._flash *= Math.exp(-dt * 9); U.uHitFlash.value = this._flash;
    const jet = this._jet;
    const base = 0.1 + 0.9 * this.throttle;
    for (let i = 0; i < this.kit.jets.length; i++) jet[this.kit.jets[i].idx] = base * (1 + 0.25 * this.boost) * (1 - this.dying * 0.85 * (hash01(this.t * 9 + i * 3.7) > 0.5 ? 1 : 0));
    this.plasmaMat.uniforms.uBoost.value = this.boost;
    U.uEngine.value = (0.06 + 0.5 * this.throttle) * (1 + 1.2 * this.boost) * 0.6 * this.lights;
    // RCS
    let ax = 0, ay = 0, az = 0, lx = 0, ly = 0, lz = 0;
    if (this._manualOn) { const mm = this._man; ax = mm[0]; ay = mm[1]; az = mm[2]; lx = mm[3]; ly = mm[4]; lz = mm[5]; }
    else if (dt > 1e-5) {
      const q = this.group.quaternion;
      if (this._hasPrev) {
        this._dq.copy(this._prevQ).invert().multiply(q);
        if (this._dq.w < 0) { this._dq.x *= -1; this._dq.y *= -1; this._dq.z *= -1; this._dq.w *= -1; }
        const w = Math.min(1, this._dq.w), ang = 2 * Math.acos(w), s = Math.sqrt(Math.max(0, 1 - w * w));
        if (ang < 0.6 && s > 1e-5) {
          const om = ang / dt / s;
          const ox = this._dq.x * om, oy = this._dq.y * om, oz = this._dq.z * om;
          const kf = 1 - Math.exp(-dt * 14);
          this._alpha.x += ((ox - this._omega.x) / dt - this._alpha.x) * kf; this._alpha.y += ((oy - this._omega.y) / dt - this._alpha.y) * kf; this._alpha.z += ((oz - this._omega.z) / dt - this._alpha.z) * kf;
          this._omega.set(ox, oy, oz);
        } else { this._alpha.multiplyScalar(0.8); this._omega.multiplyScalar(0.8); }
      }
      this._prevQ.copy(q); this._hasPrev = true;
      ax = this._alpha.x; ay = this._alpha.y; az = this._alpha.z;
    }
    for (let i = 0; i < this.rcs.length; i++) {
      const r = this.rcs[i];
      const v = (ax * r.tau.x + ay * r.tau.y + az * r.tau.z) / 2.2 + (lx * r.thrust.x + ly * r.thrust.y + lz * r.thrust.z);
      const target = Math.max(0, Math.min(1, v));
      r.k += (target - r.k) * (1 - Math.exp(-dt * 25));
      jet[r.idx] = r.k < 0.02 ? 0 : r.k;
    }
    { // damage vents: hot gas / fire jetting out of the hull
      const dm = Math.max(this.damage, this.dying * 0.9), vb = Math.max(0, Math.min(1, (dm - 0.3) / 0.5)) + this.dying * 0.5;
      for (let i = 0; i < this._nVents; i++) {
        let kv = 0;
        if (vb > 0.02) { const fl = 0.45 + 0.55 * hash01(this.t * 7.3 + i * 3.1), burst = hash01(Math.floor(this.t * 3) + i * 1.7) > 0.8 ? 1 : 0.62; kv = Math.min(1.2, vb) * fl * burst; }
        jet[this._ventBase + i] = kv;
      }
    }
    { const jv = this._jv; for (let b = 0; b < 6; b++) jv[b].set(jet[b * 4], jet[b * 4 + 1], jet[b * 4 + 2], jet[b * 4 + 3]); }
    // shield
    if (this.shieldMesh) {
      const su = this.shieldMat.uniforms, hv = this._hv, hs = this._hs;
      su.uTime.value = this.t; su.uLevel.value = this.shield;
      let anyHit = false;
      for (let i = 0; i < 6; i++) {
        const h = this.shieldHits[i];
        h.age += dt;
        const v = hv[i];
        if (h.age < 0.6 && h.p) { v.set(h.p.x, h.p.y, h.p.z, h.age); hs[i] = h.s; anyHit = true; } else { v.w = 9; hs[i] = 0; }
      }
      su.uHS0.value.set(hs[0], hs[1], hs[2], hs[3]); su.uHS1.value.set(hs[4], hs[5]);
      this.shieldMesh.visible = anyHit && this.shield > 0.001;
    }
    // planet bounce: fill the belly with the light of the world below (player ship only; the body lookup runs ~7x/s)
    if (!this.hostile && engine && engine.world && engine.world.nearestBody) {
      this._bTimer -= dt;
      if (this._bTimer <= 0) {
        this._bTimer = 0.14;
        this._shipUniv.copy(this.group.position).add(engine.origin);
        const nb = engine.world.nearestBody(this._shipUniv);
        if (nb && nb.body && nb.body.centerUniv) {
          this._bDirU.copy(nb.body.centerUniv).sub(this._shipUniv).normalize();
          const r = nb.body.radius || 1e6, alt = Math.max(0, nb.altitude != null ? nb.altitude : (nb.dist || 0) - r);
          const near = Math.max(0, Math.min(1, 1.5 - alt / (2.2 * r)));
          const sun = engine.sunDirUniv ? Math.max(0, Math.min(1, 0.3 - this._bDirU.dot(engine.sunDirUniv))) : 0.5; // planet below is lit when the sun is behind us
          this._bK = near * (0.25 + 0.75 * Math.min(1, sun * 1.6));
        } else this._bK = 0;
      }
      this._bInv.copy(engine.camQuat).invert();
      this._bd.copy(this._bDirU).applyQuaternion(this._bInv);
      U.uBounceDir.value.copy(this._bd);
      U.uBounceCol.value.setRGB(0.34 * this._bK, 0.46 * this._bK, 0.74 * this._bK);
    }
    // make sure the PMREM environment exists (self-sufficient if nobody called makeShipEnvironment), then align its key light with the real sun
    if (engine && engine.renderer && !getShipEnvironment()) makeShipEnvironment(engine.renderer);
    if (engine && engine.sunDirUniv && getShipEnvironment()) {
      if (!this._envApplied) this._applyEnv();
      this._envQ.setFromUnitVectors(ENV_SUN, engine.sunDirUniv);
      this._envE.setFromQuaternion(this._envQ);
      if (!this._std || this._stdN !== this._mats.length) { this._std = this._mats.filter((mt) => mt.isMeshStandardMaterial); this._stdN = this._mats.length; }
      for (let i = 0; i < this._std.length; i++) this._std[i].envMapRotation.copy(this._envE);
    }
  }

  dispose() {
    for (const m of this._mats) m.dispose();
    if (this.shieldGeo) this.shieldGeo.dispose();
    if (this.greebleMesh) this.greebleMesh.dispose();
    this.group.removeFromParent();
  }
}
