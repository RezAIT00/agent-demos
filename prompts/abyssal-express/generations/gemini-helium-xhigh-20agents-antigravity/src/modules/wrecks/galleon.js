import * as THREE from 'three';
import {
  buildAnchorChain,
  buildAdmiraltyAnchor,
  buildNavalCannon,
  buildEncrustations,
  buildAlgaeRibbons,
  buildRockFooting,
  buildSailGeometry
} from './shared_props.js';

// Parametric Spanish Galleon hull cross-section half-width and height for longitudinal u in [0=stern, 1=bow]
function hullSection(u) {
  // u=0 -> z=-18.5 (stern transom), u=1 -> z=+17.5 (stempost bow)
  const z = -18.5 + u * 36.0;
  // Classic broad galleon beam narrowing cleanly to curved stem and wide raised transom
  let halfBeam;
  if (u < 0.18) {
    halfBeam = 4.35 + Math.sin((u / 0.18) * Math.PI * 0.5) * 1.95;
  } else if (u < 0.62) {
    halfBeam = 6.30 + Math.sin(((u - 0.18) / 0.44) * Math.PI) * 0.25;
  } else {
    const f = (u - 0.62) / 0.38;
    halfBeam = 6.30 * Math.pow(Math.max(0.0, 1 - f * f * 0.94), 0.72);
  }
  // Keel rocker curve (curves gently upward at stern skeg and strongly at bow stem)
  const keelY = u < 0.12
    ? (0.12 - u) * 14.0
    : u > 0.78
      ? Math.pow((u - 0.78) / 0.22, 1.8) * 7.8
      : 0.0;

  // Classic dramatic stepped sheerline: soaring poop/quarterdeck aft, low waist, elevated forecastle bow
  let gunwaleY = 8.0;
  if (u < 0.22) {
    gunwaleY = 12.6 - (u / 0.22) * 2.2;
  } else if (u < 0.38) {
    gunwaleY = 10.4 - ((u - 0.22) / 0.16) * 2.1;
  } else if (u < 0.74) {
    gunwaleY = 8.3 + Math.sin(((u - 0.38) / 0.36) * Math.PI) * -0.35;
  } else {
    gunwaleY = 8.3 + ((u - 0.74) / 0.26) * 2.4;
  }
  return { z, halfBeam, keelY, gunwaleY };
}

// Point on hull cross-section: s=0 at keel centerline, s=1 at upper rail (classic inward tumblehome)
function hullPoint(u, s, side) {
  const { z, halfBeam, keelY, gunwaleY } = hullSection(u);
  const h = gunwaleY - keelY;
  // Wide rounded bilge peaking at s ~ 0.56 then tumbling inward at upper rail
  let wFactor;
  if (s < 0.55) {
    wFactor = Math.sin((s / 0.55) * Math.PI * 0.5);
    wFactor = Math.pow(Math.max(0, wFactor), 0.78);
  } else {
    const t = (s - 0.55) / 0.45;
    wFactor = 1.0 - t * t * (0.24 - (u < 0.15 ? 0.06 : 0)); // stern slightly less tumblehome
  }
  const y = keelY + Math.pow(s, 1.12) * h;
  const x = side * halfBeam * wFactor;
  return new THREE.Vector3(x, y, z);
}

// Jagged breach hole on port side (facing glass tunnel) so interior ribs read dramatically
function isInBreach(u, s, side) {
  if (side > 0) return false; // starboard intact
  const du = (u - 0.50) / 0.17;
  const ds = (s - 0.62) / 0.34;
  const wobble = Math.sin(u * 38.0) * 0.14 + Math.cos(s * 22.0) * 0.11;
  return (du * du + ds * ds + wobble) < 0.85;
}

