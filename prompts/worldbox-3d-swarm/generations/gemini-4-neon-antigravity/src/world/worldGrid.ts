import {
  CHUNK_SIZE,
  MAX_ELEVATION,
  TILE_STYLES,
  WATER_LEVEL,
  elevationToWorldY,
  waterWorldY,
} from '../config';
import { IWorldGrid, PropId, TileId } from '../types';

function defaultPropHealth(prop: PropId): number {
  switch (prop) {
    case PropId.None:
      return 0;
    case PropId.TreeOak:
    case PropId.TreePine:
    case PropId.TreePalm:
    case PropId.TreeEnchanted:
      return 40;
    case PropId.Rock:
    case PropId.OreIron:
    case PropId.OreGold:
      return 65;
    case PropId.Bush:
    case PropId.Wheat:
      return 15;
    case PropId.Ruins:
      return 90;
    case PropId.Road:
      return 50;
    default:
      return 30;
  }
}

/**
 * Compute visual terrain top Y for a tile (sea ice floats just above water level).
 */
export function getTileRenderY(tile: TileId, elevation: number): number {
  const baseY = elevationToWorldY(elevation);
  if (tile === TileId.Ice) {
    return Math.max(baseY, waterWorldY() + 0.05);
  }
  return baseY;
}

export class WorldGrid implements IWorldGrid {
  readonly width: number;
  readonly height: number;
  readonly chunkSize: number;

  readonly tileTypes: Uint8Array;
  readonly elevation: Float32Array;
  readonly moisture: Float32Array;
  readonly temperature: Float32Array;
  readonly props: Uint8Array;
  readonly propHealth: Uint8Array;
  readonly ownerVillageId: Int32Array;
  readonly ownerKingdomId: Int32Array;
  readonly buildingId: Int32Array;
  readonly fire: Float32Array;
  readonly radiation: Float32Array;

  readonly dirtyChunks = new Set<number>();
  propsDirty = true;
  bordersDirty = true;
  waterDirty = true;

  private readonly chunksX: number;
  private readonly chunksZ: number;

  constructor(width: number, height: number = width, chunkSize: number = CHUNK_SIZE) {
    this.width = width;
    this.height = height;
    this.chunkSize = chunkSize;
    this.chunksX = Math.ceil(width / chunkSize);
    this.chunksZ = Math.ceil(height / chunkSize);

    const len = width * height;
    this.tileTypes = new Uint8Array(len);
    this.elevation = new Float32Array(len);
    this.moisture = new Float32Array(len);
    this.temperature = new Float32Array(len);
    this.props = new Uint8Array(len);
    this.propHealth = new Uint8Array(len);
    this.ownerVillageId = new Int32Array(len);
    this.ownerKingdomId = new Int32Array(len);
    this.buildingId = new Int32Array(len);
    this.fire = new Float32Array(len);
    this.radiation = new Float32Array(len);

    this.markAllDirty();
  }

  inBounds(gx: number, gz: number): boolean {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    return x >= 0 && x < this.width && z >= 0 && z < this.height;
  }

  index(gx: number, gz: number): number {
    return Math.floor(gz) * this.width + Math.floor(gx);
  }

  gridToWorld(gx: number, gz: number): { x: number; y: number; z: number } {
    return {
      x: gx - this.width * 0.5 + 0.5,
      y: this.getSurfaceY(gx, gz),
      z: gz - this.height * 0.5 + 0.5,
    };
  }

  worldToGrid(wx: number, wz: number): { gx: number; gz: number } {
    return {
      gx: Math.floor(wx + this.width * 0.5),
      gz: Math.floor(wz + this.height * 0.5),
    };
  }

