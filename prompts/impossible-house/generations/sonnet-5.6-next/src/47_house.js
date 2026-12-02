// ---------------------------------------------------------------- how the rooms join (not Euclidean)
const LINKS = {};
function connectHouse(cells) {
  const { patio, gallery, gravity, roof, library } = cells;
  const arch = (w, spring, y0 = -0.03) => archOutline(0, y0, w + 0.06, spring + 0.03, 'round', 24);

  // 1. the three metre passage opens into thirty metres of gallery
  LINKS.passIn = linkPortals(patio, frameM(PASSAGE.x, 0, PASSAGE.zA, 0), gallery, frameM(0, 0, GAL.door0, 0), arch(PASSAGE.w, PASSAGE.spring), { name: 'passage-mouth', fallback: new THREE.Color(0.35, 0.22, 0.12) });
  LINKS.passOut = linkPortals(gallery, frameM(0, 0, GAL.door1, 0), patio, frameM(PASSAGE.x, 0, PASSAGE.zB, 0), arch(PASSAGE.w, PASSAGE.spring), { name: 'passage-far-end', fallback: new THREE.Color(0.7, 0.45, 0.3) });
  // 2. the blue door in the east wall
  LINKS.gdoor = linkPortals(patio, frameM(GDOOR.x, 0, GDOOR.z, -Math.PI / 2), gravity, frameM(-5.1, 0, 0, -Math.PI / 2), arch(GDOOR.w, GDOOR.spring), { name: 'gravity-door' });
  // 3. the doorway lying in the ceiling stands upright on the roof
  const ceilDoor = basisM(V3(GEXIT.x, GEXIT.y, 0), V3(0, 0, 1), V3(-1, 0, 0), V3(0, -1, 0));
  const gateYaw = Math.atan2(-ROOF_GATE.travel.x, -ROOF_GATE.travel.z);
  LINKS.skyDoor = linkPortals(gravity, ceilDoor, roof, frameM(ROOF_GATE.pos.x, ROOF_GATE.pos.y, ROOF_GATE.pos.z, gateYaw), arch(GEXIT.w, GEXIT.spring), { name: 'ceiling-door', fallback: new THREE.Color(0.6, 0.62, 0.68) });
  // 4. the join in the staircase: a homothety about the special viewpoint
  const landingFrame = frameM(-3, STAIR.y0, -2.3, 0);
  const topFrame = STAIR.H.clone().multiply(landingFrame);
  LINKS.stair = linkPortals(roof, topFrame, roof, landingFrame, archOutline(0, -0.2, 1.26, 2.06, 'horseshoe', 24), { name: 'stair-join', fallback: new THREE.Color(0.6, 0.55, 0.48) });
  // From the special viewpoint this doorway shows itself forever; once through is all that can ever differ.
  for (const p of LINKS.stair) p.once = true;
  // 5. the lookout door into the library
  const libYaw = Math.atan2(-LIB_DOOR.travel.x, -LIB_DOOR.travel.z);
  LINKS.libDoor = linkPortals(roof, frameM(LIB_DOOR.pos.x, LIB_DOOR.pos.y, LIB_DOOR.pos.z, libYaw), library, frameM(-LIB.hw - 0.1, 0, LIB.door.z, -Math.PI / 2), arch(LIB.door.w, LIB.door.spring), { name: 'library-door' });
  // 6. the arched window: out through the north wall, in through the south
  const south = frameM(Math.sin(LIB.theta) * 0.12, 0, LIB.hd + Math.cos(LIB.theta) * 0.12, LIB.theta);
  LINKS.window = linkPortals(library, frameM(0, 0, -LIB.hd - 0.12, 0), library, south,
    archOutline(0, LIB.win.y - 0.03, LIB.win.w + 0.06, LIB.win.spring + 0.03, 'round', 40), { name: 'recursion-window', fallback: new THREE.Color(0.32, 0.2, 0.11) });
}
