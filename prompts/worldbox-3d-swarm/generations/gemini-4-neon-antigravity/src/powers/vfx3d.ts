import * as THREE from 'three';
import { ActiveProjectile, ActiveWeather, IWorldGrid, VfxEvent } from '../types';

interface VoxelParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  size: number;
  endSize: number;
  stretchY: number;
  age: number;
  maxAge: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  r1: number;
  g1: number;
  b1: number;
  r2: number;
  g2: number;
  b2: number;
}

interface ShockwaveRing {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  startRadius: number;
  endRadius: number;
  delay: number;
}

interface MushroomCloud {
  group: THREE.Group;
  stem: THREE.Mesh;
  stemMat: THREE.MeshStandardMaterial;
  baseCollar: THREE.Mesh;
  capTorus: THREE.Mesh;
  capDome: THREE.Mesh;
  capMat: THREE.MeshStandardMaterial;
  wilsonRing: THREE.Mesh;
  wilsonMat: THREE.MeshBasicMaterial;
  flashCore: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  wx: number;
  wy: number;
  wz: number;
  scale: number;
  age: number;
  duration: number;
  particleAccum: number;
}

interface LightningBolt {
  group: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  glowMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  age: number;
  duration: number;
}

interface CloudVisual {
  group: THREE.Group;
  age: number;
  rainAccum: number;
}

interface TornadoVisual {
  group: THREE.Group;
  tiers: THREE.Mesh[];
  debris: THREE.Mesh[];
  age: number;
  dustAccum: number;
}

interface SpecialProjectileVisual {
  group: THREE.Group;
  kind: 'fireball' | 'meteor' | 'bomb' | 'nuke';
  halo?: THREE.Mesh;
}

interface SlashArc {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  baseFacing: number;
  sweepDir: number;
  tiltRoll: number;
  baseScale: number;
}

interface ClashFlash {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  maxScale: number;
  spinZ: number;
}

interface FallenMarker {
  active: boolean;
  group: THREE.Group;
  faceMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  bladeMat: THREE.MeshStandardMaterial;
  age: number;
  duration: number;
  baseY: number;
  dropHeight: number;
  tiltX: number;
  tiltZ: number;
}

interface SpeedWisp {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  roll: number;
  scale: number;
  age: number;
  duration: number;
  r: number;
  g: number;
  b: number;
}

const MAX_PARTICLES = 2200;
const MAX_SHOCKWAVES = 18;
const MAX_FLAMES = 900;
const MAX_ARROWS = 256;
const MAX_SLASHES = 32;
const MAX_CLASH_FLASHES = 24;
const MAX_FALLEN_MARKERS = 48;
const MAX_SPEED_WISPS = 128;

export class VfxRenderer {
  private scene: THREE.Scene;
  private world: IWorldGrid;
  private root = new THREE.Group();

