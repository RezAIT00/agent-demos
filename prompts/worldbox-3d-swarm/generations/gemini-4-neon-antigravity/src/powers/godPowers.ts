import { POWER_MAP, WATER_LEVEL } from '../config';
import { eventBus } from '../events';
import {
  ActiveProjectile,
  ActiveWeather,
  BrushConfig,
  CreatureKind,
  ISimulation,
  IWorldGrid,
  Kingdom,
  PowerId,
  PropId,
  SelectionTarget,
  TileId,
  Unit,
} from '../types';
import { WeatherManager } from './weather';

export interface MagnetState {
  active: boolean;
  gx: number;
  gz: number;
  unitIds: number[];
}

const MAX_MAGNET_UNITS = 48;

export class GodPowerController {
  private world: IWorldGrid;
  private sim: ISimulation;
  private weather = new WeatherManager();
  private projectiles: ActiveProjectile[] = [];
  private nextProjectileId = 100000;

  // Flatten state locked while dragging
  private flattenTargetElevation: number | null = null;

  // Magnet state
  private magnetActive = false;
  private magnetGx = 0;
  private magnetGz = 0;
  private magnetUnitIds: number[] = [];
  private magnetAngle = 0;

  // Throttling timers for continuous brush actions
  private vortexAccum = 0;
  private spawnDragAccum = 0;
  private trailAccum = 0;
  private lastZombieHistoryMs = -Infinity;

  constructor(world: IWorldGrid, sim: ISimulation) {
    this.world = world;
    this.sim = sim;
  }

  setWorld(world: IWorldGrid): void {
    this.world = world;
    this.clear();
  }

  getActiveWeather(): ActiveWeather[] {
    return this.weather.getActiveWeather();
  }

  getActiveProjectiles(): ActiveProjectile[] {
    return this.projectiles;
  }

  getMagnetState(): MagnetState {
    return {
      active: this.magnetActive,
      gx: this.magnetGx,
      gz: this.magnetGz,
      unitIds: this.magnetUnitIds,
    };
  }

  clear(): void {
    this.releaseMagnetUnits(this.magnetGx, this.magnetGz);
    this.weather.clear();
    this.projectiles.length = 0;
    this.flattenTargetElevation = null;
    this.vortexAccum = 0;
    this.spawnDragAccum = 0;
  }

  applyPower(
    power: PowerId,
    gx: number,
    gz: number,
    brush: BrushConfig,
    isDrag: boolean,
    dt: number,
  ): { selection?: SelectionTarget } {
    const cx = clampInt(Math.round(gx), 0, this.world.width - 1);
    const cz = clampInt(Math.round(gz), 0, this.world.height - 1);
    const safeDt = clamp(dt || 0.016, 0.008, 0.06);

    switch (power) {
      // === WORLD TERRAIN & BIOMES ===
      case 'raise':
        this.applySculpt(cx, cz, brush, isDrag, safeDt, 1);
        return {};
      case 'lower':
        this.applySculpt(cx, cz, brush, isDrag, safeDt, -1);
        return {};
      case 'flatten':
        this.applyFlatten(cx, cz, brush, isDrag, safeDt);
        return {};
      case 'vortex':
        this.applyVortex(cx, cz, brush, isDrag, safeDt);
        return {};
      case 'soil':
        this.applyBiomePaint(cx, cz, brush, 'soil');
        return {};
      case 'sand':
        this.applyBiomePaint(cx, cz, brush, 'sand');
        return {};
      case 'forest':
        this.applyForest(cx, cz, brush);
        return {};
      case 'enchanted':
        this.applyEnchanted(cx, cz, brush);
        return {};
      case 'snow':
        this.applySnow(cx, cz, brush);
        return {};
      case 'lava':
        this.applyLava(cx, cz, brush, safeDt);
        return {};

      // === CIVS & CREATURES ===
      case 'spawn_human':
        this.applySpawn('human', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};
      case 'spawn_elf':
        this.applySpawn('elf', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};
      case 'spawn_orc':
        this.applySpawn('orc', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};
      case 'spawn_dwarf':
        this.applySpawn('dwarf', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};
      case 'spawn_sheep':
        this.applySpawn('sheep', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};
      case 'spawn_wolf':
        this.applySpawn('wolf', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};
      case 'spawn_dragon':
        if (!isDrag) {
          this.applySpawnDragon(cx, cz);
        }
        return {};
      case 'spawn_zombie':
        this.applySpawn('zombie', cx, cz, brush, isDrag, safeDt, POWER_MAP[power].accentColor);
        return {};

      // === NATURE & WEATHER ===
      case 'rain':
        if (!isDrag) {
          this.applyRain(cx, cz, brush);
        }
        return {};
      case 'fire':
        this.applyFire(cx, cz, brush, safeDt);
        return {};
      case 'lightning':
        if (!isDrag) {
          this.applyLightning(cx, cz);
        }
        return {};
      case 'tornado':
        if (!isDrag) {
          this.applyTornado(cx, cz);
        }
        return {};
      case 'earthquake':
        if (!isDrag) {
          this.applyEarthquake(cx, cz);
        }
        return {};
      case 'freeze':
        this.applyFreeze(cx, cz, brush, safeDt);
        return {};

      // === DESTRUCTION ===
      case 'bomb':
        if (!isDrag) {
          this.launchFallingProjectile('bomb', cx, cz);
        }
        return {};
      case 'meteor':
        if (!isDrag) {
          this.launchFallingProjectile('meteor', cx, cz);
        }
        return {};
      case 'nuke':
        if (!isDrag) {
          this.launchFallingProjectile('nuke', cx, cz);
        }
        return {};
      case 'acid':
        this.applyAcid(cx, cz, brush, safeDt);
        return {};
      case 'eraser':
        this.applyEraser(cx, cz, brush);
        return {};

      // === KINGDOMS & GOD HAND ===
      case 'inspect':
        if (!isDrag) {
          return { selection: this.applyInspect(gx, gz, cx, cz) };
        }
        return {};
      case 'magnet':
        this.applyMagnet(gx, gz, brush, safeDt);
        return {};
      case 'blessing':
        this.applyBlessing(cx, cz, brush, safeDt);
        return {};
      case 'madness':
        this.applyMadness(cx, cz, brush);
        return {};
      case 'spite':
        if (!isDrag) {
          this.applySpite(cx, cz);
        }
        return {};
      case 'friendship':
        if (!isDrag) {
          this.applyFriendship(cx, cz);
        }
        return {};
    }
  }

  releasePower(power: PowerId, gx: number, gz: number): void {
    if (power === 'flatten') {
      this.flattenTargetElevation = null;
    }
    if (power === 'magnet' && this.magnetActive) {
      this.releaseMagnetUnits(gx, gz);
    }
    this.vortexAccum = 0;
    this.spawnDragAccum = 0;
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const safeDt = Math.min(dt, 0.1);

    // 1. Dynamic weather (rain clouds & tornadoes)
    this.weather.update(safeDt, this.world, this.sim);

    // 2. Falling god-power projectiles (bombs, meteors, nukes)
    this.updateProjectiles(safeDt);

    // 3. Swirling divine magnet orb
    if (this.magnetActive) {
      this.updateMagnetOrb(safeDt);
    }
  }

  // =========================================================================
  // BRUSH HELPERS
  // =========================================================================

  private getBrushRadius(brush: BrushConfig): number {
    if (brush.size <= 1) return 0.5;
    return brush.size * 0.72;
  }

