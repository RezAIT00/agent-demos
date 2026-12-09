// ---------- place 4: waterfall gorge with rainbow and rope bridge ----------
const FALL_FRAG = /* glsl */`
void fragFn(inout vec3 alb, inout vec3 N, inout float rough, inout float metal, inout float trans, inout float emit, inout vec3 emitC, inout float ao){
  if(vE.z<0.5) return;
  float u=vUv.x, v=vUv.y, wd=vE.z;
  float sp=uTime*1.15;
  float s=fbm_(vec2(u*wd*3.6, v*5.0-sp*2.4))*0.65+fbm_(vec2(u*wd*9.0+3.0, v*11.0-sp*4.4))*0.5;
  float edge=min(u,1.0-u)*wd*0.9;
  if(s+edge*0.55+(1.0-v)*0.16<0.52) discard;
  float white=smoothstep(0.44,0.74,s+v*0.12);
  alb=mix(vec3(0.07,0.28,0.30), vec3(0.93,0.96,0.97), white);
  rough=0.35; trans=0.5;
  emitC+=vec3(0.08,0.13,0.15)*white;
  N=normalize(N+vec3((s-0.55)*1.4,(fbm_(vec2(u*20.0,v*14.0-sp*5.0))-0.5)*1.2,0.0));
}
`;

function fernGeo(rnd, col) {
  const gb = new GB();
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + rnd() * 0.4, L = 0.8 + rnd() * 0.45, lift = 0.5 + rnd() * 0.45;
    const pt = (t) => [Math.cos(a) * t * L, Math.sin(t * 2.25) * lift * L * 0.8, Math.sin(a) * t * L];
    const c = cjit(col, rnd, 0.22);
    gb.tube([pt(0), pt(0.33), pt(0.66), pt(1)], 0.012, 4, { color: cmul(c, 0.7), rough: 0.7, wind: 0.03 }, { cap: false });
    for (let i = 1; i < 12; i++) {
      const t = i / 12, p = pt(t), q = pt(t + 0.07), len = 0.24 * L * (1 - t * 0.75);
      for (const s of [1, -1]) {
        const tip = [p[0] - Math.sin(a) * s * len + Math.cos(a) * len * 0.45, p[1] - len * 0.2, p[2] + Math.cos(a) * s * len + Math.sin(a) * len * 0.45];
        gb.poly([p, tip, q], { color: cmul(c, 0.7 + 0.6 * t), rough: 0.55, trans: 0.65, wind: 0.07 * t, ao: 0.5 + 0.5 * t }, [0, 1, 0]);
      }
    }
  }
  return gb.build();
}

const wallDisp = (a, b, c) => {
  const strata = Math.abs(noise3(a * 0.08, b * 0.85, c * 0.08));
  return fbm3(a * 0.17, b * 0.22, c * 0.17, 5) * 4.2 + (strata < 0.12 ? -0.55 : 0) + Math.abs(noise3(a * 0.55, b * 0.16, c * 0.55)) * 1.1;
};

