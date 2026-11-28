// WP-E dev-scene stage: starfield/nebula/planet backdrop (own shader, near pass), sun + env, orbiting camera rig, URL-param driven.
import * as THREE from 'three';
import { makeShipEnvironment } from './index.js';

const V3 = THREE.Vector3;

const SKY_VS = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY_FS = /* glsl */ `
varying vec3 vD; uniform vec3 uSun; uniform vec3 uPlanet; uniform float uStars;
float h31(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.07 + 11.3; a *= 0.5; } return s; }
vec3 hash3(vec3 p){ return fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))) * 43758.5453); }
float stars(vec3 d, float s, float thr){ vec3 g = d * s; vec3 id = floor(g); vec3 f = fract(g) - 0.5; vec3 r = hash3(id); float on = step(thr, r.x); vec3 o = (r - 0.5) * 0.7; float dd = length(f - o); return on * exp(-dd * dd * 90.0) * (0.4 + 2.2 * r.y); }
void main(){
  vec3 d = normalize(vD);
  vec3 c = vec3(0.004, 0.005, 0.012);
  float band = exp(-pow(dot(d, normalize(vec3(0.3, 0.9, -0.25))) * 3.2, 2.0));
  float n1 = fbm(d * 2.6 + 3.0), n2 = fbm(d * 5.5 - 7.0);
  c += vec3(0.30, 0.10, 0.42) * smoothstep(0.35, 0.85, n1) * (0.25 + 0.75 * band);
  c += vec3(0.04, 0.30, 0.46) * smoothstep(0.4, 0.9, n2) * (0.15 + 0.85 * band) * 0.8;
  c += vec3(0.9, 0.7, 0.55) * 0.12 * band * (0.4 + n2);
  float st = stars(d, 70.0, 0.9) + stars(d, 140.0, 0.93) * 0.8 + stars(d, 260.0, 0.95) * 0.7;
  c += vec3(0.85, 0.92, 1.0) * st * uStars * (0.3 + band);
  // planet limb (big, lit by the sun)
  float pd = dot(d, uPlanet);
  float rho = 0.93;
  if (pd > rho) {
    float t = (pd - rho) / (1.0 - rho);
    vec3 pn = normalize(d - uPlanet * pd * 0.0);
    float lit = clamp(dot(normalize(d * 1.0 - uPlanet * rho * 0.9), uSun) * 0.9 + 0.35, 0.0, 1.0);
    float terr = fbm(d * 18.0);
    vec3 ground = mix(vec3(0.06, 0.13, 0.28), vec3(0.28, 0.22, 0.14), smoothstep(0.45, 0.6, terr));
    float cl = smoothstep(0.5, 0.75, fbm(d * 30.0 + 4.0));
    ground = mix(ground, vec3(0.9, 0.92, 0.95), cl * 0.8);
    c = ground * lit * 3.2 * smoothstep(0.0, 0.06, t) * 0.8;
    c += vec3(0.25, 0.5, 1.0) * exp(-t * 14.0) * 1.3 * (0.2 + lit);
  } else {
    float g = exp(-(rho - pd) * 90.0);
    c += vec3(0.2, 0.45, 1.0) * g * 1.5 * (0.15 + clamp(dot(d, uSun) * 0.5 + 0.5, 0.0, 1.0));
  }
  float sd = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.9, 0.7) * (pow(sd, 3000.0) * 400.0 + pow(sd, 120.0) * 2.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export const VIEWS = {
  three: { az: 142, el: 14, d: 1.15, ty: 0.0 },
  hero: { az: 150, el: 8, d: 0.95, ty: 0.0 },
  low: { az: 128, el: -9, d: 1.25, ty: 0.1 },
  side: { az: 90, el: 3, d: 2.0, ty: 0 },
  front: { az: 180, el: 4, d: 2.2, ty: 0 },
  top: { az: 0, el: 88, d: 2.0, ty: 0 },
  rear: { az: 8, el: 10, d: 1.4, ty: 0 },
  chase: { az: 0, el: 9, d: 1.0, ty: 0.05 },
  close: { az: 128, el: 20, d: 0.42, ty: 0, tz: -0.26 },
  engine: { az: 25, el: 8, d: 0.55, ty: 0, tz: 0.4, tx: 0.12 },
  cockpit: { az: 160, el: 26, d: 0.34, ty: 0.02, tz: -0.25 },
  under: { az: 150, el: -35, d: 1.4, ty: 0 },
};

export function setupStage(engine, p, opts = {}) {
  engine.scene.environment = makeShipEnvironment(engine.renderer);
  engine.fov = +(p.fov || 34);
  const sunPresets = { front: [0.55, 0.62, -0.5], back: [0.5, 0.55, 0.65], side: [0.95, 0.35, 0.1], top: [0.1, 0.95, 0.2], rim: [-0.6, 0.35, 0.72] };
  const sd = (sunPresets[p.sun || 'front'] || sunPresets.front);
  engine.sunDirUniv.set(sd[0], sd[1], sd[2]).normalize();
  engine.sunColor.set(3.4, 3.15, 2.8).multiplyScalar(+(p.sunk || 1));
  if (p.exp) { engine.post.auto = false; engine.post.exposure = +p.exp; }
  if (p.rim !== '0') { const rim = new THREE.DirectionalLight(0x78b0ff, +(p.rimk || 2.2)); rim.position.set(-0.75, 0.35, 0.8); engine.scene.add(rim, rim.target); }
  // sky dome
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false,
    uniforms: { uSun: { value: engine.sunDirUniv.clone() }, uPlanet: { value: new V3(-0.5, -0.28, -0.8).normalize() }, uStars: { value: 1 } },
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), skyMat);
  sky.renderOrder = -100; sky.frustumCulled = false;
  engine.scene.add(sky);
  const rig = { az: 0, el: 0, d: 40, target: new V3(), len: 26 };
  const view = VIEWS[p.view || opts.view || 'three'] || VIEWS.three;
  const state = { az: p.az != null ? +p.az : view.az, el: p.el != null ? +p.el : view.el, dist: view.d, view };
  const eye = new V3(), up = new V3(0, 1, 0), m4 = new THREE.Matrix4(), tgt = new V3();
  engine.addSystem({
    order: 40,
    update(dt) {
      if (p.orbit) state.az += dt * +p.orbit;
      const L = rig.len, d = (p.dist != null ? +p.dist : state.dist * L);
      const a = THREE.MathUtils.degToRad(state.az), e = THREE.MathUtils.degToRad(state.el);
      tgt.set((view.tx || 0) * L + rig.target.x, (view.ty || 0) * L + rig.target.y, (view.tz || 0) * L + rig.target.z);
      eye.set(tgt.x + Math.sin(a) * Math.cos(e) * d, tgt.y + Math.sin(e) * d, tgt.z + Math.cos(a) * Math.cos(e) * d);
      engine.camPos.copy(eye);
      m4.lookAt(eye, tgt, up);
      engine.camQuat.setFromRotationMatrix(m4);
      sky.position.set(0, 0, 0);
    },
    sync() { sky.position.set(0, 0, 0); },
  });
  const stage = { rig, state, sky, skyMat, shadow: null };
  if (p.shadows !== '0' && !opts.noShadows) {
    const r = engine.renderer; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    const sun = engine.sunLight; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    stage.shadow = { sun };
  }
  return stage;
}

export function trackModel(engine, model, stage, pos = new V3(), p = {}) {
  stage.rig.len = Math.max(model.length, model.radius * 1.55);
  if (stage.shadow) {
    const sun = stage.shadow.sun, R = model.radius * 1.15, cam = sun.shadow.camera;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 0.5; cam.far = R * 5; cam.updateProjectionMatrix();
    const orig = engine._updateLights.bind(engine);
    engine._updateLights = () => {
      orig();
      sun.target.position.copy(model.group.position);
      sun.position.copy(model.group.position).addScaledVector(engine.sunDirUniv, R * 2.4);
      sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
      engine.renderer.shadowMap.needsUpdate = true;
    };
  }
  engine.scene.add(model.group);
  engine.addSystem({
    order: 30,
    update(dt) { model.update(dt, engine); },
    sync(e) { e.rel(pos, model.group.position); },
  });
}
