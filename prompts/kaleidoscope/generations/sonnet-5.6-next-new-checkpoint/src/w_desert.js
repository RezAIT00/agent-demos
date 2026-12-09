// ---------- place 7: golden dunes and a camel caravan at dusk ----------
function duneProfile(x, z, ang, period, amp, sd) {
  const warp = 7.0 * fbm2(x * 0.028 + sd, z * 0.028, 3) + 2.0 * noise2(x * 0.07, z * 0.07 + sd);
  const d = (x * Math.cos(ang) + z * Math.sin(ang) + warp) / period + sd * 0.31;
  const s = d - Math.floor(d);
  // long windward slope, sharp crest, steep slip face
  const h = s < 0.72 ? Math.pow(s / 0.72, 1.35) : Math.pow((1 - s) / 0.28, 1.15);
  const vary = clamp(0.55 + 1.2 * noise2(x * 0.021 + sd * 3, z * 0.021));
  return h * amp * vary;
}
const desertH = (x, z) => {
  const near = 0.45 + 0.55 * smooth(6, -16, z);
  return duneProfile(x, z, 1.18, 17, 4.2, 1.3) * near + duneProfile(x, z, 0.62, 6.4, 0.55, 4.1) + 0.35 * fbm2(x * 0.08, z * 0.08, 3) + 5 * smooth(-40, -110, z);
};

const DESERT_SKY = /* glsl */`
vec3 moonAndSky(vec3 c, vec3 d){
  vec3 m=normalize(vec3(0.30,0.40,-0.87));
  vec3 mx=normalize(cross(vec3(0.0,1.0,0.0),m)), my=cross(m,mx);
  vec2 q=vec2(dot(d,mx),dot(d,my))/0.022;
  if(dot(d,m)>0.9){
    float disc=smoothstep(1.0,0.93,length(q));
    float cut=smoothstep(0.95,1.02,length(q-vec2(0.52,0.18)));
    c+=vec3(3.2,2.7,2.1)*disc*cut*(0.85+0.3*vnoise2(q*3.0));
    c+=vec3(0.25,0.2,0.2)*exp(-dot(q,q)*0.22);
  }
  return c;
}
`;

// camel facing +z, about 2.2 tall at the hump
function camelBody(rnd, blanket, rider) {
  const gb = new GB();
  const fur = lin(0xa8723c), dark = lin(0x6e4624);
  const F = { color: fur, rough: 0.92, tex: 13 };
  gb.ellipsoid([0, 1.42, 0], [0.38, 0.42, 0.82], F, 22, 16);
  gb.ellipsoid([0, 1.78, -0.04], [0.27, 0.34, 0.38], F, 18, 12);
  gb.ellipsoid([0, 1.42, 0.55], [0.3, 0.36, 0.4], F, 16, 12);
  gb.tube([[0, 1.38, 0.75], [0, 1.22, 1.05], [0, 1.34, 1.3], [0, 1.75, 1.42], [0, 2.08, 1.48]], (t) => mix(0.19, 0.09, t), 12, F);
  gb.ellipsoid([0, 2.14, 1.6], [0.1, 0.12, 0.23], F, 14, 10);
  gb.ellipsoid([0, 2.09, 1.8], [0.075, 0.075, 0.11], { color: dark, rough: 0.8 }, 10, 8);
  for (const s of [1, -1]) {
    gb.ellipsoid([s * 0.08, 2.27, 1.46], [0.03, 0.08, 0.025], { color: dark, rough: 0.8 }, 8, 6);
    gb.sphere([s * 0.085, 2.18, 1.66], 0.022, { color: [0.01, 0.008, 0.006], rough: 0.1 }, 8, 6);
  }
  gb.tube([[0, 1.55, -0.78], [0, 1.2, -0.92], [0, 0.85, -0.9]], (t) => mix(0.05, 0.02, t), 6, F);
  gb.ellipsoid([0, 0.8, -0.9], [0.045, 0.1, 0.045], { color: dark, rough: 0.9 }, 8, 6);
  // saddle blanket with a woven border, tassels, packs
  gb.surface((u, v) => { const a = (u - 0.5) * PI * 1.24; const z = (v - 0.5) * 0.86; const bulge = 1 + 0.1 * Math.cos(v * PI * 2); return [Math.sin(a) * 0.42 * bulge, 1.45 + Math.cos(a) * 0.53, z]; }, 24, 12,
    (u, v) => ({ color: v < 0.12 || v > 0.88 || u < 0.08 || u > 0.92 ? lin(0xf0c860) : (Math.floor(u * 14) % 3 === 0 ? lin(0x1c4a8a) : blanket), rough: 0.85, tex: 7 }));
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) gb.tube([[s * 0.41, 1.12, -0.38 + i * 0.095], [s * 0.43, 0.96, -0.38 + i * 0.095]], 0.018, 5, { color: i % 2 ? blanket : lin(0xf0c860), rough: 0.9 }, { cap: false });
  for (const s of [1, -1]) gb.ellipsoid([s * 0.46, 1.42, -0.12], [0.17, 0.24, 0.34], { color: lin(0x7a4a2a), rough: 0.9, tex: 7 }, 12, 10);
  if (rider) {
    const robe = { color: rider, rough: 0.9, tex: 7 };
    gb.tube([[0, 2.0, -0.05], [0, 2.38, -0.03], [0, 2.68, 0.02]], (t) => mix(0.24, 0.14, t), 12, robe);
    for (const s of [1, -1]) { gb.tube([[s * 0.17, 2.55, 0.02], [s * 0.26, 2.28, 0.2], [s * 0.1, 2.2, 0.46]], 0.055, 8, robe); gb.tube([[s * 0.14, 2.08, -0.05], [s * 0.45, 1.86, 0.12], [s * 0.46, 1.38, 0.2]], 0.085, 8, robe); }
    gb.ellipsoid([0, 2.82, 0.04], [0.11, 0.13, 0.11], { color: lin(0xb07a52), rough: 0.7 }, 12, 10);
    gb.ellipsoid([0, 2.89, 0.02], [0.15, 0.11, 0.15], { color: lin(0xf2e8d4), rough: 0.9, tex: 7 }, 14, 10);
    gb.tube([[0.06, 2.88, -0.08], [0.12, 2.62, -0.22], [0.2, 2.45, -0.34]], (t) => mix(0.08, 0.03, t), 6, { color: lin(0xf2e8d4), rough: 0.9, trans: 0.4 }, { flat: 0.3 });
    gb.tube([[0.1, 2.2, 0.46], [0.03, 2.0, 1.5]], 0.012, 4, { color: lin(0x3a2418), rough: 0.9 }, { cap: false });
  }
  return gb;
}
function camelLeg(front) {
  const up = new GB(), lo = new GB();
  const F = { color: lin(0xa06a38), rough: 0.92, tex: 13 };
  up.tube([[0, 0.05, 0], [0, -0.36, front ? 0.03 : -0.06], [0, -0.66, 0]], (t) => mix(0.12, 0.055, t), 9, F);
  lo.tube([[0, 0, 0], [0, -0.35, 0], [0, -0.63, 0.02]], (t) => mix(0.058, 0.042, t), 8, F);
  lo.ellipsoid([0, -0.65, 0.05], [0.09, 0.05, 0.12], { color: lin(0x5a3a20), rough: 0.9 }, 10, 8);
  return { up, lo };
}

