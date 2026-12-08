// ---------------------------------------------------------------- KIWI: Actinidia deliciosa, 5.3 cm across, as a rainforest
const KIWI = {
  Rx: 26.5, Rz: 25.5, H: 34,
  core: { a: 7.7, b: 6.3, rot: 0.42 },
  rays: 38,
  lake: -3.7,
};
const kiwiOutline = (a) => [Math.cos(a) * KIWI.Rx * (1 + 0.008 * Math.sin(3 * a)), Math.sin(a) * KIWI.Rz * (1 + 0.008 * Math.cos(5 * a))];
function kiwiCoreR(a) {
  const { a: A, b: B, rot } = KIWI.core;
  const c = Math.cos(a - rot), s = Math.sin(a - rot);
  return (A * B) / Math.hypot(B * c, A * s) * (1 + 0.035 * Math.sin(a * 5 + 1.0) + 0.02 * Math.sin(a * 9));
}
const KIWI_RAYS = (() => { const r = rng(77); return Array.from({ length: KIWI.rays }, (_, i) => (i + r.range(-0.18, 0.18)) / KIWI.rays * TAU - Math.PI); })();
const KIWI_RIVERS = [1, 5, 9, 13, 18, 22, 27, 31, 35].map((i, k) => ({ a: KIWI_RAYS[i], k, wob: (k * 2.39) % TAU }));
function riverAngle(rv, r) { return rv.a + 0.055 * Math.sin(r * 0.55 + rv.wob) + 0.03 * Math.sin(r * 1.37 + rv.wob * 2); }
function kiwiRiverDist(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let best = 99, which = -1;
  for (let k = 0; k < KIWI_RIVERS.length; k++) {
    const d = angDist(a, riverAngle(KIWI_RIVERS[k], r)) * r;
    if (d < best) { best = d; which = k; }
  }
  return [best, which];
}
function kiwiHeight(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), rc = kiwiCoreR(a);
  const [rd] = kiwiRiverDist(x, z);
  let h = 0.35 + 0.8 * fbm2(x * 0.16 + 3, z * 0.16, 3) + 0.18 * noise2(x * 0.9, z * 0.9);
  const ring = smooth(rc + 0.6, rc + 2.2, r) * smooth(13.2, 11.6, r);
  h = lerp(h, 0.12 + 0.25 * noise2(x * 0.55, z * 0.55), ring);
  const carve = Math.exp(-((rd / 0.62) ** 2)) * smooth(24.0, 22.0, r);
  h -= 0.95 * carve;
  h += 0.8 * smooth(22.4, 24.8, r) * (1 + 0.25 * noise2(a * 9, 2)) - 1.8 * smooth(25.0, 26.6, r);
  // crater
  const t = r / rc;
  const rim = 1.0 * Math.exp(-(((r - rc - 0.55) / 0.6) ** 2)) * (1 - 0.85 * Math.exp(-((rd / 0.7) ** 2)));
  h += rim * (1 + 0.5 * noise2(a * 14, 7));
  if (t < 1.06) {
    const bed = -6.9 + 0.9 * fbm2(x * 0.45, z * 0.45, 3) + 0.5 * Math.max(0, noise2(x * 1.7, z * 1.7));
    const wall = smooth(0.66, 1.05, t + 0.05 * noise2(a * 11, r * 0.8));
    h = lerp(bed, h, wall);
  }
  return h;
}
function kiwiRay(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let d = 99;
  for (const ra of KIWI_RAYS) d = Math.min(d, angDist(a + 0.012 * Math.sin(r * 0.8 + ra * 7), ra) * r);
  return d;
}
// cut seeds in their locules
const KIWI_SEEDS = (() => {
  const r = rng(515), out = [];
  for (let i = 0; i < KIWI.rays; i++) {
    const a0 = KIWI_RAYS[i], a1 = i + 1 < KIWI.rays ? KIWI_RAYS[i + 1] : KIWI_RAYS[0] + TAU;
    const n = r.pick([1, 2, 2, 2, 3]);
    const rc = kiwiCoreR((a0 + a1) / 2);
    for (let k = 0; k < n; k++) {
      const a = lerp(a0, a1, r.range(0.28, 0.72));
      const rr = rc + 2.35 + (12.0 - rc - 2.35) * ((k + r.range(0.15, 0.85)) / n);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (out.some((s) => Math.hypot(s.x - x, s.z - z) < 1.15)) continue;
      out.push({ x, z, ang: a + r.range(-0.6, 0.6), len: r.range(2.05, 2.5), tilt: r.range(-0.25, 0.25), roll: r.range(-0.5, 0.5), a, r: rr });
    }
  }
  return out;
})();

