// ---------------------------------------------------------------- POMEGRANATE (Punica granatum 'Wonderful'): a ruby city
const POM = { R: 45, H: 41, rind: 4.0, core: 5.5, floor: -4.2 };
const POM_WALLS = [-2.95, -1.9, -0.85, 0.15, 1.2, 2.25];
const pomOutline = (a) => { const k = 1 + 0.022 * Math.cos(6 * (a - 0.2)) + 0.006 * Math.sin(2 * a); return [Math.cos(a) * POM.R * k, Math.sin(a) * POM.R * k]; };
const pomWallAngle = (k, r) => POM_WALLS[k] + 0.16 * Math.sin(r * 0.11 + k * 1.9) + 0.05 * Math.sin(r * 0.33 + k);
function pomStreet(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let d = 99;
  for (let k = 0; k < POM_WALLS.length; k++) d = Math.min(d, angDist(a, pomWallAngle(k, r)) * r);
  // a ring road half way out
  d = Math.min(d, Math.abs(r - 23.0 - 2.2 * Math.sin(a * 3 + 1)) + 0.25);
  return d;
}
const POM_ARILS = (() => {
  const r = rng(613);
  return poisson(r, -42, -42, 42, 42, 5.0, (x, z) => {
    const rr = Math.hypot(x, z);
    return rr > POM.core + 2.9 && rr < POM.R - POM.rind - 2.6 && pomStreet(x, z) > 3.5;
  }, 30).map(([x, z]) => ({ x, z, w: r.range(2.55, 3.15), h: r.range(6.2, 9.6) + 2.6 * Math.max(0, fbm2(x * 0.09, z * 0.09, 2)), yaw: r.range(0, TAU), tx: r.range(-0.11, 0.11), tz: r.range(-0.11, 0.11), hue: r() }));
})();
function pomHeight(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const ds = pomStreet(x, z);
  let h = POM.floor + 0.55 * noise2(x * 0.45, z * 0.45) + 0.2 * noise2(x * 1.4, z * 1.4);
  h = lerp(h, -1.5 + 0.18 * noise2(x * 0.7, z * 0.7), smooth(2.1, 1.45, ds));
  h = lerp(h, -0.9, smooth(POM.core + 0.7, POM.core - 0.4, r));
  const inner = POM.R - POM.rind + 0.55 * noise2(a * 17, 2);
  h = lerp(h, 3.4 + 0.5 * noise2(x * 0.5, z * 0.5), smooth(inner - 1.7, inner + 0.2, r));
  return lerp(h, 0.0, smooth(POM.R - 1.1, POM.R - 0.05, r) * 1.0);
}

