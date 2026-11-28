// WP-F3 automatic cinematographer for the dogfight.   player.camera.shot('dogfight', { seed, cutEvery:[2.2,4.0], ... })   (or cine.dogfight(opts))
// While engine.combat.demoPilot (or a human) flies the player, it picks and cuts between deterministic angles from LIVE combat state:
//   chase (behind/above) | wing (beside the ship, looking along the bolts) | enemyPOV (over the shoulder of the targeted enemy, looking at the player) |
//   flythrough (camera placed ahead on the flight path, ship screams past) | establishing (wide, planet / cruiser as backdrop) |
//   kill (hard cut on 'enemy:destroyed': medium shot of the explosion, player ship passing through frame, FOV punch + short deterministic shake).
// Rules: player + current target (+ the explosion) are kept in frame (aim built from them + FOV fitting that never sacrifices the player for a far target);
// the camera never enters a ship or a planet; shot changes are smooth cross-blends (no jumps), only kills hard-cut; FOV breathes with speed.
// Deterministic: Rng(seed) + rig time only (no wall clock).
// Slow-motion hook: rig.slowmo (0.25..1, default 1) drops to opts.slowmo for opts.slowDur s of FILM time after a kill; the capture hook may scale its per-frame dt by it.
// State for debugging / HUD:  rig.director = { shot, t, cuts, kills, blend }.
import * as THREE from 'three';
import { clamp, damp, smooth, sat } from './player.js';
import { Rng, hash32, mulberry32 } from '../core/rng.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, TAU = Math.PI * 2, RAD = 180 / Math.PI;
const _m = new THREE.Matrix4(), _zero = new V3(), _qe = new THREE.Euler(), _qs = new Q4(), _qi = new Q4();
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _g = new V3();
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (x) => x * x * (3 - 2 * x);

const DEFAULTS = {
  seed: 1, cutEvery: [2.2, 4.0], killDur: 1.7, blendT: 0.7, slowmo: 0.3, slowDur: 0.4, minKillGap: 0.7, killRange: 2000,
  shots: ['chase', 'wing', 'enemyPOV', 'flythrough', 'establishing'], handheld: { amp: 0.15, freq: 0.9 }, fovSpeedKick: 6, fovMin: 30, fovMax: 78, margin: 0.14, targetFovCap: 62,
};

