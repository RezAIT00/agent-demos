import * as THREE from 'three';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
// First-person body: momentum, stairs, head-bob, lean, landing dip, breathing. Everything runs on playerDt.
export function makePlayer(ctx) {
  const pos = new THREE.Vector3(...ctx.L.start.p), vel = new THREE.Vector3(), d = new THREE.Vector3(), was = new THREE.Vector3(), o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
  let bob = 0, amp = 0, stride = 0, foot = 1, dip = 0, dipV = 0, stepOff = 0, roll = 0, pitchLean = 0, eye = 1.68, air = 0, hurtT = 99, jumpT = 0, fallV = 0, t = 0, hurtR = 0, hurtP = 0, fov = 74;
  const P = {
    pos, vel, yaw: ctx.L.start.yaw, pitch: ctx.L.start.pitch, hp: 100, height: 1.8, radius: .35, control: 'user', script: null, grounded: true, material: 'steel',
    // shared with the weapon
    kick: { p: 0, y: 0, r: 0, vp: 0, vy: 0, vr: 0 }, aim: { p: 0, y: 0 }, ads: 0, bob: 0, bobAmp: 0, speed: 0, sprinting: false, crouching: false, strafe: 0, dip: 0, firing: false, breath: 0, lookDX: 0, lookDY: 0,
    setPose(p, yaw = 0, pitch = 0) { pos.set(...p); vel.set(0, 0, 0); P.yaw = yaw; P.pitch = pitch; stepOff = 0; dip = dipV = 0; hurtR = hurtP = 0; P.reset = true; if (P.script) { P.script.yaw = yaw; P.script.pitch = pitch; } },
    damage(a, from) { if (P.hp <= 0) return; P.hp = Math.max(0, P.hp - a); hurtT = 0; const side = from ? Math.sign((from.x - pos.x) * Math.cos(P.yaw) - (from.z - pos.z) * Math.sin(P.yaw)) || 1 : 1; hurtR += side * Math.min(.09, a * .006); hurtP += Math.min(.07, a * .004); ctx.shake(Math.min(.6, a * .02)); ctx.events.emit('playerHurt', { amount: a, from: from ? from.clone() : pos.clone() }); },
    update(dt) {
      if (dt <= 0) dt = 1e-6; t += dt; const I = ctx.input, k = I.keys, S = P.control === 'script' ? (P.script || { move: [0, 0] }) : null; let mx, mz, sprint, crouch, jump; const y0 = P.yaw, p0 = P.pitch;
      if (S) { [mx, mz] = S.move || [0, 0]; sprint = !!S.sprint; crouch = !!S.crouch; jump = !!S.jump; if (S.yaw !== undefined) P.yaw = S.yaw; if (S.pitch !== undefined) P.pitch = S.pitch; }
      else { const s = .0021 * (1 - .45 * P.ads); P.yaw -= I.mx * s; P.pitch -= I.my * s; mz = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0); mx = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0); sprint = !!(k.ShiftLeft || k.ShiftRight); crouch = !!(k.ControlLeft || k.KeyC); jump = !!k.Space; }
      I.mx = I.my = 0; P.pitch = clamp(P.pitch, -1.45, 1.45); P.lookDX = P.yaw - y0; P.lookDY = P.pitch - p0; if (Math.abs(P.lookDX) > 1) P.lookDX = 0;
      if (P.hp <= 0) { mx = mz = 0; jump = sprint = false; crouch = true; }
      const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
      sprint = sprint && mz > .3 && P.ads < .3 && !P.firing && !crouch; if (!crouch && P.crouching) { o.copy(pos); o.y += 1; if (ctx.physics.raycast(o, d.set(0, 1, 0), .85)) crouch = true; }
      P.sprinting = sprint; P.crouching = crouch; P.height = crouch ? 1.15 : 1.8;
      const sp = (sprint ? 6.9 : crouch ? 2.1 : 4.3) * (1 - .42 * P.ads) * (mz < 0 ? .8 : 1), cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), wx = (-sy * mz + cy * mx) * sp, wz = (-cy * mz - sy * mx) * sp;
      const acc = P.grounded ? (ml > .05 ? 9.5 : 11) : 1.6; vel.x = damp(vel.x, wx, acc, dt); vel.z = damp(vel.z, wz, acc, dt);
      jumpT -= dt; if (P.grounded && jump && jumpT <= 0) { vel.y = 5.1; P.grounded = false; jumpT = .35; dipV += 1.2; ctx.events.emit('footstep', { pos: pos.clone(), material: P.material, run: true }); } else if (P.grounded) vel.y = -1.2; else vel.y -= 15.5 * dt;
      // step up small ledges and stairs before colliding with them
      const hs = Math.hypot(vel.x, vel.z);
      if (P.grounded && hs > .3) { o.set(pos.x + vel.x / hs * (P.radius + .06), pos.y + .52, pos.z + vel.z / hs * (P.radius + .06)); const h = ctx.physics.raycast(o, down, .6); if (h && h.normal.y > .7) { const up = h.point.y - pos.y; if (up > .04 && up < .46) { o.set(pos.x, pos.y + P.height * .6, pos.z); pos.y += up; stepOff -= up; } } }
      was.copy(pos); fallV = vel.y; d.copy(vel).multiplyScalar(dt); const r = ctx.physics.moveCapsule(pos, P.radius, P.height, d); let g = r.grounded;
      if (!g && P.grounded && vel.y <= 0 && jumpT <= 0) { o.set(pos.x, pos.y + .3, pos.z); const h = ctx.physics.raycast(o, down, .8); if (h && h.normal.y > .6) { const dy = h.point.y - pos.y; pos.y = h.point.y; stepOff -= dy; g = true; } }
      if (r.wall && dt > 1e-4) { const ax = (pos.x - was.x) / dt, az = (pos.z - was.z) / dt; if (Math.abs(ax) < Math.abs(vel.x)) vel.x = damp(vel.x, ax, 20, dt); if (Math.abs(az) < Math.abs(vel.z)) vel.z = damp(vel.z, az, 20, dt); }
      if (g && !P.grounded) { const v = Math.max(0, -fallV); if (v > 2.2) { dipV -= Math.min(3.4, v * .42); ctx.events.emit('land', { speed: v }); if (v > 6) ctx.shake(.25); } if (v > 14) P.damage((v - 14) * 9, null); }
      if (!g && P.grounded) air = 0; if (!g) air += dt; else if (vel.y < 0) vel.y = 0; P.grounded = g;
      if (pos.y < ctx.L.oceanY - 2) { pos.set(...ctx.L.start.p); vel.set(0, 0, 0); P.damage(35, null); }
      // stride: a footstep each time the bob passes its low point
      const v = Math.hypot(vel.x, vel.z); P.speed = v; const rate = sprint ? 2.55 : crouch ? 1.5 : 1.85, run = sprint; amp = damp(amp, g ? clamp(v / 4.3, 0, 1.55) : 0, 7, dt);
      if (g && v > .4) { stride += dt * rate * clamp(v / (sprint ? 6.9 : 4.3), .35, 1.1) * 1.02; if (stride >= 1) { stride -= 1; foot = -foot; o.set(pos.x, pos.y + .3, pos.z); const h = ctx.physics.raycast(o, down, .8); if (h) P.material = h.material; ctx.events.emit('footstep', { pos: pos.clone().add(d.set(cy * .12 * foot, 0, -sy * .12 * foot)), material: P.material, run }); } }
      bob = (stride + (foot > 0 ? 0 : 1)) * Math.PI; P.bob = bob; P.bobAmp = amp;
      const q = 1 - .75 * P.ads, big = sprint ? 1.55 : 1, bx = Math.sin(bob) * .024 * amp * q * big, by = -Math.abs(Math.cos(bob)) * .038 * amp * q * big + .02 * amp * q;
      dipV += (-dip * 130 - dipV * 15) * dt; dip += dipV * dt; stepOff *= Math.exp(-13 * dt); P.dip = dip; eye = damp(eye, crouch ? 1.05 : 1.68, 9, dt); if (P.hp <= 0) eye = damp(eye, .35, 4, dt);
      const strafe = (vel.x * cy - vel.z * sy) / 4.3; P.strafe = strafe; roll = damp(roll, -strafe * .021 * (1 - .4 * P.ads), 6, dt); pitchLean = damp(pitchLean, sprint ? -.012 : 0, 5, dt);
      P.breath = Math.sin(t * 1.55) * .0035 + Math.sin(t * .83 + 1) * .002; hurtR *= Math.exp(-6 * dt); hurtP *= Math.exp(-7 * dt); hurtT += dt;
      const K = P.kick, cam = ctx.camera; cam.position.set(pos.x + cy * bx, pos.y + eye + by + dip * .09 + stepOff, pos.z - sy * bx);
      cam.rotation.set(P.pitch + K.p + P.breath * (1 - .5 * P.ads) + pitchLean + dip * .035 + hurtP + Math.sin(bob * 2) * .0022 * amp * q * big, P.yaw + K.y + Math.sin(bob) * .0026 * amp * q, roll + K.r + hurtR + Math.sin(bob) * .0055 * amp * q * big + (P.hp <= 0 ? .5 : 0), 'YXZ');
      const f = 74 - 17 * P.ads + (sprint ? 5 : 0) * clamp(v / 6, 0, 1); fov = damp(fov, f, 11, dt); if (Math.abs(cam.fov - fov) > .01 && !ctx.fovLock) { cam.fov = fov; cam.updateProjectionMatrix(); }
    }
  };
  return P;
}
