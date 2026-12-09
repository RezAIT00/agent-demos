// ---------- place 6: hot spring lake among orange and white terraces ----------
const HL = { cx: -1.5, cz: -6.5, r: 9.5 };
const hlRadius = (a) => HL.r * (1 + 0.13 * Math.sin(a * 3 + 1.2) + 0.07 * Math.sin(a * 7 + 0.4) + 0.05 * Math.sin(a * 13));
function hlTerrace(x, z) {
  // stepped travertine fan spilling toward the viewer on the right
  const dx = x - 10.5, dz = z - 2.0;
  const d = Math.hypot(dx * 0.85, dz) + noise2(x * 0.35, z * 0.35) * 2.2 + noise2(x * 1.1, z * 1.1) * 0.55;
  return d;
}
const hlHeight = (x, z) => {
  const dx = x - HL.cx, dz = z - HL.cz;
  const rr = Math.hypot(dx, dz * 1.18), a = Math.atan2(dz, dx);
  const R = hlRadius(a);
  let y = 0.12 + 0.16 * fbm2(x * 0.2, z * 0.2, 4);
  if (rr < R) y = -0.12 - 2.4 * smooth(R, R * 0.2, rr);
  else y += 0.1 * Math.exp(-(((rr - R - 0.25) / 0.35) ** 2));
  const d = hlTerrace(x, z);
  if (d < 9.5) {
    const lv = (9.5 - d) / 1.15, i = Math.floor(lv), f = lv - i;
    const step = Math.min(i, 6) * 0.42 + (f < 0.16 ? 0.07 : -0.05);
    y = Math.max(y, 0.1 + step);
  }
  y += 5.5 * smooth(20, 52, Math.hypot(x, z + 6)) * (0.5 + fbm2(x * 0.045, z * 0.045));
  return y;
};

function pineGeo(rnd) {
  const gb = new GB();
  gb.cylinder([0, 0, 0], 0.09, 0.04, 2.0, 6, { color: lin(0x4a3224), rough: 0.9, tex: 1 }, false);
  const green = lin(0x1e4a2c);
  for (let k = 0; k < 7; k++) {
    const y = 0.55 + k * 0.36, r = 0.78 * (1 - k / 8.2);
    const off = rnd() * 6;
    gb.surface((u, v) => {
      const a = u * TAU, ragged = 1 + 0.28 * Math.sin(a * 9 + off) + 0.15 * Math.sin(a * 17);
      const rr = r * v * (v > 0.7 ? ragged : 1);
      return [Math.cos(a) * rr, y + 0.62 * (1 - v) - 0.08 * v * v, Math.sin(a) * rr];
    }, 20, 3, (u, v) => ({ color: cmul(cjit(green, rnd, 0.18), 0.75 + 0.6 * v), rough: 0.8, trans: 0.35, ao: 0.4 + 0.6 * v, wind: 0.012 * k / 7 }), { flip: true });
  }
  return gb.build();
}

