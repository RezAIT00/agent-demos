/* ================================ water systems ============================== */
const FOGU = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
const uPh = { value: 0 };
onTime(t => { uPh.value = ph(t); });
const GLSLH = `
float hsh(vec2 p){ p = fract(p*vec2(443.897,441.423)); p += dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
`;
const waterMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: true,
  uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh, uSun: { value: SUN_DIR } }),
  vertexShader: `
    attribute vec4 aW; varying vec4 vW; varying vec3 vWorld;
    #include <fog_pars_vertex>
    void main(){ vW = aW; vec4 wp = modelMatrix * vec4(position,1.); vWorld = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: GLSLH + `
    uniform float uPh; uniform vec3 uSun; varying vec4 vW; varying vec3 vWorld;
    #include <fog_pars_fragment>
    void main(){
      float T = uPh * 6.2831853;
      float depth = vW.y, kind = vW.z, s = vW.x;
      vec2 cell = floor(vWorld.xz * 1.6);
      float n = hsh(cell);
      vec3 shallow = vec3(0.16, 0.86, 0.80), deep = vec3(0.02, 0.38, 0.66);
      vec3 col = mix(shallow, deep, smoothstep(0.4, 3.4, depth));
      if (kind > 0.5) col = mix(vec3(0.30,0.95,0.86), vec3(0.03,0.50,0.78), smoothstep(0.3, 3.2, depth));
      // flowing light waves
      float f1 = sin(s * 1.05 - T * 4.0 + sin(vWorld.x * 0.8 + T) * 1.4 + n * 1.2);
      float f2 = sin(s * 2.1 - T * 8.0 + vWorld.z * 1.3 + n * 3.0);
      float L = mix(f1 * 0.6 + f2 * 0.4, sin(vWorld.x * 0.9 + T * 2.0 + n * 4.0) * 0.5 + sin(vWorld.z * 1.1 - T * 3.0 + n * 5.0) * 0.5, step(0.5, kind));
      float lines = smoothstep(0.62, 0.95, L);
      col += vec3(0.55, 0.9, 0.95) * lines * 0.42;
      // blocky glints
      float tw = pow(max(sin(T * 2.0 + n * 6.2831853 * 3.0), 0.), 12.0) * step(0.86, n);
      col += vec3(1.8, 1.6, 1.2) * tw * 1.6;
      // foam on shallow edges
      float foam = smoothstep(1.15, 0.45, depth) * (0.35 + 0.65 * step(0.45, hsh(cell + floor(T * 0.0))));
      col = mix(col, vec3(0.92, 1.0, 1.0), foam * 0.55);
      float alpha = mix(0.62, 0.93, smoothstep(0.3, 2.5, depth));
      gl_FragColor = vec4(col, alpha);
    #include <fog_fragment>
    }`
});
function buildWaterMesh() {
  const P = [], A = [], IDX = []; let n = 0;
  const nodeY = (gx, gz, fb) => { const k = nidx(gx, gz); return RV.id[k] >= 0 && RV.d[k] <= RV.w[k] / 2 + 6 ? RV.y[k] : fb; };
  for (let gz = 0; gz < GZ; gz++) for (let gx = 0; gx < GX; gx++) {
    const i = ci(gx, gz), top = HT[i]; if (top < -900) continue;
    const x = gx - OX + 0.5, z = gz - OZ + 0.5;
    let isRiver = SURF[i] === S.WATER, isLagoon = false;
    if (!isRiver && lagoonMask(x, z) && top < LAGOON_Y - 0.1 && SURF[i] === S.SAND) isLagoon = true;
    if (!isRiver && !isLagoon) continue;
    const ks = [nidx(gx, gz), nidx(gx + 1, gz), nidx(gx + 1, gz + 1), nidx(gx, gz + 1)];
    let wl, s = 0;
    if (isRiver) {
      let sy = 0, sn = 0, ss = 0; for (const k of ks) if (RV.id[k] >= 0) { sy += RV.y[k]; sn++; ss += RV.s[k]; }
      const base = sn ? sy / sn : 1; s = sn ? ss / sn : 0; wl = [0, 1, 2, 3].map(c => { const k = ks[c]; return RV.id[k] >= 0 ? RV.y[k] : base; });
      const depth = Math.max(0.2, base - top);
      for (let c = 0; c < 4; c++) {
        const ox = c === 1 || c === 2 ? 1 : 0, oz = c >= 2 ? 1 : 0;
        P.push(gx - OX + ox, wl[c], gz - OZ + oz); A.push(isRiver ? RV.s[ks[c]] : 0, depth, 0, 0);
      }
    } else {
      const depth = Math.max(0.2, LAGOON_Y - top);
      for (let c = 0; c < 4; c++) { const ox = c === 1 || c === 2 ? 1 : 0, oz = c >= 2 ? 1 : 0; P.push(gx - OX + ox, LAGOON_Y, gz - OZ + oz); A.push(0, depth, 1, 0); }
    }
    IDX.push(n, n + 3, n + 2, n, n + 2, n + 1); n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(IDX);
  const m = new THREE.Mesh(g, waterMat); m.renderOrder = 3; m.frustumCulled = false; world.add(m);
  return m;
}

/* ---------------------------------------------------------------- falls */
const fallMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  uniforms: Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), { uPh, uWid: { value: 5 } }),
  vertexShader: `
    attribute vec4 aF; varying vec4 vF; varying vec3 vWorld;
    #include <fog_pars_vertex>
    void main(){ vF = aF; vec4 wp = modelMatrix * vec4(position,1.); vWorld = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: GLSLH + `
    uniform float uPh; varying vec4 vF; varying vec3 vWorld;
    #include <fog_pars_fragment>
    void main(){
      float u = vF.x, d = vF.y, wid = vF.z;
      float c = floor(u * wid * 0.9);
      float k = 14.0 + 6.0 * floor(hsh(vec2(c, 3.0)) * 3.0);
      float yy = d * 0.8 - uPh * k;
      float r = floor(yy);
      float rm = mod(r, k);
      float v = hsh(vec2(c, rm));
      float v2 = hsh(vec2(c * 1.7, rm * 0.5 + 9.0));
      vec3 col = mix(vec3(0.62, 0.95, 0.96), vec3(1.0), smoothstep(0.35, 0.9, v));
      col = mix(col, vec3(0.30, 0.82, 0.90), smoothstep(0.55, 0.0, v2) * 0.55);
      col += vec3(1.0, 0.95, 0.85) * smoothstep(0.92, 1.0, v) * 0.7;
      float edge = smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.90, u);
      float jag = step(hsh(vec2(c, rm + 31.0)) * 0.9, 0.2 + edge);
      float fade = 1.0 - smoothstep(vF.w * 0.55, vF.w, d);
      float a = 0.86 * fade * edge * (0.75 + 0.25 * v) * jag;
      gl_FragColor = vec4(col, a);
    #include <fog_fragment>
    }`
});
function makeFall(f) {
  /* ribbon along a drop curve. f: {x,y,z,dx,dz,w,len} */
  const rows = 80, P = [], A = [], IDX = [];
  const px = -f.dz, pz = f.dx;
  for (let r = 0; r <= rows; r++) {
    const d = f.len * r / rows;
    const out = (f.out ?? 3.6) * (1 - Math.exp(-d / 7)), w = f.w * (1 + 0.28 * d / f.len);
    for (let c = 0; c <= 8; c++) {
      const u = c / 8, off = (u - 0.5) * w;
      P.push(f.x + f.dx * out + px * off, f.y - d + 0.0, f.z + f.dz * out + pz * off);
      A.push(u, d, w, f.len);
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < 8; c++) { const a = r * 9 + c, b = a + 1, c2 = a + 9, d2 = c2 + 1; IDX.push(a, c2, b, b, c2, d2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(IDX);
  const m = new THREE.Mesh(g, fallMat); m.renderOrder = 4; m.frustumCulled = false; world.add(m);
  return m;
}
/* soft round particles (mist, sparkles, dust) */
class Soft {
  constructor(n, o = {}) {
    this.n = n;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.col = new Float32Array(n * 3).fill(1);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false,
      uniforms: { uScale: SOFT_SCALE, uHard: { value: o.hard ?? 0 } },
      vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 aCol; varying float vA; varying vec3 vC; uniform float uScale;
        void main(){ vA = aAlpha; vC = aCol; vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * uScale / max(-mv.z, 1.0), 0.0, 900.0); }`,
      fragmentShader: `varying float vA; varying vec3 vC; uniform float uHard;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = mix(smoothstep(1.0, 0.0, d), step(d, 1.0), uHard); if (a <= 0.003) discard; gl_FragColor = vec4(vC, a * vA); }`
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = o.order ?? 6; world.add(this.pts);
  }
  set(i, x, y, z, size, alpha, r, g, b) {
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.size[i] = size; this.alpha[i] = alpha;
    if (r !== undefined) { this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b; }
  }
  upload() { const a = this.geo.attributes; a.position.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = a.aCol.needsUpdate = true; }
}
const SOFT_SCALE = { value: 1000 };
onTime(() => { SOFT_SCALE.value = OUT_H * SS / (2 * Math.tan(camera.fov * DEG / 2)); });

const FALLS = [];
function findLip(x, z, dx, dz) {
  let px = x, pz = z, last = null;
  for (let k = 0; k < 120; k++) { if (isLand(px, pz)) last = [px, pz]; else if (last) break; px += dx * 0.5; pz += dz * 0.5; }
  return last;
}
function setupFalls() {
  /* ends of river branches that leave the island */
  for (const r of riverPaths) {
    if (!r.fall) continue;
    const p = r.path; let li = -1;
    for (let i = 0; i < p.length; i++) { if (isLand(p[i].x, p[i].z)) li = i; else if (li >= 0) break; }
    if (li < 0 || li > p.length - 3) continue;
    const a = p[Math.max(0, li - 6)], b = p[li]; const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    FALLS.push({ x: b.x, z: b.z, y: b.yw, dx: (b.x - a.x) / tl, dz: (b.z - a.z) / tl, w: r.fall.w, len: r.fall.len, name: r.name });
  }
  for (const n of NOTCHES) {
    const lip = findLip(n.x, n.z, 0, 1); if (!lip) continue;
    FALLS.push({ x: lip[0], z: lip[1] + 0.5, y: LAGOON_Y, dx: 0, dz: 1, w: n.w, len: n.len, name: 'notch' });
  }
  for (const f of FALLS) {
    f.mesh = makeFall(f);
    /* mist emitter */
    f.mist = new Soft(46, { order: 7 });
  }
}
const NOTCHES = [{ x: -31, z: 36, w: 3, len: 52 }, { x: 5, z: 36, w: 2.6, len: 46 }, { x: 40, z: 36, w: 3, len: 50 }];
onTime(t => {
  for (const f of FALLS) {
    const m = f.mist, n = m.n;
    for (let i = 0; i < n; i++) {
      const p = fract(i / n * 3.0 + ph(t) * 1.0 + hash2(i, 5) * 0.1 * 0), a = hash2(i, 77) * TAU, rad = (0.4 + hash2(i, 3) * 1.6) * (f.w * 0.5 + 2);
      const rise = Math.sin(p * Math.PI);
      const o3 = f.out ?? 3.6, x = f.x + f.dx * o3 + Math.cos(a) * rad * (0.5 + p), z = f.z + f.dz * o3 + Math.sin(a) * rad * (0.5 + p);
      const y = f.y - f.len * (0.82 + 0.2 * p) + p * (f.small ? 2 : 9) - 2;
      const k0 = f.small ? 0.22 : 0.62; m.set(i, x, y, z, (10 + 18 * p) * k0, 0.13 * rise * (0.6 + 0.4 * hash2(i, 9)), 1, 0.98, 0.96);
    }
    m.upload();
  }
});
