// Title state: the ship coasts on a kinematic circular orbit over the dawn terminator while a slow cinematic camera circles it.
// Two engine systems: orbit (order 25, after player flight) and camera (order 40.5, after the camera rig, before the NaN guard at 41).
// It owns the ship pose only while active; on release the ship keeps its orbital velocity and the camera blends into the rig's pose.
import * as THREE from 'three';
import { planetFrame, dirAt, sunwardTangent, circularSpeed, quatFromFwdUp, deg, ORBIT_ALT_FRAC } from './space.js';

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export function createTitle(engine, game) {
  const T = {
    active: false,        // ship + camera override engaged
    camOn: false,         // camera override engaged (stays on during the blend-out)
    blend: 1,             // 0 = title camera, 1 = rig camera
    releasing: false,
    blendDur: 1.8,
    t: 0,                 // title clock (advances with dt)
    theta0: deg(96), alt: 0, tilt: deg(16),   // dawn terminator: warm light grazing the cloud tops, the sun about to clear the limb
    az0: deg(-35), azRate: deg(1.6), dist: 3.2, elev: deg(8), fov: 40, shift: 0.22, drop: 0.12, altFrac: 0.07,
    shipPos: new THREE.Vector3(), shipVel: new THREE.Vector3() /* body-relative (F's ship.vel) */, shipVelUniv: new THREE.Vector3(), shipQuat: new THREE.Quaternion(),
  };
  const f = planetFrame(null, { centerUniv: new THREE.Vector3(), quat: new THREE.Quaternion(), radius: 1 }, 0); // preallocated frame
  const n = new THREE.Vector3(), tg = new THREE.Vector3(), right = new THREE.Vector3(), off = new THREE.Vector3(), look = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), qT = new THREE.Quaternion(), pT = new THREE.Vector3(), zero = new THREE.Vector3(), up = new THREE.Vector3(), bv = new THREE.Vector3();
  const rig = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };

  function shipLength() { const m = engine.player && engine.player.model; return (m && m.length) || 26; }
  function orbitState(time, out) {
    const body = game.home.body;
    planetFrame(engine.world, body, T.tilt, f);                                        // sets f.R - read it AFTER (the first call used a dummy R=1 and teleported the ship into the planet)
    const R = f.R;
    const r = R + T.alt, omega = circularSpeed(body.desc, r) / r;
    const theta = T.theta0 - omega * time;
    dirAt(f, theta, n); sunwardTangent(f, theta, tg);
    out.pos.copy(body.centerUniv).addScaledVector(n, r);
    out.vel.copy(tg).multiplyScalar(omega * r);                                       // F: ship.vel is relative to the reference body
    T.shipVelUniv.copy(out.vel); if (body.velUniv) T.shipVelUniv.add(body.velUniv);   // universe velocity (for teleport)
    quatFromFwdUp(tg, n, out.quat);
  }
  const st = { pos: T.shipPos, vel: T.shipVel, quat: T.shipQuat };

  const orbitSystem = {
    order: 25,
    update(dt) {
      if (!T.active) return;
      T.t += dt;
      orbitState(T.t, st);
      const ship = engine.player && engine.player.ship;
      if (ship) {
        ship.pos.copy(T.shipPos); ship.vel.copy(T.shipVel); ship.quat.copy(T.shipQuat);
        if (ship.angVel) ship.angVel.set(0, 0, 0);
        ship.speed = T.shipVel.length();
      }
    },
  };

  const cameraSystem = {
    order: 40.5,
    update(dt, e) {
      if (!T.camOn) return;
      if (!T.active) T.t += dt;                       // keep the camera path moving while blending out
      // ship pose the camera orbits: the analytic orbit while active, the live ship while blending out
      const ship = e.player && e.player.ship;
      if (!T.active && !ship) { T.camOn = false; return; }
      const sp = T.active ? T.shipPos : ship.pos, sq = T.active ? T.shipQuat : ship.quat;
      up.set(0, 1, 0).applyQuaternion(sq);
      tg.set(0, 0, -1).applyQuaternion(sq);
      right.crossVectors(tg, up).normalize();
      const L = shipLength(), D = T.dist * L, az = T.az0 + T.azRate * T.t, el = T.elev;
      off.copy(right).multiplyScalar(Math.sin(az) * Math.cos(el) * D).addScaledVector(tg, -Math.cos(az) * Math.cos(el) * D).addScaledVector(up, Math.sin(el) * D);
      // aim slightly ahead of / above the ship so the planet limb and the sun sit in frame
      look.copy(tg).multiplyScalar(L * 0.10).addScaledVector(up, L * 0.05);
      bv.copy(look).sub(off);                           // eye -> target, ship-relative (small numbers => no precision issue)
      m4.lookAt(zero, bv, up);                          // Matrix4.lookAt(eye, target, up): camera looks down -Z toward the target
      if (T.shift || T.drop) {                          // frame the ship off-centre (menu column / planet below): move the AIM point, not the eye
        const e = m4.elements;                          // columns: camera right (0..2), camera up (4..6)
        look.x += e[0] * T.shift * D - e[4] * T.drop * D; look.y += e[1] * T.shift * D - e[5] * T.drop * D; look.z += e[2] * T.shift * D - e[6] * T.drop * D;
        bv.copy(look).sub(off); m4.lookAt(zero, bv, up);
      }
      qT.setFromRotationMatrix(m4);
      pT.copy(sp).add(off);
      if (T.blend >= 1) { e.camPos.copy(pT); e.camQuat.copy(qT); e.fov = T.fov; return; }
      if (T.releasing) T.blend = Math.min(1, T.blend + dt / T.blendDur);
      const k = smooth(T.blend);
      rig.pos.copy(e.camPos); rig.quat.copy(e.camQuat); const rigFov = e.fov;
      e.camPos.copy(pT).lerp(rig.pos, k);
      e.camQuat.copy(qT).slerp(rig.quat, k);
      e.fov = T.fov + (rigFov - T.fov) * k;
      if (T.blend >= 1 && T.releasing) { T.camOn = false; T.releasing = false; }
    },
  };

  return {
    T, systems: [orbitSystem, cameraSystem],
    /** Enter the title state at the home planet. `alt`: orbit altitude above the planet (m). */
    /** tuning from ?title=theta0,az0,elev,dist,fov,altFrac,shift,drop (any entry may be empty) */
    tune(a) { if (!a) return; const [th, az, el, di, fo, af, sh, dr] = a; if (th != null) T.theta0 = deg(th); if (az != null) T.az0 = deg(az); if (el != null) T.elev = deg(el); if (di != null) T.dist = di; if (fo != null) T.fov = fo; if (af != null) T.altFrac = af; if (sh != null) T.shift = sh; if (dr != null) T.drop = dr; },
    begin({ alt, theta, immediate = true } = {}) {
      const body = game.home.body, R = (body.desc && body.desc.radius) || body.radius;
      T.alt = alt != null ? alt : T.altFrac * R;
      if (theta != null) T.theta0 = theta;
      T.t = 0; T.active = true; T.camOn = true; T.releasing = false; T.blend = 0;
      orbitState(0, st);
      const p = engine.player;
      if (p && typeof p.teleport === 'function') p.teleport(T.shipPos, T.shipQuat, T.shipVelUniv);
      try { engine.pipeline && engine.pipeline.snap && engine.pipeline.snap(3); } catch (_) { /* optional */ }
      return { pos: T.shipPos, vel: T.shipVel, quat: T.shipQuat };
    },
    /** Leave the title: ship keeps its velocity; the camera blends into the rig (or snaps when immediate). */
    release({ immediate = false } = {}) {
      if (!T.active && !T.camOn) return;
      T.active = false;
      if (immediate) { T.camOn = false; T.blend = 1; T.releasing = false; return; }
      T.releasing = true; T.blend = Math.max(0, Math.min(T.blend, 0.999));
    },
    get active() { return T.active; },
  };
}
