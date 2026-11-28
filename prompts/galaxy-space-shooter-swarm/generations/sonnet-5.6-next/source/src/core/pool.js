// Pooling helpers (WP-A). Goal: ZERO allocations in hot paths after warm-up.
//
//   const bolts = new Pool(() => new Bolt(), (b) => b.reset(), 256);   // create fn, optional reset fn, prewarm count, optional max
//   const b = bolts.get();  ...  bolts.release(b);  bolts.releaseAll();  bolts.active (array, iterate it; release() while iterating backwards is safe)
//   const slots = new SlotPool(4096);  const i = slots.alloc();  slots.free(i);   // integer slots for InstancedMesh / typed-array particle systems
//   for (let i = 0; i < slots.high; i++) if (slots.used[i]) {...}                  // iterate live slots (high = high-water mark -> set mesh.count)
//   import { tmp } from './pool.js';  const v = tmp.v3();                          // scratch THREE vectors from a ring; valid only until ~64 more tmp.v3() calls
import * as THREE from 'three';

const IDX = Symbol('poolIndex');

export class Pool {
  constructor(create, reset = null, prewarm = 0, max = Infinity) {
    this._create = create; this._reset = reset; this.max = max;
    this._free = []; this.active = [];
    for (let i = 0; i < prewarm; i++) this._free.push(create());
  }
  /** Returns an object (recycled if possible). Returns null when `max` live objects are out. */
  get() {
    let o = this._free.pop();
    if (o === undefined) { if (this.active.length >= this.max) return null; o = this._create(); }
    o[IDX] = this.active.length; this.active.push(o);
    return o;
  }
  release(o) {
    const i = o[IDX];
    if (i === undefined || this.active[i] !== o) return false;        // not ours / already released
    const last = this.active.pop();
    if (last !== o) { this.active[i] = last; last[IDX] = i; }
    o[IDX] = undefined;
    if (this._reset) this._reset(o);
    this._free.push(o);
    return true;
  }
  releaseAll() { while (this.active.length) this.release(this.active[this.active.length - 1]); }
  get freeCount() { return this._free.length; }
  get size() { return this._free.length + this.active.length; }
}

/** Fixed-capacity integer slot allocator (free-list). alloc() -> index | -1 when full. */
export class SlotPool {
  constructor(capacity) {
    this.capacity = capacity; this.used = new Uint8Array(capacity);
    this._free = new Int32Array(capacity); this._nFree = 0;
    this.high = 0;      // 1 + highest slot index handed out since everything was last free -> use as instanceCount / loop bound
    this.count = 0;     // live slots
  }
  alloc() {
    let i;
    if (this._nFree > 0) i = this._free[--this._nFree];
    else if (this.high < this.capacity) i = this.high++;
    else return -1;
    this.used[i] = 1; this.count++;
    return i;
  }
  free(i) {
    if (i < 0 || i >= this.high || !this.used[i]) return;
    this.used[i] = 0; this.count--;
    if (this.count === 0) { this.high = 0; this._nFree = 0; } else this._free[this._nFree++] = i;   // high only shrinks when everything is free
  }
  clear() { this.used.fill(0); this._nFree = 0; this.high = 0; this.count = 0; }
}

function ring(Cls, n) {
  const a = []; for (let i = 0; i < n; i++) a.push(new Cls());
  let i = 0;
  return () => { i = (i + 1) % n; return a[i]; };
}
/** Scratch objects for hot paths. Each call returns the next object of a ring: never keep it across frames or hand it to another system. */
export const tmp = {
  v3: ring(THREE.Vector3, 64), v2: ring(THREE.Vector2, 32), q: ring(THREE.Quaternion, 32), m4: ring(THREE.Matrix4, 16),
  c: ring(THREE.Color, 16), e: ring(THREE.Euler, 8),
};
