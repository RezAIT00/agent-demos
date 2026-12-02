import { MAX_ELEVATION, WATER_LEVEL } from '../config';
import { PropId, TileId, WorldGenOptions, WorldPreset } from '../types';
import { SimplexNoise2D, hash2D, mulberry32 } from './noise';
import { WorldGrid } from './worldGrid';

const NAME_PREFIXES = [
  'Aethel',
  'Valen',
  'Sol',
  'Eldor',
  'Kael',
  'Myr',
  'Thal',
  'Draken',
  'Oakh',
  'Cinder',
  'Vael',
  'Lumina',
  'Storm',
  'Aure',
  'Syl',
  'Brim',
  'Frost',
  'Zeph',
  'Cor',
  'Arden',
  'Cald',
  'Vesper',
  'Gald',
  'Nyr',
];

const NAME_SUFFIXES = [
  'gard',
  'mere',
  'ia',
  'reach',
  'haven',
  'thar',
  'wood',
  'crest',
  'vale',
  'spire',
  'holm',
  'shire',
  'ora',
  'fall',
  'march',
  'moor',
  'land',
  'heim',
  'drift',
  'crown',
];

const PRESET_EPITHETS: Record<WorldPreset, string[]> = {
  continents: ['Realms', 'Dominion', 'Expanse', 'World', 'Lands'],
  archipelago: ['Isles', 'Atolls', 'Archipelago', 'Keys', 'Cays'],
  twin_realms: ['Twin Realms', 'Divided', 'Strait', 'Marches', 'Rivals'],
  ring_atoll: ['Caldera', 'Ring', 'Lagoon', 'Crown', 'Atoll'],
  sandbox: ['Plateau', 'Sanctuary', 'Cradle', 'Garden', 'Table'],
};