export function dogfight(o = {}) {
  const cfg = { ...DEFAULTS, ...o, handheld: o.handheld === undefined ? DEFAULTS.handheld : o.handheld };
  const rng = new Rng(hash32(cfg.seed >>> 0, 'dogfight'));
  const hh = mulberry32(hash32(cfg.seed >>> 0, 'handheld')), ph = Array.from({ length: 6 }, () => hh() * TAU);
  const S = {
    t0: null, init: false, cur: null, prev: null, blend: 1, cuts: 0, kills: 0, lastName: '', hist: [], pending: [], lastKillT: -9, slowLeft: 0,
    tmp: { eye: new V3(), q: new Q4(), fov: 50 }, tmp2: { eye: new V3(), q: new Q4(), fov: 50 }, fov: 50, state: { shot: '', t: 0, cuts: 0, kills: 0, blend: 1 }, off1: null, off2: null,
  };
  // per-frame context shared by all shots
  const X = { rig: null, P: null, L: 26, c: null, tgt: null, speed: 0, t: 0, dt: 0, U: new V3(0, 1, 0), f: new V3(0, 0, -1), r: new V3(1, 0, 0), u: new V3(0, 1, 0), nose: new V3(0, 0, -1), cruiser: null, body: null, aspect: 16 / 9 };

  function prepare(rig, dt, engine) {
    const p = rig.p, P = p.ship, c = engine.combat || null;
    X.rig = rig; X.P = P; X.c = c; X.dt = dt; X.t = rig.t - S.t0; X.L = (p.model && p.model.length) || 26; X.speed = P.speed;
    X.aspect = (engine.camera && engine.camera.aspect) || 16 / 9;
    X.nose.set(0, 0, -1).applyQuaternion(P.quat);
    const near = P.nearest && P.nearest.body && P.nearest.body.kind !== 'star';
    if (near) X.U.copy(P.up); else X.U.set(0, 1, 0);                                  // stable horizon: the camera does not spin with the ship's rolls
    // flight basis (full 3D): f = direction of flight, r = f x U, u = r x f
    if (P.speed > 30) X.f.copy(P.vel).normalize(); else X.f.copy(X.nose);
    X.r.crossVectors(X.f, X.U);
    if (X.r.lengthSq() < 0.04) X.r.set(1, 0, 0).applyQuaternion(P.quat);
    X.r.addScaledVector(X.f, -X.r.dot(X.f)).normalize();
    X.u.crossVectors(X.r, X.f).normalize();
    X.body = near ? P.nearest.body : null;
    let tgt = c && c.target && !c.target.dead ? c.target : null;                     // the player's lock (demoPilot sets combat.target)
    if (!tgt && c && c.nearestHostile) tgt = c.nearestHostile(P.pos, 6000) || null;
    X.tgt = tgt; X.cruiser = null;
    if (c && c.enemies) for (let i = 0; i < c.enemies.length; i++) { const e = c.enemies[i]; if (!e.dead && e.kind === 'cruiser') { X.cruiser = e; break; } }
  }

  // ---------------------------------------------------------------------------------------------------------------------------------- aiming helpers
  /** Aim direction (unit, into out) from eye at the player, biased toward the target only if both fit in a sensible FOV. */
  function aimFrom(eye, out, wT, baseFov) {
    _a.copy(X.P.pos).sub(eye).normalize(); out.copy(_a);
    if (X.tgt && wT > 0) {
      _b.copy(X.tgt.pos).sub(eye).normalize();
      const ang = Math.acos(clamp(_a.dot(_b), -1, 1)) * RAD;
      if (ang < 1.05 * baseFov) out.multiplyScalar(1 - wT).addScaledVector(_b, wT).normalize();
    }
    return out;
  }
  const smoothOff = (sh, i, target, rate, dt) => { const v = sh.off[i] || (sh.off[i] = new V3().copy(target)); if (!sh.init) v.copy(target); else v.lerp(target, damp(rate, dt)); return v; };

  // ---------------------------------------------------------------------------------------------------------------------------------- shot library
  // pose(sh, dt, out): fill out.eye and EITHER out.dir (unit view direction) OR out.aim (point); out.rate (aim smoothing), out.fov, out.shake, out.pts (extra must-frame points)
  const SHOTS = {
    chase(sh, dt, out) {
      const { P, L } = X;
      _c.set(-3.4 * L, 0.85 * L, sh.side * 0.9 * L);                                  // (f, u, r)
      const off = smoothOff(sh, 0, _c, 3.5, dt);
      out.eye.copy(P.pos).addScaledVector(X.f, off.x).addScaledVector(X.u, off.y).addScaledVector(X.r, off.z);
      aimFrom(out.eye, out.dir, 0.5, 48);
      out.rate = 6; out.fov = 48;
    },
    wing(sh, dt, out) {
      const { P, L, tgt } = X;
      _c.set(sh.side * 0.78 * L, 0.1 * L, 0.95 * L).applyQuaternion(P.quat);      // beside + slightly behind the wing, rigid on the ship (banks with it)
      out.eye.copy(P.pos).add(_c);
      out.dir.copy(X.nose);
      if (tgt && tgt.pos.distanceTo(P.pos) < 3200) { _b.copy(tgt.pos).sub(out.eye).normalize(); if (_b.dot(X.nose) > 0.3) out.dir.multiplyScalar(0.65).addScaledVector(_b, 0.35).normalize(); }
      out.up = _g.set(0, 1, 0).applyQuaternion(P.quat);                              // the world rolls, the wing stays put in frame
      out.rate = 0; out.fov = 64;
    },
    enemyPOV(sh, dt, out) {
      const { P, tgt } = X, T = sh.target || tgt;
      if (!T) return;
      _d.copy(T.pos).sub(P.pos); const dist = Math.max(_d.length(), 1); _d.multiplyScalar(1 / dist);              // player -> enemy
      _g.crossVectors(_d, X.U).normalize();
      const R = T.radius || 12;
      _c.copy(T.pos).addScaledVector(_d, R * 2.2 + 24).addScaledVector(X.U, R * 0.7 + 7).addScaledVector(_g, sh.side * (R * 0.55 + 6));
      const off = smoothOff(sh, 0, _c.sub(T.pos), 5, dt);                                // offset relative to the enemy, low-passed
      out.eye.copy(T.pos).add(off);
      out.aim.copy(P.pos).addScaledVector(P.vel, 0.25); out.useAim = true;
      out.rate = 6; out.fov = lerp(42, 28, smooth(500, 1800, dist));                      // longer lens when the player is far away
    },
    flythrough(sh, dt, out) {
      const { P } = X;
      if (!sh.init) {                                                                    // anchor ahead on the flight path (world-fixed, carried with the reference body)
        const lead = clamp(rng.range(0.7, 1.1), 0.5, 1.4), vs = Math.max(P.speed, 120);
        sh.anchor = new V3().copy(P.pos).addScaledVector(X.f, vs * lead).addScaledVector(X.r, sh.side * rng.range(50, 90)).addScaledVector(X.u, rng.range(14, 36));
        sh.until = Math.min(sh.until, X.t + lead + 1.0);
      }
      sh.anchor.add(X.rig.p.carry);
      out.eye.copy(sh.anchor);
      out.aim.copy(P.pos).addScaledVector(P.vel, 0.08); out.useAim = true;
      out.rate = 11; out.fov = lerp(40, 68, smooth(700, 40, out.eye.distanceTo(P.pos)));
    },
    establishing(sh, dt, out) {
      const { P } = X;
      _b.set(0, 0, 0);
      if (X.cruiser && X.cruiser.pos.distanceTo(P.pos) < 9000) _b.copy(X.cruiser.pos).sub(P.pos); else if (X.body) _b.copy(X.body.centerUniv).sub(P.pos); else _b.copy(X.f);
      _b.normalize();
      _g.crossVectors(_b, X.U).normalize();
      _c.copy(_b).multiplyScalar(-330).addScaledVector(X.U, 70).addScaledVector(_g, sh.side * 110);    // camera on the far side of the player from the backdrop
      const off = smoothOff(sh, 0, _c, 1.1, dt);                                           // drone-like heavy lag
      out.eye.copy(P.pos).add(off);
      aimFrom(out.eye, out.dir, 0.3, 38);
      out.rate = 3; out.fov = 38;
    },
    kill(sh, dt, out) {
      const { P } = X, k = sh.kill, tt = X.t - sh.t0;
      if (k.live) k.pos.copy(k.live.pos); else k.pos.addScaledVector(k.vel, dt);
      _d.copy(k.pos).sub(P.pos); const dist = _d.length() || 1;
      if (!sh.init) {
        _g.copy(P.vel); if (_g.lengthSq() < 1) _g.copy(X.nose); _g.normalize();
        _e.crossVectors(_g, X.U).normalize();
        if (dist < 450) {                                                                // close kill: camera beside the blast, a little toward the incoming player
          const R = Math.max(110, 2.2 * k.radius + 60) + 0.12 * dist;
          sh.eyeRel = new V3().copy(_e).multiplyScalar(sh.side * R).addScaledVector(X.U, 0.32 * R).addScaledVector(_g, -0.35 * R); sh.mid = false;
        } else {                                                                         // far kill: wide two-shot from beside the P-X line, both ships in frame
          const lat = clamp(0.75 * dist, 220, 1000);
          _c.copy(_d).normalize(); _e.crossVectors(_c, X.U).normalize();
          sh.eyeRel = new V3().copy(_e).multiplyScalar(sh.side * lat).addScaledVector(X.U, 0.25 * lat); sh.mid = true;
        }
      }
      const pred = sh.pred || (sh.pred = new V3());
      pred.copy(P.pos).addScaledVector(P.vel, 0.4);
      if (sh.mid) { out.eye.copy(P.pos).lerp(k.pos, 0.5).add(sh.eyeRel); out.aim.copy(pred).lerp(k.pos, 0.62); }
      else { out.eye.copy(k.pos).add(sh.eyeRel); out.aim.copy(k.pos).lerp(pred, 0.3 + 0.35 * smooth(0.3, 1.4, tt)); }
      out.useAim = true;
      out.rate = tt < 0.05 ? 0 : 9;
      out.fov = 38 + 24 * Math.exp(-tt / 0.2);                                          // FOV punch: wide -> settles tight
      out.shake = 1.0 * Math.exp(-tt / 0.4);                                            // degrees
      out.pts = [k.pos, pred];
    },
  };
  function makeShot(name, t, until, extra) {
    const sh = { name, t0: t, until, side: rng.chance(0.5) ? 1 : -1, init: false, off: [], q: new Q4(), has: false, ...extra };
    sh.out = { eye: new V3(), dir: new V3(), aim: new V3(), up: null, useAim: false, rate: 6, fov: 50, shake: 0, pts: null };
    return sh;
  }
  function evalShot(sh, dt, into) {
    const out = sh.out; out.shake = 0; out.pts = null; out.useAim = false; out.up = null;
    SHOTS[sh.name](sh, dt, out);
    sh.init = true;
    if (out.useAim) out.dir.copy(out.aim).sub(out.eye);
    if (out.dir.lengthSq() > 1e-9) {
      _m.lookAt(_zero, out.dir, out.up || X.U); _qs.setFromRotationMatrix(_m);
      if (!sh.has || !(out.rate > 0)) sh.q.copy(_qs); else sh.q.slerp(_qs, damp(out.rate, dt));
      sh.has = true;
    }
    into.eye.copy(out.eye); into.q.copy(sh.q); into.fov = out.fov;
  }

  function chooseNext() {
    const tgt = X.tgt, d = tgt ? tgt.pos.distanceTo(X.P.pos) : 1e9, back = X.cruiser || X.body;
    const w = { chase: tgt ? 3 : 2, wing: tgt ? (d < 2600 ? 2.6 : 0.6) : 0, enemyPOV: tgt && d > 140 && d < 2300 ? 2.6 : 0, flythrough: 1.5, establishing: back ? 1.8 : 0.9 };
    let sum = 0; const list = [];
    for (const n of cfg.shots) { let v = w[n] || 0; if (n === S.lastName) v = 0; else { const i = S.hist.lastIndexOf(n); if (i >= 0) v *= i >= S.hist.length - 1 ? 0.3 : 0.6; } if (v > 0) { list.push([n, v]); sum += v; } }
    if (!list.length) return 'chase';
    let r = rng.next() * sum; for (const [n, v] of list) { r -= v; if (r <= 0) return n; }
    return list[list.length - 1][0];
  }
  function cutTo(name, hard, extra) {
    const dur = extra && extra.dur ? extra.dur : rng.range(cfg.cutEvery[0], cfg.cutEvery[1]);
    const sh = makeShot(name, X.t, X.t + dur, extra);
    S.prev = hard ? null : S.cur; S.cur = sh; S.blend = hard ? 1 : 0; S.cuts++; if (name !== 'kill') { S.lastName = name; S.hist.push(name); if (S.hist.length > 3) S.hist.shift(); }
    return sh;
  }

  // ---------------------------------------------------------------------------------------------------------------------------------- avoidance + framing
  function avoid(eye) {
    const { P, c } = X;
    const rP = ((X.rig.p.model && X.rig.p.model.radius) || 13) * 1.3 + 3;
    _a.copy(eye).sub(P.pos); let d = _a.length();
    if (d < rP) { if (d < 1e-3) _a.copy(X.u); eye.copy(P.pos).addScaledVector(_a.normalize(), rP); }
    if (c && c.enemies) for (let i = 0; i < c.enemies.length; i++) {
      const e = c.enemies[i]; if (!e.pos) continue;
      const r = (e.radius || 10) * 1.25 + 10; _a.copy(eye).sub(e.pos); d = _a.length();
      if (d < r) { if (d < 1e-3) _a.copy(X.u); eye.copy(e.pos).addScaledVector(_a.normalize(), r); }
    }
    const w = X.rig.p.world;
    if (w && w.bodies) for (const b of w.bodies) {
      if (!b.centerUniv) continue;
      _a.copy(eye).sub(b.centerUniv); d = _a.length(); const lim = b.radius + (b.kind === 'star' ? b.radius * 0.1 : 60);
      if (d < lim) eye.copy(b.centerUniv).addScaledVector(_a.normalize(), lim);
    }
    if (X.rig.clampToGround) X.rig.clampToGround(eye, 40);
  }
  /** vertical FOV (deg) needed to contain point p in view `q` from eye (with margin), or 0 if it is behind the camera */
  function needFov(eye, q, p) {
    _qi.copy(q).invert(); _e.copy(p).sub(eye).applyQuaternion(_qi);
    if (_e.z > -1) return 0;
    const tv = Math.max(Math.abs(_e.y), Math.abs(_e.x) / X.aspect) / -_e.z * (1 + cfg.margin);
    return 2 * Math.atan(tv) * RAD;
  }
  function fitFov(eye, q, base, extra) {
    let fov = base;
    fov = Math.max(fov, Math.min(needFov(eye, q, X.P.pos), cfg.fovMax));                              // the player always
    if (X.tgt) { const n = needFov(eye, q, X.tgt.pos); if (n > 0 && n <= cfg.targetFovCap) fov = Math.max(fov, n); }   // the target only if it does not shrink the picture too much
    if (extra) for (const p of extra) fov = Math.max(fov, Math.min(needFov(eye, q, p), cfg.fovMax));  // explosion etc.
    return fov;
  }
  function handheld(rig, amp, freq, tt) {
    if (!(amp > 0)) return;
    const a = amp * 0.0174533, fr = freq * TAU, w = (i, k) => Math.sin(fr * tt * k + ph[i]);
    _qe.set(a * (0.6 * w(0, 0.71) + 0.4 * w(1, 1.73)), a * (0.6 * w(2, 0.83) + 0.4 * w(3, 1.51)), a * 0.45 * w(4, 0.59), 'YXZ');
    rig.quat.multiply(_qs.setFromEuler(_qe));
  }

  // ---------------------------------------------------------------------------------------------------------------------------------- the camera function
  const fn = function (rig, dt, engine) {
    if (S.t0 === null) {
      S.t0 = rig.t; rig.slowmo = 1;
      S.off1 = engine.on('enemy:destroyed', (e) => { const en = e && e.entity; if (en && en.pos) S.pending.push({ pos: en.pos.clone(), vel: en.vel ? en.vel.clone() : new V3(), radius: en.radius || 12, kind: en.kind, live: en.kind === 'cruiser' ? en : null }); });
    }
    prepare(rig, dt, engine);
    // ---- kills: hard cut (or extend the running kill shot)
    while (S.pending.length) {
      const k = S.pending.shift();
      if (k.pos.distanceTo(X.P.pos) > cfg.killRange) continue;
      S.kills++; S.slowLeft = cfg.slowDur;
      if (S.cur && S.cur.name === 'kill') { S.cur.kill = k; S.cur.init = false; S.cur.t0 = X.t; S.cur.until = X.t + cfg.killDur; continue; }
      if (X.t - S.lastKillT < cfg.minKillGap) continue;
      S.lastKillT = X.t;
      cutTo('kill', true, { kill: k, dur: cfg.killDur * (k.kind === 'cruiser' ? 1.8 : 1) });
    }
    // ---- scheduled cut
    const sh = S.cur;
    const bad = sh && sh.name === 'enemyPOV' && !(X.tgt || sh.target);
    if (!sh || X.t >= sh.until || bad) { const name = chooseNext(); cutTo(name, !sh, name === 'enemyPOV' ? { target: X.tgt } : null); }
    // ---- evaluate current (and the previous one while blending)
    const cur = S.cur;
    evalShot(cur, dt, S.tmp);
    let eye, q, fov;
    const shake = cur.out.shake || 0, pts = cur.out.pts;
    if (S.blend < 1 && S.prev) {
      evalShot(S.prev, dt, S.tmp2);
      if (S.blend === 0) S.blendDur = clamp(cfg.blendT + S.tmp2.eye.distanceTo(S.tmp.eye) / 1500, cfg.blendT, 1.6);   // far apart -> slower, gentler sweep
      S.blend = Math.min(1, S.blend + dt / (S.blendDur || cfg.blendT));
      const w = ease(S.blend);
      S.tmp2.eye.lerp(S.tmp.eye, w); S.tmp2.q.slerp(S.tmp.q, w); S.tmp2.fov = lerp(S.tmp2.fov, S.tmp.fov, w);
      eye = S.tmp2.eye; q = S.tmp2.q; fov = S.tmp2.fov;
      if (S.blend >= 1) S.prev = null;
    } else { S.blend = 1; eye = S.tmp.eye; q = S.tmp.q; fov = S.tmp.fov; }
    avoid(eye);                                                                         // never clip into ships / planets
    const want = clamp(fitFov(eye, q, fov + cfg.fovSpeedKick * sat(X.speed / 900), pts), cfg.fovMin, cfg.fovMax);   // keep player + target (+ explosion) in frame
    if (!S.init) { S.fov = want; S.init = true; } else if (cur.name === 'kill' && cur.t0 === X.t - dt) S.fov = want; else S.fov += (want - S.fov) * damp(3.5, dt);
    rig.pos.copy(eye); rig.quat.copy(q); rig.fov = S.fov;
    if (shake > 0.02) { const a = shake * 0.0174533, tt = X.t * 23; _qe.set(a * Math.sin(tt * 1.3 + ph[0]), a * Math.sin(tt * 1.7 + ph[1]), a * 0.5 * Math.sin(tt * 1.1 + ph[2]), 'YXZ'); rig.quat.multiply(_qs.setFromEuler(_qe)); }
    if (cfg.handheld) handheld(rig, cfg.handheld.amp, cfg.handheld.freq, X.t);
    if (S.slowLeft > 0) { rig.slowmo = clamp(cfg.slowmo, 0.25, 1); S.slowLeft -= dt / Math.max(rig.slowmo, 0.05); if (S.slowLeft <= 0) { S.slowLeft = 0; rig.slowmo = 1; } } else rig.slowmo = 1;
    const st = S.state; st.shot = cur.name; st.t = X.t; st.cuts = S.cuts; st.kills = S.kills; st.blend = S.blend; rig.director = st;
  };
  fn.reset = () => { S.t0 = null; S.init = false; S.cur = S.prev = null; S.blend = 1; };
  fn.dispose = () => { if (S.off1) S.off1(); S.off1 = null; };
  fn.shotState = S;
  return fn;
}
export default dogfight;
