import { eventBus } from '../events';
import { ActiveWeather, ISimulation, IWorldGrid, PropId, TileId } from '../types';

interface WeatherRuntime {
  data: ActiveWeather;
  effectAccum: number;
  soundAccum: number;
  wanderAngle: number;
  wanderRate: number;
}

const MAX_RAIN_CLOUDS = 10;
const MAX_TORNADOES = 6;

export class WeatherManager {
  private entries: WeatherRuntime[] = [];
  private nextId = 1;

  spawnRainCloud(gx: number, gz: number, world: IWorldGrid, radius = 5.5): ActiveWeather {
    this.enforceLimit('rain_cloud', MAX_RAIN_CLOUDS);

    // Pick a pleasant breeze vector biased slightly toward the world center
    const cx = world.width * 0.5;
    const cz = world.height * 0.5;
    const toCenter = Math.atan2(cz - gz, cx - gx);
    const angle = toCenter + (Math.random() - 0.5) * 1.4;
    const speed = 1.3 + Math.random() * 0.9;
    const ttl = 18 + Math.random() * 8;

    const weather: ActiveWeather = {
      id: this.nextId++,
      kind: 'rain_cloud',
      x: clamp(gx, 2, world.width - 3),
      z: clamp(gz, 2, world.height - 3),
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      radius,
      ttl,
      maxTtl: ttl,
    };

    this.entries.push({
      data: weather,
      effectAccum: 0,
      soundAccum: 0,
      wanderAngle: angle,
      wanderRate: (Math.random() - 0.5) * 0.25,
    });

    eventBus.emit('sound', 'rain');
    return weather;
  }

  spawnTornado(gx: number, gz: number, world: IWorldGrid, radius = 4.2): ActiveWeather {
    this.enforceLimit('tornado', MAX_TORNADOES);

    const cx = world.width * 0.5;
    const cz = world.height * 0.5;
    const toCenter = Math.atan2(cz - gz, cx - gx);
    const angle = toCenter + (Math.random() - 0.5) * 1.6;
    const speed = 3.2 + Math.random() * 1.4;
    const ttl = 14 + Math.random() * 6;

    const weather: ActiveWeather = {
      id: this.nextId++,
      kind: 'tornado',
      x: clamp(gx, 2, world.width - 3),
      z: clamp(gz, 2, world.height - 3),
      vx: Math.cos(angle) * speed,
      vz: Math.sin(angle) * speed,
      radius,
      ttl,
      maxTtl: ttl,
    };

    this.entries.push({
      data: weather,
      effectAccum: 0,
      soundAccum: 0,
      wanderAngle: angle,
      wanderRate: (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.45),
    });

    const wp = world.gridToWorld(weather.x, weather.z);
    eventBus.emit('vfx', { kind: 'smoke', wx: wp.x, wy: wp.y + 1.0, wz: wp.z, count: 14 });
    eventBus.emit('vfx', { kind: 'camera_shake', intensity: 0.35, duration: 0.4 });
    eventBus.emit('sound', 'earthquake');
    return weather;
  }

  getActiveWeather(): ActiveWeather[] {
    return this.entries.map((e) => e.data);
  }

  clear(): void {
    this.entries.length = 0;
  }

  update(dt: number, world: IWorldGrid, sim: ISimulation): void {
    if (dt <= 0 || this.entries.length === 0) return;
    const safeDt = Math.min(dt, 0.1);

    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i];
      const w = entry.data;
      w.ttl -= safeDt;
      if (w.ttl <= 0) {
        this.entries.splice(i, 1);
        continue;
      }

