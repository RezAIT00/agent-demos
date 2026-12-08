// ---------------------------------------------------------------- the kitchen (mm; board top is y = 0)
const BOARD = { x0: -215, x1: 215, z0: -300, z1: 225, h: 40 };
const COUNTER_Y = -BOARD.h;
const WALL_Z = -425;

function roundedBox(w, h, d, r, seg = 6) {
  const g = new THREE.BoxGeometry(w, h, d, seg * 6, seg * 2, seg * 6);
  const p = g.attributes.position, n = g.attributes.normal;
  const v = V3(), c = V3(), hx = w / 2 - r, hy = h / 2 - r, hz = d / 2 - r;
  // push the grid toward the edges so the bevel gets the vertices
  const bias = (x, half, inner) => {
    const a = Math.abs(x) / half;
    const s = a < 0.5 ? a * 2 * (inner / half) * 0.98 : lerp((inner / half) * 0.98, 1, (a - 0.5) * 2);
    return Math.sign(x) * s * half;
  };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.x = bias(v.x, w / 2, hx); v.y = bias(v.y, h / 2, hy); v.z = bias(v.z, d / 2, hz);
    c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    const dir = v.clone().sub(c);
    if (dir.lengthSq() > 1e-9) { dir.normalize(); v.copy(c).addScaledVector(dir, r); n.setXYZ(i, dir.x, dir.y, dir.z); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

// wet juice patches on the board, filled in by the timeline: (x, z, radius, amount) and tint
const JUICE_SPOTS = { pos: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 1, 0)), col: Array.from({ length: 10 }, () => V3()) };

const WOOD_FS_PARS = /* glsl */`
uniform vec4 uSpot[10]; uniform vec3 uSpotCol[10];
float strokes(vec2 q, float ang, vec2 cell, float seed){
  float c = cos(ang), s = sin(ang);
  q = mat2(c,-s,s,c)*q;
  vec2 id = floor(q/cell);
  vec2 f = fract(q/cell);
  float h1 = hash12(id+seed), h2 = hash12(id+seed+7.3), h3 = hash12(id+seed+19.1);
  if (h1 > 0.55) return 0.0;
  float x0 = h2*0.45, x1 = x0 + 0.25 + h3*0.5;
  float yy = 0.25 + 0.5*hash12(id+seed+3.7) + (f.x-0.5)*(h3-0.5)*0.35;
  float d = abs(f.y - yy)*cell.y;
  float along = smoothstep(x0, x0+0.12, f.x) * smoothstep(x1, x1-0.18, f.x);
  return along * exp(-sq(d/0.16)) * (0.4+0.6*h2);
}`;

