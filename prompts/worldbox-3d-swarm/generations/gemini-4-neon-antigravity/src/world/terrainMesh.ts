import * as THREE from 'three';
import { BASE_SKIRT_Y, TILE_STYLES, waterWorldY } from '../config';
import { TileId } from '../types';
import { hash2D } from './noise';
import { WorldGrid, getTileRenderY } from './worldGrid';

export interface TerrainRaycastHit {
  gx: number;
  gz: number;
  wx: number;
  wy: number;
  wz: number;
}

const LAND_AO = [1.0, 0.87, 0.75, 0.64];
const WATER_AO = [1.0, 0.93, 0.86, 0.8];
const LIP_OVERHANG = 0.048;

const LAVA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const LAVA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 p = vWorldPos.xz * 1.15;
    float t = uTime * 0.45;
    float n1 = vnoise(p + vec2(t, -t * 0.65));
    float n2 = vnoise(p * 2.3 - vec2(t * 0.8, t * 0.9));
    float crust = smoothstep(0.28, 0.78, n1 * 0.62 + n2 * 0.38);
    float pulse = 0.88 + 0.12 * sin(uTime * 2.6 + n1 * 6.2831);

    vec3 darkCrust = vec3(0.45, 0.06, 0.02);
    vec3 brightMagma = vec3(1.0, 0.36, 0.04);
    vec3 hotCore = vec3(1.0, 0.86, 0.25);

    vec3 col = mix(darkCrust, brightMagma, smoothstep(0.15, 0.62, crust));
    col = mix(col, hotCore, smoothstep(0.68, 0.96, crust) * pulse);
    gl_FragColor = vec4(col * (0.95 + 0.25 * pulse), 0.92);
  }
