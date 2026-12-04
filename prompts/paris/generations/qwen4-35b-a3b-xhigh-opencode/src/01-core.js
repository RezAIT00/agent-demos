import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';

// ---------- deterministic RNG ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(18881889);
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];

// ---------- shared geometry ----------
const BOX = new RoundedBoxGeometry(1, 1, 1, 2, 0.07);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
const UP = new THREE.Vector3(0, 1, 0);

const dummy = new THREE.Object3D();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _c = new THREE.Color();

function beamMatrix(a, b, t) {
  const mid = _v.addVectors(a, b).multiplyScalar(0.5);
  const dir = _v2.subVectors(b, a);
  const len = dir.length();
  dummy.position.copy(mid);
  if (len > 1e-6) dummy.quaternion.setFromUnitVectors(UP, dir.normalize());
  else dummy.quaternion.identity();
  dummy.scale.set(t, len, t);
  dummy.updateMatrix();
  return dummy.matrix.clone();
}

// Batch of instance matrices -> one InstancedMesh
class Batch {
  constructor(geo, mat) { this.geo = geo; this.mat = mat; this.mats = []; this.colors = []; }
  add(m, color) { this.mats.push(m); if (color !== undefined) this.colors.push(color); return this; }
  addBeam(a, b, t, color) { return this.add(beamMatrix(a, b, t), color); }
  addBox(x, y, z, sx, sy, sz, color, ry = 0) {
    dummy.position.set(x, y, z); dummy.rotation.set(0, ry, 0); dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix(); return this.add(dummy.matrix.clone(), color);
  }
  build(opts = {}) {
    const n = this.mats.length;
    const im = new THREE.InstancedMesh(this.geo, this.mat, n);
    for (let i = 0; i < n; i++) im.setMatrixAt(i, this.mats[i]);
    if (this.colors.length) {
      for (let i = 0; i < n; i++) im.setColorAt(i, _c.set(this.colors[i] || 0xffffff));
      im.instanceColor.needsUpdate = true;
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = opts.shadow !== false;
    im.receiveShadow = opts.receive !== false;
    im.frustumCulled = false;
    return im;
  }
}

// dynamic instanced mesh whose matrices are rewritten every frame
class DynBatch {
  constructor(geo, mat, count, opts = {}) {
    this.count = count;
    this.im = new THREE.InstancedMesh(geo, mat, count);
    this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.im.castShadow = opts.shadow !== false;
    this.im.receiveShadow = opts.receive !== false;
    this.im.frustumCulled = false;
    if (opts.colors) {
      for (let i = 0; i < count; i++) this.im.setColorAt(i, _c.set(opts.colors[i % opts.colors.length]));
      this.im.instanceColor.needsUpdate = true;
    }
  }
  set(i, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    this.im.setMatrixAt(i, dummy.matrix);
  }
  hide(i) { dummy.position.set(0, -9999, 0); dummy.scale.set(0.0001, 0.0001, 0.0001); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); this.im.setMatrixAt(i, dummy.matrix); }
  flush() { this.im.instanceMatrix.needsUpdate = true; }
}

// ---------- materials ----------
const MAT = {
  iron: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.42, roughness: 0.52 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.92 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.95 }),
  rock: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 1.0 }),
  plaster: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.85 }),
  zinc: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.42 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.9 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.8 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.0, roughness: 0.95 }),
  spark: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.25, 0.28) }),
  coal: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.7, 0.12) }),
  smoke: new THREE.MeshStandardMaterial({ color: 0xc9c2b6, roughness: 1, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false }),
  water: new THREE.MeshStandardMaterial({ color: 0x3a6470, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.12 }),
  glint: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.85, 0.82, 0.75) }),
  window: new THREE.MeshStandardMaterial({ color: 0x2e3a46, roughness: 0.35, metalness: 0.3 }),
  bird: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
};
const IRON_TINTS = [0x6f4030, 0x7a4733, 0x653a2c, 0x74452f, 0x5f382a];
const WOOD_TINTS = [0x8a6742, 0x7d5c3a, 0x96714a, 0x6f5233];
const STONE_TINTS = [0xa39b8e, 0x948c80, 0xaca496, 0x8b8377];
const ROCK_TINTS = [0x6b5f52, 0x776a5c, 0x5c5248, 0x66594e, 0x4e463d];
const PLASTER_TINTS = [0xe9dcc0, 0xe4d6b8, 0xefe4cc, 0xdccfb2, 0xe6dac4];
const ZINC_TINTS = [0x7e858c, 0x8a9097, 0x747b82, 0x93999f];
const LEAF_TINTS = [0x5a7248, 0x6b7d4a, 0x4f6a42, 0x7c8450, 0x66794e];
const SKIN_TINTS = [0xe8b894, 0xd9a67e, 0xc98f68, 0xf0c8a4];
const CLOTH_TINTS = [0x2c3440, 0x3a3f4a, 0x4a3b32, 0x27303c, 0x55443a, 0x333d4d, 0x5d3b3b, 0x3e4a3a, 0x6b4a52, 0x40506a, 0x715a3c, 0x2f4a44];
const HAT_TINTS = [0x1d1d22, 0x26262c, 0x191920, 0x2e2a26];
const PARASOL_TINTS = [0xd9c7a0, 0xb05a4a, 0x5a7a99, 0xc9b8d0, 0x8aa07a, 0xd0a060];
const BIRD_TINTS = [0xdad6cc, 0xb9b6ae, 0xe8e5dd, 0x9d9a93];