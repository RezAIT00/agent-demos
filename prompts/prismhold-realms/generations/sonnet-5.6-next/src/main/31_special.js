// ---------------------------------------------------------------------------------------------
// SPECIAL ENTITIES: dropped items, projectiles, falling blocks, primed kegs, minecarts,
// boats and the fishing bobber.
// ---------------------------------------------------------------------------------------------
const C3 = (hex) => { const c = PH.hexRGB(hex); return [c[0] / 255, c[1] / 255, c[2] / 255]; };
const _bm = new THREE.Matrix4(), _bm2 = new THREE.Matrix4(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion();
const WHITE = [1, 1, 1], BLACK = [0, 0, 0];

// first-person boxes are pushed through the camera's transform
let PUSH_PARENT = null;
// push one box: centre (x,y,z), size, rotation (yaw,pitch,roll), colours, pattern, flags
function pushBox(batch, x, y, z, sx, sy, sz, yaw, pitch, roll, colA, colB, pat, flags, light, seed, tex, flash, dissolve) {
  _e.set(pitch || 0, yaw || 0, roll || 0, 'YXZ');
  _bm.makeRotationFromEuler(_e); _bm.setPosition(x, y, z);
  _bm2.makeScale(sx, sy, sz); _bm.multiply(_bm2);
  if (PUSH_PARENT) _bm.premultiply(PUSH_PARENT);
  batch.push(_bm, [sx, sy, sz], colA, colB || colA, pat || 0, flags || 0, light || [1, 0, 0, 0], seed || 0, tex || null, flash || 0, dissolve || 0, 0);
}
// a stretched box from point a to point b (limbs, beams, bolts, ropes)
function pushBeam(batch, a, b, thick, colA, colB, pat, flags, light) {
  _v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = _v1.length(); if (len < 1e-4) return;
  _q.setFromUnitVectors(_v2.set(0, 0, 1), _v1.normalize());
  _bm.makeRotationFromQuaternion(_q); _bm.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  _bm2.makeScale(thick, thick, len); _bm.multiply(_bm2);
  batch.push(_bm, [thick, thick, len], colA, colB || colA, pat || 0, flags || 0, light || [1, 0, 0, 0], 0.3, null, 0, 0, 0);
}
// a textured cube that wears a block's faces (dropped blocks, debris, falling blocks)
function blockTex(v) { return [PH.faceLayer(v, 2), PH.faceLayer(v, 4), PH.faceLayer(v, 3)]; }
function blockTint(v, biome) { const B = PH.BLOCKS[v & 1023]; if (!B.tint) return WHITE; const c = (B.tint === 1 ? PH.TINT_GRASS : B.tint === 3 ? PH.TINT_WATER : PH.TINT_FOLIAGE)[biome || 0]; return [c[0] / 255, c[1] / 255, c[2] / 255]; }
function pushBlockCube(batch, v, x, y, z, size, yaw, pitch, roll, light, extraFlags, sy) {
  const B = PH.BLOCKS[v & 1023];
  const cut = B.r !== PH.R.CUBE && B.r !== PH.R.BOXES;
  pushBox(batch, x, y, z, size, sy === undefined ? size : sy, cut ? size * 0.08 : size, yaw, pitch, roll, blockTint(v), [B.tint ? 1 : 0, cut ? 1 : 0, 0], PAT.block, BF.block | (extraFlags || 0) | (PH.emitOf(v) ? 1 : 0), light, 0.2, blockTex(v));
}

// draw an item as a small 3-D object, coherent in every Lens
function drawItemModel(batch, stack, x, y, z, yaw, scale, light) {
  const d = ITEMS[stack.name];
  if (d.kind === 'block') { const B = PH.BLOCKS[d.block]; const flat = B.r === PH.R.CROSS || B.r === PH.R.FLAT || B.r === PH.R.WALL || B.r === PH.R.CROP || B.name === 'torch'; pushBlockCube(batch, d.block, x, y, z, scale * (flat ? 1.35 : 1), yaw, 0, 0, light); return; }
  const icon = d.icon || ['lump', '#888888', '#cccccc'];
  const [shape, c0, c1] = icon, A = C3(c0), B2 = C3(c1), s = scale;
  const co = Math.cos(yaw), si = Math.sin(yaw);
  const box = (lx, ly, lz, w, h, dp, col, roll = 0, flags = 0) => pushBox(batch, x + lx * s * co + lz * s * si, y + ly * s, z - lx * s * si + lz * s * co, w * s, h * s, dp * s, yaw, 0, roll, col, col, 0, flags, light, 0.4);
  switch (shape) {
    case 'ingot': box(0, 0, 0, 1.1, 0.38, 0.6, A); box(0, 0.24, 0, 0.9, 0.14, 0.45, B2); break;
    case 'gem': case 'shard': case 'core': case 'prism': box(0, 0.05, 0, 0.62, 0.62, 0.62, A, 0.785, shape === 'prism' || shape === 'core' ? 1 : 0); box(0, 0.05, 0, 0.34, 0.95, 0.34, B2, 0, shape === 'prism' || shape === 'core' ? 1 : 0); break;
    case 'dust': box(-0.15, -0.2, 0, 0.55, 0.25, 0.5, A); box(0.2, -0.1, 0.1, 0.35, 0.3, 0.35, B2); box(-0.05, 0.08, -0.05, 0.25, 0.25, 0.25, B2); break;
    case 'sword': box(0.12, 0.28, 0, 0.17, 1.05, 0.09, B2, -0.75); box(-0.22, -0.1, 0, 0.55, 0.15, 0.16, A, -0.75); box(-0.38, -0.28, 0, 0.14, 0.42, 0.14, C3('#6a4a24'), -0.75); break;
    case 'pickaxe': box(0, -0.05, 0, 0.13, 1.15, 0.13, C3('#6a4a24'), -0.75); box(0.28, 0.32, 0, 0.9, 0.2, 0.16, B2, -0.75); box(0.28, 0.32, 0, 0.3, 0.28, 0.2, A, -0.75); break;
    case 'axe': box(0, -0.05, 0, 0.13, 1.15, 0.13, C3('#6a4a24'), -0.75); box(0.2, 0.36, 0, 0.5, 0.46, 0.14, B2, -0.75); box(0.4, 0.36, 0, 0.16, 0.62, 0.12, A, -0.75); break;
    case 'shovel': box(0, -0.12, 0, 0.13, 1.05, 0.13, C3('#6a4a24'), -0.75); box(0.34, 0.36, 0, 0.36, 0.5, 0.12, B2, -0.75); break;
    case 'hoe': box(0, -0.05, 0, 0.13, 1.15, 0.13, C3('#6a4a24'), -0.75); box(0.34, 0.36, 0, 0.62, 0.17, 0.14, B2, -0.75); break;
    case 'bow': box(0.2, 0.1, 0, 0.12, 0.8, 0.12, B2, -0.4); box(-0.05, 0.42, 0, 0.12, 0.6, 0.12, B2, -1.2); box(0.02, 0.02, 0, 0.03, 1.15, 0.03, C3('#e8e8e8'), -0.78); break;
    case 'arrow': box(0, 0, 0, 0.08, 1.2, 0.08, C3('#6a4a24'), -0.75); box(0.42, 0.45, 0, 0.2, 0.24, 0.12, B2, -0.75); box(-0.4, -0.42, 0, 0.22, 0.24, 0.05, C3('#e8e4d8'), -0.75); break;
    case 'meat': case 'bread': case 'fish': box(0, 0, 0, 0.9, 0.42, 0.52, A); box(0.04, 0.22, 0, 0.72, 0.12, 0.4, B2); break;
    case 'potion': case 'bottle': box(0, -0.1, 0, 0.52, 0.52, 0.52, B2, 0, shape === 'potion' ? 1 : 0); box(0, 0.25, 0, 0.2, 0.28, 0.2, C3('#c8e0e8')); box(0, 0.45, 0, 0.26, 0.12, 0.26, C3('#7a5430')); break;
    case 'helmet': case 'chestplate': case 'leggings': case 'boots': box(0, 0.05, 0, 0.85, 0.6, 0.4, B2); box(0, -0.3, 0, 0.62, 0.2, 0.32, A); break;
    case 'bucket': box(0, -0.1, 0, 0.6, 0.55, 0.6, A); box(0, 0.2, 0, 0.5, 0.06, 0.5, B2); break;
    case 'relic': case 'wisp': case 'horn': case 'wing': box(0, 0, 0, 0.7, 0.5, 0.35, A, 0.4, 1); box(0.1, 0.28, 0, 0.4, 0.4, 0.25, B2, -0.5, 1); break;
    default: box(0, -0.02, 0, 0.55, 0.5, 0.5, A); box(0.06, 0.16, 0.04, 0.34, 0.34, 0.34, B2);
  }
}

function defineSpecial(type, def, cls) { SPECIES[type] = Object.assign({ name: type, w: 0.3, h: 0.3, hp: 1, rig: null, noTarget: true, noCollide: true, cls }, def); }

// ---- dropped items ------------------------------------------------------------------------------
class ItemEntity extends Entity {
  constructor(mgr, type, x, y, z, data) { super(mgr, type, x, y, z, data); this.stack = data.stack; this.pickupDelay = 10; this.life = 20 * 300; this.persistent = true; this.hw = 0.13; this.h = 0.25; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const w = this.mgr.world; if (!w.isLoaded(this.x, this.z)) return;
    if (--this.life <= 0) { this.removed = true; return; }
    if (this.pickupDelay > 0) this.pickupDelay--;
    const fl = PHYS.fluidAt(w, this.x, this.y + 0.12, this.z);
    if (fl === 2) { this.removed = true; this.mgr.game.fx.smoke(this.x, this.y, this.z, 5); return; }
    if (fl === 1) { this.vy = this.vy * 0.8 + 0.28; this.vx *= 0.9; this.vz *= 0.9; const f = this.mgr.currentAt(Math.floor(this.x), Math.floor(this.y + 0.1), Math.floor(this.z)); if (f) { this.vx += f[0] * 0.3; this.vz += f[1] * 0.3; } }
    else this.vy -= 18 * TICK;
    if (PHYS.overlaps(w, this.x, this.y + 0.05, this.z, 0.1, 0.1)) this.vy = 2.5;
    const r = PHYS.move(w, this, 0.13, 0.22, this.vx * TICK, this.vy * TICK, this.vz * TICK, 0);
    this.onGround = r.ground; if (r.y) this.vy = 0;
    const k = this.onGround ? 0.62 : 0.96; this.vx *= k; this.vz *= k;
    const p = this.mgr.game.player;
    if (p && !p.dead && !p.spectator && this.pickupDelay <= 0) {
      const dx = p.x - this.x, dy = p.y + 0.8 - this.y, dz = p.z - this.z, d = Math.hypot(dx, dy, dz);
      if (d < 2.2) {
        if (d < 1.0 || (Math.abs(dx) < 0.8 && Math.abs(dz) < 0.8 && dy > -1 && dy < 1.4)) {
          const before = this.stack.n, left = p.inv.add(this.stack, 0, 36);
          if (left < before) { this.mgr.game.sound('pickup', this); this.mgr.game.emit('pickup', { item: this.stack.name, n: before - left }); }
          if (left === 0) this.removed = true; else this.stack.n = left;
        } else { this.vx += dx / d * 1.6; this.vz += dz / d * 1.6; this.vy += dy / d * 1.2; }
      }
    }
    // merge with neighbouring piles
    if (this.age % 24 === 0) for (const o of this.mgr.near(this.x, this.y, this.z, 0.9, o => o !== this && o.type === 'item')) if (sameKind(this.stack, o.stack) && this.stack.n + o.stack.n <= ITEMS[this.stack.name].stack) { this.stack.n += o.stack.n; o.removed = true; }
  }
  render(batch, alpha, time) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha;
    const bob = Math.sin(time * 2.6 + this.id) * 0.055 + 0.2;
    drawItemModel(batch, this.stack, x, y + bob, z, time * 1.4 + this.id, 0.26, this.lightCache);
    if (this.stack.n > 1) drawItemModel(batch, this.stack, x + 0.07, y + bob + 0.07, z + 0.05, time * 1.4 + this.id, 0.24, this.lightCache);
  }
  save() { return { type: 'item', x: this.x, y: this.y, z: this.z, data: { stack: this.stack, life: this.life } }; }
}
defineSpecial('item', {}, ItemEntity);

