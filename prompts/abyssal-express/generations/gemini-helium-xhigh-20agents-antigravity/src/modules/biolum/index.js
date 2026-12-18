import * as THREE from 'three';
import {
  SPECIES_PALETTES,
  createTrackCache
} from './palette.js';
import { createJellyfishCathedral } from './jellyfish.js';
import { createCurtainsAndCombJellies } from './curtains.js';
import { createSeabedEcosystem } from './seabed.js';
import { createBiolumPlankton } from './plankton.js';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-6, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export async function createModule({ renderer, seed, track, shared }) {
  void renderer;
  void shared;

  const rng = track.mulberry32((seed >>> 0) ^ 0xB1011A7E);
  const trackCache = createTrackCache(track, 0.50, 0.84, 280);

  const root = new THREE.Group();
  root.name = 'biolum_cathedral_module';

  const jelly = createJellyfishCathedral({ rng, trackCache, palettes: SPECIES_PALETTES });
  const curtains = createCurtainsAndCombJellies({ rng, trackCache, palettes: SPECIES_PALETTES });
  const seabed = createSeabedEcosystem({ rng, trackCache, palettes: SPECIES_PALETTES });
  const plankton = createBiolumPlankton({ rng, trackCache, track });

  root.add(seabed.group, curtains.group, jelly.group, plankton.group);

  // Subtle local bioluminescent PointLight accents tracking the train inside Zone 4
  // (zero DirectionalLight/HemisphereLight per CONTRACT.md — Agent 17 owns global lighting).
  // Casts rich neon cyan / magenta / UV / gold reflections across the glass tunnel & train shell.
  const lightRig = new THREE.Group();
  lightRig.name = 'biolum_local_lights';
  const lightDefs = [
    { color: 0x00e8ff, ds:  0.003, r: -18, u:  16, base: 140, dist: 95, freq: 1.15, ph: 0.0 },
    { color: 0xff2ea6, ds:  0.006, r:  19, u:  14, base: 125, dist: 90, freq: 1.35, ph: 1.7 },
    { color: 0x8d42ff, ds: -0.004, r: -17, u:  18, base: 120, dist: 92, freq: 0.95, ph: 3.1 },
    { color: 0xffb833, ds:  0.011, r:  16, u:  12, base: 105, dist: 85, freq: 1.55, ph: 4.4 }
  ];
  const lights = lightDefs.map((d) => {
    const l = new THREE.PointLight(d.color, 0, d.dist, 1.4);
    lightRig.add(l);
    return { light: l, def: d };
  });
  root.add(lightRig);

  // Useful world anchors for camera/FX integration
  const centerAnchor = new THREE.Object3D();
  centerAnchor.name = 'biolumCathedralCenter';
  centerAnchor.position.copy(trackCache.point(0.652, 0, 12));
  root.add(centerAnchor, jelly.heroAnchor, curtains.ascentAnchor);

  const anchors = {
    biolumCathedralCenter: centerAnchor,
    biolumHeroJelly: jelly.heroAnchor,
    biolumAscentCurtain: curtains.ascentAnchor
  };

  // Expose lightweight metadata for QA/debugging
  root.userData.biolumCounts = {
    jellyfish: jelly.counts,
    curtains: curtains.counts,
    seabed: seabed.counts,
    plankton: plankton.counts
  };

  function update(t) {
    const tc = Math.max(0, Math.min(track.DURATION, Number(t) || 0));
    const s = track.trainS(tc);

    // Keep module visible across Zone 4 plus wide entry/exit buffers so forward/back look never pops
    const active = tc >= 16.0 && tc <= 41.0;
    root.visible = active;
    if (!active) return;

    jelly.update(tc);
    curtains.update(tc);
    seabed.update(tc);
    plankton.update(tc);

    // Smoothly power local neon accent lights only while train approaches/traverses Zone 4
    const env = smoothstep(0.525, 0.562, s) * (1.0 - smoothstep(0.752, 0.798, s));
    for (const item of lights) {
      const { light, def } = item;
      if (env <= 0.001) {
        light.intensity = 0;
        continue;
      }
      const ls = Math.max(0.50, Math.min(0.83, s + def.ds));
      const p = trackCache.point(ls, def.r, def.u);
      light.position.copy(p);
      light.intensity = env * def.base * (0.78 + 0.22 * Math.sin(tc * def.freq + def.ph));
    }
  }

  return { root, update, anchors };
}
