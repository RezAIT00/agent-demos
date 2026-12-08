// ---------------------------------------------------------------- WATERMELON (Citrullus lanatus): red sandstone canyons
const MELON = { R: 100, T: 24, zf: 46, flesh: 82, rind: 95 };
const meRho = (x, z) => Math.hypot(x, z - MELON.zf);
const MELON_CANYON = new THREE.CatmullRomCurve3([[-64, 20], [-47, 6], [-31, 11], [-17, -4], [-2, -9], [11, 6], [27, 5], [38, -10], [49, -16], [60, -24]].map(([x, z]) => V3(x, 0, z))).getPoints(140);
const MELON_SIDES = [
  [[-31, 11], [-33, 26], [-44, 34]], [[-2, -9], [-8, -28], [-20, -38], [-24, -47]], [[11, 6], [6, 22], [14, 34]], [[27, 5], [40, 18], [57, 22], [66, 30]], [[-47, 6], [-60, -8], [-70, -6]], [[-2, -9], [12, -24], [14, -40]],
].map((p) => new THREE.CatmullRomCurve3(p.map(([x, z]) => V3(x, 0, z))).getPoints(48));
function polyDist(pts, x, z) {
  let best = 1e9, bi = 0, bf = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i].x, az = pts[i].z, dx = pts[i + 1].x - ax, dz = pts[i + 1].z - az;
    const t = sat(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const q = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
    if (q < best) { best = q; bi = i; bf = t; }
  }
  return [Math.sqrt(best), (bi + bf) / (pts.length - 1)];
}
const MELON_FIELD = (() => {
  // cache of distances to the canyons on a grid (the height field is sampled very often)
  const nx = 401, nz = 201, x0 = -101, z0 = -55, dx = 202 / (nx - 1), dz = 102 / (nz - 1);
  const main = new Float32Array(nx * nz), side = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * dx, z = z0 + j * dz;
    const wx = x + 2.2 * fbm2(x * 0.13, z * 0.13, 3), wz = z + 2.2 * fbm2(x * 0.13 + 40, z * 0.13, 3);
    main[j * nx + i] = polyDist(MELON_CANYON, wx, wz)[0];
    let s = 99; for (const p of MELON_SIDES) s = Math.min(s, polyDist(p, wx, wz)[0]);
    side[j * nx + i] = s;
  }
  const sample = (a, x, z) => {
    const u = clamp((x - x0) / dx, 0, nx - 1.001), v = clamp((z - z0) / dz, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    return lerp(lerp(a[j * nx + i], a[j * nx + i + 1], fu), lerp(a[(j + 1) * nx + i], a[(j + 1) * nx + i + 1], fu), fv);
  };
  return { main: (x, z) => sample(main, x, z), side: (x, z) => sample(side, x, z) };
})();
const terrace = (h, step, sharp = 0.72) => { const k = Math.floor(h / step), f = h / step - k; return (k + smooth(sharp, 1.0, f)) * step; };
function melonHeight(x, z) {
  const rho = meRho(x, z);
  const dm = MELON_FIELD.main(x, z), ds = MELON_FIELD.side(x, z);
  const m = fbm2(x * 0.052 + 3.3, z * 0.052 + 1.1, 4);
  let h = 0.5 * fbm2(x * 0.2, z * 0.2, 3) + 7.5 * smooth(0.06, 0.2, m) + 3.5 * smooth(0.28, 0.36, m) - 2.5 * smooth(-0.12, -0.26, m);
  const carve = Math.max(14.5 * smooth(9.5, 4.2, dm), 9.0 * smooth(5.0, 1.8, ds));
  h = lerp(h, Math.min(h, 1.0), smooth(13, 6, Math.min(dm, ds + 2)) * 0.55);
  h -= carve;
  const floor = Math.max(sat((carve - 13.6) / 0.9), 0);
  h = lerp(terrace(h + 0.7 * noise2(x * 0.33, z * 0.33), 2.7, 0.62), h, floor);
  h += (0.22 * noise2(x * 1.15, z * 1.15) + 0.1 * noise2(x * 2.9, z * 2.9)) * (1 - 0.7 * floor);
  h = Math.max(h, -13.6 + 0.35 * noise2(x * 0.5, z * 0.5));
  // salt cliffs of white rind, then the green forest rim
  const a = Math.atan2(z - MELON.zf, x);
  const edge = MELON.flesh + 1.6 * noise2(a * 14, 1) + 0.7 * noise2(a * 47, 2);
  const cliff = 9.0 + 1.1 * noise2(x * 0.35, z * 0.35) + 0.45 * noise2(x * 1.4, z * 1.4);
  h = lerp(h, terrace(cliff, 2.2, 0.35), smooth(edge - 0.6, edge + 1.6, rho));
  h = lerp(h, 6.6 + 1.4 * noise2(x * 0.5, z * 0.5), smooth(MELON.rind - 2.5, MELON.rind - 0.5, rho));
  h = lerp(h, 0.0, smooth(MELON.R - 2.0, MELON.R - 0.1, rho));
  return lerp(h, 0.0, smooth(MELON.zf - 3.0, MELON.zf - 0.1, z));
}

