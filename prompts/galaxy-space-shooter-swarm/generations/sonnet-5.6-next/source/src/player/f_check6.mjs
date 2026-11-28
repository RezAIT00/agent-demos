// WP-F regression: (1) post.fx.hit (red damage wash) decays and is cleared on teleport/respawn; (2) autopilot.orbit() keeps the belly toward the planet (the up hint must not alias the scratch vector _look overwrites).
//   node src/player/f_check6.mjs
import * as THREE from 'three';
import { setup } from './f_sim.mjs';

const V = THREE.Vector3;
let bad = 0;
const check = (ok, msg) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + msg); };
{
  const t = setup({}); const { p, step, place, eng } = t;
  eng.post = eng.post || {}; eng.post.fx = eng.post.fx || { hit: 0 };
  place({ alt: 5e5, speed: 0 }); step(2);
  p.damage(130);                                         // shield absorbs 100, hull takes 30 -> hit = 1
  const h0 = eng.post.fx.hit; step(60); const h1 = eng.post.fx.hit; step(120); const h2 = eng.post.fx.hit;
  check(Math.abs(h0 - 1) < 1e-6, `hit raised by damage(): ${h0.toFixed(3)} (want 1)`);
  check(h1 > 0.03 && h1 < 0.07, `after 1 s: ${h1.toFixed(4)} (want exp(-3) = 0.0498)`);
  check(h2 === 0, `after 3 s: ${h2} (want exactly 0)`);
  eng.post.fx.hit = 0.9; p.teleport(p.ship.pos.clone(), p.ship.quat.clone(), new V()); check(eng.post.fx.hit === 0, `teleport clears the wash: ${eng.post.fx.hit}`);
  eng.post.fx.hit = 0.9; p.respawn(); check(eng.post.fx.hit === 0, `respawn clears the wash: ${eng.post.fx.hit}`);
}
{
  const t = setup({}); const { p, step, place, stub } = t;
  place({ alt: 150000, speed: 0 }); p.autopilot.orbit(stub.body, 150000, 0.0016);
  let minDot = 1;
  for (let i = 0; i < 12; i++) {
    step(60);
    if (i < 3) continue;                                  // let the ship settle into the orbit first
    const up = new V(0, 1, 0).applyQuaternion(p.ship.quat), rad = p.ship.pos.clone().sub(stub.body.centerUniv).normalize();
    minDot = Math.min(minDot, up.dot(rad));
  }
  check(minDot > 0.9, `orbit: ship up . radial >= ${minDot.toFixed(3)} (want > 0.9: belly toward the planet; the aliasing bug rolls it ~90 deg => ~0)`);
}
console.log(bad ? `${bad} CHECK(S) FAILED` : 'f_check6: all ok');
process.exit(bad ? 1 : 0);
