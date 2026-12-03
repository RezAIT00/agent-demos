// ───────────────────────── tiny people and humanoid robots ─────────────────────────
function boxGeo(w, h, d, ox = 0, oy = 0, oz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(ox, oy, oz);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3).fill(1);
  const ao = new Float32Array(n).fill(1);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.deleteAttribute('uv');
  return g;
}

const SHIRTS = ['#ff4f5e', '#ffb100', '#00b8a9', '#3f78ff', '#9d52ff', '#ff66bf', '#ffffff', '#2fc653', '#ff7a1f', '#19bfff', '#ffe03a', '#e8365d'];
const PANTS = ['#2b3d63', '#4a3552', '#f4efe2', '#2f6f6a', '#6a4630', '#37435a', '#b23a63'];
const SKINS = ['#ffd7b5', '#f1bd93', '#d99a6c', '#b0744a', '#83512f', '#f7c9a6'];
const HAIRS = ['#2a1a12', '#4b2e1a', '#8a5a2c', '#e8c36a', '#c4462c', '#111118', '#f0eee8', '#6b3fd0'];

function buildPeople() {
  const r = mulberry32(31415);
  const folk = [];
  const add = (o) => {
    const robot = !!o.robot;
    folk.push({
      ph: r(), scale: o.small ? 0.68 : r.range(0.92, 1.08), ry: 0, ...o,
      shirt: o.shirt || (robot ? '#f4f6fb' : r.pick(SHIRTS)), pants: o.pants || (robot ? '#aeb8cc' : r.pick(PANTS)),
      skin: robot ? '#eef1f8' : r.pick(SKINS), hair: robot ? '#f0b84a' : r.pick(HAIRS),
    });
  };

  const walkable = (x, z, y0) => {
    const i = ci(x, z);
    if (i < 0 || H[i] < -900 || WL[i] !== -999) return false;
    const g = H[i];
    if (y0 !== undefined && Math.abs(g - y0) > 3) return false;
    return !G.get(x, g, z) && !G.get(x, g + 1, z) && !G.get(x, g + 2, z) && coastDist(x, z) > 2;
  };
  // a closed stroll loop that stays on open ground
  const stroll = (x, z, a, b, ang, o = {}) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    const y0 = groundY(x, z);
    for (let k = 0; k < 14; k++) {
      const f = (k / 14) * TAU;
      const px = x + c * a * Math.cos(f) - s * b * Math.sin(f), pz = z + s * a * Math.cos(f) + c * b * Math.sin(f);
      if (!walkable(px, pz, y0)) return false;
    }
    const length = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    add({ kind: 'walk', x, z, a, b, ang, dir: r.sign(), laps: 1, steps: Math.max(6, Math.round(length / 1.5)), ...o });
    return true;
  };

  // walkers along the paths
  let n = 0;
  for (const line of PATH_LINES) {
    let acc = 0;
    for (let i = 1; i < line.length; i++) {
      acc += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
      if (acc < 4.6) continue;
      acc = 0;
      const ang = Math.atan2(line[i][1] - line[i - 1][1], line[i][0] - line[i - 1][0]);
      const lat = r.range(-1.6, 1.6);
      if (stroll(line[i][0] - Math.sin(ang) * lat, line[i][1] + Math.cos(ang) * lat, r.range(1.8, 4.2), r.range(0.45, 1.0), ang, r() < 0.13 ? { small: true } : {})) n++;
    }
  }
  // meadow strollers and families
  for (let k = 0, got = 0; k < 4000 && got < 120; k++) {
    const x = r.range(-150, 160), z = r.range(-30, 92);
    if (Math.hypot(x - L.valley.x, z - L.valley.z) < L.valley.r) continue;
    if (stroll(x, z, r.range(1.2, 3.4), r.range(0.8, 2), r.range(0, TAU))) got++;
  }
  // circuits round the plazas
  // Circuit walkers advance a whole number of slots per loop, so their looks repeat with that period
  // (walker i+adv is identical to walker i) and the 16 s seam is invisible.
  const circuit = (cx, cz, rad, adv, groups, y, robotSlot = -1) => {
    const count = adv * groups;
    const looks = Array.from({ length: adv }, (_, k) => ({ shirt: r.pick(SHIRTS), pants: r.pick(PANTS), skin: r.pick(SKINS), hair: r.pick(HAIRS), scale: r.range(0.92, 1.08), dr: r.range(-0.7, 0.7), sph: r(), robot: k === robotSlot }));
    for (let i = 0; i < count; i++) {
      const lk = looks[i % adv];
      add({ kind: 'orbit', cx, cz, rad: rad + lk.dr, y, ph: i / count, adv, n: count, sph: lk.sph, robot: lk.robot });
      const f = folk[folk.length - 1];
      f.scale = lk.scale;
      if (!lk.robot) { f.shirt = lk.shirt; f.pants = lk.pants; f.skin = lk.skin; f.hair = lk.hair; }
    }
  };
  circuit(L.plateau.x, L.plateau.z, 13.6, 5, 4, L.plateau.h, 3);
  circuit(L.plateau.x, L.plateau.z, 23.5, 3, 6, L.plateau.h, 1);
  circuit(L.fusion.x, L.fusion.z, 17.8, 5, 5, L.fusion.h, 2);
  circuit(L.elevator.x, L.elevator.z, 15.8, 4, 4, L.elevator.h, 0);

  // picnics on checked blankets
  const blankets = new VModel();
  const cloth = ['#ff5a6a', '#2fb4e8', '#ffc12e', '#8f6cf0', '#35c46a'];
  const picnicAt = [];
  for (let k = 0; k < 6000 && picnicAt.length < 17; k++) {
    const x = r.range(-150, 140), z = r.range(6, 88);
    if (picnicAt.some((p) => Math.hypot(p[0] - x, p[1] - z) < 11)) continue;
    const y = groundY(x, z);
    let ok = true;
    for (let a = -3; a <= 3 && ok; a += 1.5) for (let b = -3; b <= 3; b += 1.5) if (!walkable(x + a, z + b, y) || groundY(x + a, z + b) !== y) { ok = false; break; }
    if (!ok) continue;
    picnicAt.push([x, z]);
    const c = col(cloth[picnicAt.length % cloth.length]), w = col('#fff8ec');
    for (let a = -5; a < 5; a++) for (let b = -5; b < 5; b++) blankets.set(Math.floor(x * 2) + a, y * 2, Math.floor(z * 2) + b, ((a >> 1) + (b >> 1)) & 1 ? c : w);
    blankets.box(Math.floor(x * 2) - 1, y * 2 + 1, Math.floor(z * 2) - 1, Math.floor(x * 2) + 1, y * 2 + 3, Math.floor(z * 2) + 1, col('#b98446'));
    blankets.set(Math.floor(x * 2) + 2, y * 2 + 1, Math.floor(z * 2) + 1, col('#e8452f')); blankets.set(Math.floor(x * 2) - 3, y * 2 + 1, Math.floor(z * 2) + 2, col('#ffe9a8'));
    const num = r.int(3, 4);
    for (let i = 0; i < num; i++) {
      const a = (i / num) * TAU + r();
      add({ kind: 'sit', x: x + Math.cos(a) * 2.2, y: y + 0.45, z: z + Math.sin(a) * 2.2, ry: faceTo(Math.cos(a), Math.sin(a), 0, 0), small: i === 3 });
    }
    if (picnicAt.length % 3 === 1) add({ kind: 'serve', robot: true, x: x + 4.5, z, a: 1.0, b: 2.2, ang: 0, dir: 1, laps: 1, steps: 8 });
  }
  modelMesh(blankets, 0.5, { cast: false });

  // the beach: towels, parasols, loungers, strollers and swimmers
  const beach = new VModel();
  const towels = [];
  for (let k = 0; k < 5000 && towels.length < 22; k++) {
    const x = r.range(-84, 12), z = r.range(30, 66);
    const i = ci(x, z);
    if (i < 0 || SF[i] !== SURF.sand || WL[i] !== -999 || !walkable(x, z)) continue;
    if (towels.some((p) => Math.hypot(p[0] - x, p[1] - z) < 5)) continue;
    const y = H[i];
    if (groundY(x, z + 2) > y || groundY(x, z - 2) > y || waterAt(x, z + 2) !== -999) continue;
    towels.push([x, z]);
    const c = col(cloth[towels.length % cloth.length]);
    const X = Math.floor(x * 2), Z = Math.floor(z * 2);
    for (let a = -2; a < 2; a++) for (let b = -4; b < 4; b++) beach.set(X + a, y * 2, Z + b, (b & 2) ? c : col('#ffffff'));
    add({ kind: 'lounge', x, y: y + 0.75, z: z + 1.4, ry: r.range(-0.25, 0.25) });
    if (towels.length % 2 === 0) {
      const px = X + 5, pz = Z - 2;
      for (let h = 0; h < 9; h++) beach.set(px, y * 2 + h, pz, col('#f3efe4'));
      const c2 = col(cloth[(towels.length + 2) % cloth.length]);
      for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) {
        const d = Math.hypot(a, b);
        if (d <= 6.2) beach.set(px + a, y * 2 + 10 - Math.round(d * 0.4), pz + b, (Math.floor((Math.atan2(b, a) + Math.PI) * 1.27) & 1) ? c2 : col('#fff6e6'));
      }
    }
  }
  modelMesh(beach, 0.5);
  for (let k = 0, got = 0; k < 3000 && got < 16; k++) {
    const x = r.range(-84, 14), z = r.range(30, 68);
    const i = ci(x, z);
    if (i < 0 || SF[i] !== SURF.sand) continue;
    if (stroll(x, z, r.range(1.5, 3), r.range(0.5, 1.2), r.range(-0.4, 0.4), { shirt: r.pick(['#ff4f5e', '#19bfff', '#ffe03a', '#ff66bf']) })) got++;
  }
  const swimmers = [];
  for (let k = 0; k < 4000 && swimmers.length < 34; k++) {
    const x = r.range(-68, 3), z = r.range(40, 66);
    if (waterAt(x, z) !== 1 || coastDist(x, z) < 5 || distPoly(x, z, LAGOON) < 2.0) continue;
    if (swimmers.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.6)) continue;
    swimmers.push([x, z]);
    add({ kind: 'swim', x, z, y: 0.72, a: r.range(0.6, 2), dir: r.sign() });
  }

  // painters and their easels
  const easel = new VModel();
  easel.line([-4, 0, 1], [-1, 12, 0], 0.5, col('#8a5a36')); easel.line([4, 0, 1], [1, 12, 0], 0.5, col('#8a5a36')); easel.line([0, 0, -3], [0, 12, 0], 0.5, col('#8a5a36'));
  for (let x = -4; x < 4; x++) for (let y = 5; y < 12; y++) easel.set(x, y, 1, col(x === -4 || x === 3 || y === 5 || y === 11 ? '#ffffff' : y > 8 ? '#6aa8ff' : hash2(x, y) < 0.3 ? '#ffd23a' : '#58c24a'));
  let painters = 0;
  for (const [x, z] of [[-26, 42], [-108, 14], [30, -4], [-46, -30], [52, 52], [124, 60], [-148, 58], [10, 52], [118, -2], [-64, 40], [86, 40]]) {
    for (let k = 0; k < 40; k++) {
      const px = x + r.range(-4, 4), pz = z + r.range(-4, 4);
      const y = groundY(px, pz);
      if (!walkable(px, pz) || !walkable(px, pz + 3, y) || groundY(px, pz + 3) !== y) continue;
      const g = new THREE.Group(); g.position.set(px, y, pz); g.rotation.y = r.range(-0.4, 0.4); SCENE.add(g);
      modelMesh(easel, 0.32, { parent: g });
      add({ kind: 'paint', x: px + 0.7, y, z: pz + 2, ry: Math.PI + 0.2 });
      painters++;
      break;
    }
  }

  // humanoid robots at work in the gardens
  for (let k = 0, got = 0; k < 5000 && got < 34; k++) {
    const x = r.range(-150, 160), z = r.range(-30, 90);
    if (!walkable(x, z)) continue;
    add({ kind: 'garden', robot: true, x, y: groundY(x, z), z, ry: r.range(0, TAU) });
    got++;
  }
  for (let k = 0, got = 0; k < 4000 && got < 18; k++) {
    const x = r.range(-130, 150), z = r.range(-10, 80);
    if (stroll(x, z, r.range(2, 4), r.range(0.6, 1.4), r.range(0, TAU), { robot: true, kind: 'carry' })) got++;
  }

  // everything the landmarks asked for
  const harvest = [];
  for (const s of SPOTS) {
    if (s.kind === 'harvester') { harvest.push(s); continue; }
    if (s.kind === 'robotCarry') add({ kind: 'carry', robot: true, x: s.x, z: s.z, y: s.y, a: s.lx, b: s.lz, ang: 0, dir: 1, laps: 2, steps: 14 });
    else if (s.kind === 'robotServe' || s.kind === 'serve') add({ kind: 'serve', robot: true, x: s.x, z: s.z, y: s.y, a: s.lx, b: s.lz, ang: 0, dir: 1, laps: 1, steps: 12 });
    else add({ ...s });
  }
  for (const b of BALCONY) add({ kind: 'watch', x: b.x, y: b.y, z: b.z, ry: b.ry });

  // ── instanced rig ──
  const N = folk.length;
  const im = (geo, count) => {
    const m = new THREE.InstancedMesh(geo, MAT.matte, count);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
    m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
    SCENE.add(m);
    return m;
  };
  const legs = im(boxGeo(0.43, 1.18, 0.48, 0, -0.59, 0), N * 2);
  const torso = im(boxGeo(1.12, 1.18, 0.66, 0, 0.59, 0), N);
  const head = im(boxGeo(0.82, 0.8, 0.76, 0, 0.42, 0), N);
  const hair = im(mergeGeometries([boxGeo(0.94, 0.32, 0.9, 0, 0.88, -0.03), boxGeo(0.94, 0.5, 0.2, 0, 0.56, -0.44)]), N);
  const arms = im(boxGeo(0.34, 1.12, 0.4, 0, -0.5, 0), N * 2);
  const visor = new THREE.InstancedMesh(boxGeo(0.64, 0.22, 0.1, 0, 0.46, 0.41), new THREE.MeshBasicMaterial({ color: hdr('#5ff0ff', 3) }), N);
  visor.frustumCulled = false; SCENE.add(visor);
  const props = im(boxGeo(1, 1, 1), N);
  folk.forEach((f, i) => {
    const set = (m, j, c) => m.setColorAt(j, _c.set(c));
    set(torso, i, f.shirt); set(head, i, f.skin); set(hair, i, f.hair);
    set(legs, i * 2, f.pants); set(legs, i * 2 + 1, f.pants);
    set(arms, i * 2, f.robot ? f.shirt : f.shirt); set(arms, i * 2 + 1, f.shirt);
    set(props, i, f.kind === 'carry' ? r.pick(['#d99a4e', '#4fc3ff', '#ff8a5c', '#8fd44f']) : f.kind === 'serve' ? '#fff2c0' : f.kind === 'garden' ? '#37b9a0' : f.kind === 'read' ? '#e8483f' : f.kind === 'musician' ? ['#ff8a2a', '#ff4fb8', '#4fe9ff', '#ffd04a'][f.k % 4] : '#8a5a36');
    if (f.y === undefined && (f.kind === 'walk' || f.kind === 'carry' || f.kind === 'serve')) f.yAuto = true;
  });

  const root = new THREE.Matrix4(), tm = new THREE.Matrix4(), tor = new THREE.Matrix4(), hm = new THREE.Matrix4(), loc = new THREE.Matrix4(), tmp = new THREE.Matrix4();
  const part = (mesh, j, parent, x, y, z, rx, rz = 0, ry = 0, sx = 1, sy = 1, sz = 1) => {
    loc.copy(composeM(x, y, z, ry, rx, rz, sx, sy, sz));
    tmp.multiplyMatrices(parent, loc);
    mesh.setMatrixAt(j, tmp);
    return tmp;
  };
  animate((t, p) => {
    for (let i = 0; i < N; i++) {
      const f = folk[i];
      let x = f.x, y = f.y ?? 0, z = f.z, ry = f.ry, tilt = 0, drop = 0, lean = 0, legL = 0, legR = 0, aL = 0, aR = 0, sL = 0.08, sR = 0.08, headY = 0, prop = null;
      const w = TAU * (p * 8 + f.ph);
      switch (f.kind) {
        case 'walk': case 'carry': case 'serve': {
          const a = TAU * (f.dir * p * f.laps + f.ph);
          const c = Math.cos(f.ang), s = Math.sin(f.ang);
          const lx = f.a * Math.cos(a), lz = f.b * Math.sin(a);
          x = f.x + c * lx - s * lz; z = f.z + s * lx + c * lz;
          const dx = (-f.a * Math.sin(a)) * f.dir, dz = (f.b * Math.cos(a)) * f.dir;
          ry = Math.atan2(c * dx - s * dz, s * dx + c * dz);
          if (f.yAuto) y = groundY(x, z);
          const st = Math.sin(TAU * (p * f.steps * f.laps + f.ph));
          legL = st * 0.62; legR = -st * 0.62; aL = -st * 0.5; aR = st * 0.5;
          y += Math.abs(st) * 0.08;
          if (f.kind === 'carry') { aL = aR = -1.25; sL = sR = -0.05; prop = [0, 0.55, 0.9, 0.95, 0.75, 0.75]; }
          if (f.kind === 'serve') { aL = aR = -1.35; prop = [0, 0.72, 1.05, 1.35, 0.14, 0.75]; }
          break;
        }
        case 'orbit': {
          const a = TAU * (f.ph + p * f.adv / f.n);
          x = f.cx + Math.cos(a) * f.rad; z = f.cz + Math.sin(a) * f.rad;
          ry = Math.atan2(-Math.sin(a), Math.cos(a));
          const st = Math.sin(TAU * (p * 22 + f.sph));
          legL = st * 0.55; legR = -st * 0.55; aL = -st * 0.45; aR = st * 0.45;
          break;
        }
        case 'dance': {
          const beat = TAU * (p * 32 + f.ph * 0.25);
          y += Math.abs(Math.sin(beat / 2)) * 0.55;
          ry += Math.sin(TAU * (p * 8 + f.ph)) * 0.8;
          aL = -2.5 + Math.sin(beat) * 0.55; aR = -2.5 - Math.sin(beat) * 0.55;
          sL = sR = 0.42 + 0.25 * Math.sin(beat / 2);
          legL = 0.2 * Math.sin(beat); legR = -legL;
          if (f.ph > 0.6) { aL = -0.8 + 0.8 * Math.sin(beat / 2); aR = -aL - 1.6; }
          break;
        }
        case 'sit': case 'read': {
          drop = 0.85; legL = legR = -1.5;
          aL = aR = f.kind === 'read' ? -1.1 : -0.45 + 0.18 * Math.sin(w);
          if (f.kind === 'sit' && f.ph < 0.3) aR = -1.7 + 0.35 * Math.sin(TAU * (p * 6 + f.ph));
          lean = -0.06 + 0.05 * Math.sin(w * 0.5);
          headY = 0.35 * Math.sin(TAU * (p * 3 + f.ph));
          if (f.kind === 'read') prop = [0, 0.45, 0.82, 0.85, 0.12, 0.6];
          break;
        }
        case 'lounge': tilt = -1.52; legL = 0.06; legR = -0.04 + 0.1 * Math.sin(TAU * (p * 3 + f.ph)); sL = sR = 0.35; break;
        case 'swim': {
          const a = TAU * (f.dir * p + f.ph);
          x += Math.cos(a) * f.a; z += Math.sin(a) * f.a * 0.7;
          ry = Math.atan2(-Math.sin(a) * f.dir, Math.cos(a) * 0.7 * f.dir);
          y = f.y - 2.18 + 0.1 * Math.sin(TAU * (p * 12 + f.ph));
          lean = 0.22;
          aL = -mod(TAU * (p * 12 + f.ph), TAU); aR = -mod(TAU * (p * 12 + f.ph + 0.5), TAU);
          sL = sR = 0.5;
          break;
        }
        case 'paint': aR = -1.7 + 0.3 * Math.sin(TAU * (p * 10 + f.ph)); sR = -0.1 + 0.2 * Math.sin(TAU * (p * 7 + f.ph)); aL = -0.6; headY = 0.15 * Math.sin(w); break;
        case 'visitor': {
          const look = Math.sin(TAU * (p * 2 + f.ph));
          headY = 0.45 * look; ry += 0.12 * look;
          if (f.ph < 0.3) { aR = -1.65 + 0.12 * Math.sin(w); sR = 0.05; }
          else if (f.ph < 0.45) { aL = -2.1; aR = -2.1; sL = sR = -0.35; }
          lean = 0.1 + 0.06 * Math.sin(TAU * (p * 3 + f.ph));
          break;
        }
        case 'watch': {
          ry += 0.3 * Math.sin(TAU * (p * 2 + f.ph)); headY = 0.3 * Math.sin(TAU * (p * 3 + f.ph));
          if (f.ph < 0.22) { aR = -2.7; sR = 0.45 + 0.35 * Math.sin(TAU * p * 20 + f.ph * 9); }
          break;
        }
        case 'think': aR = -2.2; sR = -0.45; aL = -0.7; headY = 0.2 * Math.sin(TAU * (p * 2 + f.ph)); break;
        case 'musician': {
          const beat = TAU * (p * 32 + f.k * 0.25);
          y += Math.abs(Math.sin(beat / 2)) * 0.22;
          aL = -1.1; aR = -0.9 + 0.35 * Math.sin(beat);
          sL = -0.1; lean = 0.08 * Math.sin(beat / 2);
          prop = f.k === 1 ? [0, -0.1, 1.05, 1.5, 0.9, 1.1] : f.k === 3 ? [0.1, 1.5, 0.75, 0.16, 0.9, 0.16] : [0.1, 0.4, 0.6, 1.35, 0.62, 0.24];
          break;
        }
        case 'garden': {
          lean = 0.55 + 0.18 * Math.sin(TAU * (p * 6 + f.ph));
          aL = -1.0 + 0.25 * Math.sin(TAU * (p * 12 + f.ph)); aR = -1.2 - 0.3 * Math.sin(TAU * (p * 12 + f.ph));
          prop = [0.45, -0.1, 0.95, 0.5, 0.42, 0.5];
          break;
        }
      }
      root.copy(composeM(x, y, z, ry, 0, 0, f.scale));
      if (tilt) { loc.makeRotationX(tilt); root.multiply(loc); }
      const hip = 1.18 - drop;
      part(legs, i * 2, root, -0.27, hip, 0, legL);
      part(legs, i * 2 + 1, root, 0.27, hip, 0, legR);
      tor.copy(part(torso, i, root, 0, hip, 0, lean));
      hm.copy(part(head, i, tor, 0, 1.18, 0, -lean * 0.5, 0, headY));
      hair.setMatrixAt(i, hm);
      visor.setMatrixAt(i, f.robot ? hm : ZERO_M);
      part(arms, i * 2, tor, -0.74, 1.06, 0, aL, -sL);
      part(arms, i * 2 + 1, tor, 0.74, 1.06, 0, aR, sR);
      if (prop) part(props, i, tor, prop[0], prop[1], prop[2], 0, 0, 0, prop[3], prop[4], prop[5]);
      else props.setMatrixAt(i, ZERO_M);
    }
    for (const m of [legs, torso, head, hair, arms, visor, props]) m.instanceMatrix.needsUpdate = true;
  });

  // harvester robots on the farm terraces
  const hv = new VModel();
  hv.box(-3, 1, -2, 3, 5, 2, gloss('#ff9a2a')); hv.box(-2, 5, -2, 2, 7, 2, gloss('#fafbff')); hv.box(-1, 5, 2, 1, 7, 3, glow('#6ff2ff', 3));
  hv.box(-4, 0, -2, -2, 2, 2, col('#39405a')); hv.box(2, 0, -2, 4, 2, 2, col('#39405a')); hv.set(0, 7, 0, col('#39405a')); hv.set(0, 8, 0, glow('#ffb347', 3.5));
  const ha = new VModel(); ha.box(-1, -1, 0, 0, 0, 6, col('#dfe4ee')); ha.box(-2, -2, 6, 1, 1, 7, col('#46c46a'));
  const hI = new Inst(hv, 0.34, harvest.length), haI = new Inst(ha, 0.34, harvest.length * 2);
  animate((t, p) => {
    harvest.forEach((s, i) => {
      const a = TAU * (p + i * 0.173);
      let x = s.x + Math.sin(a) * s.lx * 0.7;
      if (groundY(x, s.z) !== s.y) x = s.x;
      root.copy(composeM(x, s.y, s.z, Math.cos(a) > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0, 1));
      hI.set(i, root);
      for (let k = 0; k < 2; k++) {
        loc.copy(composeM((k ? 1 : -1) * 1.15, 1.25, 0.3, 0, 0.45 + 0.4 * Math.sin(TAU * (p * 14 + k * 0.5 + i * 0.2)), 0, 1));
        haI.set(i * 2 + k, tmp.multiplyMatrices(root, loc));
      }
    });
    hI.commit(); haI.commit();
  });

  // wingsuit gliders
  const wcol = ['#ff4f5e', '#ffb100', '#00c2b2', '#5a7cff', '#d455ff', '#ff6ab0', '#46cf4f'];
  const suits = wcol.map((c) => {
    const m = new VModel();
    const w = col(c), w2 = col('#fff4e0'), body = col('#2b3552'), skin = col('#f1bd93');
    m.box(-1, 0, -5, 1, 2, 3, body); m.box(-1, 0, 3, 1, 2, 5, skin); m.box(-1, 2, 3, 1, 3, 5, col('#ffffff'));
    for (let x = 1; x < 9; x++) {
      const back = -5 + Math.round(x * 0.35), front = 2 - Math.round(x * 0.45);
      for (let z = back; z <= front; z++) { m.set(x, 1, z, x % 3 === 0 ? w2 : w); m.set(-x - 1, 1, z, x % 3 === 0 ? w2 : w); }
    }
    m.box(-3, 0, -8, -1, 1, -5, body); m.box(1, 0, -8, 3, 1, -5, body); m.box(-1, 1, -8, 1, 2, -5, w);
    return m;
  });
  const loops = [
    [-40, 30, 60, 46, 22, 0.0, 1], [-40, 30, 60, 46, 22, 0.06, 1], [-40, 33, 60, 46, 22, 0.12, 1], [80, 52, -10, 60, 34, 0.3, -1], [80, 52, -10, 60, 34, 0.36, -1],
    [-110, 42, -30, 40, 30, 0.5, 1], [-110, 42, -30, 40, 30, 0.57, 1], [20, 26, 30, 70, 38, 0.75, -1], [120, 34, 40, 36, 26, 0.15, 1], [120, 34, 40, 36, 26, 0.21, 1],
    [10, 62, -50, 90, 34, 0.9, 1], [10, 62, -50, 90, 34, 0.95, 1], [-90, 24, 50, 30, 20, 0.42, -1], [50, 38, 20, 28, 18, 0.66, 1],
  ];
  const gliders = loops.map((lp, i) => {
    const g = new THREE.Group(); SCENE.add(g);
    modelMesh(suits[i % suits.length], 0.27, { parent: g });
    const trail = new Ribbon(18, wcol[i % wcol.length], 0.9);
    const pts = Array.from({ length: 18 }, () => v3());
    return { g, trail, pts, lp };
  });
  const q = v3();
  animate((t, p) => {
    for (const o of gliders) {
      const [cx, cy, cz, rx, rz, ph, dir] = o.lp;
      const at = (pp, out) => { const a = TAU * (dir * pp + ph); return out.set(cx + Math.cos(a) * rx, cy + 5 * Math.sin(a * 3), cz + Math.sin(a) * rz); };
      at(p, o.g.position); at(p + 0.003, q);
      o.g.lookAt(q); o.g.rotateZ(-0.4 * dir);
      for (let k = 0; k < 18; k++) at(p - 0.001 - k * 0.0013, o.pts[k]);
      o.trail.update(o.pts, () => 0.45, (u) => (1 - u) * 0.55);
    }
  });

  // personal bubble pods
  const bubbleMat = glassMaterial('#d8f3ff', 0.09, 0.8);
  const sphere = new THREE.SphereGeometry(2.1, 28, 20);
  const seat = new VModel();
  seat.cyl(0, 0, 4.4, 0, 1, gloss('#ffffff')); seat.cyl(0, 0, 5, 0, 1, glow('#69ecff', 2.4), 4.1); seat.box(-2, 1, -3, 2, 3, -1, col('#f2b21f'));
  const pods = [
    [-20, 20, 40, 30, 10, 0.0], [60, 26, 40, 22, 16, 0.2], [-70, 30, -4, 20, 24, 0.4], [30, 32, -4, 36, 22, 0.55], [100, 30, -30, 30, 18, 0.7],
    [-120, 22, 34, 22, 18, 0.85], [130, 24, 20, 20, 22, 0.1], [-40, 40, -40, 30, 14, 0.33], [76, 18, 66, 22, 12, 0.62], [-100, 16, 76, 20, 8, 0.9],
  ].map(([cx, cy, cz, rx, rz, ph], i) => {
    const g = new THREE.Group(); SCENE.add(g);
    modelMesh(seat, 0.3, { parent: g, origin: [0, -1.4, 0] });
    const rider = new THREE.Group(); rider.position.set(0, -1.1, 0); g.add(rider);
    modelMesh(personModel(r.pick(SHIRTS), '#34456a'), 0.16, { parent: rider });
    const shell = new THREE.Mesh(sphere, bubbleMat); shell.renderOrder = 6; g.add(shell);
    return { g, cx, cy, cz, rx, rz, ph, dir: i % 2 ? 1 : -1 };
  });
  animate((t, p) => {
    for (const o of pods) {
      const a = TAU * (o.dir * p + o.ph);
      o.g.position.set(o.cx + Math.cos(a) * o.rx, o.cy + 2.2 * Math.sin(a * 2), o.cz + Math.sin(a) * o.rz);
      o.g.rotation.y = Math.atan2(-Math.sin(a) * o.rx * o.dir, Math.cos(a) * o.rz * o.dir);
    }
  });
  return { count: N, painters, picnics: picnicAt.length, swimmers: swimmers.length };
}