// ---- arrows, bolts, spears, thrown eggs and snowballs, and creature projectiles ------------------
const PROJECTILES = { arrow: { g: 18, len: 0.62 }, bolt: { g: 11, len: 0.45 }, spear: { g: 20, len: 1.2 }, egg: { g: 24, len: 0.18 }, snowball: { g: 24, len: 0.18 }, spit: { g: 14, len: 0.25 }, spore: { g: 3, len: 0.2 }, fireball: { g: 0, len: 0.3 }, shard: { g: 7, len: 0.8, bounce: 3 }, frost: { g: 5, len: 0.4 } };
class Projectile extends Entity {
  constructor(mgr, type, x, y, z, data) { super(mgr, type, x, y, z, data); this.kind = data.kind || 'arrow'; this.dmg = data.damage || 1; this.stuck = false; this.life = 20 * 30; this.owner = null; this.bounces = PROJECTILES[this.kind].bounce || 0; this.hw = 0.1; this.h = 0.2; this.dir = [0, 0, 1]; this.persistent = true; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const g = this.mgr.game, w = this.mgr.world, def = PROJECTILES[this.kind];
    if (--this.life <= 0) { this.removed = true; return; }
    if (this.stuck) {
      if (!w.id(this.sx, this.sy, this.sz)) this.stuck = false;
      const p = g.player;
      if (this.pickup && p && !p.dead && Math.hypot(p.x - this.x, p.y + 0.8 - this.y, p.z - this.z) < 1.5 && this.age > 20) { const s = this.stack || mkStack(this.kind === 'bolt' ? 'bolt' : 'arrow'); if (p.inv.add(s, 0, 36) === 0) { this.removed = true; g.sound('pickup', this); } }
      return;
    }
    this.vy -= def.g * TICK;
    const water = PHYS.fluidAt(w, this.x, this.y, this.z) === 1;
    if (water) { this.vx *= 0.82; this.vy *= 0.82; this.vz *= 0.82; if (this.kind === 'fireball') { this.removed = true; g.fx.steam(this.x, this.y, this.z); return; } }
    const sp = Math.hypot(this.vx, this.vy, this.vz) * TICK;
    if (sp < 1e-5) return;
    const dx = this.vx * TICK / sp, dy = this.vy * TICK / sp, dz = this.vz * TICK / sp;
    this.dir = [dx, dy, dz];
    // creatures first
    const hostileShot = this.owner !== g.player;
    let hit = null;
    if (this.age > 1) hit = this.mgr.raycast(this.x, this.y, this.z, dx, dy, dz, sp, (e) => e !== this.owner && e !== this && !e.def.noTarget && !(hostileShot && this.owner && e.def.faction && e.def.faction === this.owner.def.faction));
    const p = g.player;
    let playerHit = null;
    if (hostileShot && p && !p.dead) { const h = PHYS.rayBox(this.x, this.y, this.z, dx, dy, dz, [p.x - 0.4, p.y, p.z - 0.4, p.x + 0.4, p.y + 1.85, p.z + 0.4]); if (h && h.t <= sp) playerHit = h; }
    const block = PHYS.raycast(w, this.x, this.y, this.z, dx, dy, dz, sp);
    const solidBlock = block && PH.T_SOLID[block.v & 1023];
    const limit = solidBlock ? block.t : sp;
    if (playerHit && playerHit.t <= limit) { this.strike(p, true); return; }
    if (hit && hit.t <= limit) { this.strike(hit.e, false); return; }
    if (solidBlock) {
      this.x += dx * Math.max(0, block.t - 0.04); this.y += dy * Math.max(0, block.t - 0.04); this.z += dz * Math.max(0, block.t - 0.04);
      if (this.bounces > 0) { this.bounces--; const n = PH.DIRS[block.face]; const dot = this.vx * n[0] + this.vy * n[1] + this.vz * n[2]; this.vx = (this.vx - 2 * dot * n[0]) * 0.72; this.vy = (this.vy - 2 * dot * n[1]) * 0.72; this.vz = (this.vz - 2 * dot * n[2]) * 0.72; g.sound('shard_bounce', this); g.fx.sparkle(this.x, this.y, this.z, [0.4, 1, 1], 6); return; }
      this.impact(block);
      return;
    }
    this.x += this.vx * TICK; this.y += this.vy * TICK; this.z += this.vz * TICK;
    if (this.kind === 'fireball') g.fx.flame(this.x, this.y, this.z, 0.25);
    else if (this.kind === 'spore') g.fx.spores(this.x, this.y, this.z, 1);
    else if (this.kind === 'shard') g.fx.sparkle(this.x, this.y, this.z, [0.35, 0.95, 1], 1);
    else if (this.fire) g.fx.flame(this.x, this.y, this.z, 0.12);
    if (this.y < -80) this.removed = true;
  }
  strike(e, isPlayer) {
    const g = this.mgr.game;
    const src = { x: this.x - this.vx, y: this.y, z: this.z - this.vz };
    if (this.kind === 'egg' || this.kind === 'snowball') { e.damage(this.kind === 'snowball' && e.type === 'ash_hound' ? 3 : 0.2, isPlayer ? 'arrow' : src, isPlayer ? src : 'arrow'); }
    else if (isPlayer) { const ok = e.damage(this.dmg, 'arrow', src); if (ok) { if (this.kind === 'spore') e.addEffect('sleep', 4); if (this.kind === 'frost') e.addEffect('slowness', 5); if (this.kind === 'spit') e.addEffect('poison', 6); if (this.kind === 'fireball') e.fire = 70; } }
    else { if (e.damage(this.dmg, this.owner || src, 'arrow') !== false) { if (this.fire || this.kind === 'fireball') e.fireT = 80; if (this.owner === g.player) { g.sound('arrow_hit', e); g.fx.hit(e, this.dmg > 8); } } }
    if (this.kind === 'spear' && this.stack) { this.stack.dur -= 3; if (this.stack.dur > 0) g.dropItem(this.stack, this.x, this.y, this.z); }
    this.burst(); this.removed = true;
  }
  impact(block) {
    const g = this.mgr.game, w = this.mgr.world;
    if (this.kind === 'arrow' || this.kind === 'bolt' || this.kind === 'spear') { this.stuck = true; this.sx = block.x; this.sy = block.y; this.sz = block.z; this.vx = this.vy = this.vz = 0; g.sound('arrow_stick', this); if (this.fire && !w.id(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z))) w.set(Math.floor(this.x), Math.floor(this.y), Math.floor(this.z), PH.ID.fire); return; }
    if (this.kind === 'egg' && g.rng() < 0.12) g.entities.spawn('chicken', this.x, this.y + 0.2, this.z, { baby: true });
    if (this.kind === 'fireball') { const x = Math.floor(this.x), y = Math.floor(this.y), z = Math.floor(this.z); if (!w.id(x, y, z) && !g.rules.noFire) w.set(x, y, z, PH.ID.fire); }
    this.burst(); this.removed = true;
  }
  burst() { const g = this.mgr.game; if (this.kind === 'snowball') g.fx.puff(this.x, this.y, this.z, [0.95, 0.97, 1], 8); if (this.kind === 'egg') g.fx.puff(this.x, this.y, this.z, [1, 0.95, 0.8], 6); if (this.kind === 'spore') g.fx.spores(this.x, this.y, this.z, 14); if (this.kind === 'fireball') g.fx.explosion(this.x, this.y, this.z, 0.8); if (this.kind === 'spit') g.fx.puff(this.x, this.y, this.z, [0.45, 0.7, 0.2], 7); }
  render(batch, alpha) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha;
    const [dx, dy, dz] = this.dir, def = PROJECTILES[this.kind], L = def.len, l = this.lightCache;
    const a = [x - dx * L * 0.7, y - dy * L * 0.7, z - dz * L * 0.7], b = [x + dx * L * 0.3, y + dy * L * 0.3, z + dz * L * 0.3];
    if (this.kind === 'arrow' || this.kind === 'bolt' || this.kind === 'spear') {
      pushBeam(batch, a, b, this.kind === 'spear' ? 0.07 : 0.045, C3('#6a4a24'), C3('#8a6a3c'), PAT.wood, 0, l);
      pushBeam(batch, b, [b[0] + dx * 0.13, b[1] + dy * 0.13, b[2] + dz * 0.13], 0.09, this.kind === 'spear' ? C3('#c8ccd4') : C3('#8a8e98'), null, 0, BF.metal, l);
      pushBeam(batch, a, [a[0] + dx * 0.14, a[1] + dy * 0.14, a[2] + dz * 0.14], 0.11, C3('#e8e4d8'), null, 0, 0, l);
    } else if (this.kind === 'shard') pushBeam(batch, a, b, 0.2, C3('#7af0ff'), C3('#e0ffff'), PAT.crystal, 1, l);
    else if (this.kind === 'fireball') { pushBox(batch, x, y, z, 0.34, 0.34, 0.34, this.age * 0.4, this.age * 0.3, 0, C3('#ffb020'), C3('#ff5008'), PAT.glow, 1, [1, 1, 0.7, 0.3]); }
    else pushBox(batch, x, y, z, 0.18, 0.18, 0.18, this.age * 0.5, this.age * 0.3, 0, C3(this.kind === 'spore' ? '#b060e0' : this.kind === 'spit' ? '#6a9a28' : this.kind === 'frost' ? '#a8e8ff' : this.kind === 'egg' ? '#f4ecd8' : '#ffffff'), null, 0, this.kind === 'frost' || this.kind === 'spore' ? 1 : 0, l);
  }
  save() { return null; }
}
defineSpecial('projectile', {}, Projectile);

