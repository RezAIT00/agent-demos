// The whole chain as one nested world. World units are millimetres of the final watch:
//   watch B (mm) > balance > Earth arm > planet > city (m) > tower > watch A (mm)
// A single render-space transform keeps the camera target at the origin and ten units away,
// so every scale from a screw slot to the solar system renders with full precision.
import * as THREE from 'three';
import { G } from './shaders.js';
import { buildWatch, balanceAt0 } from './watch.js';
import { BODIES } from './orrery.js';
import { CITY_DIR } from './planet.js';
import { escapement, orbit, AMP, DEG } from './kinematics.js';
import { tauAt, kAt, FILM } from './timeline.js';
import { PERIOD } from './train.js';
import { smooth, clamp, lerp } from './util.js';
import { buildTower } from './tower.js';
import { buildCity } from './city.js';

export const PLANET_M = 40000;          // planet radius in metres
export const WATCH_HEIGHT = 27.0;       // watch A above the town square, metres

const T_ROCK = 40 + (-26 - 1 / 30) / 4; // the final balance is released at a turning point
const EARTH_AXIS = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.0, 0.0, -23.44 * DEG));
const UP = new THREE.Vector3(0, 1, 0);

export function rockAmplitude(t) { return AMP * smooth(T_ROCK, T_ROCK + 2.4, t); }

// Orbit offsets of the final orrery: it comes to rest in the first frame's configuration.
function orreryOffsets(tau, tauRest) {
  const o = {};
  for (const k in BODIES) o[k] = orbit(k, tau - tauRest);
  return o;
}

export class World {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.root = new THREE.Group();          // render-space transform lives here
    this.root.matrixAutoUpdate = false;
    this.scene.add(this.root);

    // the final watch (its balance is the orrery)
    this.watchB = buildWatch(3, 2, { dust: true });
    this.watchB.stair.visible = false;
    this.root.add(this.watchB.root);

    // the city frame sits on the planet inside the final orrery's Earth
    const earth = this.watchB.orrery.earth;
    this.cityFrame = new THREE.Group();
    this.cityFrame.position.copy(CITY_DIR);
    this.cityFrame.quaternion.setFromUnitVectors(UP, CITY_DIR);
    this.cityFrame.scale.setScalar(1 / PLANET_M);
    earth.spin.add(this.cityFrame);

    // the first watch stands inside the clock tower
    this.watchA = buildWatch(0, 0, { dust: true });
    this.watchAHolder = new THREE.Group();
    this.watchAHolder.position.set(0, WATCH_HEIGHT, 0);
    this.watchAHolder.scale.setScalar(0.001);
    this.watchAHolder.add(this.watchA.root);
    this.cityFrame.add(this.watchAHolder);

    this.frames = { A: this.watchA.root, C: this.cityFrame, P: earth.root, B: this.watchB.root };
    this.tiers = [];                         // tower, city, ... register here
    this.rest = this.solveEarth();
    this.aimTown(8.0, -38 * DEG);

