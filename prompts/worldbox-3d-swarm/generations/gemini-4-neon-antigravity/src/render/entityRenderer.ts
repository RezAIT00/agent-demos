import * as THREE from 'three';
import { CREATURE_STATS, RACES, waterWorldY } from '../config';
import { Building, BuildingType, ISimulation, IWorldGrid, RaceId, Unit } from '../types';
import { BoxPart, buildVoxelGeometry, ConePart, DynamicInstancePool } from './voxelGeo';

interface BuildingMeshSet {
  base: DynamicInstancePool;
  roof: DynamicInstancePool;
  windows?: DynamicInstancePool;
  flag?: DynamicInstancePool;
  brazier?: DynamicInstancePool;
}

const WHITE = new THREE.Color(0xffffff);
const NEUTRAL_ROOF = new THREE.Color(0xe6e1d8);
const GOLD_COLOR = new THREE.Color(0xffd740);
const DIVINE_GOLD = new THREE.Color(0xffe670);
const ARCANE_INDIGO = new THREE.Color(0x68c4ff);
const ARCANE_SCHOLAR = new THREE.Color(0x38e8ff);
const PYRO_GLOW = new THREE.Color(0xff942e);
const SILVER_COLOR = new THREE.Color(0xdce6f2);
const CHAR_COLOR = new THREE.Color(0x5a3524);
const FIRE_TINT = new THREE.Color(0xff7733);
const WANDERER_TUNIC = new THREE.Color(0x9a8468);
const INFECTED_TINT = new THREE.Color(0x88cc44);
const MADNESS_TINT = new THREE.Color(0xd946ef);
const HP_BG_COLOR = new THREE.Color(0x141821);
const HP_GREEN = new THREE.Color(0x22c55e);
const HP_AMBER = new THREE.Color(0xfacc15);
const HP_RED = new THREE.Color(0xef4444);
const DARK_BOOT = new THREE.Color(0x4b3f35);
const WOLF_LEG = new THREE.Color(0x525a66);
const SHEEP_LEG = new THREE.Color(0x3a3a40);
const BONE_COLOR = new THREE.Color(0xe5e2d5);
const DEMON_LEG = new THREE.Color(0x541518);

