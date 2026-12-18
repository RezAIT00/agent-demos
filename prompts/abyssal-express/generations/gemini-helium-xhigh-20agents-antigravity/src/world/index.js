import * as THREE from 'three';
import * as track from '../shared/track.js';

// All 16 visual scene modules owned by Agents 01..16.
// Each module exports: export async function createModule({ renderer, seed, track, shared })
// returning { root: THREE.Object3D, update(t), anchors?: Object }
export const MODULE_IDS = [
  'train_ext',
  'train_int',
  'tunnel',
  'ocean',
  'coral',
  'wrecks',
  'kelp',
  'whales',
  'vents',
  'city',
  'subs',
  'leviathan',
  'biolum',
  'trench',
  'harbor',
  'skybridge'
];

function createFallbackTunnelStub() {
  const g = new THREE.Group();
  g.name = 'stub_tunnel';
  const pts = track.TRACK_CURVE.getSpacedPoints(180);
  const tubeGeo = new THREE.TubeGeometry(track.TRACK_CURVE, 200, track.TUNNEL_RADIUS, 16, false);
  const tubeMat = new THREE.MeshPhysicalMaterial({
    color: 0x88d8ff,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide
  });
  g.add(new THREE.Mesh(tubeGeo, tubeMat));

  // Minimal stub train box
  const train = new THREE.Group();
  train.name = 'stub_train';
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 3.2, 24),
    new THREE.MeshStandardMaterial({ color: 0xeaf6ff, metalness: 0.6, roughness: 0.25, emissive: 0x0b2a40 })
  );
  body.position.y = -2.2;
  train.add(body);
  g.add(train);

  return {
    root: g,
    train,
    update(t) {
      const f = track.getFrame(track.trainS(t));
      train.position.copy(f.pos);
      train.quaternion.copy(f.quaternion);
    }
  };
}

export async function createWorld({ renderer, scene, seed = 20261218, onlyModules = null, availableModules = null }) {
  const root = new THREE.Group();
  root.name = 'abyssal_express_world';

  const modules = {};
  const sources = {};
  const anchors = {
    breachPoint: track.BREACH_POINT.clone(),
    trainNose: new THREE.Object3D(),
    cabinPov: new THREE.Object3D()
  };
  const shared = { anchors, modules, scene };

  // Dynamic import of every real module present; graceful skip if still being written
  let idx = 0;
  for (const id of MODULE_IDS) {
    idx++;
    if (onlyModules && !onlyModules.has(id)) {
      sources[id] = 'skipped';
      continue;
    }
    if (availableModules && !availableModules.has(id)) {
      sources[id] = 'stub';
      continue;
    }
    try {
      const mod = await import(`../modules/${id}/index.js`);
      if (typeof mod.createModule === 'function') {
        const inst = await mod.createModule({ renderer, seed: seed + idx * 1013, track, shared });
        if (inst && inst.root) {
          root.add(inst.root);
          modules[id] = inst;
          sources[id] = 'real';
          if (inst.anchors) Object.assign(anchors, inst.anchors);
        } else {
          sources[id] = 'empty';
        }
      } else {
        sources[id] = 'missing_export';
      }
    } catch (err) {
      sources[id] = 'stub';
    }
  }

  // If neither tunnel nor train_ext is ready yet, attach lightweight stub so stills always work
  let fallback = null;
  if (sources.tunnel !== 'real' || sources.train_ext !== 'real') {
    fallback = createFallbackTunnelStub();
    if (sources.tunnel === 'real') fallback.root.children[0].visible = false;
    if (sources.train_ext === 'real') fallback.train.visible = false;
    root.add(fallback.root);
  }

  function update(t) {
    const f = track.getFrame(track.trainS(t));
    // Default anchors follow train if train_ext / train_int didn't override
    anchors.trainNose.position.copy(f.pos).addScaledVector(f.tangent, 16);
    anchors.trainNose.quaternion.copy(f.quaternion);
    anchors.cabinPov.position.copy(f.pos).addScaledVector(f.up, -1.2).addScaledVector(f.tangent, 6);
    anchors.cabinPov.quaternion.copy(f.quaternion);

    if (fallback) fallback.update(t);
    for (const id of MODULE_IDS) {
      const m = modules[id];
      if (m && typeof m.update === 'function') {
        m.update(t);
      }
    }
  }

  return { root, modules, sources, anchors, track, update };
}
