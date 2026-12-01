// Procedural fire, smoke, steam and sparks (GLSL). Drawn in screen-pixel space (x right, y down)
// as HDR layers added over the accumulated 3D render.
import * as THREE from 'three';
import { NOISE } from '../core/glsl.js';
import { rng, noise3 } from '../core/util.js';

export const fxCamera = new THREE.OrthographicCamera(0, 1920, 0, -1080, -10, 10);

const VERT = /* glsl */`
out vec2 vUv; out vec2 vPx; in vec2 aLocal; out vec2 vLocal;
void main(){ vUv = uv; vPx = vec2(position.x, -position.y); vLocal = aLocal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

const HEAD = /* glsl */`
precision highp float; layout(location=0) out highp vec4 outColor;
in vec2 vUv; in vec2 vPx; in vec2 vLocal;
uniform float uTime, uSeed, uIntensity, uAlpha, uDots, uOcc;
uniform sampler2D tDepth; uniform vec2 uCamNF;
uniform vec3 uC0, uC1, uC2, uC3;
${NOISE}
vec3 ramp(float h){
  vec3 c = mix(vec3(0.0), uC0, smoothstep(0.0, 0.28, h));
  c = mix(c, uC1, smoothstep(0.28, 0.55, h));
  c = mix(c, uC2, smoothstep(0.55, 0.8, h));
  return mix(c, uC3, smoothstep(0.8, 1.15, h));
}
float occlusion(){
  if(uOcc <= 0.0) return 1.0;
  float d = texture(tDepth, gl_FragCoord.xy/vec2(1920.0,1080.0)).r;
  return d < 0.99999 ? 1.0 - uOcc : 1.0;
}
float dotMask(){
  if(uDots <= 0.0) return 1.0;
  vec2 q = vPx; float row = floor(q.y/4.6); q.x += mod(row,2.0)*2.9;
  vec2 f = vec2(mod(q.x,5.8)-2.9, mod(q.y,4.6)-2.3);
  return mix(1.0, 0.25 + 1.25*(1.0 - smoothstep(1.4, 2.5, length(f))), uDots);
}
`;

const PREMULT = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

function fxMat(frag, uniforms, extra = {}) {
  const base = {
    uTime: { value: 0 }, uSeed: { value: 1 }, uIntensity: { value: 1 }, uAlpha: { value: 0.35 }, uDots: { value: 0 }, uOcc: { value: 0 },
    tDepth: { value: null }, uCamNF: { value: new THREE.Vector2(1, 1000) },
    uC0: { value: new THREE.Vector3(0.16, 0.025, 0.004) }, uC1: { value: new THREE.Vector3(0.75, 0.2, 0.03) },
    uC2: { value: new THREE.Vector3(1.25, 0.58, 0.16) }, uC3: { value: new THREE.Vector3(1.6, 1.3, 0.85) },
  };
  for (const k in uniforms) base[k] = { value: uniforms[k] };
  return new THREE.ShaderMaterial(Object.assign({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: HEAD + frag, uniforms: base,
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  }, PREMULT, extra));
}

function setColors(m, colors) {
  if (!colors) return;
  colors.forEach((c, i) => m.uniforms['uC' + i].value.set(...c));
}

// a turbulent bank of fire filling a quad (x0,y0)-(x1,y1). Flames rise toward -y.
const FIELD = /* glsl */`
uniform vec2 uSize; uniform float uScale, uSpeed, uThresh, uStretch, uRise, uEdge, uDrift, uSharp;
void main(){
  vec2 uv = vUv;                        // v: 0 bottom -> 1 top
  vec2 p = (uv*uSize)/uScale; p.y /= uStretch;
  float t = uTime*uSpeed;
  vec3 q = vec3(p.x - t*uDrift, p.y - t, uSeed + t*0.18);
  vec2 w = vec2(fbm2o(q*0.8), fbm2o(q*0.8 + vec3(5.2,1.3,2.8)));
  float f = fbm(q + vec3(w*1.15, 0.0));
  float f2 = fbm2o(q*2.3 + vec3(w*1.7, 3.0));
  float edgeX = smoothstep(0.0, uEdge, uv.x + w.x*uEdge*0.6) * smoothstep(0.0, uEdge, 1.0-uv.x + w.y*uEdge*0.6);
  float hgt = uv.y + w.y*0.22;
  float body = smoothstep(0.0, 0.14, uv.y + 0.05 + w.x*0.08) * (1.0 - smoothstep(uRise*0.35, uRise, hgt));
  float heat = (f*1.35 + f2*0.45 + 0.52 - uThresh) * 1.0;
  heat = heat * edgeX * body + (body*edgeX - 0.55)*0.35;
  float dens = smoothstep(0.02, uSharp, heat);
  vec3 col = ramp(heat*1.18) * uIntensity;
  float k = dens * occlusion() * dotMask();
  outColor = vec4(col*k, clamp(dens*uAlpha*occlusion(), 0.0, 1.0));
}`;

export function flameField({ x0, y0, x1, y1, seed = 1, scale = 90, speed = 0.12, thresh = 0.25, stretch = 1.8, rise = 1.0, edge = 0.2, drift = 0, sharp = 0.45, intensity = 1, alpha = 0.35, dots = 0, occ = 0, colors } = {}) {
  const m = fxMat(FIELD, { uSize: new THREE.Vector2(x1 - x0, y1 - y0), uScale: scale, uSpeed: speed, uThresh: thresh, uStretch: stretch, uRise: rise, uEdge: edge, uDrift: drift, uSharp: sharp });
  Object.assign(m.uniforms.uSeed, { value: seed });
  m.uniforms.uIntensity.value = intensity; m.uniforms.uAlpha.value = alpha; m.uniforms.uDots.value = dots; m.uniforms.uOcc.value = occ;
  setColors(m, colors);
  const geo = new THREE.PlaneGeometry(1, 1);
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false;
  mesh.userData.setRect = (a, b, c, d) => {
    mesh.position.set((a + c) / 2, -(b + d) / 2, 0);
    mesh.scale.set(c - a, d - b, 1);
    m.uniforms.uSize.value.set(c - a, d - b);
  };
  mesh.userData.setRect(x0, y0, x1, y1);
  mesh.userData.u = m.uniforms;
  return mesh;
}

// a flame tongue following a spine (list of [x, y, halfWidth]); uv.y runs from root (0) to tip (1)
const TONGUE = /* glsl */`
uniform float uScale, uSpeed, uSoft, uLen;
void main(){
  float a = vUv.x*2.0 - 1.0, v = vUv.y;
  float t = uTime*uSpeed;
  vec3 q = vec3(vLocal.x/uScale, vLocal.y/(uScale*2.4) - t, uSeed + t*0.2);
  vec2 w = vec2(fbm2o(q*0.9), fbm2o(q*0.9+vec3(3.1,7.7,1.2)));
  float f = fbm(q + vec3(w, 0.0));
  float d = abs(a + w.x*0.55);
  float body = 1.0 - smoothstep(1.0 - uSoft, 1.0, d);
  float ends = smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.55, 1.0, v + w.y*0.2));
  float core = 1.0 - smoothstep(0.0, 0.85, d);
  float heat = body*ends*(0.5 + 0.34*core + 0.55*f);
  vec3 col = ramp(heat*1.15)*uIntensity;
  float dens = smoothstep(0.03, 0.55, heat);
  float k = dens*occlusion()*dotMask();
  outColor = vec4(col*k, clamp(dens*uAlpha*occlusion(), 0.0, 1.0));
}`;

export function flameTongue({ seed = 2, scale = 60, speed = 0.16, soft = 0.7, intensity = 1, alpha = 0.3, dots = 0, occ = 0, colors, segs = 48 } = {}) {
  const m = fxMat(TONGUE, { uScale: scale, uSpeed: speed, uSoft: soft, uLen: 1 });
  m.uniforms.uSeed.value = seed; m.uniforms.uIntensity.value = intensity; m.uniforms.uAlpha.value = alpha;
  m.uniforms.uDots.value = dots; m.uniforms.uOcc.value = occ;
  setColors(m, colors);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((segs + 1) * 2 * 3), uv = new Float32Array((segs + 1) * 2 * 2), local = new Float32Array((segs + 1) * 2 * 2);
  const idx = [];
  for (let i = 0; i < segs; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aLocal', new THREE.BufferAttribute(local, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false;
  mesh.userData.u = m.uniforms;
  mesh.userData.setSpine = (spine, jitter = 0, time = 0) => {
    const curve = new THREE.CatmullRomCurve3(spine.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
    let len = 0, prev = null;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const c = curve.getPoint(t), tg = curve.getTangent(t);
      if (prev) len += Math.hypot(c.x - prev.x, c.y - prev.y);
      prev = c;
      const tl = Math.hypot(tg.x, tg.y) || 1;
      const nx = -tg.y / tl, ny = tg.x / tl;
      const jx = jitter * noise3(t * 4 + seed, time * 0.35, 0.5), w = Math.max(2, c.z);
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1;
        const k = i * 2 + s;
        pos.set([c.x + nx * (w * side + jx), -(c.y + ny * (w * side + jx)), 0], k * 3);
        uv.set([s, t], k * 2);
        local.set([side * w, len], k * 2);
      }
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.uv.needsUpdate = true; geo.attributes.aLocal.needsUpdate = true;
  };
  return mesh;
}

// soft radial glow (additive)
const GLOW = /* glsl */`
uniform float uPow;
void main(){ vec2 d = vUv*2.0-1.0; float r = length(d);
  float n = 1.0 + 0.25*fbm2o(vec3(vPx*0.008, uTime*0.05 + uSeed));
  float a = pow(max(0.0, 1.0 - r*n), uPow);
  outColor = vec4(uC2*uIntensity*a*occlusion(), a*uAlpha); }`;
export function glow({ x, y, rx, ry, color = [1.0, 0.45, 0.12], intensity = 1, pow = 2, alpha = 0, occ = 0 } = {}) {
  const m = fxMat(GLOW, { uPow: pow });
  m.uniforms.uC2.value.set(...color); m.uniforms.uIntensity.value = intensity; m.uniforms.uAlpha.value = alpha; m.uniforms.uOcc.value = occ;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.userData.set = (cx, cy, a, b) => { mesh.position.set(cx, -cy, 0); mesh.scale.set(a, b, 1); };
  mesh.userData.set(x, y, rx, ry);
  mesh.userData.u = m.uniforms;
  return mesh;
}

// drifting steam / smoke puff
const SMOKE = /* glsl */`
uniform float uScale, uSpeed;
void main(){ vec2 d = vUv*2.0-1.0;
  vec3 q = vec3(vPx.x/uScale, vPx.y/uScale + uTime*uSpeed, uSeed + uTime*uSpeed*0.3);
  vec2 w = vec2(fbm2o(q), fbm2o(q+vec3(4.0,2.0,1.0)));
  float f = fbm(q + vec3(w*1.4, 0.0));
  float a = smoothstep(-0.12, 0.55, f) * (1.0 - smoothstep(0.35, 1.0, length(d + w*0.35)));
  a *= uAlpha*occlusion();
  outColor = vec4(uC2*uIntensity*a, a); }`;
export function smoke({ x, y, rx, ry, seed = 3, scale = 120, speed = 0.05, color = [0.5, 0.45, 0.4], alpha = 0.3, occ = 0 } = {}) {
  const m = fxMat(SMOKE, { uScale: scale, uSpeed: speed });
  m.uniforms.uSeed.value = seed; m.uniforms.uC2.value.set(...color); m.uniforms.uAlpha.value = alpha; m.uniforms.uOcc.value = occ;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.userData.set = (cx, cy, a, b) => { mesh.position.set(cx, -cy, 0); mesh.scale.set(a, b, 1); };
  mesh.userData.set(x, y, rx, ry);
  mesh.userData.u = m.uniforms;
  return mesh;
}

// seeded spark / ember particles: closed-form positions from the frame number
const SPARK = /* glsl */`
in float vA;
void main(){ vec2 d = vUv*2.0-1.0; float a = pow(max(0.0,1.0-length(d)), 1.6)*vA; outColor = vec4(uC2*uIntensity*a, 0.0); }`;
export function sparks({ n = 80, seed = 5, box = [0, 0, 1920, 1080], vel = [0, -6], jitter = 4, size = [1.2, 3.5], color = [1.6, 0.7, 0.22], life = 24, intensity = 1 } = {}) {
  const r = rng(seed);
  const parts = Array.from({ length: n }, () => ({ x: r(), y: r(), vx: vel[0] + (r() - 0.5) * jitter * 2, vy: vel[1] + (r() - 0.5) * jitter * 2, ph: r() * life, s: size[0] + r() * r() * (size[1] - size[0]), l: life * (0.6 + r() * 0.8), w: r() * 6.28 }));
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 4 * 3), uv = new Float32Array(n * 4 * 2), al = new Float32Array(n * 4);
  const idx = [];
  for (let i = 0; i < n; i++) {
    uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8);
    const a = i * 4; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(al, 1));
  geo.setIndex(idx);
  const m = fxMat(SPARK, {});
  m.uniforms.uC2.value.set(...color); m.uniforms.uIntensity.value = intensity;
  m.vertexShader = `in float aAlpha; out float vA; out vec2 vUv; out vec2 vPx; out vec2 vLocal;
    void main(){ vUv = uv; vPx = vec2(position.x,-position.y); vLocal = vec2(0.0); vA = aAlpha; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;
  const mesh = new THREE.Mesh(geo, m);
  mesh.frustumCulled = false;
  mesh.userData.u = m.uniforms;
  mesh.userData.update = (f) => {
    const [bx0, by0, bx1, by1] = box;
    parts.forEach((p, i) => {
      const age = ((f + p.ph) % p.l);
      const k = age / p.l;
      const cx = bx0 + p.x * (bx1 - bx0) + p.vx * age + Math.sin(age * 0.3 + p.w) * 4;
      const cy = by0 + p.y * (by1 - by0) + p.vy * age;
      const dx = p.vx + Math.cos(age * 0.3 + p.w) * 1.2, dy = p.vy;
      const sp = Math.hypot(dx, dy) || 1;
      const ux = dx / sp, uy = dy / sp;
      const L = p.s * (1 + sp * 0.22), Wd = p.s;
      const q = [[-L, -Wd], [L, -Wd], [-L, Wd], [L, Wd]];
      q.forEach(([a, b], j) => pos.set([cx + ux * a - uy * b, -(cy + uy * a + ux * b), 0], (i * 4 + j) * 3));
      const fade = Math.min(1, k * 5) * (1 - k);
      for (let j = 0; j < 4; j++) al[i * 4 + j] = fade;
    });
    geo.attributes.position.needsUpdate = true; geo.attributes.aAlpha.needsUpdate = true;
  };
  return mesh;
}

export function setTime(fxScene, t) {
  fxScene.traverse((o) => { if (o.isMesh && o.userData.u) o.userData.u.uTime.value = t; });
}
