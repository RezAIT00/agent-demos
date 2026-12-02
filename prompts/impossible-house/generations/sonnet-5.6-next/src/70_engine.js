// ---------------------------------------------------------------- engine: cells + lens + one frame
class Engine {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, depth: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = false; r.setPixelRatio(1);
    this.r = r;
    GU.uNoise.value = makeNoiseTexture(512);
    this.cells = {};
    this.portals = new PortalRenderer(r);
    this.post = new Post(r);
    this.proj = M4();
    this.bakeInfo = {};
  }
  gpuName() {
    const gl = this.r.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown';
  }
  resize(w, h, ss, samples) {
    this.r.setSize(w, h, false);
    this.post.resize(w, h, ss, samples);
    this.width = w; this.height = h;
  }
  async build(progress, only) {
    const builders = {
      patio: () => buildPatio(), gallery: () => buildGallery(), gravity: () => buildGravity(),
      roof: () => buildRooftop(), library: (c) => buildLibrary(c),
    };
    const names = Object.keys(builders).filter((n) => !only || only.includes(n));
    for (let i = 0; i < names.length; i++) {
      progress?.(`Raising the ${names[i]}`, (i / names.length) * 0.35); await yieldFrame();
      this.cells[names[i]] = builders[names[i]](this.cells);
    }
    if (!only) connectHouse(this.cells);
    for (const c of Object.values(this.cells)) {
      this.portals.prepareCell(c);
      c.initShadow(c.o.shadowRes || 4096);
    }
    let i = 0;
    for (const c of Object.values(this.cells)) {
      const t0 = performance.now();
      c.update(0, { pose: null });
      c.solid.updateMatrixWorld(true);
      c.renderShadow(this.r);
      this.bakeInfo[c.name] = await bakeCell(this.r, c, (f) => progress?.(`Baking light: ${c.name}`, 0.35 + 0.65 * (i + f) / names.length));
      this.bakeInfo[c.name].ms = Math.round(performance.now() - t0);
      i++;
    }
  }
  // cells that can be seen from `cell` within two doorways
  neighbourhood(cell) {
    const set = new Set([cell]);
    let front = [cell];
    for (let hop = 0; hop < 2; hop++) {
      const next = [];
      for (const c of front) {
        for (const q of [...c.portals.map((p) => p.to), ...c.minis.map((m) => m.cell)]) if (!set.has(q)) { set.add(q); next.push(q); }
      }
      front = next;
    }
    return set;
  }
  viewMatrix(s) {
    const k = s.k || 1;
    const world = M4().compose(s.pos, s.quat, V3(1, 1, 1));
    return M4().makeScale(1 / k, 1 / k, 1 / k).multiply(world.invert());
  }
  // The drone rides with the lens. If the lens is outside the library but about to look in through its
  // door, the drone is placed where the lens is as seen from inside, so nothing pops at the threshold.
  placeDrone(s) {
    const lib = this.cells.library;
    if (!lib || !lib.drone) return;
    let pose = null;
    if (s.cell === lib) pose = { pos: s.pos, quat: s.quat, k: s.k || 1 };
    else if (s.cell === this.cells.roof && LINKS.libDoor) {
      const M = LINKS.libDoor[0].M;
      pose = { pos: s.pos.clone().applyMatrix4(M), quat: new THREE.Quaternion().setFromRotationMatrix(M4().extractRotation(M)).multiply(s.quat), k: (s.k || 1) * matScale(M) };
    }
    lib.droneOn = !!pose;
    if (!pose) return;
    const d = lib.drone, tau = s.tau;
    // half a metre back, so that when the lens goes through a doorway the whole craft is still on one side
    const off = V3(0, -0.37 + 0.007 * Math.sin(cyc(tau, 44)), 0.52).multiplyScalar(pose.k).applyQuaternion(pose.quat);
    d.position.copy(pose.pos).add(off);
    d.quaternion.copy(pose.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.035 * Math.sin(cyc(tau, 28)), 0, 0.045 * Math.sin(cyc(tau, 36, 1)))));
    d.scale.setScalar(1.62 * pose.k);
    d.userData.rotors.forEach((m, i) => { m.rotation.y = ((tau * 1480) % 40) / 40 * TAU * (i % 2 ? 1 : -1) + i; });
    // Has the craft come through the south window yet? If not (or only partly), the copy one room ahead
    // is physically in this room, between the lens and the north window.
    const through = LINKS.window[0];
    const south = through.M.clone().multiply(through.frame);
    const outward = V3().setFromMatrixColumn(south, 2).normalize();
    const sd = d.position.clone().sub(V3().setFromMatrixPosition(south)).dot(outward);
    lib.aheadOn = sd > -0.45 && pose.pos.distanceTo(V3().setFromMatrixPosition(south).setY(pose.pos.y)) < 2.4;
    const a = lib.droneAhead;
    a.position.copy(d.position).applyMatrix4(through.Minv);
    a.quaternion.setFromRotationMatrix(M4().extractRotation(through.Minv)).multiply(d.quaternion);
    a.scale.copy(d.scale);
    a.children.forEach((m, i) => { m.rotation.copy(d.children[i].rotation); });
    lib.aheadBehind = lib.aheadOn && sd > 0;
    [d, a].forEach((src, i) => { lib.blurs[i].position.copy(src.position); lib.blurs[i].quaternion.copy(src.quaternion); lib.blurs[i].scale.copy(src.scale); });
  }
  frame(s) {
    const tau = s.tau;
    GU.uTime.value = tau;
    const cell = s.cell;
    const ctx = { pose: s };
    for (const c of Object.values(this.cells)) c.update(tau, ctx);
    this.placeDrone(s);
    const near = this.neighbourhood(cell);
    for (const c of near) { c.solid.updateMatrixWorld(true); c.fx.updateMatrixWorld(true); }
    this.r.state.setScissorTest(false);
    for (const c of near) c.renderShadow(this.r);
    const aspect = this.width / this.height;
    const near0 = 0.025, far = 600;
    const top = near0 * Math.tan((s.fov * Math.PI) / 360);
    this.proj.makePerspective(-top * aspect, top * aspect, top, -top, near0, far);
    this.portals.render(this.post.hdr, cell, this.viewMatrix(s), this.proj);
    this.post.run({ exposure: s.exposure ?? 1, focus: s.focus ?? 6, aperture: s.aperture ?? 5, bloom: s.bloom ?? 0.07 });
  }
}
