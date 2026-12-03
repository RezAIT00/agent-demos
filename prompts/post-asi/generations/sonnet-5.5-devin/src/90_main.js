/* ================================ camera + loop ============================== */
const DEG = Math.PI / 180;
const CAMP = { tx: 10, ty: 8, tz: 6, dist: 600, elev: 22, fov: 27, azAmp: 20, push: 0.06, bias: 17, skyYaw: 0.3 };
if (QS.get('cam')) { const a = QS.get('cam').split(',').map(Number); ['tx', 'ty', 'tz', 'dist', 'elev', 'fov', 'azAmp'].forEach((k, i) => { if (!isNaN(a[i])) CAMP[k] = a[i]; }); }
const FREEZE_CAM = QS.get('az') !== null;
function setCamera(t) {
  const c = cosT(t), s = sinT(t);
  const az = (FREEZE_CAM ? +QS.get('az') : CAMP.azAmp * s) * DEG;
  const k = 1 - CAMP.push * 0.5 * (1 - c);
  const D = CAMP.dist * k, el = CAMP.elev * DEG;
  const ty = CAMP.ty + 6 * 0.5 * (1 - c);
  camera.fov = CAMP.fov; camera.updateProjectionMatrix();
  camera.position.set(CAMP.tx + D * Math.cos(el) * Math.sin(az), ty + D * Math.sin(el), CAMP.tz + D * Math.cos(el) * Math.cos(az));
  camera.lookAt(CAMP.tx, ty, CAMP.tz);
  skyCam.fov = CAMP.fov; skyCam.updateProjectionMatrix();
  skyCam.rotation.set(-el + CAMP.bias * DEG, az * CAMP.skyYaw, 0, 'YXZ');
  skyCam.position.set(0, 0, 0);
  skyMat.uniforms.uPh.value = ph(t);
}
buildTerrain();
if (DEBUG === 'grid') {
  const gm = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, fog: false });
  const pts = [];
  for (let k = -180; k <= 180; k += 20) pts.push(k, 10, -110, k, 10, 110); for (let k = -100; k <= 100; k += 20) pts.push(-180, 10, k, 180, 10, k);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  world.add(new THREE.LineSegments(g, gm));
  const m2 = new THREE.LineBasicMaterial({ color: 0xff2222, fog: false });
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute([0, 11, -110, 0, 11, 110, -180, 11, 0, 180, 11, 0], 3)); world.add(new THREE.LineSegments(g2, m2));
}
buildWaterMesh();
setupFalls();
buildSteward(); buildTemple(); buildElevator(); buildArcologies(); buildMuseum(); buildAgora(); buildChess(); buildLibrary(); buildSolar(); buildSelfBuild(); buildFarms(); buildDriver(); setupFauna(); setupBirds(); setupButterflies(); buildMaglev(); setupBoats(); setupDrones(); setupAir(); setupSwarm(); buildSkyObjects(); buildClouds(); buildCloudGardens(); buildCrystals(); buildUpFall(); buildIslets(); buildBeams();
fitSun(0, 0, 0, 215);
function pose(t) {
  setCamera(t);
  for (const u of updaters) u(t);
}
window.renderAt = (t) => { pose(t); composer.render(); return true; };
function frame() { /* live loop */
  const t = (performance.now() / 1000) % LOOP;
  pose(t); composer.render(); requestAnimationFrame(frame);
}
function resizeLive() { }
window.__info = `ok`;
window.__ready = true;
if (!RENDER) requestAnimationFrame(frame);