function woodMaterial(light, mid, dark, plank, marks) {
  return makeMaterial({
    name: 'wood',
    uniforms: { uSpot: { value: JUICE_SPOTS.pos }, uSpotCol: { value: JUICE_SPOTS.col }, uL: { value: C3(light) }, uM: { value: C3(mid) }, uD: { value: C3(dark) } },
    fragmentPars: WOOD_FS_PARS + 'uniform vec3 uL, uM, uD;',
    surface: `
      vec3 p = vWPos;
      float pw = ${plank.toFixed(1)};
      float id = floor((p.z + 11.0)/pw);
      float h = hash11(id*3.17+1.0);
      vec3 q = vec3(p.x*0.0065 + h*40.0, p.y*0.09, p.z*0.055);
      float warp = fbm(vec3(p.x*0.006 + h*9.0, p.z*0.018, p.y*0.02));
      float r = length(vec2(p.z - (id+0.5)*pw + (h-0.5)*70.0 + (warp-0.5)*34.0, p.y + 46.0 + 55.0*hash11(id+5.0)));
      float ring = fract(r*0.13 + warp*1.6);
      float late = smoothstep(0.55, 0.92, ring) * smoothstep(1.0, 0.93, ring);
      float streak = fbm(vec3(p.x*0.012 + h*13.0, p.z*0.34, p.y*0.3));
      float fine = vnoise(vec3(p.x*0.09, p.z*2.1, p.y*2.1));
      float fig = fbm(vec3(p.x*0.021 + h*3.0, p.z*0.05 + warp*3.0, 4.0));
      vec3 c = mix(uM, uL, smoothstep(0.38, 0.72, fig));
      c = mix(c, uD, late*0.55 + smoothstep(0.58, 0.74, streak)*0.65);
      c *= 0.86 + 0.28*fine;
      c *= 0.92 + 0.16*h;
      vec3 v = voronoi3(vec3(p.x*0.45, p.z*1.9, p.y*1.9));
      float pore = smoothstep(0.22, 0.05, v.x) * step(0.55, v.z);
      c *= 1.0 - 0.35*pore;
      float seam = smoothstep(0.5, 0.0, abs(fract((p.z+11.0)/pw)*pw));
      c *= 1.0 - 0.3*seam;
      float km = 0.0;
      ${marks ? `
      if (s.Ng.y > 0.8) {
        km = strokes(p.xz, 1.50, vec2(46.0, 5.5), 1.0) + strokes(p.xz, 1.86, vec2(38.0, 7.0), 11.0)
           + strokes(p.xz, 1.18, vec2(55.0, 9.0), 23.0) + 0.6*strokes(p.xz, 0.2, vec2(30.0, 12.0), 41.0);
        km = min(km, 1.2);
      }` : ''}
      c = mix(c, c*1.55 + 0.03, km*0.45);
      s.albedo = c;
      s.rough = 0.42 + 0.18*fine + 0.2*km;
      float bh = fine*0.05 + pore*-0.08 - km*0.16 - seam*0.3 + vnoise(p*0.9)*0.04;
      s.N = bumpNormal(s.Ng, p, bh, 1.0);
      s.coat = 0.13; s.coatRough = 0.36;
      s.coatN = normalize(mix(s.Ng, s.N, 0.4));
      // juice soaked into the wood and standing on it
      for (int i = 0; i < 10; i++) {
        if (uSpot[i].w <= 0.0) continue;
        vec2 d = p.xz - uSpot[i].xy;
        float rr = length(d)/uSpot[i].z;
        if (rr > 1.8) continue;
        float n = fbm3o(vec3(d*0.12, float(i)*3.1));
        float drops = voronoi2(d*0.22 + float(i)*7.0).x;
        float m = smoothstep(1.05, 0.72, rr + (n-0.5)*1.3);
        float dd = smoothstep(0.24, 0.12, drops) * smoothstep(1.7, 0.9, rr) * step(0.5, hash12(floor(d*0.22 + float(i)*7.0)));
        float w = clamp(m + dd, 0.0, 1.0) * uSpot[i].w;
        s.albedo = mix(s.albedo, s.albedo*uSpotCol[i]*1.15, w*0.8);
        s.coat = mix(s.coat, 1.0, w);
        s.coatRough = mix(s.coatRough, 0.035, w);
        vec3 puddleN = bumpNormal(s.Ng, p, w*0.5 + dd*0.9, 1.0);
        s.coatN = normalize(mix(s.coatN, puddleN, w));
      }
    `,
  });
}