function buildHullSideGeometry(side, uSegs = 40, sSegs = 14) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const grid = (sSegs + 1);

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    for (let is = 0; is <= sSegs; is++) {
      const s = is / sSegs;
      const p = hullPoint(u, s, side);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 3.2, s * 1.4);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    for (let is = 0; is < sSegs; is++) {
      const uMid = (iu + 0.5) / uSegs;
      const sMid = (is + 0.5) / sSegs;
      if (isInBreach(uMid, sMid, side)) continue;
      const a = iu * grid + is;
      const b = a + 1;
      const c = (iu + 1) * grid + is;
      const d = c + 1;
      if (side > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildDeckSurface(u0, u1, yFn, uSegs = 16, inset = 0.96) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const f = iu / uSegs;
    const u = u0 + (u1 - u0) * f;
    const { z, halfBeam } = hullSection(u);
    const y = yFn(u);
    const w = halfBeam * inset;
    // Cambered deck (slightly higher along centerline)
    positions.push(-w, y, z, 0, y + 0.28, z, w, y, z);
    uvs.push(0, f * 2.2, 0.5, f * 2.2, 1, f * 2.2);
  }
  for (let iu = 0; iu < uSegs; iu++) {
    const a = iu * 3;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const e = a + 4;
    const ff = a + 5;
    indices.push(a, d, b, b, d, e, b, e, c, c, e, ff);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildOrnateLantern(scale, mats) {
  const g = new THREE.Group();
  const s = scale;
  // Bracket arm
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.36 * s, 0.45 * s, 6), mats.woodTrimMat);
  base.position.y = 0.2 * s;
  g.add(base);

  // Glowing amber glass core
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.54 * s, 0.42 * s, 1.05 * s, 6), mats.lanternGlassMat);
  glass.position.y = 0.92 * s;
  g.add(glass);

  // 6 brass cage ribs
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 1.15 * s, 5), mats.ironMat);
    rib.position.set(Math.cos(a) * 0.50 * s, 0.92 * s, Math.sin(a) * 0.50 * s);
    rib.rotation.z = -Math.cos(a) * 0.11;
    rib.rotation.x = Math.sin(a) * 0.11;
    g.add(rib);
  }
  // Ornate cupola cap & finial
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.66 * s, 0.62 * s, 6), mats.woodTrimMat);
  cap.position.y = 1.72 * s;
  g.add(cap);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 8, 6), mats.woodTrimMat);
  finial.position.y = 2.08 * s;
  g.add(finial);
  return g;
}

function buildBalustrade(length, height, posts, mats) {
  const g = new THREE.Group();
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, length), mats.woodTrimMat);
  topRail.position.y = height;
  g.add(topRail);
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, length), mats.woodDarkMat);
  botRail.position.y = 0.1;
  g.add(botRail);
  const postGeo = new THREE.CylinderGeometry(0.075, 0.095, height, 6);
  for (let i = 0; i <= posts; i++) {
    const z = -length * 0.5 + (i / posts) * length;
    const p = new THREE.Mesh(postGeo, mats.woodTrimMat);
    p.position.set(0, height * 0.5, z);
    g.add(p);
  }
  return g;
}

function buildYardAndSail(width, drop, belly, yaw, roll, mats, addSail = true) {
  const g = new THREE.Group();
  // Tapered wooden yardarm
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.30, width * 1.16, 10), mats.woodHullMat);
  yard.rotation.z = Math.PI * 0.5;
  yard.castShadow = true;
  g.add(yard);

  // Iron sling bands
  for (const bx of [-width * 0.42, 0, width * 0.42]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 8), mats.ironMat);
    band.rotation.z = Math.PI * 0.5;
    band.position.x = bx;
    g.add(band);
  }

  if (addSail) {
    const sGeo = buildSailGeometry(width, drop, belly, 0.08, 22, 16);
    const sail = new THREE.Mesh(sGeo, mats.sailMat);
    sail.position.set(0, -0.18, 0.32);
    sail.castShadow = true;
    sail.receiveShadow = true;
    g.add(sail);
  }

  // Slack footrope beneath yard
  const footCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-width * 0.5, -0.12, 0.2),
    new THREE.Vector3(0, -1.35, 0.35),
    new THREE.Vector3(width * 0.5, -0.12, 0.2)
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(footCurve, 12, 0.045, 5, false), mats.ropeMat));

  g.rotation.set(0, yaw, roll);
  return g;
}

function buildCrowsNest(radius, mats) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.85, 0.35, 14), mats.woodDarkMat);
  g.add(floor);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 0.95, 14, 1, true), mats.woodHullMat);
  rim.position.y = 0.55;
  g.add(rim);
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.06, 0.1, 6, 16), mats.woodTrimMat);
  topRing.rotation.x = Math.PI * 0.5;
  topRing.position.y = 1.02;
  g.add(topRing);
  // Trestle ribs beneath platform
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, radius * 1.8), mats.woodDarkMat);
    rib.rotation.y = a;
    rib.position.y = -0.22;
    g.add(rib);
  }
  return g;
}