// ---------- flesh
function kiwiFaceMaterial(mask) {
  const c = KIWI.core;
  return makeMaterial({
    name: 'kiwiFlesh',
    uniforms: { uMask: { value: mask } },
    fragmentPars: `
      uniform sampler2D uMask;
      float coreR(float a){
        float cs = cos(a - ${c.rot.toFixed(3)}), sn = sin(a - ${c.rot.toFixed(3)});
        return ${(c.a * c.b).toFixed(3)} / length(vec2(${c.b.toFixed(3)}*cs, ${c.a.toFixed(3)}*sn)) * (1.0 + 0.035*sin(a*5.0+1.0) + 0.02*sin(a*9.0));
      }`,
    surface: `
      vec2 p = vUv;
      float r = length(p), a = atan(p.y, p.x);
      float rc = coreR(a);
      vec4 m = texture(uMask, p / 56.0 + 0.5);
      float rayD = m.g, rivD = m.r;
      vec2 pw = p + (vec2(vnoise(vec3(p*1.3,0.0)), vnoise(vec3(p*1.3,7.0))) - 0.5)*0.45;
      vec3 cells = voronoi2(pw*2.7);
      float cellEdge = smoothstep(0.16, 0.0, cells.y - cells.x);
      vec3 cells2 = voronoi2(pw*7.0 + 31.0);
      float fib = fbm(vec3(a*55.0 + fbm3o(vec3(p*0.4,1.0))*3.0, r*0.22, 2.0));
      float fib2 = vnoise(vec3(a*170.0, r*0.8, 4.0));
      // outer pericarp: emerald to chartreuse, darker under the skin
      vec3 col = mix(vec3(0.115,0.325,0.006), vec3(0.36,0.62,0.012), smoothstep(12.0, 20.0, r));
      col = mix(col, vec3(0.13,0.27,0.008), smoothstep(21.5, 25.2, r));
      col = mix(col, col*vec3(1.55,1.38,1.2) + vec3(0.02,0.03,0.0), smoothstep(0.52, 0.72, fib)*0.8);
      col *= 0.86 + 0.3*fib2;
      // pale rays (septa) running out from the core
      float ray = smoothstep(0.55 + 0.35*smoothstep(15.0,9.0,r), 0.06, rayD) * smoothstep(21.0, 12.0, r + (fib-0.5)*9.0);
      col = mix(col, vec3(0.60,0.72,0.20), ray*0.92);
      // locules: translucent, darker green jelly around the seeds
      float loc = smoothstep(rc + 1.2, rc + 2.4, r) * smoothstep(13.0, 11.6, r + (fib-0.5)*1.6) * (1.0 - ray);
      col = mix(col, vec3(0.045,0.16,0.004) * (0.8 + 0.5*cells.z), loc*0.85);
      // vascular bundles
      float vb = exp(-sq((r - 18.6 - 1.4*sin(a*7.0))/0.75)) * smoothstep(0.42, 0.2, voronoi2(vec2(a*16.0, r*0.55)).x);
      col = mix(col, vec3(0.62,0.70,0.30), vb*0.55);
      // columella: pale, satin, faintly fibrous
      float core = smoothstep(rc + 1.35, rc + 0.45, r + (cells.x-0.5)*0.5);
      vec3 coreCol = mix(vec3(0.74,0.77,0.42), vec3(0.88,0.86,0.60), smoothstep(0.2,0.8,fbm3o(vec3(p*0.9, 3.0))));
      coreCol *= 0.9 + 0.2*vnoise(vec3(a*45.0, r*0.9, 0.0));
      col = mix(col, coreCol, core);
      // juicy cells
      col *= 1.0 + (cells.z - 0.5)*0.22*(1.0-core);
      col = mix(col, col*1.35 + vec3(0.015,0.02,0.002), cellEdge*0.5*(1.0 - core*0.6));
      col *= 0.9 + 0.2*cells2.z;
      // damp earth in the river beds and along banks
      float bank = smoothstep(1.05, 0.5, rivD) * (1.0 - core);
      col = mix(col, vec3(0.11,0.10,0.012), bank*0.45);
      // moss over the crater walls
      float below = smoothstep(1.45, 0.55, vObj.y);
      float wall = smoothstep(rc*0.55, rc*0.7, r) * smoothstep(rc + 1.0, rc + 0.35, r) * below;
      vec3 rock = mix(vec3(0.016,0.022,0.012), vec3(0.075,0.085,0.040), smoothstep(0.3, 0.7, fbm(vec3(p*1.7, vObj.y*2.4))));
      rock *= 0.65 + 0.7*vnoise(vec3(p*0.5, vObj.y*4.6));
      rock = mix(rock, vec3(0.055,0.20,0.006), smoothstep(0.52, 0.68, fbm(vec3(p*2.3 + 3.0, vObj.y*2.9)))*0.92);
      rock = mix(rock, vec3(0.30,0.34,0.12), smoothstep(0.74, 0.86, vnoise(vec3(a*70.0, r*1.4, vObj.y*0.5)))*0.5);
      col = mix(col, rock, wall*0.96);
      float lip = smoothstep(rc + 2.3, rc + 1.3, r) * smoothstep(rc - 0.7, rc + 0.1, r) * (1.0 - wall);
      vec3 mossC = mix(vec3(0.022,0.075,0.004), vec3(0.13,0.30,0.008), smoothstep(0.3, 0.75, fbm(vec3(p*4.2, vObj.y*4.0))));
      col = mix(col, mossC * (0.6 + 0.8*vnoise(vec3(p*11.0, vObj.y*11.0))), lip*0.97);
      // skin cross-section at the very edge
      float er = length(p / vec2(${KIWI.Rx.toFixed(1)}, ${KIWI.Rz.toFixed(1)}));
      float skin = smoothstep(0.955, 0.972, er + (fib2-0.5)*0.012);
      float sub = smoothstep(0.915, 0.955, er);
      col = mix(col, vec3(0.33,0.30,0.02), sub*0.6);
      col = mix(col, vec3(0.20,0.085,0.018)*(0.6+0.8*vnoise(vec3(p*5.0,1.0))), skin);
      s.albedo = col;
      s.rough = 0.38;
      float bh = (1.0 - cells.x)*0.11 + (1.0-cells2.x)*0.025 + fib*0.12 + vnoise(vec3(p*11.0,0.0))*0.015;
      s.N = bumpNormal(s.Ng, vWPos, bh, 1.0);
      s.coat = 0.85*(1.0 - skin); s.coatRough = 0.07;
      s.coatN = bumpNormal(s.Ng, vWPos, (1.0 - cells.x)*0.07 + fbm3o(vec3(p*1.8,5.0))*0.12, 1.0);
      s.trans = 0.55*(1.0 - skin)*(1.0 - 0.92*max(wall, lip));
      s.transColor = col * vec3(1.5, 1.8, 0.7) + vec3(0.02,0.05,0.0);
      s.wrap = 0.35;
      // the bare margin of flesh outside the forest: lit through from behind, radial fibres and big wet cells
      float ring = smoothstep(19.8, 21.8, r + (fib-0.5)*2.6) * (1.0 - smoothstep(0.93, 0.955, er)) * (1.0 - bank);
      vec3 pulp = mix(vec3(0.19,0.52,0.004), vec3(0.50,0.80,0.020), smoothstep(0.35,0.7,fib));
      pulp = mix(pulp, vec3(0.78,0.86,0.34), smoothstep(0.62,0.8,fib2*0.55+fib*0.45)*0.75);
      pulp *= 0.8 + 0.42*cells.z;
      pulp = mix(pulp, vec3(0.80,0.92,0.40), cellEdge*0.45);
      s.albedo = mix(s.albedo, pulp, ring);
      s.emissive = s.albedo * ring * 0.13;
      s.coat = max(s.coat, ring); s.coatRough = mix(s.coatRough, 0.045, ring);
      s.trans = mix(s.trans, 0.85, ring);
      // crevices between cells and inside the channels
      s.ao = 1.0 - 0.25*cellEdge*(1.0-core) - 0.2*bank;
    `,
  });
}

function kiwiSkinMaterial() {
  return makeMaterial({
    name: 'kiwiSkin',
    surface: `
      vec3 p = vObj;
      float f = fbm(p*0.22);
      float f2 = fbm3o(p*1.1);
      vec3 col = mix(vec3(0.17,0.075,0.016), vec3(0.40,0.21,0.045), smoothstep(0.3,0.72,f));
      col *= 0.7 + 0.6*f2;
      vec3 v = voronoi3(p*0.9);
      col = mix(col, vec3(0.09,0.04,0.012), smoothstep(0.2,0.08,v.x)*0.6);
      col = mix(col, vec3(0.55,0.36,0.13), smoothstep(0.17,0.06,voronoi3(p*0.55+9.0).x)*0.5);
      s.albedo = col; s.rough = 0.72;
      float streak = vnoise(vec3(p.x*5.0, p.y*0.9, p.z*5.0));
      s.N = bumpNormal(s.Ng, vWPos, v.x*0.22 + streak*0.1 + f2*0.1, 1.0);
      s.sheen = 1.2; s.wrap = 0.25;
    `,
  });
}

function hairGeom() {
  // a tapered, curved filament of unit length along +y
  const pos = [], nrm = [], idx = [], uv = [];
  const n = 5;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = 0.034 * (1 - t * 0.9);
    const z = 0.32 * t * t, y = t - 0.1 * t * t;
    for (const s of [-1, 1]) { pos.push(s * w, y, z); nrm.push(s * 0.6, 0.0, 0.8); uv.push((s + 1) / 2, t); }
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return geomFrom(pos, nrm, idx, { uv: [uv, 2] });
}
function hairMaterial() {
  return makeMaterial({
    name: 'hair', side: THREE.DoubleSide,
    surface: `
      vec3 col = mix(vec3(0.24,0.11,0.025), vec3(0.75,0.50,0.17), vUv.y);
      s.albedo = col; s.rough = 0.45; s.trans = 1.0; s.transColor = vec3(1.0,0.66,0.22) * (0.35 + vUv.y);
      s.wrap = 0.6; s.ao = 0.45 + 0.55*vUv.y;
      s.N = normalize(s.Ng + vec3(0.0,0.6,0.0));
    `,
  });
}
// hairs rooted uniformly on a parametric skin surface
function furOn(outline, H, count, seed, { lenA = 0.7, lenB = 1.9, tipFlat = 0.93, bulge = 1.0 } = {}) {
  const r = rng(seed), list = [];
  const surf = (u, v) => {
    const a = u * TAU, [ox, oz] = outline(a), g = v * Math.PI / 2;
    const k = Math.pow(Math.max(0, Math.cos(g)), bulge);
    return V3(ox * k, -H * Math.min(tipFlat, Math.sin(g)), oz * k);
  };
  let tries = 0;
  while (list.length < count && tries++ < count * 4) {
    const u = r(), v = r();
    if (r() > Math.cos(v * Math.PI / 2) * 0.8 + 0.2) continue;
    const p = surf(u, v);
    const du = surf(u + 1e-3, v).sub(p), dv = surf(u, Math.min(1, v + 1e-3)).sub(p);
    let n = V3().crossVectors(du, dv).normalize();
    if (n.dot(p.clone().add(V3(0, H * 0.35, 0))) < 0) n.negate();
    if (!isFinite(n.x) || n.lengthSq() < 0.5) continue;
    const tip = V3(0, -1, 0).addScaledVector(n, n.y).normalize(); // lies toward the stem end
    const dir = n.clone().multiplyScalar(r.range(0.55, 1.1)).addScaledVector(tip, r.range(0.3, 1.0)).add(V3(r.range(-0.4, 0.4), r.range(-0.4, 0.4), r.range(-0.4, 0.4))).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), r.range(0, TAU)));
    list.push({ p: p.addScaledVector(n, -0.05), q, s: r.range(lenA, lenB) });
  }
  return instanced(hairGeom(), hairMaterial(), list);
}

