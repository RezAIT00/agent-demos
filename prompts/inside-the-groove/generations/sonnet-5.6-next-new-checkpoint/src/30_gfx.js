// ============================================================================
// Rendering core: deferred G-buffer, shared GLSL, geometry builder, materials.
// World units are citizen metres. World frame = the room frame: origin at the
// needle at t = 0, +x = the direction the needle travels along the groove,
// +y = up, +z = outward (toward the record's edge). The record spins under it.
// ============================================================================
const GLSL_COMMON = /* glsl */`
#define PI 3.14159265359
float sat(float x){ return clamp(x,0.0,1.0); }
vec3 sat3(vec3 x){ return clamp(x,0.0,1.0); }
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3,p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x), f.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x), f.y), f.z); }
float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=0.5; } return s; }
float fbm3(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*vnoise3(p); p=p*2.03+17.1; a*=0.5; } return s; }
// ---- physically based shading
float D_GGX(float NoH, float a){ float a2=a*a; float d=NoH*NoH*(a2-1.0)+1.0; return a2/(PI*d*d+1e-7); }
float V_Smith(float NoV, float NoL, float a){ float a2=a*a;
  float gv=NoL*sqrt(NoV*NoV*(1.0-a2)+a2), gl=NoV*sqrt(NoL*NoL*(1.0-a2)+a2); return 0.5/(gv+gl+1e-6); }
vec3 F_Schlick(float u, vec3 f0){ float f=pow(1.0-u,5.0); return f0+(1.0-f0)*f; }
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 albedo, float rough, float metal){
  float NoL=dot(N,L); if(NoL<=0.0) return vec3(0);
  vec3 H=normalize(V+L); float NoV=abs(dot(N,V))+1e-5, NoH=sat(dot(N,H)), VoH=sat(dot(V,H));
  float a=max(rough*rough,0.002);
  vec3 f0=mix(vec3(0.04),albedo,metal);
  vec3 F=F_Schlick(VoH,f0);
  vec3 spec=D_GGX(NoH,a)*V_Smith(NoV,NoL,a)*F;
  vec3 diff=albedo*(1.0-metal)*(1.0-F)/PI;
  return (diff+spec)*NoL;
}
`;

const GBUF_OUT = /* glsl */`
layout(location = 0) out vec4 gAlbedo;   // rgb albedo, a roughness
layout(location = 1) out vec4 gNormal;   // xyz world normal, a metalness
layout(location = 2) out vec4 gEmissive; // rgb emissive, a material flag
layout(location = 3) out vec4 gDist;     // r = distance from the camera
void writeG(vec3 alb, float rough, vec3 N, float metal, vec3 emis, float flag, vec3 wp){
  gAlbedo = vec4(alb, rough); gNormal = vec4(N, metal); gEmissive = vec4(emis, flag);
  gDist = vec4(length(wp - cameraPosition), 0.0, 0.0, 1.0);
}
`;

// scene content registers itself here, in file order
const MODULES = [];

// flags
const FLAG = { LIT: 0, UNLIT: 1, VINYL: 2, ROOM: 3, CLOTH: 4, SKIN: 5, WINDOW: 6 };

