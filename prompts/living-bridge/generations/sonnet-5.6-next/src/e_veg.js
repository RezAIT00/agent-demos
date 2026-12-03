// ------------------------------------------------------------------ baked leaf textures
const BAKE_FRAG = /* glsl */`
${GLSL_NOISE}
varying vec2 vUv;
uniform int uVar;
uniform int uPass;
uniform float uAspect;
vec3 voro(vec2 p){
  vec2 i = floor(p), f = fract(p); float f1 = 9.0, f2 = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); vec2 o = hash22(i + g); float d = length(g + o - f);
    if (d < f1) { f2 = f1; f1 = d; id = hash12(i + g + 7.7); } else if (d < f2) f2 = d;
  }
  return vec3(f1, f2 - f1, id);
}
void main(){
  float u = vUv.x, a = abs(vUv.y - 0.5)*2.0, side = sign(vUv.y - 0.5);
  float v = float(uVar);
  vec2 P = vec2(u*uAspect, vUv.y);
  vec2 warp = vec2(fbm2g(P*7.0 + v*3.1), fbm2g(P*7.0 + 31.7 + v)) - 0.5;
  // midrib and secondary veins sweeping toward the tip
  float wm = mix(0.040, 0.005, u);
  float mid = smoothstep(wm, wm*0.35, a + warp.y*0.012);
  float t = u - a*0.17 - a*a*0.12 + warp.x*0.022 + (side > 0.0 ? 0.043 : 0.0);
  float N = 10.0;
  float dsec = abs(fract(t*N) - 0.5)/N;
  float wsec = mix(0.0075, 0.0016, a);
  float sec = smoothstep(wsec, wsec*0.25, dsec)*smoothstep(1.0, 0.82, a);
  vec3 v1 = voro(P*vec2(34.0, 30.0) + warp*3.0);
  float ter = smoothstep(0.11, 0.02, v1.y);
  vec3 v2 = voro(P*vec2(120.0, 105.0) + warp*8.0);
  float fine = smoothstep(0.16, 0.03, v2.y);
  float vein = clamp(mid + sec*0.85 + ter*0.45 + fine*0.2, 0.0, 1.0);
  float height = mid*0.9 + sec*0.52 + ter*0.2 + fine*0.07 + (1.0 - v2.x)*0.04 + fbm2g(P*5.0 + v)*0.35;

  float n1 = fbm2g(P*3.2 + v*7.0), n2 = fbm2g(P*9.0 + v*13.0 + 5.0), n3 = fbm2g(P*26.0 - v*3.0);
  vec3 alb, veinCol; float rough, trans, holes = 0.0;
  if (uVar == 0) {          // living, deep green
    alb = mix(vec3(0.018,0.070,0.008), vec3(0.060,0.165,0.014), n1*1.35 - 0.15);
    veinCol = vec3(0.17,0.29,0.045); rough = 0.34; trans = 0.9;
  } else if (uVar == 1) {   // yellowing
    alb = mix(vec3(0.15,0.155,0.018), vec3(0.37,0.255,0.030), n1*1.5 - 0.25);
    alb = mix(alb, vec3(0.05,0.12,0.012), smoothstep(0.55, 0.72, n2));
    veinCol = vec3(0.40,0.32,0.07); rough = 0.33; trans = 0.65;
    holes = smoothstep(0.735, 0.750, fbm2g(P*6.0 + 41.0));
  } else if (uVar == 2) {   // dead brown
    alb = mix(vec3(0.060,0.026,0.010), vec3(0.205,0.100,0.033), n1*1.6 - 0.3);
    alb = mix(alb, vec3(0.29,0.19,0.085), smoothstep(0.56, 0.80, n2)*0.75);
    veinCol = vec3(0.27,0.155,0.062); rough = 0.40; trans = 0.35;
    holes = smoothstep(0.715, 0.730, fbm2g(P*7.5 + 11.0));
  } else if (uVar == 3) {   // fallen, russet and tan
    alb = mix(vec3(0.20,0.055,0.010), vec3(0.42,0.185,0.032), n1*1.6 - 0.3);
    alb = mix(alb, vec3(0.34,0.26,0.12), smoothstep(0.55, 0.78, n2)*0.6);
    veinCol = vec3(0.50,0.28,0.080); rough = 0.36; trans = 0.45;
    holes = smoothstep(0.725, 0.740, fbm2g(P*5.0 + 71.0));
  } else {                  // the two bridge leaves: fresh, waxy
    alb = mix(vec3(0.022,0.082,0.007), vec3(0.072,0.190,0.015), n1*1.4 - 0.2);
    alb *= 0.85 + 0.3*v1.z;
    veinCol = vec3(0.20,0.33,0.050); rough = 0.31; trans = 1.0;
  }
  alb *= 0.82 + 0.36*n3;
  alb = mix(alb, veinCol, clamp(mid*0.9 + sec*0.62 + ter*0.25, 0.0, 1.0));
  // lesions with dark rims, browned margins, speckles of fungus
  float spotN = fbm2g(P*13.0 + v*23.0 + 2.0);
  float spot = smoothstep(0.66, 0.70, spotN);
  float rim = smoothstep(0.635, 0.665, spotN) - spot;
  float spotAmt = uVar == 4 ? 0.35 : 1.0;
  alb = mix(alb, vec3(0.17,0.088,0.026), spot*spotAmt);
  alb = mix(alb, vec3(0.030,0.014,0.006), rim*spotAmt);
  float edge = smoothstep(0.78, 1.0, a + (n2 - 0.5)*0.5);
  alb = mix(alb, uVar == 4 ? vec3(0.09,0.12,0.012) : vec3(0.075,0.032,0.010), edge*0.7);
  float speck = smoothstep(0.80, 0.86, vnoise2(P*160.0 + v));
  alb = mix(alb, vec3(0.30,0.28,0.17), speck*0.35*step(0.5, n1));
  trans *= 1.0 - clamp(mid + sec*0.8 + ter*0.35, 0.0, 0.85);
  trans *= 1.0 - spot*0.6;
  rough += (n2 - 0.5)*0.18 + spot*0.2;
  float alpha = 1.0 - holes*(1.0 - mid)*(1.0 - sec);
  if (uPass == 0) gl_FragColor = vec4(sqrt(max(alb, 0.0)), height*0.5);
  else gl_FragColor = vec4(rough, trans, vein, alpha);
}`;

function bakeLeaf(variant, w, h, aspect) {
  const pass = fsPass(BAKE_FRAG, { uVar: { value: variant }, uPass: { value: 0 }, uAspect: { value: aspect } });
  return [0, 1].map(p => {
    const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    rt.texture.anisotropy = ANISO;
    pass.u.uPass.value = p;
    pass.run(rt);
    return rt.texture;
  });
}
const LEAF_TEX = [0, 1, 2, 3].map(v => bakeLeaf(v, 1024, 640, 2.0));
const HERO_TEX = bakeLeaf(4, 4096, 2048, 2.2);