function tileMaterial() {
  return makeMaterial({
    name: 'tiles',
    surface: `
      vec2 q = vec2(vWPos.x, vWPos.y + 40.0);
      vec2 sz = vec2(92.0, 92.0);
      float row = floor(q.y/sz.y);
      vec2 id = floor(q/sz);
      vec2 f = fract(q/sz);
      vec2 d = min(f, 1.0-f)*sz;
      float edge = min(d.x, d.y);
      float grout = smoothstep(2.3, 1.4, edge);
      float bevel = smoothstep(1.6, 7.0, edge);
      float h = hash12(id+3.0), h2 = hash12(id+11.0);
      vec3 deep = vec3(0.004,0.115,0.135), light = vec3(0.03,0.36,0.36);
      float flow = fbm(vec3(vWPos.xy*0.025 + h*20.0, h2*10.0));
      vec3 teal = mix(deep, light, smoothstep(0.25,0.8,flow)*0.75 + 0.25*h);
      teal = mix(teal, light*1.15, smoothstep(7.0, 2.2, edge)*0.55);
      float speck = smoothstep(0.1, 0.02, voronoi2(vWPos.xy*0.35).x);
      teal *= 1.0 - speck*0.4;
      s.albedo = mix(teal, vec3(0.50,0.46,0.38)*(0.8+0.3*vnoise(vWPos*0.8)), grout);
      float wav = fbm(vec3(vWPos.xy*0.05 + h*31.0, 0.0));
      float height = bevel*1.4 + wav*1.1*(1.0-grout) + dot(f-0.5, vec2(h-0.5, h2-0.5))*2.2*(1.0-grout);
      s.N = bumpNormal(s.Ng, vWPos, height, 1.0);
      s.rough = mix(0.55, 0.8, grout);
      s.coat = 1.0 - grout; s.coatRough = 0.045; s.coatN = s.N;
      s.F0 = vec3(0.03);
    `,
  });
}

function stoneCounterMaterial() {
  return makeMaterial({
    name: 'counter',
    uniforms: {},
    surface: `
      vec3 p = vWPos;
      float v1 = fbm(p*0.012 + vec3(fbm(p*0.02)*2.5));
      float vein = smoothstep(0.035, 0.0, abs(v1-0.5));
      float grain = vnoise(p*0.7);
      vec3 c = mix(vec3(0.60,0.52,0.40), vec3(0.74,0.67,0.55), smoothstep(0.35,0.7,fbm(p*0.03)));
      c = mix(c, vec3(0.38,0.27,0.17), vein*0.6);
      c *= 0.9 + 0.2*grain;
      s.albedo = c; s.rough = 0.35;
      s.coat = 0.35; s.coatRough = 0.12;
    `,
  });
}

function paintedWoodMaterial(color) {
  return pbr({ color, rough: 0.45, coat: 0.3, coatRough: 0.15, surface: `
    float g = fbm3o(vWPos*vec3(0.5,0.02,0.5));
    s.albedo *= 0.9 + 0.2*g;
    s.N = bumpNormal(s.Ng, vWPos, vnoise(vWPos*vec3(0.9,0.05,0.9))*0.25, 1.0);
  ` });
}