function buildShroudLadder(baseStart, baseEnd, topPos, count, mats) {
  const g = new THREE.Group();
  const up = new THREE.Vector3(0, 1, 0);
  const lineGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 5);
  const lines = new THREE.InstancedMesh(lineGeo, mats.ropeMat, count);
  const dummy = new THREE.Object3D();
  const pts = [];

  for (let i = 0; i < count; i++) {
    const f = count > 1 ? i / (count - 1) : 0.5;
    const b = baseStart.clone().lerp(baseEnd, f);
    const t = topPos.clone().add(new THREE.Vector3(0, 0, (f - 0.5) * 0.8));
    pts.push([b, t]);
    const mid = b.clone().lerp(t, 0.5);
    const dir = t.clone().sub(b);
    const len = dir.length();
    dummy.position.copy(mid);
    dummy.quaternion.setFromUnitVectors(up, dir.normalize());
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    lines.setMatrixAt(i, dummy.matrix);
  }
  lines.instanceMatrix.needsUpdate = true;
  g.add(lines);

  // Horizontal ratline rungs
  const rungs = 12;
  const rungGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 4);
  const rungMesh = new THREE.InstancedMesh(rungGeo, mats.ropeMat, rungs);
  for (let r = 1; r <= rungs; r++) {
    const h = r / (rungs + 1);
    const pA = pts[0][0].clone().lerp(pts[0][1], h);
    const pB = pts[count - 1][0].clone().lerp(pts[count - 1][1], h);
    const dir = pB.clone().sub(pA);
    dummy.position.copy(pA.clone().lerp(pB, 0.5));
    dummy.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    dummy.scale.set(1, dir.length(), 1);
    dummy.updateMatrix();
    rungMesh.setMatrixAt(r - 1, dummy.matrix);
  }
  rungMesh.instanceMatrix.needsUpdate = true;
  g.add(rungMesh);
  return g;
}