  // Shared reusable geometries
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private ringGeo = new THREE.RingGeometry(0.84, 1.0, 36);
  private cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false);
  private arrowShaftGeo = new THREE.BoxGeometry(0.044, 0.044, 0.78);
  private arrowHeadGeo = new THREE.ConeGeometry(0.062, 0.21, 4);
  private arrowFletchGeo = createArrowFletchGeometry();
  private arrowTrailGeo = createArrowTrailGeometry();
  private slashArcGeo = createSlashArcGeometry();
  private clashStarGeo = createClashStarGeometry();
  private speedWispGeo = createSpeedWispGeometry();
  private fallenShieldFaceGeo = new THREE.BoxGeometry(0.3, 0.048, 0.36);
  private fallenShieldRimGeo = new THREE.BoxGeometry(0.35, 0.034, 0.41);
  private fallenBladeGeo = new THREE.BoxGeometry(0.052, 0.024, 0.42);
  private outerFlameGeo = new THREE.ConeGeometry(0.28, 1.02, 4);
  private innerFlameGeo = new THREE.ConeGeometry(0.16, 0.76, 4);
  private mushroomStemGeo = new THREE.CylinderGeometry(0.82, 1.75, 1, 14);
  private mushroomBaseGeo = new THREE.TorusGeometry(2.1, 0.65, 8, 20);
  private mushroomTorusGeo = new THREE.TorusGeometry(2.75, 1.22, 10, 24);
  private mushroomDomeGeo = new THREE.IcosahedronGeometry(3.1, 1);
  private wilsonGeo = new THREE.TorusGeometry(2.65, 0.24, 8, 24);
  private sphereGeo = new THREE.IcosahedronGeometry(1, 1);
  private meteorGeo = new THREE.DodecahedronGeometry(0.85, 0);
  private bombBodyGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.85, 10);
  private nukeBodyGeo = new THREE.CylinderGeometry(0.34, 0.5, 1.5, 10);
  private nukeNoseGeo = new THREE.ConeGeometry(0.34, 0.65, 10);
  private tornadoTierGeo = new THREE.CylinderGeometry(1.0, 0.76, 1.85, 10, 1, true);
  private magnetRingGeo = new THREE.TorusGeometry(1.65, 0.08, 8, 28);
  private magnetBeamGeo = new THREE.CylinderGeometry(1.4, 0.25, 3.6, 12, 1, true);

  // Pooled 3D voxel particle instanced mesh
  private particles: VoxelParticle[] = [];
  private particleCursor = 0;
  private particleMat: THREE.MeshBasicMaterial;
  private particleMesh: THREE.InstancedMesh;

  // Shockwave pool
  private shockwaves: ShockwaveRing[] = [];

  // Close-up battle pools (sword slashes, metallic clash stars, fallen heraldic shields)
  private slashes: SlashArc[] = [];
  private slashCursor = 0;
  private slashParity = 1;
  private clashFlashes: ClashFlash[] = [];
  private clashCursor = 0;
  private fallenMarkers: FallenMarker[] = [];
  private fallenCursor = 0;

  // Instanced luminous aerodynamic speed wisps for ultra_fast blitzers & champions
  private speedWisps: SpeedWisp[] = [];
  private speedWispCursor = 0;
  private speedWispMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private speedWispMesh: THREE.InstancedMesh;
  private readonly cyanGlowColor = new THREE.Color(0x67e8f9);

  // Active mushroom clouds & lightning bolts
  private mushrooms: MushroomCloud[] = [];
  private lightnings: LightningBolt[] = [];

  // Weather visuals keyed by ActiveWeather.id
  private clouds = new Map<number, CloudVisual>();
  private tornadoes = new Map<number, TornadoVisual>();
  private cloudTopMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.92,
    metalness: 0.0,
  });
  private cloudBottomMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.95,
    metalness: 0.0,
  });
  private tornadoMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.85,
    metalness: 0.05,
    transparent: true,
    opacity: 0.64,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private debrisMat = new THREE.MeshStandardMaterial({
    color: 0x78716c,
    roughness: 0.9,
  });

  // Projectiles: 4-part instanced feathered arrows + pooled groups for fireball/meteor/bomb/nuke
  private arrowShaftMat = new THREE.MeshStandardMaterial({
    color: 0x8b5a2b,
    roughness: 0.85,
    metalness: 0.05,
  });
  private arrowHeadMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.78,
  });
  private arrowFletchMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  private arrowTrailMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private arrowShaftMesh: THREE.InstancedMesh;
  private arrowHeadMesh: THREE.InstancedMesh;
  private arrowFletchMesh: THREE.InstancedMesh;
  private arrowTrailMesh: THREE.InstancedMesh;
  private specialProjectiles = new Map<number, SpecialProjectileVisual>();

  // Divine Magnet Vortex
  private magnetGroup = new THREE.Group();
  private magnetCore!: THREE.Mesh;
  private magnetRingA!: THREE.Mesh;
  private magnetRingB!: THREE.Mesh;
  private magnetGroundRing!: THREE.Mesh;
  private magnetBeam!: THREE.Mesh;
  private magnetMaterials: THREE.Material[] = [];

  // Instanced 3D World Fires
  private outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff5216,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
  });
  private innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xfff5b0,
    transparent: true,
    opacity: 0.96,
  });
  private outerFlameMesh: THREE.InstancedMesh;
  private innerFlameMesh: THREE.InstancedMesh;
  private fireSparkAccum = 0;

  // Reusable scratch objects (zero per-frame allocations)
  private dummy = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private readonly whiteColor = new THREE.Color(0xffffff);
  private readonly warmWhiteColor = new THREE.Color(0xfffbeb);
  private tmpVecA = new THREE.Vector3();
  private tmpVecB = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private upVec = new THREE.Vector3(0, 1, 0);
  private fwdVec = new THREE.Vector3(0, 0, 1);
  private seenIds = new Set<number>();

  constructor(scene: THREE.Scene, world: IWorldGrid) {
    this.scene = scene;
    this.world = world;
    this.root.name = 'vfx-root';
    this.scene.add(this.root);

    // Orient geometries neatly
    this.ringGeo.rotateX(-Math.PI * 0.5);
    this.arrowHeadGeo.rotateX(Math.PI * 0.5);
    this.arrowHeadGeo.translate(0, 0, 0.46);
    this.outerFlameGeo.translate(0, 0.48, 0);
    this.innerFlameGeo.translate(0, 0.35, 0);
    this.mushroomStemGeo.translate(0, 0.5, 0);
    this.mushroomBaseGeo.rotateX(Math.PI * 0.5);
    this.mushroomTorusGeo.rotateX(Math.PI * 0.5);
    this.wilsonGeo.rotateX(Math.PI * 0.5);

    // 1. Pooled Voxel Particles
    this.particleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(this.boxGeo, this.particleMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;

    // Pre-initialize instanceColor attribute on InstancedMesh
    this.tmpColor.setHex(0xffffff);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particleMesh.setColorAt(i, this.tmpColor);
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        drag: 1,
        size: 0.2,
        endSize: 0.05,
        stretchY: 1,
        age: 0,
        maxAge: 1,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        r1: 1,
        g1: 1,
        b1: 1,
        r2: 1,
        g2: 1,
        b2: 1,
      });
    }
    this.root.add(this.particleMesh);

    // 2. Pooled Shockwave Rings
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff9f43,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 4;
      this.root.add(mesh);
      this.shockwaves.push({
        active: false,
        mesh,
        mat,
        age: 0,
        duration: 0.6,
        startRadius: 0.5,
        endRadius: 6,
        delay: 0,
      });
    }

    // 3. Instanced 4-Part Feathered 3D Arrow Projectiles
    this.arrowShaftMesh = new THREE.InstancedMesh(this.arrowShaftGeo, this.arrowShaftMat, MAX_ARROWS);
    this.arrowShaftMesh.frustumCulled = false;
    this.arrowShaftMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.arrowShaftMesh.count = 0;
    this.root.add(this.arrowShaftMesh);

    this.arrowHeadMesh = new THREE.InstancedMesh(this.arrowHeadGeo, this.arrowHeadMat, MAX_ARROWS);
    this.arrowHeadMesh.frustumCulled = false;
    this.arrowHeadMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.arrowHeadMesh.count = 0;
    this.root.add(this.arrowHeadMesh);

    this.arrowFletchMesh = new THREE.InstancedMesh(this.arrowFletchGeo, this.arrowFletchMat, MAX_ARROWS);
    this.arrowFletchMesh.frustumCulled = false;
    this.arrowFletchMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.arrowFletchMesh.count = 0;

    this.arrowTrailMesh = new THREE.InstancedMesh(this.arrowTrailGeo, this.arrowTrailMat, MAX_ARROWS);
    this.arrowTrailMesh.frustumCulled = false;
    this.arrowTrailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.arrowTrailMesh.renderOrder = 4;
    this.arrowTrailMesh.count = 0;

    this.tmpColor.setHex(0xffffff);
    for (let i = 0; i < MAX_ARROWS; i++) {
      this.arrowFletchMesh.setColorAt(i, this.tmpColor);
      this.arrowTrailMesh.setColorAt(i, this.tmpColor);
    }
    this.root.add(this.arrowFletchMesh, this.arrowTrailMesh);

    // 3b. Pooled Close-Up Sword Slash Crescents
    for (let i = 0; i < MAX_SLASHES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.slashArcGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.root.add(mesh);
      this.slashes.push({
        active: false,
        mesh,
        mat,
        age: 0,
        duration: 0.22,
        baseFacing: 0,
        sweepDir: 1,
        tiltRoll: 0.32,
        baseScale: 1,
      });
    }

    // 3c. Pooled Metallic Clash Starburst Flashes
    for (let i = 0; i < MAX_CLASH_FLASHES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff7cc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.clashStarGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.root.add(mesh);
      this.clashFlashes.push({
        active: false,
        mesh,
        mat,
        age: 0,
        duration: 0.14,
        maxScale: 1.0,
        spinZ: 0,
      });
    }

    // 3d. Pooled Miniature Fallen Heraldic Shields & Blades
    for (let i = 0; i < MAX_FALLEN_MARKERS; i++) {
      const group = new THREE.Group();
      const faceMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        roughness: 0.55,
        metalness: 0.2,
        transparent: true,
        opacity: 1,
      });
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.35,
        metalness: 0.72,
        transparent: true,
        opacity: 1,
      });
      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.28,
        metalness: 0.82,
        transparent: true,
        opacity: 1,
      });

      const rim = new THREE.Mesh(this.fallenShieldRimGeo, rimMat);
      const face = new THREE.Mesh(this.fallenShieldFaceGeo, faceMat);
      face.position.y = 0.012;
      const blade = new THREE.Mesh(this.fallenBladeGeo, bladeMat);
      blade.position.set(0.24, 0.015, 0.05);
      blade.rotation.y = 0.55;

      group.add(rim, face, blade);
      group.visible = false;
      this.root.add(group);
      this.fallenMarkers.push({
        active: false,
        group,
        faceMat,
        rimMat,
        bladeMat,
        age: 0,
        duration: 6.2,
        baseY: 0,
        dropHeight: 0.5,
        tiltX: 0,
        tiltZ: 0,
      });
    }

    // 3e. Instanced Luminous Aerodynamic Speed Wisps
    this.speedWispMesh = new THREE.InstancedMesh(this.speedWispGeo, this.speedWispMat, MAX_SPEED_WISPS);
    this.speedWispMesh.frustumCulled = false;
    this.speedWispMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.speedWispMesh.renderOrder = 4;
    this.speedWispMesh.count = 0;
    this.tmpColor.setHex(0x67e8f9);
    for (let i = 0; i < MAX_SPEED_WISPS; i++) {
      this.speedWispMesh.setColorAt(i, this.tmpColor);
      this.speedWisps.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        roll: 0,
        scale: 1,
        age: 0,
        duration: 0.26,
        r: 0.4,
        g: 0.9,
        b: 1.0,
      });
    }
    this.root.add(this.speedWispMesh);

    // 4. Instanced 3D World Flames (inner core first, translucent orange outer second)
    this.innerFlameMesh = new THREE.InstancedMesh(this.innerFlameGeo, this.innerFlameMat, MAX_FLAMES);
    this.innerFlameMesh.frustumCulled = false;
    this.innerFlameMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.innerFlameMesh.renderOrder = 2;
    this.innerFlameMesh.count = 0;
    this.root.add(this.innerFlameMesh);

    this.outerFlameMesh = new THREE.InstancedMesh(this.outerFlameGeo, this.outerFlameMat, MAX_FLAMES);
    this.outerFlameMesh.frustumCulled = false;
    this.outerFlameMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.outerFlameMesh.renderOrder = 3;
    this.outerFlameMesh.count = 0;
    this.root.add(this.outerFlameMesh);

    // 5. Divine Magnet Vortex Group
    this.initMagnetVisual();
  }

  private initMagnetVisual(): void {
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xf472b6,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringAMat = new THREE.MeshBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringBMat = new THREE.MeshBasicMaterial({
      color: 0xfbcfe8,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const groundMat = new THREE.MeshBasicMaterial({
      color: 0xec4899,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.magnetMaterials.push(coreMat, ringAMat, ringBMat, beamMat, groundMat);

    this.magnetCore = new THREE.Mesh(this.sphereGeo, coreMat);
    this.magnetCore.scale.setScalar(0.75);
    this.magnetCore.position.y = 3.6;

    this.magnetRingA = new THREE.Mesh(this.magnetRingGeo, ringAMat);
    this.magnetRingA.position.y = 3.6;

    this.magnetRingB = new THREE.Mesh(this.magnetRingGeo, ringBMat);
    this.magnetRingB.position.y = 3.6;
    this.magnetRingB.scale.setScalar(0.78);

    this.magnetBeam = new THREE.Mesh(this.magnetBeamGeo, beamMat);
    this.magnetBeam.position.y = 1.85;

    this.magnetGroundRing = new THREE.Mesh(this.ringGeo, groundMat);
    this.magnetGroundRing.position.y = 0.14;
    this.magnetGroundRing.scale.setScalar(2.4);

    this.magnetGroup.add(
      this.magnetCore,
      this.magnetRingA,
      this.magnetRingB,
      this.magnetBeam,
      this.magnetGroundRing,
    );
    this.magnetGroup.visible = false;
    this.root.add(this.magnetGroup);
  }

  setWorld(world: IWorldGrid): void {
    this.world = world;
    this.clearTransientEffects();
  }

  private clearTransientEffects(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    this.particleMesh.count = 0;

    for (let i = 0; i < this.shockwaves.length; i++) {
      this.shockwaves[i].active = false;
      this.shockwaves[i].mesh.visible = false;
    }
    for (let i = 0; i < this.slashes.length; i++) {
      this.slashes[i].active = false;
      this.slashes[i].mesh.visible = false;
    }
    for (let i = 0; i < this.clashFlashes.length; i++) {
      this.clashFlashes[i].active = false;
      this.clashFlashes[i].mesh.visible = false;
    }
    for (let i = 0; i < this.fallenMarkers.length; i++) {
      this.fallenMarkers[i].active = false;
      this.fallenMarkers[i].group.visible = false;
    }
    for (let i = 0; i < this.speedWisps.length; i++) {
      this.speedWisps[i].active = false;
    }
    this.speedWispMesh.count = 0;

    for (let i = this.mushrooms.length - 1; i >= 0; i--) {
      this.removeMushroom(i);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.removeLightning(i);
    }
    for (const [id, vis] of this.clouds) {
      this.root.remove(vis.group);
      this.clouds.delete(id);
    }
    for (const [id, vis] of this.tornadoes) {
      this.root.remove(vis.group);
      this.tornadoes.delete(id);
    }
    for (const [id, vis] of this.specialProjectiles) {
      this.disposeProjectileVisual(vis);
      this.specialProjectiles.delete(id);
    }

    this.arrowShaftMesh.count = 0;
    this.arrowHeadMesh.count = 0;
    this.arrowFletchMesh.count = 0;
    this.arrowTrailMesh.count = 0;
    this.outerFlameMesh.count = 0;
    this.innerFlameMesh.count = 0;
    this.magnetGroup.visible = false;
  }

  // =========================================================================
  // EVENT HANDLING
  // =========================================================================

  handleEvent(ev: VfxEvent): void {
    switch (ev.kind) {
      case 'explosion':
        this.spawnExplosion(ev.wx, ev.wy, ev.wz, ev.radius, ev.color ?? '#ff7b00', Boolean(ev.isNuke));
        break;
      case 'lightning':
        this.spawnLightningBolt(ev.wx, ev.wy, ev.wz);
        break;
      case 'sparkle':
        this.spawnSparkles(ev.wx, ev.wy, ev.wz, ev.color, ev.count ?? 8);
        break;
      case 'hit':
        this.spawnHitPuff(ev.wx, ev.wy, ev.wz, ev.color);
        break;
      case 'splash':
        this.spawnSplash(ev.wx, ev.wy, ev.wz, ev.count ?? 12);
        break;
      case 'fire_burst':
        this.spawnFireBurst(ev.wx, ev.wy, ev.wz, ev.radius);
        break;
      case 'earthquake':
        this.spawnEarthquakeVfx(ev.wx, ev.wy, ev.wz, ev.radius);
        break;
      case 'smoke':
        this.spawnSmoke(ev.wx, ev.wy, ev.wz, ev.count ?? 6);
        break;
      case 'clash':
        this.spawnClash(ev.wx, ev.wy, ev.wz, ev.color);
        break;
      case 'slash':
        this.spawnSlash(ev.wx, ev.wy, ev.wz, ev.facing, ev.color);
        break;
      case 'dust':
        this.spawnDust(ev.wx, ev.wy, ev.wz, ev.count ?? 5);
        break;
      case 'wood_chips':
        this.spawnWoodChips(ev.wx, ev.wy, ev.wz);
        break;
      case 'fallen':
        this.spawnFallen(ev.wx, ev.wy, ev.wz, ev.color);
        break;
      case 'speed_trail':
        this.spawnSpeedTrail(ev.wx, ev.wy, ev.wz, ev.color);
        break;
      case 'camera_shake':
        // Handled by CameraController
        break;
    }
  }

  // =========================================================================
  // PARTICLE SPAWNERS
  // =========================================================================

  private allocParticle(): VoxelParticle {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const idx = (this.particleCursor + i) % MAX_PARTICLES;
      if (!this.particles[idx].active) {
        this.particleCursor = (idx + 1) % MAX_PARTICLES;
        return this.particles[idx];
      }
    }
    // Overwrite oldest circularly if saturated
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    return p;
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    gravity: number,
    drag: number,
    size: number,
    endSize: number,
    maxAge: number,
    colorStart: number,
    colorEnd: number,
    stretchY = 1,
  ): void {
    const p = this.allocParticle();
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.drag = drag;
    p.size = size;
    p.endSize = endSize;
    p.stretchY = stretchY;
    p.age = 0;
    p.maxAge = maxAge;
    p.rx = Math.random() * Math.PI;
    p.ry = Math.random() * Math.PI;
    p.rz = Math.random() * Math.PI;
    p.vrx = (Math.random() - 0.5) * 6;
    p.vry = (Math.random() - 0.5) * 6;
    p.vrz = (Math.random() - 0.5) * 6;

    this.tmpColor.setHex(colorStart);
    p.r1 = this.tmpColor.r;
    p.g1 = this.tmpColor.g;
    p.b1 = this.tmpColor.b;

    this.tmpColor.setHex(colorEnd);
    p.r2 = this.tmpColor.r;
    p.g2 = this.tmpColor.g;
    p.b2 = this.tmpColor.b;
  }

  private spawnShockwave(
    wx: number,
    wy: number,
    wz: number,
    startRadius: number,
    endRadius: number,
    duration: number,
    colorHex: number,
    delay = 0,
  ): void {
    let slot: ShockwaveRing | null = null;
    for (let i = 0; i < this.shockwaves.length; i++) {
      if (!this.shockwaves[i].active) {
        slot = this.shockwaves[i];
        break;
      }
    }
    if (!slot) slot = this.shockwaves[0];

    slot.active = true;
    slot.age = -delay;
    slot.delay = delay;
    slot.duration = duration;
    slot.startRadius = startRadius;
    slot.endRadius = endRadius;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.85;
    slot.mesh.position.set(wx, wy + 0.22, wz);
    slot.mesh.scale.setScalar(startRadius);
    slot.mesh.visible = delay <= 0;
  }

  private spawnExplosion(
    wx: number,
    wy: number,
    wz: number,
    radius: number,
    colorCss: string,
    isNuke: boolean,
  ): void {
    const accentHex = new THREE.Color(colorCss).getHex();

    if (isNuke) {
      this.spawnMushroomCloud(wx, wy, wz, clamp(radius / 12.2, 0.85, 1.15));
      this.spawnShockwave(wx, wy, wz, 0.9, radius * 1.48, 1.15, 0xfff3b0, 0);
      this.spawnShockwave(wx, wy, wz, 0.7, radius * 1.18, 1.45, 0xff6b00, 0.14);
    } else {
      this.spawnShockwave(wx, wy, wz, 0.5, radius * 1.45, Math.min(0.95, 0.38 + radius * 0.06), accentHex, 0);
    }

    // Fiery burst cubes + tumbling debris
    const count = isNuke ? 130 : Math.min(85, Math.max(24, Math.round(radius * 10)));
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const elev = Math.random() * Math.PI * 0.48;
      const speed = (0.4 + Math.random() * 0.9) * (isNuke ? radius * 1.35 : radius * 1.55);
      const vx = Math.cos(ang) * Math.cos(elev) * speed;
      const vz = Math.sin(ang) * Math.cos(elev) * speed;
      const vy = (Math.sin(elev) + 0.35) * speed * (isNuke ? 1.1 : 0.85);

      const isSmoke = i % 3 === 0;
      const startCol = isSmoke ? 0x6b7280 : i % 2 === 0 ? 0xfff3a8 : accentHex;
      const endCol = isSmoke ? 0x1f2937 : 0x7c2d12;
      const sz = (isSmoke ? 0.45 : 0.28) * (0.7 + Math.random() * 0.8) * (isNuke ? 1.45 : 1.0);

      this.emitParticle(
        wx + (Math.random() - 0.5) * radius * 0.25,
        wy + 0.35 + Math.random() * 0.6,
        wz + (Math.random() - 0.5) * radius * 0.25,
        vx,
        vy,
        vz,
        isSmoke ? -1.8 : 14.5,
        isSmoke ? 0.94 : 0.97,
        sz,
        isSmoke ? sz * 1.5 : 0.03,
        isSmoke ? 1.1 + Math.random() * 1.0 : 0.5 + Math.random() * 0.65,
        startCol,
        endCol,
      );
    }
  }

  private spawnMushroomCloud(wx: number, wy: number, wz: number, scale: number): void {
    // Limit simultaneous mushroom clouds for smooth lighting perf
    if (this.mushrooms.length >= 3) {
      this.removeMushroom(0);
    }

    const group = new THREE.Group();
    group.position.set(wx, wy, wz);

    const stemMat = new THREE.MeshStandardMaterial({
      color: 0xff8c2b,
      emissive: 0xff4500,
      emissiveIntensity: 1.4,
      roughness: 0.9,
      transparent: true,
      opacity: 0.96,
    });
    const stem = new THREE.Mesh(this.mushroomStemGeo, stemMat);
    stem.scale.set(scale * 0.45, 0.5, scale * 0.45);

    const baseCollar = new THREE.Mesh(this.mushroomBaseGeo, stemMat);
    baseCollar.position.y = 0.4 * scale;

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffa94d,
      emissive: 0xff5a1f,
      emissiveIntensity: 1.85,
      roughness: 0.85,
      transparent: true,
      opacity: 0.96,
    });
    const capTorus = new THREE.Mesh(this.mushroomTorusGeo, capMat);
    const capDome = new THREE.Mesh(this.mushroomDomeGeo, capMat);
    capDome.scale.set(1.12, 0.58, 1.12);

    const wilsonMat = new THREE.MeshBasicMaterial({
      color: 0xfff7ed,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const wilsonRing = new THREE.Mesh(this.wilsonGeo, wilsonMat);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashCore = new THREE.Mesh(this.sphereGeo, flashMat);
    flashCore.position.y = 1.4;

    const light = new THREE.PointLight(0xffb74d, 115, 58, 1.4);
    light.position.set(0, 5, 0);

    group.add(stem, baseCollar, capTorus, capDome, wilsonRing, flashCore, light);
    this.root.add(group);

    this.mushrooms.push({
      group,
      stem,
      stemMat,
      baseCollar,
      capTorus,
      capDome,
      capMat,
      wilsonRing,
      wilsonMat,
      flashCore,
      flashMat,
      light,
      wx,
      wy,
      wz,
      scale,
      age: 0,
      duration: 6.4,
      particleAccum: 0,
    });
  }

  private removeMushroom(index: number): void {
    const m = this.mushrooms[index];
    this.root.remove(m.group);
    m.stemMat.dispose();
    m.capMat.dispose();
    m.wilsonMat.dispose();
    m.flashMat.dispose();
    this.mushrooms.splice(index, 1);
  }

  private spawnLightningBolt(wx: number, wy: number, wz: number): void {
    if (this.lightnings.length >= 6) {
      this.removeLightning(0);
    }

    const group = new THREE.Group();
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xf8feff,
      transparent: true,
      opacity: 1.0,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const segments = 14;
    const topY = wy + 38;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const y = topY + (wy - topY) * t;
      // Straight at ground impact, jagged through the sky
      const jitter = i === segments ? 0 : (1 - t * 0.7) * 2.2;
      const px = wx + (Math.random() - 0.5) * 2 * jitter;
      const pz = wz + (Math.random() - 0.5) * 2 * jitter;
      pts.push(new THREE.Vector3(px, y, pz));
    }

    for (let i = 0; i < segments; i++) {
      this.addBoltSegment(group, pts[i], pts[i + 1], 0.16, coreMat);
      this.addBoltSegment(group, pts[i], pts[i + 1], 0.44, glowMat);

      // Crackling side fork branches
      if (i >= 3 && i <= 10 && Math.random() < 0.35) {
        const start = pts[i];
        const mid = new THREE.Vector3(
          start.x + (Math.random() - 0.5) * 4.5,
          start.y - 2.2 - Math.random() * 2.5,
          start.z + (Math.random() - 0.5) * 4.5,
        );
        const end = new THREE.Vector3(
          mid.x + (Math.random() - 0.5) * 3.5,
          mid.y - 2.0 - Math.random() * 2.5,
          mid.z + (Math.random() - 0.5) * 3.5,
        );
        this.addBoltSegment(group, start, mid, 0.08, coreMat);
        this.addBoltSegment(group, start, mid, 0.22, glowMat);
        this.addBoltSegment(group, mid, end, 0.05, coreMat);
      }
    }

    const light = new THREE.PointLight(0xa5f3fc, 95, 34, 1.5);
    light.position.set(wx, wy + 2.5, wz);
    group.add(light);

    this.root.add(group);
    this.lightnings.push({
      group,
      coreMat,
      glowMat,
      light,
      age: 0,
      duration: 0.42,
    });

    // Electric spark burst & shock ring
    this.spawnShockwave(wx, wy, wz, 0.3, 4.2, 0.32, 0x7dd3fc, 0);
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 8;
      this.emitParticle(
        wx,
        wy + 0.4,
        wz,
        Math.cos(ang) * spd,
        3.5 + Math.random() * 7.5,
        Math.sin(ang) * spd,
        16,
        0.96,
        0.16,
        0.02,
        0.3 + Math.random() * 0.35,
        0xffffff,
        0x38bdf8,
        1.8,
      );
    }
  }

  private addBoltSegment(
    group: THREE.Group,
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
  ): void {
    this.tmpVecA.subVectors(b, a);
    const len = this.tmpVecA.length();
    if (len < 0.001) return;

    const mesh = new THREE.Mesh(this.cylinderGeo, mat);
    mesh.position.copy(a).addScaledVector(this.tmpVecA, 0.5);
    mesh.scale.set(radius, len, radius);
    this.tmpVecB.copy(this.tmpVecA).normalize();
    mesh.quaternion.setFromUnitVectors(this.upVec, this.tmpVecB);
    group.add(mesh);
  }

  private removeLightning(index: number): void {
    const l = this.lightnings[index];
    this.root.remove(l.group);
    l.coreMat.dispose();
    l.glowMat.dispose();
    this.lightnings.splice(index, 1);
  }

  private spawnSparkles(wx: number, wy: number, wz: number, colorCss: string, count: number): void {
    const colHex = this.tmpColor.set(colorCss).getHex();
    const isCelestial = count >= 16;
    const n = isCelestial ? Math.min(58, count + 14) : Math.min(36, Math.max(1, count));

    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = isCelestial ? 0.9 + Math.random() * 3.4 : 0.6 + Math.random() * 2.2;
      const endCol = !isCelestial
        ? colHex
        : i % 3 === 0
          ? 0xfde047
          : i % 3 === 1
            ? 0xc084fc
            : colHex;
      const isStarStreak = isCelestial && i % 2 === 0;
      const spreadR = isCelestial ? 1.85 : 1.1;

      this.emitParticle(
        wx + (Math.random() - 0.5) * spreadR,
        wy + Math.random() * (isCelestial ? 1.1 : 0.6),
        wz + (Math.random() - 0.5) * spreadR,
        Math.cos(ang) * spd,
        (isCelestial ? 2.6 + Math.random() * 4.4 : 1.8 + Math.random() * 2.8),
        Math.sin(ang) * spd,
        isCelestial ? -0.75 : -0.4,
        0.95,
        (isCelestial ? 0.2 : 0.18) + Math.random() * 0.14,
        0.01,
        (isCelestial ? 0.72 + Math.random() * 0.6 : 0.55 + Math.random() * 0.5),
        0xffffff,
        endCol,
        isStarStreak ? 1.9 : 1,
      );
    }

    // God-Ascension & Demigod Champion radiant rings + golden crown flash
    if (isCelestial) {
      const ringRadius = count >= 24 ? 5.6 : 3.6;
      this.spawnShockwave(wx, wy + 0.15, wz, 0.35, ringRadius, 0.62, 0xfde047, 0);
      this.spawnShockwave(wx, wy + 0.2, wz, 0.25, ringRadius * 0.78, 0.58, 0xc084fc, 0.11);

      const flash = this.clashFlashes[this.clashCursor];
      this.clashCursor = (this.clashCursor + 1) % MAX_CLASH_FLASHES;
      flash.active = true;
      flash.age = 0;
      flash.duration = 0.28;
      flash.maxScale = count >= 24 ? 1.85 : 1.45;
      flash.spinZ = 7.5;
      flash.mesh.position.set(wx, wy + 1.15, wz);
      flash.mesh.rotation.set(0.35, Math.random() * Math.PI, 0.2);
      flash.mesh.scale.setScalar(0.35);
      flash.mat.color.setHex(0xfffbeb);
      flash.mat.opacity = 1.0;
      flash.mesh.visible = true;
    }
  }

  private spawnHitPuff(wx: number, wy: number, wz: number, colorCss: string): void {
    const colHex = new THREE.Color(colorCss).getHex();
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.8;
      this.emitParticle(
        wx,
        wy + 0.25,
        wz,
        Math.cos(ang) * spd,
        1.5 + Math.random() * 2.5,
        Math.sin(ang) * spd,
        11,
        0.95,
        0.18,
        0.03,
        0.28 + Math.random() * 0.2,
        colHex,
        colHex,
      );
    }
  }

  private spawnSplash(wx: number, wy: number, wz: number, count: number): void {
    const n = Math.min(36, Math.max(4, count));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.6;
      this.emitParticle(
        wx + (Math.random() - 0.5) * 0.8,
        wy + 0.15,
        wz + (Math.random() - 0.5) * 0.8,
        Math.cos(ang) * spd,
        3.2 + Math.random() * 4.5,
        Math.sin(ang) * spd,
        14.5,
        0.97,
        0.22,
        0.05,
        0.45 + Math.random() * 0.35,
        0xe0f2fe,
        0x38bdf8,
      );
    }
  }

  private spawnFireBurst(wx: number, wy: number, wz: number, radius: number): void {
    const n = Math.min(34, Math.max(6, Math.round(radius * 4.5)));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius * 0.45;
      this.emitParticle(
        wx + Math.cos(ang) * dist,
        wy + 0.2,
        wz + Math.sin(ang) * dist,
        (Math.random() - 0.5) * 2.4,
        2.6 + Math.random() * 4.2,
        (Math.random() - 0.5) * 2.4,
        -1.5,
        0.96,
        0.24 + Math.random() * 0.18,
        0.03,
        0.42 + Math.random() * 0.45,
        0xfff08a,
        0xdc2626,
      );
    }
  }

  private spawnEarthquakeVfx(wx: number, wy: number, wz: number, radius: number): void {
    this.spawnShockwave(wx, wy, wz, 0.8, radius * 1.35, 0.9, 0xd97706, 0);
    this.spawnShockwave(wx, wy, wz, 0.6, radius * 0.95, 0.75, 0xa16207, 0.22);

    for (let i = 0; i < 42; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.random() * radius * 0.75;
      this.emitParticle(
        wx + Math.cos(ang) * dist,
        wy + 0.2,
        wz + Math.sin(ang) * dist,
        (Math.random() - 0.5) * 4.5,
        4.0 + Math.random() * 5.8,
        (Math.random() - 0.5) * 4.5,
        16,
        0.96,
        0.3 + Math.random() * 0.2,
        0.08,
        0.65 + Math.random() * 0.5,
        0x8d9299,
        0x57534e,
      );
    }
  }

  private spawnSmoke(wx: number, wy: number, wz: number, count: number): void {
    const n = Math.min(24, Math.max(2, count));
    for (let i = 0; i < n; i++) {
      this.emitParticle(
        wx + (Math.random() - 0.5) * 1.1,
        wy + Math.random() * 0.4,
        wz + (Math.random() - 0.5) * 1.1,
        (Math.random() - 0.5) * 1.1,
        1.2 + Math.random() * 1.8,
        (Math.random() - 0.5) * 1.1,
        -0.7,
        0.95,
        0.34 + Math.random() * 0.22,
        0.62,
        0.9 + Math.random() * 0.7,
        0xd1d5db,
        0x4b5563,
      );
    }
  }

  private spawnClash(wx: number, wy: number, wz: number, colorCss?: string): void {
    // 1. Crisp 3D starburst steel-impact flash right at blade contact height
    const flash = this.clashFlashes[this.clashCursor];
    this.clashCursor = (this.clashCursor + 1) % MAX_CLASH_FLASHES;
    flash.active = true;
    flash.age = 0;
    flash.duration = 0.14;
    flash.maxScale = 0.9 + Math.random() * 0.35;
    flash.spinZ = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 6);
    flash.mesh.position.set(wx, wy + 0.56, wz);
    flash.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    flash.mesh.scale.setScalar(0.32);
    flash.mat.color.setHex(0xfffbe0);
    flash.mat.opacity = 1.0;
    flash.mesh.visible = true;

    // 2. Hot golden-white shower of metallic steel sparks
    const accentHex = colorCss ? this.tmpColor.set(colorCss).getHex() : 0xffaa2b;
    const sparkCount = 12;
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 3.4;
      const startCol = i % 3 === 0 ? 0xffffff : 0xfff3a8;
      const endCol = i % 4 === 0 ? accentHex : 0xff8c1a;
      this.emitParticle(
        wx + (Math.random() - 0.5) * 0.18,
        wy + 0.52 + (Math.random() - 0.5) * 0.18,
        wz + (Math.random() - 0.5) * 0.18,
        Math.cos(ang) * spd,
        2.0 + Math.random() * 3.4,
        Math.sin(ang) * spd,
        14.5,
        0.95,
        0.075 + Math.random() * 0.04,
        0.012,
        0.22 + Math.random() * 0.18,
        startCol,
        endCol,
        2.1,
      );
    }
  }

  private spawnSlash(wx: number, wy: number, wz: number, facing: number, colorCss: string): void {
    const slot = this.slashes[this.slashCursor];
    this.slashCursor = (this.slashCursor + 1) % MAX_SLASHES;
    this.slashParity = -this.slashParity;

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.21;
    slot.baseFacing = facing;
    slot.sweepDir = this.slashParity;
    slot.tiltRoll = this.slashParity * (0.26 + Math.random() * 0.26);
    slot.baseScale = 0.88 + Math.random() * 0.22;

    // Blend attacker kingdom/accent color toward bright white steel so it pops vividly day & night
    this.tmpColor.set(colorCss).lerp(this.whiteColor, 0.45);
    slot.mat.color.copy(this.tmpColor);
    slot.mat.opacity = 0.96;

    slot.mesh.position.set(wx, wy + 0.58, wz);
    slot.mesh.rotation.order = 'YXZ';
    slot.mesh.rotation.set(0.14 * this.slashParity, facing - this.slashParity * 0.65, slot.tiltRoll);
    slot.mesh.scale.setScalar(slot.baseScale * 0.62);
    slot.mesh.visible = true;

    // Tiny trailing glint sparks along the blade sweep
    const colHex = this.tmpColor.getHex();
    for (let i = 0; i < 3; i++) {
      const arcAng = facing + (Math.random() - 0.5) * 1.4;
      const r = 0.55 + Math.random() * 0.25;
      this.emitParticle(
        wx + Math.sin(arcAng) * r,
        wy + 0.55 + (Math.random() - 0.5) * 0.2,
        wz + Math.cos(arcAng) * r,
        Math.sin(arcAng) * 1.4,
        0.8 + Math.random() * 1.2,
        Math.cos(arcAng) * 1.4,
        4.0,
        0.92,
        0.065,
        0.01,
        0.22,
        0xffffff,
        colHex,
      );
    }
  }

  private spawnDust(wx: number, wy: number, wz: number, count: number): void {
    const n = Math.min(14, Math.max(2, count));
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.35 + Math.random() * 0.95;
      this.emitParticle(
        wx + (Math.random() - 0.5) * 0.55,
        wy + 0.08 + Math.random() * 0.16,
        wz + (Math.random() - 0.5) * 0.55,
        Math.cos(ang) * spd,
        0.45 + Math.random() * 0.72,
        Math.sin(ang) * spd,
        -0.3,
        0.92,
        0.14 + Math.random() * 0.1,
        0.34 + Math.random() * 0.14,
        0.55 + Math.random() * 0.38,
        0xdcc8a8,
        0x8d7b65,
      );
    }
  }

  private spawnWoodChips(wx: number, wy: number, wz: number): void {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 1.8;
      const isBark = i % 3 === 0;
      this.emitParticle(
        wx + (Math.random() - 0.5) * 0.28,
        wy + 0.45 + Math.random() * 0.3,
        wz + (Math.random() - 0.5) * 0.28,
        Math.cos(ang) * spd,
        1.7 + Math.random() * 2.1,
        Math.sin(ang) * spd,
        13.5,
        0.96,
        0.075 + Math.random() * 0.035,
        0.045,
        0.38 + Math.random() * 0.24,
        isBark ? 0x7f5539 : 0xdeb887,
        isBark ? 0x5c3d28 : 0xb0804c,
      );
    }
  }

  private spawnFallen(wx: number, wy: number, wz: number, colorCss: string): void {
    const colHex = this.tmpColor.set(colorCss).getHex();

    // 1. Combat fall impact burst (team-tinted sparks + ground thud dust)
    for (let i = 0; i < 8; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.4;
      this.emitParticle(
        wx + (Math.random() - 0.5) * 0.25,
        wy + 0.35 + Math.random() * 0.3,
        wz + (Math.random() - 0.5) * 0.25,
        Math.cos(ang) * spd,
        1.4 + Math.random() * 2.2,
        Math.sin(ang) * spd,
        11.5,
        0.95,
        0.11,
        0.02,
        0.35 + Math.random() * 0.22,
        i % 2 === 0 ? 0xdc2626 : colHex,
        0x450a0a,
      );
    }
    this.spawnDust(wx, wy, wz, 4);

    // 2. Drop miniature fallen heraldic shield + blade onto the battlefield for ~6.2s
    const marker = this.fallenMarkers[this.fallenCursor];
    this.fallenCursor = (this.fallenCursor + 1) % MAX_FALLEN_MARKERS;

    marker.active = true;
    marker.age = 0;
    marker.duration = 6.2;
    marker.baseY = wy + 0.045;
    marker.dropHeight = 0.52;
    marker.tiltX = (Math.random() - 0.5) * 0.24;
    marker.tiltZ = (Math.random() - 0.5) * 0.24;

    marker.faceMat.color.setHex(colHex);
    marker.faceMat.opacity = 1.0;
    marker.rimMat.opacity = 1.0;
    marker.bladeMat.opacity = 1.0;

    marker.group.position.set(wx, marker.baseY + marker.dropHeight, wz);
    marker.group.rotation.set(marker.tiltX, Math.random() * Math.PI * 2, marker.tiltZ);
    marker.group.scale.setScalar(1.0);
    marker.group.visible = true;
  }

  private spawnSpeedTrail(wx: number, wy: number, wz: number, colorCss?: string): void {
    // Blend optional team color with electric sonic cyan so ultra-fast warriors glow unmistakably
    if (colorCss) {
      this.tmpColor.set(colorCss).lerp(this.cyanGlowColor, 0.52);
    } else {
      this.tmpColor.copy(this.cyanGlowColor);
    }
    const r = this.tmpColor.r;
    const g = this.tmpColor.g;
    const b = this.tmpColor.b;
    const colHex = this.tmpColor.getHex();

    // 1. Spawn 2 crisp elongated luminous aerodynamic wisps at staggered torso heights
    for (let k = 0; k < 2; k++) {
      const w = this.speedWisps[this.speedWispCursor];
      this.speedWispCursor = (this.speedWispCursor + 1) % MAX_SPEED_WISPS;
      const ang = Math.random() * Math.PI * 2;
      w.active = true;
      w.age = 0;
      w.duration = 0.24 + Math.random() * 0.1;
      w.x = wx + (Math.random() - 0.5) * 0.28;
      w.y = wy + 0.34 + k * 0.32 + (Math.random() - 0.5) * 0.1;
      w.z = wz + (Math.random() - 0.5) * 0.28;
      w.vx = Math.sin(ang) * 0.55;
      w.vy = 0.35 + Math.random() * 0.45;
      w.vz = Math.cos(ang) * 0.55;
      w.yaw = ang;
      w.roll = (Math.random() - 0.5) * 0.45;
      w.scale = 0.78 + Math.random() * 0.42;
      w.r = r;
      w.g = g;
      w.b = b;
    }

    // 2. Trailing neon-cyan/team aerodynamic speed sparks
    for (let i = 0; i < 3; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.5 + Math.random() * 1.1;
      this.emitParticle(
        wx + (Math.random() - 0.5) * 0.32,
        wy + 0.28 + Math.random() * 0.45,
        wz + (Math.random() - 0.5) * 0.32,
        Math.cos(ang) * spd,
        0.55 + Math.random() * 0.9,
        Math.sin(ang) * spd,
        -0.2,
        0.92,
        0.09,
        0.015,
        0.24 + Math.random() * 0.14,
        0xe0f2fe,
        colHex,
        1.7,
      );
    }
  }

  // =========================================================================
  // FRAME UPDATE
  // =========================================================================

  update(
    dt: number,
    elapsedTime: number,
    weather: ActiveWeather[],
    simProjectiles: ActiveProjectile[],
    godProjectiles: ActiveProjectile[],
    magnet: { active: boolean; gx: number; gz: number; unitIds: number[] },
  ): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    this.updateWeatherVisuals(safeDt, elapsedTime, weather);
    this.updateProjectiles(safeDt, elapsedTime, simProjectiles, godProjectiles);
    this.updateMagnetVisual(elapsedTime, magnet);
    this.updateWorldFlames(safeDt, elapsedTime);
    this.updateMushrooms(safeDt);
    this.updateLightnings(safeDt);
    this.updateShockwaves(safeDt);
    this.updateSlashes(safeDt);
    this.updateClashFlashes(safeDt);
    this.updateFallenMarkers(safeDt);
    this.updateSpeedWisps(safeDt);
    this.updateParticles(safeDt);
  }

  private updateSpeedWisps(dt: number): void {
    let count = 0;

    for (let i = 0; i < MAX_SPEED_WISPS; i++) {
      const w = this.speedWisps[i];
      if (!w.active) continue;

      w.age += dt;
      if (w.age >= w.duration) {
        w.active = false;
        continue;
      }

      const t = w.age / w.duration;
      const fade = Math.pow(1 - t, 1.5);
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z += w.vz * dt;

      const stretchZ = w.scale * (0.85 + t * 0.9);
      const thinXY = w.scale * (1.0 - t * 0.72);
      this.dummy.position.set(w.x, w.y, w.z);
      this.dummy.rotation.set(0, w.yaw, w.roll);
      this.dummy.scale.set(thinXY, thinXY, stretchZ);
      this.dummy.updateMatrix();
      this.speedWispMesh.setMatrixAt(count, this.dummy.matrix);

      // Additive blending fades each instance cleanly via darkened instanceColor
      this.tmpColor.setRGB(w.r * fade, w.g * fade, w.b * fade);
      this.speedWispMesh.setColorAt(count, this.tmpColor);
      count++;
    }

    this.speedWispMesh.count = count;
    if (count > 0) {
      this.speedWispMesh.instanceMatrix.needsUpdate = true;
      if (this.speedWispMesh.instanceColor) {
        this.speedWispMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateSlashes(dt: number): void {
    for (let i = 0; i < this.slashes.length; i++) {
      const s = this.slashes[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age >= s.duration) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      const t = s.age / s.duration;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const yaw = s.baseFacing + s.sweepDir * (-0.68 + easeOut * 1.52);
      s.mesh.rotation.y = yaw;
      s.mesh.scale.setScalar(s.baseScale * (0.62 + easeOut * 0.56));
      s.mat.opacity = Math.max(0, (1 - t * t) * 0.95);
    }
  }

  private updateClashFlashes(dt: number): void {
    for (let i = 0; i < this.clashFlashes.length; i++) {
      const f = this.clashFlashes[i];
      if (!f.active) continue;

      f.age += dt;
      if (f.age >= f.duration) {
        f.active = false;
        f.mesh.visible = false;
        continue;
      }

      const t = f.age / f.duration;
      // Snappy pop-in then razor fade
      const scale = t < 0.25 ? 0.35 + (t / 0.25) * 0.8 : 1.15 * (1 - (t - 0.25) / 0.75);
      f.mesh.scale.setScalar(Math.max(0.02, scale * f.maxScale));
      f.mesh.rotation.z += f.spinZ * dt;
      f.mat.opacity = Math.max(0, (1 - t) * (1 - t * 0.4));
    }
  }

  private updateFallenMarkers(dt: number): void {
    for (let i = 0; i < this.fallenMarkers.length; i++) {
      const m = this.fallenMarkers[i];
      if (!m.active) continue;

      m.age += dt;
      if (m.age >= m.duration) {
        m.active = false;
        m.group.visible = false;
        continue;
      }

      if (m.age < 0.26) {
        // Quick tumble & bounce settle onto battlefield grass
        const dropT = m.age / 0.26;
        const bounce = dropT < 0.7 ? 1 - Math.pow(dropT / 0.7, 2) : Math.sin(((dropT - 0.7) / 0.3) * Math.PI) * 0.16;
        m.group.position.y = m.baseY + m.dropHeight * bounce;
        m.group.rotation.x = m.tiltX + (1 - dropT) * 1.1;
      } else {
        m.group.rotation.x = m.tiltX;
        const fadeStart = m.duration - 1.25;
        if (m.age > fadeStart) {
          const fadeT = (m.age - fadeStart) / 1.25;
          const alpha = Math.max(0, 1 - fadeT);
          m.faceMat.opacity = alpha;
          m.rimMat.opacity = alpha;
          m.bladeMat.opacity = alpha;
          m.group.position.y = m.baseY - fadeT * 0.06;
        } else {
          m.group.position.y = m.baseY;
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    let visibleCount = 0;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }

      const t = p.age / p.maxAge;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vz *= damp;
      p.vy = p.vy * damp - p.gravity * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      const s = Math.max(0.01, p.size + (p.endSize - p.size) * t);
      this.dummy.position.set(p.x, p.y, p.z);
      if (p.stretchY > 1.2) {
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(s * 0.55, s * p.stretchY, s * 0.55);
      } else {
        this.dummy.rotation.set(p.rx, p.ry, p.rz);
        this.dummy.scale.set(s, s, s);
      }
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(visibleCount, this.dummy.matrix);

      this.tmpColor.setRGB(
        p.r1 + (p.r2 - p.r1) * t,
        p.g1 + (p.g2 - p.g1) * t,
        p.b1 + (p.b2 - p.b1) * t,
      );
      this.particleMesh.setColorAt(visibleCount, this.tmpColor);
      visibleCount++;
    }

    this.particleMesh.count = visibleCount;
    if (visibleCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateShockwaves(dt: number): void {
    for (let i = 0; i < this.shockwaves.length; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;

      s.age += dt;
      if (s.age < 0) continue;
      if (s.age >= s.duration) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }

      s.mesh.visible = true;
      const t = s.age / s.duration;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const radius = s.startRadius + (s.endRadius - s.startRadius) * easeOut;
      s.mesh.scale.setScalar(radius);
      s.mat.opacity = (1 - t) * (1 - t) * 0.88;
    }
  }

  private updateMushrooms(dt: number): void {
    for (let i = this.mushrooms.length - 1; i >= 0; i--) {
      const m = this.mushrooms[i];
      m.age += dt;
      if (m.age >= m.duration) {
        this.removeMushroom(i);
        continue;
      }

      const t = m.age / m.duration;
      const riseEase = 1 - Math.pow(1 - Math.min(1, t * 2.5), 3);
      // Heroic compact proportions: stem peaks ~9.5-10.8, lush cap crown peaks ~11.5-13.5
      const stemHeight = (2.2 + riseEase * 7.5) * m.scale;
      const stemRad = (0.58 + riseEase * 0.42) * m.scale;

      m.stem.scale.set(stemRad, stemHeight, stemRad);
      const collarScale = (0.75 + riseEase * 0.72) * m.scale;
      m.baseCollar.scale.set(collarScale, collarScale * 0.72, collarScale);
      m.baseCollar.rotation.y -= dt * 0.35;

      m.capTorus.position.y = stemHeight - 0.35 * m.scale;
      m.capDome.position.y = stemHeight + 0.72 * m.scale;

      const capExpand = (0.48 + riseEase * 0.92 + t * 0.24) * m.scale;
      m.capTorus.scale.set(capExpand, capExpand * 0.78, capExpand);
      m.capDome.scale.set(capExpand * 1.15, capExpand * 0.56, capExpand * 1.15);
      m.capTorus.rotation.y += dt * 0.48;
      m.capDome.rotation.y -= dt * 0.26;

      // Wilson condensation collar sliding up stem
      const wilsonT = Math.min(1, t * 1.85);
      m.wilsonRing.position.y = stemHeight * (0.46 + wilsonT * 0.16);
      m.wilsonRing.scale.setScalar((0.55 + wilsonT * 1.05) * m.scale);
      m.wilsonMat.opacity = Math.max(0, (1 - wilsonT) * 0.74);

      // Initial white-hot flash sphere (crisp burst fading swiftly)
      const flashT = Math.min(1, m.age / 0.55);
      const flashScale = (1.1 + flashT * 4.4) * m.scale;
      m.flashCore.scale.setScalar(flashScale);
      m.flashMat.opacity = Math.max(0, (1 - flashT) * (1 - flashT) * 0.92);
      m.flashCore.visible = flashT < 1;

      // Transition incandescent fireball -> smoldering volcanic ash
      const coolT = Math.min(1, t * 1.55);
      m.capMat.color.setRGB(1.0 - coolT * 0.56, 0.76 - coolT * 0.46, 0.38 - coolT * 0.1);
      m.capMat.emissiveIntensity = Math.max(0.1, (1 - coolT) * 2.2);
      m.stemMat.color.setRGB(0.96 - coolT * 0.52, 0.6 - coolT * 0.32, 0.26 + coolT * 0.05);
      m.stemMat.emissiveIntensity = Math.max(0.06, (1 - coolT) * 1.65);

      // Smooth dissipation during final 35% of life
      const fade = t > 0.62 ? Math.max(0, 1 - (t - 0.62) / 0.38) : 1.0;
      m.stemMat.opacity = fade * 0.92;
      m.capMat.opacity = fade * 0.96;

      // Flash point light decay
      m.light.intensity = Math.max(0, 115 * Math.pow(1 - Math.min(1, m.age / 2.4), 2.2));
      m.light.position.y = stemHeight * 0.7;

      // Billowing live embers & smoke around cap rim
      m.particleAccum += dt;
      if (m.particleAccum >= 0.08 && t < 0.75) {
        m.particleAccum = 0;
        const ang = Math.random() * Math.PI * 2;
        const rCap = 2.8 * capExpand;
        this.emitParticle(
          m.wx + Math.cos(ang) * rCap,
          m.wy + stemHeight + (Math.random() - 0.5) * 1.6,
          m.wz + Math.sin(ang) * rCap,
          Math.cos(ang) * 2.0,
          1.3 + Math.random() * 2.0,
          Math.sin(ang) * 2.0,
          -0.55,
          0.95,
          0.52 * m.scale,
          0.95 * m.scale,
          1.15,
          coolT < 0.5 ? 0xff922b : 0x6b7280,
          0x1f2937,
        );
      }
    }
  }

  private updateLightnings(dt: number): void {
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      const l = this.lightnings[i];
      l.age += dt;
      if (l.age >= l.duration) {
        this.removeLightning(i);
        continue;
      }

      const t = l.age / l.duration;
      // Sharp electric flicker
      const flicker = t < 0.35 ? (Math.sin(l.age * 95) > -0.35 ? 1.0 : 0.45) : 1 - (t - 0.35) / 0.65;
      l.coreMat.opacity = Math.max(0, flicker);
      l.glowMat.opacity = Math.max(0, flicker * 0.55);
      l.light.intensity = Math.max(0, 95 * (1 - t) * flicker);
    }
  }

  private updateWeatherVisuals(dt: number, elapsedTime: number, weather: ActiveWeather[]): void {
    this.seenIds.clear();

    for (let i = 0; i < weather.length; i++) {
      const w = weather[i];
      this.seenIds.add(w.id);

      const wx = w.x - this.world.width * 0.5 + 0.5;
      const wz = w.z - this.world.height * 0.5 + 0.5;
      const groundY = this.world.getInterpolatedY(
        clamp(w.x, 0, this.world.width - 1),
        clamp(w.z, 0, this.world.height - 1),
      );

      if (w.kind === 'rain_cloud') {
        let vis = this.clouds.get(w.id);
        if (!vis) {
          vis = this.createCloudVisual();
          this.clouds.set(w.id, vis);
          this.root.add(vis.group);
        }
        vis.age += dt;

        const fadeIn = Math.min(1, vis.age / 0.85);
        const fadeOut = Math.min(1, w.ttl / 1.8);
        const s = (w.radius / 5.2) * Math.min(fadeIn, fadeOut);
        const cloudY = Math.max(15.5, groundY + 12.2) + Math.sin(elapsedTime * 1.4 + w.id) * 0.45;

        vis.group.position.set(wx, cloudY, wz);
        vis.group.scale.setScalar(Math.max(0.01, s));

        // Falling blue rain streaks beneath cloud
        vis.rainAccum += dt;
        if (vis.rainAccum >= 0.032) {
          vis.rainAccum = 0;
          const drops = 3;
          for (let d = 0; d < drops; d++) {
            const ang = Math.random() * Math.PI * 2;
            const dist = Math.sqrt(Math.random()) * w.radius * 0.85;
            const dx = wx + Math.cos(ang) * dist;
            const dz = wz + Math.sin(ang) * dist;
            const fallDist = Math.max(4, cloudY - groundY - 0.8);
            const vy = -(18 + Math.random() * 5);
            const maxAge = fallDist / Math.abs(vy);
            this.emitParticle(
              dx,
              cloudY - 1.1,
              dz,
              w.vx * 0.15,
              vy,
              w.vz * 0.15,
              0,
              1.0,
              0.12,
              0.12,
              maxAge,
              0xbae6fd,
              0x38bdf8,
              7.5,
            );
          }
        }
      } else {
        // Tornado funnel
        let vis = this.tornadoes.get(w.id);
        if (!vis) {
          vis = this.createTornadoVisual();
          this.tornadoes.set(w.id, vis);
          this.root.add(vis.group);
        }
        vis.age += dt;

        const fadeIn = Math.min(1, vis.age / 0.7);
        const fadeOut = Math.min(1, w.ttl / 1.6);
        const s = Math.min(fadeIn, fadeOut);
        vis.group.position.set(wx, groundY, wz);
        vis.group.scale.setScalar(Math.max(0.01, s));

        // Spin & snake each funnel tier
        for (let tIdx = 0; tIdx < vis.tiers.length; tIdx++) {
          const tier = vis.tiers[tIdx];
          const frac = tIdx / (vis.tiers.length - 1);
          const sway = Math.sin(elapsedTime * 5.2 - frac * 3.8 + w.id) * (0.25 + frac * 1.15);
          const swayZ = Math.cos(elapsedTime * 4.4 - frac * 3.2 + w.id) * (0.25 + frac * 1.15);
          tier.position.set(sway, 0.9 + tIdx * 1.72, swayZ);
          tier.rotation.y = elapsedTime * (9.5 - frac * 3.5) + tIdx * 0.9;
        }

        // Orbiting lifted debris cubes
        for (let dIdx = 0; dIdx < vis.debris.length; dIdx++) {
          const cube = vis.debris[dIdx];
          const hFrac = ((elapsedTime * 0.45 + dIdx / vis.debris.length) % 1);
          const ang = elapsedTime * 7.5 + dIdx * 2.1;
          const rOrbit = 1.0 + hFrac * 4.4;
          cube.position.set(Math.cos(ang) * rOrbit, 0.8 + hFrac * 13.5, Math.sin(ang) * rOrbit);
          cube.rotation.x += dt * 7;
          cube.rotation.y += dt * 9;
        }

        // Dust particle swirl at funnel base
        vis.dustAccum += dt;
        if (vis.dustAccum >= 0.06) {
          vis.dustAccum = 0;
          const ang = Math.random() * Math.PI * 2;
          const r = 0.8 + Math.random() * 1.8;
          this.emitParticle(
            wx + Math.cos(ang) * r,
            groundY + 0.4,
            wz + Math.sin(ang) * r,
            -Math.sin(ang) * 4.5,
            3.5 + Math.random() * 3.0,
            Math.cos(ang) * 4.5,
            -0.5,
            0.96,
            0.35,
            0.6,
            0.85,
            0xd6d3d1,
            0x78716c,
          );
        }
      }
    }

    // Prune expired clouds & tornadoes
    for (const [id, vis] of this.clouds) {
      if (!this.seenIds.has(id)) {
        this.root.remove(vis.group);
        this.clouds.delete(id);
      }
    }
    for (const [id, vis] of this.tornadoes) {
      if (!this.seenIds.has(id)) {
        this.root.remove(vis.group);
        this.tornadoes.delete(id);
      }
    }
  }

  private createCloudVisual(): CloudVisual {
    const group = new THREE.Group();
    // Layered stylized voxel puffs: crisp white tops + moody slate rain-belly
    const puffs: [number, number, number, number, number, number, boolean][] = [
      [0, 0.55, 0, 4.8, 1.5, 3.6, true],
      [-2.1, 0.25, 0.7, 3.2, 1.3, 2.8, true],
      [2.2, 0.3, -0.5, 3.4, 1.3, 2.8, true],
      [0.4, 1.15, -0.2, 3.4, 1.25, 2.6, true],
      [-1.3, 0.95, -0.8, 2.5, 1.1, 2.2, true],
      [1.4, 0.85, 0.9, 2.6, 1.05, 2.3, true],
      // Underside rain-belly
      [0, -0.35, 0, 5.2, 0.85, 4.0, false],
      [-2.2, -0.45, 0.5, 3.0, 0.75, 2.6, false],
      [2.1, -0.45, -0.4, 3.1, 0.75, 2.7, false],
    ];

    for (let i = 0; i < puffs.length; i++) {
      const [px, py, pz, sx, sy, sz, isTop] = puffs[i];
      const mesh = new THREE.Mesh(this.boxGeo, isTop ? this.cloudTopMat : this.cloudBottomMat);
      mesh.position.set(px, py, pz);
      mesh.scale.set(sx, sy, sz);
      group.add(mesh);
    }

    return { group, age: 0, rainAccum: 0 };
  }

  private createTornadoVisual(): TornadoVisual {
    const group = new THREE.Group();
    const tiers: THREE.Mesh[] = [];
    const tierCount = 9;

    for (let i = 0; i < tierCount; i++) {
      const frac = i / (tierCount - 1);
      const radius = 0.55 + Math.pow(frac, 1.35) * 4.2;
      const tier = new THREE.Mesh(this.tornadoTierGeo, this.tornadoMat);
      tier.scale.set(radius, 1, radius);
      tier.position.y = 0.9 + i * 1.72;
      group.add(tier);
      tiers.push(tier);
    }

    const debris: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const cube = new THREE.Mesh(this.boxGeo, this.debrisMat);
      const sz = 0.22 + (i % 3) * 0.1;
      cube.scale.setScalar(sz);
      group.add(cube);
      debris.push(cube);
    }

    return { group, tiers, debris, age: 0, dustAccum: 0 };
  }

  private updateProjectiles(
    dt: number,
    elapsedTime: number,
    simProjectiles: ActiveProjectile[],
    godProjectiles: ActiveProjectile[],
  ): void {
    let arrowCount = 0;
    this.seenIds.clear();

    const processList = (list: ActiveProjectile[]) => {
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.alive) continue;

        const wx = p.x - this.world.width * 0.5 + 0.5;
        const wz = p.z - this.world.height * 0.5 + 0.5;
        const wy = p.y;

        // Compute tangent flight direction for clean 3D orientation
        const vx = p.tx - p.sx;
        const vz = p.tz - p.sz;
        const vy = (p.ty - p.sy) + Math.cos(p.progress * Math.PI) * Math.PI * p.arcHeight;
        this.tmpVecA.set(vx, vy, vz);
        if (this.tmpVecA.lengthSq() < 0.0001) {
          this.tmpVecA.set(0, -1, 0);
        } else {
          this.tmpVecA.normalize();
        }

        if (p.kind === 'arrow') {
          if (arrowCount < MAX_ARROWS) {
            this.dummy.position.set(wx, wy, wz);
            this.tmpQuat.setFromUnitVectors(this.fwdVec, this.tmpVecA);
            this.dummy.quaternion.copy(this.tmpQuat);
            this.dummy.scale.setScalar(1);
            this.dummy.updateMatrix();

            this.arrowShaftMesh.setMatrixAt(arrowCount, this.dummy.matrix);
            this.arrowHeadMesh.setMatrixAt(arrowCount, this.dummy.matrix);
            this.arrowFletchMesh.setMatrixAt(arrowCount, this.dummy.matrix);
            this.arrowTrailMesh.setMatrixAt(arrowCount, this.dummy.matrix);

            // Vivid kingdom-colored feathered fletching + soft glowing flight trail
            this.tmpColor.set(p.color || '#fef08a');
            this.arrowFletchMesh.setColorAt(arrowCount, this.tmpColor);
            this.tmpColor.lerp(this.warmWhiteColor, 0.55);
            this.arrowTrailMesh.setColorAt(arrowCount, this.tmpColor);

            arrowCount++;
          }
          continue;
        }

        this.seenIds.add(p.id);
        let vis = this.specialProjectiles.get(p.id);
        if (!vis) {
          vis = this.createSpecialProjectileVisual(p.kind);
          this.specialProjectiles.set(p.id, vis);
          this.root.add(vis.group);
        }

        vis.group.position.set(wx, wy, wz);
        if (p.kind === 'meteor') {
          vis.group.rotation.x += dt * 4.2;
          vis.group.rotation.z += dt * 3.1;
          if (vis.halo) {
            const pulse = 1.25 + Math.sin(elapsedTime * 28) * 0.14;
            vis.halo.scale.setScalar(pulse);
          }
        } else if (p.kind === 'fireball') {
          vis.group.rotation.y += dt * 6;
          if (Math.random() < 0.65) {
            this.emitParticle(
              wx,
              wy,
              wz,
              (Math.random() - 0.5) * 1.2,
              0.6 + Math.random() * 1.2,
              (Math.random() - 0.5) * 1.2,
              0,
              0.94,
              0.22,
              0.03,
              0.28,
              0xfff08a,
              0xff4500,
            );
          }
        } else {
          // Orient bomb / nuke nose along velocity vector
          this.tmpQuat.setFromUnitVectors(this.upVec, this.tmpVecA);
          vis.group.quaternion.copy(this.tmpQuat);
        }
      }
    };

    processList(simProjectiles);
    processList(godProjectiles);

    this.arrowShaftMesh.count = arrowCount;
    this.arrowHeadMesh.count = arrowCount;
    this.arrowFletchMesh.count = arrowCount;
    this.arrowTrailMesh.count = arrowCount;
    if (arrowCount > 0) {
      this.arrowShaftMesh.instanceMatrix.needsUpdate = true;
      this.arrowHeadMesh.instanceMatrix.needsUpdate = true;
      this.arrowFletchMesh.instanceMatrix.needsUpdate = true;
      this.arrowTrailMesh.instanceMatrix.needsUpdate = true;
      if (this.arrowFletchMesh.instanceColor) {
        this.arrowFletchMesh.instanceColor.needsUpdate = true;
      }
      if (this.arrowTrailMesh.instanceColor) {
        this.arrowTrailMesh.instanceColor.needsUpdate = true;
      }
    }

    // Remove landed projectiles
    for (const [id, vis] of this.specialProjectiles) {
      if (!this.seenIds.has(id)) {
        this.disposeProjectileVisual(vis);
        this.specialProjectiles.delete(id);
      }
    }
  }

  private createSpecialProjectileVisual(kind: 'fireball' | 'meteor' | 'bomb' | 'nuke'): SpecialProjectileVisual {
    const group = new THREE.Group();
    let halo: THREE.Mesh | undefined;

    if (kind === 'fireball') {
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff3a8 });
      const core = new THREE.Mesh(this.sphereGeo, coreMat);
      core.scale.setScalar(0.32);

      const glowMat = new THREE.MeshBasicMaterial({
        color: 0xff5a1f,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      halo = new THREE.Mesh(this.sphereGeo, glowMat);
      halo.scale.setScalar(0.56);
      group.add(core, halo);
    } else if (kind === 'meteor') {
      const rockMat = new THREE.MeshStandardMaterial({
        color: 0x451a03,
        emissive: 0xff4500,
        emissiveIntensity: 1.5,
        roughness: 0.85,
      });
      const rock = new THREE.Mesh(this.meteorGeo, rockMat);
      rock.scale.setScalar(1.35);

      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xff8c00,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      halo = new THREE.Mesh(this.sphereGeo, haloMat);
      halo.scale.setScalar(1.65);

      const glowLight = new THREE.PointLight(0xff6b00, 26, 22, 1.5);
      group.add(rock, halo, glowLight);
    } else if (kind === 'bomb') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });
      const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

      const body = new THREE.Mesh(this.bombBodyGeo, bodyMat);
      const band = new THREE.Mesh(this.bombBodyGeo, bandMat);
      band.scale.set(1.06, 0.25, 1.06);
      const spark = new THREE.Mesh(this.boxGeo, sparkMat);
      spark.scale.setScalar(0.24);
      spark.position.y = -0.52;
      group.add(body, band, spark);
    } else {
      // Tsar Bomba warhead
      const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.35 });
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.5,
        roughness: 0.4,
      });
      const noseMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });

      const hull = new THREE.Mesh(this.nukeBodyGeo, hullMat);
      const stripe = new THREE.Mesh(this.nukeBodyGeo, stripeMat);
      stripe.scale.set(1.05, 0.22, 1.05);
      stripe.position.y = 0.2;

      const nose = new THREE.Mesh(this.nukeNoseGeo, noseMat);
      nose.position.y = 1.05;

      const finA = new THREE.Mesh(this.boxGeo, noseMat);
      finA.scale.set(1.35, 0.55, 0.1);
      finA.position.y = -0.62;
      const finB = new THREE.Mesh(this.boxGeo, noseMat);
      finB.scale.set(0.1, 0.55, 1.35);
      finB.position.y = -0.62;

      group.add(hull, stripe, nose, finA, finB);
    }

    return { group, kind, halo };
  }

  private disposeProjectileVisual(vis: SpecialProjectileVisual): void {
    this.root.remove(vis.group);
    vis.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  private updateMagnetVisual(
    elapsedTime: number,
    magnet: { active: boolean; gx: number; gz: number; unitIds: number[] },
  ): void {
    if (!magnet.active) {
      this.magnetGroup.visible = false;
      return;
    }

    this.magnetGroup.visible = true;
    const wx = magnet.gx - this.world.width * 0.5 + 0.5;
    const wz = magnet.gz - this.world.height * 0.5 + 0.5;
    const wy = this.world.getInterpolatedY(
      clamp(magnet.gx, 0, this.world.width - 1),
      clamp(magnet.gz, 0, this.world.height - 1),
    );

    this.magnetGroup.position.set(wx, wy, wz);
    const pulse = 1.0 + Math.sin(elapsedTime * 8.5) * 0.14;
    const countBoost = 1 + Math.min(0.65, magnet.unitIds.length * 0.025);

    this.magnetCore.scale.setScalar(0.68 * pulse * countBoost);
    this.magnetCore.rotation.y = elapsedTime * 3.0;
    this.magnetCore.rotation.x = elapsedTime * 2.1;

    this.magnetRingA.rotation.x = Math.PI * 0.35 + Math.sin(elapsedTime * 2.5) * 0.25;
    this.magnetRingA.rotation.y = elapsedTime * 3.8;
    this.magnetRingA.scale.setScalar(pulse * countBoost);

    this.magnetRingB.rotation.x = -Math.PI * 0.4 + Math.cos(elapsedTime * 3.1) * 0.25;
    this.magnetRingB.rotation.z = -elapsedTime * 4.6;
    this.magnetRingB.scale.setScalar(0.76 * pulse * countBoost);

    this.magnetGroundRing.scale.setScalar(2.3 * pulse);
  }

  private updateWorldFlames(dt: number, elapsedTime: number): void {
    const fire = this.world.fire;
    const width = this.world.width;
    const height = this.world.height;
    const total = width * height;
    const halfW = width * 0.5 - 0.5;
    const halfH = height * 0.5 - 0.5;

    this.fireSparkAccum += dt;
    const emitEmbers = this.fireSparkAccum >= 0.14;
    if (emitEmbers) this.fireSparkAccum = 0;

    let count = 0;
    let embersEmitted = 0;

    for (let idx = 0; idx < total && count < MAX_FLAMES; idx++) {
      const intensity = fire[idx];
      if (intensity <= 0.05) continue;

      const gz = Math.floor(idx / width);
      const gx = idx - gz * width;

      // Deterministic per-tile variation hashes
      const hInt = ((idx * 2654435761) ^ (gx * 374761393) ^ (gz * 668265263)) >>> 0;
      const h1 = (hInt & 0xff) / 255;
      const h2 = ((hInt >>> 8) & 0xff) / 255;
      const h3 = ((hInt >>> 16) & 0xff) / 255;

      // Thin dense interior fire carpets slightly so craters, lava & ash remain readable underneath
      if (
        gx > 0 &&
        gx < width - 1 &&
        gz > 0 &&
        gz < height - 1 &&
        fire[idx - 1] > 0.15 &&
        fire[idx + 1] > 0.15 &&
        fire[idx - width] > 0.15 &&
        fire[idx + width] > 0.15 &&
        h1 < 0.38
      ) {
        continue;
      }

      const wx = gx - halfW + (h1 - 0.5) * 0.42;
      const wz = gz - halfH + (h3 - 0.5) * 0.42;
      const wy = this.world.getSurfaceY(gx, gz);

      const speed = 9.5 + h2 * 5.0;
      const phase = elapsedTime * speed + idx * 1.73;
      const flicker = 0.7 + Math.sin(phase) * 0.22 + Math.cos(phase * 1.7) * 0.14;
      const heightVar = 0.52 + h2 * 0.78;
      const widthVar = 0.62 + h3 * 0.54;
      const scaleXZ = (0.58 + intensity * 0.44) * widthVar * (0.9 + Math.sin(phase * 1.3) * 0.12);
      const scaleY = (0.48 + intensity * 0.82) * heightVar * flicker;

      const leanX = (h1 - 0.5) * 0.24 + Math.sin(phase) * 0.14;
      const leanZ = (h3 - 0.5) * 0.24 + Math.cos(phase * 0.9) * 0.14;

      this.dummy.position.set(wx + Math.sin(phase * 0.8) * 0.06, wy, wz + Math.cos(phase * 0.9) * 0.06);
      this.dummy.rotation.set(leanX, elapsedTime * 2.1 + idx, leanZ);
      this.dummy.scale.set(scaleXZ, scaleY, scaleXZ);
      this.dummy.updateMatrix();
      this.outerFlameMesh.setMatrixAt(count, this.dummy.matrix);

      // Luminous bright yellow-white inner core visible through translucent outer flame
      this.dummy.scale.set(scaleXZ * 0.82, scaleY * 0.88, scaleXZ * 0.82);
      this.dummy.rotation.set(leanX * 0.75, -elapsedTime * 3.0 + idx, leanZ * 0.75);
      this.dummy.updateMatrix();
      this.innerFlameMesh.setMatrixAt(count, this.dummy.matrix);

      count++;

      // Occasional rising ember & dark smoke plume from burning tiles
      if (emitEmbers && embersEmitted < 4 && Math.random() < 0.04) {
        embersEmitted++;
        this.emitParticle(
          wx + (Math.random() - 0.5) * 0.4,
          wy + 0.85,
          wz + (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.9,
          2.1 + Math.random() * 2.0,
          (Math.random() - 0.5) * 0.9,
          -0.6,
          0.96,
          0.16,
          0.03,
          0.7 + Math.random() * 0.5,
          0xffdd55,
          0x4b5563,
        );
      }
    }

    this.outerFlameMesh.count = count;
    this.innerFlameMesh.count = count;
    if (count > 0) {
      this.outerFlameMesh.instanceMatrix.needsUpdate = true;
      this.innerFlameMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // =========================================================================
  // CLEANUP
  // =========================================================================

  dispose(): void {
    this.clearTransientEffects();

    this.scene.remove(this.root);

    // Dispose shared geometries
    this.boxGeo.dispose();
    this.ringGeo.dispose();
    this.cylinderGeo.dispose();
    this.arrowShaftGeo.dispose();
    this.arrowHeadGeo.dispose();
    this.arrowFletchGeo.dispose();
    this.arrowTrailGeo.dispose();
    this.slashArcGeo.dispose();
    this.clashStarGeo.dispose();
    this.speedWispGeo.dispose();
    this.fallenShieldFaceGeo.dispose();
    this.fallenShieldRimGeo.dispose();
    this.fallenBladeGeo.dispose();
    this.outerFlameGeo.dispose();
    this.innerFlameGeo.dispose();
    this.mushroomStemGeo.dispose();
    this.mushroomBaseGeo.dispose();
    this.mushroomTorusGeo.dispose();
    this.mushroomDomeGeo.dispose();
    this.wilsonGeo.dispose();
    this.sphereGeo.dispose();
    this.meteorGeo.dispose();
    this.bombBodyGeo.dispose();
    this.nukeBodyGeo.dispose();
    this.nukeNoseGeo.dispose();
    this.tornadoTierGeo.dispose();
    this.magnetRingGeo.dispose();
    this.magnetBeamGeo.dispose();

    // Dispose persistent materials
    this.particleMat.dispose();
    this.cloudTopMat.dispose();
    this.cloudBottomMat.dispose();
    this.tornadoMat.dispose();
    this.debrisMat.dispose();
    this.arrowShaftMat.dispose();
    this.arrowHeadMat.dispose();
    this.arrowFletchMat.dispose();
    this.arrowTrailMat.dispose();
    this.speedWispMat.dispose();
    this.outerFlameMat.dispose();
    this.innerFlameMat.dispose();

    for (let i = 0; i < this.shockwaves.length; i++) {
      this.shockwaves[i].mat.dispose();
    }
    for (let i = 0; i < this.slashes.length; i++) {
      this.slashes[i].mat.dispose();
    }
    for (let i = 0; i < this.clashFlashes.length; i++) {
      this.clashFlashes[i].mat.dispose();
    }
    for (let i = 0; i < this.fallenMarkers.length; i++) {
      this.fallenMarkers[i].faceMat.dispose();
      this.fallenMarkers[i].rimMat.dispose();
      this.fallenMarkers[i].bladeMat.dispose();
    }
    for (let i = 0; i < this.magnetMaterials.length; i++) {
      this.magnetMaterials[i].dispose();
    }
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Curved tapered glowing 3D sword-slash crescent centered around local +Z. */
function createSlashArcGeometry(): THREE.BufferGeometry {
  const segments = 18;
  const startAng = -1.16;
  const endAng = 1.16;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const ang = startAng + (endAng - startAng) * u;
    const profile = Math.pow(Math.sin(u * Math.PI), 0.72);
    const rOut = 0.66 + 0.08 * profile;
    const rIn = rOut - (0.03 + 0.25 * profile);
    const yOut = (u - 0.5) * 0.14;
    const yIn = yOut * 0.55;
    const sinA = Math.sin(ang);
    const cosA = Math.cos(ang);

    // Outer razor edge (blazing bright white-hot)
    positions.push(sinA * rOut, yOut, cosA * rOut);
    colors.push(1.0, 1.0, 1.0);

    // Inner trailing wake (softer glow)
    positions.push(sinA * rIn, yIn, cosA * rIn);
    colors.push(0.45, 0.45, 0.45);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 3D 6-pointed crossed metallic starburst flash for sword-on-sword clashes. */
function createClashStarGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const pushSpikeAxis = (axis: 0 | 1 | 2, len: number, w: number) => {
    const p = (x: number, y: number, z: number): [number, number, number] => {
      if (axis === 0) return [x, y, z];
      if (axis === 1) return [y, x, z];
      return [z, y, x];
    };
    const tipPos = p(len, 0, 0);
    const tipNeg = p(-len, 0, 0);
    const ring: [number, number, number][] = [
      p(0, w, 0),
      p(0, 0, w),
      p(0, -w, 0),
      p(0, 0, -w),
    ];
    for (let i = 0; i < 4; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % 4];
      positions.push(...tipPos, ...a, ...b);
      positions.push(...tipNeg, ...b, ...a);
    }
  };

  pushSpikeAxis(0, 0.34, 0.048);
  pushSpikeAxis(1, 0.34, 0.048);
  pushSpikeAxis(2, 0.28, 0.045);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Crossed X-shaped feathered arrow fletching vanes at the tail (-Z). */
function createArrowFletchGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const zTail = -0.4;
  const zFront = -0.17;
  const wTail = 0.098;
  const wFront = 0.018;

  const addVanePlane = (angleRad: number) => {
    const c = Math.cos(angleRad);
    const s = Math.sin(angleRad);
    const x1 = -c * wTail;
    const y1 = -s * wTail;
    const x2 = c * wTail;
    const y2 = s * wTail;
    const x3 = -c * wFront;
    const y3 = -s * wFront;
    const x4 = c * wFront;
    const y4 = s * wFront;

    positions.push(
      x1, y1, zTail,
      x2, y2, zTail,
      x4, y4, zFront,
      x1, y1, zTail,
      x4, y4, zFront,
      x3, y3, zFront,
    );
  };

  addVanePlane(Math.PI * 0.25);
  addVanePlane(-Math.PI * 0.25);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Crossed translucent wind/flight trail ribbon trailing behind flying arrows (-Z). */
function createArrowTrailGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const zHead = -0.34;
  const zTail = -1.78;
  const wHead = 0.068;
  const wTail = 0.008;

  const addRibbon = (vertical: boolean) => {
    const h0 = vertical ? [0, wHead] : [wHead, 0];
    const h1 = vertical ? [0, -wHead] : [-wHead, 0];
    const t0 = vertical ? [0, wTail] : [wTail, 0];
    const t1 = vertical ? [0, -wTail] : [-wTail, 0];

    positions.push(
      h0[0], h0[1], zHead,
      h1[0], h1[1], zHead,
      t1[0], t1[1], zTail,
      h0[0], h0[1], zHead,
      t1[0], t1[1], zTail,
      t0[0], t0[1], zTail,
    );
    colors.push(
      1, 1, 1,
      1, 1, 1,
      0, 0, 0,
      1, 1, 1,
      0, 0, 0,
      0, 0, 0,
    );
  };

  addRibbon(false);
  addRibbon(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/** Crossed tapered aerodynamic speed wisp streak for ultra_fast blitzing warriors. */
function createSpeedWispGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const halfLen = 0.56;
  const wMid = 0.11;

  const addDiamondBlade = (vertical: boolean) => {
    const pMidA = vertical ? [0, wMid, 0] : [wMid, 0, 0];
    const pMidB = vertical ? [0, -wMid, 0] : [-wMid, 0, 0];
    const tipFront = [0, 0, halfLen];
    const tipBack = [0, 0, -halfLen];

    // Front half (bright center tapering to glowing front point)
    positions.push(
      pMidA[0], pMidA[1], pMidA[2],
      pMidB[0], pMidB[1], pMidB[2],
      tipFront[0], tipFront[1], tipFront[2],
    );
    colors.push(
      1, 1, 1,
      1, 1, 1,
      0.25, 0.25, 0.25,
    );

    // Back half (bright center tapering smoothly to transparent tail)
    positions.push(
      pMidB[0], pMidB[1], pMidB[2],
      pMidA[0], pMidA[1], pMidA[2],
      tipBack[0], tipBack[1], tipBack[2],
    );
    colors.push(
      1, 1, 1,
      1, 1, 1,
      0, 0, 0,
    );
  };

  addDiamondBlade(false);
  addDiamondBlade(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}