function skyDomeMesh() {
  const mat = makeMaterial({
    name: 'sky',
    side: THREE.BackSide,
    fragment: `
      ${GLSL_NOISE}
      uniform float uTime; uniform vec3 uSunDir;
      varying vec3 vWPos; varying vec3 vWNrm; varying vec2 vUv; varying vec3 vObj;
      layout(location=0) out highp vec4 fragColor;
      void main(){
        vec3 d = normalize(vObj);
        float h = clamp(d.y*1.6, 0.0, 1.0);
        vec3 c = mix(vec3(1.15,1.55,2.05), vec3(0.20,0.50,1.35), pow(h,0.6));
        vec3 q = d*vec3(3.0,6.0,3.0) + vec3(uTime*0.004, 0.0, 0.0);
        float cl = smoothstep(0.50, 0.78, fbm(q + fbm(q*2.0)*0.8));
        c = mix(c, vec3(2.0,1.96,1.9), cl*0.85);
        // soft distant garden below the horizon
        float g = smoothstep(0.10, -0.02, d.y + (fbm(d*9.0)-0.5)*0.22);
        vec3 gc = mix(vec3(0.03,0.13,0.02), vec3(0.28,0.62,0.07), smoothstep(0.3,0.75,fbm(d*30.0)));
        c = mix(c, gc, g);
        float vz = -(viewMatrix * vec4(vWPos,1.0)).z;
        fragColor = vec4(c, vz);
      }`,
    uniforms: { uSunDir: GU.uSunDir },
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(4200, 48, 32), mat);
  m.userData.cast = false;
  m.frustumCulled = false;
  return m;
}

// a leaf blade: base at origin, tip at +x = len, slightly cupped
function leafGeom(len, wid, fold = 0.18, curl = 0.15, nu = 6, nv = 4) {
  return gridSurface(nu, nv, (u, v) => {
    const s = v * 2 - 1;
    const w = wid * 0.5 * Math.pow(Math.sin(Math.PI * Math.min(0.999, u * 0.94 + 0.03)), 0.8) * (1 - u * 0.25);
    return V3(u * len, Math.abs(s) * w * fold * 2 + curl * len * u * u - curl * len * u * 0.5, s * w);
  });
}

function foliageMaterial(opts = {}) {
  return makeMaterial({
    name: 'foliage', side: THREE.DoubleSide,
    varyings: 'varying vec3 vTint;',
    vertexPars: 'attribute vec3 itint; attribute float iph;',
    vertex: `vTint = itint;
      float sw = sin(uTime*${(opts.freq ?? 1.4).toFixed(2)} + iph) * ${(opts.sway ?? 0.05).toFixed(3)};
      p.y += sw * p.x; p.z += sw * 0.5 * p.x;`,
    surface: `
      float mid = smoothstep(0.045, 0.0, abs(vUv.y-0.5));
      float side = abs(fract(vUv.x*7.0 - abs(vUv.y-0.5)*3.0)-0.5);
      float veins = smoothstep(0.09, 0.0, side)*0.5;
      vec3 c = vTint * (0.85 + 0.3*vnoise(vObj*0.35));
      c = mix(c, c*1.5+0.03, max(mid, veins)*0.7);
      s.albedo = c; s.rough = 0.42; s.trans = ${(opts.trans ?? 0.9).toFixed(2)};
      s.transColor = sat3(c*vec3(1.9,2.1,0.9));
      s.wrap = 0.3;
      s.sunScale = vec3(${(opts.sun ?? 1).toFixed(2)});
    `,
  });
}

function buildOutdoors(root) {
  const r = rng(91);
  const list = [], flowers = [];
  const greens = [C3('#2f7d1e'), C3('#57a81f'), C3('#8fcc2a'), C3('#1f5e22'), C3('#b6d936'), C3('#3d8f2c')];
  const clumps = [];
  for (let i = 0; i < 150; i++) {
    const x = r.range(-1050, 330), z = r.range(-1700, -800), y = r.range(-160, 190) + (x < -480 ? r.range(0, 330) : 0) + (r() < 0.12 ? 260 : 0);
    clumps.push([x, y, z, r.range(50, 130)]);
  }
  for (const [cx, cy, cz, cr] of clumps) {
    const tint = r.pick(greens);
    for (let k = 0; k < 46; k++) {
      const d = V3(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(cr * 0.45);
      const nrm = V3(r.range(-1, 1), r.range(-0.2, 1), r.range(-0.4, 1)).normalize();
      list.push({ p: V3(cx + d.x, cy + d.y, cz + d.z), q: orient(nrm, r.range(0, TAU)), s: r.range(0.7, 1.4), tint: tint.clone().multiplyScalar(r.range(0.7, 1.25)), ph: r.range(0, TAU) });
    }
    if (r() < 0.2) {
      const fc = r.pick([C3('#ff2f86'), C3('#ff5aa5'), C3('#ffd21f'), C3('#ff7a1a')]);
      for (let k = 0; k < 26; k++) {
        const d = V3(r.gauss(), r.gauss(), r.gauss()).multiplyScalar(cr * 0.35);
        const nrm = V3(r.range(-1, 1), r.range(-0.2, 1), r.range(0, 1)).normalize();
        flowers.push({ p: V3(cx + d.x, cy + d.y + 20, cz + d.z + 40), q: orient(nrm, r.range(0, TAU)), s: r.range(0.45, 0.7), tint: fc.clone().multiplyScalar(r.range(0.85, 1.1)), ph: r.range(0, TAU) });
      }
    }
  }
  const attrs = { itint: [3, (it) => [it.tint.r, it.tint.g, it.tint.b]], iph: [1, (it) => it.ph] };
  const mat = foliageMaterial({ sway: 0.07, freq: 1.1, trans: 1.0, sun: 0.9 });
  const lg = leafGeom(52, 30, 0.2, 0.18, 5, 4);
  root.add(instanced(lg, mat, list, { attrs, cast: false }));
  root.add(instanced(leafGeom(34, 34, 0.05, 0.3, 4, 4), foliageMaterial({ sway: 0.05, trans: 0.7, sun: 0.8 }), flowers, { attrs, cast: false }));
  root.add(skyDomeMesh());
}

function buildWall(root) {
  const mat = tileMaterial();
  const win = { x0: -322, x1: 96, y0: 8, y1: 560 };
  const add = (x0, x1, y0, y1) => {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    const m = new THREE.Mesh(g, mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z);
    root.add(m);
  };
  add(-1400, win.x0, COUNTER_Y, 1100);
  add(win.x1, 1400, COUNTER_Y, 1100);
  add(win.x0, win.x1, COUNTER_Y, win.y0);
  add(win.x0, win.x1, win.y1, 1100);
  const frame = paintedWoodMaterial('#f3ead6');
  const bar = (w, h, d, x, y, z, ry = 0, parent = root) => {
    const m = new THREE.Mesh(roundedBox(w, h, d, Math.min(w, h, d) * 0.2, 3), frame);
    m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
  };
  const cx = (win.x0 + win.x1) / 2, W = win.x1 - win.x0, H = win.y1 - win.y0;
  bar(W + 52, 24, 74, cx, win.y0 - 4, WALL_Z - 4);                 // sill
  bar(W + 52, 28, 38, cx, win.y1 + 12, WALL_Z);
  bar(26, H + 30, 38, win.x0 - 10, win.y0 + H / 2, WALL_Z);
  bar(26, H + 30, 38, win.x1 + 10, win.y0 + H / 2, WALL_Z);
  // open casement, swung outwards
  for (const side of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(side < 0 ? win.x0 : win.x1, win.y0 + H / 2, WALL_Z - 18);
    g.rotation.y = side < 0 ? 1.15 : -1.35;
    const sw = W / 2 - 6, off = (-side * sw) / 2;
    bar(sw, 16, 14, off, -H / 2 + 20, 0, 0, g);
    bar(sw, 16, 14, off, H / 2 - 20, 0, 0, g);
    bar(sw, 11, 12, off, -H * 0.12, 0, 0, g);
    bar(18, H - 34, 14, off - sw / 2 + 9, 0, 0, 0, g);
    bar(18, H - 34, 14, off + sw / 2 - 9, 0, 0, 0, g);
    root.add(g);
  }
}

function copperMaterial() {
  return makeMaterial({
    name: 'copper',
    surface: `
      vec3 v = voronoi3(vObj*0.075);
      float ham = v.x*v.x;
      s.N = bumpNormal(s.Ng, vWPos, ham*5.0 + vnoise(vObj*0.8)*0.1, 1.0);
      float pat = fbm(vObj*0.025);
      s.albedo = mix(vec3(0.955,0.52,0.34), vec3(0.78,0.34,0.20), smoothstep(0.4,0.75,pat));
      s.metal = 1.0; s.rough = 0.22 + 0.2*smoothstep(0.45,0.8,fbm(vObj*0.06+4.0));
    `,
  });
}

function buildPan(root) {
  const cu = copperMaterial();
  const body = latheGeom([[0, 0], [96, 0], [108, 3], [113, 10], [120, 56], [123, 60], [120, 62], [116, 58], [108, 13], [100, 8], [0, 7]], 96);
  const pan = new THREE.Group();
  pan.add(new THREE.Mesh(body, cu));
  const pts = [V3(118, 50, 0), V3(160, 56, 0), V3(205, 60, 0), V3(262, 58, 0)];
  const curve = new THREE.CatmullRomCurve3(pts);
  const brass = pbr({ color: '#d9a64a', metal: 1, rough: 0.28 });
  pan.add(new THREE.Mesh(tubeGeom(curve.getPoints(30), (t) => 8.5 - 2 * Math.sin(t * Math.PI), 14), brass));
  // hung flat against the tiles, bottom to the room, handle up (standing clear of the wall, so both show)
  pan.rotation.set(-Math.PI / 2, 0, 0);
  const g = new THREE.Group(); g.add(pan);
  g.position.set(222, 170, WALL_Z + 68); g.rotation.z = Math.PI / 2;
  g.scale.setScalar(0.92);
  g.traverse((o) => { if (o.isMesh) o.userData.cast = false; });
  root.add(g);
  // a rail it hangs from
  const rail = new THREE.Mesh(tubeGeom([V3(130, 423, WALL_Z + 16), V3(350, 423, WALL_Z + 16)], () => 5, 12), brass);
  root.add(rail);
}

function ceramicMaterial(base, rim, speck = 0.35, band = null) {
  return makeMaterial({
    name: 'ceramic', side: THREE.DoubleSide,
    uniforms: { uA: { value: C3(base) }, uB: { value: C3(rim) }, uC: { value: C3(band || base) } },
    fragmentPars: 'uniform vec3 uA, uB, uC;',
    surface: `
      float f = fbm(vObj*0.03);
      vec3 c = mix(uA, uA*0.55, smoothstep(0.45,0.75,f));
      float drip = smoothstep(0.55, 0.62, fbm(vObj*vec3(0.06,0.012,0.06)) + (vUv.y-0.62));
      c = mix(c, uB, drip);
      ${band ? 'c = mix(c, uC, smoothstep(0.012,0.0,abs(vUv.y-0.40)-0.03));' : ''}
      vec3 v = voronoi3(vObj*0.35);
      c *= 1.0 - ${speck.toFixed(2)}*smoothstep(0.2,0.06,v.x)*step(0.6,v.z);
      s.albedo = c; s.rough = 0.5; s.coat = 1.0; s.coatRough = 0.04;
      s.coatN = bumpNormal(s.Ng, vWPos, fbm(vObj*0.06)*0.8, 1.0);
      s.N = s.coatN;
    `,
  });
}

function buildJug(root) {
  const g = new THREE.Group();
  const body = latheGeom([[0, 0], [40, 0], [46, 4], [58, 30], [64, 62], [58, 98], [44, 122], [36, 138], [38, 156], [45, 170], [42, 172], [34, 158], [32, 140], [40, 120], [53, 96], [58, 62], [53, 32], [38, 8], [0, 7]], 80);
  const cer = ceramicMaterial('#1f63b8', '#f2ead8', 0.25, '#f2ead8');
  g.add(new THREE.Mesh(body, cer));
  const h = new THREE.CatmullRomCurve3([V3(40, 154, 0), V3(78, 146, 0), V3(88, 108, 0), V3(74, 78, 0), V3(56, 66, 0)]);
  g.add(new THREE.Mesh(tubeGeom(h.getPoints(40), () => 7.5, 12), cer));
  // herbs: basil and rosemary
  const r = rng(404);
  const leaves = [], needles = [];
  const stemMat = pbr({ color: '#5c7f22', rough: 0.7, trans: 0.3 });
  for (let i = 0; i < 17; i++) {
    const a = r.range(0, TAU), lean = r.range(0.15, 0.62), len = r.range(110, 215);
    const base = V3(Math.cos(a) * 12, 120, Math.sin(a) * 12);
    const dir = V3(Math.cos(a) * lean, 1, Math.sin(a) * lean).normalize();
    const mid = base.clone().addScaledVector(dir, len * 0.55);
    const tip = base.clone().addScaledVector(dir, len); tip.x += Math.cos(a) * len * 0.18; tip.z += Math.sin(a) * len * 0.18;
    const c = new THREE.CatmullRomCurve3([base, mid, tip]);
    const pts = c.getPoints(14);
    g.add(new THREE.Mesh(tubeGeom(pts, (t) => 2.2 - 1.4 * t, 6), stemMat));
    const rosemary = i % 3 === 0;
    for (let k = rosemary ? 4 : 6; k < 15; k++) {
      const t = k / 14, p = c.getPoint(t);
      if (rosemary) {
        for (let j = 0; j < 9; j++) {
          const d = V3(r.range(-1, 1), r.range(-0.1, 0.9), r.range(-1, 1)).normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), d);
          needles.push({ p: p.clone().addScaledVector(d, 1), q, s: r.range(0.8, 1.2), tint: C3('#3f6b34').multiplyScalar(r.range(0.8, 1.4)), ph: r.range(0, TAU) });
        }
      } else {
        for (let j = 0; j < 2; j++) {
          const az = k * 1.57 + j * Math.PI + r.range(-0.4, 0.4);
          const d = V3(Math.cos(az), r.range(0.1, 0.6), Math.sin(az)).normalize();
          const q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), d).multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), r.range(-0.5, 0.5)));
          leaves.push({ p: p.clone(), q, s: r.range(0.55, 1.15) * (1.1 - t * 0.45), tint: r.pick([C3('#4f9e1f'), C3('#6dbb22'), C3('#3c8a1c')]).clone().multiplyScalar(r.range(0.85, 1.2)), ph: r.range(0, TAU) });
        }
      }
    }
  }
  const attrs = { itint: [3, (it) => [it.tint.r, it.tint.g, it.tint.b]], iph: [1, (it) => it.ph] };
  const lm = foliageMaterial({ sway: 0.015, freq: 1.7, trans: 0.85 });
  g.add(instanced(leafGeom(34, 23, 0.3, 0.2, 8, 6), lm, leaves, { attrs }));
  g.add(instanced(leafGeom(16, 3.2, 0.3, 0.05, 3, 2), lm, needles, { attrs }));
  g.position.set(-196, COUNTER_Y, -366);
  g.rotation.y = 0.5;
  root.add(g);
}