const MELON_GLSL = `
  vec3 melonSkin(vec3 p, float a){
    float stripe = smoothstep(0.35, 0.65, fbm(vec3(a*21.0 + fbm3o(p*0.12)*5.0, p.y*0.04, 0.0)));
    vec3 col = mix(vec3(0.006,0.045,0.006), vec3(0.10,0.30,0.025), stripe);
    return col * (0.8 + 0.4*vnoise(p*1.3));
  }
  vec3 melonFlesh(vec3 p, float rho, out float cellEdge, out float cz){
    vec3 pw = p + (vec3(vnoise(p*0.7), vnoise(p*0.7+5.0), vnoise(p*0.7+9.0)) - 0.5)*0.9;
    vec3 c1 = voronoi3(pw*1.25);
    cellEdge = smoothstep(0.16, 0.0, c1.y - c1.x); cz = c1.z;
    vec3 col = mix(vec3(0.66,0.006,0.008), vec3(0.82,0.045,0.028), smoothstep(0.3,0.75,fbm(p*0.09)));
    col = mix(col, vec3(0.94,0.28,0.22), smoothstep(MELON_F - 8.0, MELON_F + 0.5, rho));
    col *= 0.8 + 0.42*c1.z;
    col = mix(col, vec3(0.96,0.30,0.28), cellEdge*0.38);
    return col;
  }
`.replace(/MELON_F/g, MELON.flesh.toFixed(1));

