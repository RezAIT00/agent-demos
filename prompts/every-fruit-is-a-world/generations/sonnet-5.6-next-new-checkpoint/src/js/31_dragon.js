// ---------------------------------------------------------------- RED DRAGONFRUIT (Selenicereus costaricensis): a magenta dusk sea
const DRAGON = { A: 56, B: 40, H: 40, sea: -0.35 };
const dragonOutline = (a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return [c * DRAGON.A * (1 + 0.006 * Math.sin(5 * a)), s * DRAGON.B * (1 - 0.055 * c) * (1 + 0.008 * Math.sin(7 * a))];
};
const dragonRn = (x, z) => {
  const c = x / DRAGON.A;
  return Math.hypot(c, z / (DRAGON.B * (1 - 0.055 * clamp(c, -1, 1))));
};
// the seeds: a longitudinal section crosses a couple of hundred of ~4,700
const DRAGON_PLAN = (() => {
  const r = rng(4700);
  const villages = [[-30, 3], [-17, -17], [-12, 15], [2, -3], [14, 18], [17, -19], [30, 5], [40, -11], [-40, -13], [-2, 27], [4, -29], [-27, 22], [29, 22], [-36, 15]]
    .map(([x, z], i) => ({ x: x + r.range(-1.5, 1.5), z: z + r.range(-1.5, 1.5), R: r.range(2.6, 3.7), i }));
  const seeds = poisson(r, -DRAGON.A, -DRAGON.B, DRAGON.A, DRAGON.B, 4.3, (x, z) => dragonRn(x, z) < 0.845 && villages.every((v) => Math.hypot(v.x - x, v.z - z) > v.R + 1.2))
    .map(([x, z], i) => ({ x, z, len: i % 9 === 4 ? r.range(3.1, 3.6) : r.range(1.9, 2.8), yaw: r.range(0, TAU), tilt: r.range(-0.35, 0.35), roll: r.range(-0.6, 0.6) }));
  return { villages, seeds };
})();
function dragonHeight(x, z) {
  const rn = dragonRn(x, z), a = Math.atan2(z / DRAGON.B, x / DRAGON.A);
  let h = -3.0 + 2.6 * fbm2(x * 0.11 + 9, z * 0.11, 3) + 0.55 * noise2(x * 0.55, z * 0.55) + 0.15 * noise2(x * 1.9, z * 1.9);
  h = Math.min(h, -0.9);
  for (const v of DRAGON_PLAN.villages) {
    const d = Math.hypot(v.x - x, v.z - z) / v.R;
    if (d < 1.9) {
      const cone = (1.15 + 0.55 * noise2(x * 1.3, z * 1.3) + 0.25 * noise2(x * 3.1, z * 3.1)) * smooth(1.08, 0.55, d) - 0.55 * smooth(1.9, 0.9, d) * (1 - smooth(1.08, 0.55, d));
      h = lerp(h, Math.max(h, cone), smooth(1.9, 1.25, d));
    }
  }
  const jag = 0.5 + 0.5 * noise2(a * 13, 3.1);
  const cliff = 2.1 + 3.1 * jag * jag + 0.7 * noise2(x * 0.9, z * 0.9) + 0.3 * noise2(x * 2.7, z * 2.7);
  const foot = 0.875 + 0.022 * noise2(a * 19, 7.7);
  h = lerp(h, cliff, smooth(foot, foot + 0.045, rn));
  return lerp(h, 0.0, smooth(0.968, 0.999, rn));
}

