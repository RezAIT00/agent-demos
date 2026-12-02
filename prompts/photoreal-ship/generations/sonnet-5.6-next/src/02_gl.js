// ---------------------------------------------------------------------------
// Thin WebGL2 helpers on top of three.js: raw GLSL3 materials, fullscreen
// passes, render targets and the shared uniform block.
// ---------------------------------------------------------------------------
let renderer = null;
const GLSL_PREC = `precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler3D;
precision highp sampler2DArray;
`;
const quadGeo = new THREE.BufferGeometry();
quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const quadCam = new THREE.Camera();
const quadMesh = new THREE.Mesh(quadGeo, new THREE.MeshBasicMaterial());
quadMesh.frustumCulled = false;
const quadScene = new THREE.Scene();
quadScene.add(quadMesh);
quadScene.matrixWorldAutoUpdate = false;

const VS_QUAD = GLSL_PREC + `in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.0,1.0); }`;

function fsMat(frag, uniforms = {}, opts = {}) {
  return new THREE.RawShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: VS_QUAD, fragmentShader: GLSL_PREC + 'in vec2 vUv;\n' + frag,
    uniforms, depthTest: false, depthWrite: false,
  }, opts));
}
function runPass(mat, target = null, layer = 0) {
  quadMesh.material = mat;
  renderer.setRenderTarget(target, layer);
  renderer.render(quadScene, quadCam);
}

function makeRT(w, h, o = {}) {
  const opts = {
    type: o.type || THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: o.min || (o.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter),
    magFilter: o.mag || THREE.LinearFilter, depthBuffer: !!o.depth, stencilBuffer: false,
    generateMipmaps: !!o.mip, wrapS: o.wrap || THREE.ClampToEdgeWrapping, wrapT: o.wrap || THREE.ClampToEdgeWrapping,
    count: o.count || 1,
  };
  if (o.nearest) { opts.minFilter = THREE.NearestFilter; opts.magFilter = THREE.NearestFilter; }
  const rt = new THREE.WebGLRenderTarget(w, h, opts);
  const list = rt.textures || [rt.texture];
  list.forEach((tx, i) => {
    if (o.types && o.types[i]) tx.type = o.types[i];
    tx.anisotropy = o.aniso || 1;
    tx.generateMipmaps = !!o.mip;
  });
  if (o.depthTex) {
    rt.depthBuffer = true;
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    rt.depthTexture.format = THREE.DepthFormat;
    rt.depthTexture.minFilter = THREE.NearestFilter;
    rt.depthTexture.magFilter = THREE.NearestFilter;
  }
  return rt;
}

function dataTex(data, w, h, o = {}) {
  const tx = new THREE.DataTexture(data, w, h, o.format || THREE.RGBAFormat, o.type || THREE.FloatType);
  tx.minFilter = o.min || THREE.NearestFilter; tx.magFilter = o.mag || THREE.NearestFilter;
  tx.wrapS = tx.wrapT = o.wrap || THREE.ClampToEdgeWrapping;
  tx.needsUpdate = true;
  return tx;
}

// ---- shared uniforms (one object per uniform, shared by reference) ----
const U = {};
function defU(name, value) { U[name] = { value }; return U[name]; }
function pickU(names, extra = {}) {
  const o = {};
  for (const n of names) { if (!U[n]) throw new Error('unknown shared uniform ' + n); o[n] = U[n]; }
  return Object.assign(o, extra);
}
// Collect the shared uniforms that a shader source actually declares.
function autoUniforms(src, extra = {}) {
  const o = {};
  const re = /uniform\s+(?:highp\s+|mediump\s+|lowp\s+)?\w+\s+([^;{}]+);/g;
  let m;
  while ((m = re.exec(src))) for (const part of m[1].split(',')) { const n = part.trim().replace(/\[.*$/, ''); if (U[n]) o[n] = U[n]; }
  return Object.assign(o, extra);
}
function fsPass(frag, extra = {}, opts = {}) { return fsMat(frag, autoUniforms(frag, extra), opts); }

const GLSL_COMMON = `
#define PI 3.14159265359
#define TAU 6.28318530718
float saturate1(float x){ return clamp(x,0.0,1.0); }
vec3 saturate3(vec3 x){ return clamp(x,0.0,1.0); }
float hash11(float p){ p = fract(p*0.1031); p *= p+33.33; p *= p+p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
float hash13(vec3 p3){ p3 = fract(p3*0.1031); p3 += dot(p3, p3.zyx+31.32); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec3 hash33(vec3 p3){ p3 = fract(p3*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yxx)*p3.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1,0)),u.x), mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),u.x), u.y); }
float vnoise3(vec3 p){ vec3 i=floor(p), f=fract(p); vec3 u=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),u.x), mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),u.x),u.y),
             mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),u.x), mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),u.x),u.y), u.z); }
float luma(vec3 c){ return dot(c, vec3(0.2126,0.7152,0.0722)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
`;