// ------------------------------------------------------------ geometry builder
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.id = []; this.i = []; this.count = 0; }
  // mat: { c:[r,g,b], r: roughness, m: metalness, e: emissive, t: type, id }
  vert(x, y, z, nx, ny, nz, mat) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz);
    this.c.push(mat.c[0], mat.c[1], mat.c[2]);
    this.a.push(mat.r ?? 0.6, mat.m ?? 0, mat.e ?? 0, mat.t ?? 0);
    this.id.push(mat.id ?? 0);
    return this.count++;
  }
  add(geo, matrix, mat) {
    const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
    const nm = new THREE.Matrix3().getNormalMatrix(matrix);
    const v = new THREE.Vector3(), nn = new THREE.Vector3();
    const base = this.count;
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(matrix);
      nn.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
      this.vert(v.x, v.y, v.z, nn.x, nn.y, nn.z, mat);
    }
    const flip = matrix.determinant() < 0;
    const push = (a, b, c) => (flip ? this.i.push(base + a, base + c, base + b) : this.i.push(base + a, base + b, base + c));
    if (idx) for (let k = 0; k < idx.count; k += 3) push(idx.getX(k), idx.getX(k + 1), idx.getX(k + 2));
    else for (let k = 0; k < pos.count; k += 3) push(k, k + 1, k + 2);
    return this;
  }
  tri(a, b, c, mat) {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    const i0 = this.vert(a.x, a.y, a.z, n.x, n.y, n.z, mat), i1 = this.vert(b.x, b.y, b.z, n.x, n.y, n.z, mat), i2 = this.vert(c.x, c.y, c.z, n.x, n.y, n.z, mat);
    this.i.push(i0, i1, i2);
    return this;
  }
  quad(a, b, c, d, mat) { this.tri(a, b, c, mat); this.tri(a, c, d, mat); return this; }
  // chamfered box centred at (x,y,z): rounded edges catch the lamp
  box(x, y, z, sx, sy, sz, mat, opt = {}) {
    const b = Math.min(opt.bevel ?? 0.08, sx * 0.3, sy * 0.3, sz * 0.3);
    const g = new GB();
    const hx = sx / 2, hy = sy / 2, hz = sz / 2;
    const V = (X, Y, Z) => new THREE.Vector3(X, Y, Z);
    if (b <= 0.0001) {
      GB._unit ||= new THREE.BoxGeometry(1, 1, 1);
      const m = new THREE.Matrix4().compose(V(x, y, z), opt.q || new THREE.Quaternion(), V(sx, sy, sz));
      return this.add(GB._unit, m, mat);
    }
    const P = (i, j, k, axis) => V(i * (hx - (axis === 0 ? 0 : b)), j * (hy - (axis === 1 ? 0 : b)), k * (hz - (axis === 2 ? 0 : b)));
    const face = (a, c, d, e) => g.quad(a, c, d, e, mat);
    for (const s of [-1, 1]) {
      // faces
      const fx = [P(s, -1, -1, 0), P(s, 1, -1, 0), P(s, 1, 1, 0), P(s, -1, 1, 0)];
      const fy = [P(-1, s, -1, 1), P(-1, s, 1, 1), P(1, s, 1, 1), P(1, s, -1, 1)];
      const fz = [P(-1, -1, s, 2), P(1, -1, s, 2), P(1, 1, s, 2), P(-1, 1, s, 2)];
      if (s < 0) { fx.reverse(); fy.reverse(); fz.reverse(); }
      face(...fx); face(...fy); face(...fz);
    }
    const edge = (a, b2, c, d, out) => {
      const n = new THREE.Vector3().subVectors(b2, a).cross(new THREE.Vector3().subVectors(c, a));
      if (n.dot(out) < 0) g.quad(d, c, b2, a, mat); else g.quad(a, b2, c, d, mat);
    };
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      edge(P(i, j, -1, 0), P(i, j, 1, 0), P(i, j, 1, 1), P(i, j, -1, 1), V(i, j, 0));
      edge(P(i, -1, j, 0), P(i, 1, j, 0), P(i, 1, j, 2), P(i, -1, j, 2), V(i, 0, j));
      edge(P(-1, i, j, 1), P(1, i, j, 1), P(1, i, j, 2), P(-1, i, j, 2), V(0, i, j));
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      const a = P(i, j, k, 0), c = P(i, j, k, 1), d = P(i, j, k, 2);
      const n = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
      if (n.dot(V(i, j, k)) < 0) g.tri(a, d, c, mat); else g.tri(a, c, d, mat);
    }
    const m = new THREE.Matrix4().compose(V(x, y, z), opt.q || new THREE.Quaternion(), V(1, 1, 1));
    return this.append(g, m);
  }
  append(o, matrix) {
    const base = this.count, nm = new THREE.Matrix3().getNormalMatrix(matrix), v = new THREE.Vector3();
    for (let k = 0; k < o.count; k++) {
      v.set(o.p[3 * k], o.p[3 * k + 1], o.p[3 * k + 2]).applyMatrix4(matrix); this.p.push(v.x, v.y, v.z);
      v.set(o.n[3 * k], o.n[3 * k + 1], o.n[3 * k + 2]).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(o.c[3 * k], o.c[3 * k + 1], o.c[3 * k + 2]);
      this.a.push(o.a[4 * k], o.a[4 * k + 1], o.a[4 * k + 2], o.a[4 * k + 3]);
      this.id.push(o.id[k]);
    }
    for (const t of o.i) this.i.push(base + t);
    this.count += o.count;
    return this;
  }
  cyl(x, y, z, r0, r1, h, seg, mat, opt = {}) {
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, 1, opt.open || false);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), opt.q || new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
    this.add(g, m, mat); g.dispose(); return this;
  }
  sphere(x, y, z, r, mat, ws = 8, hs = 6, scale = null) {
    const g = new THREE.SphereGeometry(r, ws, hs);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), scale || new THREE.Vector3(1, 1, 1));
    this.add(g, m, mat); g.dispose(); return this;
  }
  // straight strut between two points
  beam(a, b, r, mat, seg = 5) {
    const d = new THREE.Vector3().subVectors(b, a), len = d.length();
    if (len < 1e-6) return this;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1, true);
    const m = new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
    this.add(g, m, mat); g.dispose(); return this;
  }
  tube(points, radius, mat, segs = null, radial = 6, closed = false) {
    const curve = new THREE.CatmullRomCurve3(points, closed);
    const g = new THREE.TubeGeometry(curve, segs || points.length * 4, radius, radial, closed);
    this.add(g, new THREE.Matrix4(), mat); g.dispose(); return this;
  }
  lathe(x, y, z, profile, seg, mat) {
    const g = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), seg);
    g.computeVertexNormals();
    const m = new THREE.Matrix4().makeTranslation(x, y, z);
    this.add(g, m, mat); g.dispose(); return this;
  }
  build(extra) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.a, 4));
    g.setAttribute('aId', new THREE.Float32BufferAttribute(this.id, 1));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere();
    if (extra) extra(g);
    return g;
  }
}

