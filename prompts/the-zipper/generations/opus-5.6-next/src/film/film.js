import * as THREE from 'three';
import { Post } from '../engine/post.js';
import { halton } from '../engine/core.js';
import { clamp, smooth } from '../engine/util.js';

export const DUR = 40, FPS = 60, SHUTTER = .5 / FPS; // 180 degree shutter
const FAST = [[5.35, 5.95, 1.5], [21.9, 22.9, 1.5], [28.0, 28.6, 1.5], [29.2, 30.1, 1.5], [31.0, 31.9, 1.5], [33.7, 34.55, 2]]; // from, to, times as many sub-frames
const gcd = (a, b) => b ? gcd(b, a % b) : a, STEP = {}; const lensAt = (k, N) => { let p = STEP[N]; if (!p) { p = Math.max(1, Math.round(N * .618)); while (gcd(p, N) !== 1) p++; STEP[N] = p; } return k * p % N; }; // the lens is visited in another order than time, so that blur by motion and by the lens do not form one pattern
const V3 = (a) => a.isVector3 ? a.clone() : new THREE.Vector3(...a);

/* World chain: 0 Manhattan, 1 ocean, 2 desert, 3 city, 4 jungle, 5 ice, 6 = Manhattan again (the jacket).
 * iface[i] places world i+1 inside world i:  x_i = a + s * q * (x_{i+1} - b).   Uniform scale only, so a pinhole camera
 * sees no seam: perspective is scale invariant. `n` is the sheet normal in world i, pointing to the side the camera comes from. */