    this.city = buildCity(1);
    this.cityFrame.add(this.city.root);
    this.city.country.uniforms.uCityRot.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.cityFrame.quaternion));
    for (const w of [this.watchA, this.watchB]) w.orrery.earth.mats.surface.uniforms.uCityRot.value.copy(this.city.country.uniforms.uCityRot.value);
    this.tiers.push({ update: (s) => {
      this.city.root.visible = s.free || (s.t > 4.55 && s.t < 26.5);
      if (this.city.root.visible) this.city.update(s);
    } });

    this.tower = buildTower(1);
    this.cityFrame.add(this.tower.root);
    this.tiers.push({ update: (s) => {
      this.tower.root.visible = s.free || (s.t > 4.55 && s.t < 22.5);
      if (this.tower.root.visible) this.tower.update(s);
    } });
  }

  // Yaw the town about its own vertical so the sun stands where the camera wants it.
  aimTown(t, azimuth) {
    this.pose(t);
    this.scene.updateMatrixWorld(true);
    const s = this.sunLocal();
    this.cityFrame.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(s.x, s.z) - azimuth));
  }

  // sun direction in the town's own axes (y up)
  sunLocal() {
    const q = new THREE.Quaternion();
    this.cityFrame.matrixWorld.decompose(new THREE.Vector3(), q, new THREE.Vector3());
    return this.sunDirection().applyQuaternion(q.invert());
  }

  // Choose the Earth's spin so the town has a late golden sun when we first look out over it.
  solveEarth() {
    const tauRest = tauAt(34.2);
    const sunDirAt = (t) => {
      const a = BODIES.earth.at * DEG - balanceAt0 + orbit('earth', tauAt(t) - tauRest);
      return new THREE.Vector3(-Math.cos(a), -0.06, -Math.sin(a)).normalize();
    };
    const spinAt = (t, s0) => s0 + 2 * Math.PI * ((tauAt(t) - tauAt(FILM)) / PERIOD.planetDay);
    const upAt = (t, s0) => {
      const a = BODIES.earth.at * DEG - balanceAt0 + orbit('earth', tauAt(t) - tauRest);
      const arm = new THREE.Quaternion().setFromAxisAngle(UP, -a);
      const tilt = new THREE.Quaternion().setFromAxisAngle(UP, a).multiply(EARTH_AXIS);
      const spin = new THREE.Quaternion().setFromAxisAngle(UP, spinAt(t, s0));
      return CITY_DIR.clone().applyQuaternion(arm.multiply(tilt).multiply(spin));
    };
    const target = Math.sin(31 * DEG);
    let best = 0, score = 1e9;
    for (let i = 0; i < 3600; i++) {
      const s0 = (i / 3600) * Math.PI * 2;
      const e = upAt(12, s0).dot(sunDirAt(12));
      const e2 = upAt(14, s0).dot(sunDirAt(14));
      if (e2 > e) continue;                       // the sun must be going down
      const sc = Math.abs(e - target);
      if (sc < score) { score = sc; best = s0; }
    }
    return { spin0: best, tauRest };
  }

  // Pose everything for film time t. opts.tau overrides the world clock (explore mode).
  pose(t, opts = {}) {
    const tau = opts.tau ?? tauAt(t);
    const rate = opts.rate ?? kAt(t);
    const stratum = opts.stratum ?? 0.5;
    const { tauRest, spin0 } = this.rest;

    // watch A: real time, in the clockmaker's tower
    const tauA = opts.tau ?? (t < 20 ? t : t - FILM);
    const ea = escapement(tauA);
    this.watchA.update({
      balance: ea.balance, fork: ea.fork, escape: ea.escape,
      orbit: orreryOffsets(tauA, 0), earthSpin: spin0 + 2 * Math.PI * (tauA / PERIOD.planetDay),
      moon: orbit('moon', tauA),
    });

    // watch B: stopped while its balance serves as the orrery, then released
    const amp = opts.rockAmp ?? rockAmplitude(t);
    const tauB = opts.tau ?? (Math.max(t, T_ROCK) - FILM);
    const eb = escapement(tauB, Math.max(amp, 1e-3));
    const balanceB = t < T_ROCK && opts.tau === undefined ? 0 : eb.balance;
    const orbitNow = orreryOffsets(tau, tauRest);
    // bodies that go round faster than the frame rate are shown as their long exposure
    const blurPhase = (name) => {
      const turnsPerFrame = rate / (PERIOD[name] * 60);
      const b = smooth(0.05, 0.16, turnsPerFrame);
      return b > 0 ? b * (stratum - 0.5) * 2 * Math.PI : 0;
    };
    for (const k in BODIES) orbitNow[k] += blurPhase(k);
    const dayTurns = rate / (PERIOD.planetDay * 60);
    const earthBlur = smooth(0.004, 0.05, dayTurns);
    const spinTau = tau - tauAt(FILM);
    this.watchB.update({
      balance: balanceB, fork: eb.fork, escape: eb.escape,
      orbit: orbitNow,
      earthSpin: spin0 + 2 * Math.PI * (spinTau / PERIOD.planetDay) + (earthBlur > 0.99 ? stratum * 2 * Math.PI : 0),
      earthBlur,
      earthAxis: EARTH_AXIS.clone(),
      moon: orbit('moon', tau - tauRest) + blurPhase('moon'),
    });
    // watch A's little Earth sits exactly like the final one
    const wa = this.watchA.orrery;
    wa.earthTilt.quaternion.setFromAxisAngle(UP, BODIES.earth.at * DEG - balanceAt0 + orbit('earth', tauA)).multiply(EARTH_AXIS);

    this.state = { t, tau, rate, tauA, escA: ea, escB: eb, balanceB, amp, stratum, free: opts.tau !== undefined, capped: opts.capped };
    for (const tier of this.tiers) tier.update(this.state);
  }

  // direction toward the citrine sun from the Earth, in world coordinates
  sunDirection() {
    const e = new THREE.Vector3().setFromMatrixPosition(this.watchB.orrery.earth.root.matrixWorld);
    const s = new THREE.Vector3().setFromMatrixPosition(this.watchB.orrery.sun.matrixWorld);
    return s.sub(e).normalize();
  }
}
