// ---------------------------------------------------------------------------
// World registry: every opaque mesh carries one material per render pass.
// ---------------------------------------------------------------------------
class World {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.fx = new THREE.Scene();
    this.fx.matrixWorldAutoUpdate = false;
    this.items = [];
    this.ship = new THREE.Group();
    this.ship.matrixAutoUpdate = false;
    this.scene.add(this.ship);
    this.shipFx = new THREE.Group();
    this.shipFx.matrixAutoUpdate = false;
    this.fx.add(this.shipFx);
  }
  // o: {gbuf, shadow, pshadow, refl, cast, room, group, parent}
  add(mesh, o) {
    const item = Object.assign({ refl: true, cast: true, room: 0, interior: false, visible: true, main: true }, o, { mesh });
    mesh.userData.item = item;
    mesh.frustumCulled = o.cull !== false;
    (o.parent || this.ship).add(mesh);
    this.items.push(item);
    return item;
  }
  setPass(pass, filter) {
    let n = 0;
    for (const it of this.items) {
      let vis = it.visible;
      let mat = it.gbuf;
      if (pass === 'gbuf') vis = vis && it.main;
      else if (pass === 'shadow') { vis = vis && it.cast && !!it.shadow; mat = it.shadow; }
      else if (pass === 'pshadow') { vis = vis && it.cast && !!it.pshadow; mat = it.pshadow; }
      else if (pass === 'refl') { vis = vis && it.refl; mat = it.refl && it.reflMat ? it.reflMat : it.gbuf; }
      if (vis && filter && !filter(it)) vis = false;
      it.mesh.visible = vis;
      if (vis) { it.mesh.material = mat; n++; }
    }
    return n;
  }
}
