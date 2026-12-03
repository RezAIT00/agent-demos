// ───────────────────────── river, lagoon and waterfalls ─────────────────────────
const UPFALL = { x: -171, z: -47 };

function buildWaterSurface() {
  const pos = [], nor = [], info = [], idx = [];
  const casc = [];
  // distance along the river system for each water column (for flow streaks)
  const lens = RIVER_LINES.map((r) => {
    const a = [0];
    for (let i = 1; i < r.pts.length; i++) a.push(a[i - 1] + Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]));
    return a;
  });
  const mainLen = lens[0][lens[0].length - 1];
  const flowAt = (x, z) => {
    let best = { m: 1e9, s: 0 };
    RIVER_LINES.forEach((r, ri) => {
      const p = polyline(x, z, r.pts);
      const m = p.d - r.w;
      if (m < best.m) {
        const base = ri > 0 && ri < 5 && ri !== 0 ? mainLen : 0;
        const seg = lens[ri];
        best = { m, s: base + lerp(seg[p.i], seg[p.i + 1], p.t) };
      }
    });
    return best.m < 1.5 ? best.s : -1;
  };
  let n = 0;
  for (let k = 0; k < D; k++)
    for (let i = 0; i < W; i++) {
      const q = i + W * k;
      if (WL[q] === -999 || H[q] === -999) continue;
      const x = BX0 + i, z = BZ0 + k;
      const lv = WL[q];
      const y = lv - 0.28;
      const depth = lv - H[q];
      let shore = 0;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const j = ci(x + ax, z + az);
        if (j >= 0 && H[j] > -999 && WL[j] === -999 && H[j] >= lv) shore = 1;
      }
      const s = flowAt(x + 0.5, z + 0.5);
      const lag = pointInPoly(x + 0.5, z + 0.5, LAGOON) ? 1 : 0;
      for (const [ax, az] of [[0, 0], [0, 1], [1, 1], [1, 0]]) {
        pos.push(x + ax, y, z + az); nor.push(0, 1, 0);
        info.push(s, depth, shore, lag);
      }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
      // level changes inside the river and lips at the island rim
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = ci(x + ax, z + az);
        const out = j < 0 || H[j] === -999;
        const lower = !out && WL[j] !== -999 && WL[j] < lv;
        if (!out && !lower) continue;
        const y0 = out ? lv - 3.2 : WL[j] - 0.3;
        const ex = x + 0.5 + ax * 0.52, ez = z + 0.5 + az * 0.52;
        const tx = -az * 0.5, tz = ax * 0.5;
        casc.push({ a: [ex - tx, y, ez - tz], b: [ex + tx, y, ez + tz], y0 });
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('winfo', new THREE.Float32BufferAttribute(info, 4));
  g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.05, transparent: true, envMapIntensity: 0.9 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.phase = U.phase;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 winfo; varying vec4 vInfo; varying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = winfo; vWp = (modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float phase; varying vec4 vInfo; varying vec3 vWp;
        float wh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        vec2 waveGrad(vec2 p){
          float t = phase*6.28318;
          vec2 g = vec2(0.0);
          vec2 d; float f;
          d=vec2(0.83,0.56);  f=0.85; g += d*f*cos(dot(p,d)*f + t*9.0)*0.085;
          d=vec2(-0.45,0.89); f=1.37; g += d*f*cos(dot(p,d)*f + t*13.0)*0.050;
          d=vec2(0.12,-0.99); f=2.3;  g += d*f*cos(dot(p,d)*f + t*19.0)*0.028;
          d=vec2(-0.93,-0.37); f=0.42; g += d*f*cos(dot(p,d)*f + t*5.0)*0.11;
          return g;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float s = vInfo.x, depth = vInfo.y, shore = vInfo.z, lag = vInfo.w;
        float dk = clamp((depth-1.0)/mix(3.6, 2.8, lag), 0.0, 1.0);
        vec3 shallow = mix(vec3(0.045,0.52,0.50), vec3(0.045,0.66,0.56), lag);
        vec3 deep = mix(vec3(0.008,0.18,0.36), vec3(0.004,0.24,0.52), lag);
        vec3 wc = mix(shallow, deep, dk);
        float t = phase*6.28318;
        vec2 cell = floor(vWp.xz*1.6);
        float foam = 0.0;
        if (s >= 0.0) {
          float lane = wh(floor(vec2(cell.x*0.5, cell.y*0.5)));
          float st = sin(6.28318*(s/9.0 - phase*14.0) + lane*6.28318);
          foam += smoothstep(0.86, 1.0, st)*step(0.45, wh(cell+3.0))*0.5;
        }
        float lap = sin(t*8.0 + wh(floor(vWp.xz*0.35))*6.28318 + (vWp.x+vWp.z)*0.55);
        foam += shore*smoothstep(0.15,0.95,lap)*0.75 + shore*0.14;
        float spark = step(0.988, wh(cell)) * pow(max(0.0, sin(t*11.0 + wh(cell+9.0)*6.28318)), 6.0);
        diffuseColor.rgb = mix(wc, vec3(0.82,0.97,0.95), clamp(foam,0.0,1.0));
        diffuseColor.a = mix(mix(0.76, 0.86, lag), 0.96, dk) + foam*0.2;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 wg = waveGrad(vWp.xz);
        normal = normalize((viewMatrix*vec4(normalize(vec3(-wg.x, 1.0, -wg.y)), 0.0)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb*0.07 + vec3(1.0,0.95,0.8)*spark*2.6;`);
  };
  mat.customProgramCacheKey = () => 'water';
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  SCENE.add(mesh);

  // cascade faces
  if (casc.length) {
    const p = [], uv = [], id = [];
    casc.forEach((c, i) => {
      const hgt = c.a[1] - c.y0;
      p.push(...c.a, ...c.b, c.b[0], c.y0, c.b[2], c.a[0], c.y0, c.a[2]);
      const u0 = fract((c.a[0] + c.a[2]) * 0.13);
      uv.push(u0, 0, u0 + 0.13, 0, u0 + 0.13, hgt, u0, hgt);
      const o = i * 4; id.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cg.setIndex(id);
    const m = new THREE.Mesh(cg, fallMaterial({ drop: 6, alpha: 0.88, bright: 1.0, edge: 0, cells: 18 }));
    m.renderOrder = 2;
    SCENE.add(m);
  }
}

// falling-water ribbon shader; uv.x across, uv.y = distance along the fall (world units)
function fallMaterial({ drop = 40, alpha = 0.85, bright = 1, edge = 1, cells = 9, rise = false }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { phase: U.phase, drop: { value: drop }, alpha: { value: alpha }, bright: { value: bright }, edge: { value: edge }, cells: { value: cells } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float phase,drop,alpha,bright,edge,cells; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*45758.5453); }
      float tn(vec2 p, float per){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        float y0=mod(i.y,per), y1=mod(i.y+1.0,per);
        return mix(mix(h(vec2(i.x,y0)),h(vec2(i.x+1.0,y0)),f.x), mix(h(vec2(i.x,y1)),h(vec2(i.x+1.0,y1)),f.x), f.y);
      }
      void main(){
        float v = vUv.y;
        float fl = ${rise ? 'v*0.33 + phase*48.0' : 'v*0.30 - phase*64.0'};
        float a = tn(vec2(vUv.x*cells, fl), 16.0);
        float b = tn(vec2(vUv.x*cells*2.3+7.0, fl*2.0), 32.0);
        float st = smoothstep(0.30,0.90, a*0.62 + b*0.48);
        float s = clamp(v/drop, 0.0, 1.0);
        float e = mix(1.0, smoothstep(0.0,0.2,vUv.x)*smoothstep(1.0,0.8,vUv.x), edge);
        float fade = ${rise ? 'smoothstep(0.0,0.03,s)*(1.0-smoothstep(0.86,1.0,s))' : '1.0 - smoothstep(0.55,1.0,s)'};
        vec3 c = mix(vec3(0.02,0.38,0.62), vec3(0.74,0.93,1.0), clamp(st*0.95 + (1.0-e)*0.35 + s*0.25, 0.0, 1.0));
        float al = alpha*e*fade*(0.55 + 0.55*st);
        gl_FragColor = vec4(c*bright*1.05, clamp(al,0.0,1.0));
      }`,
  });
}

function ribbonSurface(pathFn, widthFn, sideFn, nAlong = 48, nAcross = 8) {
  const pos = [], uv = [], idx = [];
  let len = 0;
  const prev = v3(), p = v3(), side = v3();
  pathFn(0, prev);
  for (let i = 0; i <= nAlong; i++) {
    const s = i / nAlong;
    pathFn(s, p);
    len += p.distanceTo(prev); prev.copy(p);
    sideFn(s, side);
    for (let j = 0; j <= nAcross; j++) {
      const a = j / nAcross - 0.5;
      pos.push(p.x + side.x * a * widthFn(s), p.y + side.y * a * widthFn(s), p.z + side.z * a * widthFn(s));
      uv.push(j / nAcross, len);
    }
  }
  const R = nAcross + 1;
  for (let i = 0; i < nAlong; i++) for (let j = 0; j < nAcross; j++) {
    const a = i * R + j;
    idx.push(a, a + R, a + 1, a + 1, a + R, a + R + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return { geo: g, len };
}

function buildWaterfalls() {
  const falls = [];
  // river mouths: cluster water columns that touch the void
  const lips = [];
  for (let k = 1; k < D - 1; k++)
    for (let i = 1; i < W - 1; i++) {
      const q = i + W * k;
      if (WL[q] === -999 || H[q] === -999) continue;
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (H[q + ax + W * az] !== -999) continue;
        lips.push({ x: BX0 + i + 0.5 + ax * 0.5, z: BZ0 + k + 0.5 + az * 0.5, nx: ax, nz: az, y: WL[q] - 0.3 });
      }
    }
  const clusters = [];
  for (const l of lips) {
    let c = clusters.find((c) => c.items.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < 2.6));
    if (!c) clusters.push((c = { items: [] }));
    c.items.push(l);
  }
  for (const c of clusters) {
    if (c.items.length < 3) continue;
    const m = c.items.reduce((a, l) => ({ x: a.x + l.x, z: a.z + l.z, nx: a.nx + l.nx, nz: a.nz + l.nz, y: Math.min(a.y, l.y) }), { x: 0, z: 0, nx: 0, nz: 0, y: 1e9 });
    const n = c.items.length;
    m.x /= n; m.z /= n;
    if (Math.hypot(m.x - UPFALL.x, m.z - UPFALL.z) < 16) continue;
    const nl = Math.hypot(m.nx, m.nz) || 1;
    m.nx /= nl; m.nz /= nl;
    let wmin = 1e9, wmax = -1e9, front = -1e9;
    for (const l of c.items) {
      const t = (l.x - m.x) * -m.nz + (l.z - m.z) * m.nx;
      wmin = Math.min(wmin, t); wmax = Math.max(wmax, t);
      front = Math.max(front, (l.x - m.x) * m.nx + (l.z - m.z) * m.nz);
    }
    const width = clamp(wmax - wmin + 1, 3, 13);
    falls.push({ from: v3(m.x + m.nx * (front + 0.1), m.y, m.z + m.nz * (front + 0.1)), out: v3(m.nx, 0, m.nz), width, drop: 34 + width * 2.4, big: width > 5 });
  }
  // springs gushing from the strata
  for (const [x, y, w] of [[-118, -9, 3.4], [116, -11, 3.0], [-12, -22, 2.4]]) {
    const z = frontZ(x, y);
    if (z === null) continue;
    for (let a = -3; a <= 2; a++) for (let b = -2; b <= 1; b++) { G.set(x + a, y + b, z - 1, 0); G.set(x + a, y + b, z - 2, col('#243247')); }
    for (let a = -4; a <= 3; a++) G.set(x + a, y - 3, z, TC.moss[(a + 9) % 3]);
    falls.push({ from: v3(x, y - 1.4, z - 0.6), out: v3(0, 0, 1), width: w, drop: 30 + w * 2, big: false });
  }
  // the right-hand headland spring
  {
    const h = cliffHit(0.0, -8);
    let best = null;
    for (let u = 0; u < 1; u += 0.004) {
      const c = COAST.at(u);
      if (c.x > 170 && c.z > -30 && c.z < 0 && (!best || c.x > best.x)) best = { ...c, u };
    }
    if (best) {
      const hit = cliffHit(best.u, -6) || h;
      if (hit) falls.push({ from: v3(hit.x + 0.5 + hit.nx * 1.2, hit.y, hit.z + 0.5 + hit.nz * 1.2), out: v3(hit.nx, 0, hit.nz), width: 3.2, drop: 34, big: false });
    }
  }
  return falls;
}

const FALLS = [];
function buildFalls(list) {
  const r = mulberry32(5);
  const mistM = new THREE.MeshLambertMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0.38, depthWrite: false, emissive: 0x6f9cc0, emissiveIntensity: 0.4 });
  const dropMat = new THREE.MeshLambertMaterial({ color: 0xe8fbff, emissive: 0x5fb8cc, emissiveIntensity: 0.6 });
  const mist = [], drops = [];
  const addFall = (f, { mistN, dropN, scale = 1 }) => {
    const out = f.out, side = v3(-out.z, 0, out.x);
    const reach = Math.max(2.6, Math.min(9, f.drop * 0.16));
    const path = (s, p) => p.copy(f.from).addScaledVector(out, reach * Math.pow(s, 0.55)).setY(f.from.y - f.drop * Math.pow(s, 1.65) + 0.25 * (1 - s));
    for (const [off, wk, al] of [[0, 1, 0.9], [0.7, 0.62, 0.7]]) {
      const { geo, len } = ribbonSurface(path, (s) => f.width * wk * (1 + s * 0.55), (s, v) => v.copy(side), 44, 8);
      const m = new THREE.Mesh(geo, fallMaterial({ drop: len, alpha: al * (f.alpha ?? 1), cells: Math.max(3, f.width * 1.2 * wk) }));
      m.position.addScaledVector(out, off);
      m.renderOrder = 2;
      SCENE.add(m);
    }
    const foot = v3(); path(0.8, foot);
    for (let i = 0; i < dropN; i++) drops.push({ f, path, side, u: r(), lat: r.range(-0.55, 0.55), s: r.range(0.2, 0.55) * scale, k: r.int(6, 9) });
    for (let i = 0; i < mistN; i++) mist.push({ x: foot.x, y: foot.y, z: foot.z, a: r.range(0, TAU), rr: r.range(0, f.width * 0.8), u: r(), s: r.range(0.9, 2.1) * scale, k: r.int(2, 4) });
    if (mistN > 20) {
      for (let k = 0; k < 3; k++) {
        const h = halo('#cfeaff', 0.6, f.width * 2.4, 0.24);
        h.material.blending = THREE.NormalBlending;
        h.position.set(foot.x + side.x * (k - 1) * f.width * 0.5, foot.y - 1 + (k % 2) * 2, foot.z + side.z * (k - 1) * f.width * 0.5 + 1);
      }
    }
    // foam at the lip
    for (let i = 0; i < f.width * 2; i++) {
      const q = f.from.clone().addScaledVector(side, r.range(-0.5, 0.5) * f.width).addScaledVector(out, r.range(-0.6, 0.4));
      mist.push({ x: q.x, y: q.y + 0.1, z: q.z, a: r.range(0, TAU), rr: 0.4, u: r(), s: r.range(0.3, 0.65), k: r.int(8, 12), lip: true });
    }
  };
  for (const f of list) { addFall(f, { mistN: f.big ? 90 : 44, dropN: Math.round(f.width * 12), scale: f.big ? 1.25 : 1 }); FALLS.push(f); }
  for (const f of ARC_FALLS) {
    f.alpha = 0.85;
    addFall({ ...f, from: f.from, drop: Math.max(4, f.drop), width: f.width, alpha: 0.8 }, { mistN: 10, dropN: 10, scale: 0.55 });
  }
  const mi = instancedCubes(mist.length, 1, mistM, { color: false });
  const di = instancedCubes(drops.length, 1, dropMat, { color: false });
  mi.renderOrder = 4;
  const p3 = v3();
  animate((t, p) => {
    mist.forEach((m, i) => {
      const u = fract(p * m.k + m.u);
      const sc = m.s * Math.sin(u * Math.PI) * (0.6 + u);
      const rr = m.rr + u * (m.lip ? 0.5 : 4.5);
      mi.setMatrixAt(i, composeM(m.x + Math.cos(m.a) * rr, m.y + (m.lip ? u * 0.8 : u * 7 - 2.5), m.z + Math.sin(m.a) * rr, m.a + u, u, 0, sc));
    });
    drops.forEach((d, i) => {
      const u = fract(p * d.k + d.u);
      d.path(u, p3);
      p3.addScaledVector(d.side, d.lat * d.f.width * (1 + u * 0.7)).addScaledVector(d.f.out, 0.9 + u * 0.8);
      di.setMatrixAt(i, composeM(p3.x, p3.y, p3.z, 0, 0, 0, d.s * (1 - u * 0.7), d.s * 2.4 * (1 - u * 0.7), d.s * (1 - u * 0.7)));
    });
    mi.instanceMatrix.needsUpdate = true; di.instanceMatrix.needsUpdate = true;
  });
}