function dragonFaceMaterial() {
  const vil = DRAGON_PLAN.villages.map((v) => V3(v.x, v.z, v.R));
  return makeMaterial({
    name: 'dragonFlesh',
    uniforms: { uVil: { value: vil } },
    fragmentPars: `uniform vec3 uVil[${vil.length}];`,
    surface: `
      vec2 p = vUv;
      float rn = length(p / vec2(${DRAGON.A.toFixed(1)}, ${DRAGON.B.toFixed(1)}*(1.0 - 0.055*clamp(p.x/${DRAGON.A.toFixed(1)}, -1.0, 1.0))));
      vec2 pw = p + (vec2(vnoise(vec3(p*0.8,0.0)), vnoise(vec3(p*0.8,7.0))) - 0.5)*0.9;
      vec3 c1 = voronoi2(pw*1.35);
      vec3 c2 = voronoi2(pw*4.2 + 11.0);
      float fib = fbm(vec3(atan(p.y*1.4, p.x)*22.0 + fbm3o(vec3(p*0.2,2.0))*4.0, length(p)*0.12, 1.0));
      vec3 col = mix(vec3(0.24,0.002,0.052), vec3(0.62,0.008,0.17), smoothstep(0.25,0.75,fbm(vec3(p*0.13, 4.0))));
      col = mix(col, vec3(0.80,0.03,0.30), smoothstep(0.55,0.72,fib)*0.55);
      col *= 0.78 + 0.42*c1.z;
      col = mix(col, col*1.5 + vec3(0.03,0.0,0.02), smoothstep(0.14,0.0,c1.y-c1.x)*0.6);
      col *= 0.9 + 0.2*c2.z;
      // cliffs: the rind in section, pale pith under a magenta skin, banded
      float cl = smoothstep(0.875, 0.915, rn);
      float strata = fbm(vec3(vObj.y*2.2 + fbm3o(vObj*0.6)*1.2, rn*9.0, 0.0));
      vec3 pith = mix(vec3(0.30,0.012,0.12), vec3(0.72,0.28,0.38), smoothstep(0.42,0.7,strata));
      pith *= 0.55 + 0.75*smoothstep(0.3, 0.7, fbm(vec3(atan(p.y, p.x)*38.0, vObj.y*0.5, 3.0)));
      pith = mix(pith, vec3(0.62,0.015,0.17), smoothstep(0.955,0.975,rn));
      pith = mix(pith, vec3(0.14,0.30,0.02), smoothstep(3.1,4.6,vObj.y + fbm3o(vObj*0.9)*1.4)*0.85);
      col = mix(col, pith*(0.82+0.36*vnoise(vObj*3.0)), cl);
      // volcanic village islets
      float vd = 9.0;
      for (int i = 0; i < ${vil.length}; i++) vd = min(vd, length(p - uVil[i].xy) / uVil[i].z);
      float lava = smoothstep(1.2, 1.02, vd + (vnoise(vec3(p*2.2,1.0))-0.5)*0.25);
      vec3 vr = voronoi3(vObj*2.3);
      vec3 rockC = mix(vec3(0.012,0.006,0.012), vec3(0.075,0.035,0.045), fbm(vObj*1.6)) * (0.7 + 0.6*vr.z);
      rockC = mix(rockC, vec3(0.11,0.085,0.07), smoothstep(0.75, 0.35, vd)*0.7);
      rockC = mix(rockC, vec3(0.05,0.17,0.03), smoothstep(0.55,0.75,fbm(vObj*1.3+4.0)) * smoothstep(0.2,0.9,vObj.y) * 0.8);
      col = mix(col, rockC, lava);
      s.albedo = col;
      s.rough = mix(0.42, 0.6, lava);
      float bh = (1.0-c1.x)*0.16 + (1.0-c2.x)*0.04 + fib*0.1 + cl*(strata*0.35 + vnoise(vObj*5.0)*0.1);
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      s.coat = 0.8*(1.0-cl*0.6); s.coatRough = 0.07;
      s.coatN = bumpNormal(s.Ng, vWPos, (1.0-c1.x)*0.1 + (1.0-c2.x)*0.02, 1.0);
      s.trans = 0.6; s.transColor = col*vec3(1.7,0.9,1.1) + vec3(0.04,0.0,0.01);
      s.wrap = 0.35;
      s.trans *= 1.0 - lava; s.coat *= 1.0 - 0.7*lava;
      s.N = normalize(mix(s.N, bumpNormal(s.Ng, vWPos, vr.x*0.3 + vnoise(vObj*7.0)*0.06, 1.0), lava));
      s.emissive = col*0.05*(1.0-cl)*(1.0-lava);
    `,
  });
}
function dragonSkinMaterial() {
  return makeMaterial({
    name: 'dragonSkin',
    surface: `
      vec3 p = vObj;
      float f = fbm(p*0.07), f2 = fbm3o(p*0.6);
      vec3 col = mix(vec3(0.42,0.002,0.10), vec3(0.78,0.015,0.22), smoothstep(0.3,0.72,f));
      col = mix(col, vec3(0.90,0.13,0.14), smoothstep(0.52,0.78,fbm(p*0.10+9.0))*0.55);
      // the leathery skin: fine veins running from stem to crown, pale freckles, tiny pores
      vec3 q = vec3(p.x*0.09, atan(p.z, p.y)*13.0 + fbm3o(p*0.15)*3.0, length(p.yz)*0.2);
      float vein = 1.0 - abs(vnoise(q)*2.0 - 1.0);
      vein = pow(vein, 5.0);
      col = mix(col, col*vec3(1.35,3.0,1.5) + vec3(0.02,0.01,0.01), vein*0.35);
      col *= 0.86 + 0.28*f2;
      vec3 v = voronoi3(p*1.5);
      col = mix(col, vec3(0.92,0.42,0.36), smoothstep(0.13,0.05,v.x)*step(0.55,v.z)*0.7);
      col = mix(col, vec3(0.30,0.001,0.07), smoothstep(0.2,0.08,voronoi3(p*0.7+4.0).x)*0.3);
      s.albedo = col; s.rough = 0.4;
      s.coat = 0.75; s.coatRough = 0.1;
      float bh = vein*0.2 + f2*0.22 + fbm3o(p*2.4)*0.05 - smoothstep(0.1,0.04,v.x)*0.04;
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      s.coatN = bumpNormal(s.Ng, vWPos, vein*0.14 + f2*0.16 + vnoise(p*3.0)*0.025, 1.0);
      s.trans = 0.22; s.transColor = col*1.4; s.wrap = 0.3;
    `,
  });
}
// a leathery scale with a green tip; grows along +x from its base, curling toward +y
function bractGeom(L, W, curl, seed) {
  const g = gridSurface(36, 18, (u, v) => {
    const w = W * Math.pow(Math.sin(Math.PI * Math.min(0.992, u * 0.84 + 0.15)), 0.8) * (1 - u * u * 0.7);
    const s = v - 0.5;
    const y = curl * L * u * u * u * 1.15 + curl * L * 0.12 * u + s * s * W * 1.1 * (1 - u * 0.8) + 0.03 * Math.sin(u * 9 + seed) * s - 0.03 * W * Math.exp(-((s / 0.05) ** 2));
    return V3(u * L * (1 - 0.14 * u * u * curl), y, s * w);
  });
  const A = C3('#c4055c'), B = C3('#e8456a'), G = C3('#8cbf14'), G2 = C3('#c9d63a'), tmp = new THREE.Color();
  return paintFn(g, (x, y, z, u, v) => {
    // magenta at the root, turning chartreuse then green toward the tip and along the very edges
    const edge = Math.abs(v - 0.5) * 2;
    const t = u + 0.12 * edge * edge + 0.1 * noise3(x * 5, y * 5, z * 5 + seed);
    tmp.copy(A).lerp(B, smooth(0.15, 0.45, t)).lerp(G2, smooth(0.5, 0.68, t)).lerp(G, smooth(0.72, 0.98, t));
    const rib = 1 - 0.14 * Math.exp(-(((v - 0.5) / 0.035) ** 2)) - 0.08 * Math.pow(Math.abs(Math.sin((v - 0.5) * 38 + u * 3)), 8);
    return tmp.multiplyScalar(rib * (0.9 + 0.2 * noise3(x * 17, y * 17, z * 17)));
  }, [0.38, 0.5, 0.5, 0]);
}

