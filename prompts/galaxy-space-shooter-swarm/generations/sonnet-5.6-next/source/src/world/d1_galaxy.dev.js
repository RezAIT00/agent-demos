// D1 dev scene: the procedural galaxy as a map. 1 ly = 10 scene units (keeps everything inside the 'mid' depth pass).
// params: seed, view=top|tilt|side|home|core, count, gain, exp, range (jump-range circle, ly)
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { createGalaxy } from './galaxy.js';

const U = 10;
const VS = /* glsl */ `
attribute vec3 aColor; attribute float aSize; varying vec3 vC; uniform float uPx;
void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx; vC = aColor; }`;
const FS = /* glsl */ `
precision highp float; varying vec3 vC; uniform float uGain; uniform float uCore;
void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
  float a = exp(-d * d * 5.0); float core = exp(-d * d * 40.0) * uCore;
  gl_FragColor = vec4(vC * (a + core) * uGain, 1.0); }`;
const RING_FS = /* glsl */ `
precision highp float; varying vec3 vC; uniform float uGain; uniform float uCore;
void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
  float a = smoothstep(0.62, 0.8, d) * (1.0 - smoothstep(0.86, 1.0, d)); gl_FragColor = vec4(vC * a * uGain, 1.0); }`;

function points(pos, col, size, fs, gain, core, px) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aColor', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { uPx: { value: px }, uGain: { value: gain }, uCore: { value: core } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}

boot(async (engine, p) => {
  const gal = createGalaxy(+(p.seed || 1337), +(p.count || 6000));
  const n = gal.count, st = gal.stars, px = engine.height / 720;
  const gain = +(p.gain || 1);
  engine.post.exposure = +(p.exp || 0.6);
  const group = new THREE.Group(); group.scale.setScalar(U); engine.scene.add(group);

  // stars
  const pos = new Float32Array(3 * n), col = new Float32Array(3 * n), size = new Float32Array(n), hcol = new Float32Array(3 * n), hsize = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[3 * i] = st.pos[3 * i]; pos[3 * i + 1] = st.pos[3 * i + 1]; pos[3 * i + 2] = st.pos[3 * i + 2];
    const L = st.lum[i], t = Math.min(1, Math.max(0, (Math.log10(L) + 1.4) / 4.2)); // 0 (dim M) .. 1 (O)
    const b = 0.5 + 1.8 * t;
    for (let k = 0; k < 3; k++) { col[3 * i + k] = st.color[3 * i + k] * b; hcol[3 * i + k] = st.color[3 * i + k] * (0.05 + 0.1 * t); }
    size[i] = (2.2 + 6.5 * t * t + (st.giant[i] ? 2.5 : 0)) * px; hsize[i] = (26 + 36 * t) * px;
  }
  group.add(points(pos, hcol, hsize, FS, gain * 0.9, 0, px)); // soft glow layer
  group.add(points(pos, col, size, FS, gain * 1.5, 1.2, px)); // star cores

  // home marker + jump range + routes
  const h = gal.posOf(gal.homeId), range = +(p.range || 25);
  group.add(points(new Float32Array(h), new Float32Array([0.3, 1.2, 1.6]), new Float32Array([46 * px]), RING_FS, 2.2, 0, px));
  const seg = 160, cp = [];
  for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; cp.push(h[0] + Math.cos(a) * range, h[1], h[2] + Math.sin(a) * range); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3));
  const circle = new THREE.Line(cg, new THREE.LineBasicMaterial({ color: new THREE.Color(0.1, 0.55, 0.75), transparent: true, opacity: 0.85, depthTest: false, toneMapped: false })); circle.frustumCulled = false; group.add(circle);
  const near = gal.near(h, range).slice(1, 10), rp = [];
  for (const i of near) rp.push(h[0], h[1], h[2], st.pos[3 * i], st.pos[3 * i + 1], st.pos[3 * i + 2]);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  const routes = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: new THREE.Color(0.2, 0.9, 1.2), transparent: true, opacity: 0.4, depthTest: false, toneMapped: false })); routes.frustumCulled = false; group.add(routes);

  // camera
  const view = p.view || 'tilt', R = gal.radiusLy * U;
  let eye, target = new THREE.Vector3(0, 0, 0), up = new THREE.Vector3(0, 1, 0);
  engine.fov = 50;
  if (view === 'top') { eye = new THREE.Vector3(0, R * 2.3, 1); up.set(0, 0, -1); }
  else if (view === 'side') eye = new THREE.Vector3(0, R * 0.25, R * 2.4);
  else if (view === 'core') { eye = new THREE.Vector3(0, R * 0.9, R * 1.1); engine.fov = 30; }
  else if (view === 'home') { target.set(h[0] * U, h[1] * U, h[2] * U); eye = target.clone().add(new THREE.Vector3(-300, 900, 1100)); engine.fov = 40; }
  else eye = new THREE.Vector3(0, R * 1.25, R * 1.95);
  const m = new THREE.Matrix4().lookAt(eye, target, up);
  engine.camPos.copy(eye); engine.camQuat.setFromRotationMatrix(m);
  engine.addSystem({ order: 70, sync(e) { e.rel(new THREE.Vector3(0, 0, 0), group.position); } });
  console.log(`[d1] galaxy ${n} stars, home ${gal.homeId} "${gal.nameOf(gal.homeId)}" at ${h.map((v) => v.toFixed(0))} ly; ${gal.near(h, range).length} stars within ${range} ly`);
});
