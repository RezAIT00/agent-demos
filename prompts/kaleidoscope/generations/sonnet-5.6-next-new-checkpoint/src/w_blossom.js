// ---------- place 5: blossom hill with a pagoda ----------
const hillH = (x, z) => {
  const hill = 7.2 * Math.exp(-(((x - 1) / 15) ** 2 + ((z + 17) / 12) ** 2));
  const pond = Math.exp(-((((x + 3.5) / 8.5) ** 4) + (((z - 5.5) / 5.0) ** 4)));
  return hill + 0.5 * fbm2(x * 0.09, z * 0.09, 4) + 0.35 - 1.6 * pond + 2.5 * smooth(18, 45, Math.abs(x)) * (0.7 + noise2(x * 0.05, z * 0.05));
};

// sweeping tiled roof with upturned corners
function pagodaRoof(gb, y, rEave, rTop, h, lift, tile, edge) {
  const pt = (u, v) => {
    const s = Math.floor(Math.min(u * 4, 3.999)), t = (u * 4 - s) * 2 - 1;
    const flare = 1 + 0.09 * Math.pow(Math.abs(t), 4) * (1 - v);
    const r = mix(rEave, rTop, Math.pow(v, 0.78)) * flare;
    const q = [[t * r, r], [r, -t * r], [-t * r, -r], [-r, t * r]][s];
    return [q[0], y + h * Math.pow(v, 1.7) + lift * Math.pow(Math.abs(t), 3.2) * (1 - v) * (1 - v), q[1]];
  };
  gb.surface(pt, 160, 12, (u, v) => ({ color: v < 0.06 ? edge : tile, rough: 0.45, tex: v < 0.06 ? 12 : 11 }), { flip: true });
  gb.surface((u, v) => { const p = pt(u, v * 0.55); return [p[0] * 0.98, p[1] - 0.14, p[2] * 0.98]; }, 80, 5, { color: lin(0x7a2418), rough: 0.7 });
  // ridge ribs on the four corners
  for (let k = 0; k < 4; k++) gb.tube(Array.from({ length: 9 }, (_, i) => { const p = pt(k / 4 + 1e-4, i / 8); return [p[0], p[1] + 0.06, p[2]]; }), 0.085, 7, { color: cmul(tile, 0.6), rough: 0.4 });
  for (let k = 0; k < 4; k++) { const p = pt(k / 4 + 1e-4, 0); gb.sphere([p[0], p[1] - 0.22, p[2]], 0.09, { color: lin(0xd8a030), metal: 0.9, rough: 0.3 }, 8, 6); }
}

function pagodaGeo(gb, rnd) {
  const red = lin(0xc3301c), white = lin(0xf2ead8), tile = lin(0x37424e), gold = lin(0xd8a838), dark = lin(0x3a1c14);
  gb.box([0, 0.35, 0], [6.4, 0.7, 6.4], { color: lin(0xa8a096), rough: 0.9, tex: 5 });
  gb.box([0, 0.8, 0], [5.6, 0.2, 5.6], { color: lin(0xbcb4a8), rough: 0.9, tex: 5 });
  let y = 0.9;
  for (let t = 0; t < 5; t++) {
    const s = 1 - t * 0.115, hw = 1.85 * s, hh = 1.5 - t * 0.09;
    gb.box([0, y + hh / 2, 0], [hw * 2 - 0.16, hh, hw * 2 - 0.16], { color: white, rough: 0.8, tex: 12 });
    for (let f = 0; f < 4; f++) {
      gb.push(M4([0, y, 0], [0, (f * PI) / 2, 0]));
      for (let i = 0; i <= 3; i++) gb.box([-hw + (i * 2 * hw) / 3, hh / 2, hw - 0.05], [0.14, hh, 0.14], { color: red, rough: 0.45 });
      for (const yy of [0.08, hh * 0.72, hh - 0.08]) gb.box([0, yy, hw - 0.05], [hw * 2, 0.13, 0.12], { color: red, rough: 0.45 });
      gb.box([0, hh * 0.38, hw - 0.07], [hw * 0.52, hh * 0.62, 0.06], { color: dark, rough: 0.35 });
      for (let i = -2; i <= 2; i++) gb.box([i * hw * 0.095, hh * 0.38, hw - 0.025], [0.035, hh * 0.62, 0.03], { color: gold, metal: 0.7, rough: 0.4 });
      // balcony rail
      if (t > 0) {
        gb.box([0, 0.12, hw + 0.42], [hw * 2 + 0.9, 0.09, 0.09], { color: red, rough: 0.45 });
        gb.box([0, 0.46, hw + 0.42], [hw * 2 + 0.96, 0.08, 0.08], { color: red, rough: 0.45 });
        for (let i = 0; i <= 12; i++) gb.box([-hw - 0.45 + (i * (2 * hw + 0.9)) / 12, 0.27, hw + 0.42], [0.06, 0.38, 0.06], { color: red, rough: 0.45 });
      }
      // bracket blocks under the eaves
      for (let i = 0; i < 7; i++) gb.box([-hw + (i * 2 * hw) / 6, hh + 0.03, hw + 0.1], [0.14, 0.16, 0.42], { color: i % 2 ? red : gold, rough: 0.5 });
      gb.pop();
    }
    y += hh + 0.12;
    pagodaRoof(gb, y, hw + 1.25 * s, hw * 0.62, 0.78 * s + 0.1, 0.55 * s, tile, lin(0x232a32));
    y += 0.62 * s + 0.08;
  }
  gb.cylinder([0, y, 0], 0.5, 0.3, 0.35, 16, { color: gold, metal: 0.9, rough: 0.28 });
  gb.cylinder([0, y + 0.3, 0], 0.07, 0.05, 3.0, 10, { color: gold, metal: 0.9, rough: 0.28 });
  for (let i = 0; i < 7; i++) gb.cylinder([0, y + 0.7 + i * 0.27, 0], 0.34 - i * 0.025, 0.34 - i * 0.025, 0.07, 18, { color: gold, metal: 0.9, rough: 0.25 });
  gb.sphere([0, y + 3.35, 0], 0.17, { color: gold, metal: 0.9, rough: 0.2, emit: 0.1 }, 14, 10);
  return gb;
}

