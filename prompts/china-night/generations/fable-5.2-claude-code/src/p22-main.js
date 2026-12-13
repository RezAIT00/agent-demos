// ───────────────────────── assembly, post-processing, camera, loop ─────────────────────────
bakeLightVolume();
const worldMesh = makeBoxMesh(W, false); scene.add(worldMesh);
const dynMesh = makeBoxMesh(DYNB, true); scene.add(dynMesh);
{ // static glows
  const n = GLOWS.length / 8, p = makeGlowPoints(n, false), a = p.geometry.attributes;
  for (let i = 0; i < n; i++) { a.position.array.set(GLOWS.slice(i * 8, i * 8 + 3), i * 3); a.gcol.array.set(GLOWS.slice(i * 8 + 3, i * 8 + 6), i * 3); a.gsz.array[i * 2] = GLOWS[i * 8 + 6]; a.gsz.array[i * 2 + 1] = GLOWS[i * 8 + 7]; }
  fxGroup.add(p);
  DG.pts = makeGlowPoints(Math.max(1, DG.n), true); const d = DG.pts.geometry.attributes;
  for (let i = 0; i < DG.n; i++) { d.gcol.array.set(DG.init.slice(i * 4, i * 4 + 3), i * 3); d.gsz.array[i * 2] = DG.init[i * 4 + 3]; d.position.array[i * 3 + 1] = -9999; }
  fxGroup.add(DG.pts);
  if (PART.length) fxGroup.add(makeParticles());
}
makeWater(WATER_CELLS.hi, WH, '#050f26', 1.0, (x, z) => x < 12 ? 0.16 : 1);
makeWater(WATER_CELLS.lo, WL, '#06162a', 0.8);
if (typeof EXTRA_WATERS !== 'undefined') for (const e of EXTRA_WATERS) makeWater(e.cells, e.level, e.deep || '#07142c', e.rip || 0.7);