      if (w.kind === 'rain_cloud') {
        this.updateRainCloud(entry, safeDt, world, sim);
      } else {
        this.updateTornado(entry, safeDt, world, sim);
      }
    }
  }

  private updateRainCloud(
    entry: WeatherRuntime,
    dt: number,
    world: IWorldGrid,
    sim: ISimulation,
  ): void {
    const w = entry.data;
    const speed = Math.hypot(w.vx, w.vz) || 1.5;

    // Gentle breeze curvature
    entry.wanderAngle += entry.wanderRate * dt * 0.25;
    w.vx = Math.cos(entry.wanderAngle) * speed;
    w.vz = Math.sin(entry.wanderAngle) * speed;

    w.x += w.vx * dt;
    w.z += w.vz * dt;

    // Softly reflect near world borders
    const margin = 3;
    if (w.x < margin) {
      w.x = margin;
      w.vx = Math.abs(w.vx);
      entry.wanderAngle = Math.atan2(w.vz, w.vx);
    } else if (w.x > world.width - 1 - margin) {
      w.x = world.width - 1 - margin;
      w.vx = -Math.abs(w.vx);
      entry.wanderAngle = Math.atan2(w.vz, w.vx);
    }
    if (w.z < margin) {
      w.z = margin;
      w.vz = Math.abs(w.vz);
      entry.wanderAngle = Math.atan2(w.vz, w.vx);
    } else if (w.z > world.height - 1 - margin) {
      w.z = world.height - 1 - margin;
      w.vz = -Math.abs(w.vz);
      entry.wanderAngle = Math.atan2(w.vz, w.vx);
    }

    // Gentle healing & extinguishing burning trait on units below
    const units = sim.getUnitsInRadius(w.x, w.z, w.radius);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      if (u.traits.has('burning')) {
        u.traits.delete('burning');
      }
      if (u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + 7.5 * dt);
      }
    }

    // Periodic tile rain effects
    entry.effectAccum += dt;
    if (entry.effectAccum >= 0.18) {
      entry.effectAccum = 0;
      const r = Math.ceil(w.radius);
      const r2 = w.radius * w.radius;
      const cx = Math.round(w.x);
      const cz = Math.round(w.z);
      let steamCount = 0;

      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dz * dz > r2) continue;
          const gx = cx + dx;
          const gz = cz + dz;
          if (!world.inBounds(gx, gz)) continue;
          const idx = world.index(gx, gz);

          // Hydrate soil
          world.moisture[idx] = Math.min(1, world.moisture[idx] + 0.08);

          // Extinguish wildfire
          if (world.fire[idx] > 0) {
            world.setFire(gx, gz, 0);
            if (steamCount < 3 && Math.random() < 0.35) {
              steamCount++;
              const wp = world.gridToWorld(gx, gz);
              eventBus.emit('vfx', { kind: 'smoke', wx: wp.x, wy: wp.y + 0.4, wz: wp.z, count: 3 });
            }
          }

          // Wash away radiation gradually
          if (world.radiation[idx] > 0) {
            world.setRadiation(gx, gz, Math.max(0, world.radiation[idx] - 0.14));
          }

          const tile = world.tileTypes[idx] as TileId;
          // Cool lava into stone hills with steam!
          if (tile === TileId.Lava && Math.random() < 0.35) {
            world.setTile(gx, gz, TileId.Hills);
            if (steamCount < 4) {
              steamCount++;
              const wp = world.gridToWorld(gx, gz);
              eventBus.emit('vfx', { kind: 'smoke', wx: wp.x, wy: wp.y + 0.5, wz: wp.z, count: 5 });
              eventBus.emit('sound', 'water');
            }
          } else if (tile === TileId.Ash && Math.random() < 0.22) {
            // Revitalize scorched ash back to fertile grassland
            world.setTile(gx, gz, TileId.Grass);
          }

          // Water crops & encourage wheat growth
          const prop = world.props[idx] as PropId;
          if (prop === PropId.Wheat) {
            if (world.propHealth[idx] < 100) {
              world.propHealth[idx] = Math.min(100, world.propHealth[idx] + 15);
            }
          } else if (
            prop === PropId.None &&
            tile === TileId.Grass &&
            world.buildingId[idx] <= 0 &&
            world.ownerVillageId[idx] > 0 &&
            Math.random() < 0.015
          ) {
            world.setProp(gx, gz, PropId.Wheat, 100);
          }
        }
      }

      // Extinguish burning buildings beneath the cloud
      const buildings = sim.getBuildingsInRadius(w.x, w.z, w.radius);
      for (let i = 0; i < buildings.length; i++) {
        if (buildings[i].onFire) {
          buildings[i].onFire = false;
        }
      }
    }

    // Soft ambient rainfall cue
    entry.soundAccum += dt;
    if (entry.soundAccum >= 1.6) {
      entry.soundAccum = 0;
      eventBus.emit('sound', 'rain');
    }
  }

  private updateTornado(
    entry: WeatherRuntime,
    dt: number,
    world: IWorldGrid,
    sim: ISimulation,
  ): void {
    const w = entry.data;
    const speed = Math.hypot(w.vx, w.vz) || 3.8;

    // Organic wandering spiral path
    entry.wanderRate += (Math.random() - 0.5) * 1.8 * dt;
    entry.wanderRate = clamp(entry.wanderRate, -1.25, 1.25);
    entry.wanderAngle += entry.wanderRate * dt;

    // Steer softly away from borders
    const margin = 5;
    if (w.x < margin || w.x > world.width - 1 - margin || w.z < margin || w.z > world.height - 1 - margin) {
      const toCenter = Math.atan2(world.height * 0.5 - w.z, world.width * 0.5 - w.x);
      entry.wanderAngle = lerpAngle(entry.wanderAngle, toCenter, Math.min(1, dt * 2.5));
    }

    w.vx = Math.cos(entry.wanderAngle) * speed;
    w.vz = Math.sin(entry.wanderAngle) * speed;
    w.x = clamp(w.x + w.vx * dt, 1.5, world.width - 2.5);
    w.z = clamp(w.z + w.vz * dt, 1.5, world.height - 2.5);

    // Violently pull, swirl, lift, and fling nearby units
    const pullRadius = w.radius * 1.45;
    const units = sim.getUnitsInRadius(w.x, w.z, pullRadius);
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive || u.state === 'grabbed') continue;

      const dx = u.x - w.x;
      const dz = u.z - w.z;
      const dist = Math.hypot(dx, dz) + 0.001;
      const proximity = clamp(1 - dist / pullRadius, 0, 1);

      // Tangential swirl + slight inward pull
      const nx = dx / dist;
      const nz = dz / dist;
      const tx = -nz;
      const tz = nx;

      const swirlForce = (5.5 + proximity * 11.0) * dt;
      const pullForce = dist > 1.0 ? (4.5 + proximity * 6.0) * dt : -3.0 * dt;

      u.x = clamp(u.x + tx * swirlForce - nx * pullForce, 1, world.width - 2);
      u.z = clamp(u.z + tz * swirlForce - nz * pullForce, 1, world.height - 2);
      u.facing += 9.5 * dt;

      const groundY = world.getInterpolatedY(u.x, u.z);
      if (u.kind !== 'dragon') {
        const liftTarget = groundY + 1.2 + proximity * 4.5;
        if (u.y < liftTarget) {
          u.vy = Math.max(u.vy, 6.0 + proximity * 5.5);
          u.y = Math.min(liftTarget + 0.8, u.y + u.vy * dt);
        }
        // Occasional violent fling outward
        if (proximity > 0.55 && Math.random() < dt * 1.8) {
          u.vx = (nx * 0.7 + tx * 0.7) * (6 + Math.random() * 5);
          u.vz = (nz * 0.7 + tz * 0.7) * (6 + Math.random() * 5);
          u.vy = 7.5 + Math.random() * 4.5;
        }
      }

      // Buffeting wind damage
      if (proximity > 0.35 && Math.random() < dt * 2.5) {
        sim.damageUnit(u.id, 6 + proximity * 8);
      }
    }

    // Terrain churning, tree uprooting, and building devastation
    entry.effectAccum += dt;
    if (entry.effectAccum >= 0.14) {
      const tickDt = entry.effectAccum;
      entry.effectAccum = 0;

      const r = Math.ceil(w.radius);
      const r2 = w.radius * w.radius;
      const cx = Math.round(w.x);
      const cz = Math.round(w.z);

      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const d2 = dx * dx + dz * dz;
          if (d2 > r2) continue;
          const gx = cx + dx;
          const gz = cz + dz;
          if (!world.inBounds(gx, gz)) continue;
          const idx = world.index(gx, gz);

          // Swirl terrain elevations organically near the funnel
          if (Math.random() < 0.28) {
            const delta = (Math.random() - 0.48) * 0.38;
            world.modifyElevation(gx, gz, delta);
          }

          // Uproot vegetation and crops
          const prop = world.props[idx] as PropId;
          if (
            prop === PropId.TreeOak ||
            prop === PropId.TreePine ||
            prop === PropId.TreePalm ||
            prop === PropId.TreeEnchanted ||
            prop === PropId.Bush ||
            prop === PropId.Wheat
          ) {
            if (Math.random() < 0.55) {
              world.setProp(gx, gz, PropId.None, 0);
              const wp = world.gridToWorld(gx, gz);
              eventBus.emit('vfx', { kind: 'hit', wx: wp.x, wy: wp.y + 0.6, wz: wp.z, color: '#6b4f35' });
            }
          }
        }
      }

      // Tear into structures caught in the vortex
      const buildings = sim.getBuildingsInRadius(w.x, w.z, w.radius * 0.95);
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!b.alive) continue;
        sim.damageBuilding(b.id, 75 * tickDt);
      }

      // Swirling debris cloud puff
      const wp = world.gridToWorld(w.x, w.z);
      eventBus.emit('vfx', { kind: 'smoke', wx: wp.x, wy: wp.y + 0.8, wz: wp.z, count: 4 });
    }
  }

  private enforceLimit(kind: ActiveWeather['kind'], limit: number): void {
    let count = 0;
    let oldestIdx = -1;
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].data.kind === kind) {
        count++;
        if (oldestIdx === -1) oldestIdx = i;
      }
    }
    if (count >= limit && oldestIdx !== -1) {
      this.entries.splice(oldestIdx, 1);
    }
  }
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
