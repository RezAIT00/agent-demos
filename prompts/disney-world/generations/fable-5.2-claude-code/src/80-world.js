// ═════════ MESH THE STATIC WORLD ═════════
const worldObj = voxObject(W);
scene.add(worldObj);
scene.userData.faces = worldObj.userData.faces;