// one waterfall that flows up: lifting off the rim in a slow spiral into a cloud
function buildUpFall() {
  const r = mulberry32(11);
  // find the rim lip nearest the chosen spot
  let lip = null;
  for (let k = 1; k < D - 1; k++) for (let i = 1; i < W - 1; i++) {
    const q = i + W * k;
    if (H[q] === -999) continue;
    if (H[q - 1] !== -999 && H[q - W] !== -999) continue;
    const x = BX0 + i, z = BZ0 + k;
    const d = Math.hypot(x - UPFALL.x, z - UPFALL.z);
    if (!lip || d < lip.d) lip = { x, z, d, y: (WL[q] !== -999 ? WL[q] : H[q]) };
  }
  const from = v3(lip.x - 0.5, lip.y, lip.z + 0.5);
  const n = v3(-0.92, 0, -0.39).normalize();
  const R0 = 10.5;
  const center = from.clone().addScaledVector(n, R0 - 1);
  const a0 = Math.atan2(from.z - center.z, from.x - center.x);
  const HUP = 62, TURNS = 2.25;
  const path = (s, p) => {
    const a = a0 + s * TAU * TURNS;
    const rr = lerp(R0, 3.2, s) * (1 + 0.1 * Math.sin(s * 9));
    return p.set(center.x + Math.cos(a) * rr, from.y + HUP * Math.pow(s, 1.18), center.z + Math.sin(a) * rr);
  };
  const tmpA = v3(), tmpB = v3();
  const sideFn = (s, v) => {
    path(Math.max(0, s - 0.004), tmpA); path(Math.min(1, s + 0.004), tmpB);
    const tan = tmpB.sub(tmpA).normalize();
    return v.set(0, 1, 0).addScaledVector(tan, -tan.y).normalize();
  };
  for (const [w, al, off] of [[7.4, 0.98, 0], [4.2, 0.92, 0.9]]) {
    const { geo, len } = ribbonSurface((s, p) => { path(s, p); p.y += off; return p; }, (s) => w * (1 - s * 0.45), sideFn, 220, 5);
    const m = new THREE.Mesh(geo, fallMaterial({ drop: len, alpha: al, rise: true, cells: 5, bright: 1.35 }));
    m.renderOrder = 2;
    SCENE.add(m);
  }
  const ND = 520;
  const di = instancedCubes(ND, 1, new THREE.MeshLambertMaterial({ color: 0x9fe8ff, emissive: 0x1593c4, emissiveIntensity: 1.1 }), { color: false });
  const ds = Array.from({ length: ND }, () => ({ u: r(), dx: r.range(-3, 3), dy: r.range(-2.6, 2.6), dz: r.range(-3, 3), s: r.range(0.45, 1.25) }));
  const pnt = v3();
  animate((t, p) => {
    ds.forEach((d, i) => {
      const u = fract(d.u + p * 2);
      path(u, pnt);
      const k = 1 - u * 0.4;
      di.setMatrixAt(i, composeM(pnt.x + d.dx * k, pnt.y + d.dy, pnt.z + d.dz * k, u * 9, u * 7, 0, d.s * smooth(0, 0.05, u) * (1 - smooth(0.9, 1, u))));
    });
    di.instanceMatrix.needsUpdate = true;
  });
  // the cloud that receives it
  path(1, pnt);
  const cloud = makeCloud(r, 11, 4.6, 7, 1.0);
  cloud.position.set(center.x, from.y + HUP + 4, center.z);
  SCENE.add(cloud);
  animate((t, p) => { cloud.position.y = from.y + HUP + 4 + 0.7 * Math.sin(TAU * p * 2); });
  reserve(from.x + 3, from.z, 6);
}

// fluffy voxel cloud as a merged mesh
const CLOUD_MAT = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xaab4ec, emissiveIntensity: 0.34, vertexColors: true });
function makeCloud(r, spread, size, puffs, voxel = 1.6) {
  const m = new VModel();
  const white = col('#fbfbff', { j: 0.015 }), shade = col('#e4e6fb', { j: 0.015 });
  for (let i = 0; i < puffs; i++) {
    const x = (i / Math.max(1, puffs - 1) - 0.5) * spread * 1.7 + r.range(-2, 2), z = r.range(-spread * 0.32, spread * 0.32);
    const mid = 1 - Math.abs(i / Math.max(1, puffs - 1) - 0.5) * 1.3;
    const rr = size * (0.5 + 0.75 * mid) * r.range(0.8, 1.15);
    m.ellipsoid(x / voxel, rr * 0.22 / voxel, z / voxel, rr / voxel, rr * 0.7 / voxel, rr * 0.85 / voxel, (a, b) => (b < 0 ? shade : white));
  }
  const g = new THREE.Group();
  for (const { geo } of meshVox(m, { scale: voxel })) g.add(new THREE.Mesh(geo, CLOUD_MAT));
  return g;
}