function clothMaterial() {
  return makeMaterial({
    name: 'linen', side: THREE.DoubleSide,
    surface: `
      vec2 q = vUv*vec2(260.0, 320.0);
      float wx = sin(q.x*3.14159*1.1)*0.5+0.5, wy = sin(q.y*3.14159*1.1)*0.5+0.5;
      float chk = step(0.5, fract((floor(q.x*0.55)+floor(q.y*0.55))*0.5));
      float weave = mix(wx, wy, chk);
      float slub = vnoise(vec3(q.x*0.9, q.y*0.07, 0.0))*0.5 + vnoise(vec3(q.x*0.07, q.y*0.9, 3.0))*0.5;
      vec3 c = vec3(0.80,0.72,0.58);
      float u = vUv.x*260.0;
      float st = smoothstep(1.0,0.0,abs(u-38.0)-9.0) + smoothstep(1.0,0.0,abs(u-58.0)-2.5) + smoothstep(1.0,0.0,abs(u-204.0)-2.5) + smoothstep(1.0,0.0,abs(u-224.0)-9.0);
      c = mix(c, vec3(0.012,0.17,0.30), clamp(st,0.0,1.0));
      c *= 0.72 + 0.4*weave + 0.2*(slub-0.5);
      s.albedo = c; s.rough = 0.85; s.sheen = 0.35;
      s.N = bumpNormal(s.Ng, vWPos, weave*0.45 + slub*0.25, 1.0);
      s.wrap = 0.2;
    `,
  });
}

