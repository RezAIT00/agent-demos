// ===================== player: controller, physics, viewmodel, interaction, survival =====================
class Inventory {
  constructor(n = 36) { this.slots = new Array(n).fill(null); this.onChange = null; }
  add(id, n, dur) {
    const ms = maxStack(id);
    for (let pass = 0; pass < 2 && n > 0; pass++) for (let i = 0; i < this.slots.length && n > 0; i++) {
      const s = this.slots[i];
      if (pass === 0 && s && s.id === id && s.n < ms && ms > 1) { const k = Math.min(n, ms - s.n); s.n += k; n -= k; }
      else if (pass === 1 && !s) { const k = Math.min(n, ms); this.slots[i] = { id, n: k, dur: dur !== undefined ? dur : (ITEMS[id].dur || undefined) }; n -= k; }
    }
    this.onChange && this.onChange(); return n;
  }
  count(id) { let c = 0; for (const s of this.slots) if (s && s.id === id) c += s.n; return c; }
  take(slot, n = 1) { const s = this.slots[slot]; if (!s) return null; const k = Math.min(n, s.n); s.n -= k; if (s.n <= 0) this.slots[slot] = null; this.onChange && this.onChange(); return { id: s.id, n: k, dur: s.dur }; }
  clear() { this.slots.fill(null); this.onChange && this.onChange(); }
}
const CRACK_FS = /* glsl */`
in vec3 vWorld; in vec3 vN; in vec3 vObj; in vec2 vUv; in vec3 vCol; flat in int vKind; flat in int vLayer; in float vViewZ; in vec4 vInst;
uniform float uProg; uniform vec3 uSeed; layout(location=0) out vec4 o;
void main(){
  vec3 n = normalize(vN); vec3 a = abs(n); vec2 uv = a.x > 0.5 ? vObj.zy : a.y > 0.5 ? vObj.xz : vObj.xy; uv += 0.5;
  // crack network grows from a few impact points
  float acc = 0., chip = 0.;
  for (int i=0;i<3;i++){
    vec2 c = h33(uSeed + float(i)*7.1).xy*0.6 + 0.2; float d = length(uv - c);
    float reach = uProg*(0.55 + 0.25*float(i)) - float(i)*0.12;
    vec2 q = uv*5. + float(i)*3.;
    vec2 g = floor(q), f = fract(q); float m1 = 9., m2 = 9.;
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 o2 = vec2(x,y); vec2 r = o2 + h33(vec3(g + o2, float(i))).xy - f; float dd = dot(r,r); if (dd < m1){ m2 = m1; m1 = dd; } else if (dd < m2) m2 = dd; }
    float edge = sqrt(m2) - sqrt(m1);
    float ray = abs(fract(atan(uv.y - c.y, uv.x - c.x)*1.27 + h31(uSeed + float(i))) - 0.5);
    float line = smoothstep(0.06, 0.0, edge) * step(d, reach) + smoothstep(0.035, 0.0, ray*d*2.) * step(d, reach*0.9);
    acc = max(acc, line*(1. - smoothstep(reach*0.7, reach, d)*0.6));
    chip = max(chip, smoothstep(0.12*uProg, 0.0, d)*step(0.3, uProg));
  }
  float al = sat(acc*0.9 + chip*0.5) * smoothstep(0.0, 0.08, uProg);
  o = vec4(vec3(0.0), al*0.8);
}`;
class Player {
  constructor() {
    this.pos = V3(); this.vel = V3(); this.yaw = 0; this.pitch = 0; this.sYaw = 0; this.sPitch = 0; this.onGround = false; this.flying = false; this.crouch = false; this.sprinting = false;
    this.inv = new Inventory(36); this.sel = 0; this.hp = 20; this.food = 20; this.sat = 5; this.air = 10; this.exhaust = 0; this.invul = 0; this.dead = false;
    this.bob = 0; this.bobAmp = 0; this.fovKick = 0; this.land = 0; this.shake = 0; this.eyeOff = 0; this.fallStart = null; this.stepT = 0; this.inWater = false; this.headInWater = false;
    this.mine = null; this.swing = 0; this.swingT = 0; this.useCool = 0; this.equip = 0; this.lastSel = -1; this.eatT = 0; this.burn = 0;
    this.keys = {}; this.mouse = { l: false, r: false, rPressed: false, lPressed: false };
    this.spawn = V3();
    this.buildViewmodel(); this.buildCrack();
  }
  get eye() { return this.crouch && !this.flying ? 1.32 : 1.62; }
  get height() { return this.crouch && !this.flying ? 1.5 : 1.8; }
  held() { return this.inv.slots[this.sel]; }
  heldDef() { const h = this.held(); return h ? ITEMS[h.id] : null; }
  // ---------- viewmodel ----------
  buildViewmodel() {
    this.vmMat = entityMaterials(); this.vmMat.main.uniforms.uVM.value = 1;
    this.vm = new THREE.Group(); this.vm.visible = false; RENDER_.vmScene.add(this.vm);
    this.pivot = new THREE.Group(); this.vm.add(this.pivot); this.arm = new THREE.Group(); this.pivot.add(this.arm);
    const gb = new GeoBuilder();
    gb.add(limb(0.36, 0.05, 0.042, 12), 11, [0.3, 0.33, 0.36], M4(0, 0.02, 0)); // sleeve
    gb.add(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 12), 12, [0.32, 0.22, 0.14], M4(0, -0.38, 0)); // leather cuff
    gb.add(ellip(0.045, 0.06, 0.03, 12, 8), 10, [0.78, 0.56, 0.44], M4(0, -0.47, 0.005)); // palm
    for (let f = 0; f < 4; f++) { gb.add(limb(0.075, 0.012, 0.011, 6), 10, [0.78, 0.56, 0.44], M4(-0.03 + f * 0.02, -0.52, 0.02, -1.3, 0, 0)); gb.add(limb(0.05, 0.011, 0.01, 6), 10, [0.76, 0.54, 0.42], M4(-0.03 + f * 0.02, -0.53, 0.09, -2.6, 0, 0)); }
    gb.add(limb(0.07, 0.014, 0.012, 6), 10, [0.78, 0.56, 0.44], M4(0.045, -0.46, 0.02, -0.6, 0, -0.7));
    const am = new THREE.Mesh(gb.build(), this.vmMat.main); am.userData.pass = this.vmMat; this.arm.add(am);
    this.hand = new THREE.Group(); this.pivot.add(this.hand); // item grip point = pivot origin
    this.heldMesh = null; this.heldId = -1;
    this.torchFlame = new THREE.Mesh(BLOCK_ENT.makeFlame(0).children[0].geometry, this.vmMat.main); this.torchFlame.userData.pass = { main: this.vmMat.main }; this.torchFlame.visible = false;
  }
  updateHeldMesh() {
    const h = this.held(); const id = h ? h.id : 0;
    if (id === this.heldId) return; this.heldId = id;
    if (this.heldMesh) { this.hand.remove(this.heldMesh); this.heldMesh = null; }
    this.torchFlame.visible = false;
    if (!id) return;
    const m = new THREE.Mesh(cachedItemGeo(id), this.vmMat.main); m.userData.pass = this.vmMat;
    const d = ITEMS[id];
    if (id < 256) {
      if (id === B.torch) { m.scale.setScalar(0.5); m.position.set(0.0, 0.1, 0); m.rotation.set(-0.15, 0, 0.35); this.hand.add(this.torchFlame); this.torchFlame.position.set(-0.075, 0.24, -0.02); this.torchFlame.scale.setScalar(0.42); this.torchFlame.visible = true; }
      else if (BLOCKS[id].render === 'plant') { m.scale.setScalar(0.4); m.position.set(-0.02, 0.1, -0.02); }
      else { m.scale.setScalar(0.22); m.position.set(-0.06, 0.06, -0.06); m.rotation.set(0.35, 0.75, 0.1); }
    } else if (d.kind === "tool") { m.scale.setScalar(0.78); m.position.set(-0.07, 0.17, -0.02); m.rotation.set(-0.35, 0.35, 0.42); }
    else { m.scale.setScalar(0.5); m.position.set(-0.04, 0.05, -0.04); m.rotation.set(0.3, 0.6, 0); }
    this.hand.add(m); this.heldMesh = m; this.equip = 1;
  }
  buildCrack() {
    const mats = entityMaterials(); const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + ENTITY_VS, fragmentShader: GLSL_COMMON + CRACK_FS, uniforms: Object.assign({}, U, { uProg: { value: 0 }, uSeed: { value: V3() } }), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.crack = new THREE.Mesh(new GeoBuilder().add(new THREE.BoxGeometry(1.004, 1.004, 1.004), 0, [1, 1, 1]).build(), m); this.crack.visible = false; this.crack.renderOrder = 4; RENDER_.transScene.add(this.crack);
  }
  // ---------- physics ----------
  collides(p, h) { const w = 0.3; const W = G.world; for (let y = Math.floor(p.y); y <= Math.floor(p.y + h - 0.001); y++) for (let z = Math.floor(p.z - w); z <= Math.floor(p.z + w - 0.0001); z++) for (let x = Math.floor(p.x - w); x <= Math.floor(p.x + w - 0.0001); x++) if (W.isSolid(x, y, z)) return true; return false; }
  blockAtFeet(dy = 0) { return G.world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y + dy), Math.floor(this.pos.z)); }
  update(dt) {
    if (this.dead) return;
    const k = this.keys, creative = G.mode === 'creative';
    // look smoothing (camera inertia)
    const s = 1 - Math.exp(-dt * 28); this.sYaw += (this.yaw - this.sYaw) * s; this.sPitch += (this.pitch - this.sPitch) * s;
    const feet = this.blockAtFeet(0.1), mid = this.blockAtFeet(0.9), head = this.blockAtFeet(this.eye);
    this.inWater = feet === B.water || mid === B.water; this.headInWater = head === B.water; this.inLava = feet === B.lava || mid === B.lava;
    const onLadder = feet === B.ladder || mid === B.ladder;
    this.crouch = !!k.ShiftLeft && !this.flying;
    const fwd = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), str = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    this.sprinting = (k.ControlLeft || this.sprintLatch) && fwd > 0 && !this.crouch && (creative || this.food > 6);
    if (fwd <= 0) this.sprintLatch = false;
    let speed = this.flying ? (this.sprinting ? 22 : 11) : this.crouch ? 1.4 : this.sprinting ? 5.9 : 4.3;
    if (this.inWater && !this.flying) speed *= 0.55;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wish = V3(-sy * fwd + cy * str, 0, -cy * fwd - sy * str); if (wish.lengthSq() > 1) wish.normalize(); wish.multiplyScalar(speed);
    const accel = this.flying ? 10 : this.onGround ? 14 : this.inWater ? 5 : 2.5;
    this.vel.x += (wish.x - this.vel.x) * Math.min(1, accel * dt); this.vel.z += (wish.z - this.vel.z) * Math.min(1, accel * dt);
    if (this.flying) { const v = (k.Space ? 1 : 0) - (k.ShiftLeft ? 1 : 0); this.vel.y += (v * speed * 0.8 - this.vel.y) * Math.min(1, 10 * dt); }
    else if (onLadder) { this.vel.y = fwd > 0 || k.Space ? 3 : this.crouch ? 0 : -2; this.fallStart = null; }
    else if (this.inWater) { this.vel.y -= 9 * dt; if (k.Space) this.vel.y += 22 * dt; this.vel.y = clamp(this.vel.y, -3, 3.5); this.fallStart = null; }
    else { this.vel.y -= 28 * dt; if (k.Space && this.onGround) { this.vel.y = 8.4; this.onGround = false; this.jumped = true; } }
    this.vel.y = Math.max(this.vel.y, -60);
    // integrate with collision, step-up and crouch edge guard
    const h = this.height; const wasGround = this.onGround; const prevVy = this.vel.y;
    this.onGround = false;
    for (const ax of ['y', 'x', 'z']) {
      const d = this.vel[ax] * dt; if (!d) continue;
      const np = this.pos.clone(); np[ax] += d;
      if (!this.collides(np, h)) {
        if (ax !== 'y' && this.crouch && wasGround && !this.collides(np.clone().setY(np.y - 0.6), 0.6) && !this.collides(V3(np.x, np.y - 0.62, np.z), 0.5)) { // don't walk off edges while crouching
          const below = V3(np.x, np.y - 0.6, np.z); if (!this.collides(below, 0.55)) { this.vel[ax] = 0; continue; }
        }
        this.pos.copy(np); continue;
      }
      if (ax !== 'y' && wasGround && !this.flying) { const up = np.clone(); up.y = Math.floor(this.pos.y + 0.001) + 1; if (up.y - this.pos.y <= 1.01 && !this.collides(up, h)) { this.eyeOff -= up.y - this.pos.y; this.pos.copy(up); continue; } }
      if (ax === 'y') { if (d < 0) this.onGround = true; }
      this.vel[ax] = 0;
    }
    this.eyeOff *= Math.exp(-dt * 14);
    // fall damage & landing impact
    if (!this.onGround && !this.flying && !this.inWater && !onLadder) { if (this.fallStart === null || this.vel.y > 0) this.fallStart = Math.max(this.fallStart || -1e9, this.pos.y); }
    if (this.onGround && !wasGround) {
      const impact = -prevVy; this.land = Math.min(1, Math.max(0, impact - 4) / 14);
      if (impact > 5) G.audio && G.audio.land(this.groundMat(), impact);
      if (this.fallStart !== null && !creative) { const fall = this.fallStart - this.pos.y; if (fall > 3.6) this.damage(Math.floor(fall - 3), 'fall'); }
      this.fallStart = null;
    }
    if (this.onGround) this.fallStart = null;
    if (creative && this.flying && this.onGround && !k.Space) this.flying = false;
    // head bob & footsteps
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hs > 0.5) { this.bob += dt * hs * 1.9; this.bobAmp += (Math.min(1, hs / 5) - this.bobAmp) * Math.min(1, dt * 8); const st = Math.floor(this.bob / Math.PI); if (st !== this.stepT) { this.stepT = st; G.audio && G.audio.step(this.groundMat(), hs); } }
    else this.bobAmp += (0 - this.bobAmp) * Math.min(1, dt * 6);
    if (this.inWater && hs > 0.5 && Math.random() < dt * 2) G.audio && G.audio.step('water', hs);
    this.fovKick += ((this.sprinting && hs > 4 ? 1 : 0) - this.fovKick) * Math.min(1, dt * 5);
    this.land *= Math.exp(-dt * 7); this.shake *= Math.exp(-dt * 8);
    // survival
    if (!creative) this.survival(dt);
    if (this.pos.y < -30) this.damage(100, 'void');
  }
  groundMat() { const id = G.world.getBlock(Math.floor(this.pos.x), Math.floor(this.pos.y - 0.2), Math.floor(this.pos.z)); if (id === B.water || this.inWater) return 'water'; return id > 0 ? BLOCKS[id].sound : 'stone'; }
  survival(dt) {
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.exhaust += dt * (0.008 + (this.sprinting ? 0.09 : 0) + hs * 0.004) + (this.jumped ? 0.05 : 0); this.jumped = false;
    if (this.exhaust > 1) { this.exhaust = 0; if (this.sat > 0) this.sat = Math.max(0, this.sat - 1); else this.food = Math.max(0, this.food - 1); }
    this.regenT = (this.regenT || 0) + dt;
    if (this.regenT > 3) { this.regenT = 0; if (this.food >= 17 && this.hp < 20) { this.hp = Math.min(20, this.hp + 1); this.exhaust += 0.6; } else if (this.food <= 0) this.damage(1, 'starve'); }
    if (this.headInWater) { this.air -= dt; if (this.air < 0) { this.air += 1; this.damage(2, 'drown'); } } else this.air = Math.min(10, this.air + dt * 4);
    if (this.inLava) { this.burn = 4; }
    if (this.burn > 0) { this.burn -= dt; this.burnT = (this.burnT || 0) + dt; if (this.inWater) this.burn = 0; if (this.burnT > 0.5) { this.burnT = 0; this.damage(this.inLava ? 4 : 1, 'fire'); } }
    this.invul -= dt;
  }
  damage(n, cause, dir) {
    if (G.mode === 'creative' || this.dead || this.invul > 0) return;
    this.hp -= n; this.invul = 0.5; this.shake = Math.min(1, n / 6 + 0.3); G.ui && G.ui.flashDamage();
    if (dir) { this.vel.addScaledVector(dir.clone().setY(0).normalize(), 7); this.vel.y = 5; }
    G.audio && G.audio.hurt();
    if (this.hp <= 0) { this.hp = 0; this.die(cause); }
  }
  die(cause) {
    this.dead = true; this.mine = null; this.crack.visible = false;
    for (let i = 0; i < this.inv.slots.length; i++) { const s = this.inv.slots[i]; if (s) G.ents.drop(s.id, s.n, this.pos.clone().add(V3(0, 1, 0)), V3((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6)); }
    this.inv.clear(); G.ui && G.ui.showDeath(cause);
  }
  respawn() { this.dead = false; this.hp = 20; this.food = 20; this.sat = 5; this.air = 10; this.burn = 0; this.pos.copy(this.spawn); this.vel.set(0, 0, 0); this.fallStart = null; }
  // ---------- interaction ----------
  look() { return V3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  interact(dt) {
    if (this.dead) return;
    const cam = RENDER_.camera; const o = cam.position.clone(); const d = this.look();
    const reach = G.mode === 'creative' ? 7 : 5;
    const hit = G.world.raycast(o, d, reach);
    const ehit = G.ents.rayHit(o, d, reach);
    this.target = hit;
    const def = this.heldDef(); const tool = def && def.kind === 'tool' ? def : null;
    this.updateHeldMesh();
    this.useCool -= dt;
    // attack creatures
    const solidHit = G.world.raycast(o, d, reach, { solidOnly: true });
    if (this.mouse.lPressed && ehit && (!solidHit || ehit.t < solidHit.t)) {
      const dmg = tool ? tool.dmg : 1; G.ents.damage(ehit.e, dmg, d); this.swing = 1; this.mouse.lPressed = false; this.useTool(1); return;
    }
    // mining
    if (this.mouse.l && hit && G.ui.mode === 'play') {
      if (!this.mine || this.mine.x !== hit.x || this.mine.y !== hit.y || this.mine.z !== hit.z) this.mine = { x: hit.x, y: hit.y, z: hit.z, id: hit.id, p: 0, t: mineTime(hit.id, tool, G.mode === 'creative'), chip: 0 };
      const m = this.mine; m.p += dt / m.t; this.swing = Math.max(this.swing, 0.01);
      m.chip += dt; if (m.chip > 0.22 && m.t > 0.2) { m.chip = 0; const layer = BLOCKS[m.id].texL ? BLOCKS[m.id].texL[0] : TX.stone; const fp = V3(hit.x + 0.5 + hit.n[0] * 0.52, hit.y + 0.5 + hit.n[1] * 0.52, hit.z + 0.5 + hit.n[2] * 0.52); PARTICLES.burst(fp, layer, 2); G.audio && G.audio.hit(BLOCKS[m.id].sound); }
      if (m.p >= 1) {
        const id = m.id, meta = G.world.getMeta(m.x, m.y, m.z);
        if (id === B.door || id === B.door_top) { const oy = id === B.door ? 1 : -1; if (G.world.getBlock(m.x, m.y + oy, m.z) === (id === B.door ? B.door_top : B.door)) G.world.setBlock(m.x, m.y + oy, m.z, 0); }
        if (id === B.chest) { const inv = G.chests[m.x + ',' + m.y + ',' + m.z]; if (inv) { for (const s of inv) if (s) G.ents.drop(s.id, s.n, V3(m.x + 0.5, m.y + 0.5, m.z + 0.5)); delete G.chests[m.x + ',' + m.y + ',' + m.z]; } }
        G.world.setBlock(m.x, m.y, m.z, 0);
        // plants on top pop off
        const above = G.world.getBlock(m.x, m.y + 1, m.z); if (above > 0 && (RENDER[above] === RT.plant || above === B.torch) && above !== B.lily) G.world.setBlock(m.x, m.y + 1, m.z, 0);
        const layer = BLOCKS[id].texL ? BLOCKS[id].texL[2] : TX.stone; const c = V3(m.x + 0.5, m.y + 0.5, m.z + 0.5);
        PARTICLES.burst(c, layer, 14); const tint = BLOCKS[id].sound === 'sand' ? [0.55, 0.48, 0.36] : BLOCKS[id].sound === 'snow' ? [0.8, 0.82, 0.85] : [0.35, 0.33, 0.3]; PARTICLES.dust(c, tint, 8, 0.6);
        G.audio && G.audio.breakBlock(BLOCKS[id].sound, c);
        if (G.mode !== 'creative') { const dr = blockDrop(id, tool); if (dr !== null && dr !== undefined) G.ents.drop(dr, 1, c); this.useTool(1); }
        this.mine = null;
      }
    } else this.mine = null;
    if (this.mine) { this.crack.visible = true; this.crack.position.set(this.mine.x + 0.5, this.mine.y + 0.5, this.mine.z + 0.5); this.crack.material.uniforms.uProg.value = Math.min(1, this.mine.p); this.crack.material.uniforms.uSeed.value.set(this.mine.x, this.mine.y, this.mine.z); }
    else this.crack.visible = false;
    // place / use
    if (this.mouse.r && this.useCool <= 0 && G.ui.mode === 'play') {
      this.useCool = 0.22;
      if (hit && !this.keys.ShiftLeft) {
        const id = hit.id;
        if (id === B.bench) { G.ui.openCrafting(3); this.mouse.r = false; return; }
        if (id === B.furnace || id === B.furnace_lit) { G.ui.openFurnace(hit.x, hit.y, hit.z); this.mouse.r = false; return; }
        if (id === B.chest) { G.ui.openChest(hit.x, hit.y, hit.z); this.mouse.r = false; return; }
        if (id === B.door || id === B.door_top) { const by = id === B.door ? hit.y : hit.y - 1; const m = G.world.getMeta(hit.x, by, hit.z) ^ 4; G.world.setBlock(hit.x, by, hit.z, B.door, m); G.world.setBlock(hit.x, by + 1, hit.z, B.door_top, m); G.audio && G.audio.door(m & 4); this.swing = 0.6; return; }
      }
      const h = this.held();
      if (h && ITEMS[h.id].food && (this.food < 20 || G.mode === 'creative')) { this.food = Math.min(20, this.food + ITEMS[h.id].food); this.sat = Math.min(this.food, this.sat + ITEMS[h.id].food * 0.6); if (G.mode !== 'creative') this.inv.take(this.sel, 1); G.audio && G.audio.eat(); this.swing = 0.5; return; }
      if (h && isBlockItem(h.id) && hit) {
        let px = hit.x + hit.n[0], py = hit.y + hit.n[1], pz = hit.z + hit.n[2];
        const tgt = G.world.getBlock(hit.x, hit.y, hit.z); if (BLOCKS[tgt] && BLOCKS[tgt].replaceable && tgt !== B.water && tgt !== B.lava) { px = hit.x; py = hit.y; pz = hit.z; }
        const cur = G.world.getBlock(px, py, pz); if (cur < 0 || (cur !== 0 && !BLOCKS[cur].replaceable)) return;
        const bid = h.id, bd = BLOCKS[bid];
        // occupancy check against the player
        if (bd.solid) { const pmin = V3(this.pos.x - 0.3, this.pos.y, this.pos.z - 0.3), pmax = V3(this.pos.x + 0.3, this.pos.y + this.height, this.pos.z + 0.3); if (px + 1 > pmin.x && px < pmax.x && py + 1 > pmin.y && py < pmax.y && pz + 1 > pmin.z && pz < pmax.z) return; }
        let meta = 0; const face = (Math.round((-this.yaw) / (Math.PI / 2)) % 4 + 4) % 4; // facing toward player
        if (bd.axis) meta = hit.n[0] ? 1 : hit.n[2] ? 2 : 0;
        if (bd.facing) meta = [2, 3, 0, 1][face] ;
        if (bid === B.torch) { if (hit.n[1] === 1) meta = 0; else if (hit.n[0] === 1) meta = 2; else if (hit.n[0] === -1) meta = 1; else if (hit.n[2] === 1) meta = 4; else if (hit.n[2] === -1) meta = 3; else return; }
        if (bid === B.ladder) { if (hit.n[1] !== 0) return; meta = hit.n[2] === 1 ? 2 : hit.n[2] === -1 ? 0 : hit.n[0] === 1 ? 3 : 1; }
        if (bd.render === 'plant' && !SOLID[G.world.getBlock(px, py - 1, pz)] && bid !== B.lily) return;
        if (bid === B.door) { if (G.world.getBlock(px, py + 1, pz) !== 0) return; G.world.setBlock(px, py, pz, B.door, meta); G.world.setBlock(px, py + 1, pz, B.door_top, meta); }
        else G.world.setBlock(px, py, pz, bid, meta);
        if (G.mode !== 'creative') this.inv.take(this.sel, 1);
        G.audio && G.audio.place(bd.sound, V3(px + 0.5, py + 0.5, pz + 0.5)); this.swing = 0.55; this.placeKick = 1;
        PARTICLES.dust(V3(px + 0.5, py + 0.1, pz + 0.5), [0.4, 0.38, 0.35], 3, 0.4);
      }
    }
  }
  useTool(n) { const h = this.held(); if (!h || !ITEMS[h.id].dur || G.mode === 'creative') return; h.dur -= n; if (h.dur <= 0) { this.inv.slots[this.sel] = null; G.audio && G.audio.breakTool(); this.inv.onChange && this.inv.onChange(); } }
  // ---------- camera & viewmodel ----------
  updateCamera(dt) {
    const cam = RENDER_.camera;
    const bobY = Math.abs(Math.sin(this.bob)) * 0.055 * this.bobAmp, bobX = Math.cos(this.bob) * 0.03 * this.bobAmp;
    const sh = this.shake; const shx = (Math.random() - 0.5) * 0.04 * sh, shy = (Math.random() - 0.5) * 0.04 * sh;
    cam.position.set(this.pos.x, this.pos.y + this.eye + this.eyeOff - bobY - this.land * 0.18, this.pos.z);
    const right = V3(Math.cos(this.sYaw), 0, -Math.sin(this.sYaw)); cam.position.addScaledVector(right, bobX);
    cam.rotation.order = 'YXZ'; cam.rotation.set(this.sPitch + shy - this.land * 0.05, this.sYaw + shx, Math.cos(this.bob) * 0.004 * this.bobAmp);
    cam.fov = SETTINGS.fov + this.fovKick * 8 + (this.headInWater ? -6 : 0); cam.updateProjectionMatrix();
    // viewmodel follows camera
    const vc = RENDER_.vmCamera; vc.position.copy(cam.position); vc.quaternion.copy(cam.quaternion); vc.updateMatrixWorld();
    this.vm.position.copy(cam.position); this.vm.quaternion.copy(cam.quaternion);
    // arm pose: idle sway, walk bob, swing arc, equip
    const t = G.t; this.equip = Math.max(0, this.equip - dt * 4);
    if (this.mouse.l && this.mine) this.swingT += dt * 7.5; else if (this.swing > 0) { this.swingT += dt * 9; this.swing -= dt * 2.2; } else this.swingT = 0;
    const sw = this.swingT > 0 ? Math.sin(Math.min(this.swingT, 100) % Math.PI) : 0;
    const lagY = (this.yaw - this.sYaw) * 0.6, lagP = (this.pitch - this.sPitch) * 0.6;
    // pivot = grip point in camera space; the forearm reaches it from an off-screen elbow; swing rotates the pivot
    this.pivot.position.set(0.33 + bobX * 0.6 - lagY * 0.15 + Math.sin(t * 1.1) * 0.003, -0.25 - bobY * 0.5 + Math.sin(t * 1.6) * 0.004 - this.equip * 0.35 + lagP * 0.15 - this.land * 0.06, -0.52);
    this.pivot.rotation.set(-sw * 0.9 + (this.placeKick || 0) * 0.25, sw * 0.35, sw * 0.25);
    const elbow = TMPV[0].set(0.16, -0.36, 0.2); const dir = TMPV[2].copy(elbow).negate().normalize();
    this.arm.position.copy(elbow).addScaledVector(dir, -0.04); this.arm.quaternion.setFromUnitVectors(V3(0, -1, 0), dir); this.arm.rotateY(0.6);
    this.placeKick = Math.max(0, (this.placeKick || 0) - dt * 5);
    const L = G.world.lightAtSmooth(V3(this.pos.x, this.pos.y + this.eye, this.pos.z));
    const torchBoost = this.heldId === B.torch ? 0.75 : 0;
    this.vmMat.main.uniforms.uEntLight.value.set(Math.max(L[1] / 15, torchBoost), Math.max(L[2] / 15, torchBoost * 0.7), Math.max(L[3] / 15, torchBoost * 0.4), L[0] / 15);
    this.vm.visible = !this.dead && G.ui.mode !== 'title' && G.started;
  }
}