// ---- falling blocks -------------------------------------------------------------------------------
class FallingBlock extends Entity {
  constructor(mgr, type, x, y, z, data) { super(mgr, type, x, y, z, data); this.block = data.block; this.hw = 0.49; this.h = 0.98; this.persistent = true; this.spin = data.spin || 0; this.physicsDebris = !!data.debris; if (data.v) { this.vx = data.v[0]; this.vy = data.v[1]; this.vz = data.v[2]; } }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const w = this.mgr.world; if (!w.isLoaded(this.x, this.z)) return;
    this.vy = Math.max(-40, this.vy - 24 * TICK);
    const g = this.mgr.game;
    if (this.physicsDebris) {
      this.x += this.vx * TICK; this.z += this.vz * TICK; this.y += this.vy * TICK;
      const bx = Math.floor(this.x), by = Math.floor(this.y), bz = Math.floor(this.z);
      if (this.age > 6 && PH.T_SOLID[w.id(bx, by, bz)]) { if (g.rng() < 0.4 && !w.id(bx, by + 1, bz)) w.set(bx, by + 1, bz, this.block); g.fx.blockBreak(this.block, bx, by + 1, bz, 6); g.sound('block_break', this, { family: PH.BLOCKS[this.block & 1023].snd }); this.removed = true; }
    } else {
      const r = PHYS.move(w, this, 0.45, 0.98, 0, this.vy * TICK, 0, 0);
      if (r.y) {
        const x = Math.floor(this.x), y = Math.floor(this.y + 0.2), z = Math.floor(this.z), cur = w.id(x, y, z);
        if (!cur || PH.BLOCKS[cur].repl || PH.BLOCKS[cur].r === PH.R.LIQUID) w.set(x, y, z, this.block);
        else for (const [name, n] of blockDrops(this.block, ITEMS.iron_pickaxe, g.rng)) g.dropItem(mkStack(name, n), this.x, this.y + 0.4, this.z);
        g.sound('block_place', this, { family: PH.BLOCKS[this.block & 1023].snd }); g.fx.dust(this.x, this.y, this.z, this.block, 6);
        this.removed = true;
      }
    }
    if (this.vy < -6 && this.age % 2 === 0) {
      for (const e of this.mgr.near(this.x, this.y, this.z, 1.1, e => !e.def.noTarget && !e.def.boss)) e.damage(Math.min(10, -this.vy * 0.4), null, 'crush');
      const p = g.player; if (p && Math.abs(p.x - this.x) < 0.8 && Math.abs(p.z - this.z) < 0.8 && this.y < p.y + 2 && this.y > p.y) p.damage(Math.min(8, -this.vy * 0.35), 'crush');
    }
    if (this.y < -70 || this.age > 600) this.removed = true;
  }
  render(batch, alpha) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha;
    const s = this.spin ? (this.age + alpha) * this.spin * 0.08 : 0;
    pushBlockCube(batch, this.block, x, y + 0.5, z, 1.0, s * 0.7, s, s * 0.4, this.lightCache);
  }
  save() { return { type: 'falling', x: this.x, y: this.y, z: this.z, data: { block: this.block } }; }
}
defineSpecial('falling', {}, FallingBlock);