// a seed standing out of the sea as a little volcano: the seed's oval outline, eroded flanks, a crater
// unit length along x; `flat` = an old islet with its top worn level (the ones that carry a cottage)
function isletGeom(seed, flat) {
  const prof = flat
    ? [[0.5, -0.24], [0.52, 0.0], [0.45, 0.09], [0.36, 0.16], [0.3, 0.2], [0.24, 0.21], [0.0, 0.215]]
    : [[0.5, -0.24], [0.53, 0.0], [0.38, 0.11], [0.25, 0.25], [0.165, 0.37], [0.11, 0.34], [0.0, 0.27]];
  const g = gridSurface(56, 36, (u, v) => {
    const k = v * (prof.length - 1), i = Math.min(prof.length - 2, Math.floor(k)), f = k - i;
    const rr = lerp(prof[i][0], prof[i + 1][0], f), h = lerp(prof[i][1], prof[i + 1][1], f);
    const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a);
    const gully = 1 + (0.16 * Math.pow(Math.abs(Math.sin(a * 4.5 + 2.2 * noise2(ca * 2 + seed, sa * 2))), 0.6) - 0.09) * smooth(0.05, 0.2, h) + 0.13 * noise2(ca * 3.1 + seed * 7, sa * 3.1);
    const taper = 1 - 0.16 * Math.max(0, ca);
    return V3(ca * rr * gully, h + 0.025 * noise3(ca * rr * 11 + seed, sa * rr * 11, h * 11), -sa * rr * 0.74 * taper * gully);
  }, { closedU: true });
  return g;
}