function melonFaceMaterial() {
  return makeMaterial({
    name: 'melonFlesh',
    fragmentPars: MELON_GLSL,
    surface: `
      vec3 p = vObj;
      float rho = length(vec2(p.x, p.z - ${MELON.zf.toFixed(1)}));
      float a = atan(p.z - ${MELON.zf.toFixed(1)}, p.x);
      float ce, cz;
      vec3 col = melonFlesh(p, rho, ce, cz);
      float up = dot(normalize(cross(dFdx(vWPos), dFdy(vWPos))), vec3(0.0,1.0,0.0));
      float wall = smoothstep(0.88, 0.5, abs(up));
      // strata in the canyon walls: the flesh laid down in beds
      float bed = p.y*0.46 + vnoise(vec3(1.0, p.y*0.9, 2.0))*1.3 + fbm3o(vec3(p.x*0.09, p.y*0.2, p.z*0.09))*2.2;
      float band = fract(bed), pick = hash11(floor(bed) + 31.0);
      vec3 strata = pick < 0.22 ? vec3(0.23,0.002,0.012) : pick < 0.48 ? vec3(0.66,0.012,0.018) : pick < 0.68 ? vec3(0.88,0.085,0.028) : pick < 0.82 ? vec3(0.50,0.050,0.006) : vec3(0.90,0.40,0.020);
      strata *= 0.8 + 0.4*smoothstep(0.0, 0.8, band);
      strata = mix(strata, vec3(0.95,0.40,0.22), smoothstep(0.08, 0.0, abs(band - 0.62)) * step(0.55, hash11(floor(bed) + 7.0)));
      strata = mix(strata, vec3(0.12,0.0,0.008), smoothstep(0.07, 0.0, band));
      float flute = vnoise(vec3(p.x*1.5, p.y*0.14, p.z*1.5)) * 0.65 + vnoise(vec3(p.x*4.2, p.y*0.5, p.z*4.2)) * 0.35;
      strata *= 0.6 + 0.8*flute;
      strata *= 0.82 + 0.36*vnoise(p*vec3(1.6,5.0,1.6));
      col = mix(col, strata, wall*0.92);
      // dry sandy floor of the canyon
      float flr = smoothstep(-11.4, -12.8, p.y);
      col = mix(col, vec3(0.90,0.46,0.07)*(0.8+0.4*vnoise(p*2.4)), flr*(1.0-wall));
      // white rind: salt
      float rd = smoothstep(${(MELON.flesh + 0.1).toFixed(1)}, ${(MELON.flesh + 0.8).toFixed(1)}, rho + (fbm3o(p*0.7)-0.5)*2.6 + (vnoise(p*2.8)-0.5)*0.9);
      vec3 salt = mix(vec3(0.82,0.85,0.66), vec3(0.93,0.92,0.82), fbm(p*0.55));
      salt = mix(salt, vec3(0.55,0.72,0.36), smoothstep(89.0, 95.0, rho)*0.75);
      salt *= 0.86 + 0.25*smoothstep(0.2,0.8,fract(p.y*0.85 + vnoise(p*0.4)*1.5));
      col = mix(col, salt, rd);
      // the road along the top of the cliffs
      float road = smoothstep(1.25, 0.7, abs(rho - 88.5 - 1.2*sin(a*17.0))) * smoothstep(0.5, 0.8, up);
      col = mix(col, vec3(0.45,0.27,0.12)*(0.8+0.4*vnoise(p*3.0)), road);
      float green = smoothstep(${(MELON.rind - 2.0).toFixed(1)}, ${(MELON.rind - 0.2).toFixed(1)}, rho + (vnoise(p*0.9)-0.5)*1.5);
      col = mix(col, melonSkin(p, a), green);
      s.albedo = col;
      s.rough = mix(0.36, 0.6, max(wall*0.6, rd));
      float bh = (1.0 - cz)*0.05 - ce*0.13*(1.0-rd) + vnoise(p*3.4)*0.07 + wall*(smoothstep(0.0,0.5,band)*0.35 + flute*0.55) + rd*vnoise(p*2.1)*0.25;
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      s.coat = mix(0.75, 0.15, max(wall*0.7, max(rd, flr))); s.coatRough = 0.08;
      s.coatN = bumpNormal(s.Ng, vWPos, bh*0.6, 1.0);
      s.trans = 0.4*(1.0 - rd); s.transColor = col*vec3(1.6,0.8,0.6);
      s.wrap = 0.3;
      // salt crystals catch the sun
      vec3 gl = voronoi3(p*3.3);
      float spark = step(0.93, gl.z) * smoothstep(0.35, 0.1, gl.x) * rd * (1.0 - green);
      // the gorge is deep: less sky reaches the bottom
      float deep = smoothstep(4.0, -13.0, p.y) * (1.0 - rd);
      s.ao = 1.0 - 0.55*deep;
      s.albedo *= 1.0 - 0.28*deep*wall;
      s.emissive = vec3(1.0,0.95,0.85)*spark*0.5 + col*0.02*(1.0-rd)*(1.0-deep);
    `,
  });
}
// the other cut face, the base and the striped skin of the slab
function melonShellMaterial() {
  return makeMaterial({
    name: 'melonShell',
    fragmentPars: MELON_GLSL,
    surface: `
      vec3 p = vObj;
      float rho = length(vec2(p.x, p.z - ${MELON.zf.toFixed(1)}));
      float a = atan(p.z - ${MELON.zf.toFixed(1)}, p.x);
      float ce, cz;
      vec3 col = melonFlesh(p, rho, ce, cz);
      // rows of seeds seen on the face
      float seed = 0.0, seedH = 0.0;
      for (int row = 0; row < 2; row++) {
        float R = row == 0 ? 49.0 : 68.0;
        float n = row == 0 ? 7.0 : 10.0;
        float k = floor((a + PI)/PI*n);
        float ac = (k + 0.5 + (hash11(k + float(row)*31.0)-0.5)*0.5)*PI/n - PI;
        float rr = R + (hash11(k*7.0 + float(row))-0.5)*6.0;
        vec2 c = vec2(cos(ac), sin(ac))*rr + vec2(0.0, ${MELON.zf.toFixed(1)});
        vec2 d = p.xz - c; vec2 dir = vec2(cos(ac), sin(ac));
        vec2 q = vec2(dot(d, dir), dot(d, vec2(-dir.y, dir.x)));
        float el = length(q/vec2(5.0, 3.0 - 0.5*q.x/5.0));
        seed = max(seed, smoothstep(1.06, 0.94, el));
        seedH = max(seedH, sqrt(max(0.0, 1.0 - el*el)));
        // the translucent jelly pocket around each seed
        col = mix(col, col*vec3(0.62,0.45,0.5), smoothstep(1.75, 1.05, el)*0.6);
      }
      // pale fibres fanning out through the flesh
      float vein = smoothstep(0.62, 0.8, fbm(vec3(a*26.0 + fbm3o(p*0.07)*5.0, rho*0.045, 3.0)));
      col = mix(col, vec3(0.97,0.42,0.34), vein*0.55*smoothstep(8.0, 40.0, rho));
      col = mix(col, col*vec3(0.78,0.5,0.55), smoothstep(0.55,0.8,fbm(p*0.06+11.0))*0.6);
      float rd = smoothstep(${(MELON.flesh - 2.5).toFixed(1)}, ${(MELON.flesh + 2.6).toFixed(1)}, rho + (fbm3o(p*0.5)-0.5)*4.0);
      col = mix(col, mix(vec3(0.76,0.85,0.58), vec3(0.88,0.92,0.76), smoothstep(92.0, 86.0, rho))*(0.9+0.2*vnoise(p*0.9)), rd);
      col = mix(col, vec3(0.36,0.62,0.18), smoothstep(91.0, 95.0, rho)*0.8);
      float green = smoothstep(${(MELON.rind - 0.8).toFixed(1)}, ${(MELON.rind + 0.6).toFixed(1)}, rho);
      col = mix(col, mix(vec3(0.006,0.002,0.001), vec3(0.05,0.016,0.004), fbm(p*1.4)), seed*(1.0-rd));
      col = mix(col, melonSkin(p, a), green);
      s.albedo = col;
      s.rough = mix(0.34, 0.3, green);
      float bh = (1.0-cz)*0.12 - ce*0.2*(1.0-rd) + seedH*1.6 + vnoise(p*2.6)*0.08 + fbm3o(p*0.45)*0.45;
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      s.coat = mix(0.8, 0.55, green); s.coatRough = mix(0.07, 0.14, green);
      s.coatN = bumpNormal(s.Ng, vWPos, mix(bh*0.6, vnoise(p*0.8)*0.1, green), 1.0);
      s.trans = 0.5*(1.0-green)*(1.0-seed); s.transColor = col*vec3(1.6,0.8,0.6);
      s.wrap = 0.3;
    `,
  });
}
function balloonGeom(cols) {
  const prof = [[0.001, 0], [0.5, 0.25], [1.35, 1.25], [2.25, 2.6], [2.65, 3.9], [2.45, 5.1], [1.75, 6.0], [0.85, 6.5], [0.001, 6.65]];
  const env = latheGeom(prof.map(([r, y]) => [r, y + 1.5]), 48);
  const C = cols.map(C3);
  const parts = [paintFn(env, (x, y, z) => {
    const a = (Math.atan2(z, x) / TAU + 1) % 1;
    const k = Math.floor(a * 12);
    const band = y > 4.7 && y < 5.5;
    const g = 1 - 0.18 * Math.pow(Math.abs((a * 12 % 1) - 0.5) * 2, 6);
    return (band ? C[2] : C[k % 2]).clone().multiplyScalar(g);
  }, [0.45, 0.65, 0.35, 0.06])];
  parts.push(paint(xform(new THREE.BoxGeometry(0.75, 0.55, 0.75), { p: [0, 0.27, 0] }), C3('#8a5a24'), [0.9, 0, 0, 0]));
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push(paint(tubeGeom([V3(sx * 0.32, 0.5, sz * 0.32), V3(sx * 0.5, 1.85, sz * 0.5)], () => 0.02, 4, false), C3('#4a3420'), [0.9, 0, 0, 0]));
  parts.push(paint(xform(sphereG(0.2, 8, 6), { p: [0, 1.15, 0], s: [0.7, 1.5, 0.7] }), C3('#ffa21e'), [0.4, 0, 0, 5]));
  parts.push(paint(xform(sphereG(0.1, 8, 6), { p: [0.05, 0.72, 0.05] }), C3('#b9774a'), [0.6, 0.2, 0, 0]));
  return merged(parts);
}
function hoodooGeom(seed) {
  const r = rng(seed);
  const prof = [];
  let y = 0;
  prof.push([0.001, 0], [1.25, 0]);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const w = (1.0 - i / n * 0.55) * r.range(0.72, 1.12);
    const h = r.range(0.45, 0.75);
    prof.push([w, y + 0.08], [w * r.range(0.8, 1.0), y + h * 0.7], [w * 0.62, y + h]);
    y += h;
  }
  prof.push([r.range(0.75, 1.05), y + 0.12], [r.range(0.7, 0.9), y + 0.65], [0.001, y + 0.8]);
  const g = latheGeom(prof, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.22 * noise3(p.getX(i) * 1.7 + seed, p.getY(i) * 1.1, p.getZ(i) * 1.7); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
  g.computeVertexNormals();
  const cols = ['#c4101c', '#e8452c', '#f58a5e', '#a60a24', '#e0302a'].map(C3);
  return paintFn(g, (x, yy) => cols[Math.floor(yy * 2.1 + seed) % 5].clone().multiplyScalar(yy > y ? 0.55 : 1), [0.65, 0.2, 0.15, 0]);
}