// ------------------------------------------------------------------ materials
// Uniforms shared by every G-buffer material.
const SHARED = {
  uTime: { value: 0 },
  uLamp: { value: new THREE.Vector3(-600000, 140000, -500000) },
  uCityFade: { value: 1 },
  uContact: { value: new THREE.Vector4(0, 0, 0, 0) },   // s of needle, c of groove centre, vertical, amount
};

const OBJ_VERT = /* glsl */`
attribute vec3 color;
attribute vec4 aMat;
attribute float aId;
#ifdef HAS_TINT
attribute vec4 aTint;
#endif
varying vec3 vW, vN, vC, vObj;
varying vec4 vM, vTint;
varying float vId;
uniform float uTime;
/*DECL*/
void main(){
  vec3 p = position, n = normal;
  vTint = vec4(0.0);
  #ifdef HAS_TINT
  vTint = aTint;
  #endif
  vC = color; vM = aMat; vId = aId;
  /*ANIM*/
  #ifdef USE_INSTANCING
    vec4 op = instanceMatrix * vec4(p, 1.0);
    vec3 on = mat3(instanceMatrix) * n;
  #else
    vec4 op = vec4(p, 1.0);
    vec3 on = n;
  #endif
  vObj = op.xyz;
  vec4 wp = modelMatrix * op;
  vW = wp.xyz;
  vN = normalize(mat3(modelMatrix) * on);
  gl_Position = projectionMatrix * viewMatrix * wp;
  #ifdef SHADOW_PASS
  vW = (viewMatrix * wp).xyz;
  #endif
}`;