// ---- primed powder keg -------------------------------------------------------------------------------
class KegEntity extends Entity {
  constructor(mgr, type, x, y, z, data) { super(mgr, type, x, y, z, data); this.fuse = data.fuse || 60; this.persistent = true; this.hw = 0.45; this.h = 0.9; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    this.vy -= 20 * TICK; const r = PHYS.move(this.mgr.world, this, 0.45, 0.9, this.vx * TICK, this.vy * TICK, this.vz * TICK, 0); if (r.y) this.vy = 0; this.vx *= 0.9; this.vz *= 0.9;
    if (this.age % 3 === 0) this.mgr.game.fx.smoke(this.x, this.y + 1.05, this.z, 1);
    if (--this.fuse <= 0) { this.removed = true; this.mgr.game.mech.explode(this.x, this.y + 0.4, this.z, 3.9); }
  }
  render(batch, alpha) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha;
    const swell = this.fuse < 14 ? 1 + (14 - this.fuse) * 0.012 : 1;
    pushBlockCube(batch, PH.ID.powder_keg, x, y + 0.5, z, 0.98 * swell, 0, 0, 0, Math.floor(this.fuse / 5) % 2 ? [1, 1, 1, 1] : this.lightCache);
  }
  save() { return null; }
}
defineSpecial('keg', { noTarget: true }, KegEntity);

