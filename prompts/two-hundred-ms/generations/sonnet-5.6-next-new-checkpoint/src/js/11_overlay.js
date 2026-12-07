// ------------------------------------------------------------------ geometry overlays (lines, particles)
// Overlays share the ray tracer's camera exactly, and are depth tested by hand against the
// view depth the scene shader stored in its alpha channel. Output is premultiplied: rgb is
// emitted light, alpha is how much of the background it hides.
const OVER_PRELUDE = `
precision highp float;
uniform vec3 uRo; uniform mat3 uCamM; uniform float uTanFov, uTime, uEvent, uFocus; uniform vec2 uRes, uJitter;
vec3 toView(vec3 wp) { vec3 r = wp - uRo; return vec3(dot(r, uCamM[0]), dot(r, uCamM[1]), dot(r, uCamM[2])); }
vec4 project(vec3 v) {
  float aspect = uRes.x / uRes.y;
  float z = max(v.z, 1e-6);
  vec2 ndc = vec2(v.x / (uTanFov * aspect), v.y / uTanFov) / z - 2.0 * uJitter / uRes;
  return v.z > 1e-5 ? vec4(ndc * v.z, 0.0, v.z) : vec4(2.0, 2.0, 2.0, 1.0);
}
float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
`;
const OVER_FRAG_PRELUDE = `
precision highp float;
uniform sampler2D tScene; uniform float uFocus; uniform vec2 uRes;
out vec4 o;
// 1 where visible, fading to 0 behind the surface the ray tracer found
float visible(float viewZ, float soft) {
  float s = texelFetch(tScene, ivec2(gl_FragCoord.xy), 0).a * uFocus;
  return clamp((s - viewZ) / max(soft, 1e-6) + 1.0, 0.0, 1.0);
}
`;

function overlayUniforms(extra = {}) {
  return {
    uRo: { value: new THREE.Vector3() }, uCamM: { value: new THREE.Matrix3() }, uTanFov: { value: 0.5 }, uTime: { value: 0 }, uEvent: { value: 0 },
    uFocus: { value: 1 }, uRes: { value: new THREE.Vector2() }, uJitter: { value: new THREE.Vector2() }, tScene: { value: null }, ...extra,
  };
}

function overlayMaterial(vert, frag, extra = {}, matExtra = {}) {
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: OVER_PRELUDE + vert,
    fragmentShader: OVER_FRAG_PRELUDE + frag,
    uniforms: overlayUniforms(extra),
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    side: THREE.DoubleSide, ...matExtra,
  });
}

// Instanced strip of `segs` quads. Attributes are per instance (itemSize 4 each).
function stripGeometry(count, segs, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) pos.push(i / segs, -1, 0, i / segs, 1, 0);
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  for (const [name, data] of Object.entries(attrs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(data, 4));
  g.instanceCount = count;
  return g;
}
// Instanced quads (billboards). position.xy in [-1,1].
function quadGeometry(count, attrs) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, data] of Object.entries(attrs)) g.setAttribute(name, new THREE.InstancedBufferAttribute(data, 4));
  g.instanceCount = count;
  return g;
}

const OVERLAY_SCENES = [];
function makeOverlayScene(meshes) {
  const s = new THREE.Scene();
  OVERLAY_SCENES.push(s);
  for (const m of meshes) { m.frustumCulled = false; s.add(m); }
  return s;
}

// Draw `overlayScene` over a scene layer into the engine's overlay target.
function drawOverlay(engine, overlayScene, layer, sceneTarget, jitter, setExtra) {
  const r = engine.renderer, T = engine.targets.over;
  for (const mesh of overlayScene.children) {
    const u = mesh.material.uniforms;
    engine.setCamera(u, layer, sceneTarget.width, sceneTarget.height, jitter);
    u.tScene.value = sceneTarget.texture;
    if (setExtra) setExtra(u, mesh);
  }
  r.setRenderTarget(T);
  r.setClearColor(0x000000, 0);
  r.clear(true, false, false);
  r.render(overlayScene, engine.fsCam);
  return true;
}
