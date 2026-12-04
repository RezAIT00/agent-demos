/* ============================================================
   Camera, posing, render loop
   ============================================================ */
const camTarget = new THREE.Vector3(0, 6, 0);
function poseCamera(t){
  if (window.__noCam) return;
  const u = mod1(t / T);
  /* ~50 degree orbit, ping-pong smoothed so t=0 and t=T match exactly */
  const tri = u < 0.5 ? u*2 : 2-2*u;            // 0..1..0
  const e = smooth(tri);
  const az = THREE.MathUtils.degToRad(lerp(-25, 25, e));
  const zoom = 1 - 0.05 * e;                     // very light zoom-in mid-loop
  const R = 192 * zoom;
  camera.position.set(Math.sin(az)*R, 100 - 8*e, Math.cos(az)*R);
  camera.lookAt(0, 4, 0);
}

function poseAll(t){
  waterUniforms.uT.value = LP(t)*T/TAU * 6;      // waves: 6 cycles per loop
  poseCamera(t);
  placeSun();
  poseTrain(t);
  poseCrowd(t);
  poseCars(t);
  poseBoats(t);
  poseBalloons(t);
  poseBirds(t);
  posePetals(t);
  poseCyclists(t);
  poseKoi(t);
  /* lantern sway */
  lanternPivot.rotation.z = Math.sin(LP(t)*2)*0.14;
  lanternPivot.rotation.x = Math.sin(LP(t)*2+1.2)*0.07;
  /* islets bob */
  for (const it of islets){
    it.g.position.y = it.baseY + Math.sin(LP(t)*1.5 + it.ph)*0.9;
    it.g.rotation.y = Math.sin(LP(t)+it.ph)*0.03;
  }
  /* waterfall shimmer */
  for (const f of fallMats){
    f.m.opacity = f.base * (0.85 + 0.15*Math.sin(LP(t)*6 + f.seed));
  }
  /* mist drift */
  for (const m of mists){
    const s = 1 + 0.25*Math.sin(LP(t)*3 + m.i*1.7);
    m.mesh.scale.setScalar(s);
    m.mesh.position.y += Math.sin(LP(t)*2+m.i)*0.01;
  }
  /* clouds drift */
  poseClouds(t);
}

let renderMode = new URLSearchParams(location.search).has('render');
let lastRendered = null;

function renderFrame(t){
  poseAll(t);
  composer.render();
}

function resize(){
  const w = innerWidth, h = innerHeight;
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  renderer.setSize(w,h);
  composer.setSize(w,h);
}
addEventListener('resize', resize);
resize();

if (renderMode){
  window.renderAt = (t)=>{ renderFrame(t); };
  window.__scene = scene;
  window.__camera = camera;
  window.__composer = composer;
  window.__ready = true;
  renderFrame(0);
} else {
  const t0 = performance.now();
  function tick(){
    const t = ((performance.now()-t0)/1000) % T;
    renderFrame(t);
    requestAnimationFrame(tick);
  }
  tick();
}
