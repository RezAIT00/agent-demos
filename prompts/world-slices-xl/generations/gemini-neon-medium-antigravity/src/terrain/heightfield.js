import * as THREE from 'three';
import {
  NUM_WEDGES,
  WEDGE_HALF_ANGLE,
  R_INNER_LOCAL,
  R_OUTER_LOCAL,
  polarToLocal,
  localToPolar,
  findWedgeAtWorldPos,
} from '../core/coords.js';
import { valueNoise2D, fbm2D, ridgedFbm2D, nextFrame } from '../core/prng.js';
import { getMaterialTextures, attachCSM } from '../core/textures.js';

export const GRID_SIZE = 1024;
export const MESH_NR = 240;
export const MESH_NPHI = 176;

const R_SPAN = R_OUTER_LOCAL - R_INNER_LOCAL;
const PHI_SPAN = WEDGE_HALF_ANGLE * 2;

const _heightGrids = new Array(NUM_WEDGES).fill(null);
const _waterGrids = new Array(NUM_WEDGES).fill(null);
const _cutoutsByWedge = Array.from({ length: NUM_WEDGES }, () => []);
const _wedgeMeshes = new Array(NUM_WEDGES).fill(null);
let _terrainInitPromise = null;

// ---------------------------------------------------------------------------
// Math helpers
// ---------------------------------------------------------------------------

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function gaussian2D(dr, dphi, sigR, sigPhi) {
  const a = dr / sigR;
  const b = dphi / sigPhi;
  return Math.exp(-0.5 * (a * a + b * b));
}

// ---------------------------------------------------------------------------
// Terrain Cutouts (M1 <-> M4)
// ---------------------------------------------------------------------------

/**
 * Register a top-surface terrain cutout (e.g. India's half-cut stepwell at r=1220, phi=+pi/8).
 * halfWidth: half-width in metres along arc (or radians if < 0.5)
 * halfLength: half-length in metres along radial r
 */
export function registerTerrainCutout(desc) {
  if (!desc || typeof desc.wedgeIdx !== 'number') return null;
  const i = desc.wedgeIdx;
  if (i < 0 || i >= NUM_WEDGES) return null;

  const rCenter = desc.rCenter;
  const phiCenter = desc.phiCenter;
  const halfLength = desc.halfLength ?? 18;
  const rawHalfWidth = desc.halfWidth ?? 16;
  const halfWidthPhi =
    rawHalfWidth < 0.5 ? rawHalfWidth : rawHalfWidth / Math.max(50, rCenter);
  const floorY = desc.floorY ?? -40;
  const openSurface = desc.openSurface !== false;

  const entry = {
    wedgeIdx: i,
    rCenter,
    phiCenter,
    halfLength,
    halfWidth: rawHalfWidth,
    halfWidthPhi,
    floorY,
    openSurface,
  };
  _cutoutsByWedge[i].push(entry);

  // If mesh is already built, immediately update affected chunk indices
  if (_wedgeMeshes[i]) {
    _applyCutoutsToWedgeMesh(i);
  }
  return entry;
}

export function getTerrainCutouts(wedgeIdx) {
  if (wedgeIdx < 0 || wedgeIdx >= NUM_WEDGES) return [];
  return _cutoutsByWedge[wedgeIdx];
}

