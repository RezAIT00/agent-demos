// ---------------------------------------------------------------------------
// core.js — renderer, fullscreen passes, render targets, noise textures.
// Depth convention: scene G-buffer uses reversed-Z (EXT_clip_control, near=1,
// far=0, infinite far plane); shadow maps use a conventional 0..1 depth.
// ---------------------------------------------------------------------------
let renderer = null;
let gl = null;
let NOISE3 = null;
let GPU_INFO = '';

const fsCamera = new THREE.Camera();
const fsGeometry = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
})();

const FS_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

function initRenderer(canvas) {
  const ctx = canvas.getContext('webgl2', {
    antialias: false, alpha: false, depth: false, stencil: false,
    preserveDrawingBuffer: true, powerPreference: 'high-performance',
  });
  if (!ctx) throw new Error('WebGL2 is not available');
  renderer = new THREE.WebGLRenderer({ canvas, context: ctx });
  renderer.autoClear = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  gl = renderer.getContext();
  if (!gl.getExtension('EXT_color_buffer_float')) throw new Error('Float render targets unsupported');
  gl.getExtension('OES_texture_float_linear');
  const clip = gl.getExtension('EXT_clip_control');
  if (!clip) throw new Error('EXT_clip_control unsupported (needed for reversed depth)');
  clip.clipControlEXT(clip.LOWER_LEFT_EXT, clip.ZERO_TO_ONE_EXT);
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  GPU_INFO = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  return renderer;
}

function makeMaterial(opts) {
  return new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3 }, opts));
}

// Fullscreen pass wrapper.
function makePass(fragmentShader, uniforms = {}, extra = {}) {
  const mat = makeMaterial(Object.assign({
    vertexShader: FS_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false,
  }, extra));
  const mesh = new THREE.Mesh(fsGeometry, mat);
  mesh.frustumCulled = false;
  return {
    mat,
    u: mat.uniforms,
    render(target, face) {
      renderer.setRenderTarget(target, face);
      renderer.render(mesh, fsCamera);
    },
  };
}

function makeRT(w, h, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(w, h, Object.assign({
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  }, opts));
  rt.texture.generateMipmaps = false;
  return rt;
}

function clearTarget(rt, color = 0x000000, alpha = 0) {
  renderer.setRenderTarget(rt);
  renderer.setClearColor(color, alpha);
  renderer.clear(true, false, false);
}

// ---------------- 3D noise texture (generated on the GPU) --------------------
function makeNoise3D(size = 128) {
  const rt = new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false });
  const tex = rt.texture;
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const pass = makePass(/* glsl */ `
    ${GLSL_COMMON}
    in vec2 vUv;
    uniform float uSlice;
    layout(location = 0) out vec4 o;
    vec3 grad(vec3 i, float per, float seed) {
      i = mod(i, per);
      return normalize(hash33(i + seed * 19.19 + 3.7) * 2.0 - 1.0);
    }
    float perlinT(vec3 p, float per, float seed) {
      vec3 i = floor(p), f = fract(p);
      vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      float r = 0.0;
      float v[8];
      for (int k = 0; k < 8; k++) {
        vec3 c = vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1));
        v[k] = dot(grad(i + c, per, seed), f - c);
      }
      return mix(mix(mix(v[0], v[1], u.x), mix(v[2], v[3], u.x), u.y),
                 mix(mix(v[4], v[5], u.x), mix(v[6], v[7], u.x), u.y), u.z);
    }
    float worleyT(vec3 p, float per) {
      vec3 i = floor(p), f = fract(p);
      float md = 8.0;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec3 c = vec3(x, y, z);
        vec3 pt = c + hash33(mod(i + c, per) + 11.1) - f;
        md = min(md, dot(pt, pt));
      }
      return sqrt(md);
    }
    void main() {
      vec3 p = vec3(vUv, uSlice);
      float f = 0.0, a = 1.0, fr = 4.0;
      for (int i = 0; i < 4; i++) { f += a * perlinT(p * fr, fr, float(i)); a *= 0.55; fr *= 2.0; }
      float w = worleyT(p * 8.0, 8.0);
      float hi = perlinT(p * 16.0, 16.0, 7.0);
      float lo = perlinT(p * 4.0, 4.0, 11.0);
      o = vec4(sat(f * 0.55 + 0.5), sat(w), sat(hi * 0.75 + 0.5), sat(lo * 0.75 + 0.5));
    }`, { uSlice: { value: 0 } });
  for (let i = 0; i < size; i++) {
    pass.u.uSlice.value = (i + 0.5) / size;
    pass.render(rt, i);
  }
  renderer.setRenderTarget(null);
  return tex;
}

// Tiled fullscreen rendering to avoid long single draw calls.
function renderTiled(pass, rt, nx, ny, face) {
  rt.scissorTest = true;
  const w = rt.width, h = rt.height;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x0 = Math.floor((i * w) / nx), x1 = Math.floor(((i + 1) * w) / nx);
      const y0 = Math.floor((j * h) / ny), y1 = Math.floor(((j + 1) * h) / ny);
      rt.scissor.set(x0, y0, x1 - x0, y1 - y0);
      pass.render(rt, face);
      gl.flush();
    }
  }
  rt.scissorTest = false;
  rt.scissor.set(0, 0, w, h);
}