`;

function hasTurfLip(tile: TileId): boolean {
  return (
    tile === TileId.Grass ||
    tile === TileId.Forest ||
    tile === TileId.Enchanted ||
    tile === TileId.Savanna ||
    tile === TileId.Swamp ||
    tile === TileId.Snow ||
    tile === TileId.SnowPeak
  );
}

function isVegetatedSoilBiome(tile: TileId): boolean {
  return (
    tile === TileId.Grass ||
    tile === TileId.Forest ||
    tile === TileId.Enchanted ||
    tile === TileId.Savanna ||
    tile === TileId.Swamp
  );
}

function isAlpineRockBiome(tile: TileId): boolean {
  return (
    tile === TileId.Hills ||
    tile === TileId.Mountain ||
    tile === TileId.Snow ||
    tile === TileId.SnowPeak
  );
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export class TerrainMeshManager {
  private readonly scene: THREE.Scene;
  private grid: WorldGrid;
  private readonly group = new THREE.Group();
  private readonly lavaGroup = new THREE.Group();

  private readonly material: THREE.MeshStandardMaterial;
  private readonly lavaMaterial: THREE.ShaderMaterial;

  private chunkMeshes: (THREE.Mesh | null)[] = [];
  private lavaMeshes: (THREE.Mesh | null)[] = [];

  private readonly tmpTopColor = new THREE.Color();
  private readonly tmpSideColor = new THREE.Color();
  private readonly colStoneLight = new THREE.Color(0x848a96);
  private readonly colStoneMid = new THREE.Color(0x636976);
  private readonly colBedrockTop = new THREE.Color(0x434955);
  private readonly colBedrockBot = new THREE.Color(0x282c36);
  private readonly colSandstone = new THREE.Color(0xa68657);
  private readonly colBasalt = new THREE.Color(0x2b272c);
  private readonly tmpSkirtTop = new THREE.Color(0x313640);
  private readonly tmpSkirtBot = new THREE.Color(0x181c24);
  private readonly tmpFireColor = new THREE.Color(0xff5214);
  private readonly tmpRadColor = new THREE.Color(0x70ff1f);
  private readonly waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -waterWorldY());
  private readonly tmpWaterHit = new THREE.Vector3();

  constructor(scene: THREE.Scene, grid: WorldGrid) {
    this.scene = scene;
    this.grid = grid;

    this.group.name = 'TerrainChunks';
    this.lavaGroup.name = 'TerrainLavaOverlays';
    this.scene.add(this.group);
    this.scene.add(this.lavaGroup);

    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: false,
    });

    this.lavaMaterial = new THREE.ShaderMaterial({
      vertexShader: LAVA_VERTEX_SHADER,
      fragmentShader: LAVA_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.initChunkArrays();
    this.rebuildDirtyChunks();
  }

  private initChunkArrays(): void {
    this.clearMeshes();
    const total = this.grid.getChunkCountX() * this.grid.getChunkCountZ();
    this.chunkMeshes = new Array<THREE.Mesh | null>(total).fill(null);
    this.lavaMeshes = new Array<THREE.Mesh | null>(total).fill(null);
  }

  private clearMeshes(): void {
    for (let i = 0; i < this.chunkMeshes.length; i++) {
      const mesh = this.chunkMeshes[i];
      if (mesh) {
        this.group.remove(mesh);
        mesh.geometry.dispose();
        this.chunkMeshes[i] = null;
      }
      const lmesh = this.lavaMeshes[i];
      if (lmesh) {
        this.lavaGroup.remove(lmesh);
        lmesh.geometry.dispose();
        this.lavaMeshes[i] = null;
      }
    }
  }

  setGrid(grid: WorldGrid): void {
    this.grid = grid;
    this.initChunkArrays();
    this.grid.markAllDirty();
    this.rebuildDirtyChunks();
  }

  rebuildDirtyChunks(): void {
    if (this.grid.dirtyChunks.size === 0) return;

    const total = this.grid.getChunkCountX() * this.grid.getChunkCountZ();
    if (this.chunkMeshes.length !== total) {
      this.initChunkArrays();
    }

    for (const chunkIdx of this.grid.dirtyChunks) {
      if (chunkIdx < 0 || chunkIdx >= total) continue;
      this.rebuildChunk(chunkIdx);
    }
    this.grid.dirtyChunks.clear();
  }

  private getTileY(gx: number, gz: number): number {
    const idx = gz * this.grid.width + gx;
    return getTileRenderY(this.grid.tileTypes[idx] as TileId, this.grid.elevation[idx]);
  }

  private computeCornerAO(
    gx: number,
    gz: number,
    dx: number,
    dz: number,
    topY: number,
    isWater: boolean,
  ): number {
    const w = this.grid.width;
    const h = this.grid.height;

    const sx = gx + dx;
    const sz = gz + dz;

    const h1 = sx >= 0 && sx < w ? this.getTileY(sx, gz) : topY;
    const h2 = sz >= 0 && sz < h ? this.getTileY(gx, sz) : topY;
    const hd = sx >= 0 && sx < w && sz >= 0 && sz < h ? this.getTileY(sx, sz) : topY;

    const s1 = h1 > topY + 0.04 ? 1 : 0;
    const s2 = h2 > topY + 0.04 ? 1 : 0;
    const d = hd > topY + 0.04 ? 1 : 0;

    const occ = s1 && s2 ? 3 : s1 + s2 + d;
    let ao = isWater ? WATER_AO[occ] : LAND_AO[occ];

    // Extra subtle contact shadow when tucked beneath a towering multi-step cliff
    const maxDiff = Math.max(h1 - topY, h2 - topY, hd - topY);
    if (occ > 0 && maxDiff > 1.1) {
      ao = Math.max(0.54, ao - (isWater ? 0.025 : 0.055));
    }

    return ao;
  }

  private rebuildChunk(chunkIdx: number): void {
    const { cx, cz } = this.grid.getChunkCoords(chunkIdx);
    const cs = this.grid.chunkSize;
    const width = this.grid.width;
    const height = this.grid.height;
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const wyWater = waterWorldY();

    const startX = cx * cs;
    const startZ = cz * cs;
    const endX = Math.min(width, startX + cs);
    const endZ = Math.min(height, startZ + cs);

    const positions: number[] = [];
    const normals: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    let vertexCount = 0;

    const lavaPositions: number[] = [];
    const lavaIndices: number[] = [];
    let lavaVertexCount = 0;

    const pushSideQuad = (
      xA: number,
      zA: number,
      xB: number,
      zB: number,
      yTop: number,
      yBot: number,
      nx: number,
      ny: number,
      nz: number,
      rTop: number,
      gTop: number,
      bTop: number,
      rBot: number,
      gBot: number,
      bBot: number,
    ) => {
      positions.push(
        xA, yTop, zA,
        xA, yBot, zA,
        xB, yBot, zB,
        xB, yTop, zB,
      );
      normals.push(
        nx, ny, nz,
        nx, ny, nz,
        nx, ny, nz,
        nx, ny, nz,
      );
      colors.push(
        rTop, gTop, bTop,
        rBot, gBot, bBot,
        rBot, gBot, bBot,
        rTop, gTop, bTop,
      );
      indices.push(
        vertexCount, vertexCount + 1, vertexCount + 2,
        vertexCount, vertexCount + 2, vertexCount + 3,
      );
      vertexCount += 4;
    };

    // Shaded horizontal underside quad beneath overhanging turf/snow cap lips, facing (0, -1, 0)
    const pushUndersideQuad = (
      xAOut: number,
      zAOut: number,
      xBOut: number,
      zBOut: number,
      xAIn: number,
      zAIn: number,
      xBIn: number,
      zBIn: number,
      y: number,
      r: number,
      g: number,
      b: number,
    ) => {
      positions.push(
        xAOut, y, zAOut,
        xAIn, y, zAIn,
        xBIn, y, zBIn,
        xBOut, y, zBOut,
      );
      normals.push(
        0, -1, 0,
        0, -1, 0,
        0, -1, 0,
        0, -1, 0,
      );
      colors.push(
        r, g, b,
        r * 0.78, g * 0.78, b * 0.78,
        r * 0.78, g * 0.78, b * 0.78,
        r, g, b,
      );
      indices.push(
        vertexCount, vertexCount + 1, vertexCount + 2,
        vertexCount, vertexCount + 2, vertexCount + 3,
      );
      vertexCount += 4;
    };

    const stoneLightR = this.colStoneLight.r;
    const stoneLightG = this.colStoneLight.g;
    const stoneLightB = this.colStoneLight.b;
    const stoneMidR = this.colStoneMid.r;
    const stoneMidG = this.colStoneMid.g;
    const stoneMidB = this.colStoneMid.b;
    const bedrockTopR = this.colBedrockTop.r;
    const bedrockTopG = this.colBedrockTop.g;
    const bedrockTopB = this.colBedrockTop.b;
    const bedrockBotR = this.colBedrockBot.r;
    const bedrockBotG = this.colBedrockBot.g;
    const bedrockBotB = this.colBedrockBot.b;
    const sandStoneR = this.colSandstone.r;
    const sandStoneG = this.colSandstone.g;
    const sandStoneB = this.colSandstone.b;
    const basaltR = this.colBasalt.r;
    const basaltG = this.colBasalt.g;
    const basaltB = this.colBasalt.b;

    const skirtTopR = this.tmpSkirtTop.r;
    const skirtTopG = this.tmpSkirtTop.g;
    const skirtTopB = this.tmpSkirtTop.b;
    const skirtBotR = this.tmpSkirtBot.r;
    const skirtBotG = this.tmpSkirtBot.g;
    const skirtBotB = this.tmpSkirtBot.b;

    /**
     * Emits layered geological cliff strata from wallTop down to wallBot so tall mountains
     * & valleys show rich sculptural cross-sections (warm soil -> weathered stone -> dark bedrock).
     */
    const emitStratifiedWall = (
      xA: number,
      zA: number,
      xB: number,
      zB: number,
      nx: number,
      nz: number,
      topY: number,
      wallTop: number,
      wallBot: number,
      hasOverhangAbove: boolean,
      tile: TileId,
      sideR: number,
      sideG: number,
      sideB: number,
      stratumJitter: number,
      mineralTint: number,
    ) => {
      const totalWall = wallTop - wallBot;
      if (totalWall <= 0.002) return;

      const topShadow = hasOverhangAbove ? 0.78 : 0.98;
      const baseAO = totalWall > 0.75 ? 0.74 : 0.84;

      const emitSlice = (
        yHi: number,
        yLo: number,
        rHi: number,
        gHi: number,
        bHi: number,
        rLo: number,
        gLo: number,
        bLo: number,
      ) => {
        if (yHi <= yLo + 0.002) return;
        const hiMul = Math.abs(yHi - wallTop) < 0.005 ? topShadow : 1.0;
        const loMul = Math.abs(yLo - wallBot) < 0.005 ? baseAO : 0.92;
        pushSideQuad(
          xA, zA, xB, zB, yHi, yLo, nx, 0, nz,
          rHi * hiMul, gHi * hiMul, bHi * hiMul,
          rLo * loMul, gLo * loMul, bLo * loMul,
        );
      };

      if (isVegetatedSoilBiome(tile)) {
        // Band 1: Warm earthy soil -> Band 2: Weathered grey stone -> Band 3: Deep dark bedrock
        const soilCutoff = topY - (0.68 + stratumJitter);
        const stoneCutoff = topY - (2.25 + stratumJitter * 1.4);

        const b1Lo = Math.max(wallBot, Math.min(wallTop, soilCutoff));
        if (wallTop > b1Lo + 0.002) {
          emitSlice(wallTop, b1Lo, sideR, sideG, sideB, sideR * 0.88, sideG * 0.88, sideB * 0.88);
        }

        const b2Hi = Math.min(wallTop, soilCutoff);
        const b2Lo = Math.max(wallBot, Math.min(b2Hi, stoneCutoff));
        if (b2Hi > b2Lo + 0.002) {
          const sr = clamp01(stoneLightR * mineralTint);
          const sg = clamp01(stoneLightG * mineralTint);
          const sb = clamp01(stoneLightB * mineralTint);
          emitSlice(b2Hi, b2Lo, sr, sg, sb, stoneMidR * mineralTint, stoneMidG * mineralTint, stoneMidB * mineralTint);
        }

        const b3Hi = Math.min(wallTop, stoneCutoff);
        if (b3Hi > wallBot + 0.002) {
          emitSlice(b3Hi, wallBot, bedrockTopR, bedrockTopG, bedrockTopB, bedrockBotR, bedrockBotG, bedrockBotB);
        }
      } else if (isAlpineRockBiome(tile)) {
        // Band 1: Upper weathered alpine granite -> Band 2: Mid cliff slate -> Band 3: Dark mountain bedrock
        const upperCutoff = topY - (1.28 + stratumJitter);
        const midCutoff = topY - (2.95 + stratumJitter * 1.5);

        const b1Lo = Math.max(wallBot, Math.min(wallTop, upperCutoff));
        if (wallTop > b1Lo + 0.002) {
          const r1 = clamp01((sideR * 0.45 + stoneLightR * 0.55) * mineralTint);
          const g1 = clamp01((sideG * 0.45 + stoneLightG * 0.55) * mineralTint);
          const b1 = clamp01((sideB * 0.45 + stoneLightB * 0.55) * mineralTint);
          emitSlice(wallTop, b1Lo, r1 * 1.04, g1 * 1.04, b1 * 1.04, r1 * 0.88, g1 * 0.88, b1 * 0.88);
        }

        const b2Hi = Math.min(wallTop, upperCutoff);
        const b2Lo = Math.max(wallBot, Math.min(b2Hi, midCutoff));
        if (b2Hi > b2Lo + 0.002) {
          const r2 = clamp01(stoneMidR * (mineralTint * 0.96));
          const g2 = clamp01(stoneMidG * (mineralTint * 0.96));
          const b2 = clamp01(stoneMidB * (mineralTint * 0.96));
          emitSlice(b2Hi, b2Lo, r2 * 1.03, g2 * 1.03, b2 * 1.03, bedrockTopR * 1.05, bedrockTopG * 1.05, bedrockTopB * 1.05);
        }

        const b3Hi = Math.min(wallTop, midCutoff);
        if (b3Hi > wallBot + 0.002) {
          emitSlice(b3Hi, wallBot, bedrockTopR, bedrockTopG, bedrockTopB, bedrockBotR, bedrockBotG, bedrockBotB);
        }
      } else if (tile === TileId.Sand) {
        // Golden beach sand over warm stratified sandstone
        const sandCutoff = topY - (0.65 + stratumJitter * 0.5);
        const b1Lo = Math.max(wallBot, Math.min(wallTop, sandCutoff));
        if (wallTop > b1Lo + 0.002) {
          emitSlice(wallTop, b1Lo, sideR, sideG, sideB, sideR * 0.90, sideG * 0.90, sideB * 0.90);
        }
        const b2Hi = Math.min(wallTop, sandCutoff);
        if (b2Hi > wallBot + 0.002) {
          emitSlice(b2Hi, wallBot, sandStoneR, sandStoneG, sandStoneB, sandStoneR * 0.72, sandStoneG * 0.72, sandStoneB * 0.72);
        }
      } else if (tile === TileId.Lava || tile === TileId.Ash) {
        emitSlice(wallTop, wallBot, sideR, sideG, sideB, basaltR, basaltG, basaltB);
      } else {
        emitSlice(wallTop, wallBot, sideR, sideG, sideB, sideR * 0.86, sideG * 0.86, sideB * 0.86);
      }
    };

    const emitCliffOrSkirt = (
      xAIn: number,
      zAIn: number,
      xBIn: number,
      zBIn: number,
      xAOut: number,
      zAOut: number,
      xBOut: number,
      zBOut: number,
      nx: number,
      nz: number,
      topY: number,
      neighborGx: number,
      neighborGz: number,
      hasLipOut: boolean,
      tile: TileId,
      topR: number,
      topG: number,
      topB: number,
      sideR: number,
      sideG: number,
      sideB: number,
      stratumJitter: number,
      mineralTint: number,
    ) => {
      const inB = neighborGx >= 0 && neighborGx < width && neighborGz >= 0 && neighborGz < height;

      if (inB) {
        const neighborY = this.getTileY(neighborGx, neighborGz);
        const diff = topY - neighborY;
        if (diff <= 0.002) return;

        if (hasLipOut && diff > 0.28) {
          const lipHeight = Math.min(0.19, diff * 0.30);
          const lipY = topY - lipHeight;

          // Protruding sculptural turf / snow cap lip face
          pushSideQuad(
            xAOut, zAOut, xBOut, zBOut, topY, lipY, nx, 0, nz,
            topR * 0.96, topG * 0.96, topB * 0.96,
            topR * 0.80, topG * 0.80, topB * 0.80,
          );
          // Shaded underside bevel tucking back to the vertical cliff face
          pushUndersideQuad(
            xAOut, zAOut, xBOut, zBOut,
            xAIn, zAIn, xBIn, zBIn,
            lipY,
            sideR * 0.56, sideG * 0.56, sideB * 0.56,
          );
          // Layered geological strata cliff wall beneath overhang
          emitStratifiedWall(
            xAIn, zAIn, xBIn, zBIn, nx, nz, topY, lipY, neighborY, true,
            tile, sideR, sideG, sideB, stratumJitter, mineralTint,
          );
        } else {
          emitStratifiedWall(
            xAIn, zAIn, xBIn, zBIn, nx, nz, topY, topY, neighborY, false,
            tile, sideR, sideG, sideB, stratumJitter, mineralTint,
          );
        }
      } else {
        // World boundary: solid geological drop down to BASE_SKIRT_Y so edge cliffs never float
        let wallTop = topY;
        if (hasLipOut && topY > wyWater + 0.1) {
          const lipHeight = 0.18;
          const lipY = topY - lipHeight;
          pushSideQuad(
            xAOut, zAOut, xBOut, zBOut, topY, lipY, nx, 0, nz,
            topR * 0.95, topG * 0.95, topB * 0.95,
            topR * 0.80, topG * 0.80, topB * 0.80,
          );
          pushUndersideQuad(
            xAOut, zAOut, xBOut, zBOut,
            xAIn, zAIn, xBIn, zBIn,
            lipY,
            sideR * 0.56, sideG * 0.56, sideB * 0.56,
          );
          wallTop = lipY;
        }

        const crustDepth = Math.min(0.85, Math.max(0.3, wallTop - BASE_SKIRT_Y));
        const midY = Math.max(BASE_SKIRT_Y, wallTop - crustDepth);

        if (wallTop > midY + 0.01) {
          pushSideQuad(
            xAIn, zAIn, xBIn, zBIn, wallTop, midY, nx, 0, nz,
            sideR * 0.86, sideG * 0.86, sideB * 0.86,
            sideR * 0.62, sideG * 0.62, sideB * 0.62,
          );
        }
        if (midY > BASE_SKIRT_Y + 0.01) {
          pushSideQuad(
            xAIn, zAIn, xBIn, zBIn, midY, BASE_SKIRT_Y, nx, 0, nz,
            skirtTopR, skirtTopG, skirtTopB,
            skirtBotR, skirtBotG, skirtBotB,
          );
        }
      }
    };

    for (let gz = startZ; gz < endZ; gz++) {
      const z0 = gz - halfH;
      const z1 = z0 + 1;

      for (let gx = startX; gx < endX; gx++) {
        const x0 = gx - halfW;
        const x1 = x0 + 1;
        const idx = gz * width + gx;

        const tile = this.grid.tileTypes[idx] as TileId;
        const elev = this.grid.elevation[idx];
        const style = TILE_STYLES[tile];
        const topY = getTileRenderY(tile, elev);

        // Base sRGB->linear colors
        this.tmpTopColor.setHex(style.topColor);
        this.tmpSideColor.setHex(style.sideColor);

        // Organic painterly micro-variation + gentle macro mottling
        const jitter = (hash2D(gx, gz, 1337) - 0.5) * 0.09;
        const macro = Math.sin(gx * 0.21 + gz * 0.17) * Math.cos(gx * 0.13 - gz * 0.23) * 0.035;
        const warmShift = (hash2D(gx, gz, 4219) - 0.5) * 0.025;
        const stratumJitter = (hash2D(gx, gz, 8821) - 0.5) * 0.18;
        const mineralTint = 0.94 + hash2D(gx, gz, 6151) * 0.13;

        let lumMul = 1.0 + jitter + macro;
        if (style.water) {
          // Deeper seabed shades slightly darker for natural depth perception
          lumMul *= 0.82 + clamp01(elev / 4.0) * 0.24;
        } else if (tile === TileId.Hills || tile === TileId.Mountain) {
          lumMul *= 0.92 + clamp01((elev - 8.0) / 8.0) * 0.16;
        }

        let topR = clamp01(this.tmpTopColor.r * lumMul + warmShift * 0.5);
        let topG = clamp01(this.tmpTopColor.g * lumMul);
        let topB = clamp01(this.tmpTopColor.b * lumMul - warmShift * 0.4);

        let sideR = clamp01(this.tmpSideColor.r * (0.97 + jitter * 0.6));
        let sideG = clamp01(this.tmpSideColor.g * (0.97 + jitter * 0.6));
        let sideB = clamp01(this.tmpSideColor.b * (0.97 + jitter * 0.6));

        // Molten lava extra warm variance
        if (tile === TileId.Lava) {
          const lavaHot = hash2D(gx, gz, 777);
          topR = clamp01(topR * 1.15 + lavaHot * 0.15);
          topG = clamp01(topG * 1.05 + lavaHot * 0.22);
          topB = clamp01(topB * 0.8);

          // Add animated emissive lava overlay quad just above tile surface
          const ly = topY + 0.018;
          lavaPositions.push(
            x0, ly, z0,
            x0, ly, z1,
            x1, ly, z1,
            x1, ly, z0,
          );
          lavaIndices.push(
            lavaVertexCount, lavaVertexCount + 1, lavaVertexCount + 2,
            lavaVertexCount, lavaVertexCount + 2, lavaVertexCount + 3,
          );
          lavaVertexCount += 4;
        }

        // Radiation eerie toxic green tint
        const rad = this.grid.radiation[idx];
        if (rad > 0.05) {
          const t = Math.min(0.75, rad * 0.55);
          topR = topR + (this.tmpRadColor.r - topR) * t;
          topG = topG + (this.tmpRadColor.g - topG) * t;
          topB = topB + (this.tmpRadColor.b - topB) * t;
          sideR = sideR + (this.tmpRadColor.r * 0.6 - sideR) * t * 0.6;
          sideG = sideG + (this.tmpRadColor.g * 0.6 - sideG) * t * 0.6;
          sideB = sideB + (this.tmpRadColor.b * 0.6 - sideB) * t * 0.6;
        }

        // Active fire warm ember glow & char tint
        const fire = this.grid.fire[idx];
        if (fire > 0.05) {
          const t = Math.min(0.85, 0.25 + fire * 0.55);
          topR = topR + (this.tmpFireColor.r - topR) * t;
          topG = topG + (this.tmpFireColor.g - topG) * t;
          topB = topB + (this.tmpFireColor.b - topB) * t;
        }

        // Determine exposed overhang lip edges for turf/snow biomes
        const allowLip = hasTurfLip(tile);
        const lipN = allowLip && (gz > 0 ? topY - this.getTileY(gx, gz - 1) > 0.28 : topY > wyWater + 0.1);
        const lipS = allowLip && (gz < height - 1 ? topY - this.getTileY(gx, gz + 1) > 0.28 : topY > wyWater + 0.1);
        const lipW = allowLip && (gx > 0 ? topY - this.getTileY(gx - 1, gz) > 0.28 : topY > wyWater + 0.1);
        const lipE = allowLip && (gx < width - 1 ? topY - this.getTileY(gx + 1, gz) > 0.28 : topY > wyWater + 0.1);

        const ox0 = lipW ? x0 - LIP_OVERHANG : x0;
        const ox1 = lipE ? x1 + LIP_OVERHANG : x1;
        const oz0 = lipN ? z0 - LIP_OVERHANG : z0;
        const oz1 = lipS ? z1 + LIP_OVERHANG : z1;

        // Per-vertex ambient occlusion on top quad corners
        const ao00 = this.computeCornerAO(gx, gz, -1, -1, topY, style.water); // NW
        const ao01 = this.computeCornerAO(gx, gz, -1, 1, topY, style.water);  // SW
        const ao11 = this.computeCornerAO(gx, gz, 1, 1, topY, style.water);   // SE
        const ao10 = this.computeCornerAO(gx, gz, 1, -1, topY, style.water);  // NE

        // Emit top quad (expanded slightly on exposed turf/snow cliff overhangs)
        positions.push(
          ox0, topY, oz0,
          ox0, topY, oz1,
          ox1, topY, oz1,
          ox1, topY, oz0,
        );
        normals.push(
          0, 1, 0,
          0, 1, 0,
          0, 1, 0,
          0, 1, 0,
        );
        colors.push(
          topR * ao00, topG * ao00, topB * ao00,
          topR * ao01, topG * ao01, topB * ao01,
          topR * ao11, topG * ao11, topB * ao11,
          topR * ao10, topG * ao10, topB * ao10,
        );

        // Flip diagonal to eliminate AO interpolation artifacts across terraced corners
        if (ao00 + ao11 >= ao01 + ao10) {
          indices.push(
            vertexCount, vertexCount + 1, vertexCount + 2,
            vertexCount, vertexCount + 2, vertexCount + 3,
          );
        } else {
          indices.push(
            vertexCount + 1, vertexCount + 2, vertexCount + 3,
            vertexCount + 1, vertexCount + 3, vertexCount,
          );
        }
        vertexCount += 4;

        // Vertical sculpted cliff faces / stratified bedrock on all 4 cardinal sides
        // North (-Z): (x1, z0) -> (x0, z0)
        emitCliffOrSkirt(
          x1, z0, x0, z0, ox1, oz0, ox0, oz0, 0, -1, topY, gx, gz - 1, lipN,
          tile, topR, topG, topB, sideR, sideG, sideB, stratumJitter, mineralTint,
        );
        // South (+Z): (x0, z1) -> (x1, z1)
        emitCliffOrSkirt(
          x0, z1, x1, z1, ox0, oz1, ox1, oz1, 0, 1, topY, gx, gz + 1, lipS,
          tile, topR, topG, topB, sideR, sideG, sideB, stratumJitter, mineralTint,
        );
        // West (-X): (x0, z0) -> (x0, z1)
        emitCliffOrSkirt(
          x0, z0, x0, z1, ox0, oz0, ox0, oz1, -1, 0, topY, gx - 1, gz, lipW,
          tile, topR, topG, topB, sideR, sideG, sideB, stratumJitter, mineralTint,
        );
        // East (+X): (x1, z1) -> (x1, z0)
        emitCliffOrSkirt(
          x1, z1, x1, z0, ox1, oz1, ox1, oz0, 1, 0, topY, gx + 1, gz, lipE,
          tile, topR, topG, topB, sideR, sideG, sideB, stratumJitter, mineralTint,
        );
      }
    }

    // Build / replace chunk terrain mesh
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();

    const prevMesh = this.chunkMeshes[chunkIdx];
    if (prevMesh) {
      prevMesh.geometry.dispose();
      prevMesh.geometry = geometry;
    } else {
      const mesh = new THREE.Mesh(geometry, this.material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `TerrainChunk_${cx}_${cz}`;
      this.group.add(mesh);
      this.chunkMeshes[chunkIdx] = mesh;
    }

    // Build / replace animated lava overlay mesh for this chunk
    const prevLava = this.lavaMeshes[chunkIdx];
    if (lavaVertexCount > 0) {
      const lavaGeo = new THREE.BufferGeometry();
      lavaGeo.setAttribute('position', new THREE.Float32BufferAttribute(lavaPositions, 3));
      lavaGeo.setIndex(lavaIndices);
      lavaGeo.computeBoundingSphere();

      if (prevLava) {
        prevLava.geometry.dispose();
        prevLava.geometry = lavaGeo;
      } else {
        const lmesh = new THREE.Mesh(lavaGeo, this.lavaMaterial);
        lmesh.renderOrder = 2;
        this.lavaGroup.add(lmesh);
        this.lavaMeshes[chunkIdx] = lmesh;
      }
    } else if (prevLava) {
      this.lavaGroup.remove(prevLava);
      prevLava.geometry.dispose();
      this.lavaMeshes[chunkIdx] = null;
    }
  }

  raycast(raycaster: THREE.Raycaster): TerrainRaycastHit | null {
    const activeMeshes: THREE.Object3D[] = [];
    for (let i = 0; i < this.chunkMeshes.length; i++) {
      const m = this.chunkMeshes[i];
      if (m) activeMeshes.push(m);
    }

    const halfW = this.grid.width * 0.5;
    const halfH = this.grid.height * 0.5;
    const wyWater = waterWorldY();
    this.waterPlane.constant = -wyWater;

    const terrainHits = raycaster.intersectObjects(activeMeshes, false);
    const terrainHit = terrainHits.length > 0 ? terrainHits[0] : null;

    // Intersect analytical water surface plane so water clicks feel crisp and parallax-free
    const waterHitPt = raycaster.ray.intersectPlane(this.waterPlane, this.tmpWaterHit);
    let waterDist = Infinity;
    let waterInBounds = false;
    if (waterHitPt) {
      if (
        waterHitPt.x >= -halfW &&
        waterHitPt.x <= halfW &&
        waterHitPt.z >= -halfH &&
        waterHitPt.z <= halfH
      ) {
        waterInBounds = true;
        waterDist = raycaster.ray.origin.distanceTo(waterHitPt);
      }
    }

    // Prefer terrain hit if it's on dry land (or closer than the water plane)
    if (terrainHit) {
      const pt = terrainHit.point;
      const hitDryLand = pt.y >= wyWater - 0.03;
      if (hitDryLand || !waterInBounds || terrainHit.distance <= waterDist) {
        let sampleX = pt.x;
        let sampleZ = pt.z;
        // If clicking a vertical cliff wall or overhang, step slightly inward so we pick that cliff's tile
        if (terrainHit.face) {
          const n = terrainHit.face.normal;
          if (Math.abs(n.y) < 0.5) {
            sampleX -= n.x * 0.07;
            sampleZ -= n.z * 0.07;
          }
        }
        const raw = this.grid.worldToGrid(sampleX, sampleZ);
        const gx = Math.max(0, Math.min(this.grid.width - 1, raw.gx));
        const gz = Math.max(0, Math.min(this.grid.height - 1, raw.gz));
        return {
          gx,
          gz,
          wx: pt.x,
          wy: pt.y,
          wz: pt.z,
        };
      }
    }

    if (waterInBounds && waterHitPt) {
      const raw = this.grid.worldToGrid(waterHitPt.x, waterHitPt.z);
      const gx = Math.max(0, Math.min(this.grid.width - 1, raw.gx));
      const gz = Math.max(0, Math.min(this.grid.height - 1, raw.gz));
      return {
        gx,
        gz,
        wx: waterHitPt.x,
        wy: wyWater,
        wz: waterHitPt.z,
      };
    }

    return null;
  }

  update(elapsedTime: number): void {
    this.lavaMaterial.uniforms.uTime.value = elapsedTime;
  }

  dispose(): void {
    this.clearMeshes();
    this.scene.remove(this.group);
    this.scene.remove(this.lavaGroup);
    this.material.dispose();
    this.lavaMaterial.dispose();
  }
}