function kiwiSeedGeom() {
  // flattened, slightly pointed ellipsoid, long axis x, unit length
  const g = new THREE.SphereGeometry(0.5, 36, 24);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = x * 2;
    const taper = 1 - 0.18 * Math.max(0, t) - 0.04 * Math.max(0, -t);
    y *= 0.52 * taper; z *= 0.68 * taper;
    const n = 1 + 0.05 * noise3(x * 9, y * 9, z * 9);
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  return g;
}
function basaltMaterial(mossy = true) {
  return makeMaterial({
    name: 'basalt',
    surface: `
      vec3 v = voronoi3(vObj*11.0);
      float pit = smoothstep(0.36, 0.1, v.x) * smoothstep(0.3, 0.6, fbm(vObj*3.0 + 5.0));
      float rim = smoothstep(0.16, 0.0, v.y - v.x) * vnoise(vObj*7.0);
      vec3 col = mix(vec3(0.008,0.006,0.005), vec3(0.050,0.026,0.012), fbm(vObj*5.0)) * (0.7 + 0.6*vnoise(vObj*31.0));
      col += vec3(0.024,0.015,0.007)*rim;
      col = mix(col, vec3(0.16,0.17,0.11), smoothstep(0.66, 0.78, fbm(vObj*7.5 + 11.0))*0.55);
      ${mossy ? `
      float up = smoothstep(0.42, 0.82, dot(s.Ng, vec3(0.0,1.0,0.0)) + fbm(vWPos*1.9) - 0.75);
      vec3 moss = mix(vec3(0.05,0.15,0.005), vec3(0.28,0.46,0.02), vnoise(vWPos*14.0));
      col = mix(col, moss, up*0.9 * smoothstep(0.3, 0.5, fbm(vWPos*3.7)));` : 'float up = 0.0;'}
      s.albedo = col; s.rough = mix(0.46, 0.88, up);
      s.coat = 0.22*(1.0-up); s.coatRough = 0.16; s.F0 = vec3(0.025);
      float grit = fbm(vObj*14.0);
      s.N = bumpNormal(s.Ng, vWPos, -pit*0.05 + rim*0.016 + grit*0.016 + vnoise(vObj*38.0)*0.006 + up*(vnoise(vWPos*12.0)*0.05 + vnoise(vWPos*34.0)*0.02), 1.0);
      s.coatN = bumpNormal(s.Ng, vWPos, -pit*0.035 + grit*0.012, 1.0);
    `,
  });
}

function nestGeom(seed) {
  const r = rng(seed), parts = [];
  for (let i = 0; i < 70; i++) {
    const a = r.range(0, TAU), rad = r.range(0.17, 0.3);
    const pts = [];
    const sweep = r.range(0.8, 1.7);
    for (let k = 0; k < 5; k++) {
      const aa = a + (k / 4) * sweep;
      const rr = rad + r.range(-0.03, 0.03);
      pts.push(V3(Math.cos(aa) * rr, r.range(-0.02, 0.07), Math.sin(aa) * rr));
    }
    parts.push(paint(tubeGeom(pts, () => 0.011, 4, false), C3(r.pick(['#8a5a24', '#b07a34', '#6b431b', '#c99a4f'])), [0.9, 0, 0, 0]));
  }
  for (let i = 0; i < 3; i++) parts.push(paint(xform(sphereG(0.07, 12, 10), { p: [Math.cos(i * 2.1) * 0.07, 0.04, Math.sin(i * 2.1) * 0.07], s: [1, 1.25, 1], r: [0.5, i, 0.9] }), C3('#f7f1e2'), [0.35, 0.3, 0.3, 0]));
  return mergeGeoms(parts);
}