  getSurfaceY(gx: number, gz: number): number {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) {
      return waterWorldY();
    }
    const idx = z * this.width + x;
    const tile = this.tileTypes[idx] as TileId;
    const elevY = getTileRenderY(tile, this.elevation[idx]);
    if (TILE_STYLES[tile].water) {
      return Math.max(elevY, waterWorldY());
    }
    return elevY;
  }

  getInterpolatedY(gx: number, gz: number): number {
    const clampedX = Math.max(0, Math.min(this.width - 1, gx));
    const clampedZ = Math.max(0, Math.min(this.height - 1, gz));
    const x0 = Math.floor(clampedX);
    const z0 = Math.floor(clampedZ);
    const x1 = Math.min(this.width - 1, x0 + 1);
    const z1 = Math.min(this.height - 1, z0 + 1);
    const fx = clampedX - x0;
    const fz = clampedZ - z0;

    const y00 = this.getSurfaceY(x0, z0);
    const y10 = this.getSurfaceY(x1, z0);
    const y01 = this.getSurfaceY(x0, z1);
    const y11 = this.getSurfaceY(x1, z1);

    const top = y00 + (y10 - y00) * fx;
    const bottom = y01 + (y11 - y01) * fx;
    return top + (bottom - top) * fz;
  }

  isWater(gx: number, gz: number): boolean {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) {
      return true;
    }
    const tile = this.tileTypes[z * this.width + x] as TileId;
    return TILE_STYLES[tile].water;
  }

  isWalkable(gx: number, gz: number): boolean {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) {
      return false;
    }
    const idx = z * this.width + x;
    const tile = this.tileTypes[idx] as TileId;
    if (this.props[idx] === PropId.Road) {
      return !TILE_STYLES[tile].water && tile !== TileId.Lava;
    }
    return TILE_STYLES[tile].walkable;
  }

  isBuildable(gx: number, gz: number): boolean {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) {
      return false;
    }
    const idx = z * this.width + x;
    const tile = this.tileTypes[idx] as TileId;
    if (!TILE_STYLES[tile].buildable || this.buildingId[idx] > 0) {
      return false;
    }
    const prop = this.props[idx] as PropId;
    return prop === PropId.None || prop === PropId.Bush || prop === PropId.Wheat;
  }

  setTile(gx: number, gz: number, type: TileId, elevation?: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const idx = z * this.width + x;
    const prevType = this.tileTypes[idx] as TileId;
    const prevElev = this.elevation[idx];

    this.tileTypes[idx] = type;
    if (elevation !== undefined) {
      this.elevation[idx] = Math.max(0, Math.min(MAX_ELEVATION, elevation));
    }

    const style = TILE_STYLES[type];
    const prevStyle = TILE_STYLES[prevType];

    // Clear incompatible props and fire on water, ice, lava, high peaks, or scorched ash
    if (
      style.water ||
      type === TileId.Ice ||
      type === TileId.Lava ||
      type === TileId.Mountain ||
      type === TileId.SnowPeak ||
      type === TileId.Ash
    ) {
      if (this.props[idx] !== PropId.None) {
        this.props[idx] = PropId.None;
        this.propHealth[idx] = 0;
        this.propsDirty = true;
      }
    }

    if (style.water || type === TileId.Ice) {
      this.fire[idx] = 0;
    }

    if (
      style.water !== prevStyle.water ||
      type === TileId.Ice ||
      prevType === TileId.Ice ||
      (elevation !== undefined && (prevElev < WATER_LEVEL + 0.75 || this.elevation[idx] < WATER_LEVEL + 0.75))
    ) {
      this.waterDirty = true;
    }

    this.markDirty(x, z);
  }

  modifyElevation(gx: number, gz: number, delta: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const idx = z * this.width + x;
    const prevElev = this.elevation[idx];
    const nextElev = Math.max(0, Math.min(MAX_ELEVATION, prevElev + delta));
    if (Math.abs(nextElev - prevElev) < 1e-5) return;

    this.elevation[idx] = nextElev;

    const prevTile = this.tileTypes[idx] as TileId;
    let nextTile: TileId = prevTile;

    if (nextElev < 2.2) {
      nextTile = TileId.DeepWater;
    } else if (nextElev < WATER_LEVEL) {
      nextTile = TileId.ShallowWater;
    } else if (prevTile === TileId.Lava) {
      // Preserve volcanic lava while above sea level
      nextTile = TileId.Lava;
    } else if (nextElev >= 13.6) {
      nextTile = TileId.SnowPeak;
    } else if (nextElev >= 11.2) {
      nextTile = TileId.Mountain;
    } else if (nextElev >= 8.5) {
      nextTile = prevTile === TileId.Snow && nextElev < 9.6 ? TileId.Snow : TileId.Hills;
    } else if (nextElev < 4.75) {
      if (
        (prevTile === TileId.Enchanted || prevTile === TileId.Snow || prevTile === TileId.Ash) &&
        nextElev >= 4.4
      ) {
        nextTile = prevTile;
      } else {
        nextTile = TileId.Sand;
      }
    } else {
      // Mid-elevation fertile land (4.75 .. 8.5)
      const isSpecialLowland =
        prevTile === TileId.Grass ||
        prevTile === TileId.Forest ||
        prevTile === TileId.Enchanted ||
        prevTile === TileId.Savanna ||
        prevTile === TileId.Swamp ||
        prevTile === TileId.Snow ||
        prevTile === TileId.Ash;

      if (isSpecialLowland) {
        nextTile = prevTile;
      } else if (prevTile === TileId.Sand && nextElev < 5.05) {
        nextTile = TileId.Sand;
      } else {
        nextTile = this.temperature[idx] < 0.22 ? TileId.Snow : TileId.Grass;
      }
    }

    this.tileTypes[idx] = nextTile;

    // Clear underwater or high-peak props and underwater fire
    const nextStyle = TILE_STYLES[nextTile];
    if (
      nextStyle.water ||
      nextTile === TileId.Mountain ||
      nextTile === TileId.SnowPeak
    ) {
      if (this.props[idx] !== PropId.None) {
        this.props[idx] = PropId.None;
        this.propHealth[idx] = 0;
        this.propsDirty = true;
      }
    }

    if (nextStyle.water) {
      this.fire[idx] = 0;
    }

    if (prevElev < WATER_LEVEL + 1.0 || nextElev < WATER_LEVEL + 1.0) {
      this.waterDirty = true;
    }

    this.markDirty(x, z);
  }

  setProp(gx: number, gz: number, prop: PropId, health?: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const idx = z * this.width + x;
    const nextHealth = prop === PropId.None ? 0 : (health ?? defaultPropHealth(prop));
    if (this.props[idx] === prop && this.propHealth[idx] === nextHealth) return;

    this.props[idx] = prop;
    this.propHealth[idx] = nextHealth;
    this.propsDirty = true;
  }

  setOwner(gx: number, gz: number, villageId: number, kingdomId: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const idx = z * this.width + x;
    if (this.ownerVillageId[idx] === villageId && this.ownerKingdomId[idx] === kingdomId) return;

    this.ownerVillageId[idx] = villageId;
    this.ownerKingdomId[idx] = kingdomId;
    this.bordersDirty = true;
  }

  setBuilding(gx: number, gz: number, bId: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    this.buildingId[z * this.width + x] = bId;
  }

  setFire(gx: number, gz: number, intensity: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const idx = z * this.width + x;
    const prev = this.fire[idx];
    const next = Math.max(0, Math.min(10, intensity));
    this.fire[idx] = next;

    // Only dirty terrain chunk when visual ember state changes noticeably
    if (Math.abs(next - prev) >= 0.12 || (prev > 0.05) !== (next > 0.05)) {
      this.markDirty(x, z);
    }
  }

  setRadiation(gx: number, gz: number, intensity: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const idx = z * this.width + x;
    const prev = this.radiation[idx];
    const next = Math.max(0, Math.min(10, intensity));
    this.radiation[idx] = next;

    if (Math.abs(next - prev) >= 0.12 || (prev > 0.05) !== (next > 0.05)) {
      this.markDirty(x, z);
    }
  }

  markDirty(gx: number, gz: number): void {
    const x = Math.floor(gx);
    const z = Math.floor(gz);
    if (x < 0 || x >= this.width || z < 0 || z >= this.height) return;

    const cs = this.chunkSize;
    const cx = Math.floor(x / cs);
    const cz = Math.floor(z / cs);
    const lx = x - cx * cs;
    const lz = z - cz * cs;

    this.dirtyChunks.add(cz * this.chunksX + cx);

    const onLeft = lx === 0 && cx > 0;
    const onRight = lx === cs - 1 && cx < this.chunksX - 1;
    const onTop = lz === 0 && cz > 0;
    const onBottom = lz === cs - 1 && cz < this.chunksZ - 1;

    // Mark adjacent chunks on boundaries so cliff walls and vertex AO stay seamless
    if (onLeft) this.dirtyChunks.add(cz * this.chunksX + (cx - 1));
    if (onRight) this.dirtyChunks.add(cz * this.chunksX + (cx + 1));
    if (onTop) this.dirtyChunks.add((cz - 1) * this.chunksX + cx);
    if (onBottom) this.dirtyChunks.add((cz + 1) * this.chunksX + cx);

    // Diagonal chunks for corner vertex AO
    if (onLeft && onTop) this.dirtyChunks.add((cz - 1) * this.chunksX + (cx - 1));
    if (onRight && onTop) this.dirtyChunks.add((cz - 1) * this.chunksX + (cx + 1));
    if (onLeft && onBottom) this.dirtyChunks.add((cz + 1) * this.chunksX + (cx - 1));
    if (onRight && onBottom) this.dirtyChunks.add((cz + 1) * this.chunksX + (cx + 1));
  }

  markAllDirty(): void {
    const total = this.chunksX * this.chunksZ;
    for (let i = 0; i < total; i++) {
      this.dirtyChunks.add(i);
    }
    this.propsDirty = true;
    this.bordersDirty = true;
    this.waterDirty = true;
  }

  getChunkCoords(chunkIdx: number): { cx: number; cz: number } {
    return {
      cx: chunkIdx % this.chunksX,
      cz: Math.floor(chunkIdx / this.chunksX),
    };
  }

  getChunkCountX(): number {
    return this.chunksX;
  }

  getChunkCountZ(): number {
    return this.chunksZ;
  }
}
