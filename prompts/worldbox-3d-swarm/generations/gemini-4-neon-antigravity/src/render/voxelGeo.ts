import * as THREE from 'three';

export interface BoxPart {
  /** Center position of the box */
  x: number;
  y: number;
  z: number;
  /** Width (X), Height (Y), Depth (Z) */
  w: number;
  h: number;
  d: number;
  /** Hex color applied to vertex colors (default 0xffffff) */
  color?: number;
  /** Optional Euler rotation in radians */
  rx?: number;
  ry?: number;
  rz?: number;
  /** Optional subtle shade multiplier override */
  shade?: number;
}

export interface ConePart {
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  radialSegments?: number;
  color?: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

const _color = new THREE.Color();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _normalMat = new THREE.Matrix3();
const _norm = new THREE.Vector3();

/**
 * Computes subtle tactile directional face shading baked into vertex colors.
 * Top faces get slightly brighter, undersides darker, side faces softly differentiated
 * so voxel shapes read crisply even in ambient shadow.
 */
function faceShadeFactor(nx: number, ny: number, nz: number): number {
  if (ny > 0.5) return 1.06;
  if (ny < -0.5) return 0.72;
  if (Math.abs(nx) > Math.abs(nz)) return nx > 0 ? 0.94 : 0.86;
  return nz > 0 ? 0.98 : 0.89;
}

/**
 * Builds a single crisp non-indexed BufferGeometry with baked directional vertex colors
 * from an array of voxel box primitives.
 */
export function buildVoxelGeometry(parts: BoxPart[], extraCones?: ConePart[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  for (const part of parts) {
    const box = new THREE.BoxGeometry(part.w, part.h, part.d);
    const nonIndexed = box.index ? box.toNonIndexed() : box;
    appendGeometry(
      nonIndexed,
      part.x,
      part.y,
      part.z,
      part.rx ?? 0,
      part.ry ?? 0,
      part.rz ?? 0,
      part.color ?? 0xffffff,
      part.shade ?? 1,
      positions,
      normals,
      colors,
    );
    if (nonIndexed !== box) nonIndexed.dispose();
    box.dispose();
  }

  if (extraCones) {
    for (const cone of extraCones) {
      const geo = new THREE.ConeGeometry(cone.radius, cone.height, cone.radialSegments ?? 4);
      const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
      appendGeometry(
        nonIndexed,
        cone.x,
        cone.y,
        cone.z,
        cone.rx ?? 0,
        cone.ry ?? 0,
        cone.rz ?? 0,
        cone.color ?? 0xffffff,
        1,
        positions,
        normals,
        colors,
      );
      if (nonIndexed !== geo) nonIndexed.dispose();
      geo.dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

function appendGeometry(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  hexColor: number,
  shadeMult: number,
  outPos: number[],
  outNorm: number[],
  outCol: number[],
): void {
  _pos.set(x, y, z);
  _euler.set(rx, ry, rz);
  _quat.setFromEuler(_euler);
  _mat4.compose(_pos, _quat, _scale);
  _normalMat.getNormalMatrix(_mat4);

  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  _color.setHex(hexColor);

  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.fromBufferAttribute(posAttr, i).applyMatrix4(_mat4);
    outPos.push(v.x, v.y, v.z);

    _norm.fromBufferAttribute(normAttr, i).applyMatrix3(_normalMat).normalize();
    outNorm.push(_norm.x, _norm.y, _norm.z);

    const shade = faceShadeFactor(_norm.x, _norm.y, _norm.z) * shadeMult;
    outCol.push(
      Math.min(1, _color.r * shade),
      Math.min(1, _color.g * shade),
      Math.min(1, _color.b * shade),
    );
  }
}

/** Fast deterministic hash in [0, 1) from integer tile coordinates */
export function tileHash(gx: number, gz: number, salt = 0): number {
  let h = (gx * 374761393 + gz * 668265263 + salt * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

/**
 * Dynamic capacity InstancedMesh helper that grows seamlessly if needed and supports
 * zero-allocation per-frame writes.
 */
export class DynamicInstancePool {
  public mesh: THREE.InstancedMesh;
  public count = 0;
  private capacity: number;
  private readonly scene: THREE.Scene;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.Material;
  private readonly castShadow: boolean;
  private readonly receiveShadow: boolean;
  private readonly usesColor: boolean;

  constructor(
    scene: THREE.Scene,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    initialCapacity: number,
    options?: {
      castShadow?: boolean;
      receiveShadow?: boolean;
      usesColor?: boolean;
      renderOrder?: number;
    },
  ) {
    this.scene = scene;
    this.geometry = geometry;
    this.material = material;
    this.capacity = Math.max(8, initialCapacity);
    this.castShadow = options?.castShadow ?? true;
    this.receiveShadow = options?.receiveShadow ?? true;
    this.usesColor = options?.usesColor ?? true;

    this.mesh = this.createMesh(this.capacity, options?.renderOrder);
    this.scene.add(this.mesh);
  }

  private createMesh(cap: number, renderOrder?: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(this.geometry, this.material, cap);
    mesh.count = 0;
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = this.receiveShadow;
    mesh.frustumCulled = false;
    if (renderOrder !== undefined) mesh.renderOrder = renderOrder;
    if (this.usesColor) {
      // Pre-allocate instanceColor buffer so setColorAt works immediately
      const white = new THREE.Color(0xffffff);
      mesh.setColorAt(0, white);
    }
    return mesh;
  }

  public reset(): void {
    this.count = 0;
  }

  public ensureCapacity(needed: number): void {
    if (needed <= this.capacity) return;
    let newCap = this.capacity;
    while (newCap < needed) newCap = Math.ceil(newCap * 1.6);

    const oldMesh = this.mesh;
    const newMesh = this.createMesh(newCap, oldMesh.renderOrder);

    // Preserve already written instances for the current frame/sync
    if (this.count > 0) {
      newMesh.instanceMatrix.array.set(oldMesh.instanceMatrix.array.subarray(0, this.count * 16));
      if (this.usesColor && oldMesh.instanceColor && newMesh.instanceColor) {
        newMesh.instanceColor.array.set(oldMesh.instanceColor.array.subarray(0, this.count * 3));
      }
    }

    this.scene.remove(oldMesh);
    oldMesh.dispose();
    this.mesh = newMesh;
    this.capacity = newCap;
    this.scene.add(this.mesh);
  }

  public push(matrix: THREE.Matrix4, color?: THREE.Color): void {
    const idx = this.count;
    if (idx >= this.capacity) {
      this.ensureCapacity(idx + 1);
    }
    this.mesh.setMatrixAt(idx, matrix);
    if (this.usesColor && color) {
      this.mesh.setColorAt(idx, color);
    }
    this.count = idx + 1;
  }

  public commit(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.usesColor && this.mesh.instanceColor) {
        this.mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  public dispose(disposeGeoAndMat = true): void {
    this.scene.remove(this.mesh);
    this.mesh.dispose();
    if (disposeGeoAndMat) {
      this.geometry.dispose();
      this.material.dispose();
    }
  }
}