// ---------- the world on the face
function buildKiwiWorld(root, fx) {
  const r = rng(2026);
  const H = kiwiHeight;
  const ground = (x, z, lift = 0) => V3(x, H(x, z) + lift, z);
  const tintAttr = { itint: [3, (it) => [it.tint.r, it.tint.g, it.tint.b]], iph: [1, (it) => it.ph] };
  const sunS = [1.0, 1.0, 1.0];

  // --- hut clearings and gardens (before planting)
  const huts = [
    { a: 2.52, r: 13.9 }, { a: 2.78, r: 14.6 }, { a: -2.1, r: 14.0 }, { a: 0.56, r: 14.2 }, { a: -1.5, r: 14.1 }, { a: 1.43, r: 13.8 },
  ].map((h) => {
    // keep clear of the rivers
    let a = h.a;
    for (let k = 0; k < 20; k++) { const x = Math.cos(a) * h.r, z = Math.sin(a) * h.r; if (kiwiRiverDist(x, z)[0] > 1.7) break; a += 0.04; }
    return { x: Math.cos(a) * h.r, z: Math.sin(a) * h.r, a };
  });
  const gardens = huts.slice(0, 4).map((h, i) => { const a = h.a + (i % 2 ? 0.17 : -0.17); return { x: Math.cos(a) * 14.6, z: Math.sin(a) * 14.6, a }; });
  // a sight line kept open from the crater's near side out to where the camera meets the macaw
  const corridor = (x, z) => { const dx = x - 5.2, dz = z + 7.4, u = clamp(dx * 0.57 - dz * 0.82, -1.0, 12), ex = dx - 0.57 * u, ez = dz + 0.82 * u; return Math.hypot(ex, ez); };
  // and nothing tall between the lake and the closing view of it
  const finalSight = (x, z) => Math.hypot(x, z) > 9 && angDist(Math.atan2(z, x), 0.22) < 0.42;
  const clear = (x, z, m) => corridor(x, z) > 2.1 + m && huts.every((h) => Math.hypot(h.x - x, h.z - z) > 1.9 + m) && gardens.every((g) => Math.hypot(g.x - x, g.z - z) > 1.2 + m);

  // --- canopy: crowns take the colour of the flesh beneath them
  const crowns = Array.from({ length: 6 }, (_, i) => crownGeom(100 + i, { leaves: 430, leaf: 0.21, lumps: 6 + (i % 3) }));
  const canopyLists = crowns.map(() => []);
  const trunks = [];
  const G_OUT = C3('#3d9410'), G_RAY = C3('#93c41a'), G_DEEP = C3('#175f10'), G_EDGE = C3('#2c6610'), G_BLUE = C3('#0a6b3c');
  const FLOW = ['#ffbf0f', '#ff3f7d', '#8d47e0', '#ff6410', '#ff2a1a'].map(C3);
  const pts = poisson(r, -25, -25, 25, 25, 1.38, (x, z) => {
    const rr = Math.hypot(x, z);
    return rr > 12.7 && Math.hypot(x / KIWI.Rx, z / KIWI.Rz) < 0.805 && kiwiRiverDist(x, z)[0] > 0.9 && clear(x, z, 0.2);
  });
  for (const [x, z] of pts) {
    const rr = Math.hypot(x, z), ray = kiwiRay(x, z);
    let tint = G_OUT.clone().lerp(G_DEEP, smooth(16.5, 12.8, rr)).lerp(G_EDGE, smooth(20, 23.5, rr));
    tint.lerp(G_RAY, smooth(0.8, 0.1, ray) * 0.8);
    const big = noise2(x * 0.21 + 9, z * 0.21);
    if (big > 0.18) tint.lerp(G_BLUE, (big - 0.18) * 1.6);
    tint.multiplyScalar(r.range(0.72, 1.25));
    if (r() < 0.028) tint = r.pick(FLOW).clone().multiplyScalar(r.range(0.9, 1.15));
    const s = r.range(0.7, 1.12) * (1 - 0.25 * smooth(21, 23.5, rr)) * (r() < 0.08 ? 1.35 : 1);
    const g = H(x, z);
    const y = g + s * r.range(0.55, 1.15) + 0.2;
    canopyLists[r.int(0, 5)].push({ p: V3(x, y, z), q: orient(V3(r.range(-0.12, 0.12), 1, r.range(-0.12, 0.12)), r.range(0, TAU)), s: [s, s * r.range(0.75, 1.1), s], tint, ph: r.range(0, TAU) });
    trunks.push({ p: V3(x, g - 0.3, z), s: [s * 0.9, y - g + 0.35, s * 0.9], tint: C3('#6b4a28'), ph: 0 });
  }
  const leafMat = leafPropMaterial();
  crowns.forEach((g, i) => root.add(instanced(g, leafMat, canopyLists[i], { attrs: tintAttr })));
  const trunkMat = propMaterial({ grain: 6 });
  root.add(instanced(paint(cyl(0.12, 0.07, 1, 6), new THREE.Color(1, 1, 1), [0.9, 0, 0, TINTED]), trunkMat, trunks, { attrs: tintAttr }));

  // --- emergent giants and palms
  const emerg = [];
  const eCrown = crownGeom(300, { leaves: 1500, leaf: 0.12, flat: 0.35, lumps: 14, spread: 1.15 });
  const eList = [], eTrunk = [], vines = [];
  const spots = [[-0.35, 20.2], [-1.25, 19.0], [-2.0, 20.8], [-2.75, 18.2], [3.05, 20.6], [2.25, 20.0], [-0.85, 16.4], [0.12, 21.0], [-1.65, 16.8], [2.65, 21.8]];
  for (const [a0, rr] of spots) {
    let a = a0;
    for (let k = 0; k < 20; k++) { if (kiwiRiverDist(Math.cos(a) * rr, Math.sin(a) * rr)[0] > 1.2) break; a += 0.03; }
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (corridor(x, z) < 4.2 || finalSight(x, z)) continue;
    const g = H(x, z), h = r.range(4.6, 7.4), s = r.range(1.75, 2.55);
    const tint = r.pick([C3('#3f9a14'), C3('#6cb315'), C3('#2d8a2c')]).clone().multiplyScalar(r.range(0.9, 1.2));
    eList.push({ p: V3(x, g + h, z), q: orient(V3(0, 1, 0), r.range(0, TAU)), s: [s, s * 0.75, s], tint, ph: r.range(0, TAU) });
    eTrunk.push({ p: V3(x, g - 0.4, z), s: [1.8, h + 0.5, 1.8], tint: C3('#8a6a45'), ph: 0 });
    emerg.push({ x, z, y: g + h, s });
    for (let k = 0; k < 5; k++) { // hanging lianas
      const aa = r.range(0, TAU), rad = r.range(0.4, 0.9) * s;
      const px = x + Math.cos(aa) * rad, pz = z + Math.sin(aa) * rad;
      const top = g + h - 0.1, len = r.range(1.2, 3.4);
      const pts = []; for (let q = 0; q <= 8; q++) pts.push(V3(px + 0.1 * Math.sin(q * 0.8 + k), top - (q / 8) * len, pz + 0.1 * Math.cos(q * 0.7)));
      vines.push(paint(tubeGeom(pts, () => 0.022, 4, false), C3('#4f6b1c'), [0.8, 0.2, 0, 0]));
    }
    // bromeliads clutching the trunk
  }
  root.add(instanced(eCrown, leafMat, eList, { attrs: tintAttr }));
  root.add(instanced(paint(cyl(0.14, 0.085, 1, 9), new THREE.Color(1, 1, 1), [0.9, 0, 0, TINTED]), trunkMat, eTrunk, { attrs: tintAttr }));
  root.add(new THREE.Mesh(mergeGeoms(vines), propMaterial({ grain: 8 })));

  const palms = [palmGeom(1), palmGeom(2), palmGeom(3)];
  const palmLists = [[], [], []];
  const palmSpots = [[2.95, 13.4], [0.95, 13.2], [-1.35, 13.2], [-2.5, 12.9], [0.3, 13.1], [-0.18, 19.0], [1.9, 17.5], [-2.35, 16.0], [3.0, 16.5], [-1.0, 21.8], [2.1, 13.1]];
  for (const [a, rr] of palmSpots) {
    let aa = a; for (let k = 0; k < 20; k++) { if (kiwiRiverDist(Math.cos(aa) * rr, Math.sin(aa) * rr)[0] > 0.9) break; aa += 0.03; }
    const x = Math.cos(aa) * rr, z = Math.sin(aa) * rr;
    if (corridor(x, z) < 4.6 || finalSight(x, z)) continue;
    const s = r.range(4.2, 6.4);
    palmLists[r.int(0, 2)].push({ p: V3(x, H(x, z) - 0.2, z), q: orient(V3(-Math.cos(aa) * 0.16, 1, -Math.sin(aa) * 0.16), r.range(0, TAU)), s, tint: C3('#ffffff').multiplyScalar(r.range(0.85, 1.2)), ph: r.range(0, TAU) });
  }
  const palmMat = leafPropMaterial({ name: 'palm', vertex: 'float sw = sin(uTime*1.7 + iph + p.x*4.0)*0.012; p.x += sw*p.y*p.y; p.z += sw*p.y;' });
  palms.forEach((g, i) => root.add(instanced(g, palmMat, palmLists[i], { attrs: tintAttr })));

  // --- understory: ferns, moss rosettes, epiphyte flowers
  const ferns = [fernGeom(1, 9), fernGeom(2, 7), fernGeom(3, 12)];
  const fernLists = [[], [], []];
  const under = poisson(r, -25, -25, 25, 25, 0.78, (x, z) => {
    const rr = Math.hypot(x, z), a = Math.atan2(z, x);
    const rd = kiwiRiverDist(x, z)[0];
    return rr > kiwiCoreR(a) + 0.9 && Math.hypot(x / KIWI.Rx, z / KIWI.Rz) < 0.83 && rd > 0.55 && clear(x, z, -0.5);
  });
  for (const [x, z] of under) {
    const rr = Math.hypot(x, z);
    const ring = rr < 12.7;
    if (ring && (r() < 0.5 || KIWI_SEEDS.some((s) => Math.hypot(s.x - x, s.z - z) < 1.15))) continue;
    const s = ring ? r.range(0.22, 0.46) : r.range(0.4, 0.85);
    const tint = r.pick([C3('#4aa312'), C3('#79c11c'), C3('#2e7d17'), C3('#9fd223')]).clone().multiplyScalar(r.range(0.8, 1.2));
    fernLists[r.int(0, 2)].push({ p: ground(x, z, -0.02), q: orient(V3(r.range(-0.2, 0.2), 1, r.range(-0.2, 0.2)), r.range(0, TAU)), s, tint, ph: r.range(0, TAU) });
  }
  ferns.forEach((g, i) => root.add(instanced(g, leafMat, fernLists[i], { attrs: tintAttr })));

  // cushions of tiny fronds all over the crater lip
  const tufts = [];
  for (let i = 0; i < 2600; i++) {
    const a = r.range(0, TAU), rr = kiwiCoreR(a) + r.range(0.1, 1.9);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (kiwiRiverDist(x, z)[0] < 0.62 || KIWI_SEEDS.some((s) => Math.hypot(s.x - x, s.z - z) < 0.9)) continue;
    tufts.push({ p: ground(x, z, -0.03), q: orient(V3(Math.cos(a) * r.range(-0.2, 0.5), 1, Math.sin(a) * r.range(-0.2, 0.5)), r.range(0, TAU)), s: r.range(0.1, 0.24), tint: C3(r.pick(['#3f8f10', '#69ad18', '#27690f', '#8cc21e'])).multiplyScalar(r.range(0.8, 1.15)), ph: r.range(0, TAU) });
  }
  root.add(instanced(fernGeom(14, 10), leafMat, tufts, { attrs: tintAttr }));

  const blossom = flowerGeom(5, 0.45);
  const flowerList = [], bromList = [];
  for (let i = 0; i < 420; i++) {
    const a = r.range(0, TAU), rr = r.range(kiwiCoreR(a) + 0.8, 21);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (kiwiRiverDist(x, z)[0] < 0.5 || !clear(x, z, -0.7)) continue;
    const high = rr > 12.9 && r() < 0.45;
    const col = r.pick(['#ff2f6d', '#ffd21c', '#ff7a12', '#b455ff', '#ffffff', '#ff4d3d', '#ff86c2']);
    flowerList.push({ p: V3(x, H(x, z) + (high ? r.range(1.5, 2.6) : r.range(0.12, 0.35)), z), q: orient(V3(r.range(-0.5, 0.5), 1, r.range(-0.5, 0.5)), r.range(0, TAU)), s: r.range(0.08, 0.16), tint: C3(col), ph: r.range(0, TAU) });
  }
  const flowerMat = propMaterial({ side: THREE.DoubleSide, grain: 20, name: 'flower' });
  root.add(instanced(blossom, flowerMat, flowerList, { attrs: tintAttr }));
  const brom = mergeGeoms([fernGeom(9, 11), xform(fernGeom(10, 7), { p: [0, 0.1, 0], s: [0.6, 1.3, 0.6] })]);
  for (let i = 0; i < 70; i++) {
    const a = r.range(0, TAU), rr = r() < 0.5 ? r.range(12.9, 15) : r.range(kiwiCoreR(a) + 1, 12);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (kiwiRiverDist(x, z)[0] < 0.6 || !clear(x, z, -0.4)) continue;
    bromList.push({ p: ground(x, z, 0), q: orient(V3(0, 1, 0), r.range(0, TAU)), s: r.range(0.35, 0.6), tint: C3(r.pick(['#ff2b3a', '#ff6a00', '#e0218a'])), ph: r.range(0, TAU) });
  }
  root.add(instanced(brom, leafMat, bromList, { attrs: tintAttr }));

  // --- the ring of black seed-stones
  const seedGeom = kiwiSeedGeom();
  const stoneMat = basaltMaterial(true);
  const stones = KIWI_SEEDS.map((s, i) => {
    const y = H(s.x, s.z) + 0.36;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.roll * 0.5, -s.ang, s.tilt, 'YZX'));
    return { p: V3(s.x, y, s.z), q, s: s.len, i };
  });
  root.add(instanced(seedGeom, stoneMat, stones));
  // pebbles and gravel between them
  const peb = [];
  for (let i = 0; i < 700; i++) {
    const a = r.range(0, TAU), rr = r.range(kiwiCoreR(a) + 0.5, 12.6);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    // a pebble on a near-vertical bank reads as floating: keep them on gentle ground
    const slope = Math.hypot(H(x + 0.3, z) - H(x - 0.3, z), H(x, z + 0.3) - H(x, z - 0.3)) / 0.6;
    if (slope > 0.55 || rr < kiwiCoreR(a) + 1.1) continue;
    peb.push({ p: ground(x, z, 0.02), r: [r.range(-0.5, 0.5), r.range(0, 6), r.range(-0.5, 0.5)], s: r.range(0.09, 0.3) });
  }
  root.add(instanced(seedGeom, basaltMaterial(false), peb));

  // --- macaws: nests on the seed-stones, perched pairs, a flock over the lake
  const nestStones = [];
  const byAngle = [...KIWI_SEEDS].sort((a, b) => a.a - b.a);
  for (let i = 3; i < byAngle.length && nestStones.length < 11; i += Math.floor(byAngle.length / 11)) nestStones.push(byAngle[i]);
  // the one macaw the camera visits: on the stone at the crater's near side
  const heroStone = KIWI_SEEDS.reduce((best, s) => (Math.hypot(s.x - 5.2, s.z + 7.4) < Math.hypot(best.x - 5.2, best.z + 7.4) ? s : best));
  for (let i = nestStones.length - 1; i >= 0; i--) if (Math.hypot(nestStones[i].x - heroStone.x, nestStones[i].z - heroStone.z) < 2.2) nestStones.splice(i, 1);
  const hero = heroMacaw();
  const hs = 1.12, heroY = H(heroStone.x, heroStone.z) + 0.36 + heroStone.len * 0.262;
  hero.position.set(heroStone.x, heroY, heroStone.z);
  hero.rotation.y = -0.2; hero.scale.setScalar(hs);
  root.add(hero);
  // hibiscus and orchids spilling over the stones around the macaw
  {
    const back = V3(-0.57, 0, 0.82), right = V3(-0.82, 0, -0.57);
    const blooms = [], sprays = [];
    const clump = (rx, up, bk, cols, n, size, spread) => {
      const c = V3(heroStone.x, heroY, heroStone.z).addScaledVector(right, rx).addScaledVector(back, bk).add(V3(0, up, 0));
      for (let i = 0; i < n; i++) {
        const p = c.clone().addScaledVector(right, r.range(-spread, spread)).addScaledVector(back, r.range(-spread, spread)).add(V3(0, r.range(-spread, spread) * 0.6, 0));
        blooms.push({ p, r: [r.range(-0.9, -0.2), r.range(-0.5, 0.5), r.range(-0.4, 0.4)], s: r.range(size * 0.75, size * 1.25), tint: C3(r.pick(cols)), ph: r.range(0, 6) });
        sprays.push({ p: p.clone().add(V3(0, -size * 1.1, 0)), r: [0, r.range(0, 6), 0], s: r.range(size * 1.3, size * 2.0), tint: C3(r.pick(['#2f8a1a', '#54a81c', '#1c6a2a'])), ph: r.range(0, 6) });
      }
    };
    clump(-0.74, -0.46, 0.15, ['#ff1f4f', '#ff2f8a', '#e0145a'], 17, 0.25, 0.32);
    clump(0.82, -0.3, 0.9, ['#ff7a00', '#ffa000', '#ff4a12'], 20, 0.28, 0.4);
    clump(-1.2, 0.12, 2.3, ['#8a3cff', '#c02fd0', '#5a52f0'], 18, 0.36, 0.52);
    clump(1.15, 0.45, 3.0, ['#ff2f8a', '#ff3040', '#ff5ac0'], 16, 0.36, 0.55);
    clump(0.7, -0.92, -1.4, ['#ff1f4f', '#ff7a00'], 11, 0.22, 0.3);
    root.add(instanced(heroBloomGeom(), propMaterial({ side: THREE.DoubleSide, grain: 24, name: 'heroBloom' }), blooms, { attrs: TINT_ATTR }));
    root.add(instanced(heroLeafGeom(88, 7), leafPropMaterial({ name: 'heroSpray' }), sprays, { attrs: TINT_ATTR }));
  }
  fx.hero = V3(0.03, 0.22, 0).applyAxisAngle(V3(0, 1, 0), -0.2).multiplyScalar(hs).add(hero.position);
  fx.updaters.push({ update(t) {
    // quick parrot head turns, then stillness
    const keys = [0.5, -0.15, 0.75, 0.2, -0.35, 0.55];
    const k = t / 0.62, i = Math.floor(k), f = smooth(0.0, 0.32, k - i);
    const at = (j) => keys[((j % keys.length) + keys.length) % keys.length];
    const head = hero.head;
    head.rotation.set(0.12 * Math.sin(t * 2.3), -lerp(at(i - 1), at(i), f), 0.05 * Math.sin(t * 3.1));
  } });
  // and one beating past behind it
  const flyer = new THREE.Mesh(macawFull('gold', false), birdMaterial());
  flyer.geometry.setAttribute('iph', new THREE.BufferAttribute(new Float32Array(flyer.geometry.attributes.position.count).fill(1.3), 1));
  flyer.geometry.setAttribute('itint', new THREE.BufferAttribute(new Float32Array(flyer.geometry.attributes.position.count * 3).fill(1), 3));
  flyer.scale.setScalar(1.05); flyer.frustumCulled = false; flyer.userData.follow = true; root.add(flyer);
  fx.updaters.push({ update(t) {
    const d = t > 41 ? mod(t, 7) - 3.5 : t - 8.15;
    flyer.position.set(heroStone.x - 1.9 - d * 4.6, heroY + 0.75 + 0.14 * Math.sin(t * 22 + 1.3 + 1.6) + d * 0.25, heroStone.z + 2.7 - d * 1.2);
    flyer.rotation.set(0, Math.PI - 0.26, 0.06);
  } });
  const nest = nestGeom(4);
  const nestMat = propMaterial({ grain: 30, name: 'nest' });
  root.add(instanced(nest, nestMat, nestStones.filter((_, i) => i % 2 === 0).map((s) => ({ p: V3(s.x, H(s.x, s.z) + 0.36 + s.len * 0.24, s.z), r: [0, s.ang * 2, 0], s: 0.95 })), { attrs: { itint: [3, () => [1, 1, 1]], iph: [1, () => 0] } }));
  const perchS = [[], []], birdMat = birdMaterial();
  fx.perches = [];
  nestStones.forEach((s, i) => {
    const top = H(s.x, s.z) + 0.36 + s.len * 0.255;
    const off = i % 2 === 0 ? 0.42 : 0.1;
    const a = s.a + Math.PI / 2;
    const p = V3(s.x + Math.cos(a) * off, top - (i % 2 === 0 ? 0.06 : 0), s.z + Math.sin(a) * off);
    const yaw = -s.a + Math.PI + r.range(-0.9, 0.9);
    perchS[i % 2].push({ p, r: [0, yaw, 0], s: r.range(0.92, 1.08), ph: r.range(0, 6) });
    fx.perches.push({ p, kind: i % 2 });
    if (i % 3 === 0) perchS[(i + 1) % 2].push({ p: V3(s.x - Math.cos(a) * 0.55, top - 0.02, s.z - Math.sin(a) * 0.55), r: [0, yaw + 2.2, 0], s: 0.95, ph: r.range(0, 6) });
  });
  const iAttr = { itint: [3, () => [1, 1, 1]], iph: [1, (it) => it.ph] };
  root.add(instanced(macawFull('scarlet', true), birdMat, perchS[0], { attrs: iAttr }));
  root.add(instanced(macawFull('gold', true), birdMat, perchS[1], { attrs: iAttr }));
  for (const [kind, n, seedOff] of [['scarlet', 9, 0], ['gold', 7, 1]]) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const rad = r.range(4.5, 12.5);
      list.push({ c: V3(r.range(-2, 2), r.range(1.6, 5.2), r.range(-2, 2)), rx: rad, rz: rad * r.range(0.7, 1.0), a0: r.range(0, TAU) + seedOff, w: (8.5 / rad) * (seedOff ? -1 : 1), bob: r.range(0.2, 0.6), phase: r.range(0, 6), s: r.range(0.9, 1.12) });
    }
    const fl = new Flock(macawFull(kind, false), birdMat, list);
    root.add(fl.mesh); fx.updaters.push(fl);
    fx.flocks = fx.flocks || []; fx.flocks.push(fl);
  }

  // --- huts, gardens, villagers
  const hutMat = propMaterial({ grain: 7, name: 'hut' });
  huts.forEach((h, i) => {
    const m = new THREE.Mesh(hutGeom(i, { wall: ['#c08a4e', '#d9a35e', '#a9713c'][i % 3], roof: ['#d6a83f', '#b8862c', '#e0bc5c'][i % 3], glow: 0 }), hutMat);
    m.position.set(h.x, H(h.x, h.z) + 0.25, h.z);
    m.rotation.y = -h.a - Math.PI / 2 + r.range(-0.3, 0.3);
    m.scale.setScalar(1.05);
    root.add(m);
  });
  const crops = [[], []];
  gardens.forEach((g, gi) => {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 9; j++) {
      const u = (i - 2.5) * 0.34, v = (j - 4) * 0.22;
      const ca = Math.cos(g.a), sa = Math.sin(g.a);
      const x = g.x + ca * u - sa * v, z = g.z + sa * u + ca * v;
      const col = [['#ff3b30', '#ffd60a'], ['#ff9f0a', '#bf5af2'], ['#ff2d92', '#ffffff'], ['#ffd60a', '#ff3b30']][gi][i % 2];
      crops[0].push({ p: ground(x, z, 0.05), s: r.range(0.13, 0.19), tint: C3('#4aa312'), ph: 0, q: orient(V3(0, 1, 0), r.range(0, 6)) });
      crops[1].push({ p: ground(x, z, 0.17), s: r.range(0.05, 0.1), tint: C3(col), ph: 0, q: orient(V3(r.range(-0.4, 0.4), 1, r.range(-0.4, 0.4)), r.range(0, 6)) });
    }
  });
  root.add(instanced(fernGeom(6, 8), leafMat, crops[0], { attrs: tintAttr }));
  root.add(instanced(blossom, flowerMat, crops[1], { attrs: tintAttr }));

  const walkers = [];
  const shirts = ['#ff3b30', '#ffcc00', '#0a84ff', '#ff9500', '#ffffff', '#af52de', '#34c759'];
  const path = (list) => list.map(([x, z]) => ground(x, z, 0.04));
  huts.forEach((h, i) => {
    for (let k = 0; k < 3; k++) {
      const a = h.a + r.range(-0.12, 0.12), rr = 13.0 + r.range(-0.3, 2.2);
      const p0 = [h.x + Math.cos(h.a) * -1.35 + r.range(-0.4, 0.4), h.z + Math.sin(h.a) * -1.35 + r.range(-0.4, 0.4)];
      const p1 = [Math.cos(a) * (kiwiCoreR(a) + 1.6 + k * 0.8), Math.sin(a) * (kiwiCoreR(a) + 1.6 + k * 0.8)];
      walkers.push({ path: path(k === 0 ? [p0] : [p0, [(p0[0] + p1[0]) / 2 + 0.4, (p0[1] + p1[1]) / 2], p1]), speed: k === 0 ? 0 : r.range(0.8, 1.3), phase: r.range(0, 6), tint: C3(r.pick(shirts)), yaw: r.range(0, 6), s: r.range(0.9, 1.05) });
    }
  });
  gardens.forEach((g) => { for (let k = 0; k < 2; k++) walkers.push({ path: path([[g.x + r.range(-0.8, 0.8), g.z + r.range(-0.8, 0.8)]]), speed: 0, phase: r.range(0, 6), tint: C3(r.pick(shirts)), yaw: r.range(0, 6) }); });
  const pMat = peopleMaterial();
  const w1 = new Walkers(personGeom({ hat: 'cone' }), pMat, walkers);
  root.add(w1.mesh); fx.updaters.push(w1);

  // --- rope bridge across the crater
  const rimPoint = (a) => { const rr = kiwiCoreR(a) + 0.55; return V3(Math.cos(a) * rr, 0, Math.sin(a) * rr); };
  const A = rimPoint(0.98), B = rimPoint(2.62);
  A.y = H(A.x, A.z) + 0.25; B.y = H(B.x, B.z) + 0.25;
  const sag = 1.5;
  const deck = (t) => A.clone().lerp(B, t).add(V3(0, -sag * 4 * t * (1 - t), 0));
  const dirB = B.clone().sub(A).setY(0).normalize(), sideB = V3(-dirB.z, 0, dirB.x);
  const planks = [];
  const nPl = 52;
  for (let i = 1; i < nPl; i++) {
    const t = i / nPl, p = deck(t), q = deck(t + 0.01);
    const tangent = q.sub(p).normalize();
    const m = new THREE.Matrix4().makeBasis(tangent, V3().crossVectors(sideB, tangent).normalize(), sideB);
    planks.push({ p, q: new THREE.Quaternion().setFromRotationMatrix(m), s: [1, 1, r.range(0.92, 1.05)], tint: C3(r.pick(['#b0793c', '#c89150', '#93602d'])), ph: 0 });
  }
  const plankGeom = paint(new THREE.BoxGeometry(A.distanceTo(B) / nPl * 0.82, 0.055, 0.78), new THREE.Color(1, 1, 1), [0.8, 0, 0, TINTED]);
  root.add(instanced(plankGeom, trunkMat, planks, { attrs: tintAttr }));
  const ropes = [];
  for (const s of [-1, 1]) {
    const hand = [], low = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; hand.push(deck(t).addScaledVector(sideB, s * 0.45).add(V3(0, 0.62 - 0.1 * Math.sin(t * Math.PI), 0))); low.push(deck(t).addScaledVector(sideB, s * 0.4).add(V3(0, -0.02, 0))); }
    ropes.push(paint(tubeGeom(hand, () => 0.035, 5), C3('#caa468'), [0.9, 0, 0, 0]), paint(tubeGeom(low, () => 0.028, 5), C3('#a8834c'), [0.9, 0, 0, 0]));
    for (let i = 1; i < 20; i++) { const t = i / 20; const k = Math.round(t * 40); ropes.push(paint(tubeGeom([low[k], hand[k]], () => 0.014, 4, false), C3('#c5a470'), [0.9, 0, 0, 0])); }
    for (const e of [A, B]) ropes.push(paint(xform(cyl(0.12, 0.09, 1.15, 7), { p: [e.x + sideB.x * s * 0.48, e.y - 0.35, e.z + sideB.z * s * 0.48] }), C3('#6f4a24'), [0.9, 0, 0, 0]));
  }
  root.add(new THREE.Mesh(mergeGeoms(ropes), propMaterial({ grain: 11 })));
  const bridgeW = [0.18, 0.42, 0.7].map((t0, i) => ({ path: Array.from({ length: 12 }, (_, k) => deck(lerp(t0 - 0.12, t0 + 0.16, k / 11)).add(V3(0, 0.03, 0))), speed: i === 1 ? 0 : 0.9, phase: i * 2.1, tint: C3(['#ffcc00', '#ff3b30', '#0a84ff'][i]), yaw: Math.atan2(-dirB.z, dirB.x), s: 0.9 }));
  bridgeW[1].path = [deck(0.45).add(V3(0, 0.03, 0))];
  const w2 = new Walkers(personGeom({ basket: true }), pMat, bridgeW);
  root.add(w2.mesh); fx.updaters.push(w2);
  fx.bridge = { A, B, deck };

  // --- rivers along the rays, falling over the crater rim into the lake
  const riverGeoms = [], fallGeoms = [], spray = [], puffs = [], foamPts = [];
  fx.falls = [];
  KIWI_RIVERS.forEach((rv, k) => {
    const rrIn = (a) => kiwiCoreR(a) + 0.28;
    let aEnd = rv.a; for (let i = 0; i < 4; i++) aEnd = riverAngle(rv, rrIn(aEnd));
    const r0 = rrIn(aEnd);
    const path = [];
    for (let i = 0; i <= 60; i++) {
      const rr = lerp(23.4, r0, i / 60);
      const a = riverAngle(rv, rr);
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      path.push(V3(x, H(x, z) + 0.42, z));
    }
    // water must run downhill
    for (let i = path.length - 2; i >= 0; i--) path[i].y = Math.max(path[i].y, path[i + 1].y + 0.004);
    const g = gridSurface(6, 60, (u, v) => {
      const i = Math.round(v * 60);
      const p = path[i], q = path[Math.min(60, i + 1)], o = path[Math.max(0, i - 1)];
      const d = q.clone().sub(o).setY(0).normalize();
      const side = V3(-d.z, 0, d.x);
      const w = 0.95 + 0.25 * noise2(i * 0.25, k) + (v > 0.9 ? (v - 0.9) * 3 : 0);
      return p.clone().addScaledVector(side, (u - 0.5) * w);
    });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (23.4 - r0));
    addWaterAttrs(g, (x, y, z, i) => { const v = Math.floor(i / 7) / 60; const u = (i % 7) / 6; return 0.12 + 0.55 * smooth(0.93, 1.0, v) + 0.45 * smooth(0.32, 0.5, Math.abs(u - 0.5)); }, () => 0.5);
    riverGeoms.push(g);
    const lip = path[60].clone();
    const dir = V3(-Math.cos(aEnd), 0, -Math.sin(aEnd));
    const drop = lip.y - KIWI.lake;
    const wf = waterfallGeom(lip, dir, 1.05, drop, 1.15, kiwiHeight);
    fallGeoms.push(wf.geom);
    const base = lip.clone().addScaledVector(dir, 1.15 * wf.T + wf.push); base.y = KIWI.lake + 0.05;
    foamPts.push(base);
    fx.falls.push({ lip, base, T: wf.T, drop, dir, k, geom: wf.geom, nu: wf.nu, nv: wf.nv });
    for (let i = 0; i < 200; i++) {
      const sp = r.range(0.6, 2.6), an = r.range(0, TAU);
      spray.push({ p: base.clone().add(V3(r.range(-0.45, 0.45), 0, r.range(-0.45, 0.45))), v: V3(Math.cos(an) * sp * 0.6 + dir.x * 0.4, r.range(1.0, 3.8), Math.sin(an) * sp * 0.6 + dir.z * 0.4), life: r.range(0.35, 0.8), offset: r.range(0, 3), size: r.range(0.018, 0.055) });
    }
    for (let i = 0; i < 4; i++) puffs.push({ p: base.clone().add(V3(r.range(-0.6, 0.6), r.range(0.3, 1.2), r.range(-0.6, 0.6))), r: r.range(0.9, 1.7), a: r.range(0.35, 0.8), speed: r.range(0.7, 1.3) });
  });
  const riverMat = waterMaterial({ name: 'river', deep: '#0d4a34', scatter: '#3fbf9a', absorb: [0.55, 0.2, 0.24], depth: 1.0, waveAmp: 1.5, flow: true });
  const rm = new THREE.Mesh(mergeGeoms(riverGeoms), riverMat); rm.layers.set(1); root.add(rm);
  const falls = new THREE.Mesh(mergeGeoms(fallGeoms), waterfallMaterial('#cdf3e8'));
  falls.layers.set(1); falls.renderOrder = 3; root.add(falls);
  root.add(particles(spray, particleMaterial({ glow: 0.16 })));

  // --- the crater lake over the pale core
  const lakeOutline = (a) => { const rr = kiwiCoreR(a) * 1.0; return [Math.cos(a) * rr, Math.sin(a) * rr]; };
  const lake = faceGeom(lakeOutline, () => KIWI.lake, 60, 220);
  addWaterAttrs(lake, (x, y, z) => {
    let f = 0;
    for (const b of foamPts) f = Math.max(f, Math.exp(-(((x - b.x) ** 2 + (z - b.z) ** 2) / 0.9)));
    const shore = smooth(KIWI.lake + 0.0, KIWI.lake - 0.55, H(x, z));
    return f * 1.05 + (1 - shore) * 0.45;
  }, (x, y, z) => Math.max(0.05, KIWI.lake - H(x, z)));
  const lakeMat = waterMaterial({
    name: 'lake', deep: '#14707e', scatter: '#98ead6', absorb: [0.2, 0.07, 0.09], depth: 2.6, waveAmp: 0.55, clarity: 0.95,
    uniforms: { uDrop: { value: new THREE.Vector4(0, 0, 0, -100) } },
    fragmentPars: `
      uniform vec4 uDrop; // impact x, z, drop radius, impact time (film s)
      // capillary-gravity rings from the one real drop, at its real size in 32x slow motion
      vec2 ringGrad(vec2 p, float t){
        if (t <= 0.0) return vec2(0);
        float tp = t / 32.0;                          // physical seconds
        vec2 d = p - uDrop.xy; float r = length(d) + 1e-3; vec2 dir = d/r;
        float slope = 0.0;
        for (int i = 0; i < 18; i++) {
          float k = 0.35 + float(i)*0.21;             // rad/mm
          float w = sqrt(9810.0*k + (47.0e3/1.05)*k*k*k/1.0);  // rad/s: gravity + surface tension of juice
          float cg = (9810.0 + 3.0*(47.0e3/1.05)*k*k) / (2.0*w);
          float arrive = smoothstep(cg*tp*1.15 + 0.8, cg*tp*0.7, r);
          float inner = smoothstep(0.0, cg*tp*0.35, r);
          float amp = 0.36*exp(-sq((k - 1.5)/1.4)) / sqrt(1.0 + r*0.55) * exp(-tp*9.0);
          slope += -amp*k*sin(k*r - w*tp) * arrive * inner * 0.42;
        }
        return dir * slope;
      }`,
    surfaceExtra: `
      {
        vec2 rg = ringGrad(vLocal.xz, uTime - uDrop.w);
        s.N = normalize(s.N - ax*rg.x - az*rg.y);
      }`,
  });
  lakeMat.uniforms.uDrop = lakeMat.uniforms.uDrop || { value: new THREE.Vector4(0, 0, 0, -100) };
  const lm = new THREE.Mesh(lake, lakeMat); lm.layers.set(1); root.add(lm);
  fx.lakeMat = lakeMat;

  // reeds and lilies at the shore
  const reeds = [], lilies = [], lilyF = [];
  for (let i = 0; i < 520; i++) {
    const a = r.range(0, TAU), rr = kiwiCoreR(a) * r.range(0.74, 0.93);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr, g = H(x, z);
    if (foamPts.some((b) => Math.hypot(b.x - x, b.z - z) < 1.2)) continue;
    if (g < KIWI.lake - 1.2 || g > KIWI.lake + 0.5) continue;
    reeds.push({ p: V3(x, g, z), q: orient(V3(r.range(-0.2, 0.2), 1, r.range(-0.2, 0.2)), r.range(0, 6)), s: [0.35, KIWI.lake - g + r.range(0.35, 1.0), 0.35], tint: C3(r.pick(['#8fbf22', '#c3c33a', '#5f9a1e'])), ph: r.range(0, 6) });
  }
  for (let i = 0; i < 60; i++) {
    const a = r.range(0, TAU), rr = kiwiCoreR(a) * r.range(0.2, 0.72);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (foamPts.some((b) => Math.hypot(b.x - x, b.z - z) < 1.7) || Math.hypot(x - 0.5, z + 0.5) < 2.4) continue;
    lilies.push({ p: V3(x, KIWI.lake + 0.025, z), r: [0, r.range(0, 6), 0], s: r.range(0.2, 0.42), tint: C3(r.pick(['#3f9a1a', '#6fae1e', '#2f7d2a'])), ph: r.range(0, 6) });
    if (i % 4 === 0) lilyF.push({ p: V3(x + 0.1, KIWI.lake + 0.08, z), r: [0, r.range(0, 6), 0], s: r.range(0.14, 0.2), tint: C3(r.pick(['#ff6fae', '#ffffff', '#ffd84a'])), ph: 0 });
  }
  root.add(instanced(fernGeom(12, 6), leafMat, reeds, { attrs: tintAttr }));
  const pad = new THREE.CircleGeometry(1, 20, 0.2, TAU - 0.4); pad.rotateX(-Math.PI / 2);
  root.add(instanced(paint(pad, new THREE.Color(1, 1, 1), [0.3, 0.3, 0.6, TINTED]), propMaterial({ side: THREE.DoubleSide, grain: 14 }), lilies, { attrs: tintAttr, cast: false }));
  root.add(instanced(blossom, flowerMat, lilyF, { attrs: tintAttr }));

  // --- mist curling off the lake
  for (let i = 0; i < 34; i++) {
    const a = r.range(0, TAU), rr = Math.sqrt(r()) * kiwiCoreR(a) * 0.92;
    puffs.push({ p: V3(Math.cos(a) * rr, KIWI.lake + r.range(0.35, 1.9), Math.sin(a) * rr), r: r.range(1.0, 2.5), a: r.range(0.0, 0.36), speed: r.range(0.5, 1.4) });
  }
  for (let i = 0; i < 26; i++) {
    const a = r.range(0, TAU), rr = r.range(14, 23);
    puffs.push({ p: V3(Math.cos(a) * rr, r.range(1.0, 2.4), Math.sin(a) * rr), r: r.range(1.2, 2.8), a: r.range(0.0, 0.25), speed: r.range(0.5, 1.0) });
  }
  root.add(billboards(puffs, mistMaterial({ density: 0.3 })));

  // --- a squall of juice spray raining on one corner
  const rainA = -2.4, rain = [], cloud = [];
  const rcx = Math.cos(rainA) * 17.5, rcz = Math.sin(rainA) * 17.5;
  for (let i = 0; i < 700; i++) {
    const a = r.range(0, TAU), rr = Math.sqrt(r()) * 4.6;
    const top = r.range(8.6, 9.8);
    rain.push({ p: V3(rcx + Math.cos(a) * rr, top, rcz + Math.sin(a) * rr), v: V3(0.5, -7.0, 0.2), life: (top - 1.2) / 8.2, offset: r.range(0, 3), size: r.range(0.018, 0.032) });
  }
  for (let i = 0; i < 26; i++) cloud.push({ p: V3(rcx + r.range(-3.5, 3.5), r.range(8.4, 9.6), rcz + r.range(-3, 3)), r: r.range(1.0, 2.0), a: r.range(0.0, 0.5), tint: new THREE.Color(0.75, 0.84, 1.0), speed: r.range(0.3, 0.8) });
  const rainMat = particleMaterial({ glow: 0.2, g: 0.6, name: 'rain' });
  root.add(particles(rain, rainMat));
  root.add(billboards(cloud, mistMaterial({ density: 0.17 })));
  // a rainbow where the sun meets the squall
  const bowMat = makeMaterial({
    name: 'rainbow', transparent: true, depthWrite: false, additive: true, side: THREE.DoubleSide,
    fragment: `
      varying vec3 vWPos; varying vec2 vUv;
      layout(location=0) out highp vec4 fragColor;
      vec3 spectrum(float x){ return clamp(vec3(1.6-abs(x-0.82)*4.0, 1.5-abs(x-0.5)*3.6, 1.6-abs(x-0.18)*4.0), 0.0, 1.0); }
      void main(){
        float band = smoothstep(0.0,0.25,vUv.y)*smoothstep(1.0,0.75,vUv.y);
        float ends = smoothstep(0.0,0.18,vUv.x)*smoothstep(1.0,0.82,vUv.x);
        float a = band*ends*0.34;
        fragColor = vec4(spectrum(vUv.y)*a*1.4, a);
      }`,
  });
  const bow = gridSurface(64, 4, (u, v) => { const th = u * Math.PI, rr = 5.2 + v * 0.8; return V3(Math.cos(th) * rr, Math.sin(th) * rr, 0); });
  const bm = new THREE.Mesh(bow, bowMat);
  bm.position.set(rcx + 1.0, 0.8, rcz + 1.0); bm.rotation.y = rainA + 1.1; bm.layers.set(1); bm.renderOrder = 4;
  root.add(bm);

  // --- beads of juice on the cut face
  const dew = [];
  for (let i = 0; i < 520; i++) {
    const a = r.range(0, TAU), rr = r() < 0.3 ? r.range(23.6, 25.9) : r.range(kiwiCoreR(a) + 0.4, 24);
    const x = Math.cos(a) * rr * (KIWI.Rx / 26.5), z = Math.sin(a) * rr * (KIWI.Rz / 26.5);
    const rim = rr > 23.6;
    const size = Math.pow(r(), 2.2) * (rim ? 0.62 : 0.28) + 0.07;
    const e = 0.15;
    const n = V3(H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)).normalize();
    dew.push({ p: V3(x, H(x, z) + size * 0.18, z), n, r: size });
  }
  root.add(dewDrops(dew, dewMaterial('#f1ffd8')));
  fx.huts = huts; fx.emergents = emerg;
}