function buildHotlake() {
  const w = new World({
    name: 'hotlake', sunDir: [0.5, 0.55, 0.45], sunColor: [4.3, 3.9, 3.4], zen: [0.045, 0.19, 0.64], hor: [0.55, 0.76, 1.0], skyGnd: [0.2, 0.18, 0.14],
    cloud: [0.4, 0.75, 0.009, 0.12], cloudLit: [1.55, 1.45, 1.35], cloudDark: [0.46, 0.55, 0.78],
    skyAmb: [0.36, 0.55, 0.88], gndAmb: [0.28, 0.2, 0.12], fogColor: [0.55, 0.72, 0.95], fog: [0.005, 0.025, 30, 0.85],
  });
  const rnd = rng(7001);
  const white = lin(0xefe6d6), cream = lin(0xe8d2aa), orange = lin(0xe8701a), rust = lin(0xb04a16), yellow = lin(0xf2b418), green = lin(0x7a9a28), brown = lin(0x7a4a28), grass = lin(0x8a8a38);
  const gmat = (x, z, y) => {
    const dx = x - HL.cx, dz = z - HL.cz, rr = Math.hypot(dx, dz * 1.18), a = Math.atan2(dz, dx), R = hlRadius(a);
    const d = rr - R;
    // radial streaks of bacterial mat
    const streak = noise2(a * 11 + noise2(rr * 0.5, a * 3) * 2.0, rr * 0.22) + 0.35 * noise2(a * 23, rr * 0.5);
    const dd = d + streak * 1.5 + noise2(x * 0.5, z * 0.5) * 0.9;
    let col, rough = 0.75, tex = 12;
    if (d < 0) { col = cmix(lin(0xb8d888), lin(0x1a7a88), smooth(0, -2.6, d)); if (d > -0.9) col = cmix(yellow, lin(0x8ac870), smooth(-0.15, -0.9, d)); rough = 0.6; }
    else if (dd < 0.5) col = yellow;
    else if (dd < 1.9) col = cmix(yellow, orange, smooth(0.5, 1.4, dd));
    else if (dd < 3.4) col = cmix(orange, rust, smooth(1.9, 3.2, dd));
    else if (dd < 4.3) col = cmix(rust, brown, smooth(3.4, 4.2, dd));
    else if (dd < 8.5) col = cmix(white, cream, clamp(streak + 0.4));
    else { col = cmix(white, grass, smooth(8.5, 10.5, dd + noise2(x * 0.18, z * 0.18) * 5)); tex = 4; }
    if (Math.abs(streak) < 0.07 && d > 0.3 && dd < 5.5) col = cmix(col, white, 0.45);
    // terraces: white rims, turquoise pools, orange faces
    const td = hlTerrace(x, z);
    if (td < 9.5 && y > 0.05) {
      const lv = (9.5 - td) / 1.15, i = Math.floor(lv), f = lv - i;
      if (f < 0.16) { col = white; rough = 0.5; tex = 5; }
      else if (f < 0.27 && i > 0) { col = cmix(cream, orange, clamp(0.5 + noise2(x * 3, z * 3))); tex = 5; }
      else { col = cmix(lin(0x58d8d0), lin(0xa8f0d8), smooth(0.27, 1.0, f)); rough = 0.04; tex = 0; if (f > 0.82) { col = cmix(col, yellow, 0.35); } }
      if (i === 0 && f < 0.5) { col = cream; rough = 0.8; tex = 12; }
    }
    return { color: col, rough, tex };
  };
  w.add(terrain(-24, 24, -28, 18, 360, 350, hlHeight, gmat));
  w.add(terrain(-100, -24, -120, 18, 80, 140, hlHeight, gmat), { shadow: false });
  w.add(terrain(24, 100, -120, 18, 80, 140, hlHeight, gmat), { shadow: false });
  w.add(terrain(-24, 24, -120, -28, 48, 92, hlHeight, gmat), { shadow: false });

  // the lake: deep blue centre shading through turquoise and green to the yellow rim
  const lakeGeo = new THREE.PlaneGeometry(1, 1, 96, 8);
  {
    const P = lakeGeo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const u = P.getX(i) + 0.5, v = P.getY(i) + 0.5, a = u * TAU;
      const R = hlRadius(a) * v * 1.005;
      P.setXYZ(i, Math.cos(a) * R, 0, (Math.sin(a) * R) / 1.18);
    }
    lakeGeo.computeBoundingSphere();
  }
  w.water({
    geo: lakeGeo, pos: [HL.cx, 0.0, HL.cz], planar: true, deep: [0, 0.1, 0.3], shallow: [0, 0.2, 0.45], scale: 1.1, ripple: 0.022, speed: 0.8, reflect: 0.9,
    surf: `void surfFn(vec2 p, inout vec3 N, inout float F, inout vec3 body, inout float blur){
      vec2 d=p-vec2(${HL.cx.toFixed(2)},${HL.cz.toFixed(2)}); d.y*=1.18;
      float a=atan(d.y/1.18, d.x);
      float R=${HL.r.toFixed(2)}*(1.0+0.13*sin(a*3.0+1.2)+0.07*sin(a*7.0+0.4)+0.05*sin(a*13.0));
      float k=length(d)/R + (fbm_(p*0.35)-0.5)*0.14;
      vec3 c=vec3(0.0,0.045,0.22);
      c=mix(c, vec3(0.0,0.2,0.52), smoothstep(0.12,0.38,k));
      c=mix(c, vec3(0.0,0.62,0.62), smoothstep(0.34,0.62,k));
      c=mix(c, vec3(0.16,0.74,0.36), smoothstep(0.66,0.84,k));
      c=mix(c, vec3(0.72,0.66,0.05), smoothstep(0.85,0.99,k));
      body=c*0.62; F*=0.75; blur=0.8;
    }`,
  });

  const rocks = new GB();
  for (let i = 0; i < 150; i++) {
    const x = rnd.range(-22, 22), z = rnd.range(-22, 15);
    const dx = x - HL.cx, dz = z - HL.cz;
    if (Math.hypot(dx, dz * 1.18) < hlRadius(Math.atan2(dz, dx)) + 4 || hlTerrace(x, z) < 10) continue;
    const s = 0.15 + rnd() * rnd() * 0.8;
    rockGeo(rocks, [x, hlHeight(x, z) + s * 0.15, z], [s, s * 0.6, s], rnd, { color: lin(rnd.pick([0xcfc4b0, 0x8a7c6a, 0xb89c78])), rough: 0.9, tex: 5 }, 12);
  }
  // dead trunks standing in the sinter
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, rr = hlRadius(a) + rnd.range(4.5, 7.5), x = HL.cx + Math.cos(a) * rr, z = HL.cz + Math.sin(a) * rr / 1.18;
    if (z > 6 || hlTerrace(x, z) < 10) continue;
    const y = hlHeight(x, z), h = rnd.range(0.8, 2.4), c = { color: lin(0xb8ada0), rough: 0.9, tex: 1 };
    rocks.tube([[x, y, z], [x + (rnd() - 0.5) * 0.3, y + h, z + (rnd() - 0.5) * 0.3]], (t) => 0.09 * (1 - 0.7 * t), 6, c);
    for (let k = 0; k < 4; k++) { const yy = y + h * rnd.range(0.4, 0.9), an = rnd() * TAU; rocks.tube([[x, yy, z], [x + Math.cos(an) * 0.45, yy + 0.25, z + Math.sin(an) * 0.45]], (t) => 0.03 * (1 - 0.8 * t), 4, c, { cap: false }); }
  }
  w.add(rocks.build());

  // pine forest
  const pines = [pineGeo(rng(71)), pineGeo(rng(72)), pineGeo(rng(73))];
  const treeList = [[], [], []];
  for (let i = 0; i < 5200; i++) {
    const x = rnd.range(-75, 75), z = rnd.range(-95, 14);
    const dx = x - HL.cx, dz = z - HL.cz;
    if (Math.hypot(dx, dz * 1.18) < hlRadius(Math.atan2(dz, dx)) + 9 + noise2(x * 0.15, z * 0.15) * 6) continue;
    if (hlTerrace(x, z) < 12 || (z > -2 && Math.abs(x) < 15)) continue;
    if (noise2(x * 0.09 + 5, z * 0.09) < -0.12) continue;
    treeList[i % 3].push({ p: [x, hlHeight(x, z) - 0.15, z], q: rnd() * TAU, s: rnd.range(0.7, 1.75), c: cjit([1, 1, 1], rnd, 0.2) });
  }
  treeList.forEach((l, i) => w.instances(pines[i], l, { shadow: true }));
  const tuft = grassTuftGeo(8, 0.45, 0.035, lin(0xb0983c), rng(74), 0.12);
  w.instances(tuft, scatter(2600, rnd, (r) => {
    const x = r.range(-24, 24), z = r.range(-26, 16), dx = x - HL.cx, dz = z - HL.cz;
    if (Math.hypot(dx, dz * 1.18) < hlRadius(Math.atan2(dz, dx)) + 7 || hlTerrace(x, z) < 10) return null;
    return { p: [x, hlHeight(x, z) - 0.03, z], q: r() * TAU, s: r.range(0.5, 1.2), c: cjit([1, 1, 1], r, 0.25) };
  }), { shadow: false });
  // wild flowers in the foreground
  const fl = new GB();
  for (let i = 0; i < 700; i++) {
    const x = rnd.range(-18, 4), z = rnd.range(6, 17), dx = x - HL.cx, dz = z - HL.cz;
    if (Math.hypot(dx, dz * 1.18) < hlRadius(Math.atan2(dz, dx)) + 5.5) continue;
    fl.sphere([x, hlHeight(x, z) + 0.18 + rnd() * 0.2, z], 0.065, { color: lin(rnd.pick([0xe02048, 0xffd21a, 0x8a48e8, 0xf4f0ff])), rough: 0.6, trans: 0.5 }, 6, 4);
  }
  w.add(fl.build(), { shadow: false });

  // boardwalk with visitors, curving around the near shore
  const walk = (u) => {
    const a = mix(2.75, 0.95, u), rr = hlRadius(a) + 2.6;
    const x = HL.cx + Math.cos(a) * rr, z = HL.cz + (Math.sin(a) * rr) / 1.18;
    return [x, Math.max(0.55, hlHeight(x, z) + 0.35), z];
  };
  const bw = new GB();
  const wood = lin(0xa8774a);
  for (let i = 0; i < 150; i++) {
    const p = walk((i + 0.5) / 150), q = walk((i + 1.5) / 150);
    bw.box(p, [0.15, 0.07, 1.35], { color: cjit(wood, rnd, 0.2), rough: 0.8, tex: 1 }, [0, -Math.atan2(q[2] - p[2], q[0] - p[0]), 0]);
    if (i % 8 === 0) {
      const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      for (const s of [0.68, -0.68]) { bw.box([p[0] + nx * s, p[1] - 0.15, p[2] + nz * s], [0.1, 0.55, 0.1], { color: cmul(wood, 0.6), rough: 0.9 }); bw.box([p[0] + nx * s, p[1] + 0.35, p[2] + nz * s], [0.07, 0.65, 0.07], { color: wood, rough: 0.8 }); }
    }
  }
  for (const s of [0.68, -0.68]) bw.tube(Array.from({ length: 60 }, (_, i) => { const p = walk(i / 59), q = walk(i / 59 + 0.01), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1; return [p[0] - (dz / l) * s, p[1] + 0.68, p[2] + (dx / l) * s]; }), 0.045, 6, { color: wood, rough: 0.8, tex: 1 });
  w.add(bw.build());
  const coats = [0xe02830, 0x1870d8, 0xffc21a, 0x28b868, 0xf06ab0, 0xf4f0e8, 0x8a40d0, 0xff7a10].map(lin);
  const walkers = [];
  for (let i = 0; i < 9; i++) {
    const grp = new THREE.Group(); w.scene.add(grp); grp.scale.setScalar(0.8);
    const a = w.add(personGeo({ top: coats[i % 8], swing: 0.2, hat: coats[(i + 3) % 8] }).build(), { parent: grp, cull: false });
    const b = w.add(personGeo({ top: coats[i % 8], swing: -0.2, hat: coats[(i + 3) % 8] }).build(), { parent: grp, cull: false });
    walkers.push({ grp, a, b, u: rnd(), v: i % 3 === 0 ? 0 : rnd.range(0.006, 0.014) * rnd.sign(), ph: rnd() * 6 });
  }
  w.animators.push((t) => {
    for (const p of walkers) {
      const u = fract(p.u + p.v * t), q = walk(u), r = walk(u + 0.01);
      p.grp.position.set(q[0], q[1] + 0.03, q[2]);
      p.grp.rotation.y = p.v === 0 ? Math.atan2(HL.cx - q[0], HL.cz - q[2]) : Math.atan2((r[0] - q[0]) * Math.sign(p.v), (r[2] - q[2]) * Math.sign(p.v));
      const st = p.v === 0 ? 1 : Math.sin(t * 4.6 + p.ph); p.a.visible = st > 0; p.b.visible = st <= 0;
    }
  });

  // steam drifting off the water, and a small geyser
  w.particles(300, {
    seed: 75,
    motion: `float k=fract(s.x+t*(0.045+0.03*s.y)); float an=s.z*6.2831; float rr=3.0+sqrt(s.w)*6.2;
      pos=vec3(${HL.cx.toFixed(2)}+cos(an)*rr+k*k*5.0, 0.15+k*5.5*(0.5+s.y), ${HL.cz.toFixed(2)}+sin(an)*rr*0.8-k*2.5);
      size=0.5+2.1*k; alpha=smoothstep(0.0,0.2,k)*(1.0-k)*0.17; spin=s.y*6.28+t*0.15;`,
    frag: `float n=fbm_(vQ*1.6+vSeed.xy*20.0); al*=smoothstep(1.0,0.1,r+(0.5-n)*0.9); col=vec3(1.15,1.17,1.22)*(0.75+0.45*n);`,
  });
  const gx = -15.5, gz = -10;
  w.particles(420, {
    seed: 76, attr: () => [gx, hlHeight(gx, gz), gz, 0],
    motion: `float k=fract(s.x+t*0.55); float v=7.5+3.5*s.y; float tt=k*1.8;
      float surge=0.75+0.25*sin((t-tt)*2.1);
      pos=a.xyz+vec3((s.z-0.5)*1.6*tt+0.3*tt*tt, (v*tt-4.2*tt*tt)*surge, (s.w-0.5)*1.4*tt); size=0.18+0.65*k; alpha=smoothstep(0.0,0.05,k)*(1.0-k)*0.6; spin=s.w*6.28;`,
    frag: `float n=fbm_(vQ*2.0+vSeed.xy*20.0); al*=smoothstep(1.0,0.15,r+(0.5-n)*0.8); col=vec3(1.25,1.28,1.33)*(0.75+0.4*n);`,
  });
  // far peaks
  const mt = new GB();
  for (const [x, z, r, h] of [[-90, -230, 90, 42], [30, -260, 130, 55], [150, -220, 90, 34], [-190, -190, 90, 30]]) {
    mt.surface((u, v) => { const a = u * TAU, rr = mix(r, 2, Math.pow(v, 0.8)) * (1 + 0.22 * noise2(Math.cos(a) * 4 + x, Math.sin(a) * 4) + 0.1 * noise2(Math.cos(a) * 13, v * 8)); return [x + Math.cos(a) * rr, -3 + v * h * (1 + 0.12 * noise2(u * 20, v * 5)), z + Math.sin(a) * rr]; }, 80, 24,
      (u, v) => ({ color: v > 0.72 + 0.1 * noise2(u * 50, v * 9) ? lin(0xeef0f8) : lin(0x5a6880), rough: 0.9, tex: 5 }), { flip: true });
  }
  w.add(mt.build(), { shadow: false });

  w.setShadow([0, 1, -6], 26, 3072, { soft: 1.6, bias: 0.06 });
  const cam = new THREE.PerspectiveCamera(50, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(px * 4.0, 15.5 + py * 3.0, 21.5);
      cam.lookAt(0, 1.0, -7);
      return cam;
    },
  };
}
