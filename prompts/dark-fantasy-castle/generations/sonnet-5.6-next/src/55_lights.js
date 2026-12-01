// ---------------------------------------------------------------- light selection, flicker, glow
const LIGHT_RANGE = { candle: 95, torch: 260, brazier: 420, lantern: 300, fire: 420, beacon: 4000, window: 200, spirit: 120 };

class LightSystem {
  constructor(world) {
    this.world = world;
    this.count = 0;
    this.active = [];
    this.shadowLights = [];
    this.glowList = [];
    this.shadowWanted = [];
    this._frustum = new THREE.Frustum();
    this._pm = new THREE.Matrix4();
    this._sphere = new THREE.Sphere();
  }

  // flicker is a pure function of time, so any frame can be reproduced exactly
  static flicker(l, t) {
    if (!l.flicker) return 1;
    const s = l.seed;
    const a = vnoise3(t * 7.3 + s, s * 1.7, 0.3), b = vnoise3(t * 17.9 + s * 2.1, 3.1, s), c = vnoise3(t * 2.1 + s * 5.0, s, 9.2);
    return 1 + l.flicker * (a * 0.55 + b * 0.3 + c * 0.5);
  }

  update(time, camera, env, outdoorFog) {
    this._pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._pm);
    const cp = camera.position;
    const act = this.active; act.length = 0;
    for (const l of this.world.lights) {
      if (!l.lit || l.power <= 0.004) continue;
      const dx = l.pos.x - cp.x, dy = l.pos.y - cp.y, dz = l.pos.z - cp.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const range = (LIGHT_RANGE[l.kind] || 200) * (0.6 + 0.4 * Q.detail);
      if (dist - l.radius > range) continue;
      this._sphere.center.copy(l.pos); this._sphere.radius = l.radius * 1.1;
      const visible = this._frustum.intersectsSphere(this._sphere);
      const fade = 1 - smooth(range * 0.8, range, dist - l.radius);
      const f = LightSystem.flicker(l, time);
      l._k = l.intensity * l.power * f * fade;
      l._dist = dist;
      l._visible = visible;
      l._score = (l._k * l.radius) / (60 + Math.max(0, dist - l.radius * 0.5) ** 2);
      act.push(l);
    }
    act.sort((a, b) => b._score - a._score);
    // shadow casters: the nearest few flames that opt in
    const sh = act.filter((l) => l.shadow && l._dist < l.radius + 38);
    sh.sort((a, b) => (a._dist - a.radius * 0.35) - (b._dist - b.radius * 0.35));
    const want = sh.slice(0, Q.pointShadows);
    // keep a light in the slot it already owns so its map need not be redrawn
    const slots = [null, null, null, null];
    const prev = this.shadowLights;
    for (const l of want) { const i = prev.indexOf(l); if (i >= 0 && !slots[i]) slots[i] = l; }
    for (const l of want) if (!slots.includes(l)) { const i = slots.indexOf(null); if (i >= 0) slots[i] = l; }
    this.shadowLights = slots;
    this.drawList = act.filter((l) => l._visible).slice(0, Q.maxLights);
    this.count = this.drawList.length;
    // lights whose glow is visible in the surrounding air
    const glow = this.glowList; glow.length = 0;
    for (const l of act) {
      if (!l.haze) continue;
      const it = l.interior >= 0 ? this.world.interiors[l.interior] : null;
      const density = it ? it.haze + 0.0016 : outdoorFog * Math.exp(-clamp(l.pos.y, -30, 400) * 0.012) + 0.0009;
      l._glow = l._k * density * l.haze;
      const near = Math.max(1, l._dist - l.radius);
      l._gscore = (l._glow * l.radius) / (near * 0.5 + 6) * (l._visible ? 1 : 0.35);
      glow.push(l);
    }
    glow.sort((a, b) => b._gscore - a._gscore);
    if (glow.length > 28) glow.length = 28;
  }

  write(posR, color, clip, slots) {
    const P = posR.array, C = color.array, K = clip.array;
    for (let i = 0; i < this.count; i++) {
      const l = this.drawList[i];
      P[i * 4] = l.pos.x; P[i * 4 + 1] = l.pos.y; P[i * 4 + 2] = l.pos.z; P[i * 4 + 3] = l.radius;
      const k = l._k;
      C[i * 4] = l.color[0] * k; C[i * 4 + 1] = l.color[1] * k; C[i * 4 + 2] = l.color[2] * k;
      const s = this.shadowLights.indexOf(l);
      C[i * 4 + 3] = s >= 0 && slots[s] >= 0 ? s : -1;
      K[i] = l.interior;
    }
    posR.clearUpdateRanges(); color.clearUpdateRanges(); clip.clearUpdateRanges();
    posR.addUpdateRange(0, this.count * 4); color.addUpdateRange(0, this.count * 4); clip.addUpdateRange(0, this.count);
    posR.needsUpdate = color.needsUpdate = clip.needsUpdate = true;
  }

  writeGlow(uPos, uCol) {
    const n = this.glowList.length;
    for (let i = 0; i < n; i++) {
      const l = this.glowList[i];
      uPos[i].set(l.pos.x, l.pos.y, l.pos.z, l.radius * (l.kind === 'beacon' ? 1.5 : 1.05));
      const k = l._glow * (l.kind === 'beacon' ? 0.2 : 0.42);
      uCol[i].setRGB(l.color[0] * k, l.color[1] * k, l.color[2] * k);
    }
    return n;
  }
}