// ---- minecarts --------------------------------------------------------------------------------------
const RAIL_ENDS = [
  [[0.5, 0, 0], [0.5, 0, 1]], [[0, 0, 0.5], [1, 0, 0.5]], [[0.5, 0, 1], [1, 0, 0.5]], [[0.5, 0, 1], [0, 0, 0.5]], [[0.5, 0, 0], [0, 0, 0.5]], [[0.5, 0, 0], [1, 0, 0.5]],
  [[0, 0, 0.5], [1, 1, 0.5]], [[0, 1, 0.5], [1, 0, 0.5]], [[0.5, 0, 0], [0.5, 1, 1]], [[0.5, 1, 0], [0.5, 0, 1]]];
class Minecart extends Entity {
  constructor(mgr, type, x, y, z, data) {
    super(mgr, type, x, y, z, data); this.persistent = true; this.chest = !!data.chest; this.inv = data.inv || (this.chest ? new Array(27).fill(null) : null);
    if (data.loot) LOOT.fill(this.inv, data.loot, PH.hashI(mgr.seed, Math.floor(x), Math.floor(y), Math.floor(z)));
    this.cell = null; this.t = 0.5; this.sdir = 1; this.speed = data.speed || 0; this.heading = data.yaw || 0; this.slope = 0; this.hw = 0.49; this.h = 0.7;
  }
  rail(x, y, z) { const v = this.mgr.world.get(x, y, z); return (v & 1023) === PH.ID.rail || (v & 1023) === PH.ID.powered_rail ? v : 0; }
  seat() {
    const x = Math.floor(this.x), z = Math.floor(this.z);
    for (const y of [Math.floor(this.y + 0.1), Math.floor(this.y + 0.1) - 1]) { if (this.rail(x, y, z)) { this.cell = [x, y, z]; const [a, b] = RAIL_ENDS[this.rail(x, y, z) >> 10 & 15]; const dx = b[0] - a[0], dz = b[2] - a[2]; this.t = PH.clamp(((this.x - x - a[0]) * dx + (this.z - z - a[2]) * dz) / (dx * dx + dz * dz), 0, 1); return true; } }
    return false;
  }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; this.age++;
    const w = this.mgr.world, g = this.mgr.game;
    if (!w.isLoaded(this.x, this.z)) return;
    if (!this.cell || !this.rail(...this.cell)) { this.cell = null; if (!this.seat()) { // loose cart: falls and skids
      this.vy -= 24 * TICK; const r = PHYS.move(w, this, 0.45, 0.6, this.vx * TICK, this.vy * TICK, this.vz * TICK, 0.5); if (r.y) this.vy = 0; this.vx *= r.ground ? 0.7 : 0.98; this.vz *= r.ground ? 0.7 : 0.98; return; } }
    let v = this.rail(...this.cell), st = v >> 10, ends = RAIL_ENDS[st & 15];
    const dirVec = () => { const [a, b] = ends; return [(b[0] - a[0]) * this.sdir, (b[1] - a[1]) * this.sdir, (b[2] - a[2]) * this.sdir]; };
    let dv = dirVec();
    // gravity on slopes, boosts and brakes on powered rail
    this.speed -= dv[1] * 9 * TICK;
    if ((v & 1023) === PH.ID.powered_rail) { if (st & 16) { this.speed += (this.speed > 0.05 ? 1 : 0) * 14 * TICK; if (this.speed <= 0.05) { const pushDir = [1, -1].find(s => { const e = ends[s > 0 ? 0 : 1]; return PH.T_SOLID[w.id(this.cell[0] + Math.floor(e[0] === 0 ? -0.5 : e[0] === 1 ? 1.5 : 0.5), this.cell[1], this.cell[2] + Math.floor(e[2] === 0 ? -0.5 : e[2] === 1 ? 1.5 : 0.5))]; }); if (pushDir) { this.sdir = pushDir; this.speed = 2; } } } else this.speed *= 0.72; }
    else this.speed *= 0.996;
    const rider = this.rider;
    if (rider && this.input) {
      const look = [-Math.sin(rider.yaw), -Math.cos(rider.yaw)];
      if (this.input.f) { if (this.speed < 0.4) { this.sdir = (look[0] * (ends[1][0] - ends[0][0]) + look[1] * (ends[1][2] - ends[0][2])) >= 0 ? 1 : -1; this.speed = Math.max(this.speed, 2.2); } else if (this.speed < 4) this.speed += 4 * TICK; }
      if (this.input.b) this.speed *= 0.9;
    } else { const p = g.player; if (p && !p.riding && Math.hypot(p.x - this.x, p.z - this.z) < 0.9 && Math.abs(p.y - this.y) < 1) { const ax = this.x - p.x, az = this.z - p.z; this.sdir = (ax * (ends[1][0] - ends[0][0]) + az * (ends[1][2] - ends[0][2])) >= 0 ? 1 : -1; this.speed = Math.max(this.speed, 2.6); } }
    if (this.speed < 0) { this.speed = -this.speed; this.sdir *= -1; }
    this.speed = Math.min(this.speed, 11);
    let travel = this.speed * TICK;
    for (let guard = 0; guard < 5 && travel > 1e-5; guard++) {
      const [a, b] = ends, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const room = this.sdir > 0 ? (1 - this.t) * len : this.t * len;
      if (travel <= room) { this.t += this.sdir * travel / len; break; }
      travel -= room;
      const exit = this.sdir > 0 ? b : a;
      const ox = exit[0] === 0 ? -1 : exit[0] === 1 ? 1 : 0, oz = exit[2] === 0 ? -1 : exit[2] === 1 ? 1 : 0;
      const [cx, cy, cz] = this.cell;
      let next = null;
      for (const dy of [exit[1], exit[1] - 1, exit[1] + 1]) if (this.rail(cx + ox, cy + dy, cz + oz)) { next = [cx + ox, cy + dy, cz + oz]; break; }
      if (!next) { this.t = this.sdir > 0 ? 1 : 0; this.speed = this.speed > 3 && !PH.T_SOLID[w.id(cx + ox, cy, cz + oz)] ? this.speed : 0; if (this.speed > 3) { this.cell = null; this.vx = ox * this.speed; this.vz = oz * this.speed; this.vy = 0; this.x += ox * 0.3; this.z += oz * 0.3; return; } this.sdir *= -1; break; }
      const nv = this.rail(...next), ne = RAIL_ENDS[(nv >> 10) & 15];
      const enter = [cx + exit[0], cz + exit[2]];
      const d0 = Math.hypot(next[0] + ne[0][0] - enter[0], next[2] + ne[0][2] - enter[1]), d1 = Math.hypot(next[0] + ne[1][0] - enter[0], next[2] + ne[1][2] - enter[1]);
      this.cell = next; ends = ne; v = nv;
      if (d0 <= d1) { this.t = 0; this.sdir = 1; } else { this.t = 1; this.sdir = -1; }
    }
    if (!this.cell) return;
    const [a, b] = ends, [cx, cy, cz] = this.cell;
    this.x = cx + a[0] + (b[0] - a[0]) * this.t; this.y = cy + a[1] + (b[1] - a[1]) * this.t + 0.06; this.z = cz + a[2] + (b[2] - a[2]) * this.t;
    dv = dirVec();
    if (this.speed > 0.1) { const want = Math.atan2(dv[0], dv[2]); let d = want - this.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 1.8) d = Math.atan2(Math.sin(d + Math.PI), Math.cos(d + Math.PI)); this.heading += d * 0.45; this.yaw = this.heading; this.slope += (dv[1] / Math.max(0.5, Math.hypot(dv[0], dv[2])) - this.slope) * 0.5; }
    this.vx = dv[0] * this.speed; this.vz = dv[2] * this.speed;
    if (this.speed > 1 && this.age % Math.max(3, Math.round(14 - this.speed)) === 0) g.sound('cart', this, { speed: this.speed });
    if (rider === g.player && this.speed > 0.5) g.stats_rail = (g.stats_rail || 0) + this.speed * TICK;
  }
  interact(p) {
    if (this.chest) { this.mgr.game.ui && this.mgr.game.ui.open('chest', { tile: { type: 'chest', inv: this.inv }, name: 'Cart Chest' }); return true; }
    if (!this.rider && !p.sneaking) { p.mount(this); this.mgr.game.emit('ride', { type: 'minecart' }); return true; }
    return false;
  }
  damage(n, src) { this.hp -= n; this.wobble = 6; if (this.hp <= 0 || (src && src.creative)) { this.removed = true; const g = this.mgr.game; if (this.rider) this.rider.dismount(); g.dropItem(mkStack(this.chest ? 'chest_cart' : 'minecart'), this.x, this.y + 0.5, this.z); if (this.inv) for (const s of this.inv) if (s) g.dropItem(s, this.x, this.y + 0.5, this.z); } return true; }
  render(batch, alpha) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha, l = this.lightCache;
    let dy = this.yaw - this.pyaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const yaw = this.pyaw + dy * alpha, pitch = -Math.atan(this.slope);
    const m = this._mat || (this._mat = new THREE.Matrix4()); _e.set(pitch, yaw, 0, 'YXZ'); m.makeRotationFromEuler(_e); m.setPosition(x, y, z);
    const part = (cx, cy2, cz, sx, sy, sz, col, pat, fl) => { _bm.copy(m); _t.makeTranslation(cx, cy2, cz); _bm.multiply(_t); _bm2.makeScale(sx, sy, sz); _bm.multiply(_bm2); batch.push(_bm, [sx, sy, sz], col, C3('#2a2c32'), pat, fl, l, 0.5, null, 0, 0, 0); };
    const iron = C3('#6a6e78'), dark = C3('#33353c');
    part(0, 0.16, 0, 0.74, 0.1, 0.98, dark, PAT.plate, BF.metal);
    part(0.38, 0.42, 0, 0.09, 0.44, 1.0, iron, PAT.plate, BF.metal); part(-0.38, 0.42, 0, 0.09, 0.44, 1.0, iron, PAT.plate, BF.metal);
    part(0, 0.42, 0.47, 0.68, 0.44, 0.09, iron, PAT.plate, BF.metal); part(0, 0.42, -0.47, 0.68, 0.44, 0.09, iron, PAT.plate, BF.metal);
    for (const sx of [-0.36, 0.36]) for (const sz of [-0.3, 0.3]) part(sx, 0.1, sz, 0.12, 0.2, 0.2, dark, 0, BF.metal);
    if (this.chest) pushBlockCube(batch, PH.V('chest'), x, y + 0.55, z, 0.62, yaw, pitch, 0, l);
  }
  save() { return { type: 'minecart', x: this.x, y: this.y, z: this.z, data: { chest: this.chest, inv: this.inv, yaw: this.heading, speed: 0 } }; }
}
defineSpecial('minecart', { w: 0.98, h: 0.7, hp: 4, noTarget: false, noCollide: false, heavy: false, name: 'Minecart' }, Minecart);

