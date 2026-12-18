import * as THREE from 'three';
import { clamp, lerp, randRange, quatFromUp } from './math.js';
import { applyAbyssalRimShader } from './textures.js';

// Builds a single monumental industrial deep-sea gravity anchor caisson rooted deeply into bedrock
function createCaissonAssembly({ matConcrete, matSteel, matBeaconCyan, matBeaconAmber, matDark }) {
  const g = new THREE.Group();

  // Deep bedrock skirt foundation (extends far down to y = -65 so ZERO floating on any slope!)
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 19.5, 65, 8, 1), matConcrete);
  skirt.position.y = -32.5;
  g.add(skirt);

  // Heavy beveled gravity collar base
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 16.5, 6.5, 8, 1), matDark);
  collar.position.y = 2.8;
  g.add(collar);

  // Primary pressurized ballast hull drum
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 12.6, 22, 8, 1), matConcrete);
  drum.position.y = 14.5;
  g.add(drum);

  // Upper titanium flange & bolted cap
  const capFlange = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 11.4, 3.8, 12, 1), matSteel);
  capFlange.position.y = 26.2;
  g.add(capFlange);

  const domeCap = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 10.6, 5.4, 8, 1), matDark);
  domeCap.position.y = 30.6;
  g.add(domeCap);

  // 4 Massive diagonal shear buttress ribs bolting the hull to the gravity skirt
  const finGeo = new THREE.BoxGeometry(3.2, 24, 9.5);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const fin = new THREE.Mesh(finGeo, matSteel);
    fin.position.set(Math.cos(a) * 11.5, 12.0, Math.sin(a) * 11.5);
    fin.rotation.y = -a + Math.PI / 2;
    fin.rotation.x = 0.24;
    g.add(fin);
  }

  // Dual-drum hydraulic winch turret on top (cable anchor locus!)
  const winchBase = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 11.2), matSteel);
  winchBase.position.y = 34.4;
  g.add(winchBase);

  const winchDrum = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.1, 10.2, 12), matDark);
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(0, 36.8, 0);
  g.add(winchDrum);

  // Glowing pressurized marine beacons & collar strip
  const ringLight = new THREE.Mesh(new THREE.TorusGeometry(11.6, 0.34, 6, 16), matBeaconCyan);
  ringLight.rotation.x = Math.PI / 2;
  ringLight.position.y = 24.4;
  g.add(ringLight);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), i % 2 === 0 ? matBeaconAmber : matBeaconCyan);
    b.position.set(Math.cos(a) * 11.6, 27.6, Math.sin(a) * 11.6);
    g.add(b);
  }

  // Heavy top mast warning beacon
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, 9.0, 6), matSteel);
  mast.position.set(0, 41.0, 0);
  g.add(mast);
  const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), matBeaconAmber);
  beaconTip.position.set(0, 45.8, 0);
  g.add(beaconTip);

  // Local winch anchor offset (above drum)
  const winchPosLocal = new THREE.Vector3(0, 37.5, 0);
  return { group: g, winchPosLocal };
}

