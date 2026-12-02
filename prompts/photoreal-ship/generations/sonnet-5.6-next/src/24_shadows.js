// ---------------------------------------------------------------------------
// Shadow maps: two cascades for the key light and a cube atlas for lanterns.
// ---------------------------------------------------------------------------
const POINT_SLOTS = 4;
const CUBE_BASIS = [
  [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [[-1, 0, 0], [0, 0, -1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, -1, 0], [1, 0, 0], [0, 0, -1]], [[0, 0, 1], [-1, 0, 0], [0, 1, 0]], [[0, 0, -1], [1, 0, 0], [0, 1, 0]],
]; // forward, right, up

class Shadows {
  constructor() {
    this.cam = [new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400)];
    this.pcam = new THREE.PerspectiveCamera(90, 1, 0.04, 30);
    this.pcam.matrixAutoUpdate = false;
    this.bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.res = [0, 0]; this.tile = 0;
  }
  setQuality(q) {
    if (this.res[0] !== q.shadow[0] || this.res[1] !== q.shadow[1]) {
      this.res = q.shadow.slice();
      if (this.rt) this.rt.dispose();
      const w = this.res[0] + this.res[1], h = Math.max(this.res[0], this.res[1]);
      this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
      this.rt.depthTexture.minFilter = THREE.NearestFilter; this.rt.depthTexture.magFilter = THREE.NearestFilter;
      U.uShadowAtlas.value = this.rt.depthTexture;
      U.uAtlas0.value.set(0, 0, this.res[0] / w, this.res[0] / h);
      U.uAtlas1.value.set(this.res[0] / w, 0, this.res[1] / w, this.res[1] / h);
    }
    if (this.tile !== q.pointTile) {
      this.tile = q.pointTile;
      if (this.atlas) this.atlas.dispose();
      this.atlas = new THREE.WebGLRenderTarget(this.tile * 6, this.tile * POINT_SLOTS, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      U.uPointShadow.value = this.atlas.texture;
      U.uPointShadowInfo.value.set(POINT_SLOTS, this.tile, 0, 0);
    }
  }
  renderCascade(i, world, L, center, half) {
    const cam = this.cam[i], res = this.res[i];
    const dist = 140;
    const up = Math.abs(L.y) > 0.98 ? V3(1, 0, 0) : V3(0, 1, 0);
    const right = V3().crossVectors(up, L).normalize(), tup = V3().crossVectors(L, right).normalize();
    // snap to the texel grid so edges do not crawl
    const texel = (2 * half) / res;
    const cx = Math.round(center.dot(right) / texel) * texel, cy = Math.round(center.dot(tup) / texel) * texel, cz = center.dot(L);
    const c = V3().addScaledVector(right, cx).addScaledVector(tup, cy).addScaledVector(L, cz);
    cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half; cam.near = 1; cam.far = dist + half + 60;
    cam.position.copy(c).addScaledVector(L, dist);
    cam.up.copy(tup);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    cam.updateProjectionMatrix();
    U['uShadowMat' + i].value.copy(this.bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const rt = this.rt, x = i === 0 ? 0 : this.res[0];
    rt.viewport.set(x, 0, res, res); rt.scissor.set(x, 0, res, res); rt.scissorTest = true;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(world.scene, cam);
    rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height);
    return cam.far - cam.near;
  }
  renderKey(world, L, focus0, half0, center1, half1) {
    // detach the maps being written from every shader that samples them
    U.uShadowAtlas.value = null;
    world.setPass('shadow');
    const r0 = this.renderCascade(0, world, L, focus0, half0);
    world.setPass('shadow', it => !it.interior);
    const r1 = this.renderCascade(1, world, L, center1, half1);
    U.uShadowAtlas.value = this.rt.depthTexture;
    U.uShadowInfo.value.set(1 / this.res[0], 1 / this.res[1], half0, half1);
    U.uShadowDepthRange.value.set(r0, r1, 0, 0);
  }
  // lamps: [{pos: Vector3 (render space), range, room, slot}]
  renderPoints(world, lamps) {
    if (!lamps.length) return;
    const T = this.tile;
    U.uPointShadow.value = null;
    const rt = this.atlas;
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    const cam = this.pcam;
    const m = new THREE.Matrix4();
    for (const lamp of lamps) {
      world.setPass('pshadow', it => (lamp.room > 0 ? it.rooms && it.rooms.includes(lamp.room) : !it.interior));
      lampUniform.value.copy(lamp.pos);
      cam.far = lamp.range; cam.updateProjectionMatrix();
      for (let f = 0; f < 6; f++) {
        const [F, R, Up] = CUBE_BASIS[f];
        m.makeBasis(V3(...R), V3(...Up), V3(-F[0], -F[1], -F[2]));
        m.setPosition(lamp.pos);
        cam.matrix.copy(m);
        cam.matrixWorld.copy(m);
        cam.matrixWorldInverse.copy(m).invert();
        cam.matrixWorldAutoUpdate = false;
        rt.viewport.set(f * T, lamp.slot * T, T, T);
        rt.scissor.set(f * T, lamp.slot * T, T, T);
        rt.scissorTest = true;
        renderer.setRenderTarget(rt);
        renderer.render(world.scene, cam);
      }
    }
    rt.viewport.set(0, 0, T * 6, T * POINT_SLOTS); rt.scissorTest = false;
    U.uPointShadow.value = rt.texture;
  }
}
