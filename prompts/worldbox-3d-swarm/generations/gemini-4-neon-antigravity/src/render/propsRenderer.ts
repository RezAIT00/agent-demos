import * as THREE from 'three';
import { IWorldGrid, PropId, TileId } from '../types';
import { BoxPart, buildVoxelGeometry, DynamicInstancePool, tileHash } from './voxelGeo';

const WHITE = new THREE.Color(0xffffff);
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

interface TreeSightlineRecord {
  wx: number;
  wz: number;
  trunkPool: DynamicInstancePool;
  trunkIdx: number;
  canopyPool: DynamicInstancePool;
  canopyIdx: number;
  extraPool: DynamicInstancePool | null;
  extraIdx: number;
  baseMatrix: THREE.Matrix4;
  hidden: boolean;
}

export class PropsRenderer {
  // Towering trees
  private readonly oakTrunk: DynamicInstancePool;
  private readonly oakCanopy: DynamicInstancePool;

  private readonly pineTrunk: DynamicInstancePool;
  private readonly pineCanopy: DynamicInstancePool;
  private readonly pineSnowCaps: DynamicInstancePool;

  private readonly palmTrunk: DynamicInstancePool;
  private readonly palmCanopy: DynamicInstancePool;

  private readonly enchantedTrunk: DynamicInstancePool;
  private readonly enchantedCanopy: DynamicInstancePool;
  private readonly enchantedCanopyMat: THREE.MeshStandardMaterial;

  // Natural rocks, ores, shrubs, crops, ruins
  private readonly rock: DynamicInstancePool;
  private readonly oreIronRock: DynamicInstancePool;
  private readonly oreIronVein: DynamicInstancePool;
  private readonly oreGoldRock: DynamicInstancePool;
  private readonly oreGoldVein: DynamicInstancePool;
  private readonly oreGoldMat: THREE.MeshStandardMaterial;

  private readonly bushFoliage: DynamicInstancePool;
  private readonly bushBerries: DynamicInstancePool;
  private readonly wheat: DynamicInstancePool;
  private readonly ruins: DynamicInstancePool;

  // Medieval cobblestone roads & warm street lanterns
  private readonly roadCobble: DynamicInstancePool;
  private readonly lanternPost: DynamicInstancePool;
  private readonly lanternGlow: DynamicInstancePool;
  private readonly lanternGlowMat: THREE.MeshStandardMaterial;

  // Street-level ground micro-detail (3D grass tufts, wildflowers, tiny meadow stones)
  private readonly grassTuft: DynamicInstancePool;
  private readonly flowerStem: DynamicInstancePool;
  private readonly flowerBloom: DynamicInstancePool;
  private readonly pebble: DynamicInstancePool;

  private readonly allPools: DynamicInstancePool[];
  private readonly treeRecords: TreeSightlineRecord[] = [];
  private readonly dirtySightlinePools = new Set<DynamicInstancePool>();
  private anyTreeHidden = false;
  private lastWorld: IWorldGrid | null = null;
  private nightFactor = 0;

