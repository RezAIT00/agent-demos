import * as THREE from 'three';
import {
  createFacadeTextureSets,
  createPromenadeTexture,
  createCliffRockTexture,
  createLighthouseTexture,
  createTerminalGlassTexture,
  createGlowSpriteTexture,
  createCityHazeTexture
} from './textures.js';
import { buildSkyline } from './skyline.js';
import { buildTerminal } from './terminal.js';
import { buildHeadlandAndHarborWorks } from './headland.js';
import { buildHarborVessels } from './vessels.js';

/**
 * Zone 6: Golden Sunset Coastal Metropolis & Harbor (Y >= 0, s = 0.85 .. 1.00, Z = 5100 .. 7200).
 * Pure code procedural Three.js module — zero external assets, zero scene-wide Directional/Hemisphere lights.
 * Deterministic pure function of t in [0, 45].
 */
export async function createModule({ renderer, seed, track, shared }) {
  const rng = track.mulberry32((seed ^ 0x48a7b02) >>> 0);
  const root = new THREE.Group();
  root.name = 'harbor_module';

  // Build crisp procedural PBR + emissive texture library
  const facadeSets = createFacadeTextureSets(rng);
  const promTex = createPromenadeTexture(rng);
  const cliffTex = createCliffRockTexture(rng);
  const lhTex = createLighthouseTexture(rng);
  const glassTex = createTerminalGlassTexture();
  const glowTex = createGlowSpriteTexture();
  const hazeTex = createCityHazeTexture();

  // 1. Crescent Bay Coastal Metropolis Skyline (100+ sculpted skyscrapers, waterfront promenade, highway lights, mountains)
  const skyline = buildSkyline({ facadeSets, promTex, glowTex, hazeTex, rng });
  root.add(skyline.root);

  // 2. Grand Curved Glass-and-Steel Coastal Arrival Terminal (framing s = 0.99 .. 1.00, Z ~ 5770 .. 6030, Y ~ 54)
  const terminal = buildTerminal({ track, glassTex, promTex, glowTex });
  root.add(terminal.root);

  // 3. Rocky Headland, White-and-Crimson Lighthouse, Breakwaters, Channel Buoys & East Pier Observation Ferris Wheel
  const works = buildHeadlandAndHarborWorks({ cliffTex, lhTex, promTex, glowTex, rng });
  root.add(works.root);

  // 4. 28 Illuminated Ferries, Superyachts, Container Ships & Sailboats with animated glowing wakes
  const vessels = buildHarborVessels({ rng });
  root.add(vessels.root);

  function update(t) {
    const tc = Math.max(0, Math.min(track.DURATION, Number(t) || 0));
    skyline.update(tc);
    terminal.update(tc);
    works.update(tc);
    vessels.update(tc);
  }

  update(41.5);

  return {
    root,
    update,
    anchors: {
      skylineCenter: skyline.skylineCenter,
      terminal: terminal.terminalAnchor,
      lighthouse: works.lighthouseAnchor,
      ferrisWheel: works.ferrisWheelAnchor
    }
  };
}