function buildDragonWorld(root, fx) {
  const r = rng(1986);
  const H = dragonHeight, SEA = DRAGON.sea;
  const { villages, seeds } = DRAGON_PLAN;

  // --- seed islets: black, wet, pitted
  const seedGeom = kiwiSeedGeom();
  const rock = makeMaterial({
    name: 'wetSeed',
    surface: `
      vec3 v = voronoi3(vObj*13.0);
      float pit = smoothstep(0.34, 0.1, v.x);
      s.albedo = mix(vec3(0.006,0.003,0.006), vec3(0.045,0.018,0.02), fbm(vObj*4.0)) + vec3(0.03,0.01,0.02)*smoothstep(0.1,0.0,v.y-v.x);
      s.rough = 0.2; s.coat = 1.0; s.coatRough = 0.04;
      s.N = bumpNormal(s.Ng, vWPos, -pit*0.06 + vnoise(vObj*26.0)*0.012, 1.0);
      s.coatN = bumpNormal(s.Ng, vWPos, -pit*0.035, 1.0);
      s.sheen = 0.0;
      // warm rim from the lanterns across the water
      float rim = pow(1.0 - max(0.0, dot(s.Ng, normalize(cameraPosition - vWPos))), 3.0);
      s.emissive = vec3(0.35, 0.05, 0.12)*rim;
    `,
  });
  const volcano = makeMaterial({
    name: 'isletRock',
    varyings: 'varying float vLive;',
    vertexPars: 'attribute float alive;',
    vertex: 'vLive = alive;',
    surface: `
      float h = vObj.y, rr = length(vObj.xz*vec2(1.0, 1.35));
      vec3 v = voronoi3(vObj*14.0);
      float flank = fbm(vObj*vec3(5.0, 14.0, 5.0));
      vec3 col = mix(vec3(0.010,0.006,0.010), vec3(0.17,0.075,0.062), smoothstep(0.01,0.2,h)*smoothstep(0.3,0.7,flank));
      col = mix(col, vec3(0.30,0.17,0.13), smoothstep(0.56,0.76,fbm(vObj*vec3(2.0,22.0,2.0)+3.0))*smoothstep(0.08,0.2,h)*0.7);
      // green on the gentle lower slopes, pale sand where the surf throws it up
      float green = smoothstep(0.46,0.62,fbm(vObj*5.5+9.0))*smoothstep(0.03,0.07,h)*(1.0-smoothstep(0.17,0.27,h));
      col = mix(col, mix(vec3(0.025,0.15,0.018), vec3(0.17,0.34,0.02), v.z), green);
      col = mix(col, vec3(0.50,0.27,0.20), smoothstep(0.055,0.035,h)*smoothstep(0.008,0.025,h)*0.85);
      col *= 0.75 + 0.5*v.z;
      s.albedo = col;
      float wet = smoothstep(0.06, 0.0, h);
      s.rough = mix(0.75, 0.15, wet); s.coat = wet; s.coatRough = 0.05;
      s.N = bumpNormal(s.Ng, vWPos, -smoothstep(0.3,0.08,v.x)*0.03 + flank*0.05, 1.0);
      s.coatN = s.N;
      // the live ones hold a pool of lava, with a few threads down the flank
      float crater = vLive*smoothstep(0.16, 0.07, rr)*smoothstep(0.22, 0.3, h);
      float thread = vLive*smoothstep(0.035, 0.0, abs(fbm3o(vObj*vec3(7.0,2.0,7.0)+vLive*3.0)-0.5))*smoothstep(0.09,0.3,h);
      float churn = fbm3o(vec3(vObj.xz*22.0, uTime*0.9));
      s.emissive = mix(vec3(1.6,0.10,0.02), vec3(5.0,1.5,0.12), smoothstep(0.4,0.65,churn))*crater + vec3(1.8,0.22,0.03)*thread*0.8;
      float rim = pow(1.0 - max(0.0, dot(s.Ng, normalize(cameraPosition - vWPos))), 3.0);
      s.emissive += vec3(0.30, 0.06, 0.10)*rim;
    `,
  });
  const live = (i) => (i % 9 !== 4 && i % 5 !== 1 && i % 7 !== 3 && i % 3 === 2 ? 1 : 0);
  const isl = seeds.map((s, i) => {
    const sy = r.range(0.95, 1.5);
    s.sy = i % 9 === 4 ? 1.0 : sy;
    return { i, p: V3(s.x, SEA + r.range(-0.01, 0.06), s.z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.yaw, 0)), s: [s.len * r.range(1.0, 1.2), s.len * s.sy, s.len * r.range(0.95, 1.2)] };
  });
  const lavaAttr = { alive: [1, (it) => live(it.i)] };
  [0, 1, 2].forEach((k) => root.add(instanced(isletGeom(3 + k * 5, false), volcano, isl.filter((it) => it.i % 9 !== 4 && it.i % 3 === k), { attrs: lavaAttr })));
  root.add(instanced(isletGeom(31, true), volcano, isl.filter((it) => it.i % 9 === 4), { attrs: { alive: [1, () => 0] } }));
  // village islets are clusters of seeds welded by old lava
  const cl = [];
  for (const v of villages) {
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU + r.range(-0.2, 0.2), rr = v.R * r.range(0.72, 1.02);
      const x = v.x + Math.cos(a) * rr, z = v.z + Math.sin(a) * rr;
      cl.push({ p: V3(x, Math.max(SEA, H(x, z)) + 0.05, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.4, 0.4), -a + 1.57 + r.range(-0.5, 0.5), r.range(-0.4, 0.4), 'YZX')), s: r.range(1.5, 2.4) });
    }
  }
  root.add(instanced(seedGeom, rock, cl));

  // --- houses with lit windows
  const roofs = ['#ff7a2f', '#12a39a', '#e0b53a', '#7a3fb0', '#f2e6cf'];
  const walls = ['#d9a06a', '#f0d2a8', '#b9745a', '#e8c07a'];
  const huts = [0, 1, 2, 3].map((i) => hutGeom(i + 20, { wall: walls[i], roof: roofs[i], glow: 3.2, stilts: true, roofKind: i % 2 ? 'cone' : 'gable' }));
  const hutLists = huts.map(() => []);
  const lanterns = [], glows = [];
  const warm = new THREE.Color(1.0, 0.45, 0.12), rose = new THREE.Color(1.0, 0.25, 0.35);
  const planks = [], people = [], palmsL = [], posts = [];
  const shirts = ['#ffd23a', '#1fb6ff', '#ffffff', '#3ddc84', '#ff8a30'];
  const lamp = (p, c = warm, glow = 0.9) => { lanterns.push({ p, s: 1, tint: WHITE }); glows.push({ p, r: glow, c: c.clone().multiplyScalar(0.55) }); };
  villages.forEach((v, vi) => {
    const nh = vi % 3 === 0 ? 4 : 3;
    const y0 = (x, z) => Math.max(H(x, z), SEA);
    for (let k = 0; k < nh; k++) {
      const a = (k / nh) * TAU + vi + r.range(-0.3, 0.3), rr = k === 3 ? 0 : v.R * 0.46;
      const x = v.x + Math.cos(a) * rr, z = v.z + Math.sin(a) * rr;
      const s = r.range(0.58, 0.8) * (k === 3 ? 1.15 : 1);
      hutLists[r.int(0, 3)].push({ p: V3(x, y0(x, z) - 0.06, z), r: [0, -a + r.range(-0.4, 0.4) + Math.PI / 2, 0], s });
      glows.push({ p: V3(x + Math.cos(a) * 0.55 * s, y0(x, z) + 1.2 * s, z + Math.sin(a) * 0.55 * s), r: 1.1, c: warm.clone().multiplyScalar(0.3) });
    }
    // jetty
    const ja = vi * 2.3 + 0.7, dx = Math.cos(ja), dz = Math.sin(ja);
    for (let k = 0; k < 15; k++) {
      const d = v.R * 0.6 + k * 0.27;
      const x = v.x + dx * d, z = v.z + dz * d;
      const y = SEA + 0.3;
      planks.push({ p: V3(x, y, z), r: [0, -ja, 0], s: [1, 1, r.range(0.9, 1.1)], tint: C3(r.pick(['#8a5a34', '#a6713f', '#6d4526'])) });
      if (k % 3 === 0) for (const side of [-1, 1]) posts.push({ p: V3(x - dz * side * 0.34, SEA - 1.0, z + dx * side * 0.34), s: [0.8, 1.42, 0.8], tint: C3('#5a3a22') });
    }
    const end = v.R * 0.6 + 15 * 0.27;
    lamp(V3(v.x + dx * end, SEA + 1.05, v.z + dz * end), vi % 2 ? warm : rose);
    posts.push({ p: V3(v.x + dx * end, SEA + 0.1, v.z + dz * end), s: [0.5, 0.82, 0.5], tint: C3('#3a2414') });
    v.jetty = V3(v.x + dx * (end + 0.8), SEA, v.z + dz * (end + 0.8));
    // a string of lanterns between two poles
    const a0 = ja + 1.9, a1 = ja + 3.7;
    const P = V3(v.x + Math.cos(a0) * v.R * 0.8, 0, v.z + Math.sin(a0) * v.R * 0.8), Q = V3(v.x + Math.cos(a1) * v.R * 0.8, 0, v.z + Math.sin(a1) * v.R * 0.8);
    P.y = y0(P.x, P.z) + 1.55; Q.y = y0(Q.x, Q.z) + 1.55;
    for (let k = 0; k <= 5; k++) { const t = k / 5; lamp(P.clone().lerp(Q, t).add(V3(0, -1.6 * t * (1 - t), 0)), r() < 0.7 ? warm : rose, 0.55); }
    for (const E of [P, Q]) posts.push({ p: V3(E.x, E.y - 1.7, E.z), s: [0.55, 1.75, 0.55], tint: C3('#4a2c18') });
    for (let k = 0; k < 4; k++) {
      const a = r.range(0, TAU), rr = r.range(0.2, 0.75) * v.R;
      const x = v.x + Math.cos(a) * rr, z = v.z + Math.sin(a) * rr;
      const p0 = V3(x, y0(x, z) + 0.02, z), a2 = a + r.range(0.8, 1.8);
      const x2 = v.x + Math.cos(a2) * rr, z2 = v.z + Math.sin(a2) * rr;
      people.push({ path: [p0, V3(x2, y0(x2, z2) + 0.02, z2)], speed: r() < 0.5 ? 0 : r.range(0.7, 1.1), phase: r.range(0, 6), tint: C3(r.pick(shirts)), yaw: r.range(0, 6), s: 0.62 });
    }
    if (vi % 2 === 0) {
      const a = ja + 2.8, x = v.x + Math.cos(a) * v.R * 0.55, z = v.z + Math.sin(a) * v.R * 0.55;
      palmsL.push({ p: V3(x, y0(x, z) - 0.15, z), q: orient(V3(Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25), r.range(0, 6)), s: r.range(3.0, 4.2), tint: C3('#9fd0a0') });
    }
  });
  // the small islets: a lamp-lit cottage here, a tuft of green there
  const tufts = [];
  seeds.forEach((s, i) => {
    const top = SEA + s.len * 0.21 * s.sy;
    const side = V3(Math.cos(s.yaw), 0, -Math.sin(s.yaw)).multiplyScalar(s.len * 0.3);   // a shoulder of the cone
    if (i % 9 === 4) {
      hutLists[i % 4].push({ p: V3(s.x, top - 0.04, s.z), r: [0, r.range(0, 6), 0], s: r.range(0.42, 0.52) });
      lamp(V3(s.x + 0.9, SEA + 0.8, s.z + 0.5), i % 2 ? warm : rose, 0.7);
      glows.push({ p: V3(s.x, top + 0.5, s.z), r: 1.2, c: warm.clone().multiplyScalar(0.32) });
    } else if (i % 7 === 3) lamp(V3(s.x + side.x, SEA + s.len * 0.2 * s.sy, s.z + side.z), i % 3 ? warm : rose, 0.65);
    else if (i % 5 === 1) palmsL.push({ p: V3(s.x + side.x, SEA + s.len * 0.06 * s.sy, s.z + side.z), q: orient(V3(side.x * 0.5, 1, side.z * 0.5).normalize(), r.range(0, 6)), s: r.range(1.7, 2.8), tint: C3('#8fc090') });
    else if (live(i)) glows.push({ p: V3(s.x, SEA + s.len * 0.4 * s.sy, s.z), r: s.len * 0.55, c: new THREE.Color(1.0, 0.3, 0.05).multiplyScalar(0.5) });
    if (i % 3 === 0) for (let k = 0; k < 4; k++) { const a = r.range(0, TAU); tufts.push({ p: V3(s.x + Math.cos(a) * s.len * 0.36, SEA + 0.06, s.z + Math.sin(a) * s.len * 0.27), q: orient(V3(r.range(-0.3, 0.3), 1, r.range(-0.3, 0.3)), r.range(0, 6)), s: r.range(0.22, 0.45), tint: C3(r.pick(['#3f9a2a', '#6fae1e', '#2c7a40'])) }); }
  });
  root.add(instanced(fernGeom(21, 8), leafPropMaterial({ name: 'dtuft' }), tufts, { attrs: TINT_ATTR }));

  const hutMat = propMaterial({ grain: 7, name: 'dhut' });
  huts.forEach((g, i) => root.add(instanced(g, hutMat, hutLists[i], { attrs: TINT_ATTR })));
  const wood = propMaterial({ grain: 6, name: 'dwood' });
  root.add(instanced(paint(new THREE.BoxGeometry(0.22, 0.06, 0.7), WHITE, [0.8, 0, 0, TINTED]), wood, planks, { attrs: TINT_ATTR }));
  root.add(instanced(paint(cyl(0.07, 0.07, 1, 6), WHITE, [0.85, 0, 0, TINTED]), wood, posts, { attrs: TINT_ATTR }));
  root.add(instanced(lanternGeom('#ff8a24', 0.17, 6), propMaterial({ grain: 20, name: 'lantern' }), lanterns, { attrs: TINT_ATTR, cast: false }));
  root.add(glowSprites(glows, glowMaterial(1.0)));
  root.add(instanced(palmGeom(7), leafPropMaterial({ name: 'dpalm' }), palmsL, { attrs: TINT_ATTR }));

  const w = new Walkers(personGeom({}), peopleMaterial(), people);
  root.add(w.mesh); fx.updaters.push(w);

  // --- boats with lanterns, plying between the villages
  const boat = merged([
    boatGeom('#57206a', null),
    paint(xform(cyl(0.03, 0.03, 0.8, 6), { p: [0.75, 0.15, 0] }), C3('#3a2414'), [0.8, 0, 0, 0]),
    paint(xform(sphereG(0.17, 10, 8), { p: [0.75, 1.02, 0] }), C3('#ffa032'), [0.4, 0.3, 0, 7]),
    paint(xform(cyl(0.15, 0.1, 0.42, 8), { p: [-0.35, 0.17, 0] }), C3('#ffd23a'), [0.8, 0.2, 0, 0]),
    paint(xform(sphereG(0.11, 8, 6), { p: [-0.35, 0.72, 0] }), C3('#a5673c'), [0.6, 0.2, 0, 0]),
    paint(xform(new THREE.ConeGeometry(0.24, 0.13, 12), { p: [-0.35, 0.85, 0] }), C3('#d8b36a'), [0.8, 0.2, 0, 0]),
  ]);
  const boats = [];
  const clearW = (x, z) => dragonRn(x, z) < 0.84 && villages.every((v) => Math.hypot(v.x - x, v.z - z) > v.R + 0.8);
  let tries = 0;
  while (boats.length < 24 && tries++ < 600) {
    const v = villages[r.int(0, villages.length - 1)];
    const a = r.range(0, TAU), L = r.range(5, 14);
    const p0 = V3(v.jetty.x + r.range(-1, 1), SEA + 0.02, v.jetty.z + r.range(-1, 1));
    const p1 = p0.clone().add(V3(Math.cos(a) * L, 0, Math.sin(a) * L));
    const mid = p0.clone().lerp(p1, 0.5).add(V3(r.range(-2, 2), 0, r.range(-2, 2)));
    if (!clearW(p1.x, p1.z) || !clearW(mid.x, mid.z)) continue;
    boats.push({ path: [p0, mid, p1], speed: r() < 0.2 ? 0 : r.range(0.9, 1.7), phase: r.range(0, 9), tint: WHITE, yaw: r.range(0, 6), s: r.range(0.8, 1.0) });
  }
  const bw = new Walkers(boat, propMaterial({ grain: 8, name: 'boat', vertexPars: 'attribute float ispeed;' }), boats);
  root.add(bw.mesh); fx.updaters.push(bw);
  fx.boats = boats;
  // boat lantern glows travel with the boats
  const boatGlow = glowSprites(boats.map((b) => ({ p: b.path[0].clone().add(V3(0, 0.9, 0)), r: 0.9, c: warm.clone().multiplyScalar(0.45) })), glowMaterial(1.0));
  boatGlow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(boatGlow);
  fx.updaters.push({
    update() {
      const m = new THREE.Matrix4(), p = V3(), q = new THREE.Quaternion(), s = V3(), g = V3();
      for (let i = 0; i < boats.length; i++) {
        bw.mesh.getMatrixAt(i, m); m.decompose(p, q, s);
        g.set(0.75, 1.02, 0).multiplyScalar(s.x).applyQuaternion(q).add(p);
        boatGlow.getMatrixAt(i, m); m.setPosition(g); boatGlow.setMatrixAt(i, m);
      }
      boatGlow.instanceMatrix.needsUpdate = true;
    },
  });

  // --- the sea
  const outline = (a) => { const [x, z] = dragonOutline(a); return [x * 0.925, z * 0.925]; };
  const sea = faceGeom(outline, () => SEA, 300, 600);
  const ovals = seeds.map((s) => ({ x: s.x, z: s.z, len: s.len, c: Math.cos(s.yaw), s: Math.sin(s.yaw) }));
  addWaterAttrs(sea, (x, y, z) => {
    const d = SEA - H(x, z);
    let f = smooth(0.5, 0.0, d) * 0.62;
    for (const o of ovals) {
      const dx = x - o.x, dz = z - o.z;
      if (dx * dx + dz * dz > 8) continue;
      const q = Math.hypot(dx * o.c - dz * o.s, (dx * o.s + dz * o.c) / 0.76);
      f = Math.max(f, 0.97 * Math.exp(-(((q - o.len * 0.62) / 0.27) ** 2)), 0.5 * Math.exp(-(((q - o.len * 1.0) / 0.2) ** 2)));
    }
    return f;
  }, (x, y, z) => Math.max(0.05, SEA - H(x, z)));
  const seaMat = waterMaterial({
    name: 'dsea', deep: '#30022e', scatter: '#b00a58', absorb: [0.22, 0.85, 0.40], depth: 1.7, waveAmp: 2.1, skyTint: [1.2, 0.85, 1.3], clarity: 0.9,
    mirror: 0.24,
    // the low sun lays a broken path of gold across the swell
    surfaceExtra: 's.emissive = vec3(0.018, 0.001, 0.01) + vec3(0.12, 0.006, 0.055)*smoothstep(0.45, 0.9, fbm3o(vec3(vLocal.xz*0.35 + vec2(uTime*0.12, 0.0), uTime*0.25))); s.emissive += vec3(2.6, 0.85, 0.18)*pow(max(0.0, dot(s.N, normalize(uSunDir + normalize(cameraPosition - vWPos)))), 260.0);',
  });
  const sm = new THREE.Mesh(sea, seaMat); sm.layers.set(1); root.add(sm);

  // --- bracts cut through: green-tipped headlands along the cliffs
  const bractMat = propMaterial({ side: THREE.DoubleSide, grain: 2.2, name: 'bract' });
  const blades = [0, 1, 2].map((i) => bractGeom(1, 0.55, 0.55 + 0.2 * i, i * 2.1));
  const rim = [[], [], []];
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * TAU + r.range(-0.07, 0.07);
    const [ox, oz] = dragonOutline(a);
    const out = V3(ox / DRAGON.A / DRAGON.A, 0, oz / DRAGON.B / DRAGON.B).normalize();
    const p = V3(ox * 0.955, H(ox * 0.935, oz * 0.935) - 1.6, oz * 0.955);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), out.clone().multiplyScalar(0.55).add(V3(0, r.range(0.8, 1.2), 0)).normalize());
    rim[k % 3].push({ p, q, s: r.range(7.5, 15), tint: WHITE });
  }
  blades.forEach((g, i) => root.add(instanced(g, bractMat, rim[i], { attrs: TINT_ATTR })));

  // beads of juice on the cliffs
  const dew = [];
  for (let i = 0; i < 700; i++) {
    const a = r.range(0, TAU), [ox, oz] = dragonOutline(a);
    const k = r.range(0.885, 0.995);
    const x = ox * k, z = oz * k;
    const size = Math.pow(r(), 2.4) * 0.5 + 0.07;
    dew.push({ p: V3(x, H(x, z) + size * 0.15, z), n: hfNormal(H, x, z), r: size });
  }
  root.add(dewDrops(dew, dewMaterial('#ffb9dc')));
  fx.villages = villages;
}

