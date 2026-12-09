// ---------- place 2: lava flowing into the sea at dusk ----------
const lavaCoast = (z) => 7.5 + 3.2 * Math.sin(z * 0.13 + 0.7) + 1.4 * Math.sin(z * 0.37) - 0.12 * z;
const LAVA_COAST_GLSL = 'float coastX(float z){ return 7.5+3.2*sin(z*0.13+0.7)+1.4*sin(z*0.37)-0.12*z; }';
const lavaRivers = [
  { w: 2.5, pts: [[-24, -58], [-17, -42], [-12, -32], [-12.5, -22], [-6, -14], [-2, -8], [-3.5, -1], [1.5, 4], [8, 5.5], [14, 5.5]] },
  { w: 1.2, pts: [[-12, -32], [-4, -29], [1, -22], [7, -20], [14, -19]] },
  { w: 0.9, pts: [[-6, -14], [-11, -6], [-10, 3], [-14, 12]] },
];
function riverDist(x, z) {
  let best = 1e9;
  const wx = x + noise2(x * 0.21, z * 0.21) * 2.0, wz = z + noise2(x * 0.21 + 5, z * 0.21) * 2.0;
  for (const r of lavaRivers) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      const dx = bx - ax, dz = bz - az;
      const t = clamp(((wx - ax) * dx + (wz - az) * dz) / (dx * dx + dz * dz));
      const d = Math.hypot(wx - ax - dx * t, wz - az - dz * t) / r.w;
      if (d < best) best = d;
    }
  }
  return best;
}
const lavaHeight = (x, z) => {
  const shore = lavaCoast(z) - x; // >0 on land
  const ropes = 0.16 * Math.abs(noise2(x * 0.9 + noise2(z * 0.3, x * 0.3) * 2, z * 0.28)) + 0.07 * noise2(x * 2.6, z * 2.6);
  let y = 0.9 + 2.2 * fbm2(x * 0.07, z * 0.07, 4) + ropes + 0.17 * Math.max(0, -z - 14) + 5 * smooth(14, 34, -x) * (0.7 + 0.6 * noise2(x * 0.1, z * 0.1));
  const rd = riverDist(x, z);
  y -= 0.75 * smooth(1.6, 0.35, rd);
  y += 0.28 * Math.max(0, 1 - Math.abs(rd - 1.45) / 0.45); // levees
  y = Math.max(y, 0.32 + 0.1 * noise2(x * 0.8, z * 0.8) + 0.5 * Math.max(0, 1 - Math.abs(rd - 1.45) / 0.45));
  const k = smooth(-0.6, 1.6, shore);
  return mix(-1.6, y, k);
};

const LAVA_FRAG = /* glsl */`
void fragFn(inout vec3 alb, inout vec3 N, inout float rough, inout float metal, inout float trans, inout float emit, inout vec3 emitC, inout float ao){
  float lv=vE.z; if(lv<0.002) return;
  vec2 p=vW.xz;
  vec2 flow=vec2(0.55,0.62)*uTime*0.55;
  float warp=fbm_(p*0.45);
  vec2 v=voronoi2((p-flow)*vec2(0.95,0.75)+warp*1.9);
  float crack=1.0-smoothstep(0.015,0.2,v.y-v.x);
  float hot=smoothstep(0.34,0.8,lv);
  float n=fbm_((p-flow*1.5)*0.85+warp);
  vec3 glow=mix(vec3(1.5,0.09,0.002), vec3(5.2,1.5,0.09), smoothstep(0.42,0.74,n));
  float crust=smoothstep(0.38,0.54,fbm_((p-flow*0.7)*1.35+warp*2.0));
  float core=smoothstep(0.62,0.95,lv);
  vec3 e=glow*hot*mix(1.0, 0.035, crust*(1.0-core*0.35));
  e+=glow*crack*hot*1.2;
  vec2 v2=voronoi2(p*1.55+fbm_(p*1.2)*1.6);
  float cr=1.0-smoothstep(0.0,0.09,v2.y-v2.x);
  float pulse=0.75+0.25*sin(uTime*1.7+p.x*1.3+p.y*0.9);
  e+=vec3(3.2,0.45,0.02)*cr*smoothstep(0.02,0.42,lv)*(1.0-hot)*smoothstep(0.25,0.6,fbm_(p*0.9+7.0))*pulse*2.0;
  emitC+=e;
  alb*=mix(1.0,0.25,hot);
  rough=mix(rough,0.5,hot);
}
`;