function clothMesh(w, d, folds, seed) {
  const r = rng(seed);
  const g = gridSurface(150, 180, (u, v) => {
    const x = (u - 0.5) * w, z = (v - 0.5) * d;
    let y = 1.2;
    for (const f of folds) {
      const dist = (x - f[0]) * Math.cos(f[2]) + (z - f[1]) * Math.sin(f[2]);
      const along = -(x - f[0]) * Math.sin(f[2]) + (z - f[1]) * Math.cos(f[2]);
      y += f[3] * Math.exp(-sq1(dist / f[4])) * Math.exp(-sq1(along / f[5])) * (1 + 0.25 * noise2(along * 0.04, f[0]));
    }
    y += fbm2(x * 0.018 + seed, z * 0.018, 3) * 7 + 3;
    const wob = 7 * noise2(v * 7, seed) * (Math.abs(u - 0.5) > 0.49 ? 1 : 0);
    return V3(x + wob, y, z + fbm2(x * 0.01, z * 0.01, 2) * 10);
  }, { flip: true });
  return g;
}
const sq1 = (x) => x * x;

function buildCloth(root) {
  const g = clothMesh(240, 300, [[-30, 20, 0.35, 20, 16, 90], [40, -40, -0.5, 14, 12, 60], [10, 90, 1.5, 10, 14, 80]], 12);
  const m = new THREE.Mesh(g, clothMaterial());
  m.position.set(-350, COUNTER_Y, 105); m.rotation.y = 0.22;
  root.add(m);
}