function buildDragon(scene, opts) {
  const f = new SplitFruit(Object.assign({ name: 'dragon', H: DRAGON.H, R: DRAGON.B }, opts));
  const face = new THREE.Mesh(faceGeom(dragonOutline, dragonHeight, 260, 640), dragonFaceMaterial());
  const skinMat = dragonSkinMaterial();
  const shell = [new THREE.Mesh(skinGeom(dragonOutline, DRAGON.H, { noise: 0.03, seed: 12, tipFlat: 0.93, bulge: 0.92 }), skinMat)];
  shell.push(new THREE.Mesh(gridSurface(300, 3, (u, v) => {
    const [ox, oz] = dragonOutline(u * TAU);
    return V3(ox, lerp(dragonHeight(ox, oz), -0.05, v), oz);
  }, { closedU: true, flip: true }), skinMat));
  // scales all over the outer skin
  const r = rng(33);
  const surf = (a, v) => { const [ox, oz] = dragonOutline(a), g = v * Math.PI / 2, k = Math.pow(Math.cos(g), 0.92); return V3(ox * k, -DRAGON.H * Math.min(0.93, Math.sin(g)), oz * k); };
  const lists = [[], [], []], bumps = [];
  for (let i = 0; i < 22; i++) {
    const a = (i * 2.399963) % TAU, v = 0.07 + 0.78 * ((i + 0.5) / 22);
    const p = surf(a, v);
    const du = surf(a + 0.01, v).sub(p), dv = surf(a, v + 0.01).sub(p);
    const n = V3().crossVectors(du, dv).normalize();
    if (n.dot(p.clone().add(V3(0, DRAGON.H * 0.3, 0))) < 0) n.negate();
    const along = V3(1, 0, 0).addScaledVector(n, -n.x).normalize();     // toward the crown end
    const side = V3().crossVectors(along, n).normalize();
    const m = new THREE.Matrix4().makeBasis(along, n, side);
    bumps.push({ p: p.clone().addScaledVector(along, 3.0), n: n.clone() });
    lists[i % 3].push({ p: p.addScaledVector(n, -0.5), q: new THREE.Quaternion().setFromRotationMatrix(m), s: r.range(17, 27), tint: WHITE });
  }
  // each scale rises out of a fleshy cushion in the skin
  {
    const g = shell[0].geometry, pos = g.attributes.position, nor = g.attributes.normal, q = V3();
    const out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      q.fromBufferAttribute(pos, i);
      let h = 0, nn = null, best = 0;
      for (const b of bumps) { const d2 = q.distanceToSquared(b.p); if (d2 < 140) { const w = Math.exp(-d2 / 34); h += w; if (w > best) { best = w; nn = b.n; } } }
      const lift = Math.min(1, h) * 2.4 * smooth(0.0, -4.0, q.y);
      out[i * 3] = q.x + (nn ? nn.x * lift : 0); out[i * 3 + 1] = q.y + (nn ? nn.y * lift : 0); out[i * 3 + 2] = q.z + (nn ? nn.z * lift : 0);
    }
    pos.array.set(out); pos.needsUpdate = true; g.computeVertexNormals();
  }
  const bractMat = propMaterial({ side: THREE.DoubleSide, grain: 2.2, name: 'bractSkin' });
  [0, 1, 2].forEach((i) => shell.push(instanced(bractGeom(1, 0.6, 0.2 + 0.12 * i, i + 5), bractMat, lists[i], { attrs: TINT_ATTR })));
  const fx = { updaters: [] };
  const world = new THREE.Group();
  buildDragonWorld(world, fx);
  attachHalves(scene, f, { shell, face: [face], world });
  f.fx = fx;
  return f;
}
