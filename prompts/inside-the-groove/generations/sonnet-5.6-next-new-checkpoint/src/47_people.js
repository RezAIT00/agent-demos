// ============================================================================
// The citizens: 1.75 m tall, articulated in the vertex shader (walk, run, stand,
// raise a lantern, point, sit, stoop to a telescope), with their children and
// dogs. They live at their own pace while the record turns 10,000x slower.
// Instance tint = (pose + phase, path length, colour seed, speed).
// ============================================================================
const People = (() => {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const P = new THREE.Vector3();
  const mat = (c, r, t, id, e = 0) => ({ c, r, t, id, e });

  // part ids: 0 body, 1 head, 2 left arm, 3 right arm, 4 left leg, 5 right leg, 6 lantern
  function citizen(kind, holds, lod) {
    const g = new GB();
    const robe = (id) => mat([0.3, 0.3, 0.3], 0.82, 3, id);
    const dark = (id) => mat([0.035, 0.028, 0.026], 0.8, 0, id);
    const skin = (id) => mat([0.34, 0.19, 0.12], 0.6, 9, id);
    const hair = mat([0.016, 0.012, 0.010], 0.5, 0, 1);
    const flame = mat([1.0, 0.50, 0.15], 0.8, 7, 6, 6.5);
    const long = kind === 0 || kind === 2;
    if (lod === 2) {
      g.box(0, 0.45, 0, 0.26, 0.9, 0.16, dark(0), { bevel: 0 });
      g.box(0, 1.13, 0, 0.42, 0.62, 0.26, robe(0), { bevel: 0 });
      g.box(0, 1.6, 0, 0.22, 0.24, 0.22, skin(1), { bevel: 0 });
      if (holds) g.sphere(0.27, 0.62, 0.2, 0.15, flame, 5, 3);
      return g.build();
    }
    const seg = lod ? 5 : 9;
    for (const [s, id] of [[-1, 4], [1, 5]]) {
      g.cyl(s * 0.1, 0.5, 0, 0.055, 0.082, 0.86, lod ? 4 : 7, dark(id));
      if (!lod) g.box(s * 0.105, 0.045, 0.045, 0.11, 0.09, 0.24, mat([0.02, 0.014, 0.01], 0.45, 0, id), { bevel: 0.03 });
    }
    const hem = long ? 0.46 : 0.84;
    const prof = long
      ? [[0.27, 0.46], [0.235, 0.72], [0.17, 1.0], [0.215, 1.28], [0.2, 1.4], [0.075, 1.5], [0.05, 1.54]]
      : [[0.2, 0.84], [0.17, 1.02], [0.225, 1.28], [0.205, 1.4], [0.075, 1.5], [0.05, 1.54]];
    g.lathe(0, 0, 0, prof, seg + (lod ? 0 : 3), robe(0));
    if (!lod) {
      g.cyl(0, 1.0, 0, 0.19, 0.185, 0.09, 12, mat([0.3, 0.3, 0.3], 0.7, 3, 0.2));
      g.cyl(0, hem + 0.03, 0, long ? 0.275 : 0.205, long ? 0.268 : 0.2, 0.05, 12, dark(0), { open: true });
    }
    g.sphere(0, 1.63, 0.005, 0.118, skin(1), lod ? 6 : 12, lod ? 4 : 9, V(0.95, 1.08, 1));
    g.sphere(0, 1.655, -0.022, 0.126, hair, lod ? 6 : 12, lod ? 3 : 7, V(1, 0.96, 1.02));
    if (kind === 0) g.cyl(0, 1.775, 0, 0.30, 0.015, 0.14, lod ? 7 : 16, mat([0.42, 0.29, 0.12], 0.75, 4, 1));
    else if (kind === 1 && !lod) g.sphere(0, 1.75, -0.07, 0.065, hair, 8, 6);
    else if (kind === 2) g.sphere(0, 1.67, -0.035, 0.152, mat([0.3, 0.3, 0.3], 0.85, 3, 1), lod ? 6 : 12, lod ? 4 : 8, V(1, 1.05, 0.96));
    for (const [s, id] of [[-1, 2], [1, 3]]) {
      g.cyl(s * 0.262, 1.09, 0, 0.043, 0.067, 0.64, lod ? 4 : 7, robe(id), { q: new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), s * 0.07) });
      if (!lod) g.sphere(s * 0.285, 0.755, 0, 0.044, skin(id), 7, 5);
    }
    if (holds) {
      if (!lod) {
        g.beam(V(0.27, 0.77, 0), V(0.27, 0.66, 0), 0.008, dark(6), 3);
        g.cyl(0.27, 0.665, 0, 0.06, 0.05, 0.03, 8, dark(6));
        g.cyl(0.27, 0.37, 0, 0.05, 0.06, 0.03, 8, dark(6));
      }
      g.sphere(0.27, 0.52, 0, 0.125, flame, lod ? 6 : 12, lod ? 4 : 9, V(1, 1.2, 1));
    }
    return g.build();
  }

  function dog(lod, ball) {
    const g = new GB();
    const fur = mat([0.19, 0.105, 0.045], 0.85, 3, 0);
    const furD = (id) => mat([0.09, 0.052, 0.028], 0.85, 3, id);
    g.sphere(0, 0.42, 0, 0.17, fur, lod ? 6 : 12, lod ? 4 : 8, V(1, 0.95, 1.9));
    g.sphere(0, 0.58, 0.34, 0.12, fur, lod ? 6 : 12, lod ? 4 : 8);
    g.box(0, 0.545, 0.47, 0.085, 0.075, 0.12, furD(0), { bevel: lod ? 0 : 0.03 });
    for (const s of [-1, 1]) g.box(s * 0.075, 0.7, 0.31, 0.035, 0.11, 0.07, furD(0), { bevel: 0 });
    for (const [x, z, id] of [[-0.09, 0.2, 4], [0.09, 0.2, 5], [-0.09, -0.2, 5], [0.09, -0.2, 4]]) g.cyl(x, 0.2, z, 0.03, 0.045, 0.4, lod ? 4 : 6, furD(id));
    g.beam(V(0, 0.48, -0.3), V(0, 0.72, -0.47), 0.03, furD(3), 5);
    if (ball) {
      // a ball of lint, just out of reach
      const r = U.rng(99);
      g.sphere(0, 0.17, 1.5, 0.13, mat([0.28, 0.30, 0.36], 0.9, 3, 9), 10, 8);
      for (let i = 0; i < (lod ? 8 : 34); i++) {
        const d = V(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        g.beam(V(0, 0.17, 1.5).addScaledVector(d, 0.11), V(0, 0.17, 1.5).addScaledVector(d, 0.2 + r() * 0.05), 0.006, mat([0.42, 0.40, 0.44], 0.9, 3, 9), 3);
      }
    }
    return g.build();
  }

  const ROT = /* glsl */`
    vec3 rotX(vec3 p, float yp, float th){ float c = cos(th), s = sin(th), y = p.y - yp; return vec3(p.x, yp + y*c - p.z*s, y*s + p.z*c); }
  `;
  const ANIM = /* glsl */`
  {
    float pose = floor(aTint.x + 0.001), ph = fract(aTint.x), t = uTime;
    float armL = 0.05*sin(t*0.7 + ph*3.0), armR = 0.04*sin(t*0.9 + ph*5.0);
    float legL = 0.0, legR = 0.0, bob = 0.0, along = 0.0, face = 1.0, sit = 0.0, lean = 0.0;
    #ifdef HOLDS
    armR = -1.05 + 0.06*sin(t*1.3 + ph*9.0);
    #endif
    if(pose == 1.0 || pose == 5.0 || pose == 7.0){
      float spd = aTint.w, L = max(aTint.y, 1.0);
      if(pose == 7.0) along = t*spd;
      else { float cyc = fract(t*spd/(2.0*L) + ph); along = L*(cyc < 0.5 ? cyc*2.0 : 2.0 - cyc*2.0) - 0.5*L; face = cyc < 0.5 ? 1.0 : -1.0; }
      float st = t*spd*(pose == 5.0 ? 3.4 : 4.4) + ph*31.0;
      float sw = sin(st)*(pose == 5.0 ? 0.85 : 0.48);
      legL = sw; legR = -sw; armL = -sw*0.75;
      #ifndef HOLDS
      armR = sw*0.75;
      #endif
      bob = abs(cos(st))*(pose == 5.0 ? 0.08 : 0.035);
      lean = pose == 5.0 ? 0.2 : 0.04;
    }
    if(pose == 2.0 || (pose == 7.0 && fract(ph*5.0) > 0.35)) armR = -2.35 + 0.16*sin(t*1.6 + ph*9.0);
    if(pose == 3.0) armL = -2.55 + 0.3*sin(t*5.0 + ph*20.0)*step(0.5, fract(ph*7.0));
    if(pose == 4.0){ legL = -1.45; legR = -1.4 + 0.22*sin(t*2.2 + ph*5.0); sit = 0.44; }
    if(pose == 6.0){ lean = 0.42; armL = -1.15; armR = -1.15; }
    if(aId == 4.0 || aId == 5.0){ float th = aId == 4.0 ? legL : legR; p = rotX(p, 0.92, th); n = rotX(n, 0.0, th); }
    else {
      if(aId == 2.0){ p = rotX(p, 1.40, armL); n = rotX(n, 0.0, armL); }
      if(aId == 3.0){ p = rotX(p, 1.40, armR); n = rotX(n, 0.0, armR); }
      if(aId == 6.0){ vec3 hand = vec3(0.27, 0.77, 0.0); p += rotX(hand, 1.40, armR) - hand; p.z += sin(t*2.3 + ph*13.0)*0.015; }
      if(aId == 1.0){
        float a = sin(t*0.45 + ph*17.0)*0.5;
        float c = cos(a), s = sin(a);
        p.xz = mat2(c, s, -s, c)*p.xz; n.xz = mat2(c, s, -s, c)*n.xz;
        if(pose == 2.0 || pose == 3.0){ p = rotX(p, 1.55, -0.3); n = rotX(n, 0.0, -0.3); }
      }
      if(lean != 0.0 && aId != 6.0){ p = rotX(p, 0.92, lean); n = rotX(n, 0.0, lean); }
    }
    p.x += sin(t*0.6 + ph*11.0)*0.012*p.y;
    p.y += bob - sit;
    p.x *= face; p.z *= face; n.x *= face; n.z *= face;
    p.z += along;
  }`;
  const DOG_ANIM = /* glsl */`
  {
    float pose = floor(aTint.x + 0.001), ph = fract(aTint.x), t = uTime;
    float along = 0.0, face = 1.0, sw = 0.0, bob = 0.0;
    float spd = aTint.w, L = max(aTint.y, 1.0);
    if(pose == 1.0 || pose == 5.0){
      float cyc = fract(t*spd/(2.0*L) + ph); along = L*(cyc < 0.5 ? cyc*2.0 : 2.0 - cyc*2.0) - 0.5*L; face = cyc < 0.5 ? 1.0 : -1.0;
      float st = t*spd*(pose == 5.0 ? 5.5 : 9.0) + ph*31.0;
      sw = sin(st)*(pose == 5.0 ? 0.8 : 0.45); bob = abs(cos(st))*(pose == 5.0 ? 0.09 : 0.02);
    }
    if(aId == 4.0 || aId == 5.0){ float th = aId == 4.0 ? sw : -sw; p = rotX(p, 0.40, th); n = rotX(n, 0.0, th); }
    if(aId == 3.0){ float a = sin(t*11.0 + ph*9.0)*0.5*(p.y - 0.46)*3.0; p.x += a*0.25; }
    if(aId == 9.0){
      float a = along*face/0.14 + t*2.0;
      vec3 q = p - vec3(0.0, 0.17, 1.5);
      float c = cos(a), s = sin(a); q.yz = mat2(c, s, -s, c)*q.yz;
      p = q + vec3(0.0, 0.17 + abs(sin(t*5.0 + ph*7.0))*0.18, 1.5);
    } else p.y += bob;
    p.x *= face; p.z *= face; n.x *= face; n.z *= face;
    p.z += along;
  }`;
  const SURF = /* glsl */`
    if(type == 3.0){
      if(vId < 6.5){
        float h = fract(vTint.z + (vId > 0.1 && vId < 0.5 ? 0.37 : 0.0));
        vec3 dye = h < 0.14 ? vec3(0.33,0.035,0.022) : h < 0.28 ? vec3(0.45,0.22,0.035) : h < 0.42 ? vec3(0.030,0.065,0.19) :
                   h < 0.56 ? vec3(0.025,0.13,0.12) : h < 0.70 ? vec3(0.50,0.40,0.22) : h < 0.80 ? vec3(0.16,0.030,0.10) :
                   h < 0.90 ? vec3(0.58,0.52,0.40) : vec3(0.075,0.12,0.045);
        dye = mix(vec3(dot(dye, vec3(0.333))), dye, 0.72)*0.55;       // dyed wool, not plastic
        if(dot(vC, vec3(1.0)) > 0.8) alb = dye*(0.8 + 0.4*vnoise3(P*9.0));
      }
    }
    if(type == 9.0) alb *= 0.55 + 0.9*fract(vTint.z*7.31);
    if(type == 7.0) emis *= 0.9 + 0.1*sin(uTime*6.0 + vTint.x*43.0);
  `;

  function build(stage) {
    const rnd = U.rng(5150);
    const R = (a, b) => a + (b - a) * rnd();
    const I = City.info;
    const { cA, cB, inset, yawRim, faceOut, roomAt } = I;
    const eS = World.edgeS;

    const mk = (anim, holds) => {
      const m = objectMaterial({ tint: true, decl: ROT, anim, surf: SURF });
      if (holds) { m.defines.HOLDS = 1; m.userData.shadow.defines.HOLDS = 1; }
      return m;
    };
    const free = mk(ANIM, false), hold = mk(ANIM, true), dogMat = mk(DOG_ANIM, false);
    const all = [];
    const S = (geos, m) => { const s = new Scatter({ geos, mat: m, dist: [95, 300, 640], cast: [true, false, false], cell: 120, keepNear: 130, pad: 14 }); all.push(s); return s; };
    const holders = [0, 1, 2, 3].map((k) => S([citizen(k, true, 0), citizen(k, true, 1), citizen(k, true, 2)], hold));
    const others = [0, 1, 2, 3].map((k) => S([citizen(k, false, 0), citizen(k, false, 1), citizen(k, false, 2)], free));
    const dogs = S([dog(0, false), dog(1, false), null], dogMat);
    const chasers = S([dog(0, true), dog(1, true), null], dogMat);

    const lights = stage.lights, glows = stage.glows;
    const eyes = [];
    for (let t = 0; t <= 41; t += 0.25) {
      const p = Cam.survey(t), inv = World.recordMatrix(t).invert();
      const q = p.pos.clone().applyMatrix4(inv);
      if (q.y < 12) eyes.push(q);
    }
    const inLens = (x, y, z) => eyes.some((e) => (e.x - x) ** 2 + (e.z - z) ** 2 < 9 && e.y < y + 3.2);

    let count = 0;
    // pose: 0 stand, 1 walk, 2 raise lantern, 3 point/wave, 4 sit, 5 run, 6 stoop, 7 procession
    const person = (s, c, y, yaw, pose, { lantern = rnd() < 0.45, L = 0, speed = 1, scale = null, light = true } = {}) => {
      World.sc(s, c, y, P);
      if (inLens(P.x, y, P.z)) return;
      const child = scale !== null && scale < 0.8;
      const k = child ? (rnd() < 0.5 ? 1 : 3) : Math.floor(rnd() * 4);
      const sc = scale ?? R(0.96, 1.03);
      (lantern ? holders : others)[k].add(P.x, P.y, P.z, yaw, sc, [pose + rnd() * 0.985, L, rnd(), speed]);
      count++;
      if (lantern && light && (pose === 0 || pose === 2)) {
        const up = pose === 2 ? 1.6 : 0.85, fwd = pose === 2 ? 0.45 : 0.55;
        const x = P.x + (Math.cos(yaw) * 0.27 + Math.sin(yaw) * fwd) * sc, z = P.z + (-Math.sin(yaw) * 0.27 + Math.cos(yaw) * fwd) * sc;
        glows.add(x, y + up * sc, z, 1.25, 0.6, 0.18, 0.11);
        if (rnd() < 0.3) lights.add(x, y + up * sc, z, 0, 7.5, [6.5, 3.1, 0.9, rnd()]);
      }
    };
    const along = (s) => s / World.r0 + Math.PI / 2;           // yaw facing +s

    // ---- crowds on the cliff edges, watching the Passing
    const crowd = (j, side, s0, s1, density) => {
      let s = s0;
      while (s < s1) {
        const clump = U.noise1(s * 0.045 + j * 9 + side * 4, 71);
        const n = clump > -0.15 ? 1 + Math.floor(rnd() * 3) : rnd() < 0.3 ? 1 : 0;
        for (let i = 0; i < n; i++) {
          const ss = s + R(-0.6, 0.6), c = inset(j, side, ss, 0.85 + i * R(0.7, 1.15));
          if (roomAt(ss, c, 0.2) < 0.2) continue;
          const k = rnd();
          const yaw = faceOut(j, side, ss) + R(-0.5, 0.5);
          if (k < 0.34) person(ss, c, 0, yaw, 2, { lantern: true });
          else if (k < 0.56) person(ss, c, 0, yaw, 0, { lantern: true });
          else if (k < 0.70) person(ss, c, 0, yaw, 3, { lantern: false });
          else if (k < 0.9) person(ss, c, 0, yaw, 0, { lantern: false });
          else person(ss, c, 0, yaw, 0, { lantern: false, scale: R(0.58, 0.72) });
        }
        s += R(0.75, 1.35) / density;
      }
    };
    crowd(0, 1, -500, 2600, 0.9);
    crowd(1, -1, -500, 2600, 0.9);
    crowd(1, 1, eS - 260, eS + 360, 0.8);
    crowd(2, -1, eS - 260, eS + 360, 0.8);
    crowd(1, 1, eS + 760, eS + 1500, 0.45);
    crowd(2, -1, eS + 760, eS + 1500, 0.45);
    crowd(0, 1, 2600, 4200, 0.25);
    crowd(1, -1, 2600, 4200, 0.25);

    // ---- processions with raised lanterns, walking toward the Passing
    const procession = (j, side, s0, s1, depth, spacing) => {
      for (let s = s0; s < s1; s += spacing * R(0.85, 1.15)) {
        const c = inset(j, side, s, depth + R(-0.35, 0.35));
        if (roomAt(s, c, 0.2) < 0.2) continue;
        person(s, c, 0, s / World.r0 - Math.PI / 2, 7, { lantern: true, speed: 0.75, scale: rnd() < 0.12 ? R(0.6, 0.72) : null });
      }
    };
    procession(0, 1, 340, 1180, 4.4, 1.5);
    procession(1, -1, 668, 735, 2.9, 1.35);
    procession(1, -1, 742, 900, 4.6, 1.7);

    // ---- everyday life on every promenade and street
    for (let j = I.J0; j <= I.J1; j++) {
      for (const side of [1, -1]) {
        if (j === -1 && side < 0) continue;
        for (let s = I.S0 + R(0, 8); s < I.S1; s += R(5, 15)) {
          const L = R(6, 14);
          person(s, inset(j, side, s, R(3.0, 6.2)), 0, along(s) + yawRim(j, side, s) - s / World.r0, 1,
            { L, speed: R(0.6, 1.25), scale: rnd() < 0.1 ? R(0.58, 0.72) : null });
          if (rnd() < 0.03) {
            const c = inset(j, side, s, R(2, 6));
            World.sc(s + 3, c, 0, P);
            dogs.add(P.x, P.y, P.z, along(s), R(0.85, 1.15), [1 + rnd() * 0.98, R(8, 16), rnd(), R(1.0, 1.7)]);
          }
        }
        for (let s = I.S0 + R(0, 8); s < I.S1; s += R(7, 19)) {
          if (cB(j, s) - cA(j, s) < 44 || I.isReserved(j, s, 3)) continue;
          person(s, inset(j, side, s, R(17.2, 20.4)), 0, along(s), 1, { L: R(6, 13), speed: R(0.6, 1.2), scale: rnd() < 0.12 ? R(0.58, 0.72) : null });
        }
      }
    }

    // ---- plazas
    for (const q of I.plazas) {
      const groups = 4 + Math.floor(rnd() * 4);
      for (let k = 0; k < groups; k++) {
        const th = rnd() * 6.283, rr = R(0.35, 0.85);
        const gs = q.s + Math.cos(th) * q.half * rr, gc = q.c + Math.sin(th) * q.depth * rr;
        const n = 2 + Math.floor(rnd() * 4);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283 + rnd();
          const s = gs + Math.cos(a) * 1.1, c = gc + Math.sin(a) * 1.1;
          person(s, c, 0, Math.atan2(gs - s, gc - c) + s / World.r0, 0, { light: rnd() < 0.5, scale: rnd() < 0.15 ? R(0.58, 0.72) : null });
        }
      }
      for (let k = 0; k < 14; k++) {
        const s = q.s + R(-0.8, 0.8) * q.half, c = q.c + R(-0.8, 0.8) * q.depth;
        person(s, c, 0, rnd() * 6.283, 1, { L: R(3, 8), speed: R(0.5, 1.1) });
      }
      for (let k = 0; k < 3; k++) {
        const s = q.s + R(-0.6, 0.6) * q.half, c = q.c + R(-0.6, 0.6) * q.depth, yaw = rnd() * 6.283;
        for (let i = 0; i < 2; i++) person(s + i * 1.2, c + i * 0.5, 0, yaw, 5, { L: R(5, 9), speed: R(2.2, 3.0), scale: R(0.56, 0.68), lantern: false });
        World.sc(s - 1.5, c, 0, P);
        if (k === 0) chasers.add(P.x, P.y, P.z, yaw, 1, [5 + rnd() * 0.98, R(7, 11), rnd(), R(2.4, 3.1)]);
      }
      // people sitting on the plaza's raised ring
      for (let k = 0; k < 10; k++) {
        const th = rnd() * 6.283;
        const s = q.s + Math.cos(th) * q.half * 0.47, c = q.c + Math.sin(th) * q.depth * 0.47;
        person(s, c, 0.02, Math.atan2(s - q.s, c - q.c) + s / World.r0, 4, { lantern: false });
      }
    }

    // ---- vendors and their customers
    for (const st of I.stalls) {
      const place = (x, z, yawOff, pose, opt) => {
        const s = st.s + (Math.cos(st.yaw - st.s / World.r0) * x + Math.sin(st.yaw - st.s / World.r0) * z);
        const c = st.c + (-Math.sin(st.yaw - st.s / World.r0) * x + Math.cos(st.yaw - st.s / World.r0) * z);
        person(s, c, 0, st.yaw + yawOff, pose, opt);
      };
      place(R(-0.8, 0.8), -0.15, 0, 0, { lantern: false });
      const n = 1 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) place(-1.1 + i * 1.0 + R(-0.2, 0.2), R(1.75, 2.5), Math.PI + R(-0.3, 0.3), 0, { light: false, scale: rnd() < 0.2 ? R(0.58, 0.72) : null });
    }

    // ---- watchers at their telescopes
    for (const t of I.scopes) {
      const rel = t.yaw - t.s / World.r0;
      person(t.s - Math.sin(rel) * 0.8, t.c - Math.cos(rel) * 0.8, 0, t.yaw, 6, { lantern: false });
      if (rnd() < 0.6) person(t.s - Math.sin(rel) * 1.6 + 0.9, t.c - Math.cos(rel) * 1.6, 0, t.yaw, 3, { lantern: false, scale: R(0.58, 0.75) });
    }

    // ---- on the balconies of the cliff homes
    for (const h of I.cliffs) {
      if (rnd() > 0.4) continue;
      const rel = h.yaw - h.s / World.r0;
      person(h.s + Math.sin(rel) * 0.35, h.c + Math.cos(rel) * 0.35, h.y, h.yaw + R(-0.5, 0.5), rnd() < 0.4 ? 2 : 0, { lantern: rnd() < 0.6, light: false });
    }
    // ---- crossing the bridges
    for (const b of I.bridges) {
      for (let i = 0; i < 7; i++) {
        const u = R(0.12, 0.88), c = b.c + (u - 0.5) * b.span;
        person(b.s + R(-1, 1), c, 0.2 + 3.2 * (1 - (2 * u - 1) ** 2), b.s / World.r0 + (rnd() < 0.5 ? 0 : Math.PI), rnd() < 0.3 ? 0 : 2, { lantern: rnd() < 0.5, light: false });
      }
    }
    // ---- gathered where the ground is open
    for (const q of I.low) {
      for (let i = 0; i < 6; i++) {
        const s = q.s + R(-5, 5), c = q.c + R(-5, 5);
        if (roomAt(s, c, 0.2) < 0.4) continue;
        // faces the groove the needle is riding
        person(s, c, 0, s / World.r0 + (c < 0 ? 0 : Math.PI) + R(-0.7, 0.7), rnd() < 0.4 ? 2 : rnd() < 0.5 ? 0 : 3, { light: rnd() < 0.5 });
      }
    }

    // ---- quarry gangs
    for (const q of I.quarries) {
      for (let i = 0; i < 70; i++) {
        const a = rnd() * 6.283, d = q.r * R(1.25, 2.9);
        const s = q.s + Math.cos(a) * d, c = q.c + Math.sin(a) * d;
        if (rnd() < 0.5) person(s, c, 0, rnd() * 6.283, 1, { L: R(6, 14), speed: R(0.5, 0.9) });
        else person(s, c, 0, Math.atan2(q.s - s, q.c - c) + s / World.r0, rnd() < 0.5 ? 6 : 0, { lantern: rnd() < 0.4, light: false });
      }
    }

    // ---- the observatory terrace and the monuments of the Edge
    {
      const o = I.monuments.observatory;
      for (let i = 0; i < 46; i++) {
        const a = rnd() * 6.283, r = R(8.9, 9.9);
        person(o.s + Math.cos(a) * r, o.c + Math.sin(a) * r, 9.28, Math.atan2(Math.cos(a), Math.sin(a)) + o.s / World.r0, rnd() < 0.3 ? 3 : 0, { light: false });
      }
      const e = I.monuments.edge;
      for (const [cs, cc, r0, r1, n] of [[eS - 22, cA(1, eS - 22) + 22, 10.5, 17, 90], [eS + 2, e.cOut, 5.5, 10, 40], [eS + 2, e.cIn, 5.5, 10, 40], [eS - 16, cB(2, eS - 16) - 22, 7, 12, 40]]) {
        for (let i = 0; i < n; i++) {
          const a = rnd() * 6.283, r = R(r0, r1);
          const s = cs + Math.cos(a) * r, c = cc + Math.sin(a) * r;
          person(s, c, 0, Math.atan2(cs - s, cc - c) + s / World.r0, rnd() < 0.35 ? 2 : 0, { lantern: rnd() < 0.7, light: rnd() < 0.4 });
        }
      }
    }

    // ---- small scenes by the opening shot
    {
      // a timber lookout over the canyon where people lift lanterns to the Passing
      const M = Kit.M, g = new GB();
      const ls = 716.5, rim = cB(1, ls);
      const at = (ds, out, y) => World.sc(ls + ds, rim + out, y, new THREE.Vector3());
      for (let i = 0; i < 16; i++) {
        const o = -0.6 + i * 0.42;
        g.beam(at(-3.2, o, 1.5), at(3.2, o, 1.5), 0.2, i % 2 ? M.wood : M.woodDark, 6);
      }
      for (const ds of [-3.1, 0, 3.1]) {
        g.beam(at(ds, -0.8, 1.35), at(ds, 5.8, 1.35), 0.16, M.woodDark, 6);
        g.beam(at(ds, 5.4, 1.3), at(ds, 1.2, -4.4), 0.14, M.woodDark, 6);
        g.beam(at(ds, -0.5, 1.35), at(ds, -0.5, 0), 0.14, M.woodDark, 6);
      }
      Kit.railing(g, at(-3.2, 6.0, 1.65), at(3.2, 6.0, 1.65), M.woodDark, 0.5);
      Kit.railing(g, at(-3.2, 6.0, 1.65), at(-3.2, 1.0, 1.65), M.woodDark, 0.5);
      Kit.railing(g, at(3.2, 6.0, 1.65), at(3.2, 1.0, 1.65), M.woodDark, 0.5);
      for (const [ds, out] of [[-3.2, 6.0], [3.2, 6.0]]) {
        g.beam(at(ds, out, 1.6), at(ds, out, 4.3), 0.07, M.woodDark, 6);
        const p = at(ds, out, 4.55);
        Kit.paperLantern(g, p.x, p.y, p.z, 0.3, M.lanternRed);
        glows.add(p.x, p.y, p.z, 1.3, 0.3, 0.1, 0.3);
        lights.add(p.x, p.y, p.z, 0, 11, [12, 2.6, 0.9, 0.3]);
      }
      stage.add(new THREE.Mesh(g.build(), objectMaterial({ side: THREE.DoubleSide })), stage.record, { cast: true });
      const toward = ls / World.r0 - Math.PI / 2;
      [[-2.5, 4.9, 2], [-1.4, 3.2, 2], [-0.2, 5.1, 2], [0.7, 2.4, 3], [1.5, 4.4, 2], [2.4, 3.4, 0], [-2.2, 1.8, 0]].forEach(([ds, out, pose], i) => {
        person(ls + ds, rim + out, 1.7, toward + R(-0.35, 0.35), pose, { lantern: pose !== 3, scale: i === 3 ? 0.64 : null, light: i % 2 === 0 });
      });
    }
    {
      // a child sitting on the rail, feet over the canyon
      person(717, inset(1, -1, 717, 0.42), 0.86 + 0.44 * 0.66, faceOut(1, -1, 717), 4, { lantern: false, scale: 0.66 });
      person(715.9, inset(1, -1, 715.9, 1.0), 0, faceOut(1, -1, 715.9) + 0.4, 0, { lantern: true });
      // a dog after a ball of lint
      World.sc(712, inset(1, -1, 712, 5.4), 0, P);
      chasers.add(P.x, P.y, P.z, along(712) + Math.PI, 1.15, [5 + 0.18, 9, 0.3, 2.6]);
      for (let i = 0; i < 9; i++) person(700 + i * 2.3, inset(1, -1, 700 + i * 2.3, 0.85), 0, faceOut(1, -1, 700 + i * 2.3) + R(-0.6, 0.3), i % 3 === 1 ? 3 : 2, { lantern: i % 3 !== 1 });
    }

    for (const s of all) { s.finalize(stage, stage.record); stage.scatters.push(s); }
    I.people = count;
  }

  MODULES.push({ name: 'waking the citizens', build });
  return {};
})();
