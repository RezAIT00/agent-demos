// ================================================================ MAIN
function addStatics() {
  const wm = gridToMesh(WG, matStatic, 0.62, 0.05);
  scene.add(wm);
  const tm = gridToMesh(TG, matStatic, 0.55, 0.04);
  scene.add(tm);
  window.__counts = { world: wm.count, tower: tm.count };
}
addStatics();

UPDATERS.push(endPools);
window.__dbg = { PEOPLE, islandS, BIRDS, CRANES, TEAMS, FORGES };
window.__ready = true;
renderAt(0);
if (!CAPTURE) {
  const t0 = performance.now();
  const loop = () => { renderAt(((performance.now() - t0) / 1000) % DURATION); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}