function normalizeAngleDiff(target: number, current: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class EntityRenderer {
  private camera: THREE.Camera | null = null;

  // --- Building Pools & Materials ---
  private readonly buildings: Record<BuildingType, BuildingMeshSet>;
  private readonly buildingFirePool: DynamicInstancePool;
  private readonly ascendedCrystalPool: DynamicInstancePool;
  private readonly ascendedBeaconRingPool: DynamicInstancePool;
  private readonly windowMat: THREE.MeshStandardMaterial;
  private readonly fireMat: THREE.MeshStandardMaterial;
  private readonly pyroWeaponMat: THREE.MeshStandardMaterial;
  private readonly divineHaloMat: THREE.MeshStandardMaterial;
  private readonly arcaneShieldMat: THREE.MeshStandardMaterial;
  private readonly ascendedCrystalMat: THREE.MeshBasicMaterial;

  // --- Articulated Civilized Unit Pools ---
  private readonly legPool: DynamicInstancePool;
  private readonly armPool: DynamicInstancePool;
  private readonly civilianTorsoPool: DynamicInstancePool;
  private readonly armoredTorsoPool: DynamicInstancePool;
  private readonly civilianHeadPools: Record<RaceId, DynamicInstancePool>;
  private readonly warriorHeadPools: Record<RaceId, DynamicInstancePool>;

  // --- Race Weapons, Shields, Tools, Capes, War Banners & Auras ---
  private readonly shieldPool: DynamicInstancePool;
  private readonly swordPool: DynamicInstancePool;
  private readonly orcAxePool: DynamicInstancePool;
  private readonly dwarfHammerPool: DynamicInstancePool;
  private readonly elfSaberPool: DynamicInstancePool;
  private readonly pyroSwordPool: DynamicInstancePool;
  private readonly pyroOrcAxePool: DynamicInstancePool;
  private readonly pyroDwarfHammerPool: DynamicInstancePool;
  private readonly pyroElfSaberPool: DynamicInstancePool;
  private readonly bowPool: DynamicInstancePool;
  private readonly quiverPool: DynamicInstancePool;
  private readonly toolPool: DynamicInstancePool;
  private readonly packPool: DynamicInstancePool;
  private readonly capePool: DynamicInstancePool;
  private readonly bannerPolePool: DynamicInstancePool;
  private readonly bannerClothPool: DynamicInstancePool;
  private readonly crownPool: DynamicInstancePool;
  private readonly blessedRingPool: DynamicInstancePool;
  private readonly divineHaloPool: DynamicInstancePool;
  private readonly arcaneHexRingPool: DynamicInstancePool;
  private readonly madnessRingPool: DynamicInstancePool;

  // --- In-World 3D Floating Health Bars ---
  private readonly hpBgPool: DynamicInstancePool;
  private readonly hpFillPool: DynamicInstancePool;

  // --- Articulated Wildlife & Monster Pools ---
  private readonly animalLegPool: DynamicInstancePool;
  private readonly sheepBodyPool: DynamicInstancePool;
  private readonly sheepHeadPool: DynamicInstancePool;
  private readonly wolfBodyPool: DynamicInstancePool;
  private readonly wolfTailPool: DynamicInstancePool;
  private readonly zombieBodyPool: DynamicInstancePool;
  private readonly zombieArmPool: DynamicInstancePool;
  private readonly skeletonBodyPool: DynamicInstancePool;
  private readonly skeletonArmPool: DynamicInstancePool;
  private readonly demonBodyPool: DynamicInstancePool;
  private readonly demonArmPool: DynamicInstancePool;
  private readonly demonGlowPool: DynamicInstancePool;

  // --- Articulated Winged Dragon Pools ---
  private readonly dragonBodyPool: DynamicInstancePool;
  private readonly dragonWingLeftPool: DynamicInstancePool;
  private readonly dragonWingRightPool: DynamicInstancePool;
  private readonly dragonGlowPool: DynamicInstancePool;

  private readonly allPools: DynamicInstancePool[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];

  // Smooth unit facing cache
  private readonly smoothFacing = new Map<number, number>();
  private readonly seenUnitIds = new Set<number>();

  // Scratch objects (zero per-frame heap churn)
  private readonly dummy = new THREE.Object3D();
  private readonly subDummy = new THREE.Object3D();
  private readonly matRoot = new THREE.Matrix4();
  private readonly matTorso = new THREE.Matrix4();
  private readonly matLimb = new THREE.Matrix4();
  private readonly matChild = new THREE.Matrix4();
  private readonly tmpColorA = new THREE.Color();
  private readonly tmpColorB = new THREE.Color();
  private readonly tmpColorC = new THREE.Color();
  private readonly tmpHpColor = new THREE.Color();
  private readonly hpQuat = new THREE.Quaternion();
  private readonly hpScale = new THREE.Vector3();
  private readonly hpPos = new THREE.Vector3();
  private readonly hpRight = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    const matteMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0.05,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.08,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.24,
      metalness: 0.84,
    });
    const crownMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.9,
      emissive: new THREE.Color(0x664400),
      emissiveIntensity: 0.42,
    });
    this.windowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffe4a8,
      roughness: 0.35,
      metalness: 0.05,
      emissive: new THREE.Color(0xffae38),
      emissiveIntensity: 0.12,
    });
    this.fireMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffd266,
      roughness: 0.3,
      metalness: 0.0,
      emissive: new THREE.Color(0xff5a12),
      emissiveIntensity: 2.25,
    });
    const blessedMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffe36e,
      roughness: 0.2,
      metalness: 0.5,
      emissive: new THREE.Color(0xffc422),
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.85,
    });
    const madnessMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xe879f9,
      roughness: 0.3,
      metalness: 0.2,
      emissive: new THREE.Color(0xc026d3),
      emissiveIntensity: 1.6,
      transparent: true,
      opacity: 0.82,
    });
    const dragonGlowMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffea70,
      roughness: 0.2,
      metalness: 0.0,
      emissive: new THREE.Color(0xff8400),
      emissiveIntensity: 2.6,
    });
    const hpMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      depthTest: true,
      depthWrite: false,
      transparent: true,
      opacity: 0.94,
    });
    this.pyroWeaponMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffe47a,
      roughness: 0.2,
      metalness: 0.35,
      emissive: new THREE.Color(0xff5500),
      emissiveIntensity: 2.35,
    });
    this.divineHaloMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xfff3a8,
      roughness: 0.15,
      metalness: 0.5,
      emissive: new THREE.Color(0xffc824),
      emissiveIntensity: 2.1,
      transparent: true,
      opacity: 0.92,
    });
    this.arcaneShieldMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xa5f3fc,
      roughness: 0.18,
      metalness: 0.3,
      emissive: new THREE.Color(0x3b82f6),
      emissiveIntensity: 1.85,
      transparent: true,
      opacity: 0.78,
    });
    this.ascendedCrystalMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
    });

    this.sharedMaterials.push(
      matteMat,
      roofMat,
      metalMat,
      crownMat,
      this.windowMat,
      this.fireMat,
      blessedMat,
      madnessMat,
      dragonGlowMat,
      hpMat,
      this.pyroWeaponMat,
      this.divineHaloMat,
      this.arcaneShieldMat,
      this.ascendedCrystalMat,
    );

    const reg = (pool: DynamicInstancePool): DynamicInstancePool => {
      this.allPools.push(pool);
      return pool;
    };

    // =========================================================================
    // 1. TRUE 3D MEDIEVAL ARCHITECTURE (Bolder ~1.4x-1.55x detail & presence!)
    // =========================================================================

    // --- CAMP: cozy stone hearth ring + sitting benches + cooking spit + crackling fire ---
    const campBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.05, z: 0, w: 0.82, h: 0.1, d: 0.82, color: 0x5c4734 },
      { x: 0.32, y: 0.12, z: 0, w: 0.2, h: 0.18, d: 0.26, color: 0x8d939c },
      { x: -0.32, y: 0.12, z: 0, w: 0.2, h: 0.18, d: 0.26, color: 0x7c828b },
      { x: 0, y: 0.12, z: 0.32, w: 0.26, h: 0.18, d: 0.2, color: 0x959ba3 },
      { x: 0, y: 0.12, z: -0.32, w: 0.26, h: 0.18, d: 0.2, color: 0x828891 },
      { x: 0, y: 0.18, z: 0, w: 0.44, h: 0.11, d: 0.12, ry: 0.5, color: 0x6b4326 },
      { x: 0, y: 0.19, z: 0, w: 0.44, h: 0.11, d: 0.12, ry: -0.6, color: 0x59361d },
      // Timber cooking tripod over fire
      { x: -0.26, y: 0.46, z: 0, w: 0.06, h: 0.78, d: 0.06, rz: -0.22, color: 0x614027 },
      { x: 0.26, y: 0.46, z: 0, w: 0.06, h: 0.78, d: 0.06, rz: 0.22, color: 0x614027 },
      { x: 0, y: 0.78, z: 0, w: 0.46, h: 0.06, d: 0.06, color: 0x52341f },
      // Sitting benches
      { x: 0, y: 0.14, z: 0.62, w: 0.64, h: 0.18, d: 0.18, color: 0x7d5333 },
      { x: 0.62, y: 0.14, z: -0.08, w: 0.18, h: 0.18, d: 0.58, color: 0x744b2c },
    ]);
    const campFireGeo = buildVoxelGeometry(
      [
        { x: 0, y: 0.3, z: 0, w: 0.28, h: 0.28, d: 0.28, ry: 0.4, color: 0xff7b1c },
        { x: 0.04, y: 0.48, z: -0.02, w: 0.18, h: 0.26, d: 0.18, ry: -0.3, color: 0xffc633 },
      ],
      [{ x: 0, y: 0.66, z: 0, radius: 0.12, height: 0.28, radialSegments: 4, color: 0xfff08a }],
    );

    // --- HOUSE: detailed medieval cottage (~1.85 tall) with timber framing, porch & chimney ---
    const houseBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.11, z: 0, w: 1.24, h: 0.22, d: 1.14, color: 0x8a8c90 }, // stone plinth
      { x: 0, y: 0.62, z: 0, w: 1.14, h: 0.84, d: 1.04, color: 0xffffff }, // main walls
      // Half-timber corner posts & cross-beams
      { x: -0.54, y: 0.62, z: 0.5, w: 0.12, h: 0.86, d: 0.12, color: 0x634026 },
      { x: 0.54, y: 0.62, z: 0.5, w: 0.12, h: 0.86, d: 0.12, color: 0x634026 },
      { x: -0.54, y: 0.62, z: -0.5, w: 0.12, h: 0.86, d: 0.12, color: 0x634026 },
      { x: 0.54, y: 0.62, z: -0.5, w: 0.12, h: 0.86, d: 0.12, color: 0x634026 },
      { x: 0, y: 0.98, z: 0.51, w: 1.16, h: 0.09, d: 0.08, color: 0x5c3b22 },
      { x: 0, y: 0.98, z: -0.51, w: 1.16, h: 0.09, d: 0.08, color: 0x5c3b22 },
      // Recessed wooden door + stone doorstep + timber lintel
      { x: 0, y: 0.44, z: 0.53, w: 0.3, h: 0.48, d: 0.06, color: 0x59361c },
      { x: 0, y: 0.72, z: 0.56, w: 0.42, h: 0.08, d: 0.14, color: 0x6b4528 },
      { x: 0, y: 0.07, z: 0.62, w: 0.42, h: 0.14, d: 0.2, color: 0x999ea6 },
      // Tall stone side chimney
      { x: 0.4, y: 1.18, z: -0.24, w: 0.24, h: 1.04, d: 0.24, color: 0x7c818a },
      { x: 0.4, y: 1.72, z: -0.24, w: 0.3, h: 0.09, d: 0.3, color: 0x8e949e },
    ]);
    const houseRoofGeo = buildVoxelGeometry([
      { x: 0, y: 1.12, z: 0, w: 1.38, h: 0.22, d: 1.26, color: 0xffffff },
      { x: 0, y: 1.32, z: 0, w: 1.04, h: 0.2, d: 1.2, color: 0xf6f6f6 },
      { x: 0, y: 1.5, z: 0, w: 0.66, h: 0.19, d: 1.16, color: 0xffffff },
      { x: 0, y: 1.66, z: 0, w: 0.3, h: 0.14, d: 1.12, color: 0xffffff },
    ]);
    const houseWinGeo = buildVoxelGeometry([
      { x: -0.32, y: 0.66, z: 0.54, w: 0.18, h: 0.22, d: 0.04, color: 0xffffff },
      { x: 0.32, y: 0.66, z: 0.54, w: 0.18, h: 0.22, d: 0.04, color: 0xffffff },
      { x: 0.58, y: 0.66, z: 0.12, w: 0.04, h: 0.22, d: 0.2, color: 0xffffff },
      { x: -0.58, y: 0.66, z: -0.08, w: 0.04, h: 0.22, d: 0.2, color: 0xffffff },
      { x: 0, y: 0.66, z: -0.54, w: 0.22, h: 0.22, d: 0.04, color: 0xffffff },
    ]);

    // --- HALL: grand two-story civic Town Hall (~2.55 tall + tall flagpole to 3.45!) ---
    const hallBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.14, z: 0, w: 1.72, h: 0.28, d: 1.44, color: 0x848991 },
      { x: 0, y: 0.1, z: 0.82, w: 0.72, h: 0.18, d: 0.28, color: 0x9aa0a8 },
      { x: 0, y: 0.86, z: 0, w: 1.56, h: 1.16, d: 1.28, color: 0xffffff },
      { x: 0, y: 0.72, z: 0.68, w: 0.74, h: 0.92, d: 0.32, color: 0xf4f1ea },
      // Grand arched oak double doors
      { x: 0, y: 0.52, z: 0.85, w: 0.42, h: 0.62, d: 0.06, color: 0x523118 },
      // Timber pilasters & half-timber belt
      { x: -0.76, y: 0.86, z: 0.62, w: 0.15, h: 1.18, d: 0.15, color: 0x634127 },
      { x: 0.76, y: 0.86, z: 0.62, w: 0.15, h: 1.18, d: 0.15, color: 0x634127 },
      { x: -0.76, y: 0.86, z: -0.62, w: 0.15, h: 1.18, d: 0.15, color: 0x634127 },
      { x: 0.76, y: 0.86, z: -0.62, w: 0.15, h: 1.18, d: 0.15, color: 0x634127 },
      { x: 0, y: 0.92, z: 0.65, w: 1.58, h: 0.1, d: 0.08, color: 0x634127 },
      // Tall flagpole mast
      { x: 0, y: 2.7, z: 0, w: 0.08, h: 1.18, d: 0.08, color: 0xd9c7a3 },
    ]);
    const hallRoofGeo = buildVoxelGeometry([
      { x: 0, y: 1.54, z: 0, w: 1.82, h: 0.26, d: 1.52, color: 0xffffff },
      { x: 0, y: 1.78, z: 0, w: 1.42, h: 0.26, d: 1.44, color: 0xf7f7f7 },
      { x: 0, y: 2.0, z: 0, w: 0.94, h: 0.24, d: 1.36, color: 0xffffff },
      { x: 0, y: 2.18, z: 0, w: 0.44, h: 0.18, d: 1.3, color: 0xffffff },
      { x: 0, y: 1.24, z: 0.74, w: 0.88, h: 0.2, d: 0.42, color: 0xf4f4f4 },
    ]);
    const hallWinGeo = buildVoxelGeometry([
      { x: -0.52, y: 0.96, z: 0.66, w: 0.2, h: 0.34, d: 0.04, color: 0xffffff },
      { x: 0.52, y: 0.96, z: 0.66, w: 0.2, h: 0.34, d: 0.04, color: 0xffffff },
      { x: 0, y: 0.98, z: 0.85, w: 0.2, h: 0.2, d: 0.04, color: 0xffffff },
      { x: 0.79, y: 0.96, z: -0.26, w: 0.04, h: 0.34, d: 0.22, color: 0xffffff },
      { x: 0.79, y: 0.96, z: 0.26, w: 0.04, h: 0.34, d: 0.22, color: 0xffffff },
      { x: -0.79, y: 0.96, z: -0.26, w: 0.04, h: 0.34, d: 0.22, color: 0xffffff },
      { x: -0.79, y: 0.96, z: 0.26, w: 0.04, h: 0.34, d: 0.22, color: 0xffffff },
      { x: -0.36, y: 0.96, z: -0.66, w: 0.22, h: 0.34, d: 0.04, color: 0xffffff },
      { x: 0.36, y: 0.96, z: -0.66, w: 0.22, h: 0.34, d: 0.04, color: 0xffffff },
    ]);
    const flagGeo = buildVoxelGeometry([
      { x: 0.3, y: 0, z: 0, w: 0.6, h: 0.34, d: 0.05, color: 0xffffff },
      { x: 0.64, y: 0, z: 0, w: 0.16, h: 0.22, d: 0.05, color: 0xf4f4f4 },
    ]);

    // --- FARM: rustic timber barn + split-rail fence + golden crop plot ---
    const farmBaseGeo = buildVoxelGeometry([
      { x: 0.2, y: 0.05, z: 0.08, w: 0.94, h: 0.1, d: 1.12, color: 0x6b4c30 },
      { x: 0.02, y: 0.24, z: 0.08, w: 0.22, h: 0.32, d: 0.96, color: 0xeab938 },
      { x: 0.34, y: 0.24, z: 0.08, w: 0.22, h: 0.32, d: 0.96, color: 0xdca528 },
      { x: 0.58, y: 0.22, z: 0.08, w: 0.16, h: 0.26, d: 0.96, color: 0xf2ca4e },
      // Split-rail fence posts & rails
      { x: 0.2, y: 0.22, z: 0.64, w: 1.0, h: 0.08, d: 0.07, color: 0x8a613b },
      { x: 0.2, y: 0.12, z: 0.64, w: 1.0, h: 0.06, d: 0.07, color: 0x7c5633 },
      { x: 0.68, y: 0.22, z: 0.08, w: 0.07, h: 0.08, d: 1.14, color: 0x8a613b },
      { x: 0.68, y: 0.16, z: 0.64, w: 0.1, h: 0.32, d: 0.1, color: 0x6e4a2b },
      { x: 0.68, y: 0.16, z: -0.48, w: 0.1, h: 0.32, d: 0.1, color: 0x6e4a2b },
      // Rustic wooden barn
      { x: -0.46, y: 0.44, z: -0.1, w: 0.62, h: 0.88, d: 0.82, color: 0x9c6e44 },
      { x: -0.46, y: 0.32, z: 0.32, w: 0.32, h: 0.52, d: 0.05, color: 0x57371e },
      // Hay bales
      { x: -0.46, y: 0.16, z: 0.52, w: 0.3, h: 0.24, d: 0.24, color: 0xe6be45 },
      { x: -0.2, y: 0.14, z: -0.42, w: 0.24, h: 0.22, d: 0.24, ry: 0.3, color: 0xdcb13a },
    ]);
    const farmRoofGeo = buildVoxelGeometry([
      { x: -0.46, y: 0.96, z: -0.1, w: 0.78, h: 0.2, d: 0.96, color: 0xffffff },
      { x: -0.46, y: 1.14, z: -0.1, w: 0.46, h: 0.18, d: 0.9, color: 0xffffff },
    ]);
    const farmWinGeo = buildVoxelGeometry([
      { x: -0.46, y: 0.7, z: 0.32, w: 0.18, h: 0.15, d: 0.05, color: 0xffffff },
    ]);

    // --- BARRACKS: fortified stone garrison (~2.15 tall) + battlements + shields ---
    const barracksBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.14, z: 0, w: 1.62, h: 0.28, d: 1.38, color: 0x737982 },
      { x: 0, y: 0.74, z: 0, w: 1.48, h: 0.96, d: 1.24, color: 0xe8e8e8 },
      // Thick corner bastions
      { x: -0.7, y: 0.82, z: 0.58, w: 0.28, h: 1.22, d: 0.28, color: 0x8e959e },
      { x: 0.7, y: 0.82, z: 0.58, w: 0.28, h: 1.22, d: 0.28, color: 0x8e959e },
      { x: -0.7, y: 0.82, z: -0.58, w: 0.28, h: 1.22, d: 0.28, color: 0x8e959e },
      { x: 0.7, y: 0.82, z: -0.58, w: 0.28, h: 1.22, d: 0.28, color: 0x8e959e },
      // Battlement merlons
      { x: -0.32, y: 1.32, z: 0.58, w: 0.22, h: 0.22, d: 0.18, color: 0x9aa1ab },
      { x: 0.32, y: 1.32, z: 0.58, w: 0.22, h: 0.22, d: 0.18, color: 0x9aa1ab },
      { x: -0.32, y: 1.32, z: -0.58, w: 0.22, h: 0.22, d: 0.18, color: 0x9aa1ab },
      { x: 0.32, y: 1.32, z: -0.58, w: 0.22, h: 0.22, d: 0.18, color: 0x9aa1ab },
      // Heavy iron-bound archway gate
      { x: 0, y: 0.52, z: 0.64, w: 0.46, h: 0.64, d: 0.08, color: 0x47382e },
    ]);
    const barracksRoofGeo = buildVoxelGeometry([
      { x: 0, y: 1.34, z: 0, w: 1.18, h: 0.28, d: 0.96, color: 0xffffff },
      { x: 0, y: 1.56, z: 0, w: 0.82, h: 0.2, d: 0.78, color: 0xffffff },
      // Twin heraldic shields on front walls
      { x: -0.4, y: 0.78, z: 0.65, w: 0.2, h: 0.26, d: 0.06, color: 0xffffff },
      { x: 0.4, y: 0.78, z: 0.65, w: 0.2, h: 0.26, d: 0.06, color: 0xffffff },
    ]);
    const barracksWinGeo = buildVoxelGeometry([
      { x: -0.26, y: 0.72, z: 0.65, w: 0.1, h: 0.14, d: 0.06, color: 0xffffff },
      { x: 0.26, y: 0.72, z: 0.65, w: 0.1, h: 0.14, d: 0.06, color: 0xffffff },
      { x: 0.76, y: 0.8, z: 0, w: 0.05, h: 0.26, d: 0.2, color: 0xffffff },
      { x: -0.76, y: 0.8, z: 0, w: 0.05, h: 0.26, d: 0.2, color: 0xffffff },
    ]);

    // --- TOWER: towering 3.45-unit stone Watchtower + glowing top brazier + spire & flag ---
    const towerBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.2, z: 0, w: 1.06, h: 0.4, d: 1.06, color: 0x767c86 }, // heavy stone base
      { x: 0, y: 1.32, z: 0, w: 0.82, h: 1.92, d: 0.82, color: 0xe6e8ec }, // soaring masonry shaft
      // Machicolated parapet deck
      { x: 0, y: 2.38, z: 0, w: 1.12, h: 0.26, d: 1.12, color: 0x8f96a0 },
      // Corner crenellations
      { x: -0.46, y: 2.6, z: 0.46, w: 0.22, h: 0.22, d: 0.22, color: 0xa0a7b2 },
      { x: 0.46, y: 2.6, z: 0.46, w: 0.22, h: 0.22, d: 0.22, color: 0xa0a7b2 },
      { x: -0.46, y: 2.6, z: -0.46, w: 0.22, h: 0.22, d: 0.22, color: 0xa0a7b2 },
      { x: 0.46, y: 2.6, z: -0.46, w: 0.22, h: 0.22, d: 0.22, color: 0xa0a7b2 },
      // Brazier iron bowl on front parapet
      { x: 0, y: 2.58, z: 0.44, w: 0.24, h: 0.14, d: 0.24, color: 0x353130 },
      // Wooden doorway & tall summit flagpole
      { x: 0, y: 0.48, z: 0.43, w: 0.28, h: 0.46, d: 0.06, color: 0x59371e },
      { x: 0, y: 3.55, z: 0, w: 0.06, h: 0.82, d: 0.06, color: 0xd9c7a3 },
    ]);
    const towerRoofGeo = buildVoxelGeometry(
      [{ x: 0, y: 2.62, z: -0.06, w: 0.84, h: 0.18, d: 0.84, color: 0xffffff }],
      [
        {
          x: 0,
          y: 3.04,
          z: -0.06,
          radius: 0.56,
          height: 0.72,
          radialSegments: 4,
          ry: Math.PI * 0.25,
          color: 0xffffff,
        },
      ],
    );
    const towerWinGeo = buildVoxelGeometry([
      { x: 0, y: 1.72, z: 0.42, w: 0.14, h: 0.34, d: 0.05, color: 0xffffff },
      { x: 0, y: 1.72, z: -0.42, w: 0.14, h: 0.34, d: 0.05, color: 0xffffff },
      { x: 0.42, y: 1.72, z: 0, w: 0.05, h: 0.34, d: 0.14, color: 0xffffff },
      { x: -0.42, y: 1.72, z: 0, w: 0.05, h: 0.34, d: 0.14, color: 0xffffff },
    ]);
    const towerBrazierGeo = buildVoxelGeometry(
      [{ x: 0, y: 2.74, z: 0.44, w: 0.18, h: 0.2, d: 0.18, ry: 0.4, color: 0xff8b22 }],
      [{ x: 0, y: 2.94, z: 0.44, radius: 0.12, height: 0.26, radialSegments: 4, color: 0xffe870 }],
    );

    // --- CASTLE: majestic multi-turret Citadel (~3.9 keep + towering royal banner at 4.65!) ---
    const castleBaseParts: BoxPart[] = [
      { x: 0, y: 0.18, z: 0, w: 2.08, h: 0.36, d: 2.08, color: 0x737982 },
      { x: 0, y: 0.92, z: 0, w: 1.88, h: 1.18, d: 1.88, color: 0xe6e8ec },
      { x: 0, y: 1.94, z: -0.08, w: 1.14, h: 1.32, d: 1.12, color: 0xf0f2f5 },
      // Fortified arched gatehouse
      { x: 0, y: 0.68, z: 0.96, w: 0.66, h: 1.0, d: 0.3, color: 0x9097a2 },
      { x: 0, y: 0.54, z: 1.12, w: 0.4, h: 0.64, d: 0.06, color: 0x3b2c22 },
      // Tall apex royal flagpole
      { x: 0, y: 3.88, z: -0.08, w: 0.08, h: 1.16, d: 0.08, color: 0xe8d5a8 },
    ];
    const turretCoords: Array<[number, number]> = [
      [-0.86, -0.86],
      [0.86, -0.86],
      [-0.86, 0.86],
      [0.86, 0.86],
    ];
    const castleRoofCones: ConePart[] = [
      {
        x: 0,
        y: 3.16,
        z: -0.08,
        radius: 0.82,
        height: 0.9,
        radialSegments: 4,
        ry: Math.PI * 0.25,
        color: 0xffffff,
      },
    ];
    for (const [tx, tz] of turretCoords) {
      castleBaseParts.push({
        x: tx,
        y: 1.24,
        z: tz,
        w: 0.48,
        h: 2.12,
        d: 0.48,
        color: 0xd8dde6,
      });
      castleBaseParts.push({
        x: tx,
        y: 2.34,
        z: tz,
        w: 0.56,
        h: 0.2,
        d: 0.56,
        color: 0x9aa1ad,
      });
      castleRoofCones.push({
        x: tx,
        y: 2.78,
        z: tz,
        radius: 0.38,
        height: 0.7,
        radialSegments: 4,
        ry: Math.PI * 0.25,
        color: 0xffffff,
      });
    }
    const castleBaseGeo = buildVoxelGeometry(castleBaseParts);
    const castleRoofGeo = buildVoxelGeometry(
      [{ x: 0, y: 2.66, z: -0.08, w: 1.24, h: 0.2, d: 1.22, color: 0xffffff }],
      castleRoofCones,
    );
    const castleWinGeo = buildVoxelGeometry([
      { x: -0.26, y: 2.04, z: 0.5, w: 0.17, h: 0.34, d: 0.05, color: 0xffffff },
      { x: 0.26, y: 2.04, z: 0.5, w: 0.17, h: 0.34, d: 0.05, color: 0xffffff },
      { x: 0, y: 2.04, z: -0.66, w: 0.2, h: 0.34, d: 0.05, color: 0xffffff },
      { x: 0.59, y: 2.04, z: -0.08, w: 0.05, h: 0.34, d: 0.2, color: 0xffffff },
      { x: -0.59, y: 2.04, z: -0.08, w: 0.05, h: 0.34, d: 0.2, color: 0xffffff },
      { x: -0.26, y: 0.84, z: 1.12, w: 0.11, h: 0.16, d: 0.06, color: 0xffffff },
      { x: 0.26, y: 0.84, z: 1.12, w: 0.11, h: 0.16, d: 0.06, color: 0xffffff },
    ]);

    // --- DOCK: bold planked harbor pier on deep ocean pilings + sail canopy + lantern ---
    const dockBaseGeo = buildVoxelGeometry([
      { x: 0, y: 0.16, z: 0.24, w: 0.98, h: 0.14, d: 1.72, color: 0x9a6d42 },
      { x: 0, y: 0.24, z: -0.28, w: 1.0, h: 0.04, d: 0.22, color: 0x855c35 },
      { x: 0, y: 0.24, z: 0.24, w: 1.0, h: 0.04, d: 0.22, color: 0x855c35 },
      { x: 0, y: 0.24, z: 0.76, w: 1.0, h: 0.04, d: 0.22, color: 0x855c35 },
      { x: -0.38, y: -0.64, z: -0.46, w: 0.16, h: 1.68, d: 0.16, color: 0x5c3c22 },
      { x: 0.38, y: -0.64, z: -0.46, w: 0.16, h: 1.68, d: 0.16, color: 0x5c3c22 },
      { x: -0.38, y: -0.64, z: 0.92, w: 0.16, h: 1.68, d: 0.16, color: 0x5c3c22 },
      { x: 0.38, y: -0.64, z: 0.92, w: 0.16, h: 1.68, d: 0.16, color: 0x5c3c22 },
      { x: -0.38, y: 0.38, z: 0.92, w: 0.18, h: 0.32, d: 0.18, color: 0x6f4a2b },
      { x: 0.38, y: 0.38, z: 0.92, w: 0.18, h: 0.32, d: 0.18, color: 0x6f4a2b },
      { x: -0.24, y: 0.38, z: -0.14, w: 0.3, h: 0.28, d: 0.3, color: 0xb88652 },
      { x: 0.36, y: 0.64, z: 0.48, w: 0.09, h: 0.84, d: 0.09, color: 0x593a21 },
    ]);
    const dockRoofGeo = buildVoxelGeometry([
      { x: 0, y: 0.96, z: -0.32, w: 1.06, h: 0.12, d: 0.6, rx: 0.15, color: 0xffffff },
    ]);
    const dockWinGeo = buildVoxelGeometry([
      { x: 0.36, y: 1.06, z: 0.48, w: 0.18, h: 0.2, d: 0.18, color: 0xffffff },
    ]);

    this.buildings = {
      camp: {
        base: reg(new DynamicInstancePool(scene, campBaseGeo, matteMat, 48)),
        roof: reg(
          new DynamicInstancePool(scene, campFireGeo, this.fireMat, 48, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
      },
      house: {
        base: reg(new DynamicInstancePool(scene, houseBaseGeo, matteMat, 256)),
        roof: reg(new DynamicInstancePool(scene, houseRoofGeo, roofMat, 256)),
        windows: reg(
          new DynamicInstancePool(scene, houseWinGeo, this.windowMat, 256, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
      },
      hall: {
        base: reg(new DynamicInstancePool(scene, hallBaseGeo, matteMat, 48)),
        roof: reg(new DynamicInstancePool(scene, hallRoofGeo, roofMat, 48)),
        windows: reg(
          new DynamicInstancePool(scene, hallWinGeo, this.windowMat, 48, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
        flag: reg(new DynamicInstancePool(scene, flagGeo.clone(), roofMat, 48, { castShadow: false })),
      },
      farm: {
        base: reg(new DynamicInstancePool(scene, farmBaseGeo, matteMat, 128)),
        roof: reg(new DynamicInstancePool(scene, farmRoofGeo, roofMat, 128)),
        windows: reg(
          new DynamicInstancePool(scene, farmWinGeo, this.windowMat, 128, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
      },
      barracks: {
        base: reg(new DynamicInstancePool(scene, barracksBaseGeo, matteMat, 64)),
        roof: reg(new DynamicInstancePool(scene, barracksRoofGeo, roofMat, 64)),
        windows: reg(
          new DynamicInstancePool(scene, barracksWinGeo, this.windowMat, 64, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
      },
      tower: {
        base: reg(new DynamicInstancePool(scene, towerBaseGeo, matteMat, 64)),
        roof: reg(new DynamicInstancePool(scene, towerRoofGeo, roofMat, 64)),
        windows: reg(
          new DynamicInstancePool(scene, towerWinGeo, this.windowMat, 64, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
        flag: reg(new DynamicInstancePool(scene, flagGeo.clone(), roofMat, 64, { castShadow: false })),
        brazier: reg(
          new DynamicInstancePool(scene, towerBrazierGeo, this.fireMat, 64, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
      },
      castle: {
        base: reg(new DynamicInstancePool(scene, castleBaseGeo, matteMat, 32)),
        roof: reg(new DynamicInstancePool(scene, castleRoofGeo, roofMat, 32)),
        windows: reg(
          new DynamicInstancePool(scene, castleWinGeo, this.windowMat, 32, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
        flag: reg(new DynamicInstancePool(scene, flagGeo, roofMat, 32, { castShadow: false })),
      },
      dock: {
        base: reg(new DynamicInstancePool(scene, dockBaseGeo, matteMat, 48)),
        roof: reg(new DynamicInstancePool(scene, dockRoofGeo, roofMat, 48)),
        windows: reg(
          new DynamicInstancePool(scene, dockWinGeo, this.windowMat, 48, {
            castShadow: false,
            receiveShadow: false,
          }),
        ),
      },
    };

    const buildingFireGeo = buildVoxelGeometry(
      [
        { x: -0.24, y: 0.24, z: 0.16, w: 0.3, h: 0.46, d: 0.3, ry: 0.3, color: 0xff6b1a },
        { x: 0.22, y: 0.32, z: -0.14, w: 0.32, h: 0.56, d: 0.32, ry: -0.4, color: 0xff9e22 },
      ],
      [{ x: 0, y: 0.7, z: 0, radius: 0.24, height: 0.54, radialSegments: 4, color: 0xffe466 }],
    );
    this.buildingFirePool = reg(
      new DynamicInstancePool(scene, buildingFireGeo, this.fireMat, 32, {
        castShadow: false,
        receiveShadow: false,
      }),
    );

    // --- Ascended / God-Like Capital Floating Crystal Beacon Spire & Celestial Halo Ring ---
    const ascendedCrystalGeo = buildVoxelGeometry(
      [
        // Central luminous faceted crystal obelisk + floating mini shards
        { x: 0, y: 0, z: 0, w: 0.42, h: 0.56, d: 0.42, ry: Math.PI * 0.25, color: 0xffffff },
        { x: 0.58, y: 0.08, z: 0, w: 0.14, h: 0.28, d: 0.14, ry: 0.4, color: 0xf6f6f6 },
        { x: -0.58, y: -0.06, z: 0, w: 0.14, h: 0.28, d: 0.14, ry: -0.4, color: 0xf6f6f6 },
        { x: 0, y: 0.05, z: 0.58, w: 0.14, h: 0.28, d: 0.14, ry: 0.6, color: 0xf6f6f6 },
        { x: 0, y: -0.05, z: -0.58, w: 0.14, h: 0.28, d: 0.14, ry: -0.6, color: 0xf6f6f6 },
      ],
      [
        { x: 0, y: 0.62, z: 0, radius: 0.3, height: 0.72, radialSegments: 4, color: 0xffffff },
        {
          x: 0,
          y: -0.56,
          z: 0,
          radius: 0.28,
          height: 0.62,
          radialSegments: 4,
          rx: Math.PI,
          color: 0xefefef,
        },
      ],
    );
    const beaconRingParts: BoxPart[] = [];
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      beaconRingParts.push({
        x: Math.cos(a) * 0.88,
        y: 0,
        z: Math.sin(a) * 0.88,
        w: 0.52,
        h: 0.08,
        d: 0.11,
        ry: -a + Math.PI * 0.5,
        color: 0xffffff,
      });
    }
    const ascendedBeaconRingGeo = buildVoxelGeometry(beaconRingParts);
    this.ascendedCrystalPool = reg(
      new DynamicInstancePool(scene, ascendedCrystalGeo, this.ascendedCrystalMat, 32, {
        castShadow: false,
        receiveShadow: false,
      }),
    );
    this.ascendedBeaconRingPool = reg(
      new DynamicInstancePool(scene, ascendedBeaconRingGeo, this.ascendedCrystalMat, 32, {
        castShadow: false,
        receiveShadow: false,
      }),
    );

    // =========================================================================
    // 2. HERO-GRADE ARTICULATED 3D LITTLE PEOPLE (~1.05 units tall!)
    //    Pivot architecture:
    //      Hip at y = 0.36 -> legs hang down from 0 to -0.36
    //      Torso from y = 0.36..0.76 (origin at hip 0.36 so torso leans naturally)
    //      Shoulders at y = +0.34 above hip (world ~0.70), x = ±0.22 -> arms hang 0..-0.34
    //      Neck at y = +0.40 above hip (world ~0.76) -> head rises 0..+0.30 (~1.06 total!)
    // =========================================================================

    // Articulated Leg (pivoted at hip = 0, hangs down to boot at y = -0.36)
    const legGeo = buildVoxelGeometry([
      { x: 0, y: -0.1, z: 0, w: 0.13, h: 0.2, d: 0.15, color: 0xffffff }, // trouser/greave
      { x: 0, y: -0.28, z: 0.02, w: 0.135, h: 0.16, d: 0.18, color: 0x45352b }, // leather/iron boot
    ]);
    this.legPool = reg(new DynamicInstancePool(scene, legGeo, matteMat, 1024));

    // Articulated Arm (pivoted at shoulder = 0, hangs down to hand at y = -0.32)
    const armGeo = buildVoxelGeometry([
      { x: 0, y: -0.12, z: 0, w: 0.12, h: 0.24, d: 0.12, color: 0xffffff }, // sleeve/vambrace
      { x: 0, y: -0.28, z: 0.01, w: 0.11, h: 0.1, d: 0.11, color: 0xead0b3 }, // hand/gauntlet
    ]);
    this.armPool = reg(new DynamicInstancePool(scene, armGeo, matteMat, 1024));

    // Civilian Tunic Torso (origin at hip y = 0, spans y = 0..0.40)
    const civTorsoGeo = buildVoxelGeometry([
      { x: 0, y: 0.21, z: 0, w: 0.34, h: 0.38, d: 0.22, color: 0xffffff }, // kingdom-tinted tunic
      { x: 0, y: 0.05, z: 0, w: 0.36, h: 0.08, d: 0.24, color: 0x5c3d24 }, // leather belt
      { x: 0, y: 0.05, z: 0.125, w: 0.08, h: 0.07, d: 0.03, color: 0xe2b84c }, // brass buckle
      { x: 0, y: 0.38, z: 0, w: 0.36, h: 0.06, d: 0.23, color: 0xeadbc5 }, // tunic collar
    ]);
    this.civilianTorsoPool = reg(new DynamicInstancePool(scene, civTorsoGeo, matteMat, 512));

    // Armored Knight / Warrior Torso (steel cuirass + pauldrons + vivid kingdom surcoat tabard!)
    const armoredTorsoGeo = buildVoxelGeometry([
      // Kingdom-colored surcoat & front/back tabard panels
      { x: 0, y: 0.21, z: 0, w: 0.35, h: 0.38, d: 0.22, color: 0xffffff },
      { x: 0, y: -0.02, z: 0.11, w: 0.2, h: 0.22, d: 0.04, color: 0xffffff }, // front heraldic tabard skirt
      { x: 0, y: -0.02, z: -0.11, w: 0.2, h: 0.22, d: 0.04, color: 0xf4f4f4 },
      // Steel breastplate overlay & armored shoulder pauldrons
      { x: 0, y: 0.26, z: 0.01, w: 0.37, h: 0.22, d: 0.25, color: 0xb4becb },
      { x: -0.23, y: 0.35, z: 0, w: 0.16, h: 0.13, d: 0.2, color: 0xc2ccd9 },
      { x: 0.23, y: 0.35, z: 0, w: 0.16, h: 0.13, d: 0.2, color: 0xc2ccd9 },
      // Heavy war-belt
      { x: 0, y: 0.08, z: 0, w: 0.38, h: 0.08, d: 0.26, color: 0x4a311d },
      { x: 0, y: 0.08, z: 0.135, w: 0.09, h: 0.08, d: 0.03, color: 0xf0c243 },
    ]);
    this.armoredTorsoPool = reg(new DynamicInstancePool(scene, armoredTorsoGeo, matteMat, 384));

    // --- Distinct Civilian Heads (origin at neck y = 0, rises y = 0..0.30, faces +Z) ---
    const humanCivHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.15, z: 0, w: 0.28, h: 0.27, d: 0.26, color: RACES.human.skinColor },
      { x: 0, y: 0.28, z: -0.02, w: 0.3, h: 0.1, d: 0.29, color: 0x5c3c22 },
      { x: 0, y: 0.18, z: -0.13, w: 0.28, h: 0.16, d: 0.06, color: 0x52351e },
      { x: -0.065, y: 0.17, z: 0.135, w: 0.045, h: 0.045, d: 0.02, color: 0x1e2430 },
      { x: 0.065, y: 0.17, z: 0.135, w: 0.045, h: 0.045, d: 0.02, color: 0x1e2430 },
    ]);
    const elfCivHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.16, z: 0, w: 0.26, h: 0.27, d: 0.25, color: RACES.elf.skinColor },
      { x: 0, y: 0.29, z: -0.03, w: 0.28, h: 0.1, d: 0.28, color: 0xf4d57c },
      { x: 0, y: 0.09, z: -0.14, w: 0.24, h: 0.26, d: 0.07, color: 0xe6c15c },
      { x: -0.18, y: 0.17, z: 0, w: 0.13, h: 0.065, d: 0.055, rz: 0.28, color: RACES.elf.skinColor },
      { x: 0.18, y: 0.17, z: 0, w: 0.13, h: 0.065, d: 0.055, rz: -0.28, color: RACES.elf.skinColor },
      { x: -0.06, y: 0.17, z: 0.13, w: 0.045, h: 0.045, d: 0.02, color: 0x1a5c44 },
      { x: 0.06, y: 0.17, z: 0.13, w: 0.045, h: 0.045, d: 0.02, color: 0x1a5c44 },
    ]);
    const orcCivHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.15, z: 0.01, w: 0.31, h: 0.27, d: 0.28, color: RACES.orc.skinColor },
      { x: 0, y: 0.27, z: 0.03, w: 0.32, h: 0.08, d: 0.26, color: 0x527d34 },
      { x: 0, y: 0.33, z: -0.02, w: 0.11, h: 0.12, d: 0.24, color: 0x262426 },
      { x: -0.09, y: 0.06, z: 0.16, w: 0.05, h: 0.09, d: 0.05, color: 0xf6f0dc },
      { x: 0.09, y: 0.06, z: 0.16, w: 0.05, h: 0.09, d: 0.05, color: 0xf6f0dc },
      { x: -0.075, y: 0.18, z: 0.155, w: 0.05, h: 0.045, d: 0.02, color: 0xdc2626 },
      { x: 0.075, y: 0.18, z: 0.155, w: 0.05, h: 0.045, d: 0.02, color: 0xdc2626 },
    ]);
    const dwarfCivHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.15, z: 0, w: 0.3, h: 0.26, d: 0.27, color: RACES.dwarf.skinColor },
      { x: 0, y: 0.28, z: 0, w: 0.33, h: 0.11, d: 0.3, color: 0x6e7785 },
      { x: 0, y: 0.32, z: 0, w: 0.34, h: 0.045, d: 0.11, color: 0xd9a742 },
      // Glorious braided dwarf beard cascading down chest
      { x: 0, y: -0.02, z: 0.13, w: 0.3, h: 0.26, d: 0.12, color: 0xb85424 },
      { x: 0, y: -0.16, z: 0.14, w: 0.2, h: 0.14, d: 0.1, color: 0xa1461d },
      { x: -0.065, y: 0.17, z: 0.14, w: 0.045, h: 0.045, d: 0.02, color: 0x1e2430 },
      { x: 0.065, y: 0.17, z: 0.14, w: 0.045, h: 0.045, d: 0.02, color: 0x1e2430 },
    ]);
    this.civilianHeadPools = {
      human: reg(new DynamicInstancePool(scene, humanCivHeadGeo, matteMat, 192)),
      elf: reg(new DynamicInstancePool(scene, elfCivHeadGeo, matteMat, 192)),
      orc: reg(new DynamicInstancePool(scene, orcCivHeadGeo, matteMat, 192)),
      dwarf: reg(new DynamicInstancePool(scene, dwarfCivHeadGeo, matteMat, 192)),
    };

    // --- Distinct Warrior / Knight Helmet Heads ---
    // Human Knight: steel great-helm with dark T-visor slit + white plume (tinted by kingdom color!)
    const humanKnightHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.16, z: 0, w: 0.31, h: 0.3, d: 0.3, color: 0xc2ccd9 }, // steel great helm
      { x: 0, y: 0.17, z: 0.155, w: 0.22, h: 0.055, d: 0.02, color: 0x1b1f29 }, // horizontal eye visor
      { x: 0, y: 0.1, z: 0.155, w: 0.06, h: 0.14, d: 0.02, color: 0x1b1f29 }, // vertical T-visor slit
      { x: 0, y: 0.32, z: -0.02, w: 0.1, h: 0.14, d: 0.28, color: 0xffffff }, // royal helmet plume!
      { x: 0, y: 0.27, z: -0.18, w: 0.09, h: 0.15, d: 0.12, color: 0xf4f4f4 },
    ]);
    // Elf Ranger: pointed ears + sculpted ranger hood & silver brow circlet
    const elfRangerHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.15, z: 0.01, w: 0.25, h: 0.25, d: 0.24, color: RACES.elf.skinColor },
      { x: 0, y: 0.27, z: -0.03, w: 0.31, h: 0.14, d: 0.32, color: 0xffffff }, // kingdom-tinted ranger hood
      { x: 0, y: 0.14, z: -0.13, w: 0.3, h: 0.24, d: 0.12, color: 0xf2f2f2 },
      { x: 0, y: 0.25, z: 0.13, w: 0.26, h: 0.04, d: 0.03, color: 0xdce6f2 }, // silver circlet
      { x: -0.19, y: 0.16, z: 0.02, w: 0.12, h: 0.06, d: 0.05, rz: 0.28, color: RACES.elf.skinColor },
      { x: 0.19, y: 0.16, z: 0.02, w: 0.12, h: 0.06, d: 0.05, rz: -0.28, color: RACES.elf.skinColor },
      { x: -0.055, y: 0.17, z: 0.135, w: 0.045, h: 0.04, d: 0.02, color: 0x165941 },
      { x: 0.055, y: 0.17, z: 0.135, w: 0.045, h: 0.04, d: 0.02, color: 0x165941 },
    ]);
    // Orc Warhelm: green fierce face + prominent tusks + spiked iron horned helm
    const orcWarriorHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.14, z: 0.01, w: 0.31, h: 0.25, d: 0.28, color: RACES.orc.skinColor },
      { x: 0, y: 0.28, z: 0, w: 0.34, h: 0.14, d: 0.32, color: 0x4c525c }, // dark iron warhelm
      { x: -0.21, y: 0.36, z: 0.02, w: 0.09, h: 0.18, d: 0.08, rz: 0.45, color: 0xe8e0cc }, // curved bone horns!
      { x: 0.21, y: 0.36, z: 0.02, w: 0.09, h: 0.18, d: 0.08, rz: -0.45, color: 0xe8e0cc },
      { x: -0.09, y: 0.05, z: 0.165, w: 0.055, h: 0.1, d: 0.055, color: 0xf6f0dc }, // tusks
      { x: 0.09, y: 0.05, z: 0.165, w: 0.055, h: 0.1, d: 0.055, color: 0xf6f0dc },
      { x: -0.075, y: 0.16, z: 0.155, w: 0.055, h: 0.045, d: 0.02, color: 0xef4444 },
      { x: 0.075, y: 0.16, z: 0.155, w: 0.055, h: 0.045, d: 0.02, color: 0xef4444 },
    ]);
    // Dwarf Warrior: Winged steel dwarven helm + majestic braided beard w/ gold clasps
    const dwarfWarriorHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0.14, z: 0, w: 0.3, h: 0.25, d: 0.27, color: RACES.dwarf.skinColor },
      { x: 0, y: 0.28, z: 0, w: 0.34, h: 0.14, d: 0.31, color: 0x9aa4b2 }, // runed steel helm
      { x: 0, y: 0.24, z: 0.15, w: 0.35, h: 0.05, d: 0.04, color: 0xeab938 }, // gold brow guard
      // Steel helm wings
      { x: -0.22, y: 0.34, z: -0.02, w: 0.12, h: 0.16, d: 0.08, rz: 0.35, color: 0xe2e8f0 },
      { x: 0.22, y: 0.34, z: -0.02, w: 0.12, h: 0.16, d: 0.08, rz: -0.35, color: 0xe2e8f0 },
      // Braided beard + gold clasp
      { x: 0, y: -0.04, z: 0.14, w: 0.32, h: 0.28, d: 0.13, color: 0xb85424 },
      { x: 0, y: -0.19, z: 0.15, w: 0.22, h: 0.14, d: 0.11, color: 0xa1461d },
      { x: 0, y: -0.14, z: 0.21, w: 0.14, h: 0.05, d: 0.04, color: 0xfacc15 },
      { x: -0.065, y: 0.16, z: 0.14, w: 0.045, h: 0.045, d: 0.02, color: 0x1e2430 },
      { x: 0.065, y: 0.16, z: 0.14, w: 0.045, h: 0.045, d: 0.02, color: 0x1e2430 },
    ]);
    this.warriorHeadPools = {
      human: reg(new DynamicInstancePool(scene, humanKnightHeadGeo, matteMat, 192)),
      elf: reg(new DynamicInstancePool(scene, elfRangerHeadGeo, matteMat, 192)),
      orc: reg(new DynamicInstancePool(scene, orcWarriorHeadGeo, matteMat, 192)),
      dwarf: reg(new DynamicInstancePool(scene, dwarfWarriorHeadGeo, matteMat, 192)),
    };

    // --- 3D Heraldic Kingdom Shield (attached to left arm forearm!) ---
    const shieldGeo = buildVoxelGeometry([
      // Steel shield rim
      { x: -0.07, y: -0.22, z: 0.12, w: 0.05, h: 0.42, d: 0.34, color: 0xc2ccd9 },
      // Vivid kingdom-tinted heraldic face & boss
      { x: -0.09, y: -0.22, z: 0.12, w: 0.04, h: 0.34, d: 0.26, color: 0xffffff },
      { x: -0.11, y: -0.22, z: 0.12, w: 0.04, h: 0.1, d: 0.1, color: 0xf2c94c }, // gold center boss
    ]);
    this.shieldPool = reg(
      new DynamicInstancePool(scene, shieldGeo, roofMat, 320, { castShadow: true }),
    );

    // --- Race-Appropriate 3D Weapons (attached to right arm hand at (0, -0.28, 0.04)!) ---
    // 1. Human Medieval Broadsword (gold blade for King, steel for Knight)
    const swordGeo = buildVoxelGeometry([
      { x: 0, y: -0.28, z: 0.08, w: 0.05, h: 0.06, d: 0.16, color: 0x5c391e }, // leather grip
      { x: 0, y: -0.28, z: 0.16, w: 0.18, h: 0.05, d: 0.05, color: 0xe6b83e }, // gold crossguard
      { x: 0, y: -0.28, z: 0.48, w: 0.065, h: 0.035, d: 0.58, color: 0xffffff }, // gleaming blade
      { x: 0, y: -0.28, z: 0.8, w: 0.04, h: 0.03, d: 0.1, color: 0xffffff }, // blade tip
    ]);
    this.swordPool = reg(new DynamicInstancePool(scene, swordGeo, metalMat, 256, { castShadow: true }));
    this.pyroSwordPool = reg(
      new DynamicInstancePool(scene, swordGeo.clone(), this.pyroWeaponMat, 96, { castShadow: false }),
    );

    // 2. Orc Jagged Battleaxe
    const orcAxeGeo = buildVoxelGeometry([
      { x: 0, y: -0.28, z: 0.34, w: 0.055, h: 0.055, d: 0.72, color: 0x5c3c22 }, // heavy wood haft
      { x: 0, y: -0.28, z: 0.62, w: 0.045, h: 0.34, d: 0.24, color: 0x9aa4b2 }, // brutal double axe blade
      { x: 0, y: -0.1, z: 0.66, w: 0.04, h: 0.1, d: 0.16, color: 0xd0d8e4 }, // jagged upper edge
      { x: 0, y: -0.46, z: 0.66, w: 0.04, h: 0.1, d: 0.16, color: 0xd0d8e4 }, // jagged lower edge
    ]);
    this.orcAxePool = reg(
      new DynamicInstancePool(scene, orcAxeGeo, metalMat, 160, { castShadow: true }),
    );
    this.pyroOrcAxePool = reg(
      new DynamicInstancePool(scene, orcAxeGeo.clone(), this.pyroWeaponMat, 64, { castShadow: false }),
    );

    // 3. Dwarf Runed Warhammer
    const dwarfHammerGeo = buildVoxelGeometry([
      { x: 0, y: -0.28, z: 0.3, w: 0.06, h: 0.06, d: 0.66, color: 0x6b4528 }, // sturdy haft
      { x: 0, y: -0.28, z: 0.6, w: 0.18, h: 0.32, d: 0.22, color: 0xb0bac8 }, // heavy hammer head
      { x: 0, y: -0.28, z: 0.6, w: 0.2, h: 0.08, d: 0.24, color: 0xf0c243 }, // gold rune band
    ]);
    this.dwarfHammerPool = reg(
      new DynamicInstancePool(scene, dwarfHammerGeo, metalMat, 160, { castShadow: true }),
    );
    this.pyroDwarfHammerPool = reg(
      new DynamicInstancePool(scene, dwarfHammerGeo.clone(), this.pyroWeaponMat, 64, {
        castShadow: false,
      }),
    );

    // 4. Elf Curved Silver Saber
    const elfSaberGeo = buildVoxelGeometry([
      { x: 0, y: -0.28, z: 0.08, w: 0.045, h: 0.05, d: 0.15, color: 0xd4af37 },
      { x: 0, y: -0.26, z: 0.42, w: 0.045, h: 0.055, d: 0.56, rx: -0.08, color: 0xeaf4ff },
      { x: 0, y: -0.22, z: 0.72, w: 0.035, h: 0.045, d: 0.18, rx: -0.22, color: 0xffffff },
    ]);
    this.elfSaberPool = reg(
      new DynamicInstancePool(scene, elfSaberGeo, metalMat, 160, { castShadow: true }),
    );
    this.pyroElfSaberPool = reg(
      new DynamicInstancePool(scene, elfSaberGeo.clone(), this.pyroWeaponMat, 64, {
        castShadow: false,
      }),
    );

    // 5. Archer Longbow (attached to left arm) & Feathered Quiver (on torso back)
    const bowGeo = buildVoxelGeometry([
      { x: 0, y: -0.24, z: 0.16, w: 0.05, h: 0.56, d: 0.06, color: 0x8c5a2b },
      { x: 0, y: 0.04, z: 0.09, w: 0.045, h: 0.16, d: 0.05, rx: -0.55, color: 0x8c5a2b },
      { x: 0, y: -0.52, z: 0.09, w: 0.045, h: 0.16, d: 0.05, rx: 0.55, color: 0x8c5a2b },
      // Bowstring
      { x: 0, y: -0.24, z: 0.04, w: 0.018, h: 0.62, d: 0.018, color: 0xf1ece0 },
    ]);
    this.bowPool = reg(new DynamicInstancePool(scene, bowGeo, matteMat, 160, { castShadow: false }));

    const quiverGeo = buildVoxelGeometry([
      { x: -0.06, y: 0.26, z: -0.16, w: 0.12, h: 0.34, d: 0.1, rz: 0.22, color: 0x6b4423 },
      { x: -0.1, y: 0.45, z: -0.16, w: 0.09, h: 0.09, d: 0.09, color: 0xf8fafc },
    ]);
    this.quiverPool = reg(
      new DynamicInstancePool(scene, quiverGeo, matteMat, 160, { castShadow: false }),
    );

    // 6. Gatherer Axe / Pickaxe Tool (attached to right arm) & Resource Pack (on torso back)
    const toolGeo = buildVoxelGeometry([
      { x: 0, y: -0.28, z: 0.24, w: 0.045, h: 0.045, d: 0.52, color: 0x7c5330 },
      { x: 0, y: -0.24, z: 0.46, w: 0.04, h: 0.22, d: 0.14, color: 0xb0bac6 },
    ]);
    this.toolPool = reg(new DynamicInstancePool(scene, toolGeo, matteMat, 192, { castShadow: false }));

    const packGeo = buildVoxelGeometry([
      { x: 0, y: 0.22, z: -0.18, w: 0.26, h: 0.26, d: 0.16, color: 0xb5834b },
      { x: 0, y: 0.34, z: -0.18, w: 0.24, h: 0.08, d: 0.14, color: 0xd9a84e },
    ]);
    this.packPool = reg(new DynamicInstancePool(scene, packGeo, matteMat, 192, { castShadow: false }));

    // --- Flowing Royal / Commander Cape (pivoted at upper back y = 0, hangs down) ---
    const capeGeo = buildVoxelGeometry([
      { x: 0, y: -0.26, z: -0.02, w: 0.36, h: 0.54, d: 0.05, color: 0xffffff },
      { x: 0, y: -0.52, z: -0.03, w: 0.4, h: 0.08, d: 0.05, color: 0xf2c94c }, // golden trim
    ]);
    this.capePool = reg(new DynamicInstancePool(scene, capeGeo, roofMat, 96, { castShadow: true }));

    // --- Tall Fluttering 3D War Banner for Standard Bearers (2.35 units tall!) ---
    const bannerPoleGeo = buildVoxelGeometry([
      { x: 0, y: 1.15, z: 0, w: 0.06, h: 2.3, d: 0.06, color: 0x7a512e },
      { x: 0, y: 2.35, z: 0, w: 0.12, h: 0.2, d: 0.06, color: 0xf5c842 }, // golden spear finial
      { x: 0, y: 2.18, z: 0, w: 0.58, h: 0.055, d: 0.055, color: 0xd4a438 }, // crossbar
    ]);
    const bannerClothGeo = buildVoxelGeometry([
      { x: 0, y: -0.36, z: 0, w: 0.52, h: 0.72, d: 0.05, color: 0xffffff },
      { x: 0, y: -0.74, z: 0, w: 0.52, h: 0.08, d: 0.05, color: 0xfacc15 }, // gold lower fringe
      { x: 0, y: -0.26, z: 0.03, w: 0.22, h: 0.22, d: 0.02, ry: Math.PI * 0.25, color: 0xfef08a }, // emblem
    ]);
    this.bannerPolePool = reg(
      new DynamicInstancePool(scene, bannerPoleGeo, matteMat, 64, { castShadow: true }),
    );
    this.bannerClothPool = reg(
      new DynamicInstancePool(scene, bannerClothGeo, roofMat, 64, { castShadow: true }),
    );

    // --- Floating Royal Crown ---
    const crownGeo = buildVoxelGeometry([
      { x: 0, y: 0.04, z: 0, w: 0.28, h: 0.09, d: 0.28, color: 0xffffff },
      { x: -0.11, y: 0.13, z: 0.11, w: 0.065, h: 0.1, d: 0.065, color: 0xffffff },
      { x: 0.11, y: 0.13, z: 0.11, w: 0.065, h: 0.1, d: 0.065, color: 0xffffff },
      { x: 0, y: 0.16, z: 0.11, w: 0.075, h: 0.13, d: 0.065, color: 0xffffff },
      { x: -0.11, y: 0.13, z: -0.11, w: 0.065, h: 0.1, d: 0.065, color: 0xffffff },
      { x: 0.11, y: 0.13, z: -0.11, w: 0.065, h: 0.1, d: 0.065, color: 0xffffff },
      { x: 0, y: 0.06, z: 0.15, w: 0.07, h: 0.07, d: 0.03, color: 0xe11d48 },
    ]);
    this.crownPool = reg(new DynamicInstancePool(scene, crownGeo, crownMat, 64, { castShadow: false }));

    // --- Blessed & Madness Aura Rings ---
    const ringParts: BoxPart[] = [];
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      ringParts.push({
        x: Math.cos(a) * 0.48,
        y: 0.1,
        z: Math.sin(a) * 0.48,
        w: 0.3,
        h: 0.07,
        d: 0.1,
        ry: -a + Math.PI * 0.5,
        color: 0xffffff,
      });
    }
    const auraRingGeo = buildVoxelGeometry(ringParts);
    this.blessedRingPool = reg(
      new DynamicInstancePool(scene, auraRingGeo.clone(), blessedMat, 128, {
        castShadow: false,
        receiveShadow: false,
      }),
    );
    this.madnessRingPool = reg(
      new DynamicInstancePool(scene, auraRingGeo, madnessMat, 64, {
        castShadow: false,
        receiveShadow: false,
      }),
    );

    // --- Divine Golden Halo (hovering serenely above God-Ascended citizens!) ---
    const haloParts: BoxPart[] = [];
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      haloParts.push({
        x: Math.cos(a) * 0.28,
        y: 0,
        z: Math.sin(a) * 0.28,
        w: 0.18,
        h: 0.045,
        d: 0.055,
        ry: -a + Math.PI * 0.5,
        color: 0xffffff,
      });
    }
    const divineHaloGeo = buildVoxelGeometry(haloParts);
    this.divineHaloPool = reg(
      new DynamicInstancePool(scene, divineHaloGeo, this.divineHaloMat, 128, {
        castShadow: false,
        receiveShadow: false,
      }),
    );

    // --- Hexagonal Arcane Aegis / Ultra-Smart Barrier Ring ---
    const hexParts: BoxPart[] = [];
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      hexParts.push({
        x: Math.cos(a) * 0.44,
        y: 0,
        z: Math.sin(a) * 0.44,
        w: 0.44,
        h: 0.065,
        d: 0.055,
        ry: -a + Math.PI * 0.5,
        color: 0xffffff,
      });
      // Corner arcane diamond node
      hexParts.push({
        x: Math.cos(a + Math.PI / 6) * 0.48,
        y: 0,
        z: Math.sin(a + Math.PI / 6) * 0.48,
        w: 0.09,
        h: 0.11,
        d: 0.09,
        ry: -a,
        color: 0xe0f2fe,
      });
    }
    const arcaneHexGeo = buildVoxelGeometry(hexParts);
    this.arcaneHexRingPool = reg(
      new DynamicInstancePool(scene, arcaneHexGeo, this.arcaneShieldMat, 128, {
        castShadow: false,
        receiveShadow: false,
      }),
    );

    // --- In-World 3D Floating Health Bars (sleek compact 0.56 x 0.075 bars cleanly above helmets!) ---
    const hpQuadGeo = buildVoxelGeometry([{ x: 0, y: 0, z: 0, w: 0.56, h: 0.075, d: 0.015, color: 0xffffff }]);
    const hpFillGeo = buildVoxelGeometry([{ x: 0, y: 0, z: 0.012, w: 0.51, h: 0.048, d: 0.015, color: 0xffffff }]);
    this.hpBgPool = reg(
      new DynamicInstancePool(scene, hpQuadGeo, hpMat, 256, {
        castShadow: false,
        receiveShadow: false,
        renderOrder: 16,
      }),
    );
    this.hpFillPool = reg(
      new DynamicInstancePool(scene, hpFillGeo, hpMat, 256, {
        castShadow: false,
        receiveShadow: false,
        renderOrder: 17,
      }),
    );

    // =========================================================================
    // 3. ARTICULATED WILDLIFE & MONSTERS
    // =========================================================================
    const animalLegGeo = buildVoxelGeometry([
      { x: 0, y: -0.14, z: 0, w: 0.1, h: 0.28, d: 0.1, color: 0xffffff },
    ]);
    this.animalLegPool = reg(new DynamicInstancePool(scene, animalLegGeo, matteMat, 512));

    // --- SHEEP (articulated legs + fluffy body + nodding dark face head) ---
    const sheepBodyGeo = buildVoxelGeometry([
      { x: 0, y: 0.42, z: -0.02, w: 0.54, h: 0.44, d: 0.68, color: 0xf7f7f2 },
      { x: 0, y: 0.46, z: 0.28, w: 0.38, h: 0.32, d: 0.22, color: 0xf0efe8 },
      { x: 0, y: 0.44, z: -0.38, w: 0.16, h: 0.16, d: 0.12, color: 0xf5f5f0 }, // cotton tail
    ]);
    const sheepHeadGeo = buildVoxelGeometry([
      { x: 0, y: 0, z: 0.1, w: 0.26, h: 0.24, d: 0.26, color: 0x3a3a40 },
      { x: -0.16, y: 0.04, z: 0.06, w: 0.11, h: 0.07, d: 0.09, rz: -0.3, color: 0x303036 },
      { x: 0.16, y: 0.04, z: 0.06, w: 0.11, h: 0.07, d: 0.09, rz: 0.3, color: 0x303036 },
      { x: -0.06, y: 0.03, z: 0.235, w: 0.04, h: 0.04, d: 0.02, color: 0xf8fafc },
      { x: 0.06, y: 0.03, z: 0.235, w: 0.04, h: 0.04, d: 0.02, color: 0xf8fafc },
    ]);
    this.sheepBodyPool = reg(new DynamicInstancePool(scene, sheepBodyGeo, matteMat, 96));
    this.sheepHeadPool = reg(new DynamicInstancePool(scene, sheepHeadGeo, matteMat, 96));

    // --- WOLF (articulated bounding legs + sleek torso/snout + wagging bushy tail) ---
    const wolfBodyGeo = buildVoxelGeometry([
      { x: 0, y: 0.42, z: 0, w: 0.34, h: 0.3, d: 0.74, color: 0x767f8c },
      { x: 0, y: 0.58, z: -0.02, w: 0.26, h: 0.08, d: 0.58, color: 0x525a66 },
      { x: 0, y: 0.54, z: 0.44, w: 0.28, h: 0.26, d: 0.3, color: 0x868f9e },
      { x: 0, y: 0.48, z: 0.65, w: 0.16, h: 0.14, d: 0.22, color: 0x596270 },
      { x: -0.1, y: 0.7, z: 0.4, w: 0.08, h: 0.14, d: 0.08, color: 0x525a66 },
      { x: 0.1, y: 0.7, z: 0.4, w: 0.08, h: 0.14, d: 0.08, color: 0x525a66 },
      { x: -0.08, y: 0.57, z: 0.6, w: 0.05, h: 0.045, d: 0.02, color: 0xfacc15 },
      { x: 0.08, y: 0.57, z: 0.6, w: 0.05, h: 0.045, d: 0.02, color: 0xfacc15 },
    ]);
    const wolfTailGeo = buildVoxelGeometry([
      { x: 0, y: 0.02, z: -0.18, w: 0.13, h: 0.13, d: 0.38, rx: 0.3, color: 0x626b78 },
    ]);
    this.wolfBodyPool = reg(new DynamicInstancePool(scene, wolfBodyGeo, matteMat, 64));
    this.wolfTailPool = reg(new DynamicInstancePool(scene, wolfTailGeo, matteMat, 64));

    // --- ZOMBIE (articulated shambling legs + hunched torso + reaching swiping arms) ---
    const zombieBodyGeo = buildVoxelGeometry([
      { x: 0, y: 0.21, z: 0.03, w: 0.34, h: 0.36, d: 0.22, rx: 0.16, color: 0x4b5e4d },
      { x: 0, y: 0.54, z: 0.09, w: 0.29, h: 0.27, d: 0.27, rx: 0.12, color: CREATURE_STATS.zombie.bodyColor },
      { x: -0.07, y: 0.56, z: 0.23, w: 0.05, h: 0.045, d: 0.02, color: 0xd9f99d },
      { x: 0.07, y: 0.56, z: 0.23, w: 0.05, h: 0.045, d: 0.02, color: 0xd9f99d },
    ]);
    const zombieArmGeo = buildVoxelGeometry([
      { x: 0, y: -0.02, z: 0.19, w: 0.11, h: 0.11, d: 0.4, color: 0x628a49 },
    ]);
    this.zombieBodyPool = reg(new DynamicInstancePool(scene, zombieBodyGeo, matteMat, 96));
    this.zombieArmPool = reg(new DynamicInstancePool(scene, zombieArmGeo, matteMat, 192));

    // --- SKELETON (articulated bony legs + ribcage/skull + bony blade arm) ---
    const skeletonBodyGeo = buildVoxelGeometry([
      { x: 0, y: 0.04, z: 0, w: 0.26, h: 0.08, d: 0.15, color: 0xd8d4c5 },
      { x: 0, y: 0.22, z: 0, w: 0.08, h: 0.3, d: 0.08, color: 0xe5e2d5 },
      { x: 0, y: 0.3, z: 0, w: 0.3, h: 0.07, d: 0.17, color: 0xeeebe0 },
      { x: 0, y: 0.18, z: 0, w: 0.26, h: 0.07, d: 0.16, color: 0xe2dfd0 },
      { x: 0, y: 0.53, z: 0, w: 0.28, h: 0.26, d: 0.26, color: 0xf2efe4 },
      { x: -0.07, y: 0.55, z: 0.135, w: 0.06, h: 0.06, d: 0.02, color: 0x1a181c },
      { x: 0.07, y: 0.55, z: 0.135, w: 0.06, h: 0.06, d: 0.02, color: 0x1a181c },
    ]);
    const skeletonArmGeo = buildVoxelGeometry([
      { x: 0, y: -0.15, z: 0.04, w: 0.07, h: 0.3, d: 0.07, rx: -0.25, color: 0xe5e2d5 },
    ]);
    this.skeletonBodyPool = reg(new DynamicInstancePool(scene, skeletonBodyGeo, matteMat, 64));
    this.skeletonArmPool = reg(new DynamicInstancePool(scene, skeletonArmGeo, matteMat, 128));

    // --- DEMON (articulated stomping crimson fiend + swinging arms + glowing ember eyes) ---
    const demonBodyGeo = buildVoxelGeometry([
      { x: 0, y: 0.24, z: 0, w: 0.44, h: 0.42, d: 0.3, color: 0xa61c1c },
      { x: -0.27, y: 0.46, z: 0, w: 0.2, h: 0.14, d: 0.22, rz: 0.25, color: 0x2a181c },
      { x: 0.27, y: 0.46, z: 0, w: 0.2, h: 0.14, d: 0.22, rz: -0.25, color: 0x2a181c },
      { x: 0, y: 0.58, z: 0.04, w: 0.31, h: 0.28, d: 0.28, color: 0xb52020 },
      { x: -0.17, y: 0.78, z: 0.02, w: 0.09, h: 0.24, d: 0.09, rz: 0.45, color: 0x1f191e },
      { x: 0.17, y: 0.78, z: 0.02, w: 0.09, h: 0.24, d: 0.09, rz: -0.45, color: 0x1f191e },
    ]);
    const demonArmGeo = buildVoxelGeometry([
      { x: 0, y: -0.16, z: 0.04, w: 0.15, h: 0.36, d: 0.15, color: 0x911818 },
      { x: 0, y: -0.34, z: 0.08, w: 0.13, h: 0.12, d: 0.14, color: 0x2b191d },
    ]);
    const demonGlowGeo = buildVoxelGeometry([
      { x: -0.08, y: 0.6, z: 0.19, w: 0.065, h: 0.05, d: 0.03, color: 0xffffff },
      { x: 0.08, y: 0.6, z: 0.19, w: 0.065, h: 0.05, d: 0.03, color: 0xffffff },
      { x: 0, y: 0.26, z: 0.16, w: 0.14, h: 0.14, d: 0.03, color: 0xff8822 },
    ]);
    this.demonBodyPool = reg(new DynamicInstancePool(scene, demonBodyGeo, matteMat, 48));
    this.demonArmPool = reg(new DynamicInstancePool(scene, demonArmGeo, matteMat, 96));
    this.demonGlowPool = reg(
      new DynamicInstancePool(scene, demonGlowGeo, dragonGlowMat, 48, {
        castShadow: false,
        receiveShadow: false,
      }),
    );

    // =========================================================================
    // 4. MAGNIFICENT 3D WINGED VOXEL DRAGON
    // =========================================================================
    const dragonBodyGeo = buildVoxelGeometry([
      { x: 0, y: 0.04, z: 0, w: 0.56, h: 0.44, d: 1.04, color: 0xc2221b },
      { x: 0, y: -0.15, z: 0.02, w: 0.46, h: 0.12, d: 0.92, color: 0xebb144 },
      { x: 0, y: 0.24, z: 0.62, w: 0.34, h: 0.32, d: 0.48, rx: -0.3, color: 0xb81e18 },
      { x: 0, y: 0.36, z: 0.96, w: 0.38, h: 0.3, d: 0.42, color: 0xcf261e },
      { x: 0, y: 0.31, z: 1.24, w: 0.26, h: 0.2, d: 0.32, color: 0xc4231c },
      { x: 0, y: 0.19, z: 1.18, w: 0.22, h: 0.09, d: 0.32, rx: 0.12, color: 0x991813 },
      { x: -0.16, y: 0.56, z: 0.82, w: 0.09, h: 0.1, d: 0.36, rx: 0.38, ry: -0.18, color: 0x2b2427 },
      { x: 0.16, y: 0.56, z: 0.82, w: 0.09, h: 0.1, d: 0.36, rx: 0.38, ry: 0.18, color: 0x2b2427 },
      { x: 0, y: 0.32, z: 0.22, w: 0.1, h: 0.18, d: 0.18, color: 0xf2b84b },
      { x: 0, y: 0.3, z: -0.1, w: 0.1, h: 0.18, d: 0.18, color: 0xf2b84b },
      { x: 0, y: 0.26, z: -0.4, w: 0.09, h: 0.16, d: 0.16, color: 0xf2b84b },
      { x: 0, y: 0.02, z: -0.76, w: 0.36, h: 0.28, d: 0.56, color: 0xb51f19 },
      { x: 0, y: -0.02, z: -1.24, w: 0.22, h: 0.2, d: 0.52, color: 0xa31a15 },
      { x: 0, y: -0.04, z: -1.62, w: 0.14, h: 0.14, d: 0.36, color: 0x8f1712 },
      { x: 0, y: -0.04, z: -1.86, w: 0.34, h: 0.08, d: 0.26, ry: Math.PI * 0.25, color: 0x2b2427 },
      { x: -0.24, y: -0.24, z: 0.28, w: 0.14, h: 0.22, d: 0.18, color: 0x8f1813 },
      { x: 0.24, y: -0.24, z: 0.28, w: 0.14, h: 0.22, d: 0.18, color: 0x8f1813 },
      { x: -0.24, y: -0.24, z: -0.32, w: 0.16, h: 0.22, d: 0.2, color: 0x8f1813 },
      { x: 0.24, y: -0.24, z: -0.32, w: 0.16, h: 0.22, d: 0.2, color: 0x8f1813 },
    ]);

    const buildDragonWing = (side: -1 | 1): THREE.BufferGeometry =>
      buildVoxelGeometry([
        { x: side * 0.42, y: 0.04, z: 0.14, w: 0.84, h: 0.11, d: 0.14, color: 0x9c1a15 },
        { x: side * 1.06, y: 0.02, z: 0.02, w: 0.62, h: 0.09, d: 0.12, ry: -side * 0.24, color: 0x8c1612 },
        { x: side * 0.44, y: 0.0, z: -0.18, w: 0.84, h: 0.05, d: 0.64, color: 0xd94b2b },
        { x: side * 1.06, y: -0.02, z: -0.26, w: 0.64, h: 0.05, d: 0.56, ry: -side * 0.2, color: 0xe66432 },
        { x: side * 1.5, y: -0.03, z: -0.34, w: 0.34, h: 0.04, d: 0.38, ry: -side * 0.34, color: 0xcf3e24 },
      ]);

    const dragonGlowGeo = buildVoxelGeometry([
      { x: -0.18, y: 0.4, z: 1.12, w: 0.07, h: 0.065, d: 0.09, color: 0xfff08a },
      { x: 0.18, y: 0.4, z: 1.12, w: 0.07, h: 0.065, d: 0.09, color: 0xfff08a },
      { x: 0, y: 0.24, z: 1.32, w: 0.16, h: 0.07, d: 0.12, color: 0xff7711 },
    ]);

    this.dragonBodyPool = reg(new DynamicInstancePool(scene, dragonBodyGeo, matteMat, 16));
    this.dragonWingLeftPool = reg(new DynamicInstancePool(scene, buildDragonWing(-1), matteMat, 16));
    this.dragonWingRightPool = reg(new DynamicInstancePool(scene, buildDragonWing(1), matteMat, 16));
    this.dragonGlowPool = reg(
      new DynamicInstancePool(scene, dragonGlowGeo, dragonGlowMat, 16, {
        castShadow: false,
        receiveShadow: false,
      }),
    );
  }

  public setCamera(camera: THREE.Camera): void {
    this.camera = camera;
  }

  public sync(
    world: IWorldGrid,
    sim: ISimulation,
    elapsedTime: number,
    nightFactor: number,
  ): void {
    const windowGlow = THREE.MathUtils.lerp(0.08, 2.55, Math.pow(nightFactor, 0.72));
    this.windowMat.emissiveIntensity = windowGlow;
    this.windowMat.color.setHex(nightFactor > 0.18 ? 0xffe4a8 : 0x5c4a3a);
    this.fireMat.emissiveIntensity = 2.05 + Math.sin(elapsedTime * 11.5) * 0.45;
    this.pyroWeaponMat.emissiveIntensity = 2.1 + Math.sin(elapsedTime * 9.5) * 0.45;
    this.divineHaloMat.emissiveIntensity = 1.9 + Math.sin(elapsedTime * 4.2) * 0.4;
    this.arcaneShieldMat.emissiveIntensity = 1.65 + Math.cos(elapsedTime * 5.0) * 0.35;
    this.ascendedCrystalMat.opacity = 0.88 + Math.sin(elapsedTime * 3.2) * 0.08;

    for (const pool of this.allPools) {
      pool.reset();
    }

    // Cache billboard quaternion & right vector for in-world 3D health bars
    if (this.camera) {
      this.hpQuat.copy(this.camera.quaternion);
    } else {
      this.hpQuat.identity();
    }
    this.hpRight.set(1, 0, 0).applyQuaternion(this.hpQuat);

    const halfW = world.width * 0.5;
    const halfH = world.height * 0.5;
    const waterY = waterWorldY();

    for (const b of sim.buildings.values()) {
      if (!b.alive) continue;
      this.pushBuilding(world, sim, b, halfW, halfH, waterY, elapsedTime);
    }

    this.seenUnitIds.clear();
    for (const u of sim.units.values()) {
      if (!u.alive) continue;
      this.seenUnitIds.add(u.id);
      this.pushUnit(sim, u, halfW, halfH, elapsedTime);
    }

    if (this.smoothFacing.size > this.seenUnitIds.size + 64) {
      for (const id of this.smoothFacing.keys()) {
        if (!this.seenUnitIds.has(id)) {
          this.smoothFacing.delete(id);
        }
      }
    }

    for (const pool of this.allPools) {
      pool.commit();
    }
  }

  private pushBuilding(
    world: IWorldGrid,
    sim: ISimulation,
    b: Building,
    halfW: number,
    halfH: number,
    waterY: number,
    elapsedTime: number,
  ): void {
    const set = this.buildings[b.type];
    if (!set) return;

    const wx = b.gx - halfW + 0.5;
    const wz = b.gz - halfH + 0.5;
    let wy = world.getSurfaceY(b.gx, b.gz);
    if (b.type === 'dock') {
      wy = Math.max(wy, waterY);
    }

    const prog = THREE.MathUtils.clamp(b.buildProgress, 0.08, 1);
    const levelBoost = 1 + Math.min(3, Math.max(0, b.level - 1)) * 0.07;
    const scaleXZ = (0.72 + 0.28 * prog) * levelBoost;
    const scaleY = prog * levelBoost;

    this.dummy.position.set(wx, wy, wz);
    this.dummy.rotation.set(0, b.rotation, 0);
    this.dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    this.dummy.updateMatrix();

    const raceCfg = RACES[b.race];
    const kingdom = b.kingdomId > 0 ? sim.kingdoms.get(b.kingdomId) : undefined;

    this.tmpColorA.setHex(raceCfg.wallColor).lerp(WHITE, 0.24);

    if (kingdom) {
      this.tmpColorC.set(kingdom.color);
      this.tmpColorB.copy(NEUTRAL_ROOF).lerp(this.tmpColorC, 0.76);
    } else {
      this.tmpColorB.setHex(raceCfg.roofColor);
      this.tmpColorC.copy(this.tmpColorB);
    }

    if (b.onFire) {
      const flicker = 0.22 + 0.14 * Math.sin(elapsedTime * 14 + b.id * 2.1);
      this.tmpColorA.lerp(CHAR_COLOR, 0.45).lerp(FIRE_TINT, flicker);
      this.tmpColorB.lerp(CHAR_COLOR, 0.4).lerp(FIRE_TINT, flicker);

      const flameH = b.type === 'castle' ? 2.1 : b.type === 'tower' ? 2.0 : 1.05;
      const flamePulse = 0.85 + 0.25 * Math.sin(elapsedTime * 12 + b.id);
      this.subDummy.position.set(wx, wy + flameH * scaleY, wz);
      this.subDummy.rotation.set(0, elapsedTime * 1.2 + b.id, 0);
      this.subDummy.scale.set(scaleXZ * 1.08, flamePulse, scaleXZ * 1.08);
      this.subDummy.updateMatrix();
      this.buildingFirePool.push(this.subDummy.matrix, WHITE);
    }

    set.base.push(this.dummy.matrix, this.tmpColorA);

    if (b.type === 'camp') {
      const campFlicker = 0.88 + 0.22 * Math.sin(elapsedTime * 10.5 + b.id * 1.7);
      this.subDummy.position.set(wx, wy, wz);
      this.subDummy.rotation.set(0, b.rotation + Math.sin(elapsedTime * 4 + b.id) * 0.12, 0);
      this.subDummy.scale.set(scaleXZ, scaleY * campFlicker, scaleXZ);
      this.subDummy.updateMatrix();
      set.roof.push(this.subDummy.matrix, WHITE);
    } else {
      set.roof.push(this.dummy.matrix, this.tmpColorB);
    }

    if (set.windows && prog > 0.45) {
      set.windows.push(this.dummy.matrix, WHITE);
    }

    if (set.brazier && prog > 0.7) {
      const brazierFlicker = 0.88 + 0.22 * Math.sin(elapsedTime * 11 + b.id * 1.9);
      this.subDummy.position.set(wx, wy, wz);
      this.subDummy.rotation.set(0, b.rotation, 0);
      this.subDummy.scale.set(scaleXZ, scaleY * brazierFlicker, scaleXZ);
      this.subDummy.updateMatrix();
      set.brazier.push(this.subDummy.matrix, WHITE);
    }

    if (set.flag && prog > 0.75) {
      const flagHeight = b.type === 'castle' ? 4.25 : b.type === 'tower' ? 3.78 : 3.05;
      const flagOffsetZ = b.type === 'castle' ? -0.08 : 0;
      const cosR = Math.cos(b.rotation);
      const sinR = Math.sin(b.rotation);
      const fx = wx + flagOffsetZ * sinR * scaleXZ;
      const fz = wz + flagOffsetZ * cosR * scaleXZ;
      const waveYaw = b.rotation + Math.sin(elapsedTime * 3.8 + b.id * 1.3) * 0.24;
      const flagScale = b.type === 'castle' ? 1.35 : 1.05;

      this.subDummy.position.set(fx, wy + flagHeight * scaleY, fz);
      this.subDummy.rotation.set(0, waveYaw, 0);
      this.subDummy.scale.set(flagScale, flagScale, flagScale);
      this.subDummy.updateMatrix();
      set.flag.push(this.subDummy.matrix, this.tmpColorC);
    }

    // Luminous floating crystal beacon spire above Town Halls & Castles of God-Ascended or High-Tech (Lv >= 12) capitals!
    if ((b.type === 'hall' || b.type === 'castle') && prog > 0.7 && kingdom) {
      const isGod = Boolean(kingdom.traits?.has('god_ascended'));
      const isAscendedTech = kingdom.techLevel >= 12;
      if (isGod || isAscendedTech) {
        const beaconBaseH = b.type === 'castle' ? 5.2 : 3.95;
        const bob = Math.sin(elapsedTime * 2.4 + b.id * 1.1) * 0.24;
        const crystalScale =
          (b.type === 'castle' ? 1.25 : 0.96) * (0.94 + Math.sin(elapsedTime * 3.8 + b.id) * 0.08);
        const pulseHdr = 1.18 + Math.sin(elapsedTime * 3.8 + b.id) * 0.14;
        if (isGod) {
          this.tmpHpColor.setRGB(1.0 * pulseHdr, 0.86 * pulseHdr, 0.28 * pulseHdr);
        } else {
          this.tmpHpColor.setRGB(0.26 * pulseHdr, 0.92 * pulseHdr, 1.05 * pulseHdr);
        }

        // Floating faceted crystal core
        this.subDummy.position.set(wx, wy + beaconBaseH * scaleY + bob, wz);
        this.subDummy.rotation.set(0, elapsedTime * 1.15 + b.id, 0);
        this.subDummy.scale.set(crystalScale, crystalScale, crystalScale);
        this.subDummy.updateMatrix();
        this.ascendedCrystalPool.push(this.subDummy.matrix, this.tmpHpColor);

        // Counter-rotating celestial halo ring encircling the crystal
        const ringScale =
          (b.type === 'castle' ? 1.32 : 1.02) * (1 + Math.cos(elapsedTime * 3.0 + b.id) * 0.06);
        this.subDummy.position.set(wx, wy + beaconBaseH * scaleY + bob, wz);
        this.subDummy.rotation.set(
          Math.sin(elapsedTime * 1.5 + b.id) * 0.24,
          -elapsedTime * 1.65 - b.id,
          Math.cos(elapsedTime * 1.3 + b.id) * 0.2,
        );
        this.subDummy.scale.set(ringScale, ringScale, ringScale);
        this.subDummy.updateMatrix();
        this.ascendedBeaconRingPool.push(this.subDummy.matrix, isGod ? GOLD_COLOR : ARCANE_INDIGO);
      }
    }
  }

  private pushUnit(
    sim: ISimulation,
    u: Unit,
    halfW: number,
    halfH: number,
    elapsedTime: number,
  ): void {
    const wx = u.x - halfW + 0.5;
    const wz = u.z - halfH + 0.5;
    const wy = u.y;

    const speedSq = u.vx * u.vx + u.vz * u.vz;
    const speed = Math.sqrt(speedSq);
    const desiredYaw = speedSq > 0.0025 ? Math.atan2(u.vx, u.vz) : u.facing;
    let curYaw = this.smoothFacing.get(u.id);
    if (curYaw === undefined) {
      curYaw = desiredYaw;
    } else {
      curYaw += normalizeAngleDiff(desiredYaw, curYaw) * 0.28;
    }
    this.smoothFacing.set(u.id, curYaw);

    const unitScale = u.scale || 1;
    const flash = THREE.MathUtils.clamp(u.hitFlash, 0, 1);

    // Special articulated 3D Winged Dragon
    if (u.kind === 'dragon') {
      this.pushDragon(u, wx, wy, wz, curYaw, unitScale, elapsedTime, flash);
      if (u.hp < u.maxHp && u.hp > 0) {
        this.pushHealthBar(wx, wy + 1.35 * unitScale, wz, u.hp / u.maxHp, 2.1);
      }
      return;
    }

    const isMoving = speedSq > 0.008 && u.state !== 'grabbed';
    const isCharging = isMoving && (u.state === 'marching' || u.state === 'fighting' || speed > 2.4);
    const isFighting = u.state === 'fighting';
    const swing = THREE.MathUtils.clamp(u.swingTimer ?? 0, 0, 1);

    if (u.isCivilized) {
      this.pushArticulatedHumanoid(
        sim,
        u,
        wx,
        wy,
        wz,
        curYaw,
        speed,
        isMoving,
        isCharging,
        isFighting,
        swing,
        unitScale,
        elapsedTime,
        flash,
      );
    } else {
      this.pushArticulatedCreature(
        u,
        wx,
        wy,
        wz,
        curYaw,
        isMoving,
        isFighting,
        swing,
        unitScale,
        elapsedTime,
        flash,
      );
    }

    // Golden shimmer aura ring on Blessed heroes
    if (u.traits.has('blessed')) {
      const pulse = (0.94 + Math.sin(elapsedTime * 4.5 + u.id) * 0.1) * unitScale;
      this.subDummy.position.set(wx, wy + 0.05 + Math.sin(elapsedTime * 3.2 + u.id) * 0.04, wz);
      this.subDummy.rotation.set(0, elapsedTime * 1.8 + u.id, 0);
      this.subDummy.scale.set(pulse, 1, pulse);
      this.subDummy.updateMatrix();
      this.blessedRingPool.push(this.subDummy.matrix, GOLD_COLOR);
    }

    // Swirling violet aura on Madness units
    if (u.traits.has('madness')) {
      const pulse = (0.92 + Math.cos(elapsedTime * 7.0 + u.id) * 0.12) * unitScale;
      this.subDummy.position.set(wx, wy + 0.18, wz);
      this.subDummy.rotation.set(0, -elapsedTime * 3.6 + u.id, 0);
      this.subDummy.scale.set(pulse, 1, pulse);
      this.subDummy.updateMatrix();
      this.madnessRingPool.push(this.subDummy.matrix, MADNESS_TINT);
    }
  }

  private pushArticulatedHumanoid(
    sim: ISimulation,
    u: Unit,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    speed: number,
    isMoving: boolean,
    isCharging: boolean,
    isFighting: boolean,
    swing: number,
    unitScale: number,
    elapsedTime: number,
    flash: number,
  ): void {
    const race = u.kind as RaceId;
    let rx = 1.0;
    let ry = 1.04;
    let rz = 1.0;
    if (race === 'elf') {
      rx = 0.9;
      ry = 1.14;
      rz = 0.9;
    } else if (race === 'orc') {
      rx = 1.2;
      ry = 1.12;
      rz = 1.14;
    } else if (race === 'dwarf') {
      rx = 1.18;
      ry = 0.86;
      rz = 1.14;
    }

    const sx = rx * unitScale;
    const sy = ry * unitScale;
    const sz = rz * unitScale;

    const strideBob = isMoving ? Math.abs(Math.sin(u.animPhase)) * 0.09 * sy : 0;

    // Root coordinate frame on ground
    this.dummy.position.set(wx, wy + strideBob, wz);
    this.dummy.rotation.set(0, yaw, 0);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    this.matRoot.copy(this.dummy.matrix);

    // Kingdom tunic & status tint colors
    const kingdom = u.kingdomId > 0 ? sim.kingdoms.get(u.kingdomId) : undefined;
    const kTraits = kingdom?.traits;
    const isGodAscended = Boolean(kTraits?.has('god_ascended'));
    const hasArcaneShield = Boolean(kTraits?.has('arcane_shields'));
    const hasUltraSmart = Boolean(kTraits?.has('ultra_smart')) || u.traits.has('wise');
    const hasPyroForged = Boolean(kTraits?.has('pyro_forged')) || u.traits.has('pyromaniac');

    if (kingdom) {
      this.tmpColorA.set(kingdom.color);
    } else {
      this.tmpColorA.copy(WANDERER_TUNIC);
    }
    if (isGodAscended) {
      // Subtle pulsing divine golden radiance blended into armor & tunic
      const divineRim = 0.22 + 0.09 * Math.sin(elapsedTime * 3.8 + u.id);
      this.tmpColorA.lerp(DIVINE_GOLD, divineRim);
    }
    if (u.traits.has('burning') && !hasPyroForged) {
      this.tmpColorA.lerp(FIRE_TINT, 0.5 + 0.2 * Math.sin(elapsedTime * 16 + u.id));
    } else if (u.traits.has('infected')) {
      this.tmpColorA.lerp(INFECTED_TINT, 0.35);
    }
    if (flash > 0.01) {
      this.tmpColorA.lerp(WHITE, Math.min(1, flash * 1.5));
    }

    this.tmpColorB.copy(WHITE);
    if (u.traits.has('infected')) {
      this.tmpColorB.lerp(INFECTED_TINT, 0.3);
    }
    if (flash > 0.01) {
      this.tmpColorB.setRGB(1 + flash * 1.35, 1 + flash * 1.35, 1 + flash * 1.35);
    }

    // Leg color (darker muted kingdom trousers/greaves)
    this.tmpColorC.copy(this.tmpColorA).lerp(DARK_BOOT, 0.52);

    // --- 1. ARTICULATED LEFT & RIGHT LEGS (swinging stride!) ---
    const strideAmp = isCharging ? 0.72 : 0.48;
    const legSwing = isMoving
      ? Math.sin(u.animPhase) * strideAmp
      : isFighting
        ? 0.22
        : 0;

    // Left Leg
    this.subDummy.position.set(-0.1, 0.36, 0);
    this.subDummy.rotation.set(legSwing, 0, 0);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
    this.legPool.push(this.matLimb, this.tmpColorC);

    // Right Leg
    this.subDummy.position.set(0.1, 0.36, 0);
    this.subDummy.rotation.set(-legSwing, 0, 0);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
    this.legPool.push(this.matLimb, this.tmpColorC);

    // --- 2. ARTICULATED TORSO (forward charge lean + dynamic combat cleave twist!) ---
    const isMilitary =
      u.role === 'soldier' ||
      u.role === 'archer' ||
      u.role === 'king' ||
      u.role === 'leader' ||
      Boolean(u.isStandardBearer);
    const isMeleeWarrior = u.role === 'soldier' || u.role === 'king' || u.role === 'leader';

    // Punchy torso twist during weapon swing (swing goes 1.0 -> 0.0)
    const swingTwist =
      swing > 0.01 ? Math.sin(swing * Math.PI * 1.4 - 0.5) * 0.36 : 0;
    const forwardLean =
      (isCharging ? 0.16 : isFighting ? 0.12 : isMoving ? 0.05 : 0) +
      (swing > 0.01 ? Math.sin(swing * Math.PI) * 0.14 : 0);

    this.subDummy.position.set(0, 0.36, 0);
    this.subDummy.rotation.set(forwardLean, swingTwist, isMoving ? Math.sin(u.animPhase) * 0.06 : 0);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matTorso.multiplyMatrices(this.matRoot, this.subDummy.matrix);

    if (isMilitary) {
      this.armoredTorsoPool.push(this.matTorso, this.tmpColorA);
    } else {
      this.civilianTorsoPool.push(this.matTorso, this.tmpColorA);
    }

    // --- 3. DISTINCT RACE HEAD (Civilian vs Knight Helmet / Warhelm / Ranger Hood) ---
    this.subDummy.position.set(0, 0.4, 0);
    this.subDummy.rotation.set(-forwardLean * 0.5, -swingTwist * 0.45, 0);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);

    if (isMilitary) {
      // Human plume & Elf hood tint cleanly with kingdom color, while Orc/Dwarf use white to keep green/rosy skin crisp
      const headTint = race === 'human' || race === 'elf' ? this.tmpColorA : this.tmpColorB;
      this.warriorHeadPools[race].push(this.matLimb, headTint);
    } else {
      this.civilianHeadPools[race].push(this.matLimb, this.tmpColorB);
    }

    // --- 4. ARTICULATED LEFT ARM + HERALDIC SHIELD / ARCHER BOW ---
    let leftArmRx = isMoving ? -legSwing * 0.85 : 0;
    let leftArmRy = 0;
    let leftArmRz = 0.08;
    if (u.role === 'archer') {
      // Raise bow forward ready to shoot
      leftArmRx = isFighting || swing > 0.01 ? -1.45 : -0.65;
      leftArmRy = 0.25;
    } else if (isMeleeWarrior) {
      // Hold shield defensively angled forward in combat or marching!
      leftArmRx = isFighting ? -0.82 - swing * 0.25 : isCharging ? -0.58 : -0.25 + leftArmRx * 0.5;
      leftArmRy = isFighting || isCharging ? 0.36 : 0.14;
    }

    this.subDummy.position.set(-0.22, 0.34, 0);
    this.subDummy.rotation.set(leftArmRx, leftArmRy, leftArmRz);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
    this.armPool.push(this.matLimb, this.tmpColorA);

    if (isMeleeWarrior) {
      this.shieldPool.push(this.matLimb, this.tmpColorA);
    } else if (u.role === 'archer') {
      this.bowPool.push(this.matLimb, hasPyroForged ? PYRO_GLOW : WHITE);
      this.quiverPool.push(this.matTorso, WHITE);
    }

    // --- 5. ARTICULATED RIGHT ARM + DRAMATIC SWINGING RACE WEAPON / TOOL ---
    let rightArmRx = isMoving ? legSwing * 0.85 : 0;
    let rightArmRy = 0;
    let rightArmRz = -0.08;

    if (swing > 0.01) {
      // Dramatic overhead-to-diagonal weapon cleave driven by unit.swingTimer (1.0 -> 0.0)!
      // High wind-up at swing~0.9 -> blistering cleave through swing~0.4 -> crisp follow-through
      const cleave = Math.sin(swing * Math.PI);
      rightArmRx = -2.25 * Math.pow(swing, 0.65) + 0.55 * (1 - swing) - cleave * 0.25;
      rightArmRy = -0.45 * cleave;
      rightArmRz = -0.22 - 0.35 * cleave;
    } else if (isFighting) {
      if (u.role === 'archer') {
        rightArmRx = -1.25;
        rightArmRy = -0.35;
      } else {
        // Ready combat guard + subtle battle bob
        rightArmRx = -0.78 + Math.sin(elapsedTime * 8 + u.id) * 0.18;
        rightArmRz = -0.14;
      }
    } else if (u.state === 'gathering' || u.state === 'building') {
      // Steady rhythmic chopping / hammering
      const chop = Math.sin(elapsedTime * 9.5 + u.id);
      rightArmRx = -0.95 + chop * 0.72;
    } else if (isCharging && isMeleeWarrior) {
      // Raise blade forward while charging into battle!
      rightArmRx = -0.68 + legSwing * 0.3;
    }

    this.subDummy.position.set(0.22, 0.34, 0);
    this.subDummy.rotation.set(rightArmRx, rightArmRy, rightArmRz);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
    this.armPool.push(this.matLimb, this.tmpColorA);

    if (isMeleeWarrior) {
      if (hasPyroForged) {
        // Blazing molten orange-gold emissive weapon blades for Flame-Forged warriors!
        if (race === 'orc') {
          this.pyroOrcAxePool.push(this.matLimb, WHITE);
        } else if (race === 'dwarf') {
          this.pyroDwarfHammerPool.push(this.matLimb, WHITE);
        } else if (race === 'elf') {
          this.pyroElfSaberPool.push(this.matLimb, WHITE);
        } else {
          this.pyroSwordPool.push(this.matLimb, WHITE);
        }
      } else {
        const weaponTint = u.role === 'king' || isGodAscended ? GOLD_COLOR : SILVER_COLOR;
        if (race === 'orc') {
          this.orcAxePool.push(this.matLimb, weaponTint);
        } else if (race === 'dwarf') {
          this.dwarfHammerPool.push(this.matLimb, weaponTint);
        } else if (race === 'elf') {
          this.elfSaberPool.push(this.matLimb, weaponTint);
        } else {
          this.swordPool.push(this.matLimb, weaponTint);
        }
      }
    } else if (
      u.role === 'woodcutter' ||
      u.role === 'miner' ||
      u.role === 'builder' ||
      u.role === 'farmer'
    ) {
      this.toolPool.push(this.matLimb, WHITE);
    }

    // Resource backpack when hauling materials
    if (u.carryingWood > 0 || u.carryingStone > 0 || u.carryingFood > 0) {
      this.packPool.push(this.matTorso, WHITE);
    }

    // --- 6. FLOWING CAPE (Kings, Leaders, and Standard Bearers!) ---
    if (u.role === 'king' || u.role === 'leader' || u.isStandardBearer) {
      const billow =
        0.16 + Math.min(0.45, speed * 0.14) + Math.sin(elapsedTime * 5.2 + u.id) * 0.08;
      this.subDummy.position.set(0, 0.36, -0.12);
      this.subDummy.rotation.set(billow, 0, 0);
      this.subDummy.scale.set(1, 1, 1);
      this.subDummy.updateMatrix();
      this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
      this.capePool.push(this.matLimb, this.tmpColorA);
    }

    // --- 7. TALL FLUTTERING 3D WAR BANNER (Squad Standard Bearers!) ---
    if (u.isStandardBearer) {
      const poleSway = Math.sin(elapsedTime * 4.2 + u.id) * 0.05;
      this.subDummy.position.set(-0.34, 0.05, -0.05);
      this.subDummy.rotation.set(poleSway, 0, 0.05);
      this.subDummy.scale.set(1, 1, 1);
      this.subDummy.updateMatrix();
      this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
      this.bannerPolePool.push(this.matLimb, WHITE);

      // Fluttering kingdom war cloth attached to the upper crossbar
      const clothWave = Math.sin(elapsedTime * 6.8 + u.id * 1.4) * 0.24 + 0.16;
      this.subDummy.position.set(0, 2.16, 0);
      this.subDummy.rotation.set(clothWave, Math.sin(elapsedTime * 4.5 + u.id) * 0.15, 0);
      this.subDummy.scale.set(1, 1, 1);
      this.subDummy.updateMatrix();
      this.matChild.multiplyMatrices(this.matLimb, this.subDummy.matrix);
      this.bannerClothPool.push(this.matChild, this.tmpColorA);
    }

    // --- 8. FLOATING ROYAL CROWN (King & Village Leader) ---
    if (u.role === 'king' || u.role === 'leader') {
      const isKing = u.role === 'king';
      const crownBob = Math.sin(elapsedTime * 3.4 + u.id) * 0.045 * (0.6 + 0.4 * unitScale);
      const crownScale = (isKing ? 1.2 : 0.92) * unitScale;
      this.subDummy.position.set(wx, wy + strideBob + 1.18 * sy + crownBob, wz);
      this.subDummy.rotation.set(0, yaw + (isKing ? elapsedTime * 0.65 : 0), 0);
      this.subDummy.scale.set(crownScale, crownScale, crownScale);
      this.subDummy.updateMatrix();
      this.crownPool.push(this.subDummy.matrix, isKing ? GOLD_COLOR : SILVER_COLOR);
    }

    // --- 8b. GOD-ASCENDED RADIANT GOLDEN HALO & DIVINE GROUND AURA ---
    if (isGodAscended) {
      const haloBob = Math.sin(elapsedTime * 3.6 + u.id) * 0.045 * unitScale;
      const haloH = u.role === 'king' || u.role === 'leader' ? 1.46 * sy : 1.18 * sy;
      const haloScale = (1.0 + Math.sin(elapsedTime * 4.5 + u.id) * 0.06) * unitScale;
      this.subDummy.position.set(wx, wy + strideBob + haloH + haloBob, wz);
      this.subDummy.rotation.set(0, elapsedTime * 1.4 + u.id, 0);
      this.subDummy.scale.set(haloScale, unitScale, haloScale);
      this.subDummy.updateMatrix();
      this.divineHaloPool.push(this.subDummy.matrix, DIVINE_GOLD);

      // Radiant golden foot aura (if not already pushed by 'blessed' trait below)
      if (!u.traits.has('blessed')) {
        const gPulse = (0.98 + Math.sin(elapsedTime * 4.2 + u.id) * 0.1) * unitScale;
        this.subDummy.position.set(wx, wy + 0.06 + Math.sin(elapsedTime * 3.0 + u.id) * 0.03, wz);
        this.subDummy.rotation.set(0, elapsedTime * 1.6 + u.id, 0);
        this.subDummy.scale.set(gPulse, 1, gPulse);
        this.subDummy.updateMatrix();
        this.blessedRingPool.push(this.subDummy.matrix, DIVINE_GOLD);
      }
    }

    // --- 8c. SHIMMERING HEXAGONAL ARCANE SHIELD / ULTRA-SMART BARRIER RING ---
    if (hasArcaneShield || hasUltraSmart) {
      const shieldPulse = (hasArcaneShield ? 1.04 : 0.86) * (0.96 + Math.cos(elapsedTime * 4.8 + u.id) * 0.06) * unitScale;
      const ringY = wy + strideBob + (hasArcaneShield ? 0.54 : 0.24) * sy + Math.sin(elapsedTime * 3.5 + u.id) * 0.04;
      this.subDummy.position.set(wx, ringY, wz);
      this.subDummy.rotation.set(
        hasArcaneShield ? Math.sin(elapsedTime * 2.2 + u.id) * 0.16 : 0,
        -elapsedTime * (hasArcaneShield ? 1.8 : 1.2) + u.id,
        hasArcaneShield ? Math.cos(elapsedTime * 2.0 + u.id) * 0.14 : 0,
      );
      this.subDummy.scale.set(shieldPulse, unitScale, shieldPulse);
      this.subDummy.updateMatrix();
      this.arcaneHexRingPool.push(
        this.subDummy.matrix,
        hasArcaneShield ? ARCANE_INDIGO : ARCANE_SCHOLAR,
      );
    }

    // --- 9. IN-WORLD 3D FLOATING HEALTH BAR (sleek & proportional even on 2.2x Colossal Titans!) ---
    if (u.hp < u.maxHp && u.hp > 0) {
      const barH = isGodAscended ? 1.66 : u.role === 'king' ? 1.62 : 1.38;
      const barY = wy + strideBob + barH * sy;
      this.pushHealthBar(
        wx,
        barY,
        wz,
        u.hp / u.maxHp,
        THREE.MathUtils.clamp(unitScale * 0.9, 0.85, 1.55),
      );
    }
  }

  private pushArticulatedCreature(
    u: Unit,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    isMoving: boolean,
    isFighting: boolean,
    swing: number,
    unitScale: number,
    elapsedTime: number,
    flash: number,
  ): void {
    const hopY = isMoving ? Math.abs(Math.sin(u.animPhase)) * 0.12 * unitScale : 0;

    this.dummy.position.set(wx, wy + hopY, wz);
    this.dummy.rotation.set(0, yaw, isMoving ? Math.sin(u.animPhase) * 0.07 : 0);
    this.dummy.scale.set(unitScale, unitScale, unitScale);
    this.dummy.updateMatrix();
    this.matRoot.copy(this.dummy.matrix);

    this.tmpColorA.copy(WHITE);
    if (u.traits.has('burning')) {
      this.tmpColorA.lerp(FIRE_TINT, 0.55);
    }
    if (flash > 0.01) {
      this.tmpColorA.setRGB(1 + flash * 1.4, 1 + flash * 1.4, 1 + flash * 1.4);
    }

    const legSwing = isMoving ? Math.sin(u.animPhase) * 0.58 : 0;

    switch (u.kind) {
      case 'sheep': {
        this.sheepBodyPool.push(this.matRoot, this.tmpColorA);
        // Nodding grazing sheep head
        const nod = isMoving ? Math.sin(u.animPhase) * 0.12 : Math.sin(elapsedTime * 2.2 + u.id) * 0.25 + 0.18;
        this.subDummy.position.set(0, 0.44, 0.34);
        this.subDummy.rotation.set(nod, 0, 0);
        this.subDummy.scale.set(1, 1, 1);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
        this.sheepHeadPool.push(this.matLimb, this.tmpColorA);

        // 4 trotting legs
        this.pushQuadrupedLegs(0.16, 0.2, 0.26, legSwing, SHEEP_LEG);
        break;
      }

      case 'wolf': {
        this.wolfBodyPool.push(this.matRoot, this.tmpColorA);
        // Wagging bushy wolf tail
        const wag = Math.sin(elapsedTime * 7.5 + u.id) * 0.32;
        this.subDummy.position.set(0, 0.46, -0.36);
        this.subDummy.rotation.set(0, wag, 0);
        this.subDummy.scale.set(1, 1, 1);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
        this.wolfTailPool.push(this.matLimb, this.tmpColorA);

        // 4 sleek bounding legs
        this.pushQuadrupedLegs(0.12, 0.24, 0.28, legSwing * 1.2, WOLF_LEG);
        break;
      }

      case 'zombie': {
        this.pushBipedLegs(0.1, 0.36, legSwing * 0.8, DARK_BOOT);
        this.subDummy.position.set(0, 0.36, 0);
        this.subDummy.rotation.set(0.12 + swing * 0.2, 0, Math.sin(u.animPhase) * 0.1);
        this.subDummy.scale.set(1, 1, 1);
        this.subDummy.updateMatrix();
        this.matTorso.multiplyMatrices(this.matRoot, this.subDummy.matrix);
        this.zombieBodyPool.push(this.matTorso, this.tmpColorA);

        const swipe = swing > 0.01 ? -Math.sin(swing * Math.PI) * 0.9 : Math.sin(elapsedTime * 4 + u.id) * 0.12;
        this.subDummy.position.set(-0.22, 0.32, 0.04);
        this.subDummy.rotation.set(swipe, 0, 0);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
        this.zombieArmPool.push(this.matLimb, this.tmpColorA);

        this.subDummy.position.set(0.22, 0.32, 0.04);
        this.subDummy.rotation.set(swipe * 1.15, 0, 0);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
        this.zombieArmPool.push(this.matLimb, this.tmpColorA);
        break;
      }

      case 'skeleton': {
        this.pushBipedLegs(0.09, 0.36, legSwing, BONE_COLOR);
        this.subDummy.position.set(0, 0.36, 0);
        this.subDummy.rotation.set(isFighting ? 0.1 : 0, swing * 0.3, 0);
        this.subDummy.scale.set(1, 1, 1);
        this.subDummy.updateMatrix();
        this.matTorso.multiplyMatrices(this.matRoot, this.subDummy.matrix);
        this.skeletonBodyPool.push(this.matTorso, this.tmpColorA);

        const armRx = swing > 0.01 ? -1.8 * Math.sin(swing * Math.PI) : isMoving ? legSwing * 0.8 : -0.35;
        this.subDummy.position.set(-0.2, 0.32, 0);
        this.subDummy.rotation.set(isMoving ? -legSwing * 0.8 : -0.2, 0, 0);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
        this.skeletonArmPool.push(this.matLimb, this.tmpColorA);

        this.subDummy.position.set(0.2, 0.32, 0);
        this.subDummy.rotation.set(armRx, 0, 0);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
        this.skeletonArmPool.push(this.matLimb, this.tmpColorA);
        this.swordPool.push(this.matLimb, SILVER_COLOR);
        break;
      }

      case 'demon': {
        this.pushBipedLegs(0.13, 0.38, legSwing, DEMON_LEG);
        this.subDummy.position.set(0, 0.38, 0);
        this.subDummy.rotation.set(isFighting ? 0.14 : 0.06, swing * 0.35, 0);
        this.subDummy.scale.set(1, 1, 1);
        this.subDummy.updateMatrix();
        this.matTorso.multiplyMatrices(this.matRoot, this.subDummy.matrix);
        this.demonBodyPool.push(this.matTorso, this.tmpColorA);
        this.demonGlowPool.push(this.matTorso, WHITE);

        const demonSwing = swing > 0.01 ? -2.0 * Math.sin(swing * Math.PI) : -0.45 + legSwing * 0.5;
        this.subDummy.position.set(-0.28, 0.36, 0);
        this.subDummy.rotation.set(-legSwing * 0.7 - 0.2, 0, 0.15);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
        this.demonArmPool.push(this.matLimb, this.tmpColorA);

        this.subDummy.position.set(0.28, 0.36, 0);
        this.subDummy.rotation.set(demonSwing, 0, -0.15);
        this.subDummy.updateMatrix();
        this.matLimb.multiplyMatrices(this.matTorso, this.subDummy.matrix);
        this.demonArmPool.push(this.matLimb, this.tmpColorA);
        this.orcAxePool.push(this.matLimb, FIRE_TINT);
        break;
      }
    }

    // Floating 3D health bar for wounded creatures/monsters
    if (u.hp < u.maxHp && u.hp > 0) {
      const hOff = u.kind === 'demon' ? 1.5 : u.kind === 'sheep' || u.kind === 'wolf' ? 0.95 : 1.25;
      this.pushHealthBar(wx, wy + hopY + hOff * unitScale, wz, u.hp / u.maxHp, Math.max(0.9, unitScale));
    }
  }

  private pushBipedLegs(halfSpacing: number, hipY: number, swing: number, color: THREE.Color): void {
    this.subDummy.position.set(-halfSpacing, hipY, 0);
    this.subDummy.rotation.set(swing, 0, 0);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
    this.legPool.push(this.matLimb, color);

    this.subDummy.position.set(halfSpacing, hipY, 0);
    this.subDummy.rotation.set(-swing, 0, 0);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
    this.legPool.push(this.matLimb, color);
  }

  private pushQuadrupedLegs(
    halfX: number,
    halfZ: number,
    hipY: number,
    swing: number,
    color: THREE.Color,
  ): void {
    const coords: Array<[number, number, number]> = [
      [-halfX, halfZ, swing],
      [halfX, halfZ, -swing],
      [-halfX, -halfZ, -swing],
      [halfX, -halfZ, swing],
    ];
    for (const [lx, lz, rx] of coords) {
      this.subDummy.position.set(lx, hipY, lz);
      this.subDummy.rotation.set(rx, 0, 0);
      this.subDummy.scale.set(1, 1, 1);
      this.subDummy.updateMatrix();
      this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
      this.animalLegPool.push(this.matLimb, color);
    }
  }

  private pushHealthBar(wx: number, wy: number, wz: number, ratio: number, barScale: number): void {
    // Skip health bars right on top of the camera lens so foreground soldiers never plaster a bar across screen edges
    if (this.camera) {
      const dx = wx - this.camera.position.x;
      const dy = wy - this.camera.position.y;
      const dz = wz - this.camera.position.z;
      if (dx * dx + dy * dy + dz * dz < 2.2 * 2.2) return;
    }

    const clamped = THREE.MathUtils.clamp(ratio, 0.04, 1);

    // Sleek dark obsidian background bar (0.56 x 0.075)
    this.hpPos.set(wx, wy, wz);
    this.hpScale.set(barScale, barScale, barScale);
    this.matLimb.compose(this.hpPos, this.hpQuat, this.hpScale);
    this.hpBgPool.push(this.matLimb, HP_BG_COLOR);

    // Left-aligned colored HP fill bar (0.51 x 0.048)
    if (clamped > 0.55) {
      this.tmpHpColor.copy(HP_GREEN);
    } else if (clamped > 0.28) {
      this.tmpHpColor.copy(HP_AMBER);
    } else {
      this.tmpHpColor.copy(HP_RED);
    }
    const shift = -0.255 * (1 - clamped) * barScale;
    this.hpPos.set(
      wx + this.hpRight.x * shift,
      wy + this.hpRight.y * shift,
      wz + this.hpRight.z * shift,
    );
    this.hpScale.set(clamped * barScale, barScale, barScale);
    this.matLimb.compose(this.hpPos, this.hpQuat, this.hpScale);
    this.hpFillPool.push(this.matLimb, this.tmpHpColor);
  }

  private pushDragon(
    u: Unit,
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    scale: number,
    elapsedTime: number,
    flash: number,
  ): void {
    const flapPhase = elapsedTime * 5.6 + u.id * 1.9;
    const flapAngle = Math.sin(flapPhase) * 0.64;
    const soarBob = -Math.sin(flapPhase) * 0.28;
    const pitch = Math.sin(flapPhase) * 0.08 - Math.min(0.25, Math.max(-0.25, u.vy * 0.06));
    const bankRoll = Math.sin(elapsedTime * 1.6 + u.id) * 0.16;

    this.tmpColorA.copy(WHITE);
    if (flash > 0.01) {
      this.tmpColorA.setRGB(1 + flash * 1.4, 1 + flash * 1.4, 1 + flash * 1.4);
    }

    this.dummy.position.set(wx, wy + soarBob, wz);
    this.dummy.rotation.set(pitch, yaw, bankRoll);
    this.dummy.scale.set(scale, scale, scale);
    this.dummy.updateMatrix();
    this.matRoot.copy(this.dummy.matrix);

    this.dragonBodyPool.push(this.matRoot, this.tmpColorA);
    this.dragonGlowPool.push(this.matRoot, WHITE);

    this.subDummy.position.set(-0.26, 0.16, 0.12);
    this.subDummy.rotation.set(0, 0, -flapAngle);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
    this.dragonWingLeftPool.push(this.matLimb, this.tmpColorA);

    this.subDummy.position.set(0.26, 0.16, 0.12);
    this.subDummy.rotation.set(0, 0, flapAngle);
    this.subDummy.scale.set(1, 1, 1);
    this.subDummy.updateMatrix();
    this.matLimb.multiplyMatrices(this.matRoot, this.subDummy.matrix);
    this.dragonWingRightPool.push(this.matLimb, this.tmpColorA);
  }

  public dispose(): void {
    for (const pool of this.allPools) {
      pool.mesh.parent?.remove(pool.mesh);
      pool.mesh.geometry.dispose();
      pool.mesh.dispose();
    }
    for (const mat of this.sharedMaterials) {
      mat.dispose();
    }
    this.smoothFacing.clear();
  }
}