function pomFaceMaterial() {
  return makeMaterial({
    name: 'pomFlesh',
    surface: `
      vec3 p = vObj;
      float r = length(p.xz), a = atan(p.z, p.x);
      vec3 c1 = voronoi3(p*1.7);
      float f = fbm(p*0.5);
      // pale spongy membrane, blushed where the arils pressed on it
      vec3 col = mix(vec3(0.82,0.55,0.20), vec3(0.93,0.76,0.40), smoothstep(0.3,0.7,f));
      col = mix(col, vec3(0.62,0.045,0.035), smoothstep(-2.2,-3.6,p.y)*0.85);
      col *= 0.82 + 0.34*smoothstep(0.0,0.25,c1.y-c1.x);
      // cobbles on the streets
      float street = smoothstep(-1.95, -1.65, p.y) * smoothstep(0.2, -0.4, p.y) * step(r, ${(POM.R - POM.rind - 1.0).toFixed(1)});
      vec3 cob = voronoi2(p.xz*2.9);
      col = mix(col, vec3(0.88,0.62,0.13)*(0.7+0.55*cob.z), street*0.9);
      col *= 1.0 - 0.35*street*smoothstep(0.12,0.0,cob.y-cob.x);
      // the leathery rind in section and its red skin
      float skin = smoothstep(${(POM.R - 1.9).toFixed(1)}, ${(POM.R - 1.1).toFixed(1)}, r + (vnoise(p*1.9)-0.5)*0.6 - 0.9*cos(6.0*(a-0.2)));
      vec3 sk = mix(vec3(0.42,0.010,0.012), vec3(0.75,0.09,0.015), fbm(p*0.22));
      col = mix(col, sk, skin);
      s.albedo = col; s.rough = mix(0.55, 0.3, skin);
      s.N = bumpNormal(s.Ng, vWPos, c1.x*0.2*(1.0-street) + street*smoothstep(0.0,0.2,cob.y-cob.x)*0.09 + f*0.2, 1.0);
      s.coat = 0.35 + 0.35*skin; s.coatRough = 0.12;
      s.coatN = s.N;
      s.trans = 0.4*(1.0-skin); s.transColor = col*vec3(1.4,0.9,0.7);
      s.wrap = 0.35;
      // lamplight pooling in the lanes between the towers
      s.emissive = col*vec3(0.55,0.16,0.07)*smoothstep(-1.6,-3.6,p.y)*0.9 + col*vec3(0.38,0.26,0.03)*street*0.38;
    `,
  });
}
function pomSkinMaterial() {
  return makeMaterial({
    name: 'pomSkin',
    surface: `
      vec3 p = vObj;
      float f = fbm(p*0.07);
      vec3 col = mix(vec3(0.38,0.006,0.012), vec3(0.72,0.045,0.012), smoothstep(0.3,0.68,f));
      col = mix(col, vec3(0.82,0.35,0.05), smoothstep(0.6,0.8,fbm(p*0.1+7.0))*0.6);
      vec3 v = voronoi3(p*1.3);
      col = mix(col, vec3(0.65,0.40,0.14), smoothstep(0.14,0.05,v.x)*step(0.55,v.z)*0.8);
      col *= 0.88 + 0.24*fbm3o(p*0.8);
      s.albedo = col; s.rough = 0.34; s.coat = 0.6; s.coatRough = 0.13;
      s.N = bumpNormal(s.Ng, vWPos, fbm3o(p*0.5)*0.25 + v.x*0.04, 1.0);
      s.coatN = s.N;
    `,
  });
}
// one aril as a tower: faceted from packing, domed on top; radius 1, height 1
function arilGeom(seed) {
  const sides = 36, rings = 26;
  const r = rng(seed);
  const faces = Array.from({ length: 5 }, (_, i) => ({ a: i / 5 * TAU + r.range(-0.4, 0.4), k: r.range(0.68, 0.84) }));
  const lean = [r.range(-0.2, 0.2), r.range(-0.2, 0.2)];
  return gridSurface(sides, rings, (u, v) => {
    const a = -u * TAU;
    let rad = v < 0.06 ? 0.55 + 0.45 * Math.sin(v / 0.06 * Math.PI / 2) : 1;
    rad *= v < 0.66 ? 0.7 + 0.32 * Math.sin(Math.PI * (v / 0.66) * 0.72 + 0.15) : Math.pow(Math.max(0, 1 - Math.pow((v - 0.66) / 0.34, 1.8)), 0.62) * (0.7 + 0.32 * Math.sin(Math.PI * 0.72 + 0.15));
    // soft planar facets
    let cut = 1.0;
    for (const f of faces) { const c = Math.cos(a - f.a); if (c > 0.5) cut = Math.min(cut, f.k / c); }
    rad *= lerp(1, cut, 0.95 * smooth(1.0, 0.72, v));
    rad *= 1 + 0.06 * noise3(Math.cos(a) * 2 + seed, Math.sin(a) * 2, v * 4);
    return V3(Math.cos(a) * rad + lean[0] * v * v, v, Math.sin(a) * rad + lean[1] * v * v);
  }, { closedU: true });
}
// translucent ruby: the seed inside is traced analytically along the view ray
function arilMaterial() {
  return makeMaterial({
    name: 'aril',
    varyings: 'varying vec3 vEye; varying vec3 vDim; varying float vHue;',
    vertexPars: 'attribute float ihue;',
    vertex: `
      mat4 inv = inverse(M);
      vEye = (inv * vec4(cameraPosition, 1.0)).xyz;
      vDim = vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz));
      vHue = ihue;
    `,
    fragmentPars: `
      vec2 ellip(vec3 ro, vec3 rd, vec3 c, vec3 r){
        vec3 o = (ro - c)/r, d = rd/r;
        float a = dot(d,d), b = dot(o,d), cc = dot(o,o) - 1.0, h = b*b - a*cc;
        if (h < 0.0) return vec2(-1.0);
        h = sqrt(h);
        return vec2((-b - h)/a, (-b + h)/a);
      }`,
    surface: `
      vec3 rd = normalize(vObj - vEye);
      // bend the ray a little into the juice (n = 1.36)
      vec3 nObj = normalize(vec3(vObj.x, (vObj.y - 0.55)*1.6, vObj.z));
      rd = normalize(mix(rd, -nObj, 0.18));
      float L = length(rd*vDim);                    // mm travelled per unit t
      vec2 body = ellip(vObj, rd, vec3(0.0,0.5,0.0), vec3(1.05,0.56,1.05));
      float tOut = max(0.12, body.y);
      vec3 seedC = vec3(0.16*sin(vHue*40.0), 0.34 + 0.12*fract(vHue*7.0), 0.16*cos(vHue*23.0));
      // seeds lie at their own slight angle
      float tl = (fract(vHue*13.0) - 0.5)*0.9;
      mat3 Rz = mat3(cos(tl), sin(tl), 0.0, -sin(tl), cos(tl), 0.0, 0.0, 0.0, 1.0);
      vec3 sro = Rz*(vObj - seedC), srd = Rz*rd;
      vec3 sr = vec3(0.27, 0.25, 0.27);
      vec2 sd = ellip(sro, srd, vec3(0.0), sr);
      vec3 ruby = mix(vec3(0.10, 1.9, 1.25), vec3(0.14, 1.5, 0.75), vHue);     // absorption per mm
      vec3 Vw = normalize(cameraPosition - vWPos);
      float thru = pow(sat(dot(-Vw, uSunDir)*0.5 + 0.5), 3.0);
      vec3 lightIn = uSunColor*(0.03 + 0.17*thru) + irradiance(vec3(0.0,1.0,0.0))*0.45;
      float wallLight = 0.35 + 1.5*smoothstep(0.72, 0.0, vObj.y);                  // lamps below
      vec3 mid = vObj + rd*tOut*0.45;
      float clumps = fbm3o(mid*vec3(3.4,5.0,3.4) + vHue*10.0);
      vec3 inner;
      float path = tOut*L;
      vec3 T = exp(-ruby*path*0.42);
      inner = T*lightIn*wallLight*vec3(1.15,0.7,0.7) + vec3(0.42,0.001,0.022)*lightIn*(0.25 + 0.55*smoothstep(0.35,0.75,clumps));
      if (sd.x > 0.0) {
        vec3 hp = sro + srd*sd.x;
        vec3 sn = normalize(hp/sr/sr);
        float lit = 0.35 + 0.65*sat(sn.y*0.5 + 0.35 - sn.x*0.3);
        float rim = sat(-dot(sn, srd));
        vec3 seedCol = vec3(0.98,0.55,0.38)*lit*(0.8+0.4*vnoise(hp*18.0));
        vec3 Ts = exp(-ruby*sd.x*L*0.5);
        inner = mix(inner, seedCol*lightIn*1.55*(Ts*0.7 + 0.3*vec3(1.0,0.22,0.2)), smoothstep(0.0, 0.5, rim)*0.94);
      }
      inner *= 0.75 + 0.5*clumps;
      // deep ruby in the thick of the sac, brightest where light leaves through a thin edge
      float edgeOn = sat(dot(s.Ng, Vw));
      inner *= mix(vec3(0.62,0.34,0.40), vec3(0.50,0.22,0.30), smoothstep(0.3, 0.9, edgeOn)) * mix(0.7, 1.0, smoothstep(0.05, 0.55, vObj.y));
      float fres = pow(1.0 - sat(dot(s.Ng, Vw)), 3.0);
      inner += vec3(1.0,0.07,0.12)*lightIn*fres*0.42;
      s.albedo = vec3(0.02,0.0,0.001); s.rough = 0.05;
      s.coat = 1.0; s.coatRough = 0.025; s.F0 = vec3(0.05);
      float bump = vnoise(vObj*vec3(3.0,6.0,3.0) + vHue*17.0)*0.14;
      s.coatN = bumpNormal(s.Ng, vWPos, bump, 1.0); s.N = s.coatN;
      // the window mirrored in every wet dome
      vec3 R = reflect(-Vw, s.coatN);
      float glint = smoothstep(0.955, 0.992, dot(R, normalize(vec3(-0.46, 0.66, -0.58)))) + 0.4*smoothstep(0.975, 0.998, dot(R, normalize(vec3(0.62, 0.64, 0.45))));
      s.emissive = inner + vec3(2.2, 1.9, 1.7)*glint*(0.6 + 0.8*vnoise(vObj*9.0));
    `,
  });
}