  private forEachBrushTile(
    cx: number,
    cz: number,
    brush: BrushConfig,
    scatterDensity: number,
    fn: (gx: number, gz: number, falloff: number) => void,
  ): void {
    if (brush.size <= 1) {
      if (this.world.inBounds(cx, cz)) {
        fn(cx, cz, 1.0);
      }
      return;
    }

    const r = this.getBrushRadius(brush);
    const maxOffset = Math.ceil(brush.shape === 'scatter' ? r * 1.15 : r);
    const r2 = r * r;
    const scatterR2 = (r * 1.15) * (r * 1.15);

    for (let dz = -maxOffset; dz <= maxOffset; dz++) {
      for (let dx = -maxOffset; dx <= maxOffset; dx++) {
        const gx = cx + dx;
        const gz = cz + dz;
        if (!this.world.inBounds(gx, gz)) continue;

        const d2 = dx * dx + dz * dz;
        if (brush.shape === 'circle') {
          if (d2 > r2) continue;
          const dist = Math.sqrt(d2);
          const falloff = clamp(1 - dist / (r + 0.6), 0.15, 1);
          fn(gx, gz, falloff);
        } else if (brush.shape === 'square') {
          if (Math.abs(dx) > r || Math.abs(dz) > r) continue;
          const cheb = Math.max(Math.abs(dx), Math.abs(dz));
          const falloff = clamp(1 - cheb / (r + 0.8), 0.25, 1);
          fn(gx, gz, falloff);
        } else {
          // scatter
          if (d2 > scatterR2) continue;
          if (dx !== 0 || dz !== 0) {
            if (Math.random() > scatterDensity) continue;
          }
          const dist = Math.sqrt(d2);
          const falloff = clamp(1 - dist / (r * 1.2 + 0.6), 0.2, 1);
          fn(gx, gz, falloff);
        }
      }
    }
  }

  private toWorld(gx: number, gz: number): { x: number; y: number; z: number } {
    return {
      x: gx - this.world.width * 0.5 + 0.5,
      y: this.world.getInterpolatedY(
        clamp(gx, 0, this.world.width - 1),
        clamp(gz, 0, this.world.height - 1),
      ),
      z: gz - this.world.height * 0.5 + 0.5,
    };
  }

  // =========================================================================
  // WORLD POWERS
  // =========================================================================

  private applySculpt(
    cx: number,
    cz: number,
    brush: BrushConfig,
    isDrag: boolean,
    dt: number,
    dir: 1 | -1,
  ): void {
    const strength = isDrag ? dt * 7.2 : 0.95;
    let touchedWater = false;

    this.forEachBrushTile(cx, cz, brush, 0.45, (gx, gz, falloff) => {
      const idx = this.world.index(gx, gz);
      const delta = dir * strength * (0.35 + 0.65 * falloff);
      this.world.modifyElevation(gx, gz, delta);

      if (this.world.isWater(gx, gz)) {
        touchedWater = true;
        const bId = this.world.buildingId[idx];
        if (bId > 0) {
          this.sim.destroyBuilding(bId);
        }
      }
    });

    eventBus.emit('sound', dir < 0 && touchedWater ? 'water' : 'sculpt');
  }

  private applyFlatten(
    cx: number,
    cz: number,
    brush: BrushConfig,
    isDrag: boolean,
    dt: number,
  ): void {
    if (!isDrag || this.flattenTargetElevation === null) {
      this.flattenTargetElevation = this.world.elevation[this.world.index(cx, cz)];
    }
    const target = this.flattenTargetElevation;
    const maxStep = isDrag ? dt * 9.0 : 1.5;

    this.forEachBrushTile(cx, cz, brush, 0.55, (gx, gz, falloff) => {
      const idx = this.world.index(gx, gz);
      const cur = this.world.elevation[idx];
      const diff = target - cur;
      if (Math.abs(diff) < 0.02) return;
      const step = clamp(diff, -maxStep * falloff, maxStep * falloff);
      this.world.modifyElevation(gx, gz, step);

      if (this.world.isWater(gx, gz) && this.world.buildingId[idx] > 0) {
        this.sim.destroyBuilding(this.world.buildingId[idx]);
      }
    });

    eventBus.emit('sound', 'sculpt');
  }