for (const f of LATE) f();
// camera: raised orbit, 45° sweep there and back, slight push-in – all pure functions of t
const CAM = { az0: 0.06, azr: 22.5 * Math.PI / 180, el: 31.5 * Math.PI / 180, dist: 392, push: 0.065, tx: 1, ty: 5, tz: -3 };
function camPose(t, out) { const u = t / LOOP * TAU, az = CAM.az0 - CAM.azr * Math.cos(u), d = CAM.dist * (1 - CAM.push * (0.5 - 0.5 * Math.cos(u))), ce = Math.cos(CAM.el); out.set(CAM.tx + Math.sin(az) * ce * d, CAM.ty + Math.sin(CAM.el) * d, CAM.tz + Math.cos(az) * ce * d); return az; }
{ // moon placement relative to the centre pose
  const p0 = new THREE.Vector3(); CAM._s = CAM.azr; CAM.azr = 0; camPose(0, p0); CAM.azr = CAM._s;
  const f = new THREE.Vector3(CAM.tx, CAM.ty, CAM.tz).sub(p0).normalize(), r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(r, f);
  const d = f.clone().addScaledVector(u, Math.tan(9.6 * Math.PI / 180)).addScaledVector(r, -Math.tan(5.2 * Math.PI / 180)).normalize();
  moon.position.copy(p0).addScaledVector(d, 2500); moon.scale.setScalar(300); moon.userData.p0 = p0;
}
let composer, gtao, bloom, gradePass, SIZE = 0;
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.14 }, uVig: { value: 0.32 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat; uniform float uVig; varying vec2 vUv;
void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722)); c.rgb = max(vec3(0.0), mix(vec3(l), c.rgb, uSat)); vec2 p = vUv - 0.5; c.rgb *= 1.0 - uVig*smoothstep(0.35, 0.80, length(p)); gl_FragColor = c; }`,
};
function setSize(size) {
  SIZE = size; renderer.setSize(size, size, false); camera.aspect = 1; camera.updateProjectionMatrix();
  U.uPxScale.value = size / (2 * Math.tan(camera.fov * Math.PI / 360)); skyMat.uniforms.uRes.value.set(size, size);
  const rs = Math.min(2048, Math.round(size * 0.75)); for (const w of WATERS) w.rt.setSize(rs, rs);
  if (!composer) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, samples: QS.has('msaa') ? +QS.get('msaa') : (RENDER ? 0 : 4) }));
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, size, size);
    gtao.updateGtaoMaterial({ radius: 2.6, distanceExponent: 1.2, thickness: 1.4, scale: 1.25, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 16 });
    gtao.blendIntensity = 0.9;
    gtao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.userData.fx || o === fxGroup) o.visible = false; }); };
    if (QS.get('ao') !== '0') composer.addPass(gtao);
    bloom = new UnrealBloomPass(new THREE.Vector2(1080, 1080), 0.42, 0.6, 1.0); composer.addPass(bloom);
    gradePass = new ShaderPass(GradeShader); composer.addPass(gradePass);
    composer.addPass(new OutputPass());
  }
  composer.setSize(size, size); bloom.setSize(1080, 1080);
}
const _cp0 = new THREE.Vector3(), _dc = new THREE.Color();
function setTime(t) {
  const tt = ((t % LOOP) + LOOP) % LOOP; U.uTime.value = tt;
  const az = camPose(tt, _cp0); camera.position.copy(_cp0); camera.lookAt(CAM.tx, CAM.ty, CAM.tz); camera.updateMatrixWorld();
  skyGroup.rotation.y = (az - CAM.az0) * 0.86; moon.lookAt(camera.position); moon.quaternion.copy(camera.quaternion); skyGroup.updateMatrixWorld(true);
  { const q = new THREE.Quaternion(); skyGroup.getWorldQuaternion(q); moon.quaternion.copy(q.invert().multiply(camera.quaternion)); }
  // animated light-volume colour groups: 0/1 Lujiazui LED waves, 2 Harbin ice, 3 drone show
  const set = (i, h, s, v, k) => { _dc.setHSL(((h % 1) + 1) % 1, s, 0.5); U.uDyn.value[i].set(_dc.r * k * v, _dc.g * k * v, _dc.b * k * v); };
  set(0, tt / 12, 0.9, 1, 2.0); set(1, tt / 12 + 0.36, 0.9, 1, 2.0); set(2, tt / 12 + 0.55, 0.85, 1, 2.0);
  if (droneColor) { const c = droneColor(tt); U.uDyn.value[3].set(c[0], c[1], c[2]); }
  for (const f of UPD) f(tt);
  dynMesh.instanceMatrix.needsUpdate = true; DG.pts.geometry.attributes.position.needsUpdate = true; DG.pts.geometry.attributes.gcol.needsUpdate = true;
}
function renderFrame() { renderer.shadowMap.needsUpdate = true; for (const w of WATERS) renderReflection(w); composer.render(); }

if (RENDER) {
  setSize(+QS.get('size') || 1080);
  if (QS.has('sweep')) CAM.azr = +QS.get('sweep') * Math.PI / 180; if (QS.has('az')) { CAM.az0 = +QS.get('az'); } if (QS.has('el')) CAM.el = +QS.get('el') * Math.PI / 180; if (QS.has('dist')) CAM.dist = +QS.get('dist');
  if (QS.has('tx')) { CAM.tx = +QS.get('tx'); CAM.ty = +QS.get('ty'); CAM.tz = +QS.get('tz'); } if (QS.has('fov')) { camera.fov = +QS.get('fov'); setSize(SIZE); }
  window.renderAt = t => { setTime(t); renderFrame(); return true; };
  window.__dbg = { THREE, scene, renderer, WATERS, CAM, U, camera, composer: () => composer, W, DYNB };
  window.sceneInfo = () => ({ boxes: W.n, dyn: DYNB.n, lights: LIGHTS.length / 8, glows: GLOWS.length / 8, dglows: DG.n, particles: PART.length / 14 });
  window.renderAt(0);
} else {
  const fit = () => { const s = Math.max(240, Math.floor(Math.min(innerWidth, innerHeight) * Math.min(devicePixelRatio || 1, 1.5))); setSize(s); const css = Math.min(innerWidth, innerHeight); canvas.style.width = canvas.style.height = css + 'px'; };
  fit(); addEventListener('resize', fit);
  const t0 = performance.now(); const tick = () => { setTime((performance.now() - t0) / 1000); renderFrame(); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
}