function cherryTree(gb, base, h, rnd, pinks) {
  const bark = { color: lin(0x3a2620), rough: 0.85, tex: 1 };
  const lean = (rnd() - 0.5) * 0.5;
  const fork = [base[0] + lean * h * 0.3, base[1] + h * 0.34, base[2] + (rnd() - 0.5) * h * 0.2];
  gb.tube([base, [mix(base[0], fork[0], 0.4) + (rnd() - 0.5) * h * 0.08, base[1] + h * 0.18, base[2]], fork], (t) => h * mix(0.07, 0.045, t), 9, bark);
  const n = 7 + rnd.int(0, 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(), r = h * rnd.range(0.22, 0.52), up = h * rnd.range(0.22, 0.55);
    const end = [fork[0] + Math.cos(a) * r, fork[1] + up, fork[2] + Math.sin(a) * r];
    const mid = [fork[0] + Math.cos(a) * r * 0.45 + (rnd() - 0.5) * h * 0.08, fork[1] + up * 0.75, fork[2] + Math.sin(a) * r * 0.45];
    gb.tube([fork, mid, end], (t) => h * mix(0.032, 0.006, t), 6, bark, { cap: false });
    for (const [p, k] of [[end, 1], [mid, 0.75]]) {
      foliage(gb, [p[0], p[1] + h * 0.03, p[2]], [h * 0.22 * k, h * 0.14 * k, h * 0.22 * k], Math.round(230 * k), pinks, rnd, { size: h * 0.017, shell: true, wind: 0.05, trans: 0.75 });
    }
  }
}