  private applyVortex(
    cx: number,
    cz: number,
    brush: BrushConfig,
    isDrag: boolean,
    dt: number,
  ): void {
    if (isDrag) {
      this.vortexAccum += dt;
      if (this.vortexAccum < 0.075) return;
      this.vortexAccum = 0;
    }

    const r = Math.max(1.5, this.getBrushRadius(brush));
    const samples: { gx: number; gz: number; srcGx: number; srcGz: number; falloff: number }[] = [];

    this.forEachBrushTile(cx, cz, brush, 0.65, (gx, gz, falloff) => {
      const dx = gx - cx;
      const dz = gz - cz;
      const swirlAngle = 0.42 * falloff;
      const cos = Math.cos(swirlAngle);
      const sin = Math.sin(swirlAngle);
      const rx = cx + Math.round(dx * cos - dz * sin);
      const rz = cz + Math.round(dx * sin + dz * cos);
      if (this.world.inBounds(rx, rz)) {
        samples.push({ gx, gz, srcGx: rx, srcGz: rz, falloff });
      }
    });

    // Snapshot before mutating so swirl rotates coherently
    const snapElev = new Float32Array(samples.length);
    const snapTile = new Uint8Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const sIdx = this.world.index(s.srcGx, s.srcGz);
      snapElev[i] = this.world.elevation[sIdx];
      snapTile[i] = this.world.tileTypes[sIdx];
    }

    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const jitter = (Math.random() - 0.5) * 0.95 * s.falloff;
      const nextElev = clamp(snapElev[i] + jitter, 0.2, 15.5);
      this.world.setTile(s.gx, s.gz, snapTile[i] as TileId, nextElev);
      // Re-normalize water/land consistency via tiny modifyElevation
      this.world.modifyElevation(s.gx, s.gz, 0);
      if (this.world.isWater(s.gx, s.gz)) {
        const idx = this.world.index(s.gx, s.gz);
        if (this.world.buildingId[idx] > 0) {
          this.sim.destroyBuilding(this.world.buildingId[idx]);
        }
      }
    }

    if (r >= 1) {
      const wp = this.toWorld(cx, cz);
      eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.6, wz: wp.z, color: '#a855f7', count: 5 });
    }
    eventBus.emit('sound', 'sculpt');
  }

  private applyBiomePaint(
    cx: number,
    cz: number,
    brush: BrushConfig,
    kind: 'soil' | 'sand',
  ): void {
    this.forEachBrushTile(cx, cz, brush, 0.5, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const curElev = this.world.elevation[idx];
      this.world.setFire(gx, gz, 0);
      this.world.setRadiation(gx, gz, 0);

      if (kind === 'soil') {
        const targetElev = curElev <= WATER_LEVEL ? WATER_LEVEL + 0.85 : Math.min(curElev, 8.5);
        this.world.setTile(gx, gz, TileId.Grass, targetElev);
      } else {
        const targetElev = curElev <= WATER_LEVEL ? WATER_LEVEL + 0.45 : clamp(curElev, WATER_LEVEL + 0.25, 6.8);
        this.world.setTile(gx, gz, TileId.Sand, targetElev);
        const prop = this.world.props[idx] as PropId;
        if (prop === PropId.TreeOak || prop === PropId.TreePine || prop === PropId.TreeEnchanted) {
          this.world.setProp(gx, gz, PropId.None, 0);
        }
      }
    });

    eventBus.emit('sound', 'sculpt');
  }

  private applyForest(cx: number, cz: number, brush: BrushConfig): void {
    let sprouted = 0;

    this.forEachBrushTile(cx, cz, brush, 0.48, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const tile = this.world.tileTypes[idx] as TileId;
      const elev = this.world.elevation[idx];
      this.world.setFire(gx, gz, 0);

      if (tile === TileId.DeepWater || tile === TileId.ShallowWater) {
        return; // Don't sprout trees underwater
      }

      let treeProp: PropId = PropId.TreeOak;
      if (tile === TileId.Sand) {
        treeProp = PropId.TreePalm;
      } else if (tile === TileId.Snow || tile === TileId.SnowPeak) {
        treeProp = PropId.TreePine;
      } else if (tile === TileId.Enchanted) {
        treeProp = PropId.TreeEnchanted;
      } else {
        const nextElev = Math.min(elev, 8.8);
        this.world.setTile(gx, gz, TileId.Forest, nextElev);
        treeProp = elev > 7.2 || gz < this.world.height * 0.22 ? PropId.TreePine : PropId.TreeOak;
      }

      if (
        this.world.buildingId[idx] <= 0 &&
        this.world.props[idx] === PropId.None &&
        (brush.size <= 1 || Math.random() < 0.48)
      ) {
        this.world.setProp(gx, gz, Math.random() < 0.14 ? PropId.Bush : treeProp, 100);
        sprouted++;
      }
    });

    if (sprouted > 0) {
      const wp = this.toWorld(cx, cz);
      eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.8, wz: wp.z, color: '#22c55e', count: 4 });
    }
    eventBus.emit('sound', 'sculpt');
  }

  private applyEnchanted(cx: number, cz: number, brush: BrushConfig): void {
    this.forEachBrushTile(cx, cz, brush, 0.5, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const elev = this.world.elevation[idx];
      this.world.setFire(gx, gz, 0);
      this.world.setRadiation(gx, gz, 0);

      const targetElev = elev <= WATER_LEVEL ? WATER_LEVEL + 0.9 : Math.min(elev, 9.0);
      this.world.setTile(gx, gz, TileId.Enchanted, targetElev);

      if (this.world.buildingId[idx] <= 0 && this.world.props[idx] === PropId.None) {
        if (brush.size <= 1 || Math.random() < 0.36) {
          this.world.setProp(gx, gz, PropId.TreeEnchanted, 100);
        }
      } else if (
        this.world.props[idx] === PropId.TreeOak ||
        this.world.props[idx] === PropId.TreePine ||
        this.world.props[idx] === PropId.TreePalm
      ) {
        this.world.setProp(gx, gz, PropId.TreeEnchanted, 100);
      }
    });

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.8, wz: wp.z, color: '#2dd4bf', count: 5 });
    eventBus.emit('sound', 'sculpt');
  }

  private applySnow(cx: number, cz: number, brush: BrushConfig): void {
    this.forEachBrushTile(cx, cz, brush, 0.52, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const tile = this.world.tileTypes[idx] as TileId;
      this.world.temperature[idx] = 0.05;
      this.world.setFire(gx, gz, 0);

      if (tile === TileId.Lava) {
        this.world.setTile(gx, gz, TileId.Hills);
      } else if (tile === TileId.DeepWater || tile === TileId.ShallowWater) {
        this.world.setTile(gx, gz, TileId.Ice, WATER_LEVEL);
      } else if (tile === TileId.Mountain || tile === TileId.SnowPeak) {
        this.world.setTile(gx, gz, TileId.SnowPeak);
      } else {
        this.world.setTile(gx, gz, TileId.Snow);
        if (this.world.props[idx] === PropId.TreeOak || this.world.props[idx] === PropId.TreePalm) {
          this.world.setProp(gx, gz, PropId.TreePine, 100);
        }
      }
    });

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.7, wz: wp.z, color: '#e0f2fe', count: 4 });
    eventBus.emit('sound', 'sculpt');
  }

  private applyLava(cx: number, cz: number, brush: BrushConfig, dt: number): void {
    let sizzled = false;

    this.forEachBrushTile(cx, cz, brush, 0.5, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const tile = this.world.tileTypes[idx] as TileId;

      if (tile === TileId.DeepWater || tile === TileId.ShallowWater || tile === TileId.Ice) {
        // Lava meets water -> volcanic stone island + steam!
        this.world.setTile(gx, gz, TileId.Hills, WATER_LEVEL + 0.95);
        this.world.setProp(gx, gz, PropId.Rock, 100);
        sizzled = true;
      } else {
        this.world.setTile(gx, gz, TileId.Lava);
        this.world.setProp(gx, gz, PropId.None, 0);
        this.world.setFire(gx, gz, 0.85);
        this.world.temperature[idx] = 1.0;
      }
    });

    const r = Math.max(1.2, this.getBrushRadius(brush));
    const units = this.sim.getUnitsInRadius(cx, cz, r);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive || u.kind === 'dragon') continue;
      u.traits.add('burning');
      this.sim.damageUnit(u.id, 75 * dt + 8);
    }

    const buildings = this.sim.getBuildingsInRadius(cx, cz, r);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      b.onFire = true;
      this.sim.damageBuilding(b.id, 95 * dt + 10);
    }

    const wp = this.toWorld(cx, cz);
    if (sizzled) {
      eventBus.emit('vfx', { kind: 'smoke', wx: wp.x, wy: wp.y + 0.6, wz: wp.z, count: 6 });
      eventBus.emit('sound', 'water');
    } else {
      eventBus.emit('vfx', { kind: 'fire_burst', wx: wp.x, wy: wp.y + 0.4, wz: wp.z, radius: Math.max(1.2, r * 0.5) });
      eventBus.emit('sound', 'fire');
    }
  }

  // =========================================================================
  // CIVS & CREATURES POWERS
  // =========================================================================

  private applySpawn(
    kind: CreatureKind,
    cx: number,
    cz: number,
    brush: BrushConfig,
    isDrag: boolean,
    dt: number,
    accentColor: string,
  ): void {
    if (isDrag) {
      this.spawnDragAccum += dt;
      if (this.spawnDragAccum < 0.2) return;
      this.spawnDragAccum = 0;
    }

    const count = brush.size <= 1 ? 1 : brush.size <= 3 ? 3 : brush.size <= 6 ? 6 : 10;
    const r = brush.size <= 1 ? 0 : this.getBrushRadius(brush);
    let spawnedCount = 0;

    for (let i = 0; i < count; i++) {
      const spot = this.findWalkableSpawnTile(cx, cz, r, brush.shape);
      if (!spot) continue;
      const unit = this.sim.spawnUnit(kind, spot.gx, spot.gz);
      if (unit) {
        spawnedCount++;
        const wp = this.toWorld(unit.x, unit.z);
        eventBus.emit('vfx', {
          kind: 'sparkle',
          wx: wp.x,
          wy: wp.y + 0.7,
          wz: wp.z,
          color: accentColor,
          count: brush.size <= 1 ? 8 : 4,
        });
      }
    }

    if (spawnedCount > 0) {
      eventBus.emit('sound', 'spawn');

      if (kind === 'zombie') {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        if (now - this.lastZombieHistoryMs > 12000) {
          this.lastZombieHistoryMs = now;
          this.sim.addHistory('disaster', 'The undead plague stirred across the realm!', cx, cz, '#65a30d');
        }
      }
    }
  }

  private applySpawnDragon(cx: number, cz: number): void {
    const dragon = this.sim.spawnUnit('dragon', cx, cz);
    if (!dragon) return;

    const wp = this.toWorld(dragon.x, dragon.z);
    eventBus.emit('vfx', { kind: 'fire_burst', wx: wp.x, wy: wp.y + 2.2, wz: wp.z, radius: 3.2 });
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 2.5, wz: wp.z, color: '#dc2626', count: 14 });
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 0.4, duration: 0.35 });
    eventBus.emit('sound', 'war');
  }

  private findWalkableSpawnTile(
    cx: number,
    cz: number,
    r: number,
    shape: BrushConfig['shape'],
  ): { gx: number; gz: number } | null {
    // Try random candidates within brush
    const attempts = r <= 0.5 ? 1 : 12;
    for (let i = 0; i < attempts; i++) {
      let dx = 0;
      let dz = 0;
      if (r > 0.5) {
        if (shape === 'square') {
          dx = (Math.random() * 2 - 1) * r;
          dz = (Math.random() * 2 - 1) * r;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const dist = Math.sqrt(Math.random()) * (shape === 'scatter' ? r * 1.15 : r);
          dx = Math.cos(ang) * dist;
          dz = Math.sin(ang) * dist;
        }
      }
      const gx = clampInt(Math.round(cx + dx), 0, this.world.width - 1);
      const gz = clampInt(Math.round(cz + dz), 0, this.world.height - 1);
      if (this.world.isWalkable(gx, gz)) {
        return { gx, gz };
      }
    }

    // Friendly fallback: spiral outward up to 5 tiles so clicks near coastlines still work
    const searchR = Math.max(4, Math.ceil(r));
    for (let ring = 1; ring <= searchR; ring++) {
      for (let dz = -ring; dz <= ring; dz++) {
        for (let dx = -ring; dx <= ring; dx++) {
          if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
          const gx = cx + dx;
          const gz = cz + dz;
          if (this.world.inBounds(gx, gz) && this.world.isWalkable(gx, gz)) {
            return { gx, gz };
          }
        }
      }
    }
    return null;
  }

  // =========================================================================
  // NATURE & WEATHER POWERS
  // =========================================================================

  private applyRain(cx: number, cz: number, brush: BrushConfig): void {
    const cloudRadius = clamp(4.5 + brush.size * 0.35, 4.8, 8.2);
    this.weather.spawnRainCloud(cx, cz, this.world, cloudRadius);
    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'splash', wx: wp.x, wy: wp.y + 0.5, wz: wp.z, count: 10 });
  }

  private applyFire(cx: number, cz: number, brush: BrushConfig, dt: number): void {
    this.forEachBrushTile(cx, cz, brush, 0.55, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const tile = this.world.tileTypes[idx] as TileId;

      if (tile === TileId.Ice) {
        this.world.setTile(gx, gz, TileId.ShallowWater, WATER_LEVEL - 0.5);
        return;
      }
      if (tile === TileId.DeepWater || tile === TileId.ShallowWater) {
        return;
      }
      if (tile === TileId.Snow) {
        this.world.setTile(gx, gz, TileId.Grass);
      }
      this.world.setFire(gx, gz, 1.0);
    });

    const r = Math.max(1.2, this.getBrushRadius(brush));
    const units = this.sim.getUnitsInRadius(cx, cz, r);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive || u.kind === 'dragon') continue;
      u.traits.add('burning');
      this.sim.damageUnit(u.id, 30 * dt);
    }

    const buildings = this.sim.getBuildingsInRadius(cx, cz, r);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      b.onFire = true;
      this.sim.damageBuilding(b.id, 35 * dt);
    }

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'fire_burst', wx: wp.x, wy: wp.y + 0.4, wz: wp.z, radius: Math.max(1.5, r * 0.6) });
    eventBus.emit('sound', 'fire');
  }

  private applyLightning(cx: number, cz: number): void {
    const wp = this.toWorld(cx, cz);
    const hitWater = this.world.isWater(cx, cz);

    // 3D bolt, electric shockwave, shake & thunder
    eventBus.emit('vfx', { kind: 'lightning', wx: wp.x, wy: wp.y, wz: wp.z });
    eventBus.emit('vfx', { kind: 'explosion', wx: wp.x, wy: wp.y + 0.2, wz: wp.z, radius: 2.8, color: '#7dd3fc' });
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 0.72, duration: 0.38 });
    eventBus.emit('sound', 'thunder');

    if (hitWater) {
      eventBus.emit('vfx', { kind: 'splash', wx: wp.x, wy: wp.y + 0.3, wz: wp.z, count: 18 });
      eventBus.emit('sound', 'water');
    }

    // Small scorched crater & rim flames
    const craterR = 2.4;
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > craterR) continue;
        const gx = cx + dx;
        const gz = cz + dz;
        if (!this.world.inBounds(gx, gz)) continue;
        const idx = this.world.index(gx, gz);
        const falloff = 1 - dist / (craterR + 0.4);

        this.world.modifyElevation(gx, gz, -1.25 * falloff);
        if (!this.world.isWater(gx, gz)) {
          if (dist <= 1.3) {
            this.world.setTile(gx, gz, TileId.Ash);
            this.world.setProp(gx, gz, PropId.None, 0);
          }
          if (dist <= 2.1 && Math.random() < 0.72) {
            this.world.setFire(gx, gz, 0.9);
          }
        } else if (this.world.buildingId[idx] > 0) {
          this.sim.destroyBuilding(this.world.buildingId[idx]);
        }
      }
    }

    // Shock damage & knockback to units (with classic WorldBox immortal strike easter egg!)
    const units = this.sim.getUnitsInRadius(cx, cz, 3.6);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      const dist = Math.hypot(u.x - cx, u.z - cz);
      const falloff = clamp(1 - dist / 4.0, 0.25, 1);
      this.sim.damageUnit(u.id, 130 * falloff);
      if (u.alive) {
        u.traits.add('burning');
        const ang = Math.atan2(u.z - cz, u.x - cx);
        u.vx += Math.cos(ang) * 5.5 * falloff;
        u.vz += Math.sin(ang) * 5.5 * falloff;
        u.vy = Math.max(u.vy, 5.2 * falloff);
        // Classic WorldBox touch: surviving a direct lightning strike can grant immortality!
        if (dist < 1.8 && Math.random() < 0.25) {
          u.traits.add('immortal');
          eventBus.emit('vfx', {
            kind: 'sparkle',
            wx: wp.x,
            wy: wp.y + 1.2,
            wz: wp.z,
            color: '#facc15',
            count: 10,
          });
        }
      }
    }

    // Blast buildings
    const buildings = this.sim.getBuildingsInRadius(cx, cz, 3.0);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      b.onFire = true;
      this.sim.damageBuilding(b.id, 190);
    }
  }

  private applyTornado(cx: number, cz: number): void {
    this.weather.spawnTornado(cx, cz, this.world, 4.2);
    this.sim.addHistory('disaster', 'A howling Tornado tore across the land!', cx, cz, '#cbd5e1');
  }

  private applyEarthquake(cx: number, cz: number): void {
    const halfLen = 9 + Math.floor(Math.random() * 6); // 18-30 tiles total fault line
    const baseAngle = Math.random() * Math.PI * 2;
    const faultTiles: { gx: number; gz: number; nx: number; nz: number }[] = [];

    // Trace jagged rift in both directions from epicenter
    for (const dir of [-1, 1]) {
      let fx = cx;
      let fz = cz;
      let angle = baseAngle + (dir < 0 ? Math.PI : 0);

      for (let step = 0; step <= halfLen; step++) {
        if (dir === 1 && step === 0) continue; // Avoid duplicating epicenter
        const gx = Math.round(fx);
        const gz = Math.round(fz);
        if (!this.world.inBounds(gx, gz)) break;

        const nx = -Math.sin(angle);
        const nz = Math.cos(angle);
        faultTiles.push({ gx, gz, nx, nz });

        angle += (Math.random() - 0.5) * 0.65;
        fx += Math.cos(angle) * 1.0;
        fz += Math.sin(angle) * 1.0;
      }
    }

    const damagedBuildings = new Set<number>();
    const joltedUnits = new Set<number>();

    for (let i = 0; i < faultTiles.length; i++) {
      const ft = faultTiles[i];

      // Center chasm cracks downward
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = ft.gx + dx;
          const tz = ft.gz + dz;
          if (!this.world.inBounds(tx, tz)) continue;
          const sideDot = dx * ft.nx + dz * ft.nz;
          const idx = this.world.index(tx, tz);

          if (Math.abs(sideDot) < 0.45) {
            // Rift fissure drops
            this.world.modifyElevation(tx, tz, -(1.3 + Math.random() * 1.1));
            this.world.setProp(tx, tz, PropId.None, 0);
          } else if (sideDot > 0) {
            // Uplifted tectonic ridge
            this.world.modifyElevation(tx, tz, 1.5 + Math.random() * 1.3);
            if (this.world.props[idx] !== PropId.None && Math.random() < 0.6) {
              this.world.setProp(tx, tz, PropId.None, 0);
            }
          } else {
            // Opposite jagged shoulder
            this.world.modifyElevation(tx, tz, -(0.6 + Math.random() * 0.9));
          }

          if (this.world.isWater(tx, tz) && this.world.buildingId[idx] > 0) {
            this.sim.destroyBuilding(this.world.buildingId[idx]);
          }
        }
      }

      // Collapse buildings along fault
      const nearB = this.sim.getBuildingsInRadius(ft.gx, ft.gz, 2.2);
      for (let j = 0; j < nearB.length; j++) {
        const b = nearB[j];
        if (!b.alive || damagedBuildings.has(b.id)) continue;
        damagedBuildings.add(b.id);
        this.sim.damageBuilding(b.id, 280);
      }

      // Toss & injure units along fault
      const nearU = this.sim.getUnitsInRadius(ft.gx, ft.gz, 2.8);
      for (let j = 0; j < nearU.length; j++) {
        const u = nearU[j];
        if (!u.alive || joltedUnits.has(u.id)) continue;
        joltedUnits.add(u.id);
        if (u.kind !== 'dragon') {
          u.vy = Math.max(u.vy, 5.0 + Math.random() * 3.8);
          u.vx += (Math.random() - 0.5) * 4.5;
          u.vz += (Math.random() - 0.5) * 4.5;
        }
        this.sim.damageUnit(u.id, 28 + Math.random() * 18);
      }

      // Dust plumes spaced along the fissure
      if (i % 3 === 0) {
        const wp = this.toWorld(ft.gx, ft.gz);
        eventBus.emit('vfx', { kind: 'smoke', wx: wp.x, wy: wp.y + 0.5, wz: wp.z, count: 5 });
      }
    }

    const centerWp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'earthquake', wx: centerWp.x, wy: centerWp.y, wz: centerWp.z, radius: 11 });
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 1.05, duration: 0.85 });
    eventBus.emit('sound', 'earthquake');
    this.sim.addHistory('disaster', 'A violent Earthquake split the earth!', cx, cz, '#a16207');
  }

  private applyFreeze(cx: number, cz: number, brush: BrushConfig, dt: number): void {
    this.forEachBrushTile(cx, cz, brush, 0.55, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const tile = this.world.tileTypes[idx] as TileId;
      this.world.temperature[idx] = 0.0;
      this.world.setFire(gx, gz, 0);

      if (tile === TileId.DeepWater || tile === TileId.ShallowWater) {
        this.world.setTile(gx, gz, TileId.Ice, WATER_LEVEL);
      } else if (tile === TileId.Lava) {
        this.world.setTile(gx, gz, TileId.Hills);
      } else if (tile === TileId.Mountain || tile === TileId.SnowPeak) {
        this.world.setTile(gx, gz, TileId.SnowPeak);
      } else if (tile !== TileId.Ice) {
        this.world.setTile(gx, gz, TileId.Snow);
        if (this.world.props[idx] === PropId.TreeOak || this.world.props[idx] === PropId.TreePalm) {
          this.world.setProp(gx, gz, PropId.TreePine, 100);
        }
      }
    });

    const r = Math.max(1.2, this.getBrushRadius(brush));
    const units = this.sim.getUnitsInRadius(cx, cz, r);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      u.traits.delete('burning');
      this.sim.damageUnit(u.id, 14 * dt);
    }

    const buildings = this.sim.getBuildingsInRadius(cx, cz, r);
    for (let i = 0; i < buildings.length; i++) {
      buildings[i].onFire = false;
    }

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.8, wz: wp.z, color: '#7dd3fc', count: 7 });
    eventBus.emit('sound', 'rain');
  }

  // =========================================================================
  // DESTRUCTION POWERS (PROJECTILES + ACID + ERASER)
  // =========================================================================

  private launchFallingProjectile(kind: 'bomb' | 'meteor' | 'nuke', cx: number, cz: number): void {
    const ty = this.world.getSurfaceY(cx, cz);
    let sx = cx;
    let sz = cz;
    let sy = ty + 24;
    let duration = 0.52;
    let arcHeight = 3.5;
    let radius = 4.2;
    let damage = 190;
    let color = '#f43f5e';

    if (kind === 'meteor') {
      // Dramatic diagonal streak from high heavens
      const angle = Math.PI * 0.25 + (Math.random() - 0.5) * 0.9;
      sx = cx - Math.cos(angle) * 20;
      sz = cz - Math.sin(angle) * 20;
      sy = ty + 44;
      duration = 0.88;
      arcHeight = 2.0;
      radius = 7.0;
      damage = 420;
      color = '#ff5a1f';
      eventBus.emit('sound', 'meteor');
    } else if (kind === 'nuke') {
      // High-altitude warhead descent
      sx = cx + (Math.random() - 0.5) * 4;
      sz = cz + (Math.random() - 0.5) * 4;
      sy = ty + 48;
      duration = 1.05;
      arcHeight = 0;
      radius = 12.5;
      damage = 980;
      color = '#dc2626';
      eventBus.emit('sound', 'meteor');
    } else {
      // TNT bomb high arc drop
      sx = cx + (Math.random() - 0.5) * 3.5;
      sz = cz + (Math.random() - 0.5) * 3.5;
      sy = ty + 20;
      duration = 0.48;
      arcHeight = 3.0;
      radius = 4.2;
      damage = 200;
      color = '#f43f5e';
      eventBus.emit('sound', 'arrow');
    }

    const proj: ActiveProjectile = {
      id: this.nextProjectileId++,
      kind,
      x: sx,
      y: sy,
      z: sz,
      sx,
      sy,
      sz,
      tx: cx,
      ty,
      tz: cz,
      color,
      damage,
      radius,
      progress: 0,
      duration,
      arcHeight,
      alive: true,
    };

    this.projectiles.push(proj);
  }

  private updateProjectiles(dt: number): void {
    if (this.projectiles.length === 0) return;

    this.trailAccum += dt;
    const emitTrail = this.trailAccum >= 0.045;
    if (emitTrail) this.trailAccum = 0;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }

      p.progress = Math.min(1, p.progress + dt / p.duration);
      const t = p.progress;
      // Accelerating gravity feel for bombs/nukes, blistering speed for meteors
      const ease = p.kind === 'meteor' ? t * (0.6 + 0.4 * t) : t * t * 0.45 + t * 0.55;

      p.x = p.sx + (p.tx - p.sx) * ease;
      p.z = p.sz + (p.tz - p.sz) * ease;
      p.y = p.sy + (p.ty - p.sy) * ease + Math.sin(ease * Math.PI) * p.arcHeight;

      if (emitTrail) {
        const wx = p.x - this.world.width * 0.5 + 0.5;
        const wz = p.z - this.world.height * 0.5 + 0.5;
        if (p.kind === 'meteor') {
          eventBus.emit('vfx', { kind: 'fire_burst', wx, wy: p.y, wz, radius: 1.6 });
          eventBus.emit('vfx', { kind: 'smoke', wx, wy: p.y + 0.4, wz, count: 3 });
        } else {
          eventBus.emit('vfx', { kind: 'smoke', wx, wy: p.y + 0.5, wz, count: 2 });
        }
      }

      if (p.progress >= 1) {
        p.alive = false;
        this.projectiles.splice(i, 1);
        const cx = clampInt(Math.round(p.tx), 0, this.world.width - 1);
        const cz = clampInt(Math.round(p.tz), 0, this.world.height - 1);

        if (p.kind === 'bomb') {
          this.detonateBomb(cx, cz);
        } else if (p.kind === 'meteor') {
          this.detonateMeteor(cx, cz);
        } else if (p.kind === 'nuke') {
          this.detonateNuke(cx, cz);
        }
      }
    }
  }

  private detonateBomb(cx: number, cz: number): void {
    const craterR = 3.8;
    const hitWater = this.world.isWater(cx, cz);

    for (let dz = -4; dz <= 4; dz++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > craterR) continue;
        const gx = cx + dx;
        const gz = cz + dz;
        if (!this.world.inBounds(gx, gz)) continue;
        const idx = this.world.index(gx, gz);
        const falloff = 1 - dist / (craterR + 0.3);

        this.world.modifyElevation(gx, gz, -2.8 * falloff * falloff);
        this.world.setProp(gx, gz, PropId.None, 0);

        if (!this.world.isWater(gx, gz)) {
          if (dist <= craterR * 0.78) {
            this.world.setTile(gx, gz, TileId.Ash);
          }
          if (dist >= craterR * 0.4 && Math.random() < 0.45) {
            this.world.setFire(gx, gz, 0.8);
          }
        } else if (this.world.buildingId[idx] > 0) {
          this.sim.destroyBuilding(this.world.buildingId[idx]);
        }
      }
    }

    this.blastUnitsAndBuildings(cx, cz, 5.2, 200, 4.6, 260, 7.5, true);

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'explosion', wx: wp.x, wy: wp.y + 0.2, wz: wp.z, radius: 4.8, color: '#fb923c' });
    if (hitWater) {
      eventBus.emit('vfx', { kind: 'splash', wx: wp.x, wy: wp.y + 0.4, wz: wp.z, count: 20 });
    }
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 0.72, duration: 0.45 });
    eventBus.emit('sound', 'explosion');
  }

  private detonateMeteor(cx: number, cz: number): void {
    const craterR = 6.6;
    const rInt = Math.ceil(craterR + 1);

    for (let dz = -rInt; dz <= rInt; dz++) {
      for (let dx = -rInt; dx <= rInt; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > craterR + 1.2) continue;
        const gx = cx + dx;
        const gz = cz + dz;
        if (!this.world.inBounds(gx, gz)) continue;
        const idx = this.world.index(gx, gz);

        if (dist <= craterR) {
          const falloff = 1 - dist / (craterR + 0.3);
          this.world.modifyElevation(gx, gz, -4.2 * falloff * falloff);
          this.world.setProp(gx, gz, PropId.None, 0);

          if (dist <= 2.3) {
            // Molten core at ground zero!
            const lavaElev = Math.max(this.world.elevation[idx], WATER_LEVEL + 0.25);
            this.world.setTile(gx, gz, TileId.Lava, lavaElev);
            this.world.setFire(gx, gz, 1.0);
          } else if (!this.world.isWater(gx, gz)) {
            this.world.setTile(gx, gz, TileId.Ash);
            if (Math.random() < 0.65) {
              this.world.setFire(gx, gz, 0.95);
            }
          } else if (this.world.buildingId[idx] > 0) {
            this.sim.destroyBuilding(this.world.buildingId[idx]);
          }
        } else if (!this.world.isWater(gx, gz)) {
          // Outer fiery shock ring
          if (Math.random() < 0.6) {
            this.world.setFire(gx, gz, 0.85);
          }
        }
      }
    }

    this.blastUnitsAndBuildings(cx, cz, 9.0, 420, 8.0, 480, 11.0, true);

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'explosion', wx: wp.x, wy: wp.y + 0.3, wz: wp.z, radius: 8.8, color: '#ff5a1f' });
    eventBus.emit('vfx', { kind: 'fire_burst', wx: wp.x, wy: wp.y + 0.6, wz: wp.z, radius: 7.2 });
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 1.3, duration: 0.85 });
    eventBus.emit('sound', 'explosion');
    this.sim.addHistory('disaster', 'A blazing Meteor struck the world!', cx, cz, '#ea580c');
  }

  private detonateNuke(cx: number, cz: number): void {
    const craterR = 10.8;
    const radR = 13.8;
    const rInt = Math.ceil(radR);

    for (let dz = -rInt; dz <= rInt; dz++) {
      for (let dx = -rInt; dx <= rInt; dx++) {
        const dist = Math.hypot(dx, dz);
        if (dist > radR) continue;
        const gx = cx + dx;
        const gz = cz + dz;
        if (!this.world.inBounds(gx, gz)) continue;
        const idx = this.world.index(gx, gz);

        if (dist <= craterR) {
          const falloff = 1 - dist / (craterR + 0.4);
          this.world.modifyElevation(gx, gz, -5.4 * falloff * falloff);
          this.world.setProp(gx, gz, PropId.None, 0);

          if (!this.world.isWater(gx, gz)) {
            this.world.setTile(gx, gz, TileId.Ash);
            if (dist > craterR * 0.45 && Math.random() < 0.55) {
              this.world.setFire(gx, gz, 1.0);
            }
          } else if (this.world.buildingId[idx] > 0) {
            this.sim.destroyBuilding(this.world.buildingId[idx]);
          }
        } else {
          // Outer scorched fallout zone
          if (!this.world.isWater(gx, gz)) {
            if (Math.random() < 0.65) {
              this.world.setTile(gx, gz, TileId.Ash);
              this.world.setProp(gx, gz, PropId.None, 0);
            }
            if (Math.random() < 0.4) {
              this.world.setFire(gx, gz, 0.85);
            }
          }
        }

        const radIntensity = clamp(1 - dist / radR, 0.25, 1.0);
        this.world.setRadiation(gx, gz, Math.max(this.world.radiation[idx], radIntensity));
      }
    }

    this.blastUnitsAndBuildings(cx, cz, 15.0, 980, 13.5, 950, 15.0, true);

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', {
      kind: 'explosion',
      wx: wp.x,
      wy: wp.y + 0.4,
      wz: wp.z,
      radius: 13.5,
      color: '#ff7b00',
      isNuke: true,
    });
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 1.85, duration: 1.4 });
    eventBus.emit('sound', 'nuke');
    this.sim.addHistory('disaster', 'A Tsar Bomba detonated, leaving glowing fallout!', cx, cz, '#dc2626');
  }

  private blastUnitsAndBuildings(
    cx: number,
    cz: number,
    unitRadius: number,
    maxUnitDamage: number,
    buildingRadius: number,
    maxBuildingDamage: number,
    knockbackSpeed: number,
    ignite: boolean,
  ): void {
    const units = this.sim.getUnitsInRadius(cx, cz, unitRadius);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      const dist = Math.hypot(u.x - cx, u.z - cz);
      const falloff = clamp(1 - dist / (unitRadius + 0.5), 0.12, 1);
      this.sim.damageUnit(u.id, maxUnitDamage * falloff);
      if (u.alive) {
        if (ignite) u.traits.add('burning');
        const ang = Math.atan2(u.z - cz, u.x - cx);
        u.vx += Math.cos(ang) * knockbackSpeed * falloff;
        u.vz += Math.sin(ang) * knockbackSpeed * falloff;
        if (u.kind !== 'dragon') {
          u.vy = Math.max(u.vy, knockbackSpeed * 0.75 * falloff);
        }
      }
    }

    const buildings = this.sim.getBuildingsInRadius(cx, cz, buildingRadius);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      const dist = Math.hypot(b.gx - cx, b.gz - cz);
      const falloff = clamp(1 - dist / (buildingRadius + 0.5), 0.18, 1);
      if (ignite) b.onFire = true;
      this.sim.damageBuilding(b.id, maxBuildingDamage * falloff);
    }
  }

  private applyAcid(cx: number, cz: number, brush: BrushConfig, dt: number): void {
    this.forEachBrushTile(cx, cz, brush, 0.55, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      const tile = this.world.tileTypes[idx] as TileId;
      if (tile === TileId.DeepWater || tile === TileId.ShallowWater) {
        this.world.setRadiation(gx, gz, Math.min(1, this.world.radiation[idx] + 0.45));
        return;
      }

      this.world.setProp(gx, gz, PropId.None, 0);
      this.world.modifyElevation(gx, gz, -0.18 * dt * 8);
      if (!this.world.isWater(gx, gz)) {
        this.world.setTile(gx, gz, Math.random() < 0.55 ? TileId.Ash : TileId.Swamp);
      }
      this.world.setRadiation(gx, gz, Math.min(1, this.world.radiation[idx] + 0.65));
    });

    const r = Math.max(1.2, this.getBrushRadius(brush));
    const units = this.sim.getUnitsInRadius(cx, cz, r);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      u.traits.add('infected');
      this.sim.damageUnit(u.id, 55 * dt + 6);
    }

    const buildings = this.sim.getBuildingsInRadius(cx, cz, r);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      this.sim.damageBuilding(b.id, 130 * dt + 12);
    }

    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.5, wz: wp.z, color: '#a3e635', count: 7 });
    eventBus.emit('sound', 'water');
  }

  private applyEraser(cx: number, cz: number, brush: BrushConfig): void {
    const r = Math.max(1.2, this.getBrushRadius(brush));
    let erased = 0;

    const units = this.sim.getUnitsInRadius(cx, cz, r);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      const wp = this.toWorld(u.x, u.z);
      this.sim.killUnit(u.id);
      eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.6, wz: wp.z, color: '#c084fc', count: 5 });
      erased++;
    }

    const buildings = this.sim.getBuildingsInRadius(cx, cz, r);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      const wp = this.toWorld(b.gx, b.gz);
      this.sim.destroyBuilding(b.id);
      eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 0.9, wz: wp.z, color: '#c084fc', count: 6 });
      erased++;
    }

    this.forEachBrushTile(cx, cz, brush, 0.7, (gx, gz) => {
      const idx = this.world.index(gx, gz);
      if (this.world.props[idx] === PropId.Ruins) {
        this.world.setProp(gx, gz, PropId.None, 0);
        erased++;
      }
      if (this.world.fire[idx] > 0) {
        this.world.setFire(gx, gz, 0);
      }
      if (this.world.radiation[idx] > 0) {
        this.world.setRadiation(gx, gz, 0);
      }
    });

    if (erased > 0) {
      eventBus.emit('sound', 'click');
    }
  }

  // =========================================================================
  // KINGDOMS & GOD HAND POWERS
  // =========================================================================

  private applyInspect(gx: number, gz: number, cx: number, cz: number): SelectionTarget {
    eventBus.emit('sound', 'click');

    // 1. Prefer nearest living unit close to cursor
    const unit = this.sim.getNearestUnit(gx, gz, 2.3);
    if (unit && unit.alive) {
      return { kind: 'unit', id: unit.id };
    }

    // 2. Building directly under cursor (or very close) -> its village or kingdom
    const building =
      this.sim.getBuildingAt(cx, cz) ?? this.sim.getBuildingsInRadius(gx, gz, 1.8)[0] ?? null;
    if (building && building.alive) {
      if (building.villageId > 0) {
        return { kind: 'village', id: building.villageId };
      }
      if (building.kingdomId > 0) {
        return { kind: 'kingdom', id: building.kingdomId };
      }
    }

    // 3. Village territory
    const village = this.sim.getVillageAt(cx, cz);
    if (village && village.alive) {
      return { kind: 'village', id: village.id };
    }

    // 4. Kingdom territory
    const kingdom = this.sim.getKingdomAt(cx, cz);
    if (kingdom && kingdom.alive) {
      return { kind: 'kingdom', id: kingdom.id };
    }

    return null;
  }

  private applyMagnet(gx: number, gz: number, brush: BrushConfig, _dt: number): void {
    this.magnetActive = true;
    this.magnetGx = clamp(gx, 1, this.world.width - 2);
    this.magnetGz = clamp(gz, 1, this.world.height - 2);

    const pickupRadius = Math.max(2.6, this.getBrushRadius(brush) + 1.2);
    if (this.magnetUnitIds.length < MAX_MAGNET_UNITS) {
      const heldSet = new Set(this.magnetUnitIds);
      const nearby = this.sim.getUnitsInRadius(this.magnetGx, this.magnetGz, pickupRadius);
      for (let i = 0; i < nearby.length && this.magnetUnitIds.length < MAX_MAGNET_UNITS; i++) {
        const u = nearby[i];
        if (!u.alive || heldSet.has(u.id)) continue;
        u.state = 'grabbed';
        u.vx = 0;
        u.vz = 0;
        u.vy = 0;
        heldSet.add(u.id);
        this.magnetUnitIds.push(u.id);
      }
    }

    const wp = this.toWorld(this.magnetGx, this.magnetGz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 3.4, wz: wp.z, color: '#ec4899', count: 3 });
    eventBus.emit('sound', 'magnet');
  }

  private updateMagnetOrb(dt: number): void {
    this.magnetAngle += dt * 3.6;
    const groundY = this.world.getInterpolatedY(this.magnetGx, this.magnetGz);
    const orbCenterY = groundY + 3.6;

    for (let i = this.magnetUnitIds.length - 1; i >= 0; i--) {
      const u = this.sim.units.get(this.magnetUnitIds[i]);
      if (!u || !u.alive) {
        this.magnetUnitIds.splice(i, 1);
        continue;
      }

      u.state = 'grabbed';
      const total = Math.max(1, this.magnetUnitIds.length);
      const ringAngle = this.magnetAngle + (i / total) * Math.PI * 2;
      const ringRadius = total === 1 ? 0.25 : 0.65 + (i % 3) * 0.42;
      const targetX = clamp(this.magnetGx + Math.cos(ringAngle) * ringRadius, 1, this.world.width - 2);
      const targetZ = clamp(this.magnetGz + Math.sin(ringAngle) * ringRadius, 1, this.world.height - 2);
      const targetY = orbCenterY + Math.sin(this.magnetAngle * 1.6 + i * 1.1) * 0.65;

      const lerpRate = Math.min(1, dt * 11);
      u.x += (targetX - u.x) * lerpRate;
      u.z += (targetZ - u.z) * lerpRate;
      u.y += (targetY - u.y) * lerpRate;
      u.vx = 0;
      u.vz = 0;
      u.vy = 0;
      u.facing = ringAngle + Math.PI * 0.5;
    }
  }

  private releaseMagnetUnits(gx: number, gz: number): void {
    const dropGx = clamp(gx, 1, this.world.width - 2);
    const dropGz = clamp(gz, 1, this.world.height - 2);
    const released = this.magnetUnitIds.length;

    for (let i = 0; i < this.magnetUnitIds.length; i++) {
      const u = this.sim.units.get(this.magnetUnitIds[i]);
      if (!u || !u.alive) continue;

      const angle = (i / Math.max(1, released)) * Math.PI * 2 + Math.random() * 0.5;
      const spread = released <= 1 ? 0.2 : 0.6 + Math.random() * 1.8;
      u.x = clamp(dropGx + Math.cos(angle) * spread, 1, this.world.width - 2);
      u.z = clamp(dropGz + Math.sin(angle) * spread, 1, this.world.height - 2);
      u.state = u.kind === 'dragon' ? 'flying' : 'idle';
      u.vx = Math.cos(angle) * (1.8 + Math.random() * 2.2);
      u.vz = Math.sin(angle) * (1.8 + Math.random() * 2.2);
      u.vy = 1.6 + Math.random() * 1.8;
      u.targetX = null;
      u.targetZ = null;
    }

    if (released > 0) {
      const wp = this.toWorld(dropGx, dropGz);
      eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 1.8, wz: wp.z, color: '#ec4899', count: 12 });
      eventBus.emit('sound', 'spawn');
    }

    this.magnetUnitIds.length = 0;
    this.magnetActive = false;
  }

  private applyBlessing(cx: number, cz: number, brush: BrushConfig, dt: number): void {
    const r = Math.max(1.8, this.getBrushRadius(brush) + 0.6);
    const units = this.sim.getUnitsInRadius(cx, cz, r);
    let blessedAny = false;
    let sparkleCount = 0;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      blessedAny = true;

      // Cleanse negative afflictions
      u.traits.delete('infected');
      u.traits.delete('madness');
      u.traits.delete('burning');

      let newlyBlessed = false;
      if (!u.traits.has('blessed')) {
        u.traits.add('blessed');
        u.maxHp = Math.round(u.maxHp * 1.45);
        u.attack = Math.round(u.attack * 1.35);
        u.defense += 4;
        u.scale = Math.min(u.scale * 1.15, 2.8);
        newlyBlessed = true;
      }
      u.hp = u.maxHp;

      if (newlyBlessed || (sparkleCount < 6 && Math.random() < 0.35)) {
        sparkleCount++;
        const wp = this.toWorld(u.x, u.z);
        eventBus.emit('vfx', {
          kind: 'sparkle',
          wx: wp.x,
          wy: wp.y + 0.9,
          wz: wp.z,
          color: '#facc15',
          count: newlyBlessed ? 8 : 3,
        });
      }
    }

    // Also mend & extinguish friendly structures
    const buildings = this.sim.getBuildingsInRadius(cx, cz, r);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (!b.alive) continue;
      b.onFire = false;
      b.hp = Math.min(b.maxHp, b.hp + 90 * dt + 20);
    }

    const centerWp = this.toWorld(cx, cz);
    if (!blessedAny) {
      eventBus.emit('vfx', { kind: 'sparkle', wx: centerWp.x, wy: centerWp.y + 0.9, wz: centerWp.z, color: '#facc15', count: 6 });
    }
    eventBus.emit('sound', 'bless');
  }

  private applyMadness(cx: number, cz: number, brush: BrushConfig): void {
    const r = Math.max(1.8, this.getBrushRadius(brush) + 0.6);
    const units = this.sim.getUnitsInRadius(cx, cz, r);
    let sparkleCount = 0;

    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      let newlyMad = false;
      if (!u.traits.has('madness')) {
        u.traits.add('madness');
        u.targetUnitId = null;
        u.targetBuildingId = null;
        newlyMad = true;
      }
      if (newlyMad || (sparkleCount < 6 && Math.random() < 0.3)) {
        sparkleCount++;
        const wp = this.toWorld(u.x, u.z);
        eventBus.emit('vfx', {
          kind: 'sparkle',
          wx: wp.x,
          wy: wp.y + 0.9,
          wz: wp.z,
          color: '#c026d3',
          count: newlyMad ? 7 : 3,
        });
      }
    }

    const centerWp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: centerWp.x, wy: centerWp.y + 0.7, wz: centerWp.z, color: '#c026d3', count: 5 });
    eventBus.emit('sound', 'war');
  }

  private applySpite(cx: number, cz: number): void {
    const kingdom = this.findKingdomNear(cx, cz);
    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 1.2, wz: wp.z, color: '#ef4444', count: 14 });

    if (!kingdom) {
      eventBus.emit('sound', 'click');
      return;
    }

    const target = this.findNearestOtherKingdom(kingdom, (other) => {
      return kingdom.relations[other.id] !== 'war' && other.relations[kingdom.id] !== 'war';
    });

    if (target) {
      this.sim.declareWar(kingdom.id, target.id, 'Divine Spite');
      eventBus.emit('sound', 'war');
    } else {
      eventBus.emit('sound', 'war');
    }
  }

  private applyFriendship(cx: number, cz: number): void {
    const kingdom = this.findKingdomNear(cx, cz);
    const wp = this.toWorld(cx, cz);
    eventBus.emit('vfx', { kind: 'sparkle', wx: wp.x, wy: wp.y + 1.2, wz: wp.z, color: '#34d399', count: 16 });

    if (!kingdom) {
      eventBus.emit('sound', 'click');
      return;
    }

    let brokered = false;
    for (const other of this.sim.kingdoms.values()) {
      if (!other.alive || other.id === kingdom.id) continue;
      if (kingdom.relations[other.id] === 'war' || other.relations[kingdom.id] === 'war') {
        if (this.sim.makePeace(kingdom.id, other.id, 'Divine Peace Dove')) {
          brokered = true;
        }
      }
    }

    // If already at peace with everyone, forge an alliance with the nearest peaceful neighbor
    if (!brokered) {
      const friend = this.findNearestOtherKingdom(kingdom, (other) => {
        return kingdom.relations[other.id] !== 'alliance';
      });
      if (friend) {
        this.sim.setRelation(kingdom.id, friend.id, 'alliance');
        this.sim.addHistory(
          'peace',
          `${kingdom.name} and ${friend.name} forged a golden Alliance!`,
          cx,
          cz,
          '#34d399',
        );
      }
    }

    eventBus.emit('sound', 'bless');
  }

  private findKingdomNear(cx: number, cz: number): Kingdom | null {
    const direct = this.sim.getKingdomAt(cx, cz);
    if (direct && direct.alive) return direct;

    // Fallback to nearest civilized unit or village within 8 tiles
    const units = this.sim.getUnitsInRadius(cx, cz, 7);
    let bestUnit: Unit | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive || u.kingdomId <= 0) continue;
      const d = Math.hypot(u.x - cx, u.z - cz);
      if (d < bestDist) {
        bestDist = d;
        bestUnit = u;
      }
    }
    if (bestUnit) {
      const k = this.sim.kingdoms.get(bestUnit.kingdomId);
      if (k && k.alive) return k;
    }

    let bestKingdom: Kingdom | null = null;
    let bestVDist = 14;
    for (const v of this.sim.villages.values()) {
      if (!v.alive || v.kingdomId <= 0) continue;
      const d = Math.hypot(v.centerX - cx, v.centerZ - cz);
      if (d < bestVDist) {
        const k = this.sim.kingdoms.get(v.kingdomId);
        if (k && k.alive) {
          bestVDist = d;
          bestKingdom = k;
        }
      }
    }
    return bestKingdom;
  }

  private getKingdomAnchor(k: Kingdom): { x: number; z: number } {
    if (k.capitalVillageId !== null) {
      const cap = this.sim.villages.get(k.capitalVillageId);
      if (cap && cap.alive) return { x: cap.centerX, z: cap.centerZ };
    }
    for (let i = 0; i < k.villageIds.length; i++) {
      const v = this.sim.villages.get(k.villageIds[i]);
      if (v && v.alive) return { x: v.centerX, z: v.centerZ };
    }
    return { x: this.world.width * 0.5, z: this.world.height * 0.5 };
  }

  private findNearestOtherKingdom(
    source: Kingdom,
    predicate: (k: Kingdom) => boolean,
  ): Kingdom | null {
    const srcPos = this.getKingdomAnchor(source);
    let best: Kingdom | null = null;
    let bestDist = Infinity;

    for (const other of this.sim.kingdoms.values()) {
      if (!other.alive || other.id === source.id) continue;
      if (!predicate(other)) continue;
      const pos = this.getKingdomAnchor(other);
      const d = Math.hypot(pos.x - srcPos.x, pos.z - srcPos.z);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function clampInt(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}