// ------------------------------------------------------------------ leaf material
const LEAF_VERT = /* glsl */`
attribute vec4 aLeaf;  // variant, hue, value, sway amplitude
uniform float uTime;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vLeaf;
void main(){
  vec3 p = position;
  if (aLeaf.w > 0.0) {
    float ph = aLeaf.y*40.0 + p.x*0.09 + p.z*0.07;
    p += vec3(sin(uTime*1.3 + ph), sin(uTime*1.9 + ph*1.7)*0.6, cos(uTime*1.1 + ph))*aLeaf.w*uv.x;
  }
  vWorld = p; vNrm = normal; vUv = uv; vLeaf = aLeaf;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const LEAF_FRAG = /* glsl */`
${GLSL_NOISE}
${GLSL_LIGHT}
uniform sampler2D tA, tB;
uniform float uDetail, uBump, uWetness, uTransBoost;
varying vec3 vWorld; varying vec3 vNrm; varying vec2 vUv; varying vec4 vLeaf;
vec3 bumpN(vec3 N, vec3 p, float h, float k){
  vec3 dx = dFdx(p), dy = dFdy(p); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
  vec3 g = sign(det)*(hx*r1 + hy*r2);
  return normalize(abs(det)*N - k*g);
}
void main(){
  vec4 A = texture(tA, vUv), B = texture(tB, vUv);
  if (B.a < 0.5) discard;
  vec3 N = normalize(vNrm);
  vec3 V = normalize(cameraPosition - vWorld);
  bool under = !gl_FrontFacing;
  if (under) N = -N;
  vec3 Ng = N;
  vec3 alb = A.rgb*A.rgb;
  float hue = vLeaf.y - 0.5;
  alb *= vec3(1.0 + hue*0.45, 1.0 - abs(hue)*0.12, 1.0 - hue*0.3)*vLeaf.z;
  float h = A.a*2.0;
  float rough = B.r;
  if (uDetail > 0.0) {
    // epidermal cells and tiny veinlets resolved only when the lens is close
    vec2 q = vWorld.xz*7.0;
    float fw = length(fwidth(q));
    float k = clamp(1.4 - fw*1.1, 0.0, 1.0)*uDetail;
    if (k > 0.0) {
      float c = vnoise2(q) * 0.65 + vnoise2(q*2.3 + 5.0)*0.35;
      float ridge = 1.0 - abs(vnoise2(q*0.9 + 17.0)*2.0 - 1.0);
      h += (c*0.10 + smoothstep(0.82, 1.0, ridge)*0.12)*k;
      alb *= 1.0 + (c - 0.5)*0.5*k;
      alb = mix(alb, alb*1.7 + vec3(0.012,0.02,0.0), smoothstep(0.86, 1.0, ridge)*0.5*k);
      rough += (c - 0.5)*0.22*k;
    }
  }
  float bscale = uBump;
  N = bumpN(N, vWorld, h*bscale, 1.0);
  Surf s;
  s.albedo = under ? alb*1.15 + vec3(0.012, 0.018, 0.004) : alb;
  float wet = uWetness*smoothstep(0.35, 0.75, vnoise2(vWorld.xz*0.55 + vLeaf.y*9.0));
  s.rough = clamp(mix(rough + (under ? 0.2 : 0.0), 0.12, wet*0.85), 0.08, 0.9);
  vec3 dN = fwidth(N);
  s.rough = min(sqrt(s.rough*s.rough + min(dot(dN, dN)*0.45, 0.22)), 0.9);
  s.albedo *= 1.0 - wet*0.22;
  s.f0 = 0.04; s.ao = 1.0; s.sheen = vec3(0.012, 0.016, 0.008); s.wrap = 0.15;
  s.trans = alb*vec3(2.1, 2.5, 0.65)*B.g*uTransBoost;
  vec3 col = shadeSurf(s, vWorld, N, Ng, V, 1.0);
  gl_FragColor = vec4(col, 1.0);
}`;
const LEAF_DEPTH_FRAG = /* glsl */`uniform sampler2D tB; varying vec2 vUv; void main(){ if (texture(tB, vUv).a < 0.5) discard; gl_FragColor = vec4(1.0); }`;

function leafMaterials(tex, opts = {}) {
  const uniforms = { tA: { value: tex[0] }, tB: { value: tex[1] }, uDetail: { value: opts.detail || 0 }, uBump: { value: opts.bump ?? 0.05 }, uWetness: { value: opts.wet ?? 0.55 }, uTransBoost: { value: opts.trans ?? 1 } };
  const mat = litMaterial({ vert: LEAF_VERT, frag: LEAF_FRAG, uniforms, side: THREE.DoubleSide });
  const depth = new THREE.ShaderMaterial({ vertexShader: LEAF_VERT, fragmentShader: LEAF_DEPTH_FRAG, uniforms: { uTime: uTimeU, tB: uniforms.tB }, side: THREE.DoubleSide, colorWrite: false });
  return { mat, depth };
}
function addMesh(scene, geo, mats, cast = true) {
  const m = new THREE.Mesh(geo, mats.mat);
  if (cast && mats.depth) m.userData.depthMat = mats.depth;
  m.frustumCulled = false; scene.add(m);
  return m;
}

// Accumulates many parametric leaves into one geometry per texture variant.
class LeafBatch {
  constructor() { this.v = [0, 1, 2, 3].map(() => ({ pos: [], uv: [], leaf: [], idx: [] })); }
  // surf(u, v) -> world [x,y,z]; u along the midrib, v in [-1,1] across
  add(variant, nu, nv, surf, hue, value, sway = 0) {
    const B = this.v[variant], base = B.pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv * 2 - 1;
      B.pos.push(...surf(u, v)); B.uv.push(u, v * 0.5 + 0.5); B.leaf.push(variant, hue, value, sway);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * (nv + 1) + j, b = a + nv + 1;
      B.idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  build(scene, opts = {}, heightField = null, cast = true) {
    this.v.forEach((B, k) => {
      if (!B.idx.length) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(B.leaf, 4));
      g.setIndex(B.idx); g.computeVertexNormals();
      if (heightField) heightField.raster(g);
      addMesh(scene, g, leafMaterials(LEAF_TEX[k], opts), cast);
    });
  }
}
// outline of a rainforest leaf with a drip tip
const leafHalfWidth = (u, fat) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(u), 0.78))), fat) * (1 - 0.72 * smooth(0.8, 0.95, u)) + 0.004;

// ------------------------------------------------------------------ height field for ants to walk on
class HeightField {
  constructor(x0, z0, size, res, baseFn) {
    this.x0 = x0; this.z0 = z0; this.size = size; this.res = res; this.cell = size / res;
    this.h = new Float32Array(res * res);
    for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) this.h[j * res + i] = baseFn(x0 + (i + 0.5) * this.cell, z0 + (j + 0.5) * this.cell);
  }
  raster(geo) {
    const p = geo.attributes.position.array, idx = geo.index.array, r = this.res, inv = 1 / this.cell;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ax = (p[a] - this.x0) * inv - 0.5, az = (p[a + 2] - this.z0) * inv - 0.5;
      const bx = (p[b] - this.x0) * inv - 0.5, bz = (p[b + 2] - this.z0) * inv - 0.5;
      const cx = (p[c] - this.x0) * inv - 0.5, cz = (p[c + 2] - this.z0) * inv - 0.5;
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(den) < 1e-9) continue;
      const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), i1 = Math.min(r - 1, Math.floor(Math.max(ax, bx, cx)));
      const j0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), j1 = Math.min(r - 1, Math.floor(Math.max(az, bz, cz)));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const w0 = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / den;
        const w1 = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / den;
        const w2 = 1 - w0 - w1;
        if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
        const y = w0 * p[a + 1] + w1 * p[b + 1] + w2 * p[c + 1];
        if (y > this.h[j * r + i]) this.h[j * r + i] = y;
      }
    }
  }
  finish(blur = 2) {
    const r = this.res; let src = this.h;
    for (let k = 0; k < blur; k++) {
      const dst = new Float32Array(src.length);
      for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) {
        const l = src[j * r + Math.max(0, i - 1)], c = src[j * r + i], rr = src[j * r + Math.min(r - 1, i + 1)];
        dst[j * r + i] = (l + 2 * c + rr) / 4;
      }
      const out = new Float32Array(src.length);
      for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) out[j * r + i] = (dst[Math.max(0, j - 1) * r + i] + 2 * dst[j * r + i] + dst[Math.min(r - 1, j + 1) * r + i]) / 4;
      src = out;
    }
    this.h = src;
    this.tex = new THREE.DataTexture(this.h, r, r, THREE.RedFormat, THREE.FloatType);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    return this;
  }
  at(x, z) {
    const r = this.res;
    const fx = clamp((x - this.x0) / this.cell - 0.5, 0, r - 1.001), fz = clamp((z - this.z0) / this.cell - 0.5, 0, r - 1.001);
    const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, h = this.h;
    return lerp(lerp(h[j * r + i], h[j * r + i + 1], tx), lerp(h[(j + 1) * r + i], h[(j + 1) * r + i + 1], tx), tz);
  }
}

// ------------------------------------------------------------------ generic lit surfaces: soil, bark, moss, stone, fungus
const SOLID_VERT = /* glsl */`
${GLSL_NOISE}
#ifdef INSTANCED
attribute vec4 iPos; attribute vec4 iQuat; attribute vec4 iCol; attribute vec3 iScale;
#endif
attribute vec3 aCol;
uniform float uTime;
varying vec3 vWorld; varying vec3 vNrm; varying vec3 vCol; varying vec3 vObj;
void main(){
  vec3 p = position, n = normal;
#ifdef INSTANCED
  vObj = position*iScale;
  p = iPos.xyz + qrot(iQuat, position*iScale*iPos.w);
  n = qrot(iQuat, normalize(normal/iScale));
  vCol = iCol.rgb*aCol;
#else
  vObj = position;
  vCol = aCol;
  p = (modelMatrix*vec4(position, 1.0)).xyz;
  n = normalize(transpose(inverse(mat3(modelMatrix)))*normal);
#endif
  vWorld = p; vNrm = n;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const SOLID_FRAG = /* glsl */`
${GLSL_NOISE}
${GLSL_LIGHT}
uniform int uKind;   // 0 soil, 1 bark, 2 moss, 3 stone/seed, 4 fungus, 5 plant stem/fern
uniform float uWetness, uNoiseScale, uMossAmt, uUpright;
varying vec3 vWorld; varying vec3 vNrm; varying vec3 vCol; varying vec3 vObj;
vec3 plates(vec3 p){
  vec3 i = floor(p), f = fract(p); float f1 = 8.0, f2 = 8.0, id = 0.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(x, y, z), c = i + g;
    vec3 o = vec3(hash13(c), hash13(c + 17.3), hash13(c + 41.9));
    vec3 d = g + o - f; float dd = dot(d, d);
    if (dd < f1) { f2 = f1; f1 = dd; id = hash13(c + 7.7); } else if (dd < f2) f2 = dd;
  }
  return vec3(sqrt(f1), sqrt(f2), id);
}
vec3 bumpN(vec3 N, vec3 p, float h){
  vec3 dx = dFdx(p), dy = dFdy(p); float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1);
  return normalize(abs(det)*N - sign(det)*(hx*r1 + hy*r2));
}
void main(){
  vec3 N = normalize(vNrm);
  if (!gl_FrontFacing) N = -N;
  vec3 Ng = N;
  vec3 V = normalize(cameraPosition - vWorld);
  Surf s; s.albedo = vCol; s.rough = 0.7; s.f0 = 0.035; s.ao = 1.0; s.trans = vec3(0.0); s.sheen = vec3(0.0); s.wrap = 0.1;
  vec3 q = vWorld*uNoiseScale;
  float fw = length(fwidth(q));
  float k = clamp(1.5 - fw, 0.0, 1.0);
  if (uKind == 0) {
    float n = fbm3g(q*0.6), g = vnoise3(q*3.0);
    s.albedo *= 0.35 + 1.1*n + (g - 0.5)*0.9*k;
    N = bumpN(N, vWorld, (n*0.5 + g*0.22*k)*0.22);
    s.rough = mix(0.8, 0.28, smoothstep(0.55, 0.75, fbm3g(q*0.23 + 7.0))*uWetness);
    s.ao = 0.6 + 0.5*n;
  } else if (uKind == 1) {
    // bark: long broken plates separated by deep fissures, flaking at the edges, with lichen and moss
    vec3 along_ = uUpright > 0.5 ? vObj.yxz : vObj;
    vec3 b = vec3(along_.x*0.36, along_.y*1.22, along_.z*1.22)*uNoiseScale;
    b += (vec3(vnoise3(vWorld*0.8), vnoise3(vWorld*0.8 + 9.0), vnoise3(vWorld*0.8 + 21.0)) - 0.5)*vec3(0.55, 0.7, 0.7);
    vec3 cell = plates(b);
    float edgeW = cell.y - cell.x;
    float furrow = 1.0 - smoothstep(0.02, 0.24, edgeW);
    float plate = fbm3g(vWorld*0.62);
    float grain = vnoise3(vec3(along_.x*1.6, along_.y*7.5, along_.z*7.5)*uNoiseScale);
    float flake = vnoise3(q*5.5);
    vec3 fine = plates(b*vec3(2.3, 2.7, 2.7) + 13.0);
    float crack = (1.0 - smoothstep(0.02, 0.2, fine.y - fine.x))*clamp(1.6 - fw*2.2, 0.0, 1.0);
    float h = smoothstep(0.0, 0.34, edgeW)*0.50 + plate*0.28 + (grain - 0.5)*0.30*k + (flake - 0.5)*0.24*k + cell.z*0.10 - crack*0.16 + fine.z*0.07;
    s.albedo *= (0.62 + 0.62*plate + 0.34*cell.z)*(1.0 - furrow*0.66)*(0.7 + 0.6*grain)*(1.0 - crack*0.42)*(0.8 + 0.4*fine.z);
    s.albedo = mix(s.albedo, s.albedo*vec3(1.55, 1.2, 0.85), smoothstep(0.5, 0.75, fbm3g(vWorld*1.7 + 5.0)));
    float lichen = smoothstep(0.58, 0.70, fbm3g(vWorld*0.42 + 23.0))*(1.0 - furrow);
    s.albedo = mix(s.albedo, vec3(0.17, 0.21, 0.14)*(0.55 + 0.9*vnoise3(vWorld*6.0)), lichen*0.65);
    float moss = smoothstep(0.15, 0.75, N.y + (fbm3g(vWorld*0.36) - 0.5)*1.9)*uMossAmt;
    vec3 mc = mix(vec3(0.020, 0.052, 0.004), vec3(0.095, 0.170, 0.012), vnoise3(vWorld*3.2));
    s.albedo = mix(s.albedo, mc, moss);
    h = mix(h, 0.55 + vnoise3(vWorld*8.0)*0.45 + vnoise3(vWorld*19.0)*0.2*k, moss);
    N = bumpN(N, vWorld, h*0.24);
    s.rough = mix(0.80, 0.9, moss); s.f0 = 0.022;
    s.sheen = vec3(0.05, 0.1, 0.01)*moss;
    s.ao = 1.0 - furrow*0.55*(1.0 - moss);
  } else if (uKind == 2) {
    s.rough = 0.62; s.wrap = 0.45; s.trans = vCol*vec3(1.5, 1.9, 0.4)*0.55; s.sheen = vCol*0.5;
    s.ao = clamp(0.35 + length(vObj)*1.1, 0.0, 1.0);
  } else if (uKind == 3) {
    float n = fbm3g(q*1.3);
    s.albedo *= 0.55 + 0.9*n;
    N = bumpN(N, vWorld, (n + vnoise3(q*5.0)*0.25*k)*0.08);
    s.rough = mix(0.55, 0.2, uWetness*smoothstep(0.4, 0.7, vnoise3(q*0.8)));
  } else if (uKind == 4) {
    s.albedo *= 0.8 + 0.4*vnoise3(q*3.0);
    s.rough = 0.35; s.wrap = 0.5; s.trans = vCol*0.45; s.sheen = vCol*0.15;
  } else if (uKind == 6) {
    // chitin of the prey: mottled, softly glossy
    float m = fbm3g(vObj*4.2 + vCol*9.0);
    s.albedo *= 0.55 + 0.95*m;
    s.albedo = mix(s.albedo, s.albedo*0.28, smoothstep(0.56, 0.66, fbm3g(vObj*2.4 + 17.0)));
    s.rough = 0.36; s.f0 = 0.045; s.sheen = vCol*0.35; s.trans = vCol*vec3(0.5, 0.28, 0.1); s.wrap = 0.2;
    N = bumpN(N, vWorld, vnoise3(vObj*38.0)*0.006*clamp(1.5 - fw*8.0, 0.0, 1.0));
  } else if (uKind == 7) {
    // brood: waxy, and light gets inside it
    s.albedo *= 0.88 + 0.24*vnoise3(q);
    s.rough = 0.27; s.f0 = 0.04; s.wrap = 0.62; s.trans = vCol*vec3(0.5, 0.34, 0.17)*0.5; s.sheen = vCol*0.1;
  } else if (uKind == 8) {
    // the queen's cuticle
    float m = fbm3g(vObj*7.0);
    s.albedo *= 0.78 + 0.48*m;
    float pk = clamp(1.4 - fw*7.0, 0.0, 1.0);
    float pit = smoothstep(0.62, 0.8, vnoise3(vObj*52.0));
    s.albedo *= 1.0 - 0.45*pit*pk + 0.25*(vnoise3(vObj*21.0) - 0.5);
    s.rough = 0.27 + 0.18*m + 0.22*pit*pk; s.f0 = 0.045; s.sheen = vec3(0.2, 0.115, 0.04); s.trans = vCol*vec3(0.45, 0.24, 0.09); s.wrap = 0.25;
    N = bumpN(N, vWorld, vnoise3(vObj*55.0)*0.0045*clamp(1.5 - fw*6.0, 0.0, 1.0));
  } else {
    s.albedo *= 0.75 + 0.5*vnoise3(q*1.4);
    s.rough = 0.45; s.wrap = 0.35; s.trans = vCol*vec3(1.6, 2.0, 0.5)*0.7;
  }
  gl_FragColor = vec4(shadeSurf(s, vWorld, N, Ng, V, 1.0), 1.0);
}`;
function solidMaterials(kind, { wet = 0.5, noise = 1, moss = 0, instanced = false, upright = false } = {}) {
  const uniforms = { uKind: { value: kind }, uWetness: { value: wet }, uNoiseScale: { value: noise }, uMossAmt: { value: moss }, uUpright: { value: upright ? 1 : 0 } };
  const defines = instanced ? { INSTANCED: 1 } : {};
  return {
    mat: litMaterial({ vert: SOLID_VERT, frag: SOLID_FRAG, uniforms, defines, side: THREE.DoubleSide }),
    depth: depthMaterial(SOLID_VERT, {}, defines),
  };
}
function paint(geo, colorFn) {
  const p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const col = colorFn(p.getX(i), p.getY(i), p.getZ(i), i); c.set(col, i * 3); }
  geo.setAttribute('aCol', new THREE.BufferAttribute(c, 3));
  return geo;
}
function instancedSet(scene, baseGeo, mats, items, cast = true) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = baseGeo.index;
  for (const n of ['position', 'normal', 'aCol']) g.setAttribute(n, baseGeo.attributes[n]);
  const n = items.length;
  const iPos = new Float32Array(n * 4), iQuat = new Float32Array(n * 4), iCol = new Float32Array(n * 4), iScale = new Float32Array(n * 3);
  items.forEach((it, k) => {
    iPos.set([it.x, it.y, it.z, it.s], k * 4);
    iQuat.set(it.q || [0, 0, 0, 1], k * 4);
    iCol.set([...it.col, 1], k * 4);
    iScale.set(it.sc || [1, 1, 1], k * 3);
  });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 4));
  g.setAttribute('iQuat', new THREE.InstancedBufferAttribute(iQuat, 4));
  g.setAttribute('iCol', new THREE.InstancedBufferAttribute(iCol, 4));
  g.setAttribute('iScale', new THREE.InstancedBufferAttribute(iScale, 3));
  g.instanceCount = n;
  return addMesh(scene, g, mats, cast);
}
const qEuler = (x, y, z) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')); return [q.x, q.y, q.z, q.w]; };
const qBetween = (from, to) => { const q = new THREE.Quaternion().setFromUnitVectors(from, to); return [q.x, q.y, q.z, q.w]; };