// Helper: build a straight or slightly catenary-sagging high-tension braided steel cable
function createCableMesh(pA, pB, radius, matCable, sag = 0.0) {
  const mid = new THREE.Vector3().lerpVectors(pA, pB, 0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
  const geo = new THREE.TubeGeometry(curve, 12, radius, 6, false);
  return new THREE.Mesh(geo, matCable);
}

export function buildCaissons({ track, checker, rng, textures, floodMat, veinMat }) {
  const group = new THREE.Group();
  group.name = 'trench_ascent_caissons';
  const upVec = new THREE.Vector3(0, 1, 0);

  const matConcrete = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    map: textures.caisson.map,
    bumpMap: textures.caisson.bumpMap,
    bumpScale: 0.95,
    roughnessMap: textures.caisson.roughnessMap,
    roughness: 0.68,
    metalness: 0.38,
    emissive: new THREE.Color(0x28c8f0),
    emissiveMap: textures.caisson.emissiveMap,
    emissiveIntensity: 0.72,
    envMapIntensity: 1.1
  }), { rimColor: new THREE.Color(0x288eb8), rimStrength: 0.35, rimPower: 2.3, fogFade: 0.0018 });

  const matSteel = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    color: 0x4e647a,
    roughness: 0.32,
    metalness: 0.84,
    envMapIntensity: 1.45
  }), { rimColor: new THREE.Color(0x3ba8d8), rimStrength: 0.28, rimPower: 2.5, fogFade: 0.0018 });

  const matDark = applyAbyssalRimShader(new THREE.MeshStandardMaterial({
    color: 0x1d2b3a,
    roughness: 0.40,
    metalness: 0.76,
    envMapIntensity: 1.25
  }), { rimColor: new THREE.Color(0x288eb8), rimStrength: 0.26, rimPower: 2.5, fogFade: 0.0018 });

  const matCable = new THREE.MeshStandardMaterial({
    map: textures.cable.map,
    bumpMap: textures.cable.bumpMap,
    bumpScale: 0.55,
    roughness: 0.34,
    metalness: 0.86,
    envMapIntensity: 1.4
  });

  const matBeaconCyan = veinMat.clone();
  matBeaconCyan.uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(0x0b9bc4) },
    uPeakColor: { value: new THREE.Color(0x78f8ff) },
    uSpeed: { value: 0.95 },
    uFreq: { value: 0.028 },
    uIntensity: { value: 2.15 }
  };

  const matBeaconAmber = veinMat.clone();
  matBeaconAmber.uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color(0x9a4f0a) },
    uPeakColor: { value: new THREE.Color(0xffbe4a) },
    uSpeed: { value: 0.58 },
    uFreq: { value: 0.02 },
    uIntensity: { value: 1.85 }
  };

  // ---- 1. FOUR MONUMENTAL HELICAL STABILIZER CRADLE FRAMES (s = 0.740, 0.758, 0.775, 0.791) ----
  // Every ring has inner clear radius 25..28 m (strictly >= 24 m clear of track centerline!)
  const ringSpecs = [
    { s: 0.740, radius: 27.5, thick: 2.15 },
    { s: 0.758, radius: 26.5, thick: 2.05 },
    { s: 0.775, radius: 25.8, thick: 1.95 },
    { s: 0.791, radius: 25.2, thick: 1.85 }
  ];

  const ringLugSets = []; // arrays of 8 world-space lug anchor points per stabilizer frame
  const ringCenters = [];

  for (let ri = 0; ri < ringSpecs.length; ri++) {
    const spec = ringSpecs[ri];
    const f = track.getFrame(spec.s);
    const frameGroup = new THREE.Group();
    frameGroup.position.copy(f.pos);
    frameGroup.quaternion.copy(f.quaternion);
    ringCenters.push(f.pos.clone());

    // Twin smooth high-segment structural truss rings separated forward/back by 5.2 m
    for (const zOff of [-2.6, 2.6]) {
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, spec.thick * 0.58, 10, 64), matSteel);
      rMesh.position.z = zOff;
      frameGroup.add(rMesh);

      // Subtle glowing inner guidance ring strip facing the glass tunnel
      const strip = new THREE.Mesh(new THREE.TorusGeometry(spec.radius - spec.thick * 0.62, 0.24, 8, 64), matBeaconCyan);
      strip.position.z = zOff;
      frameGroup.add(strip);
    }

    // Diagonal truss cross-struts between twin rings + 8 outer heavy fairlead cable lugs
    const lugAngles = [];
    const lugCount = 8;
    const worldLugs = [];
    for (let li = 0; li < lugCount; li++) {
      const a = (li / lugCount) * Math.PI * 2 + Math.PI / 8;
      lugAngles.push(a);
      const lx = Math.cos(a) * spec.radius;
      const ly = Math.sin(a) * spec.radius;

      // Connecting truss collar block
      const blk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 7.2), matDark);
      blk.position.set(lx, ly, 0);
      blk.rotation.z = a;
      frameGroup.add(blk);

      // Outer projecting lug flange where tension cables attach
      const ox = Math.cos(a) * (spec.radius + 3.1);
      const oy = Math.sin(a) * (spec.radius + 3.1);
      const lug = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.4, 3.2), matSteel);
      lug.position.set(ox, oy, 0);
      lug.rotation.z = a;
      frameGroup.add(lug);

      // Amber hazard marker beacon on outer lugs
      if (li % 2 === 0) {
        const mark = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 8), matBeaconAmber);
        mark.position.set(Math.cos(a) * (spec.radius + 4.9), Math.sin(a) * (spec.radius + 4.9), 0);
        frameGroup.add(mark);
      }

      // Compute world-space lug coordinate
      const wLug = new THREE.Vector3(ox, oy, 0).applyQuaternion(f.quaternion).add(f.pos);
      worldLugs.push(wLug);
    }
    ringLugSets.push(worldLugs);

    // Diagonal cross-bracing between twin ring bays
    for (let k = 0; k < 16; k++) {
      const a0 = (k / 16) * Math.PI * 2;
      const a1 = ((k + 1) / 16) * Math.PI * 2;
      const p0 = new THREE.Vector3(Math.cos(a0) * spec.radius, Math.sin(a0) * spec.radius, -2.6);
      const p1 = new THREE.Vector3(Math.cos(a1) * spec.radius, Math.sin(a1) * spec.radius, 2.6);
      const dir = new THREE.Vector3().subVectors(p1, p0);
      const len = dir.length();
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, len, 6), matSteel);
      strut.position.lerpVectors(p0, p1, 0.5);
      strut.quaternion.copy(quatFromUp(dir));
      frameGroup.add(strut);
    }

    // Twin massive A-frame stanchion legs anchoring the stabilizer ring directly down into the rock shelf!
    const env = checker.canyonEnvelope(spec.s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    for (const side of [-1, 1]) {
      const attachLocal = new THREE.Vector3(side * spec.radius * 0.86, -spec.radius * 0.56, 0);
      const attachWorld = attachLocal.clone().applyQuaternion(f.quaternion).add(f.pos);
      const footWorld = new THREE.Vector3(
        f.pos.x + hr.x * side * (spec.radius + 32 + ri * 8),
        f.pos.y - env.floorDrop - 38,
        f.pos.z + hr.z * side * (spec.radius + 32 + ri * 8)
      );
      const legVec = new THREE.Vector3().subVectors(attachWorld, footWorld);
      const legLen = legVec.length();
      if (checker.segmentMinDist(attachWorld, footWorld, 14) >= 23.0) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 3.6, legLen, 8), matConcrete);
        leg.position.lerpVectors(footWorld, attachWorld, 0.5);
        leg.quaternion.copy(quatFromUp(legVec));
        group.add(leg);

        // Reinforced steel ring sleeve collars along the massive stanchion leg
        for (const frac of [0.28, 0.56, 0.82]) {
          const slv = new THREE.Mesh(new THREE.CylinderGeometry(lerp(3.9, 2.3, frac), lerp(3.9, 2.3, frac), 2.8, 8), matDark);
          slv.position.lerpVectors(footWorld, attachWorld, frac);
          slv.quaternion.copy(leg.quaternion);
          group.add(slv);
        }

        // Secondary raking diagonal steel brace
        const braceFoot = footWorld.clone().addScaledVector(f.tangent, -side * 16);
        if (checker.segmentMinDist(attachWorld, braceFoot, 12) >= 23.0) {
          const bVec = new THREE.Vector3().subVectors(attachWorld, braceFoot);
          const brace = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.55, bVec.length(), 6), matSteel);
          brace.position.lerpVectors(braceFoot, attachWorld, 0.5);
          brace.quaternion.copy(quatFromUp(bVec));
          group.add(brace);
        }
      }
    }

    group.add(frameGroup);
  }

  // ---- 2. TEN MASSIVE DEEP-SEA ANCHOR CAISSONS flanking & below the helical ascent ----
  const caissonSpecs = [
    { s: 0.738, side: -1, lat: 60, dy: -42, scale: 1.15 },
    { s: 0.744, side:  1, lat: 62, dy: -46, scale: 1.22 },
    { s: 0.752, side: -1, lat: 52, dy: -36, scale: 1.18 },
    { s: 0.758, side:  1, lat: 56, dy: -44, scale: 1.24 },
    { s: 0.764, side: -1, lat: 72, dy: -60, scale: 1.32 },
    { s: 0.770, side:  1, lat: 68, dy: -56, scale: 1.30 },
    { s: 0.776, side: -1, lat: 54, dy: -48, scale: 1.20 },
    { s: 0.783, side:  1, lat: 78, dy: -74, scale: 1.36 },
    { s: 0.790, side: -1, lat: 86, dy: -90, scale: 1.40 },
    { s: 0.796, side:  1, lat: 88, dy: -94, scale: 1.40 }
  ];

  const caissonWinches = [];
  const caissonFieldAnchor = new THREE.Object3D();
  caissonFieldAnchor.name = 'trenchCaissonField';

  for (let ci = 0; ci < caissonSpecs.length; ci++) {
    const cs = caissonSpecs[ci];
    const f = track.getFrame(cs.s);
    const hr = new THREE.Vector3().crossVectors(upVec, f.tangent).normalize();
    const pos = new THREE.Vector3(
      f.pos.x + hr.x * cs.side * cs.lat,
      Math.min(f.pos.y + cs.dy, -108), // well below ocean surface!
      f.pos.z + hr.z * cs.side * cs.lat
    );

    const { group: cMesh, winchPosLocal } = createCaissonAssembly({
      matConcrete, matSteel, matBeaconCyan, matBeaconAmber, matDark
    });
    cMesh.position.copy(pos);
    cMesh.scale.setScalar(cs.scale);
    // Face winch drum inward toward the helical tower
    cMesh.rotation.y = Math.atan2(-hr.x * cs.side, -hr.z * cs.side);
    group.add(cMesh);

    const winchWorld = winchPosLocal.clone().multiplyScalar(cs.scale).applyQuaternion(cMesh.quaternion).add(pos);
    caissonWinches.push({ world: winchWorld, side: cs.side, s: cs.s, pos: pos.clone() });

    // Heavy underwater umbilical / ballast pipe snaking from caisson side down into the abyssal slope
    const pipeEnd = pos.clone()
      .addScaledVector(hr, cs.side * 34)
      .add(new THREE.Vector3(0, -32, (rng() - 0.5) * 18));
    const pipeMid = pos.clone().lerp(pipeEnd, 0.5).add(new THREE.Vector3(0, 6, 0));
    const pipeCurve = new THREE.QuadraticBezierCurve3(
      pos.clone().add(new THREE.Vector3(0, 8 * cs.scale, 0)),
      pipeMid,
      pipeEnd
    );
    const pipeMesh = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 12, 1.85 * cs.scale, 8, false), matDark);
    group.add(pipeMesh);

    // Subtle volumetric cyan floodlight shaft aimed upward at the helical ascent tower!
    const targetRingIdx = clamp(Math.floor(ci * ringCenters.length / caissonSpecs.length), 0, ringCenters.length - 1);
    const aimTarget = ringCenters[targetRingIdx].clone().add(new THREE.Vector3(0, 12, 0));
    const beamOrigin = winchWorld.clone().add(new THREE.Vector3(0, 1.5, 0));
    const beamDir = new THREE.Vector3().subVectors(aimTarget, beamOrigin);
    const beamLen = Math.min(beamDir.length() * 1.15, 130);
    // Cone tip (narrow) at emitter y=0, wide end at y=1
    const coneGeo = new THREE.CylinderGeometry(1.1, 13.5, beamLen, 16, 1, true);
    // Flip UV.y so 0 is narrow emitter tip (y=0) and 1 is wide far end (y=-beamLen)
    const uvAttr = coneGeo.attributes.uv;
    for (let u = 0; u < uvAttr.count; u++) {
      uvAttr.setY(u, 1.0 - uvAttr.getY(u));
    }
    uvAttr.needsUpdate = true;
    coneGeo.translate(0, -beamLen * 0.5, 0);
    const beamMesh = new THREE.Mesh(coneGeo, floodMat);
    beamMesh.position.copy(beamOrigin);
    const qBeam = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), beamDir.normalize());
    beamMesh.quaternion.copy(qBeam);
    group.add(beamMesh);
  }

  // Place group anchor near the heart of the anchor caisson field (`t = 35 s` view)
  caissonFieldAnchor.position.copy(ringCenters[2]);
  group.add(caissonFieldAnchor);

  // ---- 3. HIGH-TENSION BRAIDED STEEL GUY-CABLES & INTER-RING BRACING ----
  let cableCount = 0;
  // A) Seabed caisson winches -> stabilizer cradle outer lugs
  for (let ci = 0; ci < caissonWinches.length; ci++) {
    const w = caissonWinches[ci];
    const primaryRingIdx = clamp(Math.floor(ci * ringLugSets.length / caissonWinches.length), 0, ringLugSets.length - 1);
    const targetRings = [primaryRingIdx];
    if (primaryRingIdx + 1 < ringLugSets.length) targetRings.push(primaryRingIdx + 1);
    if (primaryRingIdx - 1 >= 0) targetRings.push(primaryRingIdx - 1);

    for (const rIdx of targetRings) {
      const lugs = ringLugSets[rIdx];
      // Pick the 2..3 closest lugs on the SAME side so cables sweep gracefully without crossing the glass tunnel!
      const sorted = lugs
        .map((pt, idx) => ({ pt, idx, d: pt.distanceTo(w.world) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, rIdx === primaryRingIdx ? 3 : 2);

      for (const item of sorted) {
        const sag = clamp(item.d * 0.025, 0.8, 3.8);
        const minClr = checker.segmentMinDist(w.world, item.pt, 16);
        if (minClr >= 23.0) {
          group.add(createCableMesh(w.world, item.pt, rIdx === primaryRingIdx ? 0.62 : 0.44, matCable, sag));
          cableCount++;
        }
      }
    }
  }

  // B) Sweeping diagonal X-brace tension cables linking consecutive stabilizer cradle frames!
  for (let ri = 0; ri < ringLugSets.length - 1; ri++) {
    const lugsA = ringLugSets[ri];
    const lugsB = ringLugSets[ri + 1];
    for (let li = 0; li < lugsA.length; li++) {
      // Longitudinal tension chord
      const pA = lugsA[li];
      const pB = lugsB[li];
      if (checker.segmentMinDist(pA, pB, 14) >= 22.8) {
        group.add(createCableMesh(pA, pB, 0.48, matCable, 0.5));
        cableCount++;
      }
      // Subtle diagonal brace to adjacent lug on next ring
      const pB2 = lugsB[(li + 1) % lugsB.length];
      if (checker.segmentMinDist(pA, pB2, 14) >= 22.8) {
        group.add(createCableMesh(pA, pB2, 0.34, matCable, 0.4));
        cableCount++;
      }
    }
  }

  return {
    group,
    anchors: { trenchCaissonField: caissonFieldAnchor },
    stats: { caissons: caissonSpecs.length, cradleRings: ringSpecs.length, cables: cableCount },
    update(t) {
      matBeaconCyan.uniforms.uTime.value = t;
      matBeaconAmber.uniforms.uTime.value = t;
      floodMat.uniforms.uTime.value = t;
    }
  };
}