function cloneWorld(src) {
  const c = src.clone(true);
  const a = [], b = [];
  src.traverse((o) => a.push(o)); c.traverse((o) => b.push(o));
  for (let i = 0; i < a.length; i++) {
    if (a[i].isInstancedMesh) { b[i].instanceMatrix = a[i].instanceMatrix; b[i].boundingSphere = a[i].boundingSphere; }
    // animated pieces: the copy on the second half shares the original's transform, so it moves too
    if (a[i].userData.follow) for (const k of ['position', 'rotation', 'quaternion', 'scale']) Object.defineProperty(b[i], k, { configurable: true, enumerable: true, value: a[i][k] });
  }
  return c;
}

function buildKiwi(scene, opts) {
  const kiwi = new SplitFruit(Object.assign({ name: 'kiwi', H: KIWI.H, R: KIWI.Rz }, opts));
  const mask = bakeMask(512, 28, 28, (x, z) => {
    const [rd] = kiwiRiverDist(x, z);
    return [Math.min(4, rd), Math.min(4, kiwiRay(x, z)), 0, 0];
  });
  const faceMat = kiwiFaceMaterial(mask);
  const face = new THREE.Mesh(faceGeom(kiwiOutline, kiwiHeight, 230, 560), faceMat);
  const skinMat = kiwiSkinMaterial();
  const skin = new THREE.Mesh(skinGeom(kiwiOutline, KIWI.H, { noise: 0.018, seed: 3, tipFlat: 0.93, lipDrop: 0 }), skinMat);
  // close the gap between the face rim and the skin
  const lip = new THREE.Mesh(gridSurface(280, 6, (u, v) => {
    const a = u * TAU, [ox, oz] = kiwiOutline(a);
    const h = kiwiHeight(ox, oz);
    return V3(ox * (1 + 0.012 * Math.sin(v * Math.PI)), lerp(h, -0.02, v), oz * (1 + 0.012 * Math.sin(v * Math.PI)));
  }, { closedU: true, flip: true }), skinMat);
  const fur = furOn(kiwiOutline, KIWI.H, 15000, 8, { lenA: 0.8, lenB: 2.1 });
  const fx = { updaters: [] };
  const world = new THREE.Group();
  buildKiwiWorld(world, fx);
  kiwi.worlds[0].add(world);
  const world2 = cloneWorld(world);
  kiwi.worlds[1].add(world2);
  for (let i = 0; i < 2; i++) {
    const h = kiwi.halves[i];
    h.add(skin.clone(), lip.clone());
    kiwi.faces[i].add(face.clone());
    const f = i === 0 ? fur : fur.clone();
    h.add(f);
    scene.add(h);
  }
  kiwi.fx = fx;
  return kiwi;
}