function buildMelonWorld(root, fx) {
  const r = rng(4545), H = melonHeight;
  const inFace = (x, z) => meRho(x, z) < MELON.R - 1.5 && z < MELON.zf - 1.5;
  const P = MELON_CANYON;

  // --- seed boulders in their elliptical rows
  const seedG = kiwiSeedGeom();
  const black = makeMaterial({
    name: 'melonSeed',
    surface: `
      float f = fbm(vObj*7.0);
      vec3 col = mix(vec3(0.004,0.002,0.001), vec3(0.055,0.020,0.006), smoothstep(0.5,0.8,f));
      col = mix(col, vec3(0.12,0.05,0.015), smoothstep(0.36, 0.5, abs(vObj.x))*0.5);
      s.albedo = col; s.rough = 0.18; s.coat = 1.0; s.coatRough = 0.03;
      s.N = bumpNormal(s.Ng, vWPos, vnoise(vObj*30.0)*0.03, 1.0);
      s.coatN = bumpNormal(s.Ng, vWPos, vnoise(vObj*9.0)*0.06, 1.0);
    `,
  });
  const seeds = [], pale = [];
  for (const [R, n, a0, a1] of [[31, 4, 3.55, 5.9], [49, 9, 3.35, 6.05], [68, 14, 3.4, 6.0]]) {
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, (i + r.range(0.2, 0.8)) / n), rr = R + r.range(-2.5, 2.5);
      const x = Math.cos(a) * rr, z = MELON.zf + Math.sin(a) * rr;
      if (!inFace(x, z) || MELON_FIELD.main(x, z) < 10.5 || MELON_FIELD.side(x, z) < 5.5) continue;
      const len = r.range(8.6, 10.8);
      seeds.push({ p: V3(x, H(x, z) + len * 0.1, z), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(-0.2, 0.2), -a + r.range(-0.25, 0.25), r.range(-0.18, 0.18), 'YZX')), s: [len, len * 0.62, len * 0.82] });
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = r.range(-75, 75), z = r.range(-35, 42);
    if (!inFace(x, z) || meRho(x, z) > 76 || MELON_FIELD.main(x, z) < 7) continue;
    pale.push({ p: V3(x, H(x, z) + 0.25, z), r: [r.range(-0.3, 0.3), r.range(0, 6), r.range(-0.3, 0.3)], s: [3.2, 1.2, 2.2] });
  }
  root.add(instanced(seedG, black, seeds));
  root.add(instanced(seedG, pbr({ color: '#f6dcc4', rough: 0.35, coat: 0.7, trans: 0.5 }), pale));

  // --- river of juice along the canyon floor
  const riverY = (x, z) => -12.95;
  const river = gridSurface(8, P.length - 1, (u, v) => {
    const i = Math.round(v * (P.length - 1));
    const p = P[i], q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)];
    const d = q.clone().sub(o).normalize(), side = V3(-d.z, 0, d.x);
    const w = 3.4 + 1.2 * noise2(i * 0.14, 5);
    const x = p.x + side.x * (u - 0.5) * w - 2.2 * fbm2(p.x * 0.13, p.z * 0.13, 3), z = p.z + side.z * (u - 0.5) * w - 2.2 * fbm2(p.x * 0.13 + 40, p.z * 0.13, 3);
    return V3(x, riverY(x, z), z);
  });
  const uv = river.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 150);
  addWaterAttrs(river, (x, y, z, i) => 0.1 + 0.55 * smooth(0.3, 0.5, Math.abs((i % 9) / 8 - 0.5)), (x, y, z) => Math.max(0.05, riverY() - H(x, z)));
  const rm = new THREE.Mesh(river, waterMaterial({ name: 'juiceRiver', deep: '#7a0210', scatter: '#ff3a32', absorb: [0.08, 0.7, 0.65], depth: 0.9, waveAmp: 1.4, flow: true, mirror: 0.06 }));
  rm.layers.set(1); root.add(rm);
  // where the river actually runs (after the same wobble as the carving)
  const line = P.map((p) => V3(p.x - 2.2 * fbm2(p.x * 0.13, p.z * 0.13, 3), 0, p.z - 2.2 * fbm2(p.x * 0.13 + 40, p.z * 0.13, 3)));
  const along = (u, off) => {
    const f = clamp(u, 0, 0.999) * (line.length - 1), i = Math.floor(f), t = f - i;
    const p = line[i].clone().lerp(line[i + 1], t), d = line[i + 1].clone().sub(line[i]).normalize();
    p.x += -d.z * off; p.z += d.x * off;
    p.y = Math.max(H(p.x, p.z), -13.2) + 0.03;
    return p;
  };
  fx.line = line; fx.along = along;

  // --- hoodoos standing in the side canyons and along the walls
  const hoods = [0, 1, 2, 3].map((i) => hoodooGeom(i + 3));
  const hl = hoods.map(() => []);
  const spots = [];
  for (let i = 0; i < 1400 && spots.length < 90; i++) {
    const x = r.range(-80, 80), z = r.range(-45, 42);
    const dm = MELON_FIELD.main(x, z), ds = MELON_FIELD.side(x, z);
    if (!inFace(x, z) || meRho(x, z) > 79) continue;
    if (!((dm > 4.8 && dm < 8.4) || (ds < 3.0 && dm > 9))) continue;
    if (spots.some((q) => Math.hypot(q[0] - x, q[1] - z) < 3.4)) continue;
    spots.push([x, z]);
    hl[r.int(0, 3)].push({ p: V3(x, H(x, z) - 0.7, z), r: [0, r.range(0, 6), 0], s: [r.range(0.65, 1.25), r.range(0.8, 1.6), r.range(0.65, 1.25)], tint: WHITE });
  }
  const rockMat = propMaterial({ grain: 4.5, name: 'hoodoo' });
  hoods.forEach((g, i) => root.add(instanced(g, rockMat, hl[i], { attrs: TINT_ATTR })));
  // scree
  const scree = [];
  for (let i = 0; i < 2600; i++) {
    const u = r(), off = r.sign() * r.range(2.4, 6.0);
    const p = along(u, off);
    scree.push({ p, r: [r.range(0, 6), r.range(0, 6), r.range(0, 6)], s: r.range(0.1, 0.45), tint: C3(r.pick(['#d42a22', '#ef6a48', '#9c0d1c', '#f5a07a'])) });
  }
  root.add(instanced(paint(new THREE.IcosahedronGeometry(1, 0), WHITE, [0.7, 0.2, 0.2, TINTED]), rockMat, scree, { attrs: TINT_ATTR }));

  // --- oases: groves and palms crowding the banks of the juice river
  const oGreen = ['#2f9a1c', '#56b822', '#147a34', '#8cc41e', '#1f8a5a'];
  const grove = [], reed = [], dates = [];
  for (let c = 0; c < 64; c++) {
    const u = (c + r.range(0.1, 0.9)) / 64, side = c % 2 ? 1 : -1;
    for (let k = 0; k < 15; k++) {
      const p = along(u + r.range(-0.008, 0.008), side * r.range(1.9, 3.1) + r.range(-0.5, 0.5));
      const s = r.range(0.38, 0.85);
      if (k % 7 === 0) dates.push({ p: p.clone().add(V3(0, -0.1, 0)), q: orient(V3(r.range(-0.25, 0.25), 1, r.range(-0.25, 0.25)), r.range(0, 6)), s: r.range(1.9, 3.3), tint: WHITE, ph: r.range(0, 6) });
      else if (k % 3 === 0) grove.push({ p: p.clone().add(V3(0, s * 0.6, 0)), s, tint: C3(r.pick(oGreen)), ph: r.range(0, 6) });
      else reed.push({ p, r: [0, r.range(0, 6), 0], s: r.range(0.55, 1.15), tint: C3(r.pick(oGreen)), ph: r.range(0, 6) });
    }
  }
  const oasisLeaf = leafPropMaterial({ name: 'oasisLeaf' });
  root.add(instanced(crownGeom(431, { leaves: 240, leaf: 0.27, lumps: 6 }), oasisLeaf, grove, { attrs: TINT_ATTR }));
  root.add(instanced(fernGeom(57, 11), oasisLeaf, reed, { attrs: TINT_ATTR }));
  root.add(instanced(palmGeom(23), oasisLeaf, dates, { attrs: TINT_ATTR }));

  // --- camel caravans
  const walkers = [];
  const cloths = ['#0a7fd1', '#ffcf2a', '#12a06a', '#7a2fb0', '#ffffff', '#ff7a12'];
  for (const [u0, n, off, dir] of [[0.12, 7, 2.5, 1], [0.46, 9, -2.5, 1], [0.74, 6, 2.6, -1]]) {
    for (let k = 0; k < n; k++) {
      const path = [];
      for (let q = 0; q <= 14; q++) path.push(along(u0 + dir * (q / 14) * 0.2 - k * 0.0168 * dir, off));
      walkers.push({ path, speed: 1.25, phase: 0, tint: C3(r.pick(cloths)), s: r.range(0.92, 1.06) });
    }
  }
  const cm = peopleMaterial({ name: 'camel' });
  const camels = new Walkers(camelGeom({ rider: true }), cm, walkers);
  root.add(camels.mesh); fx.updaters.push(camels);
  // drovers on foot
  const drovers = walkers.filter((_, i) => i % 4 === 0).map((w) => ({ path: w.path.map((p) => p.clone().add(V3(0.9, 0, 0.9))), speed: w.speed, phase: 0, tint: C3(r.pick(cloths)), s: 0.95 }));
  const dw = new Walkers(personGeom({ hat: 'turban' }), peopleMaterial(), drovers);
  root.add(dw.mesh); fx.updaters.push(dw);

  // --- travellers on the cliff road, with carts
  const road = [];
  for (let k = 0; k < 22; k++) {
    const a0 = lerp(3.42, 5.9, k / 22) + r.range(-0.02, 0.02);
    const path = [];
    for (let q = 0; q <= 6; q++) { const a = a0 + (q / 6) * 0.09, rr = 88.5 + 1.2 * Math.sin(a * 17); const x = Math.cos(a) * rr, z = MELON.zf + Math.sin(a) * rr; path.push(V3(x, H(x, z) + 0.05, z)); }
    road.push({ path, speed: r.range(0.8, 1.3), phase: r.range(0, 6), tint: C3(r.pick(cloths)), s: 1 });
  }
  const rw = new Walkers(personGeom({ basket: true }), peopleMaterial(), road);
  root.add(rw.mesh); fx.updaters.push(rw);

  // --- forest on the green rind
  const crowns = [0, 1, 2].map((i) => crownGeom(400 + i, { leaves: 260, leaf: 0.27, lumps: 6 }));
  const cl = [[], [], []], trunks = [];
  for (let i = 0; i < 1500; i++) {
    const a = r.range(Math.PI + 0.02, TAU - 0.02), rr = r.range(MELON.rind - 3.2, MELON.R - 1.6);
    const x = Math.cos(a) * rr, z = MELON.zf + Math.sin(a) * rr;
    if (z > MELON.zf - 2) continue;
    const s = r.range(0.8, 1.7);
    const y = H(x, z) + s * 0.75;
    cl[i % 3].push({ p: V3(x, y, z), q: orient(V3(0, 1, 0), r.range(0, 6)), s: [s, s * r.range(0.9, 1.4), s], tint: C3(r.pick(['#1d6a14', '#2f8a1a', '#0f5224', '#5aa01e', '#237a2c'])).multiplyScalar(r.range(0.85, 1.2)), ph: r.range(0, 6) });
    trunks.push({ p: V3(x, y - s * 0.9, z), s: [s, s * 0.9, s], tint: C3('#6b4a28') });
  }
  const leaf = leafPropMaterial({ name: 'melonForest' });
  crowns.forEach((g, i) => root.add(instanced(g, leaf, cl[i], { attrs: TINT_ATTR })));
  root.add(instanced(paint(cyl(0.12, 0.08, 1, 5), WHITE, [0.9, 0, 0, TINTED]), rockMat, trunks, { attrs: TINT_ATTR }));
  // desert shrubs and cacti on the mesa tops
  const shrubs = [];
  for (let i = 0; i < 700; i++) {
    const x = r.range(-80, 80), z = r.range(-45, 43);
    if (!inFace(x, z) || meRho(x, z) > 78 || MELON_FIELD.main(x, z) < 8 || H(x, z) < -1) continue;
    shrubs.push({ p: V3(x, H(x, z), z), r: [0, r.range(0, 6), 0], s: r.range(0.35, 0.9), tint: C3(r.pick(['#8aa31e', '#5c7f14', '#c6b52a'])), ph: r.range(0, 6) });
  }
  root.add(instanced(fernGeom(31, 10), leaf, shrubs, { attrs: TINT_ATTR }));

  // --- hot-air balloons
  const palettes = [['#0aa6a0', '#ffd21c', '#ffffff'], ['#6a2fd0', '#ff7a12', '#ffd21c'], ['#0a5bd8', '#ffffff', '#ff2f4a'], ['#ffd21c', '#12a04a', '#0a5bd8']];
  const spotsB = [[0.12, 17, 7], [0.24, -15, 5], [0.38, 21, 13], [0.5, -17, 8], [0.6, 11, 2], [0.9, -31, 9], [0.86, 22, 11], [0.97, -13, 19], [0.42, -34, 21], [0.2, 36, 22], [0.72, 38, 24]];
  const balloons = [];
  spotsB.forEach(([u, off, y], i) => {
    const p = along(u, off); p.y = y;
    const m = new THREE.Mesh(balloonGeom(palettes[i % 4]), propMaterial({ grain: 3, name: 'balloon', side: THREE.DoubleSide }));
    const s = r.range(0.9, 1.15);
    m.scale.setScalar(s);
    m.userData.follow = true;
    root.add(m);
    balloons.push({ m, p, ph: r.range(0, 6), s });
  });
  const place = (t) => { for (const b of balloons) { b.m.position.set(b.p.x + Math.sin(t * 0.21 + b.ph) * 0.8, b.p.y + Math.sin(t * 0.5 + b.ph * 2) * 0.45 + 0.12 * Math.min(t, 41) - 2.0, b.p.z + Math.cos(t * 0.17 + b.ph) * 0.8); b.m.rotation.y = b.ph + t * 0.05; } };
  place(0);
  fx.balloons = balloons;
  fx.updaters.push({ update: place });

  // --- beads of juice
  const dew = [];
  for (let i = 0; i < 1500; i++) {
    const x = r.range(-96, 96), z = r.range(-52, 44);
    if (meRho(x, z) > 82 || z > MELON.zf - 1 || H(x, z) < -11) continue;
    const size = Math.pow(r(), 2.6) * 0.62 + 0.08;
    dew.push({ p: V3(x, H(x, z) + size * 0.15, z), n: hfNormal(H, x, z), r: size });
  }
  root.add(dewDrops(dew, dewMaterial('#ffc9c4')));
}

