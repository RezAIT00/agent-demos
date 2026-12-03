// Everything else that sparks, flashes or vents: yard welders, lock-in bursts, clamp gas,
// ignition debris, engine halos and the dust that gives close moves their parallax.
import * as THREE from 'three';
import { createSparks, coneDir } from './sparks.js';
import { rng, noise, smooth, v3, add, clamp } from '../util.js';
import { IGNITION, throttleAt, clampsAt, shipOffset, powerAt } from '../timeline.js';

// Points on the +Z face of the ship, found by raycasting, for distant welding crews.
function findHullPoints(world, rig, rand, want) {
  const ray = new THREE.Raycaster();
  const out = [];
  const { S, B, C, top, bottom, halfWidth } = rig;
  for (let i = 0; i < want * 4 && out.length < want; i++) {
    const x = S.x + (B.x - S.x) * (0.04 + rand() * 0.92);
    const y = bottom + (top - bottom) * (0.15 + rand() * 0.7);
    ray.set(v3(x, y, C.z + halfWidth + 20), v3(0, 0, -1));
    ray.far = halfWidth * 2 + 30;
    const hit = ray.intersectObject(world.ship, true).find((h) => h.object.isMesh && h.object.visible);
    if (hit && hit.point.z > C.z) out.push(hit.point.clone());
  }
  return out;
}