function buildLava() {
  const w = new World({
    name: 'lava', sunDir: [-0.5, 0.16, -0.85], sunColor: [3.4, 1.55, 0.75], zen: [0.022, 0.055, 0.24], hor: [0.95, 0.36, 0.2], skyGnd: [0.07, 0.05, 0.07],
    glow: [0.55, 1.2, 40, 0.42], cloud: [0.42, 0.9, 0.01, 0.1], cloudLit: [1.35, 0.46, 0.3], cloudDark: [0.12, 0.09, 0.22],
    skyAmb: [0.17, 0.2, 0.42], gndAmb: [0.17, 0.08, 0.05], fogColor: [0.3, 0.16, 0.2], fogSun: [0.5, 0.2, 0.05], fog: [0.006, 0.03, 18, 0.85],
  });
  const rnd = rng(3001);
  const mat = w.material({ fragFn: LAVA_FRAG, key: 'lava' });
  const groundMat = (x, z, y) => {
    const rd = riverDist(x, z);
    let lv = clamp(1.28 - rd * 0.6);
    lv *= smooth(-0.9, 0.6, lavaCoast(z) - x + 1.4);
    const sheen = noise2(x * 0.35, z * 0.35);
    return { color: cmix(lin(0x17141a), lin(0x38292c), clamp(sheen * 1.4)), rough: 0.42 + 0.3 * clamp(noise2(x, z) + 0.4), tex: 5, aux: lv };
  };
  w.add(terrain(-24, 22, -34, 20, 330, 390, lavaHeight, groundMat), { material: mat });
  w.add(terrain(-60, -24, -80, 20, 120, 200, lavaHeight, groundMat), { material: mat, shadow: false });
  w.add(terrain(-24, 36, -80, -34, 190, 140, lavaHeight, groundMat), { material: mat, shadow: false });

  // broken rocks and sea stacks
  const rocks = new GB();
  for (let i = 0; i < 380; i++) {
    const x = rnd.range(-26, 18), z = rnd.range(-40, 17);
    if (riverDist(x, z) < 1.7 || x > lavaCoast(z) - 0.3) continue;
    const s = 0.12 + rnd() * rnd() * 0.8;
    rockGeo(rocks, [x, lavaHeight(x, z) + s * 0.2, z], [s, s * 0.65, s * 0.9], rnd, { color: lin(0x1b171c), rough: 0.55, tex: 5 }, 12);
  }
  for (const [x, z, s] of [[16, -4, 2.2], [19, -26, 3.4], [15.5, -9, 1.1], [24, -40, 4.5]]) {
    rockGeo(rocks, [x, -0.3, z], [s, s * 1.15, s * 0.8], rnd, { color: lin(0x141218), rough: 0.5, tex: 5 }, 28);
  }
  w.add(rocks.build());

  // sea, only seaward of the shoreline
  const seaG = new THREE.PlaneGeometry(1, 1, 1, 240);
  {
    const P = seaG.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const side = P.getX(i) < 0 ? 0 : 1, z = 40 - (P.getY(i) + 0.5) * 520;
      P.setXYZ(i, side ? 520 : lavaCoast(z) - 0.9, 0, z);
    }
    seaG.index.array.reverse(); seaG.computeBoundingSphere();
  }
  w.water({
    geo: seaG, pos: [0, -0.1, 0], deep: [0.004, 0.045, 0.1], shallow: [0.02, 0.15, 0.22], scale: 0.45, ripple: 0.24, speed: 0.9, foamColor: [0.95, 0.8, 0.8],
    foam: `${LAVA_COAST_GLSL}
    float foamMask(vec2 p){ float d=p.x-coastX(p.y);
      float surge=0.5+0.5*sin(d*2.2-uTime*2.1+sin(p.y*0.6));
      return clamp(smoothstep(3.6,0.0,d)*(0.4+0.6*surge) + smoothstep(1.2,0.0,d)*0.5, 0.0, 1.0) * step(-2.0,d); }`,
  });

  // volcano with a glowing vent
  const volc = new GB();
  const vh = 26;
  volc.surface((u, v) => {
    const a = u * TAU, r = mix(34, 3.2, Math.pow(v, 0.72)) * (1 + 0.1 * noise2(Math.cos(a) * 3, Math.sin(a) * 3) + 0.05 * noise2(Math.cos(a) * 11 + v * 4, Math.sin(a) * 11));
    return [-40 + Math.cos(a) * r, -1 + v * vh + 0.8 * noise2(Math.cos(a) * 7 * (1 - v), v * 9), -112 + Math.sin(a) * r];
  }, 120, 40, (u, v) => {
    const streak = Math.max(0, 1 - Math.abs(noise2(u * 26 + v * 1.5, v * 3) * 9)) * smooth(0.45, 0.95, v) * (Math.abs(u - 0.25) < 0.14 ? 1 : 0.15);
    return { color: lin(0x1c1620), rough: 0.9, tex: 5, emit: 0, aux: streak * 0.75 };
  }, { flip: true });
  w.add(volc.build(), { material: mat, shadow: false });
  const glowGB = new GB();
  glowGB.ellipsoid([-40, vh - 1.4, -112], [3.0, 0.7, 3.0], { color: [1, 0.3, 0.05], emit: 5 }, 20, 10);
  w.add(glowGB.build(), { shadow: false });

  // people watching from a rise, with headlamps
  const ppl = new GB();
  [[-8.4, 11.2, 0xd8412f], [-7.5, 11.6, 0x2a78c8], [-9.2, 12.0, 0xf2c12e], [-6.4, 10.6, 0xe9e4d8]].forEach(([x, z, c], i) => {
    const y = lavaHeight(x, z) - 0.03;
    ppl.push(M4([x, y, z], [0, 2.3 + i * 0.2, 0], 0.82));
    personGeo({ gb: ppl, top: lin(c), legs: lin(0x23283a), armUp: i === 2 ? 1 : 0 });
    ppl.sphere([0, 1.72, 0.1], 0.03, { color: [1, 0.95, 0.8], emit: 6 }, 6, 4);
    ppl.pop();
  });
  w.add(ppl.build());

  // steam where lava meets the sea
  w.particles(520, {
    seed: 41,
    attr: (i, r) => { const k = r(); const z = k < 0.68 ? 5.5 : -19; return [lavaCoast(z) + 0.6, z, k < 0.68 ? 1 : 0.6, 0]; },
    motion: `float k=fract(s.x+t*(0.075+0.04*s.y)); float rise=k*k*0.35+k*0.65;
      pos=vec3(a.x+(s.z-0.5)*3.4*a.z+rise*(3.0+s.w*3.5)*a.z+sin(t*0.7+s.y*30.0)*0.5*k, 0.1+rise*11.0*a.z, a.y+(s.w-0.5)*3.6*a.z-rise*2.0);
      size=(0.8+3.6*k)*a.z*(0.7+0.6*s.z); alpha=smoothstep(0.0,0.09,k)*(1.0-smoothstep(0.45,1.0,k))*0.62; spin=s.y*6.28+t*(s.z-0.5);
      tint=mix(vec3(1.9,0.65,0.28), vec3(0.78,0.66,0.78), smoothstep(0.0,0.38,k));`,
    frag: `float n=fbm_(vQ*1.7+vSeed.xy*20.0); al*=smoothstep(1.0,0.15,r+(0.5-n)*0.9); col*=0.62+0.55*n+0.22*vQ.y;`,
  });
  // volcano plume
  w.particles(120, {
    seed: 42,
    motion: `float k=fract(s.x+t*0.022); pos=vec3(-40.0+k*k*34.0+(s.z-0.5)*6.0*k, 26.0+k*22.0+(s.y-0.5)*5.0*k, -112.0+(s.w-0.5)*6.0);
      size=2.5+9.0*k; alpha=(1.0-k)*0.6*smoothstep(0.0,0.05,k); spin=s.y*6.28; tint=mix(vec3(1.6,0.4,0.14), vec3(0.2,0.13,0.22), smoothstep(0.0,0.3,k));`,
    frag: `float n=fbm_(vQ*2.0+vSeed.xy*20.0); al*=smoothstep(1.0,0.1,r+(0.5-n)*0.8); col*=0.6+0.7*n;`,
  });
  // embers
  w.particles(240, {
    seed: 43, additive: true,
    attr: (i, r) => { const rv = r.pick(lavaRivers.slice(0, 2)); const k = r.int(1, rv.pts.length - 3); const [ax, az] = rv.pts[k], [bx, bz] = rv.pts[k + 1], u = r(); return [mix(ax, bx, u), lavaHeight(mix(ax, bx, u), mix(az, bz, u)), mix(az, bz, u), 0]; },
    motion: `float k=fract(s.x+t*(0.16+0.2*s.y)); pos=a.xyz+vec3((s.z-0.5)*2.0+sin(t*3.0+s.w*30.0)*0.3*k+k*1.4, k*4.5*s.w+0.1, (s.y-0.5)*2.0);
      size=0.028+0.03*s.z; alpha=(1.0-k)*smoothstep(0.0,0.05,k);`,
    frag: `al*=smoothstep(1.0,0.1,r); col=vec3(7.0,2.0,0.2);`,
  });

  const lamps = [[-3, 1.8, 0], [6, 1.6, 5], [-11, 3.2, -22], [-14, 4.5, -36]];
  lamps.forEach((p, i) => { w.u['uLamp' + i].value.set(p[0], p[1], p[2], 6); w.u['uLampC' + i].value.set(2.4, 0.55, 0.08); });
  w.animators.push((t) => { lamps.forEach((p, i) => { const k = 1 + 0.12 * Math.sin(t * 2.3 + i * 1.9) + 0.08 * Math.sin(t * 5.1 + i); w.u['uLampC' + i].value.set(2.4 * k, 0.55 * k, 0.08 * k); }); });
  w.setShadow([-3, 1, -6], 24, 2048, { soft: 1.8, bias: 0.08 });

  const cam = new THREE.PerspectiveCamera(50, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(-1.5 + px * 4.5, 11.5 + py * 3.0, 23);
      cam.lookAt(-1.5, 2.2, -9);
      return cam;
    },
  };
}
