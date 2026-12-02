// ---------------------------------------------------------------------------------------------
// INSTANCED BATCHES: every creature, villager, boss, dropped item and debris cube is a set of
// boxes drawn from one buffer; particles are instanced sprites. Lenses only swap the material.
// ---------------------------------------------------------------------------------------------
const PAT = { solid: 0, spots: 1, stripes: 2, wool: 3, scales: 4, fur: 5, bark: 6, crystal: 7, cloth: 8, plate: 9, bone: 10, skin: 11, glow: 12, eye: 13, cracks: 14, block: 15, moss: 16, wicker: 17, mask: 18, feather: 19, ghost: 20, wood: 21, stars: 22, crack: 23 };
const BF = { emissive: 1, eye: 2, fur: 4, ghost: 8, block: 16, metal: 32, outline: 64, noshadow: 128 };

// the Lens a box is drawn in: set by the caller (an entity wears the realm at its feet), or looked up from the box's position
let BOX_LENS = -1, BOX_MIX = null, BOX_CAM_LENS = 1;
const BOX_ATTRS = ['i0', 'i1', 'i2', 'iA', 'iB', 'iL', 'iS', 'iX', 'iF'];
const BOX_STRIDE = BOX_ATTRS.length * 4;

class BoxBatch {
  constructor() {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setIndex(cube.getIndex()); g.setAttribute('position', cube.getAttribute('position')); g.setAttribute('normal', cube.getAttribute('normal'));
    this.geo = g; this.cap = 0; this.n = 0;
    this.alloc(2048);
    this.mesh = new THREE.Mesh(g, DUMMY_MAT); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
    this.mask = 0; this.lensBox = new Float32Array(12 * 6);
  }
  alloc(cap) {
    const data = new Float32Array(cap * BOX_STRIDE);
    if (this.data) { data.set(this.data); this.geo.dispose(); }
    this.data = data; this.cap = cap;
    this.buffer = new THREE.InstancedInterleavedBuffer(data, BOX_STRIDE, 1);
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    BOX_ATTRS.forEach((name, k) => this.geo.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, 4, k * 4)));
  }
  begin() { this.n = 0; this.mask = 0; const b = this.lensBox; for (let l = 0; l < 12; l++) { b[l * 6] = b[l * 6 + 1] = b[l * 6 + 2] = 1e9; b[l * 6 + 3] = b[l * 6 + 4] = b[l * 6 + 5] = -1e9; } }
  // m: THREE.Matrix4 mapping the unit cube centred at the origin to the world
  push(m, size, colA, colB, pattern, flags, light, seed, tex, flash, dissolve, kind) {
    if (this.n >= this.cap) this.alloc(this.cap * 2);
    const d = this.data, o = this.n * BOX_STRIDE, e = m.elements;
    d[o] = e[0]; d[o + 1] = e[4]; d[o + 2] = e[8]; d[o + 3] = e[12];
    d[o + 4] = e[1]; d[o + 5] = e[5]; d[o + 6] = e[9]; d[o + 7] = e[13];
    d[o + 8] = e[2]; d[o + 9] = e[6]; d[o + 10] = e[10]; d[o + 11] = e[14];
    d[o + 12] = colA[0]; d[o + 13] = colA[1]; d[o + 14] = colA[2]; d[o + 15] = pattern;
    d[o + 16] = colB[0]; d[o + 17] = colB[1]; d[o + 18] = colB[2]; d[o + 19] = flags;
    d[o + 20] = light[0]; d[o + 21] = light[1]; d[o + 22] = light[2]; d[o + 23] = light[3];
    d[o + 24] = size[0]; d[o + 25] = size[1]; d[o + 26] = size[2]; d[o + 27] = seed;
    let lens = BOX_LENS;
    if (BOX_MIX) lens = ((Math.imul(this.n, 0x9e3779b1) >>> 8) / 16777216) < BOX_MIX.p ? BOX_MIX.b : BOX_MIX.a;
    else if (lens < 0) lens = G.world ? G.world.lensAtBlock(d[o + 3], d[o + 7], d[o + 11]) : BOX_CAM_LENS;
    this.mask |= 1 << lens; const lb = this.lensBox, ex = Math.max(size[0], size[1], size[2]) * 0.9 + 0.5, k6 = lens * 6;
    if (d[o + 3] - ex < lb[k6]) lb[k6] = d[o + 3] - ex; if (d[o + 7] - ex < lb[k6 + 1]) lb[k6 + 1] = d[o + 7] - ex; if (d[o + 11] - ex < lb[k6 + 2]) lb[k6 + 2] = d[o + 11] - ex;
    if (d[o + 3] + ex > lb[k6 + 3]) lb[k6 + 3] = d[o + 3] + ex; if (d[o + 7] + ex > lb[k6 + 4]) lb[k6 + 4] = d[o + 7] + ex; if (d[o + 11] + ex > lb[k6 + 5]) lb[k6 + 5] = d[o + 11] + ex;
    d[o + 28] = tex ? tex[0] : 0; d[o + 29] = tex ? tex[1] : 0; d[o + 30] = tex ? tex[2] : 0; d[o + 31] = lens;
    d[o + 32] = flash || 0; d[o + 33] = dissolve || 0; d[o + 34] = kind || 0; d[o + 35] = 0;
    this.n++;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, Math.max(1, this.n) * BOX_STRIDE); this.buffer.needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }
}

// sprite shapes understood by every Lens's particle shader
const SPR = { puff: 0, spark: 1, flame: 2, drop: 3, flake: 4, leaf: 5, petal: 6, bubble: 7, heart: 8, rune: 9, glowdot: 10, streak: 11, shard: 12, note: 13, zzz: 14, ring: 15 };
const SPR_STRIDE = 12;
class SpriteBatch {
  constructor(additive) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo = g; this.additive = additive; this.n = 0; this.cap = 0;
    this.alloc(4096);
    this.mesh = new THREE.Mesh(g, DUMMY_MAT); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    this.scene = new THREE.Scene(); this.scene.add(this.mesh); this.scene.matrixWorldAutoUpdate = false;
  }
  alloc(cap) {
    const data = new Float32Array(cap * SPR_STRIDE);
    if (this.data) { data.set(this.data); this.geo.dispose(); }
    this.data = data; this.cap = cap;
    this.buffer = new THREE.InstancedInterleavedBuffer(data, SPR_STRIDE, 1); this.buffer.setUsage(THREE.DynamicDrawUsage);
    ['sPos', 'sCol', 'sExt'].forEach((nm, k) => this.geo.setAttribute(nm, new THREE.InterleavedBufferAttribute(this.buffer, 4, k * 4)));
  }
  begin() { this.n = 0; }
  push(x, y, z, size, r, g, b, a, shape, rot, stretch, light) {
    if (this.n >= this.cap) { if (this.cap >= 65536) return; this.alloc(this.cap * 2); }
    const d = this.data, o = this.n * SPR_STRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = a;
    d[o + 8] = shape; d[o + 9] = rot || 0; d[o + 10] = stretch || 1; d[o + 11] = light === undefined ? 1 : light;
    this.n++;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, Math.max(1, this.n) * SPR_STRIDE); this.buffer.needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }
}