export function createEvents({ world, rig, shots, seed }) {
  const rand = rng(seed * 4099 + 3);
  const sparks = [];
  const Z = v3(0, 0, 1);
  const burst = (p, n, birth, count, speed, spread, life, width, bright) => {
    for (let k = 0; k < count; k++) {
      sparks.push({
        o: p.clone(), n,
        v: coneDir(rand, n, spread).multiplyScalar(speed * (0.2 + rand() * rand() * 1.4)),
        birth: birth + rand() * 0.06, life: life * (0.35 + rand()), width: width * (0.5 + rand()), bright: bright * (0.5 + rand()),
      });
    }
  };

  // crews welding all over the hull
  world.setAssembly(0);
  world.root.updateMatrixWorld(true);
  const crew = findHullPoints(world, rig, rand, 26).map((p) => ({ p: p.addScaledVector(Z, 0.5), phase: rand() * 10, rate: 0.35 + rand() * 0.5 }));
  const crewOn = (c, t) => smooth(0.0, 0.25, noise(t * c.rate + c.phase, 31)) * (1 - smooth(22.6, 23.2, t));
  for (const c of crew) {
    for (let t = 4; t < 22.8; t += 0.11) {
      if (crewOn(c, t) > 0.5) burst(c.p, Z, t, 4, 7, 1.25, 0.8, 0.07, 0.55);
    }
  }

  // pieces locking home
  const lockList = [...rig.events];
  if (!lockList.some((e) => Math.abs(e.t - shots.lockEvent.t) < 0.05)) lockList.push(shots.lockEvent);
  for (const e of lockList) {
    const n = v3(0, e.pos.y - rig.C.y, e.pos.z - rig.C.z);
    if (n.lengthSq() < 1) n.set(0, 1, 0);
    n.normalize();
    const hero = e === shots.lockEvent || Math.abs(e.t - shots.lockEvent.t) < 0.05;
    const count = hero ? 420 : Math.round(30 + 70 * e.strength);
    // the hero module is wide: throw its sparks from the face the lens can see, not its centre
    const origin = hero ? add(e.pos, v3(0, 0, 11)) : add(e.pos, n, 1);
    burst(origin, hero ? v3(0, 0.55, 0.83) : n, e.t, count, hero ? 24 : 11, 1.5, hero ? 1.1 : 0.8, hero ? 0.13 : 0.075, hero ? 1.5 : 0.9);
    // the whole mating face spits sparks as the latches close one after another
    if (hero) for (let k = 1; k < 9; k++) burst(add(e.pos, v3((rand() - 0.5) * 36, -1 + (rand() - 0.5) * 2, 11.5)), Z, e.t + k * 0.055, 70, 13, 1.1, 0.75, 0.09, 1.2);
  }
  const sparkMesh = createSparks(sparks, { drag: 0.8 });

  // frost and flakes shaken loose at ignition and as the clamps open
  const frost = [];
  const flake = (p, v, birth, life, width, bright) => frost.push({ o: p, v, n: v3(0, 0, 0), birth, life, width, bright });
  const clampPts = rig.clamps.length ? rig.clamps : [shots.clampPoint];
  for (const c of clampPts) {
    for (let k = 0; k < 70; k++) {
      flake(add(c, v3(rand() - 0.5, rand() - 0.5, rand() - 0.5), 5), coneDir(rand, v3(0, 0, Math.sign(c.z - rig.C.z) || 1), 1.7).multiplyScalar(1 + rand() * 7), 28.5 + rand() * 0.9, 2 + rand() * 3, 0.05 + rand() * 0.12, 0.35 + rand() * 0.5);
    }
  }
  for (let k = 0; k < 3200; k++) {
    const x = rig.S.x + rand() * rig.length * 1.05;
    const a = rand() * Math.PI * 2;
    const r = rig.halfWidth * (0.8 + rand() * 1.4);
    const p = v3(x, rig.C.y + Math.sin(a) * r * 0.8, rig.C.z + Math.cos(a) * r);
    const dir = v3(-0.4 - rand(), Math.sin(a) * (rand() * 0.8), Math.cos(a) * rand() * 0.8).normalize();
    const stagger = ((rig.S.x + rig.length - x) / rig.length) * 0.1;
    flake(p, dir.multiplyScalar(4 + rand() * rand() * 38), IGNITION + (1 - stagger) * 0.12 + rand() * 1.6, 1.5 + rand() * 4, 0.08 + rand() * rand() * 0.45, 0.25 + rand() * 0.55);
  }
  const frostMesh = createSparks(frost, { drag: 0.25 });
  // cool ice instead of hot metal
  frostMesh.material.vertexShader = frostMesh.material.vertexShader.replace(
    'vCol = col * I * cover',
    'vCol = vec3(0.62,0.74,0.95) * (0.9 + 1.6*step(0.93, fract(aData.x*57.3))) * aData.w * cover'
  );

  // points that catch the wake-up wave as it runs aft
  const wave = findHullPoints(world, rig, rng(seed * 61 + 9), 90);

  // motes hanging in the yard
  const motes = [];
  const moteCloud = (a, b, spread, count, size) => {
    for (let i = 0; i < count; i++) {
      const p = a.clone().lerp(b, rand()).add(v3((rand() - 0.5) * spread, (rand() - 0.5) * spread, (rand() - 0.5) * spread));
      motes.push({ p, size: size * (0.4 + rand() * rand() * 1.8), drift: v3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(size * 6), ph: rand() * 6.28 });
    }
  };
  moteCloud(add(rig.W, rig.Wn, 1.1), add(add(rig.W, rig.Wn, 2.2), rig.Ws, 1.0), 2.4, 130, 0.006);
  const fp = rig.flight
    ? rig.flight.getSpacedPoints(8)
    : [v3(rig.S.x, rig.C.y + 20, rig.C.z + rig.halfWidth + 35), v3(rig.B.x, rig.C.y + 40, rig.C.z + rig.halfWidth + 40)];
  for (let i = 0; i + 1 < fp.length; i++) moteCloud(fp[i], fp[i + 1], 46, Math.round(240 / (fp.length - 1)), 0.11);

  const tmp = v3(), tmp2 = v3(), cam = v3();

  return {
    objects: [sparkMesh, frostMesh],
    sparkMeshes: [sparkMesh, frostMesh],
    crew,
    update(t, ts, camera, glows, lights, shotId) {
      cam.copy(camera.position);
      sparkMesh.material.uniforms.uTime.value = ts;
      frostMesh.material.uniforms.uTime.value = ts;

      // distant welding arcs
      if (ts > 3.5 && ts < 23.2) {
        for (const c of crew) {
          const on = crewOn(c, ts);
          if (on <= 0.01) continue;
          const fl = on * (0.65 + 0.5 * Math.max(0, noise(ts * 27 + c.phase * 9, 4)));
          const d = cam.distanceTo(c.p);
          const grow = clamp(d / 220, 1, 3);
          glows.add(c.p, 0.6, 0.76, 1.0, 5.5 * fl, 1.6 * grow, 1, c.phase, 0.8);
          glows.add(c.p, 0.4, 0.55, 1.0, 0.35 * fl, 9 * grow, 0, 0, 2);
        }
      }

      // lock-in flashes (one soft pop each)
      let flashI = 0;
      for (const e of lockList) {
        const age = ts - e.t;
        if (age < 0 || age > 0.8) continue;
        const k = Math.exp(-age * 6.5) * (0.4 + e.strength * 0.6);
        const hero = Math.abs(e.t - shots.lockEvent.t) < 0.05;
        glows.add(e.pos, 1.0, 0.72, 0.42, 5 * k, (hero ? 9 : 12) * (0.6 + age), 0, 0, 6);
        glows.add(e.pos, 0.75, 0.87, 1.0, 8 * k, hero ? 4 : 6, 1, e.t, 6);
        if (k * (hero ? 2 : 1) > flashI) { flashI = k * (hero ? 2 : 1); lights.flash.position.copy(e.pos).z += 8; }
      }
      lights.flash.color.setRGB(1.0, 0.78, 0.55);
      lights.flash.intensity = flashI * 1500;
      lights.flash.distance = 260;

      // gas venting as the clamps part
      const open = clampsAt(ts);
      if (ts > 28.3 && ts < 33) {
        for (let c = 0; c < clampPts.length; c++) {
          const p = clampPts[c];
          for (let j = 0; j < 16; j++) {
            const birth = 28.55 + j * 0.075 + ((c * 13) % 7) * 0.03;
            const age = ts - birth;
            if (age < 0 || age > 2.2) continue;
            const side = j % 2 ? 1 : -1;
            const spreadV = v3(noise(j * 7.7 + c, 1) * 4, side * (5 + (j % 5)), Math.sign(p.z - rig.C.z) * (2.5 + noise(j * 3.1, 2) * 3));
            tmp.copy(p).addScaledVector(spreadV, (1 - Math.exp(-age * 1.6)) / 1.6 + age * 0.15);
            const a = Math.sin(Math.PI * Math.min(1, age / 2.2) ** 0.6) * 0.075;
            glows.add(tmp, 0.7, 0.78, 0.95, a, 1.2 + age * 4.2, 2, j * 1.7 + c + age * 0.5, 1);
          }
          if (shotId === 'clamp' || shotId === 'ignition') {
            const blink = 0.55 + 0.45 * Math.sin(ts * 12 + c);
            const red = open < 0.5;
            glows.add(tmp2.copy(p), red ? 1.0 : 0.25, red ? 0.22 : 1.0, red ? 0.08 : 0.5, 1.6 * blink, 2.4, 0, 0, 4);
          }
        }
      }

      const p = powerAt(ts);
      if (p > 0.005 && p < 0.84) {
        const front = 345 - 690 * Math.min(1, p / 0.8);   // matches the hull lamps
        const fade = 1 - smooth(0.76, 0.84, p);
        for (let i = 0; i < wave.length; i++) {
          const q = wave[i];
          const d = (q.x - front) / 15;
          if (d < -1.2 || d > 2.6) continue;
          const k = Math.exp(-d * d * (d < 0 ? 4 : 0.9)) * fade;
          glows.add(q, 0.5, 0.74, 1.0, 3.4 * k, 4.2, 0, 0, 2);
          if (i % 5 === 0) glows.add(q, 0.4, 0.62, 1.0, 0.4 * k, 24, 0, 0, 7);
        }
      }

      // a cool light riding the wave, so the hull itself answers
      const riding = p > 0.005 && p < 0.84 ? smooth(0.005, 0.04, p) * (1 - smooth(0.78, 0.84, p)) : 0;
      lights.work.position.set(345 - 690 * Math.min(1, p / 0.8) + 8, rig.C.y + 14, rig.C.z + rig.halfWidth + 14);
      lights.work.color.setRGB(0.5, 0.72, 1.0);
      lights.work.intensity = 5200 * riding;
      lights.work.distance = 190;

      // engines: halo in each bell, then the ignition bloom
      const engines = rig.engines;
      let total = 0;
      for (let i = 0; i < engines.length; i++) {
        const e = engines[i];
        const th = throttleAt(ts, i);
        total += th;
        if (th <= 0.002) continue;
        tmp.setFromMatrixPosition(e.obj.matrixWorld);
        const spool = Math.min(th, 0.07) / 0.07;
        glows.add(tmp, 0.22, 0.52, 1.0, 1.3 * spool + th * 1.5, e.r * (1.15 + th * 0.9), 0, 0, e.r * 0.5);
        glows.add(tmp, 0.75, 0.9, 1.0, th * th * 4.5, e.r * 0.95, 0, 0, e.r * 0.7);
        const fire = ts - (IGNITION + ((i * 7) % 5) * 0.045);
        if (fire > 0 && fire < 1.4) {
          const k = Math.exp(-fire * 3.8) * smooth(0, 0.05, fire);
          glows.add(tmp, 0.65, 0.82, 1.0, 1.5 * k, e.r * (3.2 + fire * 5), 0, 0, e.r * 3);
          glows.add(tmp, 0.9, 0.95, 1.0, 2.2 * k, e.r * 2.8, 1, i, e.r * 3);
        }
      }
      const power = engines.length ? total / engines.length : 0;
      const off = shipOffset(ts);
      const ex = rig.engineCenter.x + off;
      const flick = 1 + 0.06 * noise(ts * 23, 8);
      lights.engA.position.set(ex - rig.engineSpread * 1.4, rig.engineCenter.y, rig.engineCenter.z);
      lights.engB.position.set(ex - rig.engineSpread * 6, rig.engineCenter.y, rig.engineCenter.z);
      lights.engA.color.setRGB(0.4, 0.66, 1.0);
      lights.engB.color.setRGB(0.3, 0.45, 1.0);
      const R2 = rig.engineSpread * rig.engineSpread;
      lights.engA.intensity = power * R2 * 11 * flick;
      lights.engB.intensity = power * R2 * 60 * flick;
      lights.engA.distance = rig.engineSpread * 22;
      lights.engB.distance = rig.engineSpread * 45;

      // dust motes close to the lens
      for (const m of motes) {
        tmp.copy(m.p).addScaledVector(m.drift, Math.sin(ts * 0.11 + m.ph));
        const d = tmp.distanceTo(cam);
        const small = m.size < 0.03;
        if (d > (small ? 12 : 70) || d < (small ? 0.12 : 2.5)) continue;
        const fade = small ? 1 - smooth(6, 12, d) : 1 - smooth(30, 70, d);
        const px = m.size / d;
        const blur = small && shotId === 'macro' ? Math.max(0, Math.abs(1 / d - 1 / Math.max(0.5, cam.distanceTo(rig.W)))) * 0.009 : 0;
        const size = m.size * (1 + Math.min(blur / Math.max(px, 1e-5), 6));
        glows.add(tmp, 0.9, 0.82, 0.72, (small ? 0.5 : 0.17) * fade * Math.pow(m.size / size, 1.2), size * 2.2, 0);
      }
    },
  };
}