const hash2 = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
function buildPomWorld(root, fx) {
  const r = rng(909), H = pomHeight;
  const arils = [0, 1, 2, 3].map((i) => arilGeom(i + 61));
  const lists = [[], [], [], []];
  for (let i = 0; i < POM_ARILS.length; i++) {
    const a = POM_ARILS[i];
    const tall = 0.84 + 0.36 * hash2(i, 3);
    lists[i % 4].push({ p: V3(a.x, H(a.x, a.z) - 0.5, a.z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(a.tx * 1.8 + 0.2 * (hash2(i, 7) - 0.5), a.yaw, a.tz * 1.8 + 0.2 * (hash2(i, 11) - 0.5))), s: [a.w * (0.92 + 0.2 * hash2(i, 5)), a.h * tall, a.w], hue: a.hue });
  }
  const am = arilMaterial();
  arils.forEach((g, i) => root.add(instanced(g, am, lists[i], { attrs: { ihue: [1, (it) => it.hue] } })));

  const warm = new THREE.Color(1.0, 0.45, 0.12);
  const lanterns = [], glows = [], posts = [], people = [], planks = [], rails = [];
  const cloths = ['#fff2d6', '#12a6c9', '#ffd23a', '#3ddc84', '#7a4fe0'];
  const lamp = (p, g = 0.9, k = 0.42) => { lanterns.push({ p, tint: WHITE }); glows.push({ p, r: g, c: warm.clone().multiplyScalar(k) }); };

  // streets: lamps and people along every membrane and the ring road
  const streetPt = (k, rr) => { const a = pomWallAngle(k, rr); const x = Math.cos(a) * rr, z = Math.sin(a) * rr; return V3(x, H(x, z) + 0.02, z); };
  for (let k = 0; k < POM_WALLS.length; k++) {
    for (let rr = 8; rr < 39; rr += 4.6) {
      const p = streetPt(k, rr), q = streetPt(k, rr + 0.5);
      const side = V3(-(q.z - p.z), 0, q.x - p.x).normalize().multiplyScalar((Math.floor(rr) % 2 ? 1 : -1) * 1.05);
      const b = p.clone().add(side);
      posts.push({ p: b, s: [0.65, 1.7, 0.65], tint: C3('#8a5a24') });
      lamp(b.clone().add(V3(0, 1.85, 0)), 1.0);
    }
    for (let i = 0; i < 9; i++) {
      const r0 = r.range(7, 34), off = r.range(-0.7, 0.7);
      const mk = (rr) => streetPt(k, rr).add(V3(off * 0.5, 0, off));
      people.push({ path: [mk(r0), mk(r0 + 2), mk(r0 + 4)], speed: i % 4 === 0 ? 0 : r.range(0.7, 1.2), phase: r.range(0, 6), tint: C3(r.pick(cloths)), yaw: r.range(0, 6), s: 0.95 });
    }
  }
  for (let i = 0; i < 46; i++) {
    const a0 = (i / 46) * TAU;
    const mk = (a) => { const rr = 23 + 2.2 * Math.sin(a * 3 + 1); const x = Math.cos(a) * rr, z = Math.sin(a) * rr; return V3(x, H(x, z) + 0.02, z); };
    people.push({ path: [mk(a0), mk(a0 + 0.07), mk(a0 + 0.14)], speed: i % 5 === 0 ? 0 : r.range(0.7, 1.2), phase: r.range(0, 6), tint: C3(r.pick(cloths)), yaw: r.range(0, 6), s: 0.95 });
  }

  // bridges and lantern strings from tower to tower
  const tops = POM_ARILS.map((a) => V3(a.x, H(a.x, a.z) - 0.5 + a.h * 0.86, a.z));
  const used = new Set();
  let nBridge = 0, nString = 0;
  for (let i = 0; i < tops.length && (nBridge < 34 || nString < 46); i++) {
    const A = tops[(i * 37) % tops.length];
    let best = null, bd = 1e9;
    for (const B of tops) { const d = Math.hypot(B.x - A.x, B.z - A.z); if (d > 3.5 && d < 9 && d < bd && !used.has(B)) { bd = d; best = B; } }
    if (!best) continue;
    used.add(A);
    const B = best;
    const y = Math.min(A.y, B.y) - 0.7;
    const A2 = V3(A.x, y, A.z), B2 = V3(B.x, y, B.z);
    if (i % 2 === 0 && nBridge < 34) {
      nBridge++;
      const deck = (t) => A2.clone().lerp(B2, t).add(V3(0, 0.9 * Math.sin(Math.PI * t), 0));
      const dir = B2.clone().sub(A2).normalize(), side = V3(-dir.z, 0, dir.x);
      for (let k = 2; k <= 18; k++) {
        const t = k / 20, p = deck(t), q = deck(t + 0.02);
        const tg = q.sub(p).normalize();
        const m = new THREE.Matrix4().makeBasis(tg, V3().crossVectors(side, tg).normalize(), side);
        planks.push({ p, q: new THREE.Quaternion().setFromRotationMatrix(m), s: [A2.distanceTo(B2) / 20 * 1.05, 1, 1], tint: C3('#f0c070') });
      }
      for (const s of [-1, 1]) rails.push(paint(tubeGeom(Array.from({ length: 13 }, (_, k) => deck(0.08 + 0.84 * k / 12).addScaledVector(side, s * 0.36).add(V3(0, 0.42, 0))), () => 0.045, 5), C3('#ffd27a'), [0.3, 0, 0.8, 0.12]));
      if (nBridge % 2 === 0) people.push({ path: [deck(0.3), deck(0.5), deck(0.7)], speed: 0.8, phase: r.range(0, 6), tint: C3(r.pick(cloths)), s: 0.85 });
      lamp(deck(0.5).add(V3(0, 0.75, 0)), 0.8);
    } else if (nString < 46) {
      nString++;
      for (let k = 1; k < 6; k++) { const t = k / 6; lamp(A2.clone().lerp(B2, t).add(V3(0, -2.2 * t * (1 - t) + 0.4, 0)), 0.5, 0.35); }
    }
  }
  // lamps at the foot of the towers
  for (let i = 0; i < POM_ARILS.length; i += 2) {
    const a = POM_ARILS[i], an = r.range(0, TAU);
    lamp(V3(a.x + Math.cos(an) * a.w * 1.05, H(a.x, a.z) + 0.7, a.z + Math.sin(an) * a.w * 1.05), 1.3, 0.5);
  }
  // the central plaza: a golden fountain and market awnings
  const gold = [paint(xform(cyl(2.0, 1.8, 0.5, 72), { p: [0, 0, 0] }), C3('#ffbf3c'), [0.25, 0, 0.8, 0.05]), paint(xform(cyl(0.45, 0.28, 2.1, 32), { p: [0, 0.4, 0] }), C3('#ffbf3c'), [0.25, 0, 0.8, 0.1]), paint(xform(sphereG(0.55, 48, 32), { p: [0, 2.7, 0] }), C3('#fff0c0'), [0.3, 0, 0.8, 3.0])];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU, x = Math.cos(a) * 3.9, z = Math.sin(a) * 3.9;
    gold.push(paint(xform(new THREE.ConeGeometry(0.85, 0.55, 24, 1, true), { p: [x, 1.45, z] }), C3(['#0aa8a4', '#ffd23a', '#ffffff', '#6a3fd0'][i % 4]), [0.8, 0.4, 0, 0.1]));
    for (const o of [-0.5, 0.5]) gold.push(paint(xform(cyl(0.05, 0.05, 1.25, 5), { p: [x + o, 0, z] }), C3('#6a4a2a'), [0.8, 0, 0, 0]));
    people.push({ path: [V3(x * 0.8, -0.88, z * 0.8)], speed: 0, phase: i, tint: C3(r.pick(cloths)), yaw: -a, s: 0.9 });
  }
  const plaza = new THREE.Mesh(merged(gold), propMaterial({ grain: 9, name: 'plaza', side: THREE.DoubleSide }));
  plaza.position.y = -0.95;
  root.add(plaza);
  glows.push({ p: V3(0, 1.8, 0), r: 3.2, c: warm.clone().multiplyScalar(0.45) });

  // a turquoise basin around the golden fountain, roof gardens along the streets, bright market parasols
  const basin = gridSurface(64, 3, (u, v) => { const t = u * TAU, rr = 2.05 + v * 1.35; return V3(Math.cos(t) * rr, -0.8, Math.sin(t) * rr); }, { closedU: true });
  addWaterAttrs(basin, () => 0.0, () => 0.7);
  const bm = new THREE.Mesh(basin, waterMaterial({ name: 'pomBasin', deep: '#044f78', scatter: '#38e0d8', absorb: [0.7, 0.12, 0.08], depth: 0.8, waveAmp: 0.7, mirror: 0.14 }));
  bm.layers.set(1); root.add(bm);
  const greens = ['#2f9a1c', '#56b822', '#147a34', '#1f9a6a'];
  const vines = [], parasols = [], sticks = [];
  for (let k = 0; k < POM_WALLS.length; k++) {
    for (let rr = 6.5; rr < 39.5; rr += 0.55) {
      if (noise2(k * 7.1, rr * 0.34) < -0.05) continue;
      const p = streetPt(k, rr), q = streetPt(k, rr + 0.4);
      const side = V3(-(q.z - p.z), 0, q.x - p.x).normalize().multiplyScalar(r.sign() * r.range(0.75, 1.55));
      const x = p.x + side.x, z = p.z + side.z;
      vines.push({ p: V3(x, H(x, z) - 0.05, z), r: [0, r.range(0, 6), 0], s: r.range(0.35, 0.8), tint: C3(r.pick(greens)), ph: r.range(0, 6) });
    }
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + r.range(-0.05, 0.05), rr = 23 + 2.2 * Math.sin(a * 3 + 1) + (i % 2 ? 1.3 : -1.3);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr, y = H(x, z);
    parasols.push({ p: V3(x, y + 1.35, z), r: [r.range(-0.12, 0.12), r.range(0, 6), r.range(-0.12, 0.12)], s: r.range(0.75, 1.1), tint: C3(r.pick(['#0a9ee0', '#10c4a8', '#2f6fe8', '#22b858', '#ffd23a'])) });
    sticks.push({ p: V3(x, y + 0.65, z), s: [0.6, 1.35, 0.6], tint: C3('#6a4a2a') });
  }
  const gardenLeaf = leafPropMaterial({ name: 'pomVine' });
  root.add(instanced(fernGeom(71, 10), gardenLeaf, vines, { attrs: TINT_ATTR }));
  root.add(instanced(paint(new THREE.ConeGeometry(1, 0.55, 10, 1, true), WHITE, [0.7, 0.4, 0.1, TINTED]), propMaterial({ grain: 9, name: 'parasol', side: THREE.DoubleSide }), parasols, { attrs: TINT_ATTR }));

  const wood = propMaterial({ grain: 6, name: 'pomWood' });
  root.add(instanced(paint(cyl(0.08, 0.06, 1, 5), WHITE, [0.6, 0, 0.4, TINTED]), wood, sticks, { attrs: TINT_ATTR }));
  root.add(instanced(paint(cyl(0.08, 0.06, 1, 5), WHITE, [0.6, 0, 0.4, TINTED]), wood, posts, { attrs: TINT_ATTR }));
  root.add(instanced(paint(new THREE.BoxGeometry(1, 0.09, 0.72), WHITE, [0.5, 0, 0.4, TINTED]), wood, planks, { attrs: TINT_ATTR }));
  if (rails.length) root.add(new THREE.Mesh(mergeGeoms(rails), propMaterial({ grain: 8, name: 'rails' })));
  root.add(instanced(lanternGeom('#ffb13a', 0.17, 6), propMaterial({ grain: 20, name: 'pomLantern' }), lanterns, { attrs: TINT_ATTR, cast: false }));
  root.add(glowSprites(glows, glowMaterial(1.0)));
  const w = new Walkers(personGeom({ hat: 'cone' }), peopleMaterial(), people);
  root.add(w.mesh); fx.updaters.push(w);

  // droplets of juice like dew on the towers' crowns and the rind wall
  const dew = [];
  for (let i = 0; i < POM_ARILS.length; i++) {
    const a = POM_ARILS[i];
    for (let k = 0; k < 3; k++) {
      const an = r.range(0, TAU), el = r.range(0.0, 1.0), rad = a.w * (0.75 - 0.5 * el);
      dew.push({ p: V3(a.x + Math.cos(an) * rad, H(a.x, a.z) - 0.5 + a.h * (0.78 + 0.2 * el), a.z + Math.sin(an) * rad), n: V3(Math.cos(an), 0.8 + el, Math.sin(an)).normalize(), r: Math.pow(r(), 2) * 0.28 + 0.07 });
    }
  }
  for (let i = 0; i < 260; i++) {
    const an = r.range(0, TAU), rr = r.range(POM.R - POM.rind, POM.R - 0.8), x = Math.cos(an) * rr, z = Math.sin(an) * rr;
    const size = Math.pow(r(), 2.2) * 0.55 + 0.08;
    dew.push({ p: V3(x, H(x, z) + size * 0.15, z), n: hfNormal(H, x, z), r: size });
  }
  root.add(dewDrops(dew, dewMaterial('#ffc4b8')));
}