// tube along a polyline of THREE.Vector3 with radius(t); bark coordinates run along the tube
function tubeGeo(points, radiusFn, nSeg, nRad, color, rough = 0, seed = 0) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(nSeg, false);
  const pos = [], idx = [], col = [];
  for (let i = 0; i <= nSeg; i++) {
    const t = i / nSeg, c = curve.getPointAt(t), N = frames.normals[i], B = frames.binormals[i];
    for (let j = 0; j <= nRad; j++) {
      const a = j / nRad * TAU;
      let r = radiusFn(t);
      if (rough) r *= 1 + rough * fbm3(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2, t * 14, 3) * 2;
      pos.push(c.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, c.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, c.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r);
      col.push(...color);
    }
  }
  for (let i = 0; i < nSeg; i++) for (let j = 0; j < nRad; j++) {
    const a = i * (nRad + 1) + j, b = a + nRad + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, ov * 3); nrm.set(g.attributes.normal.array, ov * 3); col.set(g.attributes.aCol.array, ov * 3);
    const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[oi + i] = gi[i] + ov;
    ov += g.attributes.position.count; oi += gi.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function mossTuftGeo() {
  const R = rng(55), pos = [], col = [], idx = [];
  const blade = (dx, dz, h, lean, w, tint) => {
    const base = pos.length / 3, a = R() * TAU, wx = Math.cos(a) * w, wz = Math.sin(a) * w;
    const mx = dx + Math.cos(a + 1.57) * lean * 0.45, mz = dz + Math.sin(a + 1.57) * lean * 0.45;
    const tx = dx + Math.cos(a + 1.57) * lean, tz = dz + Math.sin(a + 1.57) * lean;
    pos.push(dx - wx * 0.35, 0, dz - wz * 0.35, dx + wx * 0.35, 0, dz + wz * 0.35, mx - wx, h * 0.62, mz - wz, mx + wx, h * 0.62, mz + wz, tx, h, tz);
    for (let k = 0; k < 5; k++) { const s = k < 2 ? 0.45 : k < 4 ? 0.95 : 1.45; col.push(s * tint, s * tint, s * tint); }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  };
  for (let i = 0; i < 22; i++) {
    const r = Math.sqrt(R()) * 0.42, a = R() * TAU;
    blade(Math.cos(a) * r, Math.sin(a) * r, R.range(0.22, 0.62) * (1 - r * 0.8), R.range(0.08, 0.34), R.range(0.025, 0.055), R.range(0.75, 1.2));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const MOSS_GEO = mossTuftGeo();
function lumpGeo(detail, amp, seed) {
  const ico = new THREE.IcosahedronGeometry(1, detail);
  // weld the non-indexed icosphere so it shades smoothly
  const p = ico.attributes.position, map = new Map(), pos = [], idx = [];
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
    let id = map.get(key);
    if (id === undefined) {
      id = pos.length / 3; map.set(key, id);
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + amp * fbm3(x * 1.7 + seed, y * 1.7, z * 1.7, 3) * 2;
      pos.push(x * k, y * k, z * k);
    }
    idx.push(id);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return paint(g, () => [1, 1, 1]);
}
const CRUMB_GEO = lumpGeo(1, 0.45, 3);
const PEBBLE_GEO = lumpGeo(3, 0.22, 9);

// ------------------------------------------------------------------ dew and rain droplets (faked refraction + caustic)
const DROP_VERT = /* glsl */`
${GLSL_NOISE}
attribute vec4 iPos; attribute vec4 iQuat; attribute vec4 iCol;
varying vec3 vWorld; varying vec3 vNrm; varying vec3 vCol; varying vec3 vUp;
void main(){
  vec3 p = iPos.xyz + qrot(iQuat, position*vec3(1.0, 0.62, 1.0)*iPos.w);
  vWorld = p; vNrm = qrot(iQuat, normalize(position/vec3(1.0, 0.62, 1.0))); vCol = iCol.rgb; vUp = qrot(iQuat, vec3(0.0, 1.0, 0.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const DROP_FRAG = /* glsl */`
${GLSL_NOISE}
${GLSL_LIGHT}
varying vec3 vWorld; varying vec3 vNrm; varying vec3 vCol; varying vec3 vUp;
void main(){
  vec3 N = normalize(vNrm), V = normalize(cameraPosition - vWorld), U = normalize(vUp);
  float NoV = max(dot(N, V), 0.0);
  float vis = canopyLight(vWorld)*sunShadow(vWorld + U*0.25, U);
  // the lens gathers light on the side away from the sun
  vec3 Lt = uSunDir - U*dot(uSunDir, U); Lt = normalize(Lt + vec3(1e-4));
  vec3 Nt = N - U*dot(N, U);
  float away = max(dot(Nt, -Lt), 0.0);
  vec3 col = vCol*(hemiIrr(U)*1.25 + uSunColor*vis*max(dot(U, uSunDir), 0.0)*0.2);
  col *= 0.45 + 0.75*NoV;
  col += (vCol*1.5 + 0.03)*uSunColor*vis*pow(away, 2.2)*0.55*smoothstep(0.1, 0.7, NoV);
  vec3 R = reflect(-V, N);
  float F = 0.03 + 0.97*pow(1.0 - NoV, 5.0);
  col += envRadiance(R, 0.04)*(F + 0.025);
  vec3 H = normalize(V + uSunDir);
  col += uSunColor*vis*(pow(max(dot(N, H), 0.0), 900.0)*14.0 + pow(max(dot(N, H), 0.0), 90.0)*0.12);
  vec3 H2 = normalize(V + normalize(vec3(-0.4, 0.8, 0.45)));
  col += uEnvSky*pow(max(dot(N, H2), 0.0), 380.0)*1.6;
  gl_FragColor = vec4(col, 1.0);
}`;
function addDroplets(scene, items) {
  const base = new THREE.SphereGeometry(1, 20, 10, 0, TAU, 0, Math.PI * 0.62);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  const n = items.length, iPos = new Float32Array(n * 4), iQuat = new Float32Array(n * 4), iCol = new Float32Array(n * 4);
  items.forEach((d, k) => { iPos.set([d.x, d.y, d.z, d.s], k * 4); iQuat.set(d.q, k * 4); iCol.set([...d.col, 1], k * 4); });
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 4));
  g.setAttribute('iQuat', new THREE.InstancedBufferAttribute(iQuat, 4));
  g.setAttribute('iCol', new THREE.InstancedBufferAttribute(iCol, 4));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, litMaterial({ vert: DROP_VERT, frag: DROP_FRAG }));
  m.frustumCulled = false; scene.add(m);
  return m;
}

// ------------------------------------------------------------------ canopy dome
const SKY_FRAG = /* glsl */`
${GLSL_NOISE}
uniform vec3 uSkyTop, uSkyGap, uLeafDark, uLeafLit, uFloor, uSunDir;
uniform float uGapAmt;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  float up = d.y;
  float n1 = fbm3g(d*7.0), n2 = fbm3g(d*17.0 + 9.0), n3 = vnoise3(d*38.0 + 3.0);
  vec3 foliage = mix(uLeafDark, uLeafLit, smoothstep(0.42, 0.74, n2 + (n3 - 0.5)*0.35));
  vec3 col = mix(uFloor, foliage, smoothstep(-0.22, 0.12, up));
  float gaps = smoothstep(0.60, 0.71, n1*0.72 + n2*0.28 + max(up, 0.0)*0.13)*smoothstep(-0.02, 0.22, up);
  col = mix(col, uSkyGap*(0.55 + 0.9*n3), gaps*uGapAmt);
  col = mix(col, uSkyTop, smoothstep(0.75, 1.0, up)*0.5*uGapAmt);
  float halo = pow(max(dot(d, uSunDir), 0.0), 9.0);
  col += uSkyGap*halo*(0.25 + gaps*0.9)*uGapAmt;
  // dim vertical trunks far away
  float az = atan(d.z, d.x);
  float trunk = smoothstep(0.70, 0.82, vnoise2(vec2(az*11.0, up*0.7)))*smoothstep(0.55, 0.15, up)*smoothstep(-0.25, -0.02, up);
  col = mix(col, uLeafDark*0.6, trunk*0.75);
  gl_FragColor = vec4(col, 1.0);
}`;
function addSkyDome(scene) {
  const uniforms = { uSunDir: LU.uSunDir, uSkyTop: { value: V3(1, 1.3, 1.4) }, uSkyGap: { value: V3(2, 2.4, 1.8) }, uLeafDark: { value: V3(0.008, 0.02, 0.008) }, uLeafLit: { value: V3(0.07, 0.17, 0.03) }, uFloor: { value: V3(0.012, 0.012, 0.006) }, uGapAmt: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; gl_Position.z = p.w*0.999999; }`,
    fragmentShader: SKY_FRAG, uniforms, side: THREE.BackSide, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = 10; scene.add(m);
  return uniforms;
}