// ---- boats -------------------------------------------------------------------------------------------
class Boat extends Entity {
  constructor(mgr, type, x, y, z, data) { super(mgr, type, x, y, z, data); this.persistent = true; this.wood = data.wood || 'oak'; this.fwd = 0; this.turn = 0; this.hw = 0.65; this.h = 0.55; this.oar = 0; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.pyaw = this.yaw; this.age++;
    const w = this.mgr.world, g = this.mgr.game; if (!w.isLoaded(this.x, this.z)) return;
    const wet = PHYS.fluidAt(w, this.x, this.y + 0.1, this.z) === 1, deep = PHYS.fluidAt(w, this.x, this.y + 0.32, this.z) === 1;
    this.inWater = wet;
    if (deep) this.vy = Math.min(2.2, this.vy + 0.7); else if (wet) this.vy *= 0.55; else this.vy -= 20 * TICK;
    let want = 0;
    if (this.rider && this.input) {
      if (this.input.l) this.turn += 0.011; if (this.input.r) this.turn -= 0.011;
      if (this.input.f) want = 1; if (this.input.b) want = -0.45;
      this.rider.yaw += this.turn;
    }
    this.turn *= 0.82; this.yaw += this.turn;
    const max = wet ? 8.4 : this.onGround ? 1.4 : 5;
    this.fwd += (want * max - this.fwd) * (want ? 0.05 : 0.035);
    const dx = Math.sin(this.yaw), dz = Math.cos(this.yaw);
    this.vx = dx * this.fwd; this.vz = dz * this.fwd;
    if (wet) { const f = this.mgr.currentAt(Math.floor(this.x), Math.floor(this.y + 0.1), Math.floor(this.z)); if (f) { this.vx += f[0] * 1.6; this.vz += f[1] * 1.6; } }
    const r = PHYS.move(w, this, 0.6, 0.5, this.vx * TICK, this.vy * TICK, this.vz * TICK, 0);
    this.onGround = r.ground; if (r.y) this.vy = 0; if (r.x || r.z) this.fwd *= 0.6;
    this.anim.speed = Math.abs(this.fwd); this.oar += Math.abs(this.fwd) * TICK * 2.2;
    if (wet && Math.abs(this.fwd) > 2 && this.age % 5 === 0) { g.fx.wake(this.x - dx * 0.8, this.y + 0.35, this.z - dz * 0.8); if (this.age % 15 === 0) g.sound('row', this); }
  }
  interact(p) { if (!this.rider && !p.sneaking) { p.mount(this); this.mgr.game.emit('ride', { type: 'boat' }); return true; } return false; }
  damage(n, src) { this.hp -= n; if (this.hp <= 0 || (src && src.creative)) { this.removed = true; if (this.rider) this.rider.dismount(); this.mgr.game.dropItem(mkStack((ITEMS[this.wood + '_boat'] ? this.wood : 'oak') + '_boat'), this.x, this.y + 0.5, this.z); } return true; }
  render(batch, alpha, time) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha + (this.inWater ? Math.sin(time * 1.9 + this.id) * 0.03 : 0), z = this.pz + (this.z - this.pz) * alpha, l = this.lightCache;
    let d = this.yaw - this.pyaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    const yaw = this.pyaw + d * alpha;
    const m = this._mat || (this._mat = new THREE.Matrix4()); _e.set(0, yaw, Math.sin(time * 1.3 + this.id) * 0.025, 'YXZ'); m.makeRotationFromEuler(_e); m.setPosition(x, y, z);
    const col = C3(PH.WOODS.find(t => t[0] === this.wood)[3]), dark = C3(PH.WOODS.find(t => t[0] === this.wood)[2]);
    const part = (cx, cy, cz, sx, sy, sz, c, ry, rz) => { _bm.copy(m); _t.makeTranslation(cx, cy, cz); _bm.multiply(_t); if (ry || rz) { _e.set(0, ry || 0, rz || 0, 'YXZ'); _r.makeRotationFromEuler(_e); _bm.multiply(_r); } _bm2.makeScale(sx, sy, sz); _bm.multiply(_bm2); batch.push(_bm, [sx, sy, sz], c, dark, PAT.wood, 0, l, 0.6, null, 0, 0, 0); };
    part(0, 0.12, 0, 0.86, 0.1, 1.5, dark);
    part(0.5, 0.32, 0, 0.12, 0.36, 1.55, col); part(-0.5, 0.32, 0, 0.12, 0.36, 1.55, col);
    part(0.27, 0.34, 0.92, 0.12, 0.38, 0.7, col, -0.75); part(-0.27, 0.34, 0.92, 0.12, 0.38, 0.7, col, 0.75);
    part(0, 0.32, -0.8, 1.0, 0.36, 0.12, col);
    part(0, 0.34, -0.35, 0.88, 0.07, 0.25, col); part(0, 0.34, 0.3, 0.88, 0.07, 0.2, col);
    const s = Math.sin(this.oar * 2.2) * 0.6;
    for (const side of [1, -1]) { part(side * 0.86, 0.38, Math.sin(this.oar * 2.2) * 0.25, 0.9, 0.06, 0.06, dark, side * s * 0.6, side * (-0.3 + Math.cos(this.oar * 2.2) * 0.22)); }
  }
  save() { return { type: 'boat', x: this.x, y: this.y, z: this.z, data: { wood: this.wood, yaw: this.yaw } }; }
}
defineSpecial('boat', { w: 1.3, h: 0.55, hp: 5, noTarget: false, noCollide: false, name: 'Boat', seat: 0.15 }, Boat);