function buildPom(scene, opts) {
  const f = new SplitFruit(Object.assign({ name: 'pom', H: POM.H, R: POM.R }, opts));
  const face = new THREE.Mesh(faceGeom(pomOutline, pomHeight, 260, 640), pomFaceMaterial());
  const skin = pomSkinMaterial();
  const shell = [
    new THREE.Mesh(skinGeom(pomOutline, POM.H, { noise: 0.014, seed: 21, tipFlat: 0.93, bulge: 0.9 }), skin),
    new THREE.Mesh(gridSurface(260, 3, (u, v) => { const [ox, oz] = pomOutline(u * TAU); return V3(ox, lerp(pomHeight(ox, oz), -0.05, v), oz); }, { closedU: true, flip: true }), skin),
  ];
  // the crown (calyx) at the end of one half
  const sepals = [paint(xform(cyl(7.5, 9, 7, 18), { p: [0, 0, 0] }), C3('#9c1210'), [0.45, 0.1, 0.3, 0])];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const g = gridSurface(8, 6, (u, v) => {
      const w = 4.2 * (1 - u) * (1 + 0.2 * Math.sin(u * 6));
      return V3(Math.cos(a) * (7.8 + u * u * 4.5) - Math.sin(a) * (v - 0.5) * w, 6.6 + u * 7.5, Math.sin(a) * (7.8 + u * u * 4.5) + Math.cos(a) * (v - 0.5) * w);
    });
    sepals.push(paintFn(g, (x, y) => C3('#a5140c').lerp(C3('#d9892c'), smooth(9, 14, y)), [0.5, 0.3, 0.3, 0]));
  }
  const crown = merged(sepals);
  crown.rotateX(Math.PI);
  crown.translate(0, -POM.H * 0.9, 0);
  const crownMesh = new THREE.Mesh(crown, propMaterial({ grain: 1.2, name: 'calyx', side: THREE.DoubleSide }));
  const fx = { updaters: [] };
  const world = new THREE.Group();
  buildPomWorld(world, fx);
  attachHalves(scene, f, { shell, face: [face], world });
  f.halves[1].add(crownMesh);
  f.fx = fx;
  return f;
}