export class Film {
  constructor(E, worlds, ifaces, o = {}) {
    this.E = E; this.W = worlds; this.I = ifaces.map(f => ({ ...f, q: new THREE.Quaternion(...(f.q || [0, 0, 0, 1])), a: V3(f.a), b: V3(f.b), n: V3(f.n).normalize() })); this.post = new Post(E); this.o = o; for (const k of ['mAdd', 'mDown', 'mUp', 'mTAA', 'mFinal']) E.start(this.post[k]);
    this.keys = []; for (let w = 0; w <= 6; w++) { const src = w === 6 ? this.W[0].cam6 : this.W[w].cam; for (const k of src || []) this.keys.push({ ...k, w }); } this.keys.sort((a, b) => a.t - b.t);
    for (const k of this.keys) { k.P = V3(k.p); const f = k.look ? V3(k.look).sub(k.P).normalize() : V3(k.dir).normalize(); const up = V3(k.up || [0, 1, 0]); const r = f.clone().cross(up).normalize(), u = r.clone().cross(f); k.Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, u, f.clone().negate())); if (k.roll) k.Q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), k.roll * Math.PI / 180)); k.fov = k.fov || 50; k.focus = k.focus || (k.look ? V3(k.look).distanceTo(k.P) : 10); k.ap = (18 / Math.tan(k.fov * Math.PI / 360) / 1000) / (k.f || 8) / 2; }
    this.scale = Array(7).fill(1); for (let i = 1; i <= 6; i++) this.scale[i] = this.scale[i - 1] * this.I[i - 1].s; // metres of world 0 per metre of world i
    this.cross = this.I.map((f, i) => this._crossTime(i));
  }
  // similarity taking coordinates of world `from` to world `to`
  rel(from, to) { const key = from * 8 + to; this._rc = this._rc || {}; if (this._rc[key]) return this._rc[key]; let s = 1, q = new THREE.Quaternion(), t = new THREE.Vector3(); const ap = (S, Q, T) => { t.applyQuaternion(Q).multiplyScalar(S).add(T); q.premultiply(Q); s *= S; };
    for (let w = from; w > to; w--) { const f = this.I[(w - 1) % 6]; ap(f.s, f.q, f.a.clone().sub(f.b.clone().applyQuaternion(f.q).multiplyScalar(f.s))); } for (let w = from; w < to; w++) { const f = this.I[w % 6], qi = f.q.clone().invert(); ap(1 / f.s, qi, f.b.clone().sub(f.a.clone().applyQuaternion(qi).multiplyScalar(1 / f.s))); } return this._rc[key] = { s, q, t }; }
  _key(i, c) { // key i (cyclic) expressed in world c
    const n = this.keys.length, cyc = Math.floor(i / n), k = this.keys[((i % n) + n) % n]; let w = k.w, t = k.t + cyc * DUR; if (cyc > 0) w = k.w + 6; if (cyc < 0) w = k.w - 6; // Manhattan is both world 0 and world 6
    let R; if (w >= 0 && w <= 6) R = this.rel(w, c); else if (w > 6) { const A = this.rel(w - 6, 0), B = this.rel(6, c); R = { s: A.s * B.s, q: B.q.clone().multiply(A.q), t: A.t.clone().applyQuaternion(B.q).multiplyScalar(B.s).add(B.t) }; } else { const A = this.rel(w + 6, 6), B = this.rel(0, c); R = { s: A.s * B.s, q: B.q.clone().multiply(A.q), t: A.t.clone().applyQuaternion(B.q).multiplyScalar(B.s).add(B.t) }; }
    return { t, P: k.P.clone().applyQuaternion(R.q).multiplyScalar(R.s).add(R.t), Q: R.q.clone().multiply(k.Q), L: [Math.log(Math.tan(k.fov * Math.PI / 360)), Math.log(k.focus * R.s), Math.log(k.ap * R.s)] };
  }
  _eval(t, c) {
    const K = this.keys, n = K.length; let i = -1; while (i + 1 < n && K[i + 1].t <= t) i++; const k = [i - 1, i, i + 1, i + 2].map(j => this._key(j, c)); const h = k[2].t - k[1].t, s = (t - k[1].t) / h, s2 = s * s, s3 = s2 * s; const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2; const d0 = k[1].t - k[0].t, d2 = k[3].t - k[2].t;
    for (let j = 1; j < 4; j++) if (k[j].Q.dot(k[j - 1].Q) < 0) { k[j].Q.x *= -1; k[j].Q.y *= -1; k[j].Q.z *= -1; k[j].Q.w *= -1; }
    const her = g => { const a = g(k[0]), b = g(k[1]), e = g(k[2]), f = g(k[3]); return b.map((_, d) => { const v1 = (b[d] - a[d]) / d0, v2 = (e[d] - b[d]) / h, v3 = (f[d] - e[d]) / d2; const m1 = (v1 * h + v2 * d0) / (h + d0), m2 = (v2 * d2 + v3 * h) / (h + d2); return h00 * b[d] + h10 * h * m1 + h01 * e[d] + h11 * h * m2; }); };
    const p = her(x => [x.P.x, x.P.y, x.P.z]), q = her(x => [x.Q.x, x.Q.y, x.Q.z, x.Q.w]), l = her(x => x.L); return { p, q, l };
  }
  /** Smoothed camera at film time t, in the metres of world c. */
  camera(t, c) {
    t = ((t % DUR) + DUR) % DUR; const G = [[-.10, .09], [-.05, .24], [0, .34], [.05, .24], [.1, .09]]; let p = [0, 0, 0], q = [0, 0, 0, 0], l = [0, 0, 0], q0 = null;
    for (const [d, w] of G) { let u = t + d, cc = c; let e; if (u < 0) { u += DUR; e = this._wrapEval(u, c, -1); } else if (u >= DUR) { u -= DUR; e = this._wrapEval(u, c, 1); } else e = this._eval(u, cc); if (!q0) q0 = e.q; const sg = q0[0] * e.q[0] + q0[1] * e.q[1] + q0[2] * e.q[2] + q0[3] * e.q[3] < 0 ? -1 : 1; for (let i = 0; i < 3; i++) { p[i] += w * e.p[i]; l[i] += w * e.l[i]; } for (let i = 0; i < 4; i++) q[i] += w * sg * e.q[i]; }
    const Q = new THREE.Quaternion(...q).normalize(); const hh = this._hand(t); Q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(hh[0], hh[1], hh[2])));
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(Q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(Q), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(Q); const ty = Math.exp(l[0]);
    return { pos: new THREE.Vector3(...p), right, up, fwd, ty, tx: ty * 1080 / 1350, focus: Math.exp(l[1]), ap: Math.exp(l[2]) };
  }
  _wrapEval(u, c, dir) { // near the loop point world 6 and world 0 coincide
    if (c === 0 && dir < 0) return this._eval(u, 6); if (c === 6 && dir > 0) return this._eval(u, 0); return this._eval(dir < 0 ? 0 : DUR - 1e-6, c); }
  _hand(t) { const w = 2 * Math.PI * t / DUR, f = (n, p) => Math.sin(w * n + p); const a = .00085; return [a * (f(13, 1) + .6 * f(29, 2.1) + .35 * f(61, .4)), a * (f(11, 4) + .6 * f(31, .7) + .35 * f(67, 2.2)), a * .6 * (f(7, 2) + .5 * f(19, 5))]; } // barely perceptible, loops exactly
  side(t, i) { const f = this.I[i], c = this.camera(t, i); return c.pos.sub(f.a).dot(f.n); }
  _crossTime(i) { const c = this.o.cross[i]; let a = c - 1.2, b = c + 1.2; let best = c; for (let x = a, p = this.side(a, i); x < b; x += .02) { const q = this.side(x + .02, i); if (p > 0 && q <= 0) { let l = x, h = x + .02; for (let k = 0; k < 24; k++) { const m = (l + h) / 2; if (this.side(m, i) > 0) l = m; else h = m; } best = (l + h) / 2; break; } p = q; } return best; }
  worldAt(t) { let c = 0; for (let i = 0; i < 6; i++) if (t >= this.cross[i]) c = i + 1; return c; }
  /** What to draw at time t: [{w: chain index, behind, inside}] from far to near. */
  plan(t) {
    const c = this.worldAt(t), L = []; const I = this.I;
    if (c === 6) { if (t < (I[5].shut ?? 37.2)) { L.push({ w: 5 }); if (t > this.cross[5] + .16) L.push({ w: 6, behind: true }); } else if (t >= DUR + I[0].from) L.push({ w: 7 }, { w: 6, behind: true }); else L.push({ w: 6 }); return L; } // chain 7 = the ocean again, behind the new sky
    if (c < 5 && t >= I[c].from) { L.push({ w: c + 1 }); L.push({ w: c, behind: true, inside: Math.abs(this.side(t, c)) < (I[c].inside || 0) }); }
    else if (c === 5 && t >= I[5].from) { L.push({ w: 6, lite: true }, { w: 5, behind: true }); }
    else L.push({ w: c });
    if (c > 0 && t < this.cross[c - 1] + (I[c - 1].tail ?? .4)) L.push({ w: c - 1, behind: true, inside: true });
    return L;
  }
  /** One sub-frame of the film (or of a free camera) into E.hdr. */
  sub(t, k, N, jitter, o = {}) {
    const E = this.E; t = ((t % DUR) + DUR) % DUR; const P = o.plan || this.plan(t); const c = o.world ?? this.worldAt(t); const cam = o.cam || this.camera(t, c); const film = E.film;
    const jx = jitter[0] * 2 / E.W, jy = jitter[1] * 2 / E.H; let lx = 0, ly = 0; if (film && !o.noDof) { const q = lensAt(k, N), r = Math.sqrt((q + .5) / N), a = q * 2.399963 + .3; lx = r * Math.cos(a) * cam.ap; ly = r * Math.sin(a) * cam.ap; }
    this.active = P.map(x => x.w);
    P.forEach((q, i) => {
      const W = this.W[q.w % 6], R = this.rel(c, q.w), S = R.s; W.chain = q.w; const tv = v => v.clone().applyQuaternion(R.q);
      const lc = { right: tv(cam.right), up: tv(cam.up), fwd: tv(cam.fwd), tx: cam.tx, ty: cam.ty, focus: cam.focus * S, jx, jy, world: q.w };
      lc.pos = cam.pos.clone().applyQuaternion(R.q).multiplyScalar(S).add(R.t).addScaledVector(lc.right, lx * S).addScaledVector(lc.up, ly * S); lc.sx = -lx / cam.focus; lc.sy = -ly / cam.focus; lc.ap = cam.ap * S;
      let entry = null; if (i === 0 && P.length > 1 && !q.lite) { const nb = P[1].w; if (nb === q.w - 1) { const f = this.I[nb % 6], n = f.n.clone().applyQuaternion(f.q.clone().invert()); entry = new THREE.Vector4(n.x, n.y, n.z, -n.dot(f.b)); } }
      const tw = o.time ? o.time(q.w, t) : q.w === 7 ? t - DUR : t; if (W._ut !== tw || o.force) { W.update && W.update(tw, { chain: q.w, film: this, clock: o.clock || 0 }); if (W.zip) W.zip.update(W.zipTime ? W.zipTime(tw) : tw); for (const z of W.zips || []) z.update(W.zipTime ? W.zipTime(tw) : tw); W._ut = tw; }
      E.renderWorld(W, lc, k, N, i === 0, { t: W.zipTime ? W.zipTime(tw) : tw, behind: q.behind, inside: q.inside, entry, scale: S, lite: q.lite, skyOnly: q.w === 5 && c === 6, clock: o.clock || 0, bias: q.w > c ? 1 + .9 * smooth(.6, 2, this.cross[q.w - 1] - t) : 1 }); // from outside, the open jacket looks straight up into the winter sky
      if (i === P.length - 1) this.lastCam = lc;
    });
  }
  /** Live: draw every world once from the moments the film really shows, so nothing is built while it plays. */
  async warm(progress) { const T = [.2, 2.2, 4.2, 5.2, 5.9, 8, 10.5, 11.2, 12, 14, 16.6, 17.3, 19, 21.5, 22.5, 23, 25, 27.5, 28.5, 31, 33, 33.8, 34, 34.6, 36, 37, 38.5, 39.7]; let i = 0; for (const t of T) { this.sub(t, 0, 1, [0, 0], {}); if (i === 0) this.post.taa(this.lastCam); this.post.finish(this.E.hdr, 1, 108, 135, { target: this._wt || (this._wt = this.E.rt(108, 135)) }); await this.sync(); progress && progress(++i / T.length); } this.post.prev = null; this.E.hist = 0; for (const w of this.W) { w._ut = undefined; w._shT = undefined; w._psT = undefined; } }
  /** The camera of the last sub-frame, moved on by dt: same world, same point on the lens. */
  _next(t, dt) { const a = this.lastCam, A = this.camera(t, a.world), wrap = t + dt >= DUR && a.world === 6, B = this.camera(t + dt, wrap ? 0 : a.world), o = a.pos.clone().sub(A.pos), lx = o.dot(a.right), ly = o.dot(a.up); B.pos.addScaledVector(B.right, lx).addScaledVector(B.up, ly); B.sx = a.sx; B.sy = a.sy; return B; }
  /** Sub-frames for a film frame: half as many again where something crosses the picture very fast, so that its copies melt into one blur. */
  subsAt(t) { const N = this.o.subs || 24; const f = N >= 12 && FAST.find(([a, b]) => t > a && t < b); return f ? Math.ceil(N * f[2] / 4) * 4 : N; }
  /** Deterministic film frame. */
  async frame(t, opt = {}) {
    const E = this.E, N = opt.subs || this.subsAt(t), dw = opt.w || 1080, dh = opt.h || 1350; this.post.clear();
    for (let k = 0; k < N; k++) { const tk = t + ((k + .5) / N - .5) * SHUTTER * (opt.still ? 0 : 1); const c = N > 3 ? k & 3 : 0, sh = [c & 1, c >> 1]; /* screen derivatives have one value per 2 x 2 pixels: shift those blocks from sub-frame to sub-frame */ this.sub(tk, k, N, [halton(k + 1, 2) - .5 + sh[0], halton(k + 1, 3) - .5 + sh[1]], opt); this.post.accumulate(1 / N, opt.noDof ? null : this.lastCam, N, k, sh, opt.still || opt.cam ? null : this._next(tk, SHUTTER / N)); await this.sync(); }
    this.post.finish(E.acc, 1, dw, dh, { frame: Math.round(t * FPS) % (DUR * FPS), exposure: this.exposure(t) });
    await this.sync(); return t;
  }
  exposure(t) { const c = this.worldAt(((t % DUR) + DUR) % DUR); const X = this.W.map(w => w.exposure || 1), e = i => X[i % 6]; let v = e(c); t = ((t % DUR) + DUR) % DUR; for (let i = 0; i < 6; i++) { const T = this.cross[i]; if (Math.abs(t - T) < .7) { const k = smooth(T - .7, T + .7, t); v = Math.exp(Math.log(e(i)) * (1 - k) + Math.log(e(i + 1)) * k); } } return v * (1 - .27 * smooth(33.75, 34.35, t) * (1 - smooth(35.9, 37.7, t))); } // stopped down while sunlit yellow cloth fills the picture
  /** Wait until the GPU has finished what was submitted, without blocking the thread. */
  async sync() { const gl = this.E.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 20000; i++) { const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; await new Promise(r => { this._ch = this._ch || new MessageChannel(); this._ch.port1.onmessage = r; this._ch.port2.postMessage(0); }); } gl.deleteSync(f); }
}