// ------------------------------------------------------------------ background vegetation
function addBackgroundPlants(scene, { seed, center, count, rMin, rMax, yMin, yMax, sizeMin, sizeMax, arc = [0, TAU], sway = 0.25 }) {
  const R = rng(seed), batch = new LeafBatch(), stems = [];
  for (let c = 0; c < count; c++) {
    const ang = R.range(arc[0], arc[1]), rad = R.range(rMin, rMax);
    const bx = center.x + Math.cos(ang) * rad, bz = center.z + Math.sin(ang) * rad, by = R.range(yMin, yMax);
    const nLeaves = 4 + Math.floor(R() * 6), size = R.range(sizeMin, sizeMax);
    for (let l = 0; l < nLeaves; l++) {
      const yaw = R() * TAU, pitch = R.range(-0.25, 0.55), L = size * R.range(0.65, 1.15), W = L * R.range(0.18, 0.3), droop = R.range(0.2, 0.65), roll = R.range(-0.7, 0.7);
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      batch.add(R() < 0.86 ? 0 : 1, 10, 4, (u, v) => {
        const along = u * L, w = leafHalfWidth(u, 0.8) * W * v;
        const y = along * Math.sin(pitch) - droop * along * along / L + Math.sin(roll) * w + Math.abs(v) * v * v * W * 0.1 * Math.sign(v) + v * v * W * 0.22;
        return [bx + cy * along * Math.cos(pitch) - sy * w * Math.cos(roll), by + y, bz + sy * along * Math.cos(pitch) + cy * w * Math.cos(roll)];
      }, R(), R.range(0.55, 1.1), sway * R.range(0.4, 1.4));
    }
    stems.push(tubeGeo([V3(bx + R.range(-3, 3), yMin - 16, bz + R.range(-3, 3)), V3(bx + R.range(-1, 1), by - 5, bz + R.range(-1, 1)), V3(bx, by, bz)], t => lerp(0.45, 0.14, t) * size / 14, 8, 6, [0.03, 0.055, 0.015]));
  }
  batch.build(scene, { bump: 0.03, wet: 0.35 }, null, false);
  addMesh(scene, mergeGeos(stems), solidMaterials(5, { noise: 0.4 }), false);
}
// ferns: arching rachis with paired pinnae
function addFerns(scene, spots, seed) {
  const R = rng(seed), parts = [];
  for (const f of spots) {
    const fronds = 5 + Math.floor(R() * 5);
    for (let k = 0; k < fronds; k++) {
      const yaw = R() * TAU, L = f.s * R.range(0.7, 1.2), rise = R.range(0.5, 1.0);
      const pts = [];
      for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(V3(f.x + Math.cos(yaw) * L * t, f.y + L * (rise * t - 0.75 * t * t), f.z + Math.sin(yaw) * L * t)); }
      const col = [R.range(0.025, 0.06), R.range(0.1, 0.19), R.range(0.006, 0.02)];
      parts.push(tubeGeo(pts, t => lerp(0.012, 0.003, t) * L, 12, 5, [col[0] * 0.9, col[1] * 0.7, col[2]]));
      const curve = new THREE.CatmullRomCurve3(pts), pos = [], cols = [], idx = [];
      const nP = 22;
      for (let i = 1; i < nP; i++) {
        const t = i / nP, c = curve.getPointAt(t), tg = curve.getTangentAt(t);
        const side = V3(-Math.sin(yaw), 0, Math.cos(yaw)), len = L * 0.2 * Math.sin(Math.PI * Math.min(0.95, t * 0.85 + 0.12));
        for (const sgn of [-1, 1]) {
          const base = pos.length / 3, wid = len * 0.16;
          const dir = side.clone().multiplyScalar(sgn).addScaledVector(tg, 0.45).normalize();
          const mid = c.clone().addScaledVector(dir, len * 0.5); mid.y -= len * 0.04;
          const tip = c.clone().addScaledVector(dir, len); tip.y -= len * 0.2;
          const a = mid.clone().addScaledVector(tg, wid), b = mid.clone().addScaledVector(tg, -wid);
          for (const v of [c, a, tip, b]) { pos.push(v.x, v.y, v.z); }
          for (let m = 0; m < 4; m++) { const sh = m === 0 ? 0.75 : 1.05; cols.push(col[0] * sh, col[1] * sh, col[2] * sh); }
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aCol', new THREE.Float32BufferAttribute(cols, 3));
      g.setIndex(idx); g.computeVertexNormals();
      parts.push(g);
    }
  }
  addMesh(scene, mergeGeos(parts), solidMaterials(5, { noise: 0.7 }), false);
}
function addTrunks(scene, list, seed) {
  const R = rng(seed), parts = [];
  for (const t of list) {
    const nSeg = 30, nRad = 64, pos = [], idx = [], col = [];
    const fins = 3 + Math.floor(R() * 3), ph = R() * TAU;
    for (let i = 0; i <= nSeg; i++) {
      const v = i / nSeg, y = t.y + v * v * 70 + v * 20;
      for (let j = 0; j <= nRad; j++) {
        const a = j / nRad * TAU;
        const butt = Math.pow(Math.max(0, Math.cos(a * fins + ph)), 5) * 2.4 * Math.exp(-(y - t.y) / 9);
        const r = t.r * (1 + butt + 0.1 * fbm3(Math.cos(a) * 3, Math.sin(a) * 3, y * 0.1, 3));
        pos.push(t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r);
        col.push(0.07, 0.048, 0.03);
      }
    }
    for (let i = 0; i < nSeg; i++) for (let j = 0; j < nRad; j++) { const a = i * (nRad + 1) + j, b = a + nRad + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    parts.push(g);
  }
  const merged = mergeGeos(parts);
  addMesh(scene, merged, solidMaterials(1, { noise: 0.25, moss: 0.7, upright: true }), false);
}

// ------------------------------------------------------------------ leaf-litter forest floor
const litterBase = (x, z) => fbm2(x * 0.075, z * 0.075, 3) * 1.5 + noise2(x * 0.31 + 5, z * 0.31) * 0.2;
function buildLitter(scene, { seed, x0, x1, z0, z1, leaves, moss = 10, droplets = 380, dropZ = null, twigs = 46, hfRes = 1024, baseY = 0, clear = null }) {
  const R = rng(seed), batch = new LeafBatch();
  const size = Math.max(x1 - x0, z1 - z0);
  const base = (x, z) => litterBase(x, z) + baseY;
  const hf = new HeightField(x0, z0, size, hfRes, (x, z) => base(x, z) - 0.12);
  const placed = [];
  const addLeaf = (cx, cz, L, W, layer, variant) => {
    const yaw = R() * TAU, cy = Math.cos(yaw), sy = Math.sin(yaw);
    const tiltA = R.range(-0.07, 0.07), tiltB = R.range(-0.11, 0.11), cup = R.range(-0.04, 0.16) * (R() < 0.2 ? 2.4 : 1);
    const waveA = R.range(0.03, 0.13), waveF = R.range(1.2, 3.1), wavePh = R() * TAU, curlTip = R() < 0.25 ? R.range(0.25, 0.9) : R.range(-0.05, 0.15);
    const bend = R.range(-0.22, 0.22), fat = R.range(0.65, 1.0);
    const surf = (u, v) => {
      const along = (u - 0.5) * L, hw = leafHalfWidth(u, fat) * W;
      const across = v * hw + bend * (u - 0.5) * (u - 0.5) * L * 1.4;
      const wx = cx + cy * along - sy * across, wz = cz + sy * along + cy * across;
      const y = base(wx, wz) + layer + tiltA * along + tiltB * across
        + cup * v * v * hw + waveA * Math.sin(u * waveF * TAU + wavePh + v) * v * v * Math.min(1.2, W)
        + curlTip * Math.pow(Math.max(0, u - 0.68) / 0.32, 2) * L * 0.09 - 0.045 * Math.exp(-v * v * 55) * Math.min(1, W);
      return [wx, y, wz];
    };
    batch.add(variant, 18, 8, surf, R(), R.range(0.62, 1.18));
    placed.push({ surf, variant, L, W, cx, cz });
    // petiole
    return { yaw, cy, sy };
  };
  const nGrid = Math.ceil(Math.sqrt(leaves));
  for (let i = 0; i < leaves; i++) {
    const gx = (i % nGrid + R()) / nGrid, gz = (Math.floor(i / nGrid) + R()) / nGrid;
    const x = lerp(x0, x1, gx), z = lerp(z0, z1, gz);
    const L = R.range(4.2, 9.5), W = L * R.range(0.22, 0.34);
    const roll = R(), variant = roll < 0.40 ? 2 : roll < 0.74 ? 3 : roll < 0.90 ? 1 : 0;
    addLeaf(x, z, L, W, R.range(-0.04, 0.34), variant);
  }
  for (let i = 0; i < leaves * 0.75; i++) {
    const x = R.range(x0, x1), z = R.range(z0, z1), L = R.range(0.9, 3.2);
    addLeaf(x, z, L, L * R.range(0.2, 0.36), R.range(-0.05, 0.4), R() < 0.5 ? 2 : R() < 0.6 ? 3 : 1);
  }
  batch.build(scene, { bump: 0.06, wet: 0.72 }, hf, true);

  // soil underneath
  {
    const g = new THREE.PlaneGeometry(size * 1.9, size * 1.9, 260, 260);
    g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, base(p.getX(i), p.getZ(i)) - 0.2 + fbm2(p.getX(i) * 1.1, p.getZ(i) * 1.1, 3) * 0.14);
    g.computeVertexNormals();
    paint(g, () => [0.052, 0.030, 0.015]);
    addMesh(scene, g, solidMaterials(0, { noise: 1.7, wet: 0.8 }), false);
  }
  // twigs and small roots
  const twigParts = [];
  for (let i = 0; i < twigs; i++) {
    const x = R.range(x0 * 0.8, x1 * 0.8), z = R.range(z0, z1 - 2), yaw = R() * TAU, len = R.range(3, 15), r = R.range(0.07, 0.3) * (R() < 0.08 ? 2 : 1);
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4 - 0.5, px = x + Math.cos(yaw) * len * t + R.range(-0.5, 0.5), pz = z + Math.sin(yaw) * len * t + R.range(-0.5, 0.5);
      pts.push(V3(px, base(px, pz) + 0.14 + r * 0.45, pz));
    }
    if (clear && pts.some(p => clear(p.x, p.z))) continue;
    const tg = tubeGeo(pts, t => r * (1 - t * 0.45) * Math.sqrt(clamp(Math.min(t, 1 - t) / 0.03, 0.04, 1)), 36, 10, [R.range(0.06, 0.13), R.range(0.038, 0.07), 0.022], 0.16, i);
    twigParts.push(tg); hf.raster(tg);
  }
  addMesh(scene, mergeGeos(twigParts), solidMaterials(1, { noise: 1.5, moss: 0.45 }));
  hf.finish(2);

  // crumbs of soil, seeds and pebbles
  const crumbs = [], pebbles = [];
  for (let i = 0; i < 3400; i++) {
    const x = R.range(x0, x1), z = R.range(z0, z1), s = R.range(0.022, 0.095) * (R() < 0.04 ? 1.8 : 1);
    const t = R();
    crumbs.push({ x, y: hf.at(x, z) + s * 0.35, z, s, q: qEuler(R() * 3, R() * TAU, R() * 3), col: t < 0.4 ? [0.13, 0.075, 0.032] : t < 0.82 ? [0.23, 0.14, 0.05] : [0.34, 0.25, 0.12], sc: [1, R.range(0.45, 0.9), R.range(0.6, 1.4)] });
  }
  for (let i = 0; i < 70; i++) {
    const x = R.range(x0 * 0.85, x1 * 0.85), z = R.range(z0, z1), s = R.range(0.22, 0.75);
    if (clear && clear(x, z)) continue;
    pebbles.push({ x, y: hf.at(x, z) + s * 0.22, z, s, q: qEuler(R.range(-0.3, 0.3), R() * TAU, R.range(-0.3, 0.3)), col: R() < 0.5 ? [0.17, 0.09, 0.035] : [0.09, 0.08, 0.065], sc: [R.range(0.8, 1.5), R.range(0.42, 0.7), 1] });
  }
  instancedSet(scene, CRUMB_GEO, solidMaterials(3, { noise: 6, instanced: true }), crumbs);
  instancedSet(scene, PEBBLE_GEO, solidMaterials(3, { noise: 3, instanced: true, wet: 0.9 }), pebbles);

  // moss cushions
  const tufts = [];
  for (let c = 0; c < moss; c++) {
    const mx = R.range(x0 * 0.85, x1 * 0.85), mz = R.range(z0 + 4, z1 - 3), rad = R.range(1.2, 4.2);
    const hue = R();
    const n = Math.floor(rad * rad * 62);
    for (let k = 0; k < n; k++) {
      const a = R() * TAU, rr = Math.pow(R(), 0.65) * rad * (1 + 0.35 * noise2(a * 2.2 + c, 0.5));
      const x = mx + Math.cos(a) * rr, z = mz + Math.sin(a) * rr;
      if (clear && clear(x, z)) continue;
      const s = R.range(0.34, 0.75) * (1 - 0.45 * rr / (rad * 1.35));
      tufts.push({ x, y: hf.at(x, z) - 0.07, z, s, q: qEuler(R.range(-0.25, 0.25), R() * TAU, R.range(-0.25, 0.25)), col: [lerp(0.035, 0.11, hue) * R.range(0.8, 1.2), lerp(0.13, 0.2, R()), 0.012] });
    }
  }
  instancedSet(scene, MOSS_GEO, solidMaterials(2, { instanced: true }), tufts);

  // small bracket mushrooms
  const caps = [], stalks = [];
  for (let c = 0; c < 9; c++) {
    const mx = R.range(x0 * 0.55, x1 * 0.55), mz = R.range(z0 + 6, z1 - 12);
    if (Math.abs(mx) < 5 || (clear && clear(mx, mz))) continue;
    const hue = R() < 0.5 ? [0.62, 0.2, 0.035] : [0.55, 0.42, 0.22];
    for (let k = 0; k < 2 + R() * 5; k++) {
      const x = mx + R.range(-1.2, 1.2), z = mz + R.range(-1.2, 1.2), s = R.range(0.25, 0.8), y = hf.at(x, z);
      const lean = qEuler(R.range(-0.25, 0.25), R() * TAU, R.range(-0.25, 0.25));
      const off = quatApply(lean, 0, 0, s * 1.5, 0);
      caps.push({ x: x + off[0], y: y + off[1], z: z + off[2], s, q: lean, col: hue, sc: [1, 0.42, 1] });
      stalks.push(tubeGeo([V3(x, y - 0.2, z), V3(x + off[0] * 0.5, y + off[1] * 0.55, z + off[2] * 0.5), V3(x + off[0], y + off[1], z + off[2])], () => s * 0.14, 8, 7, [0.45, 0.36, 0.22]));
    }
  }
  if (caps.length) {
    const capBase = new THREE.SphereGeometry(1, 24, 10, 0, TAU, 0, Math.PI * 0.56);
    paint(capBase, (x, y) => { const k = 0.7 + 0.5 * y; return [k, k, k]; });
    instancedSet(scene, capBase, solidMaterials(4, { noise: 2, instanced: true }), caps);
    addMesh(scene, mergeGeos(stalks), solidMaterials(4, { noise: 2 }));
  }
  // droplets on the leaves
  const drops = [];
  for (let i = 0; i < droplets; i++) {
    const lf = placed[Math.floor(R() * placed.length)];
    const u = R.range(0.2, 0.8), v = R.range(-0.7, 0.7);
    const p = lf.surf(u, v);
    if (dropZ && (p[2] < dropZ[0] || p[2] > dropZ[1])) continue;
    if (p[1] < hf.at(p[0], p[2]) - 0.07) continue;
    const pu = lf.surf(u + 0.03, v), pv = lf.surf(u, v + 0.08);
    const n = V3(pu[0] - p[0], pu[1] - p[1], pu[2] - p[2]).cross(V3(pv[0] - p[0], pv[1] - p[1], pv[2] - p[2])).normalize();
    if (n.y < 0) n.negate();
    const s = R.range(0.045, 0.14) * (R() < 0.07 ? 2.1 : 1);
    const colByVar = [[0.045, 0.12, 0.012], [0.25, 0.2, 0.028], [0.13, 0.065, 0.023], [0.3, 0.12, 0.022]];
    drops.push({ x: p[0], y: p[1] + 0.004, z: p[2], s, q: qBetween(V3(0, 1, 0), n), col: colByVar[lf.variant] });
  }
  addDroplets(scene, drops);
  return { hf, base };
}
