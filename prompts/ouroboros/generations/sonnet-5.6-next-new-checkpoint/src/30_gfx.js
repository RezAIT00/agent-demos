// ---------------------------------------------------------------------------
// Renderer, render-target helpers, fullscreen passes, shared noise volumes.
// ---------------------------------------------------------------------------
const QS = new URLSearchParams(location.search);
const RENDER_MODE = QS.has('render');
const OUT_W = 1920, OUT_H = 1080;
const SS = RENDER_MODE ? parseFloat(QS.get('ss') || '1.5') : parseFloat(QS.get('ss') || '1');
const RW = Math.round(OUT_W * SS), RH = Math.round(OUT_H * SS);
const ASPECT = 16 / 9;

const canvas = document.getElementById('c');
canvas.width = OUT_W; canvas.height = OUT_H;
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: false, alpha: false, depth: false, stencil: false,
  powerPreference: 'high-performance', preserveDrawingBuffer: RENDER_MODE,
});
renderer.setPixelRatio(1);
renderer.setSize(OUT_W, OUT_H, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;

function makeRT(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, {
    type: opts.type || THREE.HalfFloatType, format: THREE.RGBAFormat,
    minFilter: opts.nearest ? THREE.NearestFilter : (opts.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter),
    magFilter: opts.nearest ? THREE.NearestFilter : THREE.LinearFilter,
    wrapS: opts.wrap || THREE.ClampToEdgeWrapping, wrapT: opts.wrap || THREE.ClampToEdgeWrapping,
    depthBuffer: !!opts.depth, stencilBuffer: false, generateMipmaps: !!opts.mips,
    samples: opts.samples || 0,
  });
  if (opts.depthTexture) {
    rt.depthBuffer = true;
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
  }
  return rt;
}

const FS_GEO = new THREE.BufferGeometry();
FS_GEO.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
FS_GEO.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const FS_CAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const FS_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;

function fsMaterial(frag, uniforms = {}, extra = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: FS_VERT, fragmentShader: frag, uniforms,
    depthTest: false, depthWrite: false, ...extra,
  });
}
const fsScene = new THREE.Scene();
const fsMesh = new THREE.Mesh(FS_GEO, null);
fsMesh.frustumCulled = false;
fsScene.add(fsMesh);
function fsPass(material, target = null, clear = false) {
  fsMesh.material = material;
  renderer.setRenderTarget(target);
  if (clear) renderer.clear(true, true, false);
  renderer.render(fsScene, FS_CAM);
}

// Rays for fullscreen effects, derived from whatever camera is active.
const RAY_UNIFORMS = () => ({
  uProjInv: { value: new THREE.Matrix4() },
  uCamWorld: { value: new THREE.Matrix4() },
  uCamPos: { value: new THREE.Vector3() },
});
const GLSL_RAY = /* glsl */`
uniform mat4 uProjInv; uniform mat4 uCamWorld; uniform vec3 uCamPos;
vec3 viewRay(vec2 uv){ vec4 p=uProjInv*vec4(uv*2.0-1.0,1.0,1.0); return normalize((uCamWorld*vec4(p.xyz/p.w,0.0)).xyz); }
`;
function setRayUniforms(u, camera) {
  u.uProjInv.value.copy(camera.projectionMatrixInverse);
  u.uCamWorld.value.copy(camera.matrixWorld);
  u.uCamPos.value.copy(camera.position);
}

// One perspective camera per world, all sharing orientation and subpixel jitter.
const WORLD_CAMS = Array.from({ length: 7 }, () => new THREE.PerspectiveCamera(40, ASPECT, 0.1, 100));
const JITTER = { x: 0, y: 0, w: RW, h: RH };
function setCam(camera, pos, quat, fov, near, far) {
  camera.position.copy(pos);
  camera.quaternion.copy(quat);
  camera.fov = fov; camera.aspect = ASPECT; camera.near = near; camera.far = far;
  camera.setViewOffset(JITTER.w, JITTER.h, JITTER.x, JITTER.y, JITTER.w, JITTER.h);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return camera;
}

// Tileable 3D noise volumes, generated on the GPU.
// R: perlin fbm   G: worley (low)   B: worley (high)   A: perlin fbm (other seed)
function makeNoise3D(size) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
  rt.texture.type = THREE.UnsignedByteType;
  rt.texture.format = THREE.RGBAFormat;
  rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping;
  const mat = fsMaterial(GLSL_HASH + /* glsl */`
    uniform float uZ; varying vec2 vUv;
    vec3 wrapv(vec3 p,float per){ return mod(p,per); }
    float gnoise(vec3 p,float per,float seed){
      vec3 i=floor(p), f=fract(p); vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0);
      float r[8];
      for(int k=0;k<8;k++){ vec3 o=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1));
        vec3 g=normalize(hash33(wrapv(i+o,per)+seed)*2.0-1.0); r[k]=dot(g,f-o); }
      return mix(mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y), mix(mix(r[4],r[5],u.x),mix(r[6],r[7],u.x),u.y), u.z);
    }
    float worley(vec3 p,float per){ vec3 b=floor(p), f=fract(p); float d=8.0;
      for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec3 g=vec3(float(i),float(j),float(k)); vec3 r=g+hash33(wrapv(b+g,per)+3.7)-f; d=min(d,dot(r,r)); }
      return sqrt(d); }
    float pfbm(vec3 p,float per,float seed){ float a=0.5,s=0.0; for(int i=0;i<5;i++){ s+=a*gnoise(p,per,seed); p*=2.0; per*=2.0; a*=0.55; } return s; }
    void main(){
      vec3 p=vec3(vUv,uZ);
      float n=pfbm(p*4.0,4.0,0.0)*0.95+0.5;
      float n2=pfbm(p*5.0,5.0,19.0)*0.95+0.5;
      float w1=1.0-(worley(p*6.0,6.0)*0.62+worley(p*12.0,12.0)*0.26+worley(p*24.0,24.0)*0.12);
      float w2=1.0-(worley(p*14.0,14.0)*0.65+worley(p*28.0,28.0)*0.35);
      gl_FragColor=vec4(clamp(n,0.,1.),clamp(w1,0.,1.),clamp(w2,0.,1.),clamp(n2,0.,1.));
    }`, { uZ: { value: 0 } });
  for (let z = 0; z < size; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / size;
    fsMesh.material = mat;
    renderer.setRenderTarget(rt, z);
    renderer.render(fsScene, FS_CAM);
  }
  renderer.setRenderTarget(null);
  mat.dispose();
  return rt.texture;
}

const ASSETS = {};
const W = {};
function buildCommonAssets() {
  ASSETS.noise3 = makeNoise3D(128);
}

// Points material shared by star fields, lamps, sparks: soft round sprites whose
// size is in pixels at 1080p so supersampling does not change the look.
function pointMaterial({ vertex, fragment, uniforms = {}, additive = true, depthTest = true }) {
  return new THREE.ShaderMaterial({
    uniforms: { uPx: { value: SS }, ...uniforms },
    vertexShader: vertex, fragmentShader: fragment,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    transparent: true, depthWrite: false, depthTest,
  });
}

function dataTexture(data, w, h, { float = false, wrap = false, mips = true } = {}) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, float ? THREE.FloatType : THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = mips && !float ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.generateMipmaps = mips && !float;
  tex.wrapS = tex.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function canvasTexture(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  return t;
}