function buildMelon(scene, opts) {
  const R = MELON.R, T = MELON.T, zf = MELON.zf;
  const f = new SplitFruit(Object.assign({
    name: 'melon', H: T, R: 50,
    profile: [[0, -zf], [T, -zf], [0, R - zf], [T, R - zf - 6], [T - 3, R - zf - 1], [0, -zf]],
    com: [T / 2, -(zf - (4 * R) / (3 * Math.PI))], k2: 750,
  }, opts));
  const clip = (x, z) => {
    z = Math.min(z, zf);
    const d = meRho(x, z);
    if (d > R) { const k = R / d; return [x * k, zf + (z - zf) * k]; }
    return [x, z];
  };
  const face = new THREE.Mesh(gridFace(-R, R, zf - R, zf, 720, 360, melonHeight, clip), melonFaceMaterial());
  const shellMat = melonShellMaterial();
  const arc = (u) => { const a = Math.PI + u * Math.PI; return [Math.cos(a) * R, zf + Math.sin(a) * R]; };
  const rind = new THREE.Mesh(gridSurface(300, 10, (u, v) => {
    const [x, z] = arc(u);
    const k = 1 + 0.006 * Math.sin(v * Math.PI);
    return V3(x * k, -v * T, zf + (z - zf) * k);
  }), shellMat);
  const base = new THREE.Mesh(gridSurface(200, 8, (u, v) => V3(-R + u * 2 * R, -v * T, zf), { flip: true }), shellMat);
  const back = new THREE.Mesh(gridFace(-R, R, zf - R, zf, 100, 50, () => -T, clip), shellMat);
  back.geometry.index.array.reverse(); back.geometry.computeVertexNormals();
  const fx = { updaters: [] };
  const world = new THREE.Group();
  buildMelonWorld(world, fx);
  attachHalves(scene, f, { shell: [rind, base, back], face: [face], world });
  f.fx = fx;
  return f;
}