const OBJ_FRAG = /* glsl */`
uniform float uTime;
uniform float uCityFade;
uniform float uDetailScale;
varying vec3 vW, vN, vC, vObj;
varying vec4 vM, vTint;
varying float vId;
${GLSL_COMMON}
${GBUF_OUT}
/*FDECL*/
void main(){
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  vec3 alb = vC; float rough = vM.x, metal = vM.y; float type = floor(vM.w + 0.5);
  vec3 emis = vec3(0.0); float flag = FLAGVAL;
  vec3 P = vObj * uDetailScale;
  // screen-space footprint, to fade procedural detail before it aliases
  float fp = length(fwidth(P)) + 1e-5;
  float k1 = sat(1.0 - fp*1.4), k4 = sat(1.0 - fp*5.0);
  if(type == 1.0){            // carved vinyl: glossy black with tool marks
    float t = vnoise3(P*vec3(3.1,9.0,3.1));
    float t2 = vnoise3(P*0.45);
    rough = clamp(rough + (t-0.5)*0.22*k4 + (t2-0.5)*0.18, 0.06, 0.9);
    alb *= 0.75 + 0.55*t2;
    N = normalize(N + (vec3(vnoise3(P*5.0), vnoise3(P*5.0+7.0), vnoise3(P*5.0+13.0))-0.5)*0.16*k4);
  } else if(type == 2.0){     // mineral: speckled stone
    float s = vnoise3(P*7.0), m = fbm3(P*0.9);
    alb *= 0.65 + 0.7*m; alb = mix(alb, alb*1.9, smoothstep(0.78,0.9,s)*k4); alb *= 1.0 - 0.45*smoothstep(0.7,0.85,vnoise3(P*3.3+4.0))*k1;
    N = normalize(N + (vec3(vnoise3(P*2.7), vnoise3(P*2.7+7.0), vnoise3(P*2.7+13.0))-0.5)*0.55*k1);
  } else if(type == 3.0){     // cloth
    float w = sin(P.x*38.0)*sin(P.y*38.0) + sin(P.z*38.0)*sin(P.y*38.0);
    alb *= 0.82 + 0.1*w*k4 + 0.35*vnoise3(P*1.7);
    flag = 4.0;
  } else if(type == 4.0){     // lint timber / wood grain
    float g = vnoise3(vec3(P.x*1.1, P.y*14.0, P.z*14.0) + vnoise3(P*2.0)*2.0);
    alb *= 0.6 + 0.8*g; rough += (g-0.5)*0.2;
  } else if(type == 6.0){     // lit window: mullions, curtain, a shape inside
    float lit = step(hash12(vec2(vId*13.7, vTint.w*91.3 + 3.1)), 0.62);
    vec3 q = P;
    float curtain = 0.55 + 0.45*vnoise3(q*vec3(2.2,0.35,2.2) + vTint.w*10.0);
    float bars = 1.0 - 0.8*max(smoothstep(0.045,0.02,abs(fract(q.y*1.15+0.3)-0.5)*0.87), 0.0)*k1;
    vec3 warm = mix(vec3(1.0,0.47,0.14), vec3(1.0,0.72,0.36), hash11(vId*3.7+vTint.w*17.0));
    emis = warm * vM.z * lit * curtain * bars * (0.55 + 0.9*hash11(vId*7.1+vTint.w*5.0));
    alb = vec3(0.02, 0.018, 0.016); rough = 0.08;
  } else if(type == 7.0){     // paper lantern: ribs, hot centre
    float rib = 1.0 - 0.45*smoothstep(0.35,0.5,abs(fract(vObj.y*4.2*uDetailScale)-0.5))*k1;
    float core = 0.55 + 0.45*sat(dot(N, normalize(cameraPosition - vW)));
    emis = vC * vM.z * rib * core;
    alb = vC*0.15;
  } else if(type == 8.0){     // lint foliage
    alb *= 0.6 + 0.8*vnoise3(P*2.5);
    flag = 4.0;
  } else if(type == 9.0){     // skin
    flag = 5.0;
  } else if(type == 10.0){    // cobbled paving
    vec2 g = P.xz*1.7; vec2 gi = floor(g + vec2(0.5*mod(floor(g.y),2.0), 0.0)); vec2 gf = fract(g + vec2(0.5*mod(floor(g.y),2.0), 0.0)) - 0.5;
    float h = hash12(gi);
    float gap = smoothstep(0.37, 0.49, max(abs(gf.x), abs(gf.y)));
    alb *= mix(1.0, (0.55 + 0.9*h) * (1.0 - 0.75*gap), k1);
    rough = clamp(rough + (h-0.5)*0.3, 0.12, 0.95);
    N = normalize(N + vec3(gf.x, 0.0, gf.y)*0.55*k4);
  } else if(type == 12.0){    // felt
    alb *= 0.75 + 0.5*vnoise3(P*40.0)*k4 + 0.12*vnoise3(P*4.0);
  } else if(type == 16.0){    // linen lampshade, lit from inside
    float w = 0.5 + 0.5*sin(P.y*3.1)*sin(atan(P.z,P.x)*900.0);
    float slub = vnoise(vec2(atan(P.z,P.x)*45.0, P.y*0.9));
    float h = sat(1.0 - abs(vId - 0.42)*1.1);
    emis = vC * vM.z * (0.55 + 0.7*h*h) * (0.82 + 0.18*w) * (0.72 + 0.55*slub);
    alb = vC*0.3; rough = 0.9;
  }
  /*SURF*/
  if(type != 6.0 && type != 7.0 && type != 16.0 && vM.z > 0.0) emis = vC * vM.z;
  writeG(alb, clamp(rough,0.03,1.0), N, metal, emis, flag, vW);
}`;