function _isInsideOpenCutout(wedgeIdx, r, phi) {
  const list = _cutoutsByWedge[wedgeIdx];
  for (let k = 0; k < list.length; k++) {
    const c = list[k];
    if (!c.openSurface) continue;
    if (
      Math.abs(r - c.rCenter) <= c.halfLength &&
      Math.abs(phi - c.phiCenter) <= c.halfWidthPhi
    ) {
      return c;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Country Analytical Sculpting (Height + Water Surface)
// ---------------------------------------------------------------------------

/**
 * Returns { h, waterY, roadMask, surfaceHint } for wedge i at canonical (r, phi).
 * waterY is null when dry, or a number (metres) when submerged.
 */
export function evalCountryDetailAnalytical(i, r, phi) {
  const x = r * Math.sin(phi);
  const z = -r * Math.cos(phi);
  let h = 20;
  let waterY = null;
  let roadMask = 0;
  let surfaceHint = 0;

  switch (i) {
    // -----------------------------------------------------------------------
    // 0: JAPAN (Fuji, Pagoda hill, Rice paddies, Lake+Torii, Town, Viaduct)
    // -----------------------------------------------------------------------
    case 0: {
      // Base rolling volcanic hills
      const baseHills =
        22 + 16 * fbm2D(x * 0.0022, z * 0.0022, 4, 2.0, 0.5, 101);
      h = baseHills * smoothstep(25, 420, r) + 18 * (1 - smoothstep(25, 420, r));

      // Mount Fuji cone at (r=1850, phi=-0.02)
      const fPos = polarToLocal(1850, -0.02);
      const dxF = x - fPos.x;
      const dzF = z - fPos.z;
      const distF = Math.hypot(dxF, dzF);
      const angF = Math.atan2(dzF, dxF);
      const fujiRadius = 385;
      if (distF < fujiRadius) {
        const u = 1 - distF / fujiRadius;
        // Concave exponential volcanic profile peaking at ~377m
        let cone = 372 * Math.pow(u, 1.55);
        // Radial erosion gullies on upper-mid flanks
        const gullyBand = smoothstep(38, 120, distF) * (1 - smoothstep(230, 360, distF));
        const gullies = Math.sin(angF * 14 + fbm2D(x * 0.01, z * 0.01, 2, 2, 0.5, 105) * 2.5);
        cone += gullyBand * gullies * 8.5;
        // Summit crater
        if (distF < 44) {
          const craterT = 1 - distF / 44;
          cone -= 34 * craterT * craterT;
        }
        h = Math.max(h, 24 + cone);
      }

      // Forested hillside & Pagoda shelf (r=1430, phi=-0.22)
      const pPos = polarToLocal(1430, -0.22);
      const distP = Math.hypot(x - pPos.x, z - pPos.z);
      const hillP = 52 * Math.exp(-(distP * distP) / (2 * 135 * 135));
      h += hillP;
      if (distP < 58) {
        const flatP = smoothstep(58, 28, distP);
        h = lerp(h, 68, flatP);
      }

      // Steaming outdoor onsen rock hollow (r=1520, phi=-0.28)
      const oPos = polarToLocal(1520, -0.28);
      const distO = Math.hypot(x - oPos.x, z - oPos.z);
      if (distO < 38) {
        const basin = smoothstep(38, 12, distO);
        h = lerp(h, 46, basin);
        if (distO < 16) waterY = 47.2;
      }

      // Lake basin with red torii gate (r=1480..1740, phi=+0.10..+0.30)
      const lakeR = (r - 1610) / 145;
      const lakePhi = (phi - 0.2) / 0.11;
      const lakeD = Math.hypot(lakeR, lakePhi);
      if (lakeD < 1.15) {
        const bank = smoothstep(1.15, 0.72, lakeD);
        h = lerp(h, -9.0, bank);
        if (h < 0.0) waterY = 0.0;
      }

      // Town shelf (r=950..1300, phi=+0.02..+0.26)
      const townBlend =
        (smoothstep(930, 975, r) * (1 - smoothstep(1280, 1330, r))) *
        (smoothstep(0.0, 0.04, phi) * (1 - smoothstep(0.24, 0.28, phi)));
      if (townBlend > 0.01) {
        h = lerp(h, 16.0, townBlend);
        roadMask = Math.max(roadMask, townBlend * 0.65);
      }

      // Terraced flooded rice paddies (r=820..1130, phi=-0.20..+0.12)
      const padMask =
        (smoothstep(805, 835, r) * (1 - smoothstep(1115, 1145, r))) *
        (smoothstep(-0.21, -0.18, phi) * (1 - smoothstep(0.01, 0.04, phi)));
      if (padMask > 0.05) {
        const tierRaw = (r - 820) / 77.5;
        const tierIdx = Math.floor(clamp(tierRaw, 0, 3.99));
        const tierFrac = tierRaw - tierIdx;
        const tierY = 14 + tierIdx * 3.5;
        // Narrow earthen bund dike between terraces
        const isDike = tierFrac < 0.08 || tierFrac > 0.92;
        const paddyFloor = isDike ? tierY + 0.45 : tierY - 0.35;
        h = lerp(h, paddyFloor, padMask);
        if (!isDike && padMask > 0.65) {
          waterY = tierY + 0.12;
        }
      }

      // Shinkansen viaduct abutment hills at phi=+-0.34, r=1235
      if (Math.abs(r - 1235) < 42 && Math.abs(phi) > 0.31) {
        const ab = smoothstep(0.31, 0.36, Math.abs(phi)) * smoothstep(42, 10, Math.abs(r - 1235));
        h = Math.max(h, 18 + ab * 26);
      }
      break;
    }

    // -----------------------------------------------------------------------
    // 1: EGYPT (Giza limestone plateau, Nile channel, palm strip, dunes)
    // -----------------------------------------------------------------------
    case 1: {
      // Base rolling desert sand
      const warp = fbm2D(x * 0.0025, z * 0.0025, 3, 2.0, 0.5, 201) * 140;
      const duneWave = Math.abs(Math.sin((x * 0.014 + z * 0.009 + warp * 0.02)));
      const dunes = 16 + 24 * Math.pow(1 - duneWave, 1.4) + 10 * fbm2D(x * 0.004, z * 0.004, 3, 2.0, 0.5, 202);
      h = dunes;

      // Giza Limestone Plateau (r=1520..2080, phi=-0.24..+0.06)
      const platR = smoothstep(1470, 1545, r) * (1 - smoothstep(2050, 2115, r));
      const platPhi = smoothstep(-0.27, -0.22, phi) * (1 - smoothstep(0.04, 0.09, phi));
      const platMask = platR * platPhi;
      if (platMask > 0.001) {
        const platH = 38.0 + 1.2 * fbm2D(x * 0.015, z * 0.015, 2, 2.0, 0.5, 203);
        h = lerp(h, platH, platMask);
      }

      // Nile River channel (r=420..2200, meandering around phi ~ +0.19)
      const nilePhi = 0.19 + 0.032 * Math.sin(r * 0.0042) + 0.015 * Math.cos(r * 0.009);
      const nileDistM = Math.abs(phi - nilePhi) * Math.max(100, r);
      const nileActive = smoothstep(380, 480, r);
      if (nileActive > 0.01) {
        // Fertile green valley flattening
        const valley = smoothstep(210, 85, nileDistM) * nileActive;
        h = lerp(h, 6.5 + 1.5 * fbm2D(x * 0.01, z * 0.01, 2, 2, 0.5, 204), valley);

        // Mud-brick village shelf near r=1120, phi=+0.06
        const vPos = polarToLocal(1120, 0.06);
        const vDist = Math.hypot(x - vPos.x, z - vPos.z);
        if (vDist < 170) {
          h = lerp(h, 9.0, smoothstep(170, 110, vDist));
          roadMask = Math.max(roadMask, smoothstep(140, 90, vDist) * 0.4);
        }

        // River bed cut
        if (nileDistM < 62) {
          const bed = smoothstep(62, 34, nileDistM);
          h = lerp(h, -11.0, bed * nileActive);
          if (h < 0.0 && nileActive > 0.5) {
            waterY = 0.0;
          }
        }
      }

      // Irrigation canal branching at r=1280..1720, phi=+0.10..+0.18
      const canalDist = Math.abs(phi - 0.12) * r;
      if (r > 1250 && r < 1720 && canalDist < 14) {
        const cBlend = smoothstep(14, 6, canalDist) * smoothstep(1250, 1290, r) * (1 - smoothstep(1680, 1720, r));
        h = lerp(h, -2.5, cBlend);
        if (h < 0.0) waterY = 0.0;
      }

      // Taper near inner core tip
      h = lerp(18.0, h, smoothstep(25, 320, r));
      break;
    }

    // -----------------------------------------------------------------------
    // 2: ICELAND (Glacier valley, waterfall cliff, geyser basin, black beach)
    // -----------------------------------------------------------------------
    case 2: {
      // Rugged basalt & moss highland terrain
      const highland =
        34 +
        42 * ridgedFbm2D(x * 0.0018, z * 0.0018, 4, 2.05, 0.5, 301) +
        14 * fbm2D(x * 0.005, z * 0.005, 3, 2.0, 0.5, 302);
      h = highland;

      // Upper plateau feeding waterfall (r = 900..1360, phi = +0.04..+0.32)
      const upPlat = smoothstep(950, 1150, r) * (1 - smoothstep(1345, 1375, r)) * smoothstep(0.02, 0.08, phi);
      h = lerp(h, 80.0 + 4.0 * fbm2D(x * 0.01, z * 0.01, 2, 2, 0.5, 303), upPlat);

      // Waterfall channel leading to cliff edge at (r=1360, phi=+0.16)
      const wfChan = Math.abs(phi - 0.16) * r;
      if (r > 920 && r <= 1368 && wfChan < 24) {
        const c = smoothstep(24, 10, wfChan);
        h = lerp(h, 74.5, c);
        if (h < 76.5) waterY = 76.2;
      }

      // Sharp single-drop waterfall cliff at r=1360 -> lowland valley r > 1375
      if (r > 1355) {
        const drop = smoothstep(1355, 1385, r);
        const lowTerrain = 14 + 10 * fbm2D(x * 0.004, z * 0.004, 3, 2, 0.5, 304);
        h = lerp(h, lowTerrain, drop);
      }

      // Plunge pool & braided river from (r=1395, phi=+0.16) to black beach (r=2000)
      const pPool = polarToLocal(1395, 0.16);
      const dPool = Math.hypot(x - pPool.x, z - pPool.z);
      if (dPool < 48) {
        h = lerp(h, 9.0, smoothstep(48, 20, dPool));
        if (h < 13.5) waterY = 13.5;
      }
      if (r > 1400 && r < 1960) {
        const rivPhi = 0.16 + 0.025 * Math.sin(r * 0.008);
        const dRiv = Math.abs(phi - rivPhi) * r;
        if (dRiv < 22) {
          const tRiv = smoothstep(22, 8, dRiv);
          const rivLevel = lerp(13.5, 0.0, smoothstep(1400, 1950, r));
          h = lerp(h, rivLevel - 3.5, tRiv);
          if (h < rivLevel) waterY = rivLevel;
        }
      }

      // Geyser sinter apron (r=1040, phi=-0.04)
      const gPos = polarToLocal(1040, -0.04);
      const dGey = Math.hypot(x - gPos.x, z - gPos.z);
      if (dGey < 75) {
        h = lerp(h, 28.0, smoothstep(75, 32, dGey));
        if (dGey < 10) {
          h = lerp(h, 24.5, smoothstep(10, 3, dGey));
          waterY = 27.2;
        }
      }

      // Glacier tongue valley (r=1520..2100, phi=-0.26..+0.04)
      const glR = smoothstep(1480, 1620, r) * (1 - smoothstep(2050, 2130, r));
      const glPhi = smoothstep(-0.29, -0.22, phi) * (1 - smoothstep(0.02, 0.07, phi));
      const glMask = glR * glPhi;
      if (glMask > 0.01) {
        const glDomed = 90 + 135 * smoothstep(2100, 1620, r) * (0.65 + 0.35 * Math.cos(((phi + 0.11) / 0.15) * 1.3));
        const crevasse = ridgedFbm2D(x * 0.025, z * 0.025, 3, 2.1, 0.5, 305);
        h = lerp(h, glDomed - (1 - crevasse) * 11, glMask);
        surfaceHint = glMask > 0.4 ? 1 : surfaceHint;
      }

      // Black-sand beach & ocean flush to r=2200 and phi=+pi/8
      const beachMask = smoothstep(1860, 1960, r) * smoothstep(-0.08, 0.02, phi);
      if (beachMask > 0.01) {
        // Gentle beach slope from +6m (r=1920) to -18m (r=2200)
        const slopeH = lerp(8.0, -18.0, smoothstep(1910, 2140, r));
        h = lerp(h, slopeH, beachMask);
        if (h < 0.0) waterY = 0.0;
      }

      h = lerp(22.0, h, smoothstep(25, 280, r));
      break;
    }

    // -----------------------------------------------------------------------
    // 3: BRAZIL (Corcovado, Sugarloaf, Favela slope, Copacabana bay, Rainforest)
    // -----------------------------------------------------------------------
    case 3: {
      // Rolling Atlantic rainforest interior
      h = 22 + 28 * fbm2D(x * 0.0024, z * 0.0024, 4, 2.0, 0.5, 401);

      // Corcovado Peak (r=1420, phi=+0.14) -> summit +240m
      const cPos = polarToLocal(1420, 0.14);
      const dCor = Math.hypot(x - cPos.x, z - cPos.z);
      if (dCor < 250) {
        const u = 1 - dCor / 250;
        let peak = 232 * Math.pow(u, 1.45);
        if (dCor < 24) peak = lerp(peak, 232, smoothstep(24, 12, dCor));
        h = Math.max(h, 24 + peak);
      }

      // Sugarloaf (r=1780, phi=-0.06) & Morro da Urca (r=1660, phi=-0.14)
      const sPos = polarToLocal(1780, -0.06);
      const dSug = Math.hypot(x - sPos.x, z - sPos.z);
      if (dSug < 155) {
        const u = 1 - dSug / 155;
        h = Math.max(h, 18 + 165 * Math.pow(u, 0.68));
      }
      const uPos = polarToLocal(1660, -0.14);
      const dUrca = Math.hypot(x - uPos.x, z - uPos.z);
      if (dUrca < 130) {
        const u = 1 - dUrca / 130;
        h = Math.max(h, 18 + 102 * Math.pow(u, 0.72));
      }

      // Favela hillside (r=1120..1460, phi=-0.28..-0.02)
      const favMask =
        smoothstep(1090, 1150, r) *
        (1 - smoothstep(1430, 1490, r)) *
        smoothstep(-0.30, -0.25, phi) *
        (1 - smoothstep(-0.04, 0.01, phi));
      if (favMask > 0.01) {
        const stepSlope = 30 + ((r - 1120) / 340) * 58;
        h = lerp(h, stepSlope, favMask * 0.75);
      }

      // Copacabana curved bay & beach (r=1720..2200, phi=-pi/8..+0.08, flush to -pi/8 & r=2200)
      const bayPhiMask = 1 - smoothstep(0.03, 0.12, phi);
      const bayRStart = 1720 + 60 * Math.sin((phi + WEDGE_HALF_ANGLE) * 4.5);
      if (r > bayRStart && bayPhiMask > 0.01) {
        const tCoast = smoothstep(bayRStart, bayRStart + 180, r);
        // Promenade shelf +4m -> sandy beach +2m -> seabed -22m
        let copaH = 4.2;
        if (r > bayRStart + 65) {
          copaH = lerp(4.2, -22.0, smoothstep(bayRStart + 65, bayRStart + 240, r));
        }
        h = lerp(h, copaH, bayPhiMask * tCoast);
        if (r > bayRStart + 50 && r < bayRStart + 90) {
          roadMask = Math.max(roadMask, bayPhiMask * 0.85);
        }
        if (h < 0.0) waterY = 0.0;
      }

      h = lerp(20.0, h, smoothstep(25, 260, r));
      break;
    }

    // -----------------------------------------------------------------------
    // 4: UNITED STATES (210m-deep Grand Canyon, stepped strata, buttes, Colorado)
    // -----------------------------------------------------------------------
    case 4: {
      // High Kaibab Rim Plateau (~225 m)
      const plateau =
        225 +
        10 * fbm2D(x * 0.0022, z * 0.0022, 3, 2.0, 0.5, 501);
      h = plateau;

      // Meandering Grand Canyon axis r=500..2200
      const canyonAxisPhi =
        0.02 + 0.045 * Math.sin(r * 0.0038) + 0.022 * Math.cos(r * 0.0082);
      const distFromAxisM = Math.abs(phi - canyonAxisPhi) * Math.max(100, r);
      const canyonActive = smoothstep(460, 620, r);

      if (canyonActive > 0.001) {
        // Width widens slightly toward outer rim
        const halfCanyonW = 260 + 95 * smoothstep(600, 2150, r);
        const wallNoise = 38 * fbm2D(x * 0.0045, z * 0.0045, 3, 2.0, 0.5, 502);
        const u = clamp01((distFromAxisM + wallNoise) / halfCanyonW);

        // Stepped geological benches (Kaibab -> Coconino -> Redwall -> Tapeats -> Inner Gorge)
        let canyonElev = 225;
        if (u < 0.14) {
          canyonElev = lerp(8.0, 26.0, u / 0.14); // Colorado river gorge
        } else if (u < 0.34) {
          canyonElev = lerp(26.0, 92.0, smoothstep(0.14, 0.34, u)); // Tapeats / Tonto bench
        } else if (u < 0.48) {
          canyonElev = lerp(92.0, 102.0, (u - 0.34) / 0.14); // Tonto terrace
        } else if (u < 0.72) {
          canyonElev = lerp(102.0, 178.0, smoothstep(0.48, 0.72, u)); // Redwall cliff
        } else {
          canyonElev = lerp(178.0, 225.0, smoothstep(0.72, 1.0, u)); // Coconino/Kaibab rim
        }

        h = lerp(h, canyonElev, canyonActive);

        // Colorado River at bottom (waterY = 15.0)
        if (distFromAxisM < 34 && canyonActive > 0.5) {
          const rivBed = lerp(7.0, 15.0, smoothstep(14, 34, distFromAxisM));
          h = Math.min(h, rivBed);
          if (h < 15.0) waterY = 15.0;
        }
      }

      // Canyon Buttes & Mesas
      const b1 = polarToLocal(1180, -0.09);
      const db1 = Math.hypot(x - b1.x, z - b1.z);
      if (db1 < 95) {
        const m1 = 165 * smoothstep(95, 38, db1);
        h = Math.max(h, m1);
      }
      const b2 = polarToLocal(1680, 0.11);
      const db2 = Math.hypot(x - b2.x, z - b2.z);
      if (db2 < 105) {
        const m2 = 172 * smoothstep(105, 42, db2);
        h = Math.max(h, m2);
      }

      // Rim Watchtower shelf (r=1680, phi=-0.17) & Lodge car park (r=1520, phi=+0.18)
      const wt = polarToLocal(1680, -0.17);
      if (Math.hypot(x - wt.x, z - wt.z) < 55) {
        h = lerp(h, 225, smoothstep(55, 25, Math.hypot(x - wt.x, z - wt.z)));
      }
      const lg = polarToLocal(1520, 0.18);
      if (Math.hypot(x - lg.x, z - lg.z) < 75) {
        h = lerp(h, 225, smoothstep(75, 35, Math.hypot(x - lg.x, z - lg.z)));
        roadMask = Math.max(roadMask, smoothstep(65, 30, Math.hypot(x - lg.x, z - lg.z)) * 0.7);
      }

      // Inner tip transition (r=25..420) slopes down gently from rim to avoid cliff at core
      h = lerp(45.0, h, smoothstep(25, 440, r));
      break;
    }

    // -----------------------------------------------------------------------
    // 5: INDIA (Taj plinth & gardens, reflecting pool, Yamuna river, market town)
    // -----------------------------------------------------------------------
    case 5: {
      // Alluvial Gangetic plain
      h = 18 + 6 * fbm2D(x * 0.0025, z * 0.0025, 3, 2.0, 0.5, 601);

      // Market town shelf (r=800..1360, phi=-0.32..+0.28)
      const townM =
        smoothstep(770, 820, r) *
        (1 - smoothstep(1340, 1380, r)) *
        smoothstep(-0.34, -0.29, phi) *
        (1 - smoothstep(0.26, 0.30, phi));
      if (townM > 0.01) {
        h = lerp(h, 18.0, townM);
        roadMask = Math.max(roadMask, townM * 0.45);
      }

      // Taj Mahal Quartered Gardens (r=1420..1860, phi=-0.12..+0.12)
      const gMask =
        smoothstep(1400, 1435, r) *
        (1 - smoothstep(1855, 1885, r)) *
        smoothstep(-0.13, -0.10, phi) *
        (1 - smoothstep(0.10, 0.13, phi));
      if (gMask > 0.01) {
        h = lerp(h, 20.0, gMask);
        // Taj marble plinth at r=1740..1850
        if (r > 1735 && r < 1855 && Math.abs(phi) < 0.058) {
          const pB = smoothstep(1735, 1752, r) * (1 - smoothstep(1838, 1855, r)) * smoothstep(0.058, 0.048, Math.abs(phi));
          h = lerp(h, 24.5, pB);
        }
        // Long reflecting pool (r=1460..1720, phi=-0.01..+0.01)
        const poolDist = Math.abs(phi) * r;
        if (r > 1455 && r < 1720 && poolDist < 12) {
          const poolB = smoothstep(12, 8, poolDist) * smoothstep(1455, 1468, r) * (1 - smoothstep(1708, 1720, r));
          h = lerp(h, 18.4, poolB);
          if (poolB > 0.5) waterY = 19.6;
        }
      }

      // Yamuna River (r=1935..2200, flush to outer rim r=2200)
      const yamunaEdge = 1945 + 32 * Math.sin(phi * 9.0);
      if (r > yamunaEdge) {
        const yB = smoothstep(yamunaEdge, yamunaEdge + 55, r);
        h = lerp(h, -9.5, yB);
        if (h < 0.0) waterY = 0.0;
      }

      h = lerp(18.0, h, smoothstep(25, 240, r));
      break;
    }

    // -----------------------------------------------------------------------
    // 6: AUSTRALIA (Sydney Harbour, Bennelong Pt, CBD slope, Outback & Uluru)
    // -----------------------------------------------------------------------
    case 6: {
      // Red outback plains
      h = 26 + 11 * fbm2D(x * 0.0022, z * 0.0022, 4, 2.0, 0.5, 701);

      // Uluru monolith (r=840, phi=+0.06)
      const ulPos = polarToLocal(840, 0.06);
      // Oriented slightly diagonally in local XZ
      const ux = x - ulPos.x;
      const uz = z - ulPos.z;
      const cosA = Math.cos(0.45);
      const sinA = Math.sin(0.45);
      const rx = ux * cosA + uz * sinA;
      const rz = -ux * sinA + uz * cosA;
      const ulDist = Math.hypot(rx / 108, rz / 66);
      if (ulDist < 1.35) {
        // Steep sandstone flanks with flat weathered summit (+95 m above plains -> +124 m)
        const wall = smoothstep(1.22, 0.72, ulDist);
        const flutes = 2.6 * Math.sin(Math.atan2(rz, rx) * 28);
        const topNoise = 2.5 * fbm2D(x * 0.03, z * 0.03, 2, 2, 0.5, 702);
        h = Math.max(h, 28 + (95 + topNoise) * wall + flutes * wall * (1 - wall) * 3.5);
      }

      // CBD urban waterfront slope (r=1460..1800, phi=-0.32..-0.02)
      const cbdMask =
        smoothstep(1430, 1480, r) *
        (1 - smoothstep(1780, 1830, r)) *
        smoothstep(-0.34, -0.29, phi) *
        (1 - smoothstep(-0.04, 0.02, phi));
      if (cbdMask > 0.01) {
        const slopeCBD = lerp(30.0, 9.0, smoothstep(1460, 1800, r));
        h = lerp(h, slopeCBD, cbdMask);
        roadMask = Math.max(roadMask, cbdMask * 0.7);
      }

      // Sydney Harbour basin (r=1720..2200, flush to phi=-pi/8 & r=2200)
      const harbPhiMask = 1 - smoothstep(0.18, 0.30, phi);
      const harbR = 1730 + 55 * Math.cos(phi * 6.0);
      if (r > harbR && harbPhiMask > 0.01) {
        const hB = smoothstep(harbR, harbR + 90, r) * harbPhiMask;
        h = lerp(h, -20.0, hB);

        // Bennelong Point peninsula for Opera House (r=1920, phi=-0.14)
        const opPos = polarToLocal(1920, -0.14);
        const dOp = Math.hypot(x - opPos.x, z - opPos.z);
        if (dOp < 85) {
          h = Math.max(h, lerp(-12, 6.5, smoothstep(85, 48, dOp)));
        }
        // Harbour Bridge abutments (r=1760, phi=-0.24 & +0.24)
        const brL = polarToLocal(1760, -0.24);
        if (Math.hypot(x - brL.x, z - brL.z) < 62) {
          h = Math.max(h, lerp(0, 26, smoothstep(62, 26, Math.hypot(x - brL.x, z - brL.z))));
        }
        if (h < 0.0) waterY = 0.0;
      }

      h = lerp(22.0, h, smoothstep(25, 240, r));
      break;
    }

    // -----------------------------------------------------------------------
    // 7: KENYA (Maasai Mara grasslands, Mara River crossing flush +-pi/8)
    // -----------------------------------------------------------------------
    case 7: {
      // Gentle savannah hills
      h = 26 + 22 * fbm2D(x * 0.0018, z * 0.0018, 4, 2.0, 0.5, 801);

      // Maasai Village clearing (r=960, phi=-0.18)
      const mvPos = polarToLocal(960, -0.18);
      const dMv = Math.hypot(x - mvPos.x, z - mvPos.z);
      if (dMv < 110) {
        h = lerp(h, 30.0, smoothstep(110, 55, dMv));
      }

      // Mara River Crossing (r=1380..1760, spanning flush across phi=-pi/8..+pi/8)
      const maraCenterR = 1560 + 58 * Math.sin(phi * 5.2) + 22 * Math.cos(phi * 9.0);
      const dMara = Math.abs(r - maraCenterR);
      if (dMara < 145) {
        // Gentle sloped banks for wildebeest crossing, riverbed at -11 m
        const bankSlope = smoothstep(145, 58, dMara);
        const bed = smoothstep(62, 26, dMara);
        h = lerp(h, 8.0, bankSlope);
        h = lerp(h, -11.0, bed);
        if (h < 0.0) waterY = 0.0;
      }

      h = lerp(24.0, h, smoothstep(25, 240, r));
      break;
    }

    default:
      break;
  }

  return { h, waterY, roadMask, surfaceHint };
}

export function evalCountryHeightAnalytical(i, r, phi) {
  return evalCountryDetailAnalytical(i, r, phi).h;
}

// ---------------------------------------------------------------------------
// 1024x1024 Heightfield & Water-Mask Precomputation
// ---------------------------------------------------------------------------

function _sampleGridBilinear(grid, r, phi) {
  const u = clamp01((phi + WEDGE_HALF_ANGLE) / PHI_SPAN);
  const v = clamp01((r - R_INNER_LOCAL) / R_SPAN);
  const fx = u * (GRID_SIZE - 1);
  const fz = v * (GRID_SIZE - 1);
  const ix0 = Math.min(GRID_SIZE - 2, Math.floor(fx));
  const iz0 = Math.min(GRID_SIZE - 2, Math.floor(fz));
  const tx = fx - ix0;
  const tz = fz - iz0;

  const row0 = iz0 * GRID_SIZE;
  const row1 = (iz0 + 1) * GRID_SIZE;
  const a = grid[row0 + ix0];
  const b = grid[row0 + ix0 + 1];
  const c = grid[row1 + ix0];
  const d = grid[row1 + ix0 + 1];
  return lerp(lerp(a, b, tx), lerp(c, d, tx), tz);
}

function _buildWedgeGrid(i) {
  if (_heightGrids[i]) return;
  const n = GRID_SIZE * GRID_SIZE;
  const hGrid = new Float32Array(n);
  const wGrid = new Float32Array(n);

  const invGm1 = 1 / (GRID_SIZE - 1);
  for (let iz = 0; iz < GRID_SIZE; iz++) {
    const r = R_INNER_LOCAL + iz * invGm1 * R_SPAN;
    const rowOff = iz * GRID_SIZE;
    for (let ix = 0; ix < GRID_SIZE; ix++) {
      const phi = -WEDGE_HALF_ANGLE + ix * invGm1 * PHI_SPAN;
      const { h, waterY } = evalCountryDetailAnalytical(i, r, phi);
      // High-frequency micro-relief (~2.1m grid detail)
      const rx = r * Math.sin(phi);
      const rz = -r * Math.cos(phi);
      const micro =
        waterY === null
          ? 0.45 * fbm2D(rx * 0.045, rz * 0.045, 2, 2.0, 0.5, 900 + i * 17)
          : 0.0;
      hGrid[rowOff + ix] = h + micro;
      wGrid[rowOff + ix] = waterY === null ? NaN : waterY;
    }
  }

  _heightGrids[i] = hGrid;
  _waterGrids[i] = wGrid;
}

// ---------------------------------------------------------------------------
// Public Height / Normal / Water / Biome Queries
// ---------------------------------------------------------------------------

export function getHeight(wedgeIdx, xLocal, zLocal) {
  const { r, phi } = localToPolar(xLocal, zLocal);
  const cut = _isInsideOpenCutout(wedgeIdx, r, phi);
  if (cut) return cut.floorY;

  if (!_heightGrids[wedgeIdx]) {
    _buildWedgeGrid(wedgeIdx);
  }
  return _sampleGridBilinear(_heightGrids[wedgeIdx], r, phi);
}

export function getWaterLevel(wedgeIdx, xLocal, zLocal) {
  const { r, phi } = localToPolar(xLocal, zLocal);
  if (r < R_INNER_LOCAL || r > R_OUTER_LOCAL || Math.abs(phi) > WEDGE_HALF_ANGLE) {
    return null;
  }
  if (!_waterGrids[wedgeIdx]) {
    const { waterY } = evalCountryDetailAnalytical(wedgeIdx, r, phi);
    return waterY;
  }
  const w = _sampleGridBilinear(_waterGrids[wedgeIdx], r, phi);
  return Number.isNaN(w) ? null : w;
}

export function getNormal(wedgeIdx, xLocal, zLocal, outVec3 = null) {
  const eps = 1.5;
  const hL = getHeight(wedgeIdx, xLocal - eps, zLocal);
  const hR = getHeight(wedgeIdx, xLocal + eps, zLocal);
  const hD = getHeight(wedgeIdx, xLocal, zLocal - eps);
  const hU = getHeight(wedgeIdx, xLocal, zLocal + eps);

  let nx = hL - hR;
  let ny = 2 * eps;
  let nz = hD - hU;
  const invLen = 1 / Math.hypot(nx, ny, nz);
  nx *= invLen;
  ny *= invLen;
  nz *= invLen;

  if (outVec3) {
    outVec3.set(nx, ny, nz);
    return outVec3;
  }
  return new THREE.Vector3(nx, ny, nz);
}

export function getSurfaceBiome(wedgeIdx, xLocal, zLocal) {
  const { r, phi } = localToPolar(xLocal, zLocal);
  const { h, waterY, roadMask } = evalCountryDetailAnalytical(wedgeIdx, r, phi);
  const n = getNormal(wedgeIdx, xLocal, zLocal);
  const slope = 1 - clamp01(n.y);
  const altitude = h;
  const moisture = waterY !== null ? 1.0 : clamp01(0.45 - slope * 0.4);

  let surfaceId = 'grass_lush';
  if (wedgeIdx === 0) {
    surfaceId = altitude > 220 ? 'snow' : slope > 0.28 ? 'rock_volcanic' : roadMask > 0.4 ? 'concrete_road' : 'grass_lush';
  } else if (wedgeIdx === 1) {
    surfaceId = phi > 0.08 && phi < 0.3 ? 'grass_lush' : slope > 0.3 ? 'rock_limestone' : 'sand_gold';
  } else if (wedgeIdx === 2) {
    surfaceId = altitude > 110 ? 'snow' : r > 1880 && phi > -0.05 ? 'sand_black' : slope > 0.28 ? 'rock_basalt' : 'moss_iceland';
  } else if (wedgeIdx === 3) {
    surfaceId = r > 1760 && phi < 0.08 ? 'sand_gold' : slope > 0.3 ? 'rock_granite' : 'grass_lush';
  } else if (wedgeIdx === 4) {
    surfaceId = altitude > 205 ? 'rock_limestone' : slope > 0.25 ? 'rock_red_canyon' : 'rock_sandstone';
  } else if (wedgeIdx === 5) {
    surfaceId = roadMask > 0.35 ? 'concrete_road' : waterY !== null ? 'soil_dark' : 'grass_lush';
  } else if (wedgeIdx === 6) {
    surfaceId = r > 1420 && phi < 0.05 ? 'concrete_road' : slope > 0.25 ? 'rock_sandstone' : 'soil_laterite';
  } else if (wedgeIdx === 7) {
    surfaceId = waterY !== null ? 'soil_dark' : slope > 0.25 ? 'rock_volcanic' : 'grass_savannah';
  }

  return { slope, altitude, moisture, surfaceId };
}

// ---------------------------------------------------------------------------
// Rendered Mesh Grid + Exact Barycentric Height Lookup
// ---------------------------------------------------------------------------

const _meshGrids = new Array(NUM_WEDGES).fill(null);

function _ensureMeshGrid(wedgeIdx) {
  if (_meshGrids[wedgeIdx]) return _meshGrids[wedgeIdx];
  if (!_heightGrids[wedgeIdx]) _buildWedgeGrid(wedgeIdx);

  const nr1 = MESH_NR + 1;
  const np1 = MESH_NPHI + 1;
  const rGrid = new Float32Array(nr1);
  const phiGrid = new Float32Array(np1);

  // Smooth radial grading: slightly finer detail in populated r=650..2150 zone
  for (let ir = 0; ir <= MESH_NR; ir++) {
    const t = ir / MESH_NR;
    const warped = 0.72 * t + 0.28 * Math.pow(t, 0.85);
    rGrid[ir] = R_INNER_LOCAL + warped * R_SPAN;
  }
  rGrid[0] = R_INNER_LOCAL;
  rGrid[MESH_NR] = R_OUTER_LOCAL;

  for (let ip = 0; ip <= MESH_NPHI; ip++) {
    const t = ip / MESH_NPHI;
    phiGrid[ip] = -WEDGE_HALF_ANGLE + t * PHI_SPAN;
  }
  phiGrid[0] = -WEDGE_HALF_ANGLE;
  phiGrid[MESH_NPHI] = WEDGE_HALF_ANGLE;

  const numVerts = nr1 * np1;
  const xs = new Float32Array(numVerts);
  const ys = new Float32Array(numVerts);
  const zs = new Float32Array(numVerts);
  const hGrid = _heightGrids[wedgeIdx];

  for (let ir = 0; ir < nr1; ir++) {
    const r = rGrid[ir];
    const rowOff = ir * np1;
    for (let ip = 0; ip < np1; ip++) {
      const phi = phiGrid[ip];
      const idx = rowOff + ip;
      xs[idx] = r * Math.sin(phi);
      zs[idx] = -r * Math.cos(phi);
      ys[idx] = _sampleGridBilinear(hGrid, r, phi);
    }
  }

  const data = {
    nr: MESH_NR,
    nphi: MESH_NPHI,
    nr1,
    np1,
    rGrid,
    phiGrid,
    xs,
    ys,
    zs,
  };
  _meshGrids[wedgeIdx] = data;
  return data;
}

export function getTerrainMeshGrid(wedgeIdx) {
  return _ensureMeshGrid(wedgeIdx);
}

/**
 * Exact boundary elevations & coordinates for 1:1 sealing with cutfaces.js.
 */
export function getBoundarySamples(wedgeIdx) {
  const g = _ensureMeshGrid(wedgeIdx);
  const { nr, nphi, np1, rGrid, phiGrid, xs, ys, zs } = g;

  const ccw = []; // phi = -pi/8 (ip = 0, ir = 0..nr)
  const cw = []; // phi = +pi/8 (ip = nphi, ir = 0..nr)
  for (let ir = 0; ir <= nr; ir++) {
    const iCCW = ir * np1;
    const iCW = ir * np1 + nphi;
    ccw.push({ r: rGrid[ir], phi: phiGrid[0], x: xs[iCCW], y: ys[iCCW], z: zs[iCCW] });
    cw.push({ r: rGrid[ir], phi: phiGrid[nphi], x: xs[iCW], y: ys[iCW], z: zs[iCW] });
  }

  const outer = []; // r = 2200 (ir = nr, ip = 0..nphi)
  const inner = []; // r = 25 (ir = 0, ip = 0..nphi)
  for (let ip = 0; ip <= nphi; ip++) {
    const iOut = nr * np1 + ip;
    const iIn = ip;
    outer.push({ r: rGrid[nr], phi: phiGrid[ip], x: xs[iOut], y: ys[iOut], z: zs[iOut] });
    inner.push({ r: rGrid[0], phi: phiGrid[ip], x: xs[iIn], y: ys[iIn], z: zs[iIn] });
  }

  return { ccw, cw, outer, inner };
}

function _baryHeight2D(px, pz, ax, az, ay, bx, bz, by, cx, cz, cy) {
  const v0x = bx - ax;
  const v0z = bz - az;
  const v1x = cx - ax;
  const v1z = cz - az;
  const v2x = px - ax;
  const v2z = pz - az;

  const denom = v0x * v1z - v1x * v0z;
  if (Math.abs(denom) < 1e-10) return null;
  const invDenom = 1 / denom;
  const v = (v2x * v1z - v1x * v2z) * invDenom;
  const w = (v0x * v2z - v2x * v0z) * invDenom;
  const u = 1 - v - w;
  if (u >= -1e-4 && v >= -1e-4 && w >= -1e-4) {
    return u * ay + v * by + w * cy;
  }
  return null;
}

/**
 * Exact barycentric elevation on the actual rendered terrain mesh triangle
 * containing (xLocal, zLocal). Mandatory for all ground-contact placement.
 */
export function getRenderedMeshHeight(wedgeIdx, xLocal, zLocal) {
  const g = _ensureMeshGrid(wedgeIdx);
  const { r, phi } = localToPolar(xLocal, zLocal);

  const cut = _isInsideOpenCutout(wedgeIdx, r, phi);
  if (cut) return cut.floorY;

  const rClamped = clamp(r, R_INNER_LOCAL, R_OUTER_LOCAL);
  const phiClamped = clamp(phi, -WEDGE_HALF_ANGLE, WEDGE_HALF_ANGLE);

  // Binary search rGrid
  const { nr, nphi, np1, rGrid, phiGrid, xs, ys, zs } = g;
  let lo = 0;
  let hi = nr - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (rGrid[mid] <= rClamped) lo = mid;
    else hi = mid - 1;
  }
  const ir0 = lo;

  const ip0 = Math.min(
    nphi - 1,
    Math.max(0, Math.floor(((phiClamped + WEDGE_HALF_ANGLE) / PHI_SPAN) * nphi))
  );

  // Test primary cell and immediate neighbor cells (handles tiny polar edge curvature)
  for (let dr = 0; dr <= 1; dr++) {
    const ir = ir0 + (dr === 1 ? -1 : 0);
    if (ir < 0 || ir >= nr) continue;
    for (let dp = 0; dp <= 1; dp++) {
      const ip = ip0 + (dp === 1 ? -1 : 0);
      if (ip < 0 || ip >= nphi) continue;

      const iA = ir * np1 + ip;
      const iB = iA + 1;
      const iC = (ir + 1) * np1 + ip;
      const iD = iC + 1;

      const h1 = _baryHeight2D(
        xLocal, zLocal,
        xs[iA], zs[iA], ys[iA],
        xs[iB], zs[iB], ys[iB],
        xs[iC], zs[iC], ys[iC]
      );
      if (h1 !== null) return h1;

      const h2 = _baryHeight2D(
        xLocal, zLocal,
        xs[iB], zs[iB], ys[iB],
        xs[iD], zs[iD], ys[iD],
        xs[iC], zs[iC], ys[iC]
      );
      if (h2 !== null) return h2;
    }
  }

  // Fallback bilinear on mesh grid
  const u = clamp01((rClamped - rGrid[ir0]) / Math.max(1e-5, rGrid[ir0 + 1] - rGrid[ir0]));
  const v = clamp01((phiClamped - phiGrid[ip0]) / Math.max(1e-6, phiGrid[ip0 + 1] - phiGrid[ip0]));
  const iA = ir0 * np1 + ip0;
  const iB = iA + 1;
  const iC = (ir0 + 1) * np1 + ip0;
  const iD = iC + 1;
  return lerp(lerp(ys[iA], ys[iB], v), lerp(ys[iC], ys[iD], v), u);
}

/**
 * World-space ground elevation query using rendered mesh height.
 */
export function getWorldGroundHeight(worldX, worldZ, t = 0) {
  const res = findWedgeAtWorldPos({ x: worldX, y: 0, z: worldZ }, t);
  if (!res.inSolid) {
    return {
      hit: false,
      height: -560,
      wedgeIdx: res.wedgeIdx,
      inCutGap: true,
    };
  }
  const height = getRenderedMeshHeight(res.wedgeIdx, res.xLocal, res.zLocal);
  return {
    hit: true,
    height,
    wedgeIdx: res.wedgeIdx,
    inCutGap: false,
  };
}

// ---------------------------------------------------------------------------
// Terrain Material & Custom Triplanar PBR Shader (attachCSM)
// ---------------------------------------------------------------------------

const COUNTRY_TERRAIN_MATS = [
  ['grass_lush', 'rock_volcanic', 'soil_dark', 'snow', 'concrete_road'], // 0: Japan
  ['sand_gold', 'rock_limestone', 'grass_lush', 'rock_sandstone', 'brick_mud'], // 1: Egypt
  ['moss_iceland', 'rock_basalt', 'sand_black', 'snow', 'rock_volcanic'], // 2: Iceland
  ['grass_lush', 'rock_granite', 'sand_gold', 'soil_dark', 'mosaic_copacabana'], // 3: Brazil
  ['rock_red_canyon', 'rock_sandstone', 'rock_limestone', 'soil_laterite', 'concrete_road'], // 4: USA
  ['grass_lush', 'soil_dark', 'rock_sandstone', 'marble_white_inlay', 'concrete_road'], // 5: India
  ['soil_laterite', 'rock_sandstone', 'grass_savannah', 'sand_gold', 'concrete_road'], // 6: Australia
  ['grass_savannah', 'soil_laterite', 'rock_volcanic', 'soil_dark', 'sand_gold'], // 7: Kenya
];

function createCountryTerrainMaterial(wedgeIdx, csm = null) {
  const matNames = COUNTRY_TERRAIN_MATS[wedgeIdx] || COUNTRY_TERRAIN_MATS[0];
  const baseTex = getMaterialTextures(matNames[0]);
  const tex1 = getMaterialTextures(matNames[1]);
  const tex2 = getMaterialTextures(matNames[2]);
  const tex3 = getMaterialTextures(matNames[3]);
  const tex4 = getMaterialTextures(matNames[4]);

  const material = new THREE.MeshStandardMaterial({
    map: baseTex.map,
    normalMap: baseTex.normalMap,
    roughnessMap: baseTex.roughnessMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.92,
    metalness: 0.02,
  });

  attachCSM(
    material,
    csm,
    (shader) => {
      shader.uniforms.uTex1 = { value: tex1.map };
      shader.uniforms.uTex2 = { value: tex2.map };
      shader.uniforms.uTex3 = { value: tex3.map };
      shader.uniforms.uTex4 = { value: tex4.map };
      shader.uniforms.uNorm1 = { value: tex1.normalMap };
      shader.uniforms.uNorm2 = { value: tex2.normalMap };
      shader.uniforms.uWedgeIdx = { value: wedgeIdx };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec4 aBiome;
          varying vec4 vBiome;
          varying vec3 vLocalPos;
          varying vec3 vLocalNorm;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vBiome = aBiome;
          vLocalPos = position;
          vLocalNorm = normal;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uTex1;
          uniform sampler2D uTex2;
          uniform sampler2D uTex3;
          uniform sampler2D uTex4;
          uniform sampler2D uNorm1;
          uniform sampler2D uNorm2;
          uniform float uWedgeIdx;
          varying vec4 vBiome;
          varying vec3 vLocalPos;
          varying vec3 vLocalNorm;

          float hash31(vec3 p) {
            p = fract(p * 0.1031);
            p += dot(p, p.yzx + 33.33);
            return fract((p.x + p.y) * p.z);
          }

          float triNoise(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float n000 = hash31(i);
            float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
            float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
            float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
            float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
            float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
            float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
            float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
            return mix(
              mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
              mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
              f.z
            );
          }
          `
        )
        .replace(
          '#include <map_fragment>',
          `
          vec2 uvMacro = vLocalPos.xz * 0.045;
          vec2 uvMicro = vLocalPos.xz * 0.24;

          vec4 col0 = mix(texture2D(map, uvMacro), texture2D(map, uvMicro), 0.35);
          vec4 col1 = mix(texture2D(uTex1, uvMacro), texture2D(uTex1, uvMicro), 0.35);
          vec4 col2 = mix(texture2D(uTex2, uvMacro), texture2D(uTex2, uvMicro), 0.35);
          vec4 col3 = mix(texture2D(uTex3, uvMacro), texture2D(uTex3, uvMicro), 0.35);
          vec4 col4 = texture2D(uTex4, uvMicro * 0.8);

          // Blend 5 country PBR materials by slope, altitude, moisture & road mask
          float wSlope = vBiome.x;
          float wAlt = vBiome.y;
          float wWet = vBiome.z;
          float wRoad = vBiome.w;

          vec3 blended = col0.rgb;
          blended = mix(blended, col2.rgb, clamp(wWet, 0.0, 1.0));
          blended = mix(blended, col1.rgb, clamp(wSlope, 0.0, 1.0));
          blended = mix(blended, col3.rgb, clamp(wAlt, 0.0, 1.0));
          blended = mix(blended, col4.rgb, clamp(wRoad, 0.0, 1.0));

          // Triplanar rock strata & close-up micro-grain (< 250 m from camera)
          float camDist = length(vViewPosition);
          float closeFade = 1.0 - smoothstep(45.0, 250.0, camDist);

          float detailA = triNoise(vLocalPos * 0.55);
          float detailB = triNoise(vLocalPos * 2.1);
          float microShade = 0.88 + 0.24 * (0.65 * detailA + 0.35 * detailB);

          // Canyon / cliff horizontal sedimentary banding on steep faces
          float strataWave = sin(vLocalPos.y * 0.65 + detailA * 3.5);
          float cliffStrata = mix(1.0, 0.86 + 0.26 * (0.5 + 0.5 * strataWave), wSlope);

          blended *= mix(1.0, microShade, 0.35 + 0.65 * closeFade) * cliffStrata;
          diffuseColor.rgb *= blended;
          `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          float camDistN = length(vViewPosition);
          float closeN = 1.0 - smoothstep(35.0, 240.0, camDistN);
          if (closeN > 0.01) {
            vec2 uvN = vLocalPos.xz * 0.24;
            vec3 nSlope = texture2D(uNorm1, uvN).xyz * 2.0 - 1.0;
            vec3 nWet = texture2D(uNorm2, uvN).xyz * 2.0 - 1.0;
            vec3 microPerturb = mix(nWet, nSlope, vBiome.x);
            normal = normalize(normal + vec3(microPerturb.x, 0.0, microPerturb.y) * (0.28 * closeN));
          }
          `
        );
    },
    `terrain_${wedgeIdx}`
  );

  return material;
}

// ---------------------------------------------------------------------------
// 8 Spatial Terrain Chunks per Wedge + Cutout Index Rebuild
// ---------------------------------------------------------------------------

function _computeBiomeWeights(wedgeIdx, r, phi, y, nx, ny, nz, roadMask, waterY) {
  const slope = 1 - clamp01(ny);
  let wSlope = smoothstep(0.14, 0.42, slope);
  let wAlt = 0;
  let wWet = waterY !== null ? 0.9 : 0;
  let wRoad = clamp01(roadMask);

  if (wedgeIdx === 0) {
    // Japan: snow above 215m, volcanic rock on steep slopes, dark wet soil near lake/paddies
    wAlt = smoothstep(205, 265, y);
    if (waterY !== null || y < 2.5) wWet = 0.85;
  } else if (wedgeIdx === 1) {
    // Egypt: Nile green strip around phi=+0.19, sandstone on escarpments
    const nilePhi = 0.19 + 0.032 * Math.sin(r * 0.0042);
    const dNile = Math.abs(phi - nilePhi) * r;
    if (dNile < 165 && r > 420) wWet = Math.max(wWet, smoothstep(165, 65, dNile));
    wAlt = smoothstep(30, 42, y) * smoothstep(-0.26, -0.18, phi) * (1 - smoothstep(0.02, 0.08, phi));
  } else if (wedgeIdx === 2) {
    // Iceland: black beach at outer coast, snow on glacier/peaks
    const isGlacier = r > 1520 && r < 2110 && phi > -0.27 && phi < 0.05;
    wAlt = isGlacier ? 0.95 : smoothstep(130, 180, y);
    if (r > 1880 && phi > -0.06) wWet = 0.95; // black sand
  } else if (wedgeIdx === 3) {
    // Brazil: Copacabana beach & mosaic, granite domes
    if (r > 1760 && phi < 0.08) wAlt = 0.9; // sand_gold
    if (r > 1755 && r < 1810 && phi < 0.08) wRoad = 0.95; // mosaic_copacabana
    if (y > 90) wSlope = Math.max(wSlope, smoothstep(90, 140, y));
  } else if (wedgeIdx === 4) {
    // USA: limestone cap > 205m, canyon sandstone mid, dark wet floor near river
    wAlt = smoothstep(195, 220, y);
    wSlope = smoothstep(0.08, 0.35, slope);
    if (y < 30) wWet = 0.75;
  } else if (wedgeIdx === 5) {
    // India: marble plinth at Taj, dark soil along Yamuna
    if (r > 1735 && r < 1855 && Math.abs(phi) < 0.058) wAlt = 0.95;
    if (r > 1920) wWet = 0.9;
  } else if (wedgeIdx === 6) {
    // Australia: Uluru sandstone (r ~ 840, phi ~ 0.06), savannah & gold sand near harbour
    if (y > 42) wSlope = 0.95;
    if (r > 1700 && r < 1760 && phi < 0.2) wAlt = 0.8;
  } else if (wedgeIdx === 7) {
    // Kenya: laterite soil on slopes/tracks, dark wet mud at Mara River
    if (waterY !== null) wWet = 0.95;
  }

  return [wSlope, wAlt, wWet, wRoad];
}

function _buildChunkIndex(wedgeIdx, grid, r0, r1, p0, p1) {
  const { np1, rGrid, phiGrid } = grid;
  const indices = [];

  for (let ir = r0; ir < r1; ir++) {
    const rMid = 0.5 * (rGrid[ir] + rGrid[ir + 1]);
    for (let ip = p0; ip < p1; ip++) {
      const phiMid = 0.5 * (phiGrid[ip] + phiGrid[ip + 1]);
      if (_isInsideOpenCutout(wedgeIdx, rMid, phiMid)) continue;

      const iA = ir * np1 + ip;
      const iB = iA + 1;
      const iC = (ir + 1) * np1 + ip;
      const iD = iC + 1;

      // CCW from +Y
      indices.push(iA, iB, iC);
      indices.push(iB, iD, iC);
    }
  }
  return indices;
}

function _applyCutoutsToWedgeMesh(wedgeIdx) {
  const entry = _wedgeMeshes[wedgeIdx];
  if (!entry) return;
  const grid = _ensureMeshGrid(wedgeIdx);
  for (let c = 0; c < entry.chunks.length; c++) {
    const ch = entry.chunks[c];
    const idxArr = _buildChunkIndex(wedgeIdx, grid, ch.r0, ch.r1, ch.p0, ch.p1);
    ch.mesh.geometry.setIndex(idxArr);
    ch.mesh.geometry.computeBoundingSphere();
  }
}

export function buildWedgeTerrainMesh(wedgeIdx, csm = null) {
  if (_wedgeMeshes[wedgeIdx]) return _wedgeMeshes[wedgeIdx].group;

  const grid = _ensureMeshGrid(wedgeIdx);
  const { nr, nphi, nr1, np1, rGrid, phiGrid, xs, ys, zs } = grid;

  const numVerts = nr1 * np1;
  const positions = new Float32Array(numVerts * 3);
  const normals = new Float32Array(numVerts * 3);
  const uvs = new Float32Array(numVerts * 2);
  const biomes = new Float32Array(numVerts * 4);

  const tmpN = new THREE.Vector3();

  for (let ir = 0; ir < nr1; ir++) {
    const r = rGrid[ir];
    const v = ir / nr;
    for (let ip = 0; ip < np1; ip++) {
      const phi = phiGrid[ip];
      const u = ip / nphi;
      const idx = ir * np1 + ip;
      const x = xs[idx];
      const y = ys[idx];
      const z = zs[idx];

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;

      getNormal(wedgeIdx, x, z, tmpN);
      normals[idx * 3] = tmpN.x;
      normals[idx * 3 + 1] = tmpN.y;
      normals[idx * 3 + 2] = tmpN.z;

      const { roadMask, waterY } = evalCountryDetailAnalytical(wedgeIdx, r, phi);
      const [wS, wA, wW, wR] = _computeBiomeWeights(
        wedgeIdx,
        r,
        phi,
        y,
        tmpN.x,
        tmpN.y,
        tmpN.z,
        roadMask,
        waterY
      );
      biomes[idx * 4] = wS;
      biomes[idx * 4 + 1] = wA;
      biomes[idx * 4 + 2] = wW;
      biomes[idx * 4 + 3] = wR;
    }
  }

  const material = createCountryTerrainMaterial(wedgeIdx, csm);
  const group = new THREE.Group();
  group.name = `terrain_wedge_${wedgeIdx}`;

  // Partition into 8 spatial chunks (4 radial x 2 angular)
  const rSplits = [0, 60, 120, 180, nr];
  const pSplits = [0, Math.floor(nphi / 2), nphi];
  const chunks = [];

  // Shared attribute buffers per wedge (only index buffer differs per chunk)
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  const uvAttr = new THREE.BufferAttribute(uvs, 2);
  const bioAttr = new THREE.BufferAttribute(biomes, 4);

  for (let cr = 0; cr < 4; cr++) {
    for (let cp = 0; cp < 2; cp++) {
      const r0 = rSplits[cr];
      const r1 = rSplits[cr + 1];
      const p0 = pSplits[cp];
      const p1 = pSplits[cp + 1];

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', posAttr);
      geom.setAttribute('normal', normAttr);
      geom.setAttribute('uv', uvAttr);
      geom.setAttribute('aBiome', bioAttr);
      geom.setIndex(_buildChunkIndex(wedgeIdx, grid, r0, r1, p0, p1));

      // Compute tight chunk bounding box/sphere from actual chunk vertex subset
      const box = new THREE.Box3();
      for (let ir = r0; ir <= r1; ir++) {
        for (let ip = p0; ip <= p1; ip++) {
          const idx = ir * np1 + ip;
          box.expandByPoint(
            new THREE.Vector3(positions[idx * 3], positions[idx * 3 + 1], positions[idx * 3 + 2])
          );
        }
      }
      geom.boundingBox = box;
      geom.boundingSphere = new THREE.Sphere();
      box.getBoundingSphere(geom.boundingSphere);

      const mesh = new THREE.Mesh(geom, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      mesh.name = `terrain_${wedgeIdx}_chunk_${cr}_${cp}`;
      group.add(mesh);

      chunks.push({ r0, r1, p0, p1, mesh });
    }
  }

  _wedgeMeshes[wedgeIdx] = { group, material, chunks };
  return group;
}

export function buildTerrainMeshes(wedgeGroups, csm = null) {
  const out = [];
  for (let i = 0; i < NUM_WEDGES; i++) {
    const tGroup = buildWedgeTerrainMesh(i, csm);
    if (wedgeGroups && wedgeGroups[i]) {
      wedgeGroups[i].add(tGroup);
    }
    out.push(tGroup);
  }
  return out;
}

/**
 * Async terrain initializer: precomputes all 8 1024x1024 height/water grids
 * yielding via nextFrame() between wedges, and optionally attaches meshes to wedgeGroups.
 */
export function initTerrain(options = {}) {
  if (_terrainInitPromise) {
    return _terrainInitPromise.then((res) => {
      if (options.wedgeGroups) {
        buildTerrainMeshes(options.wedgeGroups, options.csm || null);
      }
      return res;
    });
  }

  _terrainInitPromise = (async () => {
    for (let i = 0; i < NUM_WEDGES; i++) {
      _buildWedgeGrid(i);
      _ensureMeshGrid(i);
      await nextFrame();
    }
    if (options.wedgeGroups) {
      buildTerrainMeshes(options.wedgeGroups, options.csm || null);
    }
    return { gridsReady: true };
  })();

  return _terrainInitPromise;
}