function buildDesert() {
  const w = new World({
    name: 'desert', sunDir: [-0.86, 0.17, 0.2], sunColor: [6.2, 2.9, 0.95], zen: [0.012, 0.028, 0.17], hor: [1.15, 0.42, 0.16], skyGnd: [0.18, 0.08, 0.06],
    glow: [0.16, 0.8, 30, 0.34], cloud: [0.26, 0.65, 0.007, 0.08], detail: 2.3, cloudLit: [1.6, 0.55, 0.32], cloudDark: [0.2, 0.09, 0.25], stars: 1.6,
    skyAmb: [0.17, 0.17, 0.44], gndAmb: [0.3, 0.12, 0.07], fogColor: [0.55, 0.22, 0.24], fogSun: [0.6, 0.28, 0.06], fog: [0.0052, 0.045, 25, 0.88],
    skyExtra: DESERT_SKY, skyMain: 'c=moonAndSky(c,d);',
  });
  const rnd = rng(8001);
  const s1 = lin(0xe09440), s2 = lin(0xc87430), s3 = lin(0xeab060);
  const gmat = (x, z, y, slope) => ({ color: cmix(cmix(s1, s2, clamp(noise2(x * 0.06, z * 0.06) + 0.5)), s3, smooth(0.25, 0.6, slope) * 0.5), rough: 0.93, tex: 3 });
  w.add(terrain(-34, 34, -46, 22, 340, 340, desertH, gmat));
  w.add(terrain(-150, -34, -180, 22, 116, 202, desertH, gmat), { shadow: false });
  w.add(terrain(34, 150, -180, 22, 116, 202, desertH, gmat), { shadow: false });
  w.add(terrain(-34, 34, -180, -46, 68, 134, desertH, gmat), { shadow: false });

  // caravan walking along a track
  const track = (s) => { const x = s, z = -3.5 - 2.4 * Math.sin(s * 0.115 + 0.6) - 0.06 * s; return [x, desertH(x, z), z]; };
  const blankets = [0xc82c28, 0x1f7a78, 0x8a2c80, 0xd8781a, 0x2850a8, 0xb83048].map(lin);
  const camels = [];
  for (let i = 0; i < 6; i++) {
    const grp = new THREE.Group(); w.scene.add(grp);
    w.add(camelBody(rng(80 + i), blankets[i], i === 1 || i === 3 || i === 5 ? lin([0x2a4a9a, 0x9a2a2a, 0x1c6a58][(i - 1) / 2]) : null).build(), { parent: grp, cull: false });
    const legs = [[0.22, 0.5, true, 0], [-0.22, 0.5, true, PI], [0.22, -0.5, false, PI * 0.55], [-0.22, -0.5, false, PI * 1.55]].map(([x, z, front, ph]) => {
      const g = camelLeg(front);
      const hip = new THREE.Group(); hip.position.set(x, 1.28, z); grp.add(hip);
      w.add(g.up.build(), { parent: hip, cull: false });
      const knee = new THREE.Group(); knee.position.set(0, -0.66, 0); hip.add(knee);
      w.add(g.lo.build(), { parent: knee, cull: false });
      return { hip, knee, ph, front };
    });
    const sc = 1.0 + (rnd() - 0.5) * 0.14;
    grp.scale.setScalar(sc * 1.08);
    camels.push({ grp, legs, s0: -9.5 + i * 3.35, ph: rnd() * 6 });
  }
  // the leader on foot
  const lead = new THREE.Group(); w.scene.add(lead);
  const mk = (sw) => { const g = personGeo({ top: lin(0xf0e4c8), legs: lin(0xd8c8a8), swing: sw, hat: lin(0x1c3a7a) }); g.lathe([[0.17, 1.05], [0.3, 0.3], [0.24, 0.24]], 16, { color: lin(0xf0e4c8), rough: 0.9, tex: 7 }); g.cylinder([0.34, 0, 0.1], 0.018, 0.018, 1.5, 6, { color: lin(0x5a3a1c) }); return w.add(g.build(), { parent: lead, cull: false }); };
  const l1 = mk(0.25), l2 = mk(-0.25);
  w.animators.push((t) => {
    const speed = 0.62;
    camels.forEach((c, i) => {
      const s = c.s0 + t * speed - 6, p = track(s), q = track(s + 1.2);
      const gait = t * 3.4 + c.ph;
      c.grp.position.set(p[0], p[1] - 0.08 + Math.abs(Math.sin(gait)) * 0.045, p[2]);
      c.grp.rotation.set(-Math.atan2(q[1] - p[1], 1.2) * 0.7, Math.atan2(q[0] - p[0], q[2] - p[2]), 0, 'YXZ');
      for (const L of c.legs) {
        const a = gait + L.ph;
        L.hip.rotation.x = -0.34 * Math.sin(a);
        L.knee.rotation.x = (L.front ? 1 : -0.7) * Math.max(0, Math.cos(a)) * 0.62;
      }
    });
    const s = camels[5].s0 + t * speed - 6 + 3.0, p = track(s), q = track(s + 1);
    lead.position.set(p[0], p[1] - 0.04, p[2]);
    lead.rotation.y = Math.atan2(q[0] - p[0], q[2] - p[2]);
    const st = Math.sin(t * 4.6); l1.visible = st > 0; l2.visible = st <= 0;
  });
  // footprints trailing behind
  const prints = new GB();
  for (let s = -34; s < -15; s += 0.42) {
    const p = track(s), q = track(s + 0.5), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz);
    const side = (Math.floor(s * 2.4) % 2) * 0.5 - 0.25;
    const x = p[0] - (dz / l) * side, z = p[2] + (dx / l) * side;
    prints.ellipsoid([x, desertH(x, z) + 0.005, z], [0.12, 0.018, 0.14], { color: lin(0x8a4a20), rough: 1 }, 10, 5);
  }
  w.add(prints.build(), { shadow: false });
  // a small oasis far off to the left
  const oa = new GB();
  const ox = -20, oz = -24;
  for (let i = 0; i < 14; i++) {
    const x = ox + rnd.range(-5, 5), z = oz + rnd.range(-3, 3), y = desertH(x, z) - 0.2, h = rnd.range(2.6, 4.8), lean = (rnd() - 0.5) * 1.2;
    const trunk = (t) => [x + lean * t * t, y + h * t, z];
    oa.tube([trunk(0), trunk(0.35), trunk(0.7), trunk(1)], (t) => mix(0.2, 0.11, t), 8, { color: lin(0x6a4426), rough: 0.95, tex: 1 });
    const top = trunk(1);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU + rnd(), L = rnd.range(1.4, 2.1);
      const pt = (t) => [top[0] + Math.cos(a) * L * t, top[1] + Math.sin(t * 2.4) * 0.8 - t * 0.2, top[2] + Math.sin(a) * L * t];
      for (let j = 1; j < 12; j++) {
        const p = pt(j / 12), q = pt((j + 1) / 12), len = 0.55 * Math.sin((j / 13) * PI);
        for (const s of [1, -1]) oa.poly([p, [p[0] - Math.sin(a) * s * len + Math.cos(a) * 0.25, p[1] - len * 0.45, p[2] + Math.cos(a) * s * len + Math.sin(a) * 0.25], q], { color: lin(0x3c6a24), rough: 0.7, trans: 0.7, wind: 0.08 * j / 12 }, [0, 1, 0]);
      }
    }
    foliage(oa, [x + rnd.range(-1, 1), y + 0.3, z + rnd.range(-1, 1)], [0.8, 0.45, 0.8], 80, [lin(0x44702a), lin(0x2c501c)], rnd, { size: 0.12 });
  }
  w.add(oa.build());
  w.water({ geo: new THREE.CircleGeometry(4.2, 40).rotateX(-PI / 2), pos: [ox + 3, desertH(ox + 3, oz + 4) + 0.12, oz + 4], deep: [0.02, 0.06, 0.1], shallow: [0.06, 0.12, 0.14], scale: 1.2, ripple: 0.03 });
  // tufts of dry grass and a few stones
  const tuft = grassTuftGeo(12, 0.4, 0.02, lin(0x9a7a38), rng(88), 0.14);
  w.instances(tuft, scatter(220, rnd, (r) => {
    const x = r.range(-22, 22), z = r.range(-20, 18);
    if (noise2(x * 0.14 + 2, z * 0.14) < 0.12) return null;
    return { p: [x, desertH(x, z) - 0.04, z], q: r() * TAU, s: r.range(0.5, 1.2), c: cjit([1, 1, 1], r, 0.2) };
  }));
  // sand blowing off the crests
  w.particles(900, {
    seed: 89,
    attr: (i, r) => {
      let best = null, bh = -1e9;
      const x = r.range(-30, 30), z0 = r.range(-34, 6);
      for (let k = 0; k < 24; k++) { const z = z0 + k * 0.5, h = desertH(x, z); if (h > bh) { bh = h; best = [x, h, z, 0]; } }
      return best;
    },
    motion: `float k=fract(s.x+t*(0.25+0.2*s.y)); pos=a.xyz+vec3(k*(2.0+2.5*s.z), 0.06+sin(k*3.14)*0.45*s.w, (s.y-0.5)*0.5+k*0.4); size=0.06+0.16*k; stretch=3.0; axis=vec3(1.0,0.1,0.2); alpha=smoothstep(0.0,0.15,k)*(1.0-k)*0.2;`,
    frag: `al*=smoothstep(1.0,0.1,r); col=vec3(1.7,0.85,0.35);`,
  });

  w.setShadow([0, 2, -8], 30, 3072, { soft: 1.5, bias: 0.07 });
  const cam = new THREE.PerspectiveCamera(48, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(0.8 + px * 3.0, 7.4 + py * 2.0, 14.0);
      cam.lookAt(0.8, 3.9, -7);
      return cam;
    },
  };
}