export function generateWorldName(seed: number, preset?: WorldPreset): string {
  const rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
  const prefix = NAME_PREFIXES[Math.floor(rng() * NAME_PREFIXES.length)];
  const suffix = NAME_SUFFIXES[Math.floor(rng() * NAME_SUFFIXES.length)];
  const base = prefix + suffix;

  if (preset && rng() < 0.55) {
    const list = PRESET_EPITHETS[preset].filter(
      (ep) => !base.toLowerCase().endsWith(ep.toLowerCase().replace(/s$/, '')),
    );
    if (list.length > 0) {
      const epithet = list[Math.floor(rng() * list.length)];
      return `${base} ${epithet}`;
    }
  }
  return base;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

interface IslandLobe {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  height: number;
  mountainous: boolean;
}

function generateArchipelagoLobes(rng: () => number): IslandLobe[] {
  const lobes: IslandLobe[] = [];

  // 3 primary fertile islands spaced roughly around a triangle for balanced civ starts
  const baseAngle = rng() * Math.PI * 2;
  for (let i = 0; i < 3; i++) {
    const a = baseAngle + (i * Math.PI * 2) / 3 + (rng() - 0.5) * 0.42;
    const dist = 0.36 + rng() * 0.13;
    lobes.push({
      cx: Math.cos(a) * dist,
      cz: Math.sin(a) * dist,
      rx: 0.42 + rng() * 0.09,
      rz: 0.40 + rng() * 0.09,
      height: 0.96 + rng() * 0.18,
      mountainous: true,
    });
  }

  // 1 central crossroads island
  lobes.push({
    cx: (rng() - 0.5) * 0.14,
    cz: (rng() - 0.5) * 0.14,
    rx: 0.30 + rng() * 0.06,
    rz: 0.30 + rng() * 0.06,
    height: 0.90 + rng() * 0.14,
    mountainous: true,
  });

  // 6 smaller outer islets
  for (let i = 0; i < 6; i++) {
    const a = baseAngle + (i * Math.PI * 2) / 6 + 0.3 + (rng() - 0.5) * 0.32;
    const dist = 0.56 + rng() * 0.14;
    lobes.push({
      cx: Math.cos(a) * dist,
      cz: Math.sin(a) * dist,
      rx: 0.22 + rng() * 0.08,
      rz: 0.22 + rng() * 0.08,
      height: 0.74 + rng() * 0.22,
      mountainous: i % 3 === 0,
    });
  }

  return lobes;
}

export function generateWorld(options: WorldGenOptions): { grid: WorldGrid; worldName: string } {
  const size = options.size;
  const seed = Number.isFinite(options.seed) ? (options.seed | 0) : 1337;
  const preset = options.preset;
  const worldName =
    options.name && options.name.trim().length > 0
      ? options.name.trim()
      : generateWorldName(seed, preset);

  const grid = new WorldGrid(size, size);
  const rng = mulberry32(seed);

  const elevNoise = new SimplexNoise2D(seed + 101);
  const ridgeNoise = new SimplexNoise2D(seed + 307);
  const moistNoise = new SimplexNoise2D(seed + 613);
  const tempNoise = new SimplexNoise2D(seed + 919);
  const enchantNoise = new SimplexNoise2D(seed + 1301);
  const detailNoise = new SimplexNoise2D(seed + 1777);

  // Preset-specific deterministic setup
  const continentAngle = (rng() - 0.5) * 0.65;
  const cosA = Math.cos(continentAngle);
  const sinA = Math.sin(continentAngle);
  const islandSign = rng() < 0.5 ? 1 : -1;

  const archipelagoLobes = preset === 'archipelago' ? generateArchipelagoLobes(rng) : [];
  const bridgePhase = rng() * Math.PI * 2;
  const atollGapA = rng() * Math.PI * 2;
  const atollGapB = atollGapA + Math.PI * (0.88 + rng() * 0.24);

  const invW = 1 / Math.max(1, size - 1);
  const invH = 1 / Math.max(1, size - 1);

  for (let gz = 0; gz < size; gz++) {
    const nz = gz * invH * 2 - 1; // [-1, 1]
    for (let gx = 0; gx < size; gx++) {
      const nx = gx * invW * 2 - 1; // [-1, 1]
      const idx = gz * size + gx;

      // Soft rounded-square outer frame so the world sits neatly inside an ocean diorama border
      const edgeSuper = Math.pow(Math.pow(Math.abs(nx), 4) + Math.pow(Math.abs(nz), 4), 0.25);
      const borderFade = 1.0 - smoothstep(0.81, 0.975, edgeSuper);

      // Base organic noises
      const fbmCoast = elevNoise.warpedFbm(nx * 2.15 + 1.7, nz * 2.15 - 0.9, 0.38, 1.3, 4);
      const microDetail = detailNoise.fbm(nx * 5.2, nz * 5.2, 3);
      const ridge = ridgeNoise.ridged(nx * 2.55 + 3.1, nz * 2.55 + 1.4, 4, 2.05, 0.52);

      let elev = 1.0;
      let forceCalderaLava = false;
      let forceCalderaAsh = false;

      switch (preset) {
        case 'continents': {
          // Two sweeping continents with broad scenic battle valleys & heroic alpine backdrops
          const rx = nx * cosA - nz * sinA;
          const rz = nx * sinA + nz * cosA;

          const dA = Math.hypot((rx + 0.44) / 0.65, (rz + 0.04) / 0.87);
          const dB = Math.hypot((rx - 0.44) / 0.65, (rz - 0.04) / 0.87);
          const dIsle = Math.hypot((rx - 0.02) / 0.30, (rz - islandSign * 0.62) / 0.27);

          const lobeA = clamp(1.0 - dA, 0, 1);
          const lobeB = clamp(1.0 - dB, 0, 1);
          const lobeIsle = clamp(1.0 - dIsle, 0, 1) * 0.88;

          const shape = Math.max(lobeA, lobeB, lobeIsle);
          const warpedShape = shape + fbmCoast * 0.25 + microDetail * 0.055;

          // Carve an organic central sea channel so the continents remain distinct
          const straitWave = Math.sin(rz * 3.8 + bridgePhase) * 0.08;
          const straitDist = Math.abs(rx - straitWave);
          const straitCut = (1.0 - smoothstep(0.025, 0.135, straitDist)) * smoothstep(0.55, 0.0, Math.abs(rz));

          const landField = (warpedShape - straitCut * 0.42) * borderFade;

          if (landField < 0.21) {
            elev = 0.6 + (landField / 0.21) * 3.35;
          } else {
            const inland = clamp((landField - 0.21) / 0.78, 0, 1);
            // Broad sweeping lowland battle valleys facing the central strait (|rx| < 0.46),
            // with towering alpine mountain spines rising heroically behind the capitals!
            const backFlank = smoothstep(0.34, 0.68, Math.abs(rx)) * (1.0 - smoothstep(0.76, 0.93, Math.abs(rx)));
            const highNorthRidge = smoothstep(-0.15, -0.62, rz) * smoothstep(0.28, 0.65, inland);
            const ridgeZone = clamp(backFlank * 1.15 + highNorthRidge * 0.65 + smoothstep(0.50, 0.85, inland) * 0.55, 0, 1);
            const dramaticPeak = Math.pow(smoothstep(0.22, 0.88, ridge), 1.05) * ridgeZone * 11.8;
            const gentlePlains = Math.pow(inland, 0.82) * 3.6;
            elev = WATER_LEVEL + 0.32 + gentlePlains + dramaticPeak + microDetail * 0.36;
          }
          break;
        }

        case 'archipelago': {
          let shape = 0;
          let mountainWeight = 0;
          for (let i = 0; i < archipelagoLobes.length; i++) {
            const l = archipelagoLobes[i];
            const d = Math.hypot((nx - l.cx) / l.rx, (nz - l.cz) / l.rz);
            const v = clamp(1.0 - d, 0, 1) * l.height;
            if (v > shape) {
              shape = v;
            }
            if (l.mountainous && v > 0.45) {
              mountainWeight = Math.max(mountainWeight, smoothstep(0.45, 0.84, v));
            }
          }

          const warped = (shape + fbmCoast * 0.23 + microDetail * 0.055) * borderFade;
          if (warped < 0.23) {
            // Keep rich turquoise shallow shelves between close islands
            elev = 0.65 + (warped / 0.23) * 3.3;
          } else {
            const inland = clamp((warped - 0.23) / 0.72, 0, 1);
            const peakRise = Math.pow(smoothstep(0.35, 0.92, ridge), 1.2) * mountainWeight * 10.6;
            elev = WATER_LEVEL + 0.22 + Math.pow(inland, 0.85) * 3.2 + peakRise + microDetail * 0.32;
          }
          break;
        }

        case 'twin_realms': {
          // Rival West & East continents with wide battle valleys, grand causeway, and towering flank mountains
          const dWest = Math.hypot((nx + 0.49) / 0.55, nz / 0.87);
          const dEast = Math.hypot((nx - 0.49) / 0.55, nz / 0.87);
          const westLobe = clamp(1.0 - dWest, 0, 1);
          const eastLobe = clamp(1.0 - dEast, 0, 1);
          const continents = Math.max(westLobe, eastLobe);

          // Wide scenic central battle causeway spanning nx in [-0.44, 0.44]
          const bridgeZ = Math.sin(nx * 4.6 + bridgePhase) * 0.065;
          const distToBridge = Math.abs(nz - bridgeZ);
          const bridgeSpan = 1.0 - smoothstep(0.38, 0.54, Math.abs(nx));
          const bridgeMask = (1.0 - smoothstep(0.095, 0.21, distToBridge)) * bridgeSpan;

          const coastNoise = fbmCoast * 0.20 + microDetail * 0.045;
          const landField = Math.max(continents + coastNoise, bridgeMask * 0.62) * borderFade;

          if (landField < 0.20) {
            elev = 0.65 + (landField / 0.20) * 3.3;
          } else {
            const inland = clamp((landField - 0.20) / 0.76, 0, 1);
            // Keep inner facing battlefields open & flat-to-gently-rolling; push heroic snow mountains to outer flanks!
            const outerFlank =
              smoothstep(0.52, 0.77, Math.abs(nx)) * (1.0 - smoothstep(0.79, 0.93, Math.abs(nx)));
            const mountainMask =
              clamp(outerFlank * 1.35 + smoothstep(0.58, 0.88, Math.abs(nz)) * 0.55, 0, 1) *
              (1.0 - bridgeMask);
            const dramaticPeak = Math.pow(smoothstep(0.28, 0.90, ridge), 1.15) * mountainMask * 11.4;
            elev = WATER_LEVEL + 0.28 + Math.pow(inland, 0.88) * 3.1 + dramaticPeak + microDetail * 0.32;
          }

          // Guarantee the central battle causeway is wide, smooth, and dramatically scenic
          if (bridgeMask > 0.28 && Math.abs(nx) < 0.42) {
            const targetBridgeElev = 5.1 + bridgeMask * 0.85 + microDetail * 0.2;
            if (elev < targetBridgeElev) {
              elev = targetBridgeElev;
            }
          }
          break;
        }

        case 'ring_atoll': {
          const r = Math.hypot(nx, nz);
          const theta = Math.atan2(nz, nx);
          const radialWarp = elevNoise.fbm(nx * 2.4 + 4.1, nz * 2.4 - 2.3, 3) * 0.075;
          const rw = r + radialWarp;

          // Generous habitable volcanic ring centered at r = 0.62
          const ringDist = Math.abs(rw - 0.62);
          let ringMask = Math.exp(-(ringDist * ringDist) / (2 * 0.17 * 0.17));

          // Carve 2 natural sea straits connecting the turquoise lagoon to the outer ocean
          const angDiffA = Math.abs(Math.atan2(Math.sin(theta - atollGapA), Math.cos(theta - atollGapA)));
          const angDiffB = Math.abs(Math.atan2(Math.sin(theta - atollGapB), Math.cos(theta - atollGapB)));
          const gapCut =
            Math.max(1.0 - smoothstep(0.06, 0.19, angDiffA), 1.0 - smoothstep(0.06, 0.17, angDiffB)) *
            smoothstep(0.32, 0.52, rw) *
            (1.0 - smoothstep(0.76, 0.92, rw));
          ringMask = Math.max(0, ringMask - gapCut * 0.9);

          // Dramatic central volcanic caldera peak inside the lagoon
          const centerMask = clamp(1.0 - rw / 0.23, 0, 1);

          // Lagoon shallow turquoise floor
          const lagoonFloor = smoothstep(0.46, 0.25, rw) * (1.0 - centerMask);

          const rawLand = Math.max(ringMask * 0.96, centerMask * 1.18) + microDetail * 0.06;
          const field = rawLand * borderFade;

          if (field < 0.26) {
            const baseSea = 0.65 + lagoonFloor * 1.95;
            elev = baseSea + (field / 0.26) * (3.92 - baseSea);
          } else {
            const inland = clamp((field - 0.26) / 0.74, 0, 1);
            // Keep lagoon-side plains wide & walkable; raise heroic volcanic cliffs along outer ocean rim & center peak
            const outerRim = smoothstep(0.56, 0.74, rw) * smoothstep(0.35, 0.82, ringMask);
            const ringSpine = Math.pow(smoothstep(0.34, 0.88, ridge), 1.1) * outerRim * 11.2;
            const volcanoRise = Math.pow(centerMask, 0.72) * 12.2;
            elev =
              WATER_LEVEL +
              0.26 +
              Math.pow(inland, 0.88) * 3.0 +
              ringSpine +
              volcanoRise +
              microDetail * 0.30;
          }

          // Molten volcanic caldera at the very center peak
          if (rw < 0.06) {
            elev = Math.max(8.6, elev - 2.9);
            forceCalderaLava = true;
          } else if (rw < 0.105) {
            forceCalderaAsh = true;
          }
          break;
        }

        case 'sandbox': {
          // Broad sweeping battle-ready plateau framed by scenic corner alpine peaks
          const plateauDist = Math.max(Math.abs(nx), Math.abs(nz));
          const cornerRound = Math.hypot(
            Math.max(0, Math.abs(nx) - 0.60),
            Math.max(0, Math.abs(nz) - 0.60),
          );
          const shape = 1.0 - smoothstep(0.75, 0.89, Math.max(plateauDist, 0.60 + cornerRound));
          const coast = clamp(shape + fbmCoast * 0.075, 0, 1) * borderFade;

          if (coast < 0.32) {
            elev = 0.8 + (coast / 0.32) * 3.15;
          } else {
            const inland = clamp((coast - 0.32) / 0.68, 0, 1);
            const gentle = elevNoise.fbm(nx * 2.0, nz * 2.0, 3) * 0.65;
            // Dramatic scenic mountain clusters tucked into outer edges so center remains a giant open battlefield
            const rimDist = Math.hypot(nx, nz);
            const scenicPeak =
              Math.pow(smoothstep(0.55, 0.90, ridge), 1.25) *
              smoothstep(0.48, 0.76, rimDist) *
              (1.0 - smoothstep(0.78, 0.90, rimDist)) *
              9.2;
            elev = WATER_LEVEL + 0.35 + smoothstep(0, 0.28, inland) * 1.45 + gentle + scenicPeak;
          }
          break;
        }
      }

      elev = clamp(elev, 0.4, MAX_ELEVATION);
      grid.elevation[idx] = elev;

      // Climate fields: moisture [0, 1] and temperature [0, 1]
      const moist = moistNoise.fbm01(nx * 1.85 + 7.4, nz * 1.85 - 3.2, 3);
      // North (nz -> -1) is cooler for alpine snowfields, South (nz -> +1) is warmer for savanna/palms
      const latWarmth = clamp(0.52 + nz * 0.45, 0, 1);
      const elevCooling = Math.max(0, (elev - 5.2) * 0.052);
      const temp = clamp(
        latWarmth * 0.72 + tempNoise.fbm01(nx * 1.65 - 4.1, nz * 1.65 + 5.7, 3) * 0.34 - elevCooling,
        0,
        1,
      );
      const enchant = enchantNoise.fbm01(nx * 2.4 - 9.2, nz * 2.4 + 2.6, 3);

      grid.moisture[idx] = moist;
      grid.temperature[idx] = temp;

      // Assign biome TileId
      let tile: TileId;
      if (forceCalderaLava) {
        tile = TileId.Lava;
      } else if (forceCalderaAsh) {
        tile = TileId.Ash;
      } else if (elev < 2.2) {
        tile = TileId.DeepWater;
      } else if (elev < WATER_LEVEL) {
        tile = TileId.ShallowWater;
      } else if (elev >= 13.4) {
        tile = TileId.SnowPeak;
      } else if (elev >= 11.0) {
        tile = TileId.Mountain;
      } else if (elev >= 8.4) {
        tile = TileId.Hills;
      } else if (elev < 4.78) {
        tile = temp < 0.22 ? TileId.Snow : TileId.Sand;
      } else if (temp < 0.29 || (temp < 0.36 && elev > 7.1)) {
        tile = TileId.Snow;
      } else if (enchant > 0.69 && moist > 0.40 && temp > 0.28) {
        tile = TileId.Enchanted;
      } else if (temp > 0.62 && moist < 0.48) {
        tile = TileId.Savanna;
      } else if (moist > 0.71 && elev < 5.9 && temp > 0.30) {
        tile = TileId.Swamp;
      } else if (moist > 0.50) {
        tile = TileId.Forest;
      } else {
        tile = TileId.Grass;
      }

      grid.tileTypes[idx] = tile;

      // Scatter natural 3D props deterministically
      const r1 = hash2D(gx, gz, seed ^ 0x517cc1b7);
      const r2 = hash2D(gx, gz, seed ^ 0x2f6e2b1);
      let prop: PropId = PropId.None;

      switch (tile) {
        case TileId.Forest:
          if (r1 < 0.34) {
            prop = temp < 0.42 || elev > 6.9 ? PropId.TreePine : PropId.TreeOak;
          } else if (r1 < 0.40) {
            prop = PropId.Bush;
          } else if (r1 < 0.42) {
            prop = PropId.Rock;
          }
          break;

        case TileId.Grass:
          if (r1 < 0.032) {
            prop = PropId.TreeOak;
          } else if (r1 < 0.068) {
            prop = PropId.Bush;
          } else if (r1 < 0.082) {
            prop = PropId.Rock;
          } else if (r1 > 0.9965) {
            prop = PropId.Ruins;
          }
          break;

        case TileId.Enchanted:
          if (r1 < 0.28) {
            prop = PropId.TreeEnchanted;
          } else if (r1 < 0.34) {
            prop = PropId.Bush;
          } else if (r1 > 0.995) {
            prop = PropId.Ruins;
          }
          break;

        case TileId.Savanna:
          if (r1 < 0.06) {
            prop = r2 < 0.35 ? PropId.TreePalm : PropId.TreeOak;
          } else if (r1 < 0.095) {
            prop = PropId.Bush;
          } else if (r1 < 0.125) {
            prop = PropId.Rock;
          } else if (r1 > 0.996) {
            prop = PropId.Ruins;
          }
          break;

        case TileId.Swamp:
          if (r1 < 0.15) {
            prop = PropId.TreeOak;
          } else if (r1 < 0.23) {
            prop = PropId.Bush;
          } else if (r1 < 0.26) {
            prop = PropId.Rock;
          }
          break;

        case TileId.Snow:
          if (r1 < 0.19) {
            prop = PropId.TreePine;
          } else if (r1 < 0.225) {
            prop = PropId.Rock;
          }
          break;

        case TileId.Sand:
          if (elev < 4.65 && temp > 0.38 && r1 < 0.085) {
            prop = PropId.TreePalm;
          } else if (r1 > 0.98) {
            prop = PropId.Rock;
          }
          break;

        case TileId.Hills:
          if (r1 < 0.14) {
            prop = PropId.Rock;
          } else if (r1 < 0.235) {
            prop = PropId.OreIron;
          } else if (r1 < 0.285) {
            prop = PropId.OreGold;
          } else if (r1 < 0.335) {
            prop = PropId.TreePine;
          }
          break;

        default:
          prop = PropId.None;
          break;
      }

      if (prop !== PropId.None) {
        grid.props[idx] = prop;
        grid.propHealth[idx] =
          prop === PropId.Rock || prop === PropId.OreIron || prop === PropId.OreGold
            ? 65
            : prop === PropId.Bush
              ? 15
              : prop === PropId.Ruins
                ? 90
                : 40;
      }
    }
  }

  grid.markAllDirty();
  return { grid, worldName };
}