function buildFalls() {
  const w = new World({
    name: 'falls', sunDir: [0.24, 0.43, 0.87], sunColor: [4.4, 3.9, 3.1], zen: [0.05, 0.22, 0.66], hor: [0.55, 0.76, 0.96], skyGnd: [0.1, 0.14, 0.1],
    cloud: [0.38, 0.8, 0.01, 0.15], cloudLit: [1.5, 1.4, 1.3], cloudDark: [0.5, 0.58, 0.78],
    skyAmb: [0.34, 0.54, 0.82], gndAmb: [0.13, 0.17, 0.1], fogColor: [0.45, 0.66, 0.8], fogSun: [0, 0, 0], fog: [0.0085, 0.07, 14, 0.8], wind: [0.6, 0.8, 1.0, 1.7],
  });
  const rnd = rng(5001);
  // back wall, with a notch where the main river pours over
  const topY = (x) => 17.5 + 2.6 * noise2(x * 0.09, 3.1) - 3.4 * Math.exp(-(((x + 1.5) / 4.2) ** 2)) - 1.2 * Math.exp(-(((x - 11) / 2) ** 2));
  const backPt = (x, v) => {
    const y = -1.5 + v * (topY(x) + 1.5);
    return [x, y, -22 + wallDisp(x, y, -22) - v * 2.6 + 4 * smooth(9, 24, Math.abs(x))];
  };
  const sidePt = (side, z, v) => {
    const h = 15 + 4.5 * noise2(z * 0.07, side * 7) + 4 * smooth(2, -20, z);
    const y = -1.5 + v * (h + 1.5);
    const x = side * (12.8 + 3.2 * v - wallDisp(side * 13, y, z) * 0.9 - 2.4 * smooth(-8, -22, z));
    return [x, y, z];
  };
  const mossC = [lin(0x4f8a1e), lin(0x6ea82a), lin(0x2f6a22)];
  const rockCol = (p, vv) => {
    const band = noise3(p[0] * 0.05, p[1] * 0.9, p[2] * 0.05);
    const base = cmix(lin(0x5d5248), lin(0x8d7a62), clamp(band * 1.6 + 0.5));
    const m = fbm3(p[0] * 0.28 + 11, p[1] * 0.4, p[2] * 0.28, 4) + smooth(0.8, 1.0, vv) * 0.5 - 0.02;
    return { color: m > 0.04 ? cmix(base, mossC[Math.floor(fract(p[0] * 0.37 + p[1] * 0.21) * 3)], smooth(0.04, 0.16, m)) : base, rough: m > 0.04 ? 0.95 : 0.55, tex: m > 0.12 ? 13 : 5, ao: 0.45 + 0.55 * smooth(0.0, 0.45, vv) };
  };
  const walls = new GB();
  walls.surface((u, v) => backPt(-30 + u * 60, v), 260, 130, (u, v, p) => rockCol(p, v));
  for (const s of [-1, 1]) walls.surface((u, v) => sidePt(s, s > 0 ? 24 - u * 48 : -24 + u * 48, v), 220, 100, (u, v, p) => rockCol(p, v));
  // plateau lips
  walls.surface((u, v) => { const x = -30 + u * 60, p = backPt(x, 1); return [x, p[1] + v * 2 * Math.abs(noise2(x * 0.2, v * 3)), p[2] - v * 14]; }, 120, 10, { color: lin(0x3f6a20), rough: 0.95, tex: 13 }, { flip: true });
  for (const s of [-1, 1]) walls.surface((u, v) => { const p = sidePt(s, -24 + u * 48, 1); return [p[0] + s * v * 12, p[1] + v * Math.abs(noise2(u * 14, v * 3)) * 2, p[2]]; }, 100, 8, { color: lin(0x3f6a20), rough: 0.95, tex: 13 }, { flip: s > 0 });
  w.add(walls.build());

  // boulders in the river
  const rocks = new GB();
  for (let i = 0; i < 130; i++) {
    const x = rnd.range(-11, 11), z = rnd.range(-17, 16);
    if (Math.abs(x - 0.5) < 3.6 && rnd() < 0.8) continue;
    const s = 0.25 + rnd() * rnd() * 1.5;
    rockGeo(rocks, [x, -0.25, z], [s, s * 0.7, s * 0.9], rnd, { color: rnd() < 0.4 ? lin(0x4a6a2a) : lin(0x6a6058), rough: 0.6, tex: 5 }, 14);
  }
  // boulders and shrubs that break up the lips of the falls
  for (const [x, wd] of [[-1.5, 5.2], [11.0, 1.2], [-11.5, 0.9], [3.2, 0.5], [-6.2, 0.35]]) {
    const top = backPt(x, 1);
    for (let i = 0; i < 14; i++) {
      const s = rnd.sign(), r = 0.35 + rnd() * 0.8;
      rockGeo(rocks, [x + s * (wd * 0.55 + rnd() * 1.6), top[1] - 0.2 + rnd() * 0.5, top[2] - rnd() * 3 + 0.4], [r, r * 0.8, r], rnd, { color: rnd() < 0.5 ? lin(0x4f7a22) : lin(0x6e6256), rough: 0.8, tex: 5 }, 14);
    }
    if (wd > 2) for (let i = 0; i < 3; i++) rockGeo(rocks, [x - 1.6 + i * 1.7 + rnd() * 0.4, top[1] - 0.15, top[2] + 0.2 - rnd()], [0.45, 0.75, 0.6], rnd, { color: lin(0x5e5248), rough: 0.5, tex: 5 }, 16);
  }
  w.add(rocks.build());

  // waterfalls
  const fallMat = w.material({ fragFn: FALL_FRAG, key: 'fall' });
  const falls = new GB();
  const fallDefs = [[-1.6, 5.2, 1.0], [11.0, 1.2, 1.0], [-11.5, 0.9, 1.0], [3.2, 0.5, 1.0], [-6.2, 0.35, 1.0]];
  const bases = [];
  for (const [x, wd] of fallDefs) {
    const top = backPt(x, 1);
    const layers = wd > 2 ? 3 : 1;
    for (let L = 0; L < layers; L++) {
      const y0 = top[1] - 0.1, off = L * 0.35;
      falls.surface((u, v) => {
        const spread = 1 + v * 0.45 + 0.1 * noise2(v * 6 + L, u * 2);
        return [x + (u - 0.5) * wd * spread * (1 - L * 0.18) + 0.25 * noise2(v * 3, x + L), y0 - v * (y0 + 0.1), top[2] + 0.4 + off + 5.0 * Math.sqrt(v) + 0.4 * Math.sin(u * PI)];
      }, 24, 60, { color: [1, 1, 1], rough: 0.4, aux: wd * (1 - L * 0.18) + 0.6 });
    }
    bases.push([x, top[2] + 5.6, wd]);
    // water above the lip
    falls.surface((u, v) => [x + (u - 0.5) * wd, top[1] - 0.1 + v * 0.12, top[2] + 0.4 - v * 6], 8, 8, { color: lin(0x2a8a8a), rough: 0.05 });
  }
  w.add(falls.build(), { material: fallMat, shadow: false });

  // pool and river
  const bs = bases.map(([x, z, wd]) => `m=max(m, smoothstep(${(wd * 0.75 + 3.6).toFixed(1)},${(wd * 0.3).toFixed(1)},length(p-vec2(${x.toFixed(2)},${z.toFixed(2)}))));`).join('\n');
  w.water({
    size: [70, 80], pos: [0, 0, 10], planar: true, deep: [0.004, 0.07, 0.075], shallow: [0.02, 0.3, 0.25], scale: 0.8, ripple: 0.16, speed: 1.7, flow: [0.0, 0.5],
    foam: `float foamMask(vec2 p){ float m=0.0; ${bs}
      float streak=smoothstep(0.62,0.9,fbm_(vec2(p.x*1.3,p.y*0.4-uTime*0.8)))*0.4*smoothstep(18.0,-10.0,p.y);
      return clamp(m*1.15+streak,0.0,1.0); }`,
  });

  // trees and shrubs on top and on the ledges
  const veg = new GB();
  const leaf = [lin(0x3f7a20), lin(0x5c9a28), lin(0x2c5c1a), lin(0x74a830)];
  for (let i = 0; i < 120; i++) {
    let p;
    if (i < 55) { const x = rnd.range(-26, 26); const q = backPt(x, 1); p = [x, q[1] - 0.3, q[2] - rnd() * 7 - 0.5]; if (Math.abs(x + 1.5) < 4.6) continue; }
    else { const s = rnd.sign(), z = rnd.range(-22, 20); const q = sidePt(s, z, 1); p = [q[0] + s * rnd.range(0.2, 6), q[1] - 0.3, z]; }
    treeGeo(veg, p, rnd.range(2.6, 5.2), rnd, { leaf, clumps: 6, leaves: 80, leafSize: 0.036, wide: 0.34 });
  }
  for (let i = 0; i < 300; i++) {
    const which = rnd();
    let p;
    if (which < 0.35) { const x = rnd.range(-22, 22), v = rnd.range(0.15, 0.96); p = backPt(x, v); p[2] += 0.2; if (Math.abs(x + 1.5) < 4 || Math.abs(x - 11) < 1.2 || Math.abs(x + 11.5) < 1) continue; }
    else { const s = rnd.sign(); p = sidePt(s, rnd.range(-22, 20), rnd.range(0.08, 0.95)); p[0] -= s * 0.25; }
    const r = 0.45 + rnd() * 0.9;
    foliage(veg, p, [r, r * 0.65, r], 70, leaf, rnd, { size: 0.13, shell: true, wind: 0.04 });
    if (rnd() < 0.25) { // hanging vine
      const len = 1 + rnd() * 3;
      veg.tube([p, [p[0] * 0.99, p[1] - len * 0.5, p[2] + 0.35], [p[0] * 0.985, p[1] - len, p[2] + 0.45]], 0.025, 4, { color: lin(0x2c4a18), wind: 0.06 }, { cap: false });
      foliage(veg, [p[0] * 0.99, p[1] - len * 0.6, p[2] + 0.4], [0.25, len * 0.5, 0.25], 40, leaf, rnd, { size: 0.1, wind: 0.08 });
    }
  }
  w.add(veg.build());
  const fern = fernGeo(rng(52), lin(0x4f9a22));
  w.instances(fern, scatter(420, rnd, (r) => {
    const k = r();
    if (k < 0.55) { const s = r.sign(), x = s * r.range(8.2, 12.6), z = r.range(-14, 18); return { p: [x, -0.15 + r() * 0.4 + Math.max(0, Math.abs(x) - 10.5) * 0.8, z], q: r() * TAU, s: r.range(0.6, 1.7), c: cjit([1, 1, 1], r, 0.25) }; }
    const s = r.sign(), p = sidePt(s, r.range(-20, 18), r.range(0.05, 0.6));
    return { p: [p[0] - s * 0.35, p[1], p[2]], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * TAU, s * 0.55, 'ZYX')), s: r.range(0.5, 1.2), c: cjit([1, 1, 1], r, 0.25) };
  }));
  // flowers on the banks
  const fl = new GB();
  for (let i = 0; i < 420; i++) {
    const s = rnd.sign(), x = s * rnd.range(8, 11.5), z = rnd.range(-6, 17);
    fl.sphere([x, 0.1 + rnd() * 0.45, z], 0.07, { color: lin(rnd.pick([0xff3a6a, 0xffd21a, 0xf4f0ff, 0xb44cf0, 0xff8a1a])), rough: 0.6, trans: 0.5, emit: 0.03 }, 6, 5);
  }
  w.add(fl.build(), { shadow: false });

  // rope bridge with a hiker
  const br = new GB();
  const bx0 = -12.2, bx1 = 12.4, bz = -3.2;
  const deck = (u) => [mix(bx0, bx1, u), 7.7 - Math.sin(u * PI) * 1.5 + 0.4 * u, bz];
  for (let i = 0; i < 86; i++) {
    const u = (i + 0.5) / 86, p = deck(u), p2 = deck(u + 0.005);
    br.box([p[0], p[1], p[2]], [0.23, 0.09, 1.45 + (rnd() - 0.5) * 0.14], { color: cjit(lin(0x9a6a38), rnd, 0.22), rough: 0.85, tex: 1 }, [(rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.08, Math.atan2(p2[1] - p[1], p2[0] - p[0])]);
  }
  const rope = { color: lin(0xb8945a), rough: 0.9, tex: 1 };
  for (const dz of [-0.76, 0.76]) {
    for (const h of [-0.05, 1.12]) br.tube(Array.from({ length: 41 }, (_, i) => { const p = deck(i / 40); return [p[0], p[1] + h, p[2] + dz]; }), 0.055, 6, rope);
    for (let i = 1; i < 36; i++) { const p = deck(i / 36); br.tube([[p[0], p[1], p[2] + dz], [p[0], p[1] + 1.12, p[2] + dz]], 0.022, 4, rope, { cap: false }); }
    for (const x of [bx0, bx1]) br.box([x, deck(x < 0 ? 0 : 1)[1] + 0.6, bz + dz], [0.3, 1.9, 0.3], { color: lin(0x5a3a20), rough: 0.9, tex: 1 });
  }
  w.add(br.build());
  const hiker = new THREE.Group(); w.scene.add(hiker);
  const mk = (sw) => { const g = personGeo({ top: lin(0xe0241c), legs: lin(0x30405a), swing: sw, hat: lin(0xffd020) }); g.box([0, 1.22, -0.2], [0.34, 0.45, 0.2], { color: lin(0x1f6ab0), rough: 0.7, tex: 7 }); return w.add(g.build(), { parent: hiker, cull: false }); };
  const h1 = mk(0.26), h2 = mk(-0.26);
  w.animators.push((t) => {
    const u = clamp(0.3 + t * 0.011, 0.05, 0.95), p = deck(u);
    hiker.position.set(p[0], p[1] + 0.03, p[2]);
    hiker.rotation.y = PI / 2;
    const st = Math.sin(t * 5.2);
    h1.visible = st > 0; h2.visible = st <= 0;
  });

  // spray and mist
  w.particles(520, {
    seed: 55, attr: (i, r) => { const b = bases[r() < 0.7 ? 0 : r.int(1, bases.length - 1)]; return [b[0], 0.2, b[1], b[2]]; },
    motion: `float k=fract(s.x+t*(0.16+0.1*s.y)); float an=s.z*6.2831;
      pos=a.xyz+vec3(cos(an)*(a.w*0.4+k*2.6), sin(k*3.14159*0.75)*(1.2+2.8*s.w*min(a.w,2.0)/2.0), sin(an)*(0.6+k*2.0)+k*0.6);
      size=(0.35+1.5*k)*(0.5+min(a.w,3.0)*0.22); alpha=smoothstep(0.0,0.1,k)*(1.0-k)*0.42; spin=s.w*6.28+t*0.3;`,
    frag: `float n=fbm_(vQ*1.8+vSeed.xy*20.0); al*=smoothstep(1.0,0.1,r+(0.5-n)*0.9); col=vec3(0.88,0.95,1.02)*(0.8+0.35*n);`,
  });
  w.particles(600, {
    seed: 56, attr: (i, r) => { const b = bases[0]; return [b[0], 0, b[1], 0]; },
    motion: `float k=fract(s.x+t*(0.45+0.3*s.y)); float an=s.z*6.2831; float sp=1.0+3.2*s.w;
      pos=a.xyz+vec3(cos(an)*sp*k, 3.4*k*(1.0-k)*(0.6+s.y*1.6), sin(an)*sp*k*0.7); size=0.025+0.03*s.w; alpha=(1.0-k)*0.9;`,
    frag: `al*=smoothstep(1.0,0.2,r); col=vec3(1.2,1.3,1.35);`,
  });
  // rainbow: placed by angle from the antisolar point (red 42.4 deg, violet 40.6 deg)
  const rbMat = new THREE.ShaderMaterial({
    uniforms: w.u,
    vertexShader: 'varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }',
    fragmentShader: `varying vec3 vW; uniform vec3 uSunDir; uniform float uTime;
      ${GLSL_COMMON}
      vec3 spec(float x){ return vec3(smoothstep(0.42,0.72,x)+0.4*smoothstep(0.2,0.04,x), smoothstep(0.14,0.45,x)*smoothstep(0.92,0.58,x), smoothstep(0.52,0.2,x))*smoothstep(0.0,0.12,x)*smoothstep(1.0,0.86,x); }
      void main(){
        vec3 d=normalize(vW-cameraPosition);
        float a=degrees(acos(clamp(dot(d,-uSunDir),-1.0,1.0)));
        vec3 c=spec((a-40.2)/2.5)+spec((53.6-a)/3.2)*0.3;
        c+=vec3(0.07)*smoothstep(40.6,37.0,a)*smoothstep(28.0,38.0,a);
        float mist=smoothstep(-0.2,2.5,vW.y)*smoothstep(17.0,8.0,vW.y)*(0.55+0.7*fbm_(vW.xy*0.22+vec2(uTime*0.12,-uTime*0.2)));
        mist*=smoothstep(15.0,9.0,abs(vW.x));
        gl_FragColor=vec4(c*mist*0.46, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  const rb = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), rbMat);
  rb.position.set(0, 10, -8); rb.renderOrder = 8;
  w.scene.add(rb);
  // birds
  const bird = new GB();
  bird.ellipsoid([0, 0, 0], [0.07, 0.06, 0.2], { color: lin(0xf4f4f0), rough: 0.6 }, 8, 6);
  for (const s of [1, -1]) bird.poly([[0, 0, 0.08], [s * 0.5, 0.04, -0.1], [s * 0.14, 0, -0.09]], { color: lin(0xe8e8e8), rough: 0.6, trans: 0.4 }, [0, 1, 0]);
  const birds = [];
  for (let i = 0; i < 12; i++) birds.push({ m: w.add(bird.build(), { shadow: false, cull: false }), r: rnd.range(3, 8), sp: rnd.range(0.35, 0.6), ph: rnd() * TAU, c: [rnd.range(-5, 5), rnd.range(9, 15), rnd.range(-12, -5)] });
  w.animators.push((t) => {
    for (const b of birds) {
      const a = t * b.sp + b.ph;
      b.m.position.set(b.c[0] + Math.cos(a) * b.r, b.c[1] + Math.sin(a * 1.7) * 0.7, b.c[2] + Math.sin(a) * b.r * 0.5);
      b.m.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a) * 0.5), Math.sin(a * 2) * 0.3);
      b.m.scale.set(0.7 + 0.4 * Math.abs(Math.sin(t * 7 + b.ph)), 1, 1);
    }
  });

  w.setShadow([0, 6, -8], 26, 2048, { soft: 2.0, bias: 0.12 });
  const cam = new THREE.PerspectiveCamera(56, 1, 0.3, 3000);
  return {
    world: w, aspect: 1, map: [0.5, 0.5, 0, 0], cam,
    camera(t, px, py) {
      cam.position.set(px * 3.2, 8.0 + py * 2.4, 20.5);
      cam.lookAt(0, 7.0, -10);
      return cam;
    },
  };
}