  // Scratch transform & color objects
  private readonly dummy = new THREE.Object3D();
  private readonly tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene) {
    const matteMat = () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.86,
        metalness: 0.04,
      });

    // =========================================================================
    // 1. GRACEFUL TALL TREES (~2.0 - 3.1 units tall; slim trunks & airy canopies
    //    so soldiers march underneath without trees swallowing Street View!)
    // =========================================================================

    // --- TreeOak (~2.3 base height -> ~2.0 - 2.85 with per-tile scale) ---
    const oakTrunkGeo = buildVoxelGeometry([
      { x: 0, y: 0.11, z: 0, w: 0.4, h: 0.22, d: 0.4, color: 0x56351f },
      { x: 0.17, y: 0.08, z: 0.1, w: 0.16, h: 0.16, d: 0.16, ry: 0.4, color: 0x4c2e1b },
      { x: -0.16, y: 0.08, z: -0.11, w: 0.16, h: 0.16, d: 0.16, ry: -0.3, color: 0x4c2e1b },
      { x: 0, y: 0.68, z: 0, w: 0.26, h: 1.02, d: 0.26, color: 0x6e462a },
      { x: 0.17, y: 1.18, z: -0.08, w: 0.14, h: 0.34, d: 0.14, rz: -0.45, color: 0x613d24 },
      { x: -0.16, y: 1.2, z: 0.11, w: 0.14, h: 0.34, d: 0.14, rz: 0.42, rx: 0.25, color: 0x613d24 },
    ]);
    const oakCanopyGeo = buildVoxelGeometry([
      { x: 0, y: 1.54, z: 0, w: 1.12, h: 0.56, d: 1.1, color: 0xf7faf4 },
      { x: -0.34, y: 1.44, z: 0.28, w: 0.66, h: 0.44, d: 0.64, color: 0xeef4eb },
      { x: 0.36, y: 1.58, z: -0.26, w: 0.68, h: 0.46, d: 0.64, color: 0xf6faf3 },
      { x: 0.22, y: 1.42, z: 0.32, w: 0.58, h: 0.4, d: 0.58, color: 0xf1f6ee },
      { x: -0.26, y: 1.62, z: -0.26, w: 0.62, h: 0.44, d: 0.62, color: 0xf9fcf7 },
      { x: -0.03, y: 1.92, z: 0.03, w: 0.86, h: 0.42, d: 0.84, color: 0xffffff },
      { x: 0.09, y: 2.18, z: -0.05, w: 0.5, h: 0.26, d: 0.48, color: 0xffffff },
    ]);
    this.oakTrunk = new DynamicInstancePool(scene, oakTrunkGeo, matteMat(), 512);
    this.oakCanopy = new DynamicInstancePool(scene, oakCanopyGeo, matteMat(), 512);

    // --- TreePine (~2.65 base height -> ~2.3 - 3.15 graceful alpine spruce!) ---
    const pineTrunkGeo = buildVoxelGeometry([
      { x: 0, y: 0.11, z: 0, w: 0.3, h: 0.22, d: 0.3, color: 0x422b1c },
      { x: 0, y: 0.68, z: 0, w: 0.2, h: 1.12, d: 0.2, color: 0x4e3322 },
    ]);
    const pineCanopyGeo = buildVoxelGeometry([
      { x: 0, y: 1.0, z: 0, w: 1.1, h: 0.38, d: 1.1, color: 0xeef3ee },
      { x: 0, y: 1.34, z: 0, w: 0.92, h: 0.36, d: 0.92, ry: Math.PI * 0.25, color: 0xf4f8f4 },
      { x: 0, y: 1.68, z: 0, w: 0.72, h: 0.35, d: 0.72, color: 0xf8fbf8 },
      { x: 0, y: 2.0, z: 0, w: 0.52, h: 0.33, d: 0.52, ry: Math.PI * 0.25, color: 0xffffff },
      { x: 0, y: 2.3, z: 0, w: 0.32, h: 0.3, d: 0.32, color: 0xffffff },
      { x: 0, y: 2.55, z: 0, w: 0.15, h: 0.24, d: 0.15, ry: Math.PI * 0.25, color: 0xffffff },
    ]);
    const pineSnowGeo = buildVoxelGeometry([
      { x: 0, y: 1.2, z: 0, w: 1.05, h: 0.065, d: 1.05, color: 0xf2f8fc },
      { x: 0, y: 1.53, z: 0, w: 0.88, h: 0.065, d: 0.88, ry: Math.PI * 0.25, color: 0xf5faff },
      { x: 0, y: 1.86, z: 0, w: 0.68, h: 0.065, d: 0.68, color: 0xf8fcff },
      { x: 0, y: 2.18, z: 0, w: 0.48, h: 0.07, d: 0.48, ry: Math.PI * 0.25, color: 0xffffff },
      { x: 0, y: 2.48, z: 0, w: 0.28, h: 0.08, d: 0.28, color: 0xffffff },
    ]);
    this.pineTrunk = new DynamicInstancePool(scene, pineTrunkGeo, matteMat(), 512);
    this.pineCanopy = new DynamicInstancePool(scene, pineCanopyGeo, matteMat(), 512);
    this.pineSnowCaps = new DynamicInstancePool(scene, pineSnowGeo, matteMat(), 128, {
      castShadow: false,
      receiveShadow: true,
    });

    // --- TreePalm (~2.3 base height -> ~2.0 - 2.85 tropical beach palm!) ---
    const palmTrunkGeo = buildVoxelGeometry([
      { x: 0, y: 0.21, z: 0, w: 0.26, h: 0.42, d: 0.26, color: 0xa67c4c },
      { x: 0.05, y: 0.6, z: 0.02, w: 0.22, h: 0.42, d: 0.22, rz: -0.11, color: 0xba8f5c },
      { x: 0.13, y: 0.98, z: 0.05, w: 0.2, h: 0.42, d: 0.2, rz: -0.18, color: 0xa67c4c },
      { x: 0.22, y: 1.35, z: 0.07, w: 0.18, h: 0.4, d: 0.18, rz: -0.23, color: 0xc29963 },
      { x: 0.32, y: 1.7, z: 0.1, w: 0.16, h: 0.38, d: 0.16, rz: -0.26, color: 0xb08654 },
      { x: 0.27, y: 1.8, z: 0.19, w: 0.13, h: 0.13, d: 0.13, color: 0x6b4423 },
      { x: 0.4, y: 1.8, z: 0.05, w: 0.13, h: 0.13, d: 0.13, color: 0x5c391c },
      { x: 0.29, y: 1.78, z: -0.02, w: 0.12, h: 0.12, d: 0.12, color: 0x734a27 },
    ]);
    const palmFronds: BoxPart[] = [
      { x: 0.35, y: 1.94, z: 0.1, w: 0.38, h: 0.18, d: 0.38, color: 0xffffff },
    ];
    for (let f = 0; f < 6; f++) {
      const a = (f / 6) * Math.PI * 2 + 0.25;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      palmFronds.push({
        x: 0.35 + cos * 0.42,
        y: 1.98,
        z: 0.1 + sin * 0.42,
        w: 0.56,
        h: 0.1,
        d: 0.22,
        ry: -a,
        rz: -0.2,
        color: 0xffffff,
      });
      palmFronds.push({
        x: 0.35 + cos * 0.84,
        y: 1.78,
        z: 0.1 + sin * 0.84,
        w: 0.44,
        h: 0.08,
        d: 0.18,
        ry: -a,
        rz: -0.58,
        color: 0xf2f8ec,
      });
    }
    const palmCanopyGeo = buildVoxelGeometry(palmFronds);
    this.palmTrunk = new DynamicInstancePool(scene, palmTrunkGeo, matteMat(), 192);
    this.palmCanopy = new DynamicInstancePool(scene, palmCanopyGeo, matteMat(), 192);

    // --- TreeEnchanted (~2.55 base height -> luminous crystal sylvan tree!) ---
    const enchantedTrunkGeo = buildVoxelGeometry([
      { x: 0, y: 0.13, z: 0, w: 0.36, h: 0.26, d: 0.36, color: 0xc4bee3 },
      { x: 0, y: 0.76, z: 0, w: 0.22, h: 1.12, d: 0.22, color: 0xe3e0f7 },
      { x: -0.14, y: 1.24, z: 0.08, w: 0.13, h: 0.38, d: 0.13, rz: 0.34, color: 0xd9d4f2 },
      { x: 0.14, y: 1.2, z: -0.06, w: 0.12, h: 0.36, d: 0.12, rz: -0.32, color: 0xd4cef0 },
    ]);
    const enchantedCanopyGeo = buildVoxelGeometry(
      [
        { x: 0, y: 1.62, z: 0, w: 1.04, h: 0.48, d: 1.04, ry: Math.PI * 0.25, color: 0x7efce0 },
        { x: 0.28, y: 1.54, z: 0.22, w: 0.56, h: 0.42, d: 0.56, color: 0x5eead4 },
        { x: -0.26, y: 1.82, z: -0.18, w: 0.58, h: 0.42, d: 0.58, ry: 0.4, color: 0xa7ffeb },
        { x: 0, y: 2.04, z: 0, w: 0.62, h: 0.36, d: 0.62, ry: Math.PI * 0.25, color: 0xbefcf0 },
      ],
      [
        { x: 0, y: 2.44, z: 0, radius: 0.28, height: 0.54, radialSegments: 4, color: 0xd4fff7 },
      ],
    );
    this.enchantedCanopyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.12,
      emissive: new THREE.Color(0x14b896),
      emissiveIntensity: 0.5,
    });
    this.enchantedTrunk = new DynamicInstancePool(scene, enchantedTrunkGeo, matteMat(), 160);
    this.enchantedCanopy = new DynamicInstancePool(
      scene,
      enchantedCanopyGeo,
      this.enchantedCanopyMat,
      160,
    );

    // =========================================================================
    // 2. ROCKS, ORES, BUSHES, WHEAT & ANCIENT RUINS
    // =========================================================================

    const rockGeo = buildVoxelGeometry([
      { x: -0.06, y: 0.26, z: 0.04, w: 0.66, h: 0.52, d: 0.6, color: 0x9aa1ab },
      { x: 0.2, y: 0.19, z: -0.16, w: 0.44, h: 0.38, d: 0.44, ry: 0.4, color: 0x838a94 },
      { x: -0.02, y: 0.56, z: 0.02, w: 0.4, h: 0.26, d: 0.38, ry: 0.25, color: 0xb1b8c2 },
    ]);
    this.rock = new DynamicInstancePool(scene, rockGeo, matteMat(), 256);

    const oreBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.28, z: 0, w: 0.72, h: 0.56, d: 0.66, color: 0x6f7580 },
      { x: 0.18, y: 0.2, z: 0.18, w: 0.4, h: 0.4, d: 0.38, ry: 0.3, color: 0x5c626c },
      { x: -0.1, y: 0.56, z: -0.04, w: 0.42, h: 0.24, d: 0.4, ry: -0.2, color: 0x7b828e },
    ]);
    const oreVeinGeo = buildVoxelGeometry([
      { x: 0.3, y: 0.34, z: 0.02, w: 0.22, h: 0.22, d: 0.22, rx: 0.3, rz: 0.4, color: 0xffffff },
      { x: -0.28, y: 0.3, z: 0.2, w: 0.2, h: 0.2, d: 0.2, ry: 0.5, color: 0xffffff },
      { x: 0.02, y: 0.68, z: -0.04, w: 0.22, h: 0.18, d: 0.2, rx: 0.2, ry: 0.4, color: 0xffffff },
      { x: -0.12, y: 0.36, z: -0.3, w: 0.18, h: 0.18, d: 0.18, rz: 0.3, color: 0xffffff },
    ]);
    const ironVeinMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xc2cfe0,
      roughness: 0.32,
      metalness: 0.78,
    });
    this.oreIronRock = new DynamicInstancePool(scene, oreBaseGeo.clone(), matteMat(), 160);
    this.oreIronVein = new DynamicInstancePool(scene, oreVeinGeo.clone(), ironVeinMat, 160, {
      castShadow: false,
      receiveShadow: true,
    });

    this.oreGoldMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffd23a,
      roughness: 0.18,
      metalness: 0.9,
      emissive: new THREE.Color(0x523400),
      emissiveIntensity: 0.35,
    });
    this.oreGoldRock = new DynamicInstancePool(scene, oreBaseGeo, matteMat(), 128);
    this.oreGoldVein = new DynamicInstancePool(scene, oreVeinGeo, this.oreGoldMat, 128, {
      castShadow: false,
      receiveShadow: true,
    });

    const bushGeo = buildVoxelGeometry([
      { x: 0, y: 0.2, z: 0, w: 0.62, h: 0.4, d: 0.6, color: 0xffffff },
      { x: -0.22, y: 0.15, z: 0.16, w: 0.36, h: 0.3, d: 0.36, color: 0xf0f4ee },
      { x: 0.22, y: 0.18, z: -0.14, w: 0.38, h: 0.32, d: 0.36, color: 0xf6faf3 },
      { x: 0.02, y: 0.4, z: 0.02, w: 0.38, h: 0.2, d: 0.38, color: 0xffffff },
    ]);
    const berryGeo = buildVoxelGeometry([
      { x: 0.24, y: 0.3, z: 0.18, w: 0.09, h: 0.09, d: 0.09, color: 0xffffff },
      { x: -0.25, y: 0.28, z: 0.07, w: 0.09, h: 0.09, d: 0.09, color: 0xffffff },
      { x: 0.05, y: 0.46, z: -0.14, w: 0.09, h: 0.09, d: 0.09, color: 0xffffff },
      { x: -0.07, y: 0.32, z: -0.28, w: 0.09, h: 0.09, d: 0.09, color: 0xffffff },
    ]);
    this.bushFoliage = new DynamicInstancePool(scene, bushGeo, matteMat(), 256, {
      castShadow: false,
      receiveShadow: true,
    });
    this.bushBerries = new DynamicInstancePool(scene, berryGeo, matteMat(), 256, {
      castShadow: false,
      receiveShadow: true,
    });

    const wheatParts: BoxPart[] = [];
    const offsets = [
      [-0.3, -0.26, 0.56, 0.08],
      [-0.02, -0.3, 0.64, -0.06],
      [0.26, -0.24, 0.58, 0.05],
      [-0.26, 0.04, 0.66, -0.08],
      [0.04, 0.02, 0.68, 0.04],
      [0.3, 0.06, 0.6, -0.05],
      [-0.28, 0.28, 0.58, 0.07],
      [0.0, 0.3, 0.65, -0.04],
      [0.26, 0.27, 0.62, 0.06],
    ];
    for (let i = 0; i < offsets.length; i++) {
      const [ox, oz, h, tilt] = offsets[i];
      wheatParts.push({
        x: ox,
        y: h * 0.35,
        z: oz,
        w: 0.07,
        h: h * 0.7,
        d: 0.07,
        rz: tilt,
        color: 0xd9a834,
      });
      wheatParts.push({
        x: ox - tilt * 0.2,
        y: h * 0.82,
        z: oz,
        w: 0.13,
        h: h * 0.38,
        d: 0.13,
        rz: tilt * 1.4,
        color: i % 2 === 0 ? 0xf5ca47 : 0xebb834,
      });
    }
    const wheatGeo = buildVoxelGeometry(wheatParts);
    this.wheat = new DynamicInstancePool(scene, wheatGeo, matteMat(), 256, {
      castShadow: false,
      receiveShadow: true,
    });

    const ruinsGeo = buildVoxelGeometry([
      { x: 0, y: 0.08, z: 0, w: 0.96, h: 0.16, d: 0.92, color: 0x898e85 },
      { x: -0.26, y: 0.66, z: -0.18, w: 0.28, h: 1.06, d: 0.28, color: 0xa1a69c },
      { x: -0.26, y: 1.22, z: -0.18, w: 0.34, h: 0.12, d: 0.34, color: 0xb1b5ac },
      { x: 0.26, y: 0.44, z: -0.18, w: 0.28, h: 0.64, d: 0.28, color: 0x959990 },
      { x: 0.12, y: 0.24, z: 0.24, w: 0.42, h: 0.22, d: 0.24, ry: 0.35, color: 0x9fa399 },
      { x: -0.22, y: 1.3, z: -0.16, w: 0.2, h: 0.08, d: 0.2, color: 0x528543 },
      { x: 0.28, y: 0.78, z: -0.18, w: 0.22, h: 0.08, d: 0.22, color: 0x5d944c },
      { x: -0.3, y: 0.19, z: 0.22, w: 0.24, h: 0.08, d: 0.22, color: 0x4b7a3e },
    ]);
    this.ruins = new DynamicInstancePool(scene, ruinsGeo, matteMat(), 64);

    // =========================================================================
    // 3. COBBLESTONE VILLAGE ROADS (PropId.Road) & GLOWING STREET LANTERNS
    // =========================================================================
    const cobbleGeo = buildVoxelGeometry([
      // Warm compacted dirt/mortar roadbed
      { x: 0, y: 0.02, z: 0, w: 0.98, h: 0.04, d: 0.98, color: 0x7a6c5a },
      // Handcrafted staggered 3D cobblestone pavers with subtle color & height relief
      { x: -0.26, y: 0.055, z: -0.27, w: 0.34, h: 0.05, d: 0.28, color: 0xa6a198 },
      { x: 0.14, y: 0.06, z: -0.26, w: 0.38, h: 0.055, d: 0.3, color: 0x938f87 },
      { x: -0.34, y: 0.052, z: 0.04, w: 0.24, h: 0.048, d: 0.26, color: 0x8a867e },
      { x: -0.02, y: 0.062, z: 0.05, w: 0.34, h: 0.056, d: 0.28, color: 0xb0aba1 },
      { x: 0.31, y: 0.056, z: 0.02, w: 0.26, h: 0.05, d: 0.32, color: 0x9b978e },
      { x: -0.2, y: 0.058, z: 0.32, w: 0.4, h: 0.052, d: 0.26, color: 0x9f9b92 },
      { x: 0.24, y: 0.054, z: 0.31, w: 0.34, h: 0.05, d: 0.28, color: 0x8f8a82 },
    ]);
    this.roadCobble = new DynamicInstancePool(scene, cobbleGeo, matteMat(), 256, {
      castShadow: false,
      receiveShadow: true,
    });

    const lanternPostGeo = buildVoxelGeometry([
      // Stone curb plinth
      { x: 0, y: 0.08, z: 0, w: 0.22, h: 0.16, d: 0.22, color: 0x7c8087 },
      // Dark iron/timber lamppost shaft
      { x: 0, y: 0.84, z: 0, w: 0.08, h: 1.4, d: 0.08, color: 0x3b3532 },
      // Curved bracket arm reaching slightly over the cobblestone street
      { x: 0.14, y: 1.5, z: 0, w: 0.34, h: 0.07, d: 0.07, color: 0x3b3532 },
      // Iron lantern cap & bottom cradle
      { x: 0.28, y: 1.42, z: 0, w: 0.18, h: 0.06, d: 0.18, color: 0x2c2826 },
      { x: 0.28, y: 1.18, z: 0, w: 0.15, h: 0.05, d: 0.15, color: 0x2c2826 },
    ]);
    const lanternGlowGeo = buildVoxelGeometry([
      { x: 0.28, y: 1.3, z: 0, w: 0.14, h: 0.2, d: 0.14, color: 0xffffff },
    ]);
    this.lanternGlowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffdf99,
      roughness: 0.25,
      metalness: 0.0,
      emissive: new THREE.Color(0xffaa33),
      emissiveIntensity: 0.22,
    });
    this.lanternPost = new DynamicInstancePool(scene, lanternPostGeo, matteMat(), 96, {
      castShadow: true,
      receiveShadow: true,
    });
    this.lanternGlow = new DynamicInstancePool(scene, lanternGlowGeo, this.lanternGlowMat, 96, {
      castShadow: false,
      receiveShadow: false,
    });

    // =========================================================================
    // 4. STREET-LEVEL GROUND MICRO-DETAIL (Grass Tufts, Wildflowers, Pebbles)
    // =========================================================================
    const grassTuftGeo = buildVoxelGeometry([
      { x: -0.07, y: 0.11, z: 0.02, w: 0.045, h: 0.22, d: 0.045, rz: 0.22, rx: 0.1, color: 0xf4faf0 },
      { x: 0.01, y: 0.14, z: -0.04, w: 0.05, h: 0.28, d: 0.05, rz: -0.08, rx: -0.12, color: 0xffffff },
      { x: 0.08, y: 0.1, z: 0.04, w: 0.045, h: 0.2, d: 0.045, rz: -0.26, rx: 0.14, color: 0xedf6e8 },
      { x: -0.02, y: 0.09, z: 0.08, w: 0.04, h: 0.18, d: 0.04, rx: 0.28, color: 0xf7fcf4 },
    ]);
    this.grassTuft = new DynamicInstancePool(scene, grassTuftGeo, matteMat(), 1024, {
      castShadow: false,
      receiveShadow: true,
    });

    const flowerStemGeo = buildVoxelGeometry([
      { x: -0.09, y: 0.09, z: 0.05, w: 0.035, h: 0.18, d: 0.035, rz: 0.14, color: 0x4b993e },
      { x: 0.07, y: 0.11, z: -0.06, w: 0.035, h: 0.22, d: 0.035, rz: -0.1, color: 0x52a644 },
      { x: 0.01, y: 0.08, z: 0.1, w: 0.03, h: 0.16, d: 0.03, rx: 0.15, color: 0x438a37 },
    ]);
    const flowerBloomGeo = buildVoxelGeometry([
      { x: -0.1, y: 0.19, z: 0.05, w: 0.1, h: 0.06, d: 0.1, ry: 0.3, color: 0xffffff },
      { x: 0.08, y: 0.23, z: -0.06, w: 0.11, h: 0.06, d: 0.11, ry: -0.4, color: 0xffffff },
      { x: 0.01, y: 0.17, z: 0.12, w: 0.09, h: 0.055, d: 0.09, ry: 0.5, color: 0xf6f6f6 },
    ]);
    this.flowerStem = new DynamicInstancePool(scene, flowerStemGeo, matteMat(), 512, {
      castShadow: false,
      receiveShadow: true,
    });
    this.flowerBloom = new DynamicInstancePool(scene, flowerBloomGeo, matteMat(), 512, {
      castShadow: false,
      receiveShadow: true,
    });

    const pebbleGeo = buildVoxelGeometry([
      { x: -0.1, y: 0.04, z: 0.05, w: 0.14, h: 0.08, d: 0.12, ry: 0.4, color: 0x9ca2ac },
      { x: 0.12, y: 0.035, z: -0.08, w: 0.11, h: 0.07, d: 0.1, ry: -0.5, color: 0x878d96 },
      { x: 0.04, y: 0.03, z: 0.12, w: 0.09, h: 0.06, d: 0.08, ry: 0.2, color: 0xb0b6bf },
    ]);
    this.pebble = new DynamicInstancePool(scene, pebbleGeo, matteMat(), 512, {
      castShadow: false,
      receiveShadow: true,
    });

    this.allPools = [
      this.oakTrunk,
      this.oakCanopy,
      this.pineTrunk,
      this.pineCanopy,
      this.pineSnowCaps,
      this.palmTrunk,
      this.palmCanopy,
      this.enchantedTrunk,
      this.enchantedCanopy,
      this.rock,
      this.oreIronRock,
      this.oreIronVein,
      this.oreGoldRock,
      this.oreGoldVein,
      this.bushFoliage,
      this.bushBerries,
      this.wheat,
      this.ruins,
      this.roadCobble,
      this.lanternPost,
      this.lanternGlow,
      this.grassTuft,
      this.flowerStem,
      this.flowerBloom,
      this.pebble,
    ];
  }

  public setNightFactor(nightFactor: number): void {
    this.nightFactor = nightFactor;
    this.lanternGlowMat.emissiveIntensity = THREE.MathUtils.lerp(
      0.18,
      2.85,
      Math.pow(THREE.MathUtils.clamp(nightFactor, 0, 1), 0.7),
    );
  }

  public sync(world: IWorldGrid, elapsedTime: number, nightFactor?: number): void {
    if (nightFactor !== undefined) {
      this.setNightFactor(nightFactor);
    }

    // Subtle magical shimmer on enchanted crystal trees, gold veins & warm street lanterns
    this.enchantedCanopyMat.emissiveIntensity = 0.44 + Math.sin(elapsedTime * 2.4) * 0.14;
    this.oreGoldMat.emissiveIntensity = 0.28 + Math.sin(elapsedTime * 3.1) * 0.1;
    if (this.nightFactor > 0.2) {
      const lanternFlicker = Math.sin(elapsedTime * 7.5) * 0.15;
      this.lanternGlowMat.emissiveIntensity =
        THREE.MathUtils.lerp(0.18, 2.85, Math.pow(this.nightFactor, 0.7)) + lanternFlicker;
    }

    if (!world.propsDirty && this.lastWorld === world) {
      return;
    }

    this.lastWorld = world;
    world.propsDirty = false;

    for (const pool of this.allPools) {
      pool.reset();
    }
    this.treeRecords.length = 0;
    this.anyTreeHidden = false;

    const { width, height, props, tileTypes, buildingId } = world;
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    for (let gz = 0; gz < height; gz++) {
      const rowOffset = gz * width;
      for (let gx = 0; gx < width; gx++) {
        const idx = rowOffset + gx;
        const prop = props[idx] as PropId;
        const tile = tileTypes[idx] as TileId;
        const y = world.getSurfaceY(gx, gz);
        const h1 = tileHash(gx, gz, 1);
        const h2 = tileHash(gx, gz, 2);
        const h3 = tileHash(gx, gz, 3);
        const h4 = tileHash(gx, gz, 4);

        const baseWx = gx - halfW + 0.5;
        const baseWz = gz - halfH + 0.5;

        // =====================================================================
        // A. MAIN TILE PROPS (Trees, Rocks, Ores, Crops, Ruins, Roads)
        // =====================================================================
        if (prop !== PropId.None) {
          const jitterAmp =
            prop === PropId.Wheat || prop === PropId.Ruins || prop === PropId.Road ? 0.0 : 0.16;
          const wx = baseWx + (h1 - 0.5) * 2 * jitterAmp;
          const wz = baseWz + (h2 - 0.5) * 2 * jitterAmp;
          const rotY = h3 * Math.PI * 2;
          const baseScale = 0.88 + h4 * 0.34;

          switch (prop) {
            case PropId.TreeOak: {
              const hScale = baseScale * (0.94 + h1 * 0.24);
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set((h1 - 0.5) * 0.05, rotY, (h2 - 0.5) * 0.05);
              this.dummy.scale.set(baseScale, hScale, baseScale);
              this.dummy.updateMatrix();

              const tIdx = this.oakTrunk.count;
              const cIdx = this.oakCanopy.count;
              this.oakTrunk.push(this.dummy.matrix, WHITE);
              if (tile === TileId.Savanna) {
                this.tmpColor.setHSL(0.24 + (h3 - 0.5) * 0.04, 0.55, 0.44 + (h4 - 0.5) * 0.08);
              } else {
                this.tmpColor.setHSL(
                  0.32 + (h3 - 0.5) * 0.06,
                  0.58 + h1 * 0.14,
                  0.41 + (h4 - 0.5) * 0.1,
                );
              }
              this.oakCanopy.push(this.dummy.matrix, this.tmpColor);
              this.treeRecords.push({
                wx,
                wz,
                trunkPool: this.oakTrunk,
                trunkIdx: tIdx,
                canopyPool: this.oakCanopy,
                canopyIdx: cIdx,
                extraPool: null,
                extraIdx: -1,
                baseMatrix: this.dummy.matrix.clone(),
                hidden: false,
              });
              break;
            }

            case PropId.TreePine: {
              const hScale = baseScale * (0.95 + h2 * 0.28);
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set((h1 - 0.5) * 0.04, rotY, (h2 - 0.5) * 0.04);
              this.dummy.scale.set(baseScale * 0.96, hScale, baseScale * 0.96);
              this.dummy.updateMatrix();

              const tIdx = this.pineTrunk.count;
              const cIdx = this.pineCanopy.count;
              let sIdx = -1;
              this.pineTrunk.push(this.dummy.matrix, WHITE);
              const isSnowy = tile === TileId.Snow || tile === TileId.SnowPeak;
              if (isSnowy) {
                this.tmpColor.setHSL(0.41 + (h3 - 0.5) * 0.04, 0.42, 0.29 + h4 * 0.07);
                this.pineCanopy.push(this.dummy.matrix, this.tmpColor);
                sIdx = this.pineSnowCaps.count;
                this.pineSnowCaps.push(this.dummy.matrix, WHITE);
              } else {
                this.tmpColor.setHSL(0.39 + (h3 - 0.5) * 0.05, 0.52, 0.28 + h4 * 0.09);
                this.pineCanopy.push(this.dummy.matrix, this.tmpColor);
              }
              this.treeRecords.push({
                wx,
                wz,
                trunkPool: this.pineTrunk,
                trunkIdx: tIdx,
                canopyPool: this.pineCanopy,
                canopyIdx: cIdx,
                extraPool: sIdx >= 0 ? this.pineSnowCaps : null,
                extraIdx: sIdx,
                baseMatrix: this.dummy.matrix.clone(),
                hidden: false,
              });
              break;
            }

            case PropId.TreePalm: {
              const hScale = baseScale * (0.94 + h1 * 0.24);
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set(0, rotY, 0);
              this.dummy.scale.set(baseScale, hScale, baseScale);
              this.dummy.updateMatrix();

              const tIdx = this.palmTrunk.count;
              const cIdx = this.palmCanopy.count;
              this.palmTrunk.push(this.dummy.matrix, WHITE);
              this.tmpColor.setHSL(0.28 + (h3 - 0.5) * 0.05, 0.62, 0.44 + h4 * 0.09);
              this.palmCanopy.push(this.dummy.matrix, this.tmpColor);
              this.treeRecords.push({
                wx,
                wz,
                trunkPool: this.palmTrunk,
                trunkIdx: tIdx,
                canopyPool: this.palmCanopy,
                canopyIdx: cIdx,
                extraPool: null,
                extraIdx: -1,
                baseMatrix: this.dummy.matrix.clone(),
                hidden: false,
              });
              break;
            }

            case PropId.TreeEnchanted: {
              const hScale = baseScale * (0.96 + h2 * 0.26);
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set(0, rotY, 0);
              this.dummy.scale.set(baseScale, hScale, baseScale);
              this.dummy.updateMatrix();

              const tIdx = this.enchantedTrunk.count;
              const cIdx = this.enchantedCanopy.count;
              this.enchantedTrunk.push(this.dummy.matrix, WHITE);
              this.tmpColor.setHSL(0.45 + (h3 - 0.5) * 0.06, 0.85, 0.66 + (h4 - 0.5) * 0.08);
              this.enchantedCanopy.push(this.dummy.matrix, this.tmpColor);
              this.treeRecords.push({
                wx,
                wz,
                trunkPool: this.enchantedTrunk,
                trunkIdx: tIdx,
                canopyPool: this.enchantedCanopy,
                canopyIdx: cIdx,
                extraPool: null,
                extraIdx: -1,
                baseMatrix: this.dummy.matrix.clone(),
                hidden: false,
              });
              break;
            }

            case PropId.Rock: {
              const s = 0.74 + h4 * 0.46;
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set(0, rotY, 0);
              this.dummy.scale.set(s, s * (0.8 + h1 * 0.4), s);
              this.dummy.updateMatrix();
              const shade = 0.88 + h3 * 0.2;
              this.tmpColor.setRGB(shade, shade, shade * 1.02);
              this.rock.push(this.dummy.matrix, this.tmpColor);
              break;
            }

            case PropId.OreIron: {
              const s = 0.8 + h4 * 0.34;
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set(0, rotY, 0);
              this.dummy.scale.set(s, s * (0.88 + h1 * 0.25), s);
              this.dummy.updateMatrix();
              this.oreIronRock.push(this.dummy.matrix, WHITE);
              this.oreIronVein.push(this.dummy.matrix, WHITE);
              break;
            }

            case PropId.OreGold: {
              const s = 0.82 + h4 * 0.34;
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set(0, rotY, 0);
              this.dummy.scale.set(s, s * (0.9 + h1 * 0.24), s);
              this.dummy.updateMatrix();
              this.oreGoldRock.push(this.dummy.matrix, WHITE);
              this.oreGoldVein.push(this.dummy.matrix, WHITE);
              break;
            }

            case PropId.Bush: {
              const s = 0.8 + h4 * 0.38;
              this.dummy.position.set(wx, y, wz);
              this.dummy.rotation.set(0, rotY, 0);
              this.dummy.scale.set(s, s * (0.85 + h2 * 0.3), s);
              this.dummy.updateMatrix();

              this.tmpColor.setHSL(0.32 + (h3 - 0.5) * 0.06, 0.58, 0.38 + h1 * 0.1);
              this.bushFoliage.push(this.dummy.matrix, this.tmpColor);

              if (h2 > 0.38) {
                if (h3 < 0.55) {
                  this.tmpColor.setHex(0xe13b4d);
                } else if (h3 < 0.82) {
                  this.tmpColor.setHex(0xf5b82e);
                } else {
                  this.tmpColor.setHex(0x4c8bf5);
                }
                this.bushBerries.push(this.dummy.matrix, this.tmpColor);
              }
              break;
            }

            case PropId.Wheat: {
              this.dummy.position.set(baseWx, y, baseWz);
              this.dummy.rotation.set(0, (Math.floor(h3 * 4) * Math.PI) / 2, 0);
              this.dummy.scale.set(0.96 + h1 * 0.14, 0.88 + h4 * 0.28, 0.96 + h2 * 0.14);
              this.dummy.updateMatrix();
              const warm = 0.93 + h3 * 0.14;
              this.tmpColor.setRGB(warm, warm * 0.98, warm * 0.92);
              this.wheat.push(this.dummy.matrix, this.tmpColor);
              break;
            }

            case PropId.Ruins: {
              const s = 0.9 + h4 * 0.26;
              this.dummy.position.set(baseWx, y, baseWz);
              this.dummy.rotation.set(0, Math.floor(h3 * 4) * (Math.PI * 0.5), 0);
              this.dummy.scale.set(s, s, s);
              this.dummy.updateMatrix();
              this.ruins.push(this.dummy.matrix, WHITE);
              break;
            }

            case PropId.Road: {
              // Cobblestone village street pavers
              const quarterRot = Math.floor(h3 * 4) * (Math.PI * 0.5);
              this.dummy.position.set(baseWx, y, baseWz);
              this.dummy.rotation.set(0, quarterRot, 0);
              this.dummy.scale.set(1, 1, 1);
              this.dummy.updateMatrix();
              const stoneTone = 0.92 + h4 * 0.14;
              this.tmpColor.setRGB(stoneTone, stoneTone * 0.99, stoneTone * 0.96);
              this.roadCobble.push(this.dummy.matrix, this.tmpColor);

              // Periodic medieval wrought-iron street lantern along the road curb
              if (
                buildingId[idx] <= 0 &&
                ((gx + gz * 2) & 3) === 0 &&
                tileHash(gx, gz, 19) < 0.42
              ) {
                const side = h1 > 0.5 ? 1 : -1;
                const lx = baseWx + side * 0.44;
                const lz = baseWz + (h2 - 0.5) * 0.28;
                const lRot = side > 0 ? Math.PI : 0; // arm points inward over the street
                this.dummy.position.set(lx, y + 0.04, lz);
                this.dummy.rotation.set(0, lRot, 0);
                this.dummy.scale.set(1, 1, 1);
                this.dummy.updateMatrix();
                this.lanternPost.push(this.dummy.matrix, WHITE);
                this.lanternGlow.push(this.dummy.matrix, WHITE);
              }
              break;
            }
          }
        }

        // =====================================================================
        // B. GROUND MICRO-DETAIL (Grass Tufts, Wildflowers, Tiny Meadow Stones)
        //    Adds lush organic texture when zoomed down to Street View (d = 3)!
        // =====================================================================
        if (buildingId[idx] > 0 || prop === PropId.Road || prop === PropId.Wheat) {
          continue;
        }

        const hm = tileHash(gx, gz, 29);
        const hm2 = tileHash(gx, gz, 37);
        const hm3 = tileHash(gx, gz, 43);

        if (
          tile === TileId.Grass ||
          tile === TileId.Forest ||
          tile === TileId.Savanna ||
          tile === TileId.Enchanted
        ) {
          // 3D grass tuft on ~52% of open fertile tiles
          if (hm < 0.52) {
            const gxOff = (hm2 - 0.5) * 0.68;
            const gzOff = (hm3 - 0.5) * 0.68;
            const s = 0.8 + h4 * 0.52;
            this.dummy.position.set(baseWx + gxOff, y, baseWz + gzOff);
            this.dummy.rotation.set(0, hm2 * Math.PI * 2, 0);
            this.dummy.scale.set(s, s * (0.85 + h1 * 0.4), s);
            this.dummy.updateMatrix();

            if (tile === TileId.Enchanted) {
              this.tmpColor.setHSL(0.45 + (h3 - 0.5) * 0.06, 0.78, 0.58 + h4 * 0.12);
            } else if (tile === TileId.Savanna) {
              this.tmpColor.setHSL(0.18 + (h3 - 0.5) * 0.04, 0.56, 0.48 + h4 * 0.08);
            } else {
              this.tmpColor.setHSL(0.3 + (h3 - 0.5) * 0.06, 0.58, 0.42 + h4 * 0.1);
            }
            this.grassTuft.push(this.dummy.matrix, this.tmpColor);
          }

          // Colorful wildflowers on ~18% of meadow Grass & Enchanted tiles
          if ((tile === TileId.Grass || tile === TileId.Enchanted) && prop === PropId.None && hm > 0.82) {
            const fxOff = (hm3 - 0.5) * 0.62;
            const fzOff = (h1 - 0.5) * 0.62;
            const fs = 0.85 + h2 * 0.42;
            this.dummy.position.set(baseWx + fxOff, y, baseWz + fzOff);
            this.dummy.rotation.set(0, h3 * Math.PI * 2, 0);
            this.dummy.scale.set(fs, fs, fs);
            this.dummy.updateMatrix();
            this.flowerStem.push(this.dummy.matrix, WHITE);

            if (tile === TileId.Enchanted) {
              this.tmpColor.setHex(h4 < 0.5 ? 0x67e8f9 : 0xe879f9);
            } else if (h4 < 0.24) {
              this.tmpColor.setHex(0xfacc15); // golden buttercup
            } else if (h4 < 0.46) {
              this.tmpColor.setHex(0xf43f5e); // crimson meadow poppy
            } else if (h4 < 0.66) {
              this.tmpColor.setHex(0xf8fafc); // white daisy
            } else if (h4 < 0.84) {
              this.tmpColor.setHex(0x60a5fa); // sky bluebell
            } else {
              this.tmpColor.setHex(0xc084fc); // wild lavender
            }
            this.flowerBloom.push(this.dummy.matrix, this.tmpColor);
          }
        }

        // Scattered tiny meadow pebbles / coastal stones
        if (
          (tile === TileId.Hills && hm < 0.34) ||
          (tile === TileId.Sand && hm < 0.18) ||
          (tile === TileId.Grass && prop === PropId.None && hm > 0.62 && hm < 0.7)
        ) {
          const pxOff = (hm2 - 0.5) * 0.66;
          const pzOff = (hm3 - 0.5) * 0.66;
          const ps = 0.78 + h4 * 0.55;
          this.dummy.position.set(baseWx + pxOff, y, baseWz + pzOff);
          this.dummy.rotation.set(0, h3 * Math.PI * 2, 0);
          this.dummy.scale.set(ps, ps * 0.85, ps);
          this.dummy.updateMatrix();
          if (tile === TileId.Sand) {
            this.tmpColor.setHex(0xdccbb0);
          } else {
            const g = 0.86 + h2 * 0.22;
            this.tmpColor.setRGB(g, g, g * 1.02);
          }
          this.pebble.push(this.dummy.matrix, this.tmpColor);
        }
      }
    }

    for (const pool of this.allPools) {
      pool.commit();
    }
  }

  /**
   * Clears foreground trees obstructing the camera lens or sightline during close-up
   * Street View / Battle Cam (camDist < 28), automatically restoring them as you move away!
   */
  public updateCameraSightline(
    cameraPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    camDist: number,
  ): void {
    if (this.treeRecords.length === 0) return;

    const closeMode = camDist < 28;
    if (!closeMode && !this.anyTreeHidden) return;

    const cx = cameraPos.x;
    const cz = cameraPos.z;
    const dx = targetPos.x - cx;
    const dz = targetPos.z - cz;
    const segLenSq = dx * dx + dz * dz;
    const camRadiusSq = 5.6 * 5.6;
    const rayRadiusSq = 3.3 * 3.3;

    const dirtyPools = this.dirtySightlinePools;
    dirtyPools.clear();
    let hiddenCount = 0;

    for (let i = 0; i < this.treeRecords.length; i++) {
      const rec = this.treeRecords[i];
      let shouldHide = false;

      if (closeMode) {
        const vx = rec.wx - cx;
        const vz = rec.wz - cz;
        const distCamSq = vx * vx + vz * vz;

        if (distCamSq < camRadiusSq) {
          shouldHide = true;
        } else if (segLenSq > 0.25) {
          // Project horizontally onto segment from cameraPos -> targetPos (clamped to [0, 0.94]
          // so scenic trees BEHIND the battle/village stay standing!)
          const t = (vx * dx + vz * dz) / segLenSq;
          if (t >= 0 && t <= 0.94) {
            const px = cx + dx * t;
            const pz = cz + dz * t;
            const ex = rec.wx - px;
            const ez = rec.wz - pz;
            if (ex * ex + ez * ez < rayRadiusSq) {
              shouldHide = true;
            }
          }
        }
      }

      if (shouldHide) hiddenCount++;

      if (shouldHide !== rec.hidden) {
        rec.hidden = shouldHide;
        const mat = shouldHide ? ZERO_MATRIX : rec.baseMatrix;
        rec.trunkPool.mesh.setMatrixAt(rec.trunkIdx, mat);
        rec.canopyPool.mesh.setMatrixAt(rec.canopyIdx, mat);
        dirtyPools.add(rec.trunkPool);
        dirtyPools.add(rec.canopyPool);
        if (rec.extraPool && rec.extraIdx >= 0) {
          rec.extraPool.mesh.setMatrixAt(rec.extraIdx, mat);
          dirtyPools.add(rec.extraPool);
        }
      }
    }

    this.anyTreeHidden = hiddenCount > 0;
    for (const pool of dirtyPools) {
      pool.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.treeRecords.length = 0;
    for (const pool of this.allPools) {
      pool.dispose(true);
    }
  }
}
