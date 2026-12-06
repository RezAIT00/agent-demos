// Where the ears are. Given a camera and a time this works out which slices are around it,
// how high it is, how fast it moves and how any point in the world sounds from there.
// Everything is read-only: nothing here touches the scene that gets drawn.
import * as THREE from 'three';
import { offsetAt, rotY, R_OUTER, TAN_HALF, CORE_POS } from '../config.js';
import { clamp, sat, smooth, lerp } from '../lib/math.js';

export const WEDGES = Array.from({ length: 8 }, (_, i) => ({ c: Math.cos(rotY(i)), s: Math.sin(rotY(i)), dx: Math.sin(i * Math.PI / 4), dz: -Math.cos(i * Math.PI / 4) }));

// wedge-local point to world space at time t
export function toWorld(w, x, y, z, off, out) {
  const W = WEDGES[w];
  out[0] = W.c * x + W.s * z + W.dx * off;
  out[1] = y;
  out[2] = -W.s * x + W.c * z + W.dz * off;
  return out;
}

// world point to the wedge it is over, with local coordinates
export function toLocal(X, Z, off) {
  const w = ((Math.round(Math.atan2(X, -Z) / (Math.PI / 4)) % 8) + 8) % 8;
  const W = WEDGES[w];
  const px = X - W.dx * off, pz = Z - W.dz * off;
  const x = W.c * px - W.s * pz, z = W.s * px + W.c * pz;
  const inside = x > 0 && x * TAN_HALF - Math.abs(z) > 0 && Math.hypot(x, z) < R_OUTER;
  return { w, x, z, inside };
}

export class Listener {
  constructor(terrain) {
    this.terrain = terrain;
    this.pos = [0, 0, 0];
    this.right = [1, 0, 0];
    this.up = [0, 1, 0];
    this.fwd = [0, 0, -1];
    this.speed = 0;
    this.halfH = 0.7;
    this.weights = new Float32Array(8);
    this.v = new THREE.Vector3();
  }

  set(camera, t, speed) {
    const e = camera.matrixWorld.elements;
    camera.updateMatrixWorld();
    this.pos = [camera.position.x, camera.position.y, camera.position.z];
    this.right = [e[0], e[1], e[2]];
    this.up = [e[4], e[5], e[6]];
    this.fwd = [-e[8], -e[9], -e[10]];
    this.speed = speed;
    this.t = t;
    this.off = offsetAt(t);
    this.halfH = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);

    const [X, Y, Z] = this.pos;
    const L = toLocal(X, Z, this.off);
    this.cell = L.inside ? L.w : -1;
    this.wedge = L.w;
    const ground = L.inside ? this.terrain.height(L.w, L.x, L.z) : 0;
    this.height = Y - ground;
    // down between the slices, under the level of the land
    this.below = L.inside ? 0 : smooth(35, -30, Y) * smooth(2450, 2200, Math.hypot(X, Z));
    this.alt = clamp(1 / (1 + Math.max(0, this.height - 25) / 210), 0.05, 1);
    this.sky = smooth(250, 1800, this.height);
    const core = Math.hypot(X - CORE_POS[0], Y - CORE_POS[1], Z - CORE_POS[2]);
    this.coreDist = core;
    this.core = smooth(1050, 260, core);

    // which countries are heard: judged a little way ahead, where the picture is
    const reach = clamp(Math.max(0, this.height) * 1.1 + 45, 45, 480);
    const px = X + this.fwd[0] * reach, pz = Z + this.fwd[2] * reach;
    const r = Math.hypot(px, pz);
    const a = Math.atan2(px, -pz);
    let total = 0;
    for (let i = 0; i < 8; i++) {
      let d = a - i * Math.PI / 4;
      d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (Math.PI / 4);
      this.weights[i] = smooth(0.82, 0.3, d);
      total += this.weights[i];
    }
    const centre = smooth(520, 120, r);
    const far = smooth(2300, 3600, r);
    for (let i = 0; i < 8; i++) {
      let w = this.weights[i] / Math.max(1e-6, total);
      w = lerp(w, 0.125, Math.max(centre, far * 0.8));
      this.weights[i] = w;
    }
    return this;
  }

  // gain, pan and low-pass for a point source. ref: full level within this distance
  hear(px, py, pz, ref, out, far = ref * 22) {
    const dx = px - this.pos[0], dy = py - this.pos[1], dz = pz - this.pos[2];
    const d = Math.hypot(dx, dy, dz);
    if (d > far) { out.g = 0; out.pan = 0; out.cut = 700; out.d = d; return out; }
    const x = (dx * this.right[0] + dy * this.right[1] + dz * this.right[2]) / Math.max(1e-6, d);
    const z = (dx * this.fwd[0] + dy * this.fwd[1] + dz * this.fwd[2]) / Math.max(1e-6, d);
    const y = (dx * this.up[0] + dy * this.up[1] + dz * this.up[2]) / Math.max(1e-6, d);
    const az = Math.atan2(x, z);
    // on screen it sounds present, behind the camera it steps back
    const onScreen = smooth(this.halfH * 1.7, this.halfH * 0.7, Math.abs(az)) * smooth(1.0, 0.45, Math.abs(y));
    const fall = Math.pow(ref / Math.max(ref, d), 1.15) * smooth(far, far * 0.55, d);
    out.g = fall * (0.5 + 0.5 * onScreen);
    // sources very close to the head spread towards the middle
    out.pan = clamp(Math.sin(az) / Math.sin(this.halfH) * 0.72, -0.85, 0.85) * smooth(ref * 0.15, ref * 0.9, d);
    out.cut = clamp(19000 * Math.exp(-d / 650), 700, 19000);
    out.d = d;
    return out;
  }
}