function buildBlossom() {
  const w = new World({
    name: 'blossom', sunDir: [-0.55, 0.52, 0.52], sunColor: [4.3, 3.7, 3.2], zen: [0.035, 0.14, 0.6], hor: [0.72, 0.62, 0.95], skyGnd: [0.18, 0.2, 0.14],
    cloud: [0.36, 0.7, 0.008, 0.12], cloudLit: [1.5, 1.25, 1.25], cloudDark: [0.5, 0.5, 0.76],
    skyAmb: [0.42, 0.5, 0.86], gndAmb: [0.24, 0.2, 0.13], fogColor: [0.6, 0.68, 0.95], fogSun: [0.2, 0.08, 0.08], fog: [0.0042, 0.02, 30, 0.88], wind: [1.0, 0.35, 1.0, 1.9],
  });
  const rnd = rng(6001);
  const grass = lin(0x6a9c2c), grass2 = lin(0x8cb636), path = lin(0xcdb493);
  const pathX = (z) => 1.0 + Math.sin((z + 4) * 0.22) * 3.4;
  const gmat = (x, z, y) => {
    if (z > -13.5 && Math.abs(x - pathX(z)) < 1.15 && y > 0.1) return { color: path, rough: 0.95, tex: 6 };
    const petals = smooth(0.12, 0.34, fbm2(x * 0.28 + 8, z * 0.28));
    return { color: y < -0.1 ? lin(0x5a5440) : cmix(cmix(grass, grass2, clamp(noise2(x * 0.13, z * 0.13) * 1.5 + 0.4)), lin(0xf4b0c8), petals * 0.5), rough: 0.95, tex: 4 };
  };
  w.add(terrain(-26, 26, -38, 20, 260, 290, hillH, gmat));
  w.add(terrain(-90, -26, -110, 20, 64, 130, hillH, gmat), { shadow: false });
  w.add(terrain(26, 90, -110, 20, 64, 130, hillH, gmat), { shadow: false });
  w.add(terrain(-26, 26, -110, -38, 52, 72, hillH, gmat), { shadow: false });
  w.water({ size: [24, 16], pos: [-3.5, -0.05, 5.5], planar: true, deep: [0.01, 0.07, 0.07], shallow: [0.05, 0.16, 0.12], scale: 0.7, ripple: 0.035, speed: 0.7 });

  const pg = new GB();
  pagodaGeo(pg, rnd);
  w.add(pg.build(), { pos: [1.0, hillH(1, -17) - 0.35, -17] }).rotation.y = 0.5;

  // cherry trees
  const trees = new GB();
  const pinks = [lin(0xffb4cf), lin(0xff8cb8), lin(0xffd8e6), lin(0xf76ca2), lin(0xffc2da)];
  const spots = [[-11.5, 0.5, 6.5], [12, 4, 6.0], [-9.5, -9, 5.6], [10.5, -8, 6.4], [-16, -16, 6.0], [15.5, -17, 6.8], [-7.5, -22, 5.0], [9.5, -25, 5.4],
    [-14, 9, 4.8], [9.5, 12.5, 4.2], [18, -2, 5.6], [-20, -4, 6.2], [-5.5, -30, 5.0], [4, -32, 4.6], [-22, -27, 6.5], [22, -29, 6.0], [6.8, -2.5, 3.4], [-6.2, -3.6, 3.8]];
  for (const [x, z, h] of spots) cherryTree(trees, [x, hillH(x, z) - 0.1, z], h * rnd.range(0.95, 1.15), rnd, pinks);
  for (let i = 0; i < 70; i++) {
    const x = rnd.range(-55, 55), z = rnd.range(-70, -30);
    if (rnd() < 0.55) foliage(trees, [x, hillH(x, z) + 1.6, z], [2.1, 1.4, 2.1], 170, pinks, rnd, { size: 0.28, shell: true });
    else treeGeo(trees, [x, hillH(x, z) - 0.2, z], rnd.range(3.5, 6), rnd, { clumps: 5, leaves: 60, leafSize: 0.045 });
  }
  w.add(trees.build());

  // red gate over the path, stone lanterns, arched bridge on the pond
  const props = new GB();
  const red = { color: lin(0xcc3018), rough: 0.4, tex: 12 };
  const gz = -2.2, gx = pathX(gz), gy = hillH(gx, gz);
  props.push(M4([gx, gy, gz], [0, 0.15, 0]));
  for (const x of [-1.55, 1.55]) { props.cylinder([x, 0, 0], 0.19, 0.16, 3.2, 14, red); props.cylinder([x, 0, 0], 0.26, 0.24, 0.25, 14, { color: lin(0x1c1818), rough: 0.6 }); }
  props.box([0, 2.65, 0], [3.7, 0.22, 0.18], red);
  props.surface((u, v) => { const x = (u - 0.5) * 4.6; return [x, 3.2 + v * 0.3 + 0.28 * Math.pow(Math.abs(x) / 2.3, 3), 0.17 * (v > 0.5 ? 1 : 1)]; }, 30, 2, (u, v) => ({ color: v > 0.6 ? lin(0x1c1818) : lin(0xcc3018), rough: 0.4 }));
  props.box([0, 3.35, 0], [4.3, 0.24, 0.3], red);
  props.pop();
  for (const [x, z] of [[-1.7, -6.5], [4.2, 1.8], [5.8, -9.5], [-2.8, -11.5], [6.6, 8.6]]) {
    const y = hillH(x, z);
    const st = { color: lin(0xa8a69c), rough: 0.95, tex: 5 };
    props.cylinder([x, y, z], 0.34, 0.28, 0.16, 8, st); props.cylinder([x, y + 0.16, z], 0.13, 0.12, 0.8, 8, st);
    props.cylinder([x, y + 0.96, z], 0.3, 0.3, 0.12, 6, st); props.box([x, y + 1.28, z], [0.34, 0.4, 0.34], { color: [1.0, 0.7, 0.35], emit: 1.3 });
    for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) props.box([x + dx, y + 1.28, z + dz], [0.07, 0.42, 0.07], st);
    props.cylinder([x, y + 1.48, z], 0.48, 0.06, 0.34, 6, st); props.sphere([x, y + 1.88, z], 0.09, st, 8, 6);
  }
  // arched red bridge
  const arch = (u) => [-9.6 + u * 7.6, 0.15 + Math.sin(u * PI) * 1.15, 5.0 + u * 0.8];
  for (let i = 0; i < 34; i++) { const u = (i + 0.5) / 34, p = arch(u), q = arch(u + 0.01); props.box(p, [0.27, 0.1, 1.5], { color: lin(0x9a5a34), rough: 0.8, tex: 1 }, [0, -0.1, Math.atan2(q[1] - p[1], q[0] - p[0])]); }
  for (const dz of [-0.75, 0.75]) {
    for (const h of [0.12, 0.72]) props.tube(Array.from({ length: 25 }, (_, i) => { const p = arch(i / 24); return [p[0], p[1] + h, p[2] + dz]; }), 0.07, 7, red);
    for (let i = 0; i <= 8; i++) { const p = arch(i / 8); props.box([p[0], p[1] + 0.38, p[2] + dz], [0.13, 0.82, 0.13], red); props.sphere([p[0], p[1] + 0.86, p[2] + dz], 0.09, { color: lin(0xd8a838), metal: 0.9, rough: 0.3 }, 8, 6); }
  }
  w.add(props.build());

  // strollers with parasols
  const pr = rng(66);
  const robes = [0xd8283c, 0x2858c8, 0xf4c020, 0x8a38c8, 0x18a878, 0xf4f0e8, 0xf06898].map(lin);
  const walkers = [];
  for (let i = 0; i < 9; i++) {
    const grp = new THREE.Group(); w.scene.add(grp);
    const make = (sw) => { const g = personGeo({ top: robes[i % 7], legs: cmul(robes[i % 7], 0.55), swing: sw }); g.lathe([[0.17, 1.0], [0.27, 0.25], [0.2, 0.2]], 14, { color: robes[i % 7], rough: 0.8, tex: 7 }); return w.add(g.build(), { parent: grp, cull: false }); };
    const a = make(0.16), b = make(-0.16);
    if (i % 2 === 0) w.add(umbrellaGeo(robes[(i + 3) % 7], i % 4 === 0 ? lin(0xf4ead8) : null).build(), { parent: grp, cull: false });
    walkers.push({ grp, a, b, z: pr.range(-12, 14), v: pr.range(0.35, 0.7) * pr.sign(), off: pr.range(-0.6, 0.6), ph: pr() * 6 });
  }
  w.animators.push((t) => {
    for (const p of walkers) {
      const z = ((((p.z + p.v * t + 13) % 31) + 31) % 31) - 13;
      const x = pathX(z) + p.off;
      p.grp.position.set(x, hillH(x, z), z);
      p.grp.rotation.y = Math.atan2(Math.cos((z + 4) * 0.22) * 0.75 * Math.sign(p.v), Math.sign(p.v));
      const st = Math.sin(t * 4.4 + p.ph); p.a.visible = st > 0; p.b.visible = st <= 0;
    }
  });

  const tuft = grassTuftGeo(9, 0.34, 0.03, lin(0x7cae30), rng(67), 0.1);
  w.instances(tuft, scatter(4200, rnd, (r) => {
    const x = r.range(-22, 22), z = r.range(-26, 17), y = hillH(x, z);
    if (y < 0.12 || Math.abs(x - pathX(z)) < 1.3) return null;
    return { p: [x, y - 0.03, z], q: r() * TAU, s: r.range(0.5, 1.3), c: cjit([1, 1, 1], r, 0.2) };
  }), { shadow: false });
  const fl = new GB();
  for (let i = 0; i < 900; i++) {
    const x = rnd.range(-18, 18), z = rnd.range(-12, 17), y = hillH(x, z);
    if (y < 0.12 || Math.abs(x - pathX(z)) < 1.2 || noise2(x * 0.2 + 3, z * 0.2) < 0.05) continue;
    fl.ellipsoid([x, y + 0.16 + rnd() * 0.12, z], [0.07, 0.03, 0.07], { color: lin(rnd.pick([0xfff2f6, 0xffd21a, 0xb050f0, 0xff5a8a])), rough: 0.6, trans: 0.5 }, 6, 4);
  }
  w.add(fl.build(), { shadow: false });
  // floating petals on the pond
  const pet = new GB();
  for (let i = 0; i < 520; i++) {
    const x = -3.5 + rnd.gauss() * 3.4, z = 5.5 + rnd.gauss() * 2.0;
    if (hillH(x, z) > -0.06) continue;
    const a = rnd() * TAU, s = 0.06 + rnd() * 0.04;
    pet.poly([[x - Math.cos(a) * s, -0.03, z - Math.sin(a) * s], [x - Math.sin(a) * s * 0.6, -0.03, z + Math.cos(a) * s * 0.6], [x + Math.cos(a) * s, -0.03, z + Math.sin(a) * s], [x + Math.sin(a) * s * 0.6, -0.03, z - Math.cos(a) * s * 0.6]], { color: cjit(rnd.pick(pinks), rnd, 0.1), rough: 0.5, trans: 0.4 }, [0, 1, 0]);
  }
  w.add(pet.build(), { shadow: false });
  // falling petals
  w.particles(2400, {
    seed: 61,
    motion: `float k=fract(s.x+t*(0.045+0.035*s.w));
      float x=(s.y-0.5)*38.0+k*7.0+sin(t*1.4+s.z*40.0)*0.8; float z=15.0-s.z*40.0+sin(t*0.9+s.w*30.0)*0.6;
      pos=vec3(x-3.0, 12.5*(1.0-k)+sin(t*2.3+s.y*50.0)*0.25, z); size=0.045+0.03*s.w; spin=t*(2.0+3.0*s.y)+s.z*6.28; alpha=smoothstep(0.0,0.04,k)*smoothstep(1.0,0.93,k);
      tint=mix(vec3(1.0,0.34,0.55), vec3(1.0,0.66,0.78), s.w);`,
    vertPre: '',
    frag: `vec2 q=vQ*vec2(1.12,1.2+1.3*abs(sin(uTime*5.0+vSeed.x*30.0))); al*=smoothstep(1.0,0.75,length(q)); col*=uSkyAmb*0.7+uSunColor*0.3;`,
  });

  // snow mountain and ridges behind
  const mt = new GB();
  mt.surface((u, v) => {
    const a = u * TAU, r = mix(105, 3, Math.pow(v, 0.68)) * (1 + 0.09 * noise2(Math.cos(a) * 3, Math.sin(a) * 3) + 0.05 * noise2(Math.cos(a) * 12, Math.sin(a) * 12 + v * 3));
    return [-52 + Math.cos(a) * r, -4 + v * 62, -300 + Math.sin(a) * r];
  }, 140, 44, (u, v) => {
    const snowline = 0.6 + 0.11 * noise2(u * 40, 3) + 0.07 * noise2(u * 130, v * 8);
    return { color: v > snowline ? lin(0xf4f4fa) : lin(0x4c5c8a), rough: 0.9, tex: 5 };
  }, { flip: true });
  for (const [x, z, r, h] of [[70, -230, 80, 24], [-150, -220, 90, 28], [150, -280, 110, 34], [20, -200, 60, 13]]) {
    mt.surface((u, v) => { const a = u * TAU, rr = mix(r, 2, v) * (1 + 0.2 * noise2(Math.cos(a) * 4 + x, Math.sin(a) * 4)); return [x + Math.cos(a) * rr, -3 + v * h * (1 + 0.15 * noise2(u * 20, v * 5)), z + Math.sin(a) * rr]; }, 60, 14, { color: lin(0x3f6a52), rough: 0.95, tex: 13 }, { flip: true });
  }
  w.add(mt.build(), { shadow: false });

  w.setShadow([0, 3, -7], 26, 3072, { soft: 1.8, bias: 0.07 });
  const cam = new THREE.PerspectiveCamera(50, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(px * 3.6, 8.2 + py * 2.4, 24);
      cam.lookAt(0, 5.0, -12);
      return cam;
    },
  };
}