const BOWL = { x: -322, z: -108, s: 0.75, floor: COUNTER_Y + 13 };
function buildBowl(root) {
  const body = latheGeom([[0, 2], [58, 0], [62, 6], [60, 12], [88, 24], [116, 50], [134, 84], [137, 88], [133, 91], [128, 86], [110, 55], [84, 31], [50, 20], [0, 17]], 110);
  const m = new THREE.Mesh(body, ceramicMaterial('#d8492b', '#f6e6c4', 0.4));
  m.position.set(BOWL.x, COUNTER_Y, BOWL.z);
  m.scale.setScalar(BOWL.s);
  root.add(m);
}

function buildKitchen(scene) {
  const root = new THREE.Group();
  // board
  const boardMat = woodMaterial('#cf8f42', '#a35a1e', '#56250b', 74, true);
  const bw = BOARD.x1 - BOARD.x0, bd = BOARD.z1 - BOARD.z0;
  const board = new THREE.Mesh(roundedBox(bw, BOARD.h, bd, 9, 5), boardMat);
  board.position.set((BOARD.x0 + BOARD.x1) / 2, -BOARD.h / 2, (BOARD.z0 + BOARD.z1) / 2);
  root.add(board);
  // counter
  const counter = new THREE.Mesh(roundedBox(2000, 60, 960, 8, 4), stoneCounterMaterial());
  counter.position.set(0, COUNTER_Y - 30, WALL_Z + 480);
  root.add(counter);
  // floor far below, so nothing is ever empty
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), woodMaterial('#c98a4a', '#9b5a26', '#4e2810', 130, false));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -940; floor.userData.cast = false;
  root.add(floor);
  buildWall(root);
  buildOutdoors(root);
  buildPan(root);
  buildJug(root);
  buildCloth(root);
  buildBowl(root);
  scene.add(root);
  // the sun enters from beside the window: the wall and its frame must not stripe the whole board
  root.updateMatrixWorld(true);
  const bb = new THREE.Box3();
  root.traverse((o) => { if (o.isMesh && bb.setFromObject(o).max.z < WALL_Z + 45) o.userData.cast = false; });
  return root;
}