// ---- fishing bobber ------------------------------------------------------------------------------------
class Bobber extends Entity {
  constructor(mgr, type, x, y, z, data) { super(mgr, type, x, y, z, data); this.wait = 0; this.bite = 0; this.persistent = true; this.hw = 0.1; this.h = 0.2; }
  tick() {
    this.px = this.x; this.py = this.y; this.pz = this.z; this.age++;
    const w = this.mgr.world, g = this.mgr.game, o = this.owner;
    if (!o || o.dead || Math.hypot(o.x - this.x, o.z - this.z) > 34 || (o === g.player && (!o.heldDef() || o.heldDef().use !== 'fish'))) { this.removed = true; if (o && o.bobber === this) o.bobber = null; return; }
    const wet = PHYS.fluidAt(w, this.x, this.y + 0.05, this.z) === 1;
    if (wet) { this.vx *= 0.7; this.vz *= 0.7; this.vy = this.vy * 0.6 + (PHYS.fluidAt(w, this.x, this.y + 0.18, this.z) === 1 ? 0.8 : -0.1); } else this.vy -= 20 * TICK;
    const r = PHYS.move(w, this, 0.08, 0.15, this.vx * TICK, this.vy * TICK, this.vz * TICK, 0);
    if (r.ground) { this.vx *= 0.4; this.vz *= 0.4; this.vy = 0; }
    if (wet) {
      if (this.bite > 0) { this.bite--; this.vy -= 0.5; }
      else if (this.wait <= 0) this.wait = Math.round((90 + g.rng() * 260) * (g.weather.level > 0.5 ? 0.65 : 1));
      else if (--this.wait <= 0) { this.bite = 26; this.vy = -3.2; g.sound('splash', this); g.fx.splash(this.x, this.y + 0.2, this.z); }
    }
  }
  reel(p) {
    const g = this.mgr.game; this.removed = true;
    if (this.bite > 0) {
      const loot = LOOT.roll('fishing', g.rng, 1)[0];
      if (loot) { const e = g.dropItem(loot, this.x, this.y + 0.3, this.z); const dx = p.x - this.x, dz = p.z - this.z; e.vx = dx * 1.1; e.vz = dz * 1.1; e.vy = 5.5 + Math.max(0, p.y - this.y); e.pickupDelay = 6; g.toast('Caught: ' + ITEMS[loot.name].label, 'good'); g.emit('fish', { item: loot.name }); p.gainXp(2 + g.rng.int(4)); }
      g.sound('reel', p);
    } else g.sound('reel', p);
  }
  render(batch, alpha) {
    const x = this.px + (this.x - this.px) * alpha, y = this.py + (this.y - this.py) * alpha, z = this.pz + (this.z - this.pz) * alpha, l = this.lightCache;
    pushBox(batch, x, y + 0.12, z, 0.14, 0.14, 0.14, 0, 0, 0, C3('#d8342c'), null, 0, 0, l); pushBox(batch, x, y + 0.04, z, 0.12, 0.1, 0.12, 0, 0, 0, C3('#f4f0e4'), null, 0, 0, l);
    const o = this.owner;
    if (o && o.lookDir) { const d = o.lookDir(), [ex, ey, ez] = o.eyePos(alpha); const hand = [ex + d[0] * 0.8 + Math.cos(o.yaw) * 0.32, ey - 0.15 + d[1] * 0.8, ez + d[2] * 0.8 - Math.sin(o.yaw) * 0.32]; pushBeam(batch, hand, [x, y + 0.18, z], 0.012, C3('#e8e8e8'), null, 0, 0, l); }
  }
  save() { return null; }
}
defineSpecial('bobber', {}, Bobber);