const SHADOW_FRAG = /* glsl */`
uniform float uShadowRange;
varying vec3 vW;
out vec4 oDepth;
void main(){ oDepth = vec4(-vW.z / uShadowRange, 0.0, 0.0, 1.0); }`;

const SHADOW_RANGE = { value: 20000 };

function objectMaterial(opt = {}) {
  const defines = { FLAGVAL: (opt.flag ?? FLAG.LIT).toFixed(1) };
  if (opt.tint) defines.HAS_TINT = 1;
  const uniforms = { uTime: SHARED.uTime, uCityFade: SHARED.uCityFade, uDetailScale: { value: opt.detailScale ?? 1 }, ...(opt.uniforms || {}) };
  const vs = OBJ_VERT.replace('/*DECL*/', opt.decl || '').replace('/*ANIM*/', opt.anim || '');
  const fs = OBJ_FRAG.replace('/*FDECL*/', opt.fdecl || '').replace('/*SURF*/', opt.surf || '');
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, defines, side: opt.side ?? THREE.FrontSide });
  mat.userData.shadow = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: SHADOW_FRAG,
    uniforms: { ...uniforms, uShadowRange: SHADOW_RANGE }, defines: { ...defines, SHADOW_PASS: 1 }, side: THREE.DoubleSide,
  });
  return mat;
}

// ------------------------------------------------------------- fullscreen pass
const FSQ = (() => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mesh = new THREE.Mesh(geo, null);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const material = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: 'precision highp float; precision highp sampler2D; in vec2 vUv; layout(location=0) out vec4 oC;\n' + fragmentShader,
    uniforms, depthTest: false, depthWrite: false, ...extra,
  });
  const run = (renderer, mat, target, face = 0) => { mesh.material = mat; renderer.setRenderTarget(target, face); renderer.render(scene, cam); };
  return { material, run };
})();

function makeRT(w, h, opt = {}) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: opt.type ?? THREE.HalfFloatType, format: opt.format ?? THREE.RGBAFormat,
    minFilter: opt.filter ?? THREE.LinearFilter, magFilter: opt.filter ?? THREE.LinearFilter,
    depthBuffer: opt.depth ?? false, stencilBuffer: false, count: opt.count ?? 1,
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping,
  });
}