export function buildSpanishGalleon(mats, rng) {
  const root = new THREE.Group();
  root.name = 'hero_spanish_galleon';

  // --- 1. Curved outer hull skins (port side has gaping breach!) ---
  const portHull = new THREE.Mesh(buildHullSideGeometry(-1, 44, 16), mats.woodHullMat);
  const stbdHull = new THREE.Mesh(buildHullSideGeometry(1, 44, 16), mats.woodHullMat);
  portHull.castShadow = portHull.receiveShadow = true;
  stbdHull.castShadow = stbdHull.receiveShadow = true;
  root.add(portHull, stbdHull);

  // Heavy outer keel beam & stempost/sternpost
  const keelPts = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const { z, keelY } = hullSection(u);
    keelPts.push(new THREE.Vector3(0, keelY - 0.35, z));
  }
  keelPts.push(new THREE.Vector3(0, 11.4, 19.6)); // sweeping curved cutwater stempost
  const keel = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(keelPts), 36, 0.44, 7, false), mats.woodDarkMat);
  keel.castShadow = true;
  root.add(keel);

  // Heavy longitudinal wale strakes (horizontal rubbing timber bands along both flanks)
  for (const sLevel of [0.36, 0.58, 0.78, 0.96]) {
    for (const side of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 22; i++) {
        const u = i / 22;
        if (isInBreach(u, sLevel, side)) {
          if (pts.length >= 2) {
            root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.22, 6, false), mats.woodDarkMat));
          }
          pts.length = 0;
          continue;
        }
        const p = hullPoint(u, sLevel, side);
        p.x += side * 0.14;
        pts.push(p);
      }
      if (pts.length >= 2) {
        root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.22, 6, false), mats.woodDarkMat));
      }
    }
  }

  // --- 2. Exposed curved oak frame ribs (dramatic broken ribcage inside hull breach!) ---
  const ribGroup = new THREE.Group();
  for (let i = 2; i < 30; i++) {
    const u = i / 31;
    for (const side of [-1, 1]) {
      const inPortBreach = side < 0 && u > 0.30 && u < 0.70;
      const maxS = inPortBreach ? (rng() > 0.45 ? 0.52 + rng() * 0.44 : 0.98) : 0.98;
      const pts = [];
      const steps = 10;
      for (let k = 0; k <= steps; k++) {
        const s = 0.04 + (maxS - 0.04) * (k / steps);
        const p = hullPoint(u, s, side);
        p.x -= side * 0.22; // inset slightly against inner hull
        pts.push(p);
      }
      if (pts.length >= 2) {
        const rib = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, inPortBreach ? 0.24 : 0.17, 6, false),
          mats.woodDarkMat
        );
        rib.castShadow = true;
        ribGroup.add(rib);
      }
      // Jagged snapped outer plank splinters sticking into the breach rim
      if (inPortBreach && rng() > 0.35) {
        const sBreak = 0.45 + rng() * 0.35;
        const sp = hullPoint(u, sBreak, side);
        const spl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 1.4 + rng() * 1.9), mats.woodHullMat);
        spl.position.copy(sp);
        spl.rotation.set((rng() - 0.5) * 0.5, (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.45);
        ribGroup.add(spl);
      }
    }
  }
  root.add(ribGroup);

  // --- 3. Multi-deck interior & weather decks ---
  const lowerDeck = new THREE.Mesh(buildDeckSurface(0.06, 0.90, () => 4.3, 16, 0.88), mats.woodDarkMat);
  const mainDeck = new THREE.Mesh(buildDeckSurface(0.24, 0.86, () => 7.35, 16, 0.95), mats.woodDarkMat);
  const quarterDeck = new THREE.Mesh(buildDeckSurface(0.02, 0.38, () => 9.8, 12, 0.95), mats.woodHullMat);
  const poopDeck = new THREE.Mesh(buildDeckSurface(0.0, 0.20, () => 12.1, 8, 0.95), mats.woodHullMat);
  const foreDeck = new THREE.Mesh(buildDeckSurface(0.74, 0.97, () => 9.45, 10, 0.94), mats.woodHullMat);
  [lowerDeck, mainDeck, quarterDeck, poopDeck, foreDeck].forEach(d => {
    d.receiveShadow = true;
    root.add(d);
  });

  // Cargo hatch grating on main deck
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.55, 5.2), mats.woodHullMat);
  hatch.position.set(0, 7.65, 3.2);
  root.add(hatch);
  const hatchHole = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.62, 4.4), mats.ironMat);
  hatchHole.position.set(0, 7.66, 3.2);
  root.add(hatchHole);
  for (let gx = -1.3; gx <= 1.3; gx += 0.65) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 4.5), mats.woodDarkMat);
    bar.position.set(gx, 7.72, 3.2);
    root.add(bar);
  }

  // Capstan drum + bars on quarterdeck edge
  const capstan = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 1.5, 10), mats.woodHullMat);
  capstan.position.set(0, 10.6, -6.5);
  root.add(capstan);
  for (let b = 0; b < 4; b++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), mats.woodTrimMat);
    bar.position.set(0, 11.1, -6.5);
    bar.rotation.y = (b / 4) * Math.PI;
    root.add(bar);
  }

  // Balustrade railings framing raised quarterdeck, poop deck, and forecastle
  for (const side of [-1, 1]) {
    const qRail = buildBalustrade(11.6, 1.05, 10, mats);
    qRail.position.set(side * 4.55, 9.95, -11.4);
    root.add(qRail);
    const fRail = buildBalustrade(6.8, 0.98, 6, mats);
    fRail.position.set(side * 3.15, 9.6, 12.1);
    fRail.rotation.y = side * -0.32;
    root.add(fRail);
  }
  const frontPoopRail = buildBalustrade(8.0, 1.05, 8, mats);
  frontPoopRail.rotation.y = Math.PI * 0.5;
  frontPoopRail.position.set(0, 12.25, -11.4);
  root.add(frontPoopRail);
  const frontQuarterRail = buildBalustrade(9.6, 1.05, 9, mats);
  frontQuarterRail.rotation.y = Math.PI * 0.5;
  frontQuarterRail.position.set(0, 9.95, -5.0);
  root.add(frontQuarterRail);

  // Curved transverse deck beams visible inside breach
  for (let bz = -3.8; bz <= 5.4; bz += 2.3) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.34, 0.36), mats.woodDarkMat);
    beam.position.set(0, 7.1, bz);
    root.add(beam);
  }

  // --- 4. Ornate Carved Stern Castle (Transom, Galleries, Lanterns & Rudder) ---
  const sternGroup = new THREE.Group();
  sternGroup.position.set(0, 0, -18.5);
  sternGroup.rotation.x = -0.18; // classic tilted-aft transom silhouette!

  const transomMain = new THREE.Mesh(new THREE.BoxGeometry(8.8, 11.4, 0.9), mats.woodHullMat);
  transomMain.position.set(0, 8.2, 0);
  transomMain.castShadow = true;
  sternGroup.add(transomMain);

  // Gilded baroque transom outer panel & arch crest
  const transomGold = new THREE.Mesh(new THREE.BoxGeometry(8.2, 10.2, 0.35), mats.woodTrimMat);
  transomGold.position.set(0, 8.4, -0.42);
  sternGroup.add(transomGold);

  // Upper domed carved baroque crest / taffrail crown
  const crestGeo = new THREE.CylinderGeometry(4.4, 4.4, 0.72, 18, 1, false, 0, Math.PI);
  crestGeo.rotateZ(Math.PI * 0.5);
  crestGeo.rotateY(Math.PI * 0.5);
  const crest = new THREE.Mesh(crestGeo, mats.woodTrimMat);
  crest.scale.set(1.0, 0.62, 1.0);
  crest.position.set(0, 13.7, -0.18);
  sternGroup.add(crest);

  // Central heraldic royal shield medallion
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.75, 0.35, 10), mats.bronzeMat);
  shield.rotation.x = Math.PI * 0.5;
  shield.position.set(0, 13.5, -0.68);
  sternGroup.add(shield);

  // Double-tier glowing mullioned stern cabin windows
  const addWindowRow = (y, count, span, w, h) => {
    for (let i = 0; i < count; i++) {
      const fx = count > 1 ? -span * 0.5 + (i / (count - 1)) * span : 0;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, h + 0.28, 0.42), mats.woodTrimMat);
      frame.position.set(fx, y, -0.58);
      sternGroup.add(frame);
      // Warm amber glass core (dim one or two for authentic broken-window look)
      const isBroken = (i === 1 && y < 10);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), isBroken ? mats.ironMat : mats.lanternGlassMat);
      pane.position.set(fx, y, -0.68);
      sternGroup.add(pane);
      // Mullion crossbars
      const mv = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.22), mats.woodDarkMat);
      mv.position.set(fx, y, -0.74);
      sternGroup.add(mv);
      const mh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.22), mats.woodDarkMat);
      mh.position.set(fx, y, -0.74);
      sternGroup.add(mh);
    }
  };
  addWindowRow(8.6, 5, 6.2, 0.92, 1.85);
  addWindowRow(11.6, 3, 4.4, 1.05, 1.65);

  // Carved horizontal balcony cornices & pilasters
  for (const cy of [7.15, 10.1, 13.1]) {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.46, 0.98), mats.woodTrimMat);
    cornice.position.set(0, cy, -0.46);
    sternGroup.add(cornice);
  }
  for (const side of [-1, 1]) {
    // Flanking curved quarter-gallery turrets
    const gal = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.85, 5.4, 10), mats.woodTrimMat);
    gal.position.set(side * 4.55, 9.6, 0.35);
    sternGroup.add(gal);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.18, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.bronzeMat);
    dome.position.set(side * 4.55, 12.2, 0.35);
    sternGroup.add(dome);
    const gWin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.35, 0.65), mats.lanternGlassMat);
    gWin.position.set(side * 5.25, 10.1, 0.25);
    sternGroup.add(gWin);
  }

  // 3 Grand Ornate Hexagonal Stern Lanterns!
  const lanternSpecs = [
    { x: 0, y: 15.65, z: -0.75, scale: 1.18 },
    { x: -2.85, y: 14.55, z: -0.68, scale: 0.92 },
    { x: 2.85, y: 14.55, z: -0.68, scale: 0.92 }
  ];
  for (const ls of lanternSpecs) {
    const bracket = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 1.25, 6), mats.ironMat);
    bracket.position.set(ls.x, ls.y - 0.55, ls.z + 0.15);
    bracket.rotation.x = 0.25;
    sternGroup.add(bracket);
    const lantern = buildOrnateLantern(ls.scale, mats);
    lantern.position.set(ls.x, ls.y, ls.z);
    sternGroup.add(lantern);
  }
  root.add(sternGroup);

  // Massive askew wooden rudder hanging from sternpost
  const rudderShape = new THREE.Shape();
  rudderShape.moveTo(0, 0);
  rudderShape.lineTo(0, 6.2);
  rudderShape.lineTo(-1.8, 5.2);
  rudderShape.lineTo(-2.5, 0.6);
  rudderShape.lineTo(-1.2, -0.4);
  rudderShape.closePath();
  const rudderGeo = new THREE.ExtrudeGeometry(rudderShape, { depth: 0.48, bevelEnabled: false });
  rudderGeo.translate(0, 0, -0.24);
  rudderGeo.rotateY(-Math.PI * 0.5);
  const rudder = new THREE.Mesh(rudderGeo, mats.woodDarkMat);
  rudder.position.set(0, -0.2, -18.7);
  rudder.rotation.y = 0.42;
  rudder.rotation.x = 0.06;
  root.add(rudder);

  // --- 5. Beakhead, gilded sea-serpent figurehead & long angled bowsprit ---
  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 15.2, 10), mats.woodHullMat);
  bowsprit.position.set(0, 12.6, 22.8);
  bowsprit.rotation.x = 1.16; // tilted upward ~24°
  bowsprit.castShadow = true;
  root.add(bowsprit);

  // Spritsail yard slung across bowsprit with tattered cloth
  const spritYard = buildYardAndSail(8.6, 4.4, 1.35, 0.08, 0.22, mats, true);
  spritYard.position.set(0, 13.8, 25.4);
  root.add(spritYard);

  // Sculpted gilded sea-serpent / dragon figurehead perched on cutwater stempost
  const figCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 9.2, 17.8),
    new THREE.Vector3(0, 10.6, 20.0),
    new THREE.Vector3(0, 12.0, 21.0),
    new THREE.Vector3(0, 12.9, 22.1)
  ]);
  const figBody = new THREE.Mesh(new THREE.TubeGeometry(figCurve, 14, 0.52, 8, false), mats.woodTrimMat);
  root.add(figBody);
  const figHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), mats.woodTrimMat);
  figHead.scale.set(0.75, 0.9, 1.45);
  figHead.position.set(0, 13.0, 22.5);
  root.add(figHead);

  // --- 6. Bronze Naval Cannons & Gunport Lids ---
  const gunportZ = [-13.5, -10.0, -6.5, -3.0, 0.5, 4.0, 7.5, 11.0];
  for (const side of [-1, 1]) {
    for (let i = 0; i < gunportZ.length; i++) {
      const z = gunportZ[i];
      const u = (z + 18.5) / 36.0;
      const inB = isInBreach(u, 0.72, side);
      const hp = hullPoint(u, 0.74, side);
      if (inB) continue;

      // Dark square gunport recess + hinged wooden lid (half open/tilted)
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.25, 1.28), mats.ironMat);
      frame.position.set(hp.x + side * 0.08, hp.y, hp.z);
      root.add(frame);
      if (rng() > 0.22) {
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 1.15), mats.woodHullMat);
        lid.position.set(hp.x + side * 0.58, hp.y + 0.75, hp.z);
        lid.rotation.z = side * (0.9 + rng() * 0.5);
        root.add(lid);
      }

      // Bronze cannon protruding dramatically from port & selected starboard gunports
      if ((side < 0 && i % 1 === 0 && rng() > 0.15) || (side > 0 && rng() > 0.45)) {
        const c = buildNavalCannon(mats, 0.92, false);
        c.position.set(hp.x - side * 0.1, hp.y - 0.58, hp.z);
        c.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        c.rotation.x = (rng() - 0.4) * 0.16;
        root.add(c);
      }
    }
  }
  // 4 Deck cannons mounted on wheeled carriages along waist & quarterdeck
  for (const [cx, cy, cz, yaw] of [
    [-3.1, 7.5, -1.8, -Math.PI * 0.48],
    [3.1, 7.5, 1.2, Math.PI * 0.52],
    [-3.0, 9.95, -8.5, -Math.PI * 0.45],
    [3.2, 9.95, -9.8, Math.PI * 0.50]
  ]) {
    const dc = buildNavalCannon(mats, 0.95, true);
    dc.position.set(cx, cy, cz);
    dc.rotation.y = yaw;
    root.add(dc);
  }

  // --- 7. Splintered Masts, Fighting Tops, Rigging & Tattered Billowing Sails ---
  // Helper for iron-banded timber mast
  const addMastBands = (mastGroup, height, rBot, rTop, count) => {
    for (let b = 1; b <= count; b++) {
      const f = b / (count + 1);
      const r = rBot + (rTop - rBot) * f;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.28, 10), mats.ironMat);
      band.position.y = height * f;
      mastGroup.add(band);
    }
  };

  // FOREMAST (z = +8.8)
  const foreMast = new THREE.Group();
  foreMast.position.set(0, 8.8, 8.8);
  const fTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.72, 17.5, 12), mats.woodHullMat);
  fTrunk.position.y = 8.75;
  fTrunk.castShadow = true;
  foreMast.add(fTrunk);
  addMastBands(foreMast, 17.5, 0.72, 0.46, 5);
  const fNest = buildCrowsNest(2.15, mats);
  fNest.position.y = 14.8;
  foreMast.add(fNest);
  // Splintered upper fore topmast snapped dramatically sideways!
  const fTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 8.6, 10), mats.woodDarkMat);
  fTop.position.set(-1.8, 19.6, 0.4);
  fTop.rotation.z = 0.56;
  foreMast.add(fTop);
  // Massive sculpted main & fore yards draped with dramatic billowing tattered sails!
  const fLowerYard = buildYardAndSail(16.6, 9.4, 3.1, 0.34, -0.14, mats, true);
  fLowerYard.position.set(0, 12.8, 0.65);
  foreMast.add(fLowerYard);
  const fTopYard = buildYardAndSail(11.4, 5.8, 2.1, 0.48, 0.38, mats, true);
  fTopYard.position.set(-2.2, 20.6, 0.7);
  foreMast.add(fTopYard);
  root.add(foreMast);

  // MAINMAST (z = -1.2) — tallest towering hero silhouette!
  const mainMast = new THREE.Group();
  mainMast.position.set(0, 7.3, -1.2);
  const mTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.88, 22.8, 12), mats.woodHullMat);
  mTrunk.position.y = 11.4;
  mTrunk.castShadow = true;
  mainMast.add(mTrunk);
  addMastBands(mainMast, 22.8, 0.88, 0.58, 6);
  const mNest = buildCrowsNest(2.65, mats);
  mNest.position.y = 19.2;
  mainMast.add(mNest);
  // Tall leaning upper topmast + broken royal peak
  const mTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.52, 12.4, 10), mats.woodDarkMat);
  mTop.position.set(-0.9, 25.4, -0.3);
  mTop.rotation.z = 0.24;
  mainMast.add(mTop);
  const mLowerYard = buildYardAndSail(21.4, 11.8, 3.9, 0.28, -0.09, mats, true);
  mLowerYard.position.set(0, 16.0, 0.85);
  mainMast.add(mLowerYard);
  const mTopYard = buildYardAndSail(14.6, 7.4, 2.5, 0.42, 0.16, mats, true);
  mTopYard.position.set(-0.7, 25.4, 0.65);
  mainMast.add(mTopYard);

  // Long trailing crimson royal pennant fluttering from splintered peak!
  const penGeo = buildSailGeometry(1.15, 7.6, 0.45, -0.78, 6, 16);
  penGeo.rotateZ(-Math.PI * 0.5);
  const pennant = new THREE.Mesh(penGeo, mats.pennantMat);
  pennant.position.set(-2.3, 30.8, -0.4);
  pennant.rotation.y = 0.45;
  mainMast.add(pennant);
  root.add(mainMast);

  // MIZZENMAST (z = -11.4) with classic angled lateen sail
  const mizMast = new THREE.Group();
  mizMast.position.set(0, 12.0, -11.4);
  const zTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 14.5, 10), mats.woodHullMat);
  zTrunk.position.y = 7.25;
  zTrunk.rotation.x = -0.08;
  mizMast.add(zTrunk);
  const zYard = buildYardAndSail(13.6, 5.8, 1.9, 0.65, 0.48, mats, true);
  zYard.position.set(0.3, 9.8, -0.4);
  mizMast.add(zYard);
  root.add(mizMast);

  // Fanning shroud ladders (ratlines) + sagging forestays/backstays
  root.add(buildShroudLadder(new THREE.Vector3(-5.8, 8.8, 6.4), new THREE.Vector3(-5.4, 8.8, 10.6), new THREE.Vector3(-1.4, 23.4, 8.8), 6, mats));
  root.add(buildShroudLadder(new THREE.Vector3(5.8, 8.8, 6.4), new THREE.Vector3(5.4, 8.8, 10.6), new THREE.Vector3(1.4, 23.4, 8.8), 6, mats));
  root.add(buildShroudLadder(new THREE.Vector3(-6.2, 8.1, -4.4), new THREE.Vector3(-6.0, 8.1, 1.4), new THREE.Vector3(-1.8, 26.2, -1.2), 7, mats));
  root.add(buildShroudLadder(new THREE.Vector3(6.2, 8.1, -4.4), new THREE.Vector3(6.0, 8.1, 1.4), new THREE.Vector3(1.8, 26.2, -1.2), 7, mats));
  root.add(buildShroudLadder(new THREE.Vector3(-5.0, 12.1, -13.6), new THREE.Vector3(-5.2, 12.1, -9.8), new THREE.Vector3(-1.1, 21.8, -11.4), 5, mats));

  const stayPairs = [
    [new THREE.Vector3(0, 15.6, 28.8), new THREE.Vector3(0, 23.4, 8.8)],
    [new THREE.Vector3(0, 23.4, 8.8), new THREE.Vector3(0, 26.2, -1.2)],
    [new THREE.Vector3(0, 26.2, -1.2), new THREE.Vector3(0, 22.8, -11.4)],
    [new THREE.Vector3(0, 22.8, -11.4), new THREE.Vector3(0, 13.5, -18.5)],
    [new THREE.Vector3(-1.6, 25.0, -1.2), new THREE.Vector3(-5.6, 9.2, 11.2)],
    [new THREE.Vector3(1.6, 25.0, -1.2), new THREE.Vector3(5.6, 9.2, -14.2)]
  ];
  for (const [a, b] of stayPairs) {
    const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, -1.1, 0));
    root.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, b]), 16, 0.055, 5, false), mats.ropeMat));
  }

  // --- 8. Giant Hanging Anchor Chains & Admiralty Anchor ---
  const anchorSwingGroup = new THREE.Group();
  const chain1 = buildAnchorChain(
    new THREE.Vector3(-3.3, 8.2, 14.5),
    new THREE.Vector3(-5.8, -11.2, 15.2),
    new THREE.Vector3(-1.8, -1.6, 1.2),
    0.76,
    mats.rustIronMat
  );
  anchorSwingGroup.add(chain1.mesh);

  const heroAnchor = buildAdmiraltyAnchor(1.42, mats, rng);
  heroAnchor.position.set(-5.8, -15.4, 15.2);
  heroAnchor.rotation.set(0.18, 0.85, -0.22);
  anchorSwingGroup.add(heroAnchor);
  root.add(anchorSwingGroup);

  const chain2 = buildAnchorChain(
    new THREE.Vector3(3.4, 8.2, 14.2),
    new THREE.Vector3(7.6, -12.8, 12.6),
    new THREE.Vector3(1.4, -2.2, 0.4),
    0.72,
    mats.rustIronMat
  );
  root.add(chain2.mesh);

  // Fallen bronze cannons & cargo barrel clusters on deck & reef shelf
  for (let i = 0; i < 6; i++) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 10), mats.woodHullMat);
    barrel.position.set((rng() - 0.5) * 6.0, 7.8, -3.5 + rng() * 6.5);
    barrel.rotation.set(Math.PI * 0.5 * (rng() > 0.5 ? 1 : 0.15), rng() * 2, rng() * 1.4);
    root.add(barrel);
  }

  // --- 9. Grounded karst reef rock pedestal tucked cleanly beneath hull keel ---
  const rockA = buildRockFooting(6.4, 7.6, 11.8, mats.rockMat, rng);
  rockA.position.set(1.2, -5.8, -3.0);
  root.add(rockA);
  const rockB = buildRockFooting(5.2, 6.8, 7.6, mats.rockMat, rng);
  rockB.position.set(1.8, -6.2, 10.6);
  root.add(rockB);
  const rockC = buildRockFooting(4.0, 4.2, 4.8, mats.rockMat, rng);
  rockC.position.set(-5.6, -15.8, 15.0);
  root.add(rockC);

  // Fallen cannon half-buried on footing
  const fallenCannon = buildNavalCannon(mats, 1.05, false);
  fallenCannon.position.set(-2.6, -1.5, 7.4);
  fallenCannon.rotation.set(0.32, 0.88, 0.45);
  root.add(fallenCannon);

  // --- 10. Subtle Realistic Barnacle / Coral Encrustation & Hanging Algae Ribbons ---
  const encrustEntries = [];
  for (let i = 0; i < 165; i++) {
    const u = 0.04 + rng() * 0.90;
    const s = 0.05 + rng() * 0.68; // concentrate realistically along lower submerged hull
    const side = rng() > 0.42 ? -1 : 1;
    if (isInBreach(u, s, side)) continue;
    const p = hullPoint(u, s, side);
    const n = new THREE.Vector3(side * 0.85, (s - 0.5) * 0.4, (rng() - 0.5) * 0.25).normalize();
    const kind = s < 0.38 ? 'barnacle' : (rng() < 0.68 ? 'barnacle' : rng() < 0.88 ? 'shelf' : 'coral');
    encrustEntries.push({ pos: p, normal: n, scale: 0.42 + rng() * 0.62, kind });
  }
  for (let i = 0; i < 24; i++) {
    encrustEntries.push({
      pos: new THREE.Vector3((rng() - 0.5) * 12, -1.2 + rng() * 3.0, -14 + rng() * 28),
      normal: new THREE.Vector3(0, 1, 0),
      scale: 0.55 + rng() * 0.72,
      kind: rng() > 0.4 ? 'coral' : 'shelf'
    });
  }
  root.add(buildEncrustations(encrustEntries, mats, rng));

  const algaeEntries = [];
  for (let i = 0; i < 48; i++) {
    const u = 0.06 + rng() * 0.88;
    const s = 0.1 + rng() * 0.82;
    const side = rng() > 0.5 ? -1 : 1;
    const p = hullPoint(u, s, side);
    algaeEntries.push({ pos: p, length: 2.2 + rng() * 4.5, width: 0.42 + rng() * 0.48, phase: rng() * Math.PI * 2 });
  }
  // Algae trailing off yardarms & bowsprit
  for (const [ax, ay, az] of [
    [-6.5, 22.8, -1.0], [4.5, 23.2, -0.8], [-4.8, 21.2, 9.2], [5.2, 21.0, 9.0], [0, 13.5, 25.0], [-2.5, 13.5, -18.8]
  ]) {
    for (let k = 0; k < 3; k++) {
      algaeEntries.push({
        pos: new THREE.Vector3(ax + (rng() - 0.5) * 3.2, ay, az + (rng() - 0.5) * 1.2),
        length: 3.4 + rng() * 4.2,
        width: 0.45 + rng() * 0.35,
        phase: rng() * Math.PI * 2
      });
    }
  }
  root.add(buildAlgaeRibbons(algaeEntries, mats.algaeMat, rng));

  // Hero anchor center marker (mid-ship overlooking deck, masts & stern castle)
  const focus = new THREE.Object3D();
  focus.position.set(0, 12.0, -1.0);
  root.add(focus);

  return { root, focus, anchorSwingGroup };
}
