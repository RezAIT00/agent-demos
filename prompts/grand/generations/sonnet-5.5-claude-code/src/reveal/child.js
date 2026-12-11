// The child, about eight, at a first recital: a velvet dress with a white collar and a coral
// sash, cream tights, patent shoes, dark chestnut hair in loose waves, half tied back with a ribbon.
import { buildHandMesh } from './handmesh.js';
import { solveHand } from './handrig.js';
import { buildHead, buildTorso, buildShoe, torsoShape, EYES, EYE_R, lin } from './body.js';
import { buildHair, buildBrows, buildCap } from './hair.js';
import { gridGeometry, updateSleeve, updateLeg, updateSkirt, SLEEVE_ROWS, SLEEVE_COLS, CUFF_ROW, LEG_ROWS, LEG_COLS, SKIRT_ROWS, SKIRT_COLS } from './cloth.js';
import { field } from './sdf.js';
import { add, sub, mul, mad, mix, norm, len, dot, cross, smooth, frame, toWorld, dirToWorld, clamp } from './vec.js';

export function geometryFrom(THREE, m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(m.normals, 3));
  if (m.colors) g.setAttribute('color', new THREE.BufferAttribute(m.colors, 3));
  if (m.gloss) g.setAttribute('aGloss', new THREE.BufferAttribute(m.gloss, 1));
  if (m.thin) g.setAttribute('aThin', new THREE.BufferAttribute(m.thin, 1));
  if (m.skinIndex) {
    g.setAttribute('skinIndex', new THREE.BufferAttribute(m.skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(m.skinWeight, 4));
  }
  g.setIndex(new THREE.BufferAttribute(m.indices, 1));
  return g;
}

const setFrame = (m, F) => {
  const e = m.elements;
  e[0] = F.x[0]; e[1] = F.x[1]; e[2] = F.x[2]; e[3] = 0;
  e[4] = F.y[0]; e[5] = F.y[1]; e[6] = F.y[2]; e[7] = 0;
  e[8] = F.z[0]; e[9] = F.z[1]; e[10] = F.z[2]; e[11] = 0;
  e[12] = F.o[0]; e[13] = F.o[1]; e[14] = F.o[2]; e[15] = 1;
  return m;
};
export { setFrame };

/** A triangulated strip between two rows of points, with rest coordinates for the weave. */
export function strip(THREE, rows, outward = null, restScale = 1) {
  const pos = [], rest = [], idx = [];
  const cols = rows[0].length;
  rows.forEach((row) => row.forEach((p) => {
    pos.push(...p);
    rest.push(p[0] * restScale, p[1] * restScale, p[2] * restScale);
  }));
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aRest', new THREE.Float32BufferAttribute(rest, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // wind the triangles so the face the viewer sees is the front (shadows rely on it)
  if (outward) {
    const p = g.attributes.position, n = g.attributes.normal;
    let s = 0;
    for (let v = 0; v < p.count; v++) {
      const o = outward(p.getX(v), p.getY(v), p.getZ(v));
      s += o[0] * n.getX(v) + o[1] * n.getY(v) + o[2] * n.getZ(v);
    }
    if (s < 0) {
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      g.setIndex(idx);
      g.computeVertexNormals();
    }
  }
  return g;
}

/** A satin bow: two loops, two tails and a knot, about `s` times 100 mm wide. */
export function bow(THREE, material, s = 1, tails = true) {
  const group = new THREE.Group();
  const ribbon = (at, width, nu = 48) => {
    // a band with two soft creases along it and a slow twist
    const NW = 8;
    const rows = Array.from({ length: NW + 1 }, () => []);
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const p = at(u), w = width(u);
      for (let k = 0; k <= NW; k++) {
        const v = k / NW - 0.5;
        const crease = 1.3 * Math.cos(v * 9.4 + 2.5 * Math.sin(u * 5)) * Math.min(1, 3 * u) + 3.5 * v * Math.sin(u * 5 + p[0] * 0.05) + 2.4 * Math.sin(Math.PI * u) * (1 - 4 * v * v);
        rows[k].push([p[0] * s, (p[1] - w * v) * s, (p[2] + crease) * s]);
      }
    }
    return new THREE.Mesh(strip(THREE, rows, () => [0, 0, 1]), material);
  };
  for (const side of [1, -1]) {
    group.add(ribbon((u) => [side * 46 * Math.sin(Math.PI * u) ** 0.8, 13 * Math.sin(Math.PI * 2 * u) + 7 * Math.sin(Math.PI * u), 9 * Math.sin(Math.PI * u) - 2 * u], (u) => 9 + 22 * Math.sin(Math.PI * u)));
    if (tails) group.add(ribbon((u) => [side * (5 + 27 * u + 7 * Math.sin(u * 7 + side)), -112 * u * (side > 0 ? 1 : 0.84), 3 + 12 * Math.sin(u * 2.6) + 4 * Math.sin(u * 9 + side * 2)], (u) => 15 + 9 * u));
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(10 * s, 24, 16), material);
  knot.scale.set(1.1, 1, 0.8);
  knot.position.set(0, 0, 3 * s);
  knot.geometry.setAttribute('aRest', knot.geometry.attributes.position);
  group.add(knot);
  return group;
}

/** Grid sizes (mm) of the shapes the parent borrows from the child. */
export const detail = (film) => ({ hand: film ? 0.9 : 1.7, head: film ? 1.25 : 3 });

const HAIR_TIE = [0, 76, 101];

export function createChild(ctx, surfaces) {
  const { THREE } = ctx;
  const film = ctx.quality !== 'live';
  const group = new THREE.Group();
  group.name = 'reveal-child';
  const identity = new THREE.Matrix4();
  const manual = (o) => {
    o.matrixAutoUpdate = false;
    o.frustumCulled = false;
    return o;
  };
  const skinned = (geo, material, bones, inverses) => {
    const mesh = new THREE.SkinnedMesh(geo, material);
    mesh.frustumCulled = false;
    mesh.bind(new THREE.Skeleton(bones, inverses), identity);
    group.add(mesh);
    return mesh;
  };
  const bone = () => {
    const b = manual(new THREE.Bone());
    group.add(b);
    return b;
  };

  // ---------------------------------------------------------------- hands
  const hands = [1, -1].map((m) => {
    const data = buildHandMesh(m, { voxel: detail(film).hand });
    const bones = data.rest.bones.map(bone);
    const inverses = data.rest.bones.map((F) => setFrame(new THREE.Matrix4(), F).invert());
    const mesh = skinned(geometryFrom(THREE, data), surfaces.skin, bones, inverses);
    return { m, bones, mesh };
  });

  // ---------------------------------------------------------------- bodice
  const TORSO_REST = [{ o: [0, 0, 0] }, { o: [0, 100, 0] }, { o: [0, 240, 0] }];
  const torsoBones = TORSO_REST.map(bone);
  const torsoInverse = TORSO_REST.map((r) => new THREE.Matrix4().makeTranslation(-r.o[0], -r.o[1], -r.o[2]));
  const weigh = (geo) => {
    const p = geo.attributes.position;
    const si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4);
    for (let v = 0; v < p.count; v++) {
      const y = p.getY(v);
      const hips = 1 - smooth(40, 150, y), chest = smooth(170, 280, y);
      si.set([0, 1, 2, 0], v * 4);
      sw.set([hips, Math.max(0, 1 - hips - chest), chest, 0], v * 4);
    }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return geo;
  };
  const torsoData = buildTorso({ voxel: film ? 3.2 : 7 });
  const torsoGeo = weigh(geometryFrom(THREE, torsoData));
  torsoGeo.setAttribute('aRest', torsoGeo.attributes.position);
  const torso = skinned(torsoGeo, surfaces.velvetRest, torsoBones, torsoInverse);

  // collar, sash and buttons sit on the bodice's own surface
  const tf = field(torsoShape());
  const collarRows = [];
  const NA = 60, NR = 7;
  for (const half of [1, -1]) {
    const rows = [];
    for (let j = 0; j <= NR; j++) {
      const row = [];
      for (let i = 0; i <= NA; i++) {
        const u = i / NA; // from the front opening round to the back
        const a = half * (0.06 + u * (Math.PI - 0.085));
        const round = Math.pow(Math.max(0, Math.min(1, u / 0.2, (1 - u) / 0.1)), 0.42);
        const reach = 34 + (j / NR) * (8 + 30 * round * (1 + 0.15 * Math.sin(u * 3.1)));
        const x = Math.sin(a) * reach, z = -Math.cos(a) * reach * 0.92 + 1;
        // settle the point onto the bodice, a little proud of it
        let p = [x, 352 - (reach - 34) * 0.75, z];
        for (let k = 0; k < 24; k++) {
          const d = tf(p[0], p[1], p[2]) - 2.4;
          if (Math.abs(d) < 0.1) break;
          const e = 1.5;
          const g = norm([tf(p[0] + e, p[1], p[2]) - tf(p[0] - e, p[1], p[2]), tf(p[0], p[1] + e, p[2]) - tf(p[0], p[1] - e, p[2]), tf(p[0], p[1], p[2] + e) - tf(p[0], p[1], p[2] - e)]);
          p = mad(p, g, -d * 0.8);
        }
        // the neck hole is open: hold the inner edge up as a band round the neck
        const rr = Math.hypot(p[0], p[2] - 1);
        if (rr < 44) p[1] = Math.max(p[1], 352 - (rr - 34) * 1.2);
        row.push([p[0], p[1] + 0.8 * Math.sin((j / NR) * Math.PI), p[2]]);
      }
      rows.push(row);
    }
    collarRows.push(rows);
  }
  const collar = collarRows.map((rows) => skinned(weigh(strip(THREE, rows, () => [0, 1, 0])), surfaces.cotton, torsoBones, torsoInverse));
  const sashRows = [];
  for (let j = 0; j <= 6; j++) {
    const y = 90 + j * 5.4;
    const row = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      const dx = Math.sin(a), dz = -Math.cos(a);
      let t = 150;
      for (let k = 0; k < 80; k++) {
        const d = tf(dx * t, y, dz * t + 3) - (2.8 + 0.8 * Math.sin((j / 6) * Math.PI));
        if (d < 0.3) break;
        t -= Math.max(0.4, d * 0.9);
      }
      row.push([dx * t, y, dz * t + 3]);
    }
    sashRows.push(row);
  }
  const sash = skinned(weigh(strip(THREE, sashRows, (x, y, z) => [x, 0, z])), surfaces.satin, torsoBones, torsoInverse);

  const chestGroup = manual(new THREE.Group());
  group.add(chestGroup);
  const pearl = new THREE.MeshPhysicalMaterial({ color: new THREE.Color().setRGB(0.75, 0.72, 0.66), roughness: 0.18, metalness: 0, clearcoat: 1, sheen: 0.4 });
  for (let i = 0; i < 4; i++) {
    const y = 150 + i * 42;
    let z = 120;
    for (let k = 0; k < 60 && tf(0, y, z) > 2.6; k++) z -= Math.max(0.5, tf(0, y, z) - 2.6);
    const b = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), pearl);
    b.position.set(0, y - 240, z);
    chestGroup.add(b);
  }
  const lumbarGroup = manual(new THREE.Group());
  group.add(lumbarGroup);
  const backBow = bow(THREE, surfaces.satin, 1.15);
  {
    let z = 130;
    for (let k = 0; k < 60 && tf(0, 106, z) > 4; k++) z -= Math.max(0.5, tf(0, 106, z) - 4);
    backBow.position.set(0, 6, z + 3);
  }
  lumbarGroup.add(backBow);

  // ---------------------------------------------------------------- head
  const head = manual(new THREE.Group());
  group.add(head);
  const shared = buildHead({ voxel: detail(film).head });
  const headData = { ...shared, colors: Float32Array.from(shared.colors) };
  // the soft shade the hair throws round the face, painted in (strand shadows on skin alias)
  for (let v = 0; v < headData.positions.length / 3; v++) {
    const x = Math.abs(headData.positions[v * 3]), y = headData.positions[v * 3 + 1], z = headData.positions[v * 3 + 2];
    const shade = 0.34 * smooth(96, 122, y) * smooth(-30, -60, z) + 0.3 * smooth(46, 68, x) * smooth(10, 60, y);
    for (let c = 0; c < 3; c++) headData.colors[v * 3 + c] *= 1 - shade * [0.82, 1, 1][c];
  }
  const headMesh = new THREE.Mesh(geometryFrom(THREE, headData), surfaces.skin);
  headMesh.userData.castShadow = false;
  headMesh.userData.receiveShadow = false;
  head.add(headMesh);
  // the face shades itself badly in a hall-sized shadow map, so a shrunken twin casts for it
  const inner = { ...headData, positions: Float32Array.from(headData.positions, (v, i) => v - headData.normals[i] * 3.5) };
  const caster = new THREE.Mesh(geometryFrom(THREE, inner), new THREE.MeshStandardMaterial({ colorWrite: false, depthWrite: false }));
  caster.userData.castShadow = true;
  caster.userData.shadowOnly = true;
  head.add(caster);
  const eyeGeo = new THREE.SphereGeometry(EYE_R, 48, 32);
  {
    const p = eyeGeo.attributes.position, col = new Float32Array(p.count * 3);
    const gaze = norm([0, -0.2, -1]);
    for (let v = 0; v < p.count; v++) {
      const d = [p.getX(v) / EYE_R, p.getY(v) / EYE_R, p.getZ(v) / EYE_R];
      const a = Math.acos(clamp(dot(d, gaze), -1, 1));
      let c = [0.55, 0.5, 0.48];
      if (a < 0.52) c = a < 0.2 ? [0.004, 0.003, 0.003] : [0.085, 0.038, 0.014];
      if (a > 0.46 && a < 0.55) c = [0.03, 0.016, 0.01];
      col.set(c, v * 3);
    }
    eyeGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  for (const c of EYES) {
    const e = new THREE.Mesh(eyeGeo, surfaces.eye);
    e.position.set(c[0], c[1], c[2]);
    head.add(e);
  }
  const hairM = surfaces.hair({ color: [0.019, 0.0092, 0.0052], width: film ? 0.28 : 1.4, key: 'hair' });
  const hair = new THREE.Mesh(buildHair(THREE, {
    count: film ? 26000 : 4200, steps: film ? 24 : 14, tie: HAIR_TIE, fringe: true, cut: -62, nape: 74, wave: 1.15, clumps: film ? 190 : 90,
  }), hairM.material);
  hair.customDepthMaterial = hairM.depth;
  hair.frustumCulled = false;
  head.add(hair);
  // under the strands: a dark scalp so no skin shows through the parting
  const cap = new THREE.Mesh(geometryFrom(THREE, buildCap(headData)), surfaces.scalp);
  cap.userData.castShadow = false;
  head.add(cap);
  const browM = surfaces.hair({ color: [0.045, 0.022, 0.011], width: 0.32, key: 'brow' });
  const brows = new THREE.Mesh(buildBrows(THREE), browM.material);
  brows.userData.castShadow = false;
  head.add(brows);
  // the ribbon that ties it, at the back of the head
  const headBow = bow(THREE, surfaces.satin, 0.72);
  headBow.position.set(HAIR_TIE[0], HAIR_TIE[1] + 1, HAIR_TIE[2] + 7);
  headBow.rotation.set(-0.18, 0, 0.06);
  head.add(headBow);

  // ---------------------------------------------------------------- arms, legs, skirt, shoes
  // the live view makes do with coarser cloth
  const fine = (n) => (film ? n : Math.round(n * 0.6));
  const sleeves = [0, 1].map(() => {
    const mesh = new THREE.Mesh(gridGeometry(THREE, fine(SLEEVE_ROWS), fine(SLEEVE_COLS), { splitRow: Math.round(fine(SLEEVE_ROWS) * (CUFF_ROW / SLEEVE_ROWS)) }), [surfaces.velvetRest, surfaces.cotton]);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const legs = [0, 1].map(() => {
    const mesh = new THREE.Mesh(gridGeometry(THREE, fine(LEG_ROWS), fine(LEG_COLS)), surfaces.tights);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  const skirtGeo = gridGeometry(THREE, fine(SKIRT_ROWS), fine(SKIRT_COLS));
  skirtGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skirtGeo.attributes.position.count * 3), 3));
  const skirt = new THREE.Mesh(skirtGeo, surfaces.velvetSkirt);
  skirt.frustumCulled = false;
  group.add(skirt);
  const shoeGeo = geometryFrom(THREE, buildShoe({ voxel: film ? 1.6 : 3.4 }));
  const shoes = [0, 1].map(() => {
    const mesh = manual(new THREE.Mesh(shoeGeo, surfaces.leather));
    group.add(mesh);
    return mesh;
  });

  const touched = [torsoGeo, ...sleeves.map((m) => m.geometry), ...legs.map((m) => m.geometry), skirt.geometry];
  const dirty = (geo) => {
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    if (geo.attributes.aRest) geo.attributes.aRest.needsUpdate = true;
  };

  // cloth is re-draped only when what carries it has moved by more than a hair's breadth. It is
  // built from the rounded values themselves, so a frame looks the same whatever came before it.
  const snap = (v, k = 5) => v.map((x) => Math.round(x * k) / k);
  const stamps = new Map();
  const moved = (geo, values) => {
    const stamp = values.flat().join();
    if (stamps.get(geo) === stamp) return false;
    stamps.set(geo, stamp);
    return true;
  };

  /** Pose everything from a choreography state. bench: {x, y, z, hw, hd}. */
  function update(s, bench) {
    const B = s.body;
    [B.pelvis, B.lumbar, B.chest].forEach((F, i) => setFrame(torsoBones[i].matrix, F));
    setFrame(chestGroup.matrix, B.chest);
    setFrame(lumbarGroup.matrix, B.lumbar);
    setFrame(head.matrix, B.head);
    for (const o of [...torsoBones, chestGroup, lumbarGroup, head]) o.matrixWorldNeedsUpdate = true;

    // free hair stays hanging when the head tips
    const pitch = -Math.asin(clamp(-B.head.z[1], -1, 1));
    const roll = Math.asin(clamp(B.head.x[1], -1, 1));
    hairM.uniforms.uDroop.value.set(-pitch * 0.7, 0, roll * 0.7);

    const solved = [];
    for (let h = 0; h < 2; h++) {
      const p = s.hands[h];
      const hand = solveHand(p, hands[h].m, p.targets);
      solved.push(hand);
      hand.bones.forEach((F, i) => {
        setFrame(hands[h].bones[i].matrix, F);
        hands[h].bones[i].matrixWorldNeedsUpdate = true;
      });
      const wristEnd = mad(p.wrist, p.forearm, -4);
      const arm = [snap(mad(p.shoulder, B.chest.x, -hands[h].m * 16)), snap(p.elbow), snap(wristEnd), snap(B.chest.z, 500)];
      if (moved(sleeves[h].geometry, arm)) {
        updateSleeve(sleeves[h].geometry, ...arm, hands[h].m);
        dirty(sleeves[h].geometry);
      }

      const leg = s.legs[h];
      const bones = [snap(leg.hip), snap(leg.knee), snap(leg.ankle), snap(B.pelvis.x, 500), snap(B.pelvis.z, 500)];
      if (moved(legs[h].geometry, bones)) {
        updateLeg(legs[h].geometry, ...bones);
        dirty(legs[h].geometry);
      }

      const F = frame(s.feet[h].ankle, s.feet[h].fwd, [0, 1, 0]);
      setFrame(shoes[h].matrix, F);
      shoes[h].matrixWorldNeedsUpdate = true;
    }
    const P = { o: snap(B.pelvis.o), x: snap(B.pelvis.x, 500), y: snap(B.pelvis.y, 500), z: snap(B.pelvis.z, 500) };
    const thighs = s.legs.map((l) => ({ hip: snap(l.hip), knee: snap(l.knee) }));
    const seat = Math.round(B.seated * 100) / 100;
    if (moved(skirt.geometry, [P.o, P.x, P.y, P.z, ...thighs.flatMap((l) => [l.hip, l.knee]), [seat]])) {
      updateSkirt(skirt.geometry, P, thighs, seat, bench);
      dirty(skirt.geometry);
    }
    return solved;
  }

  return { group, update, head, hands, hair, brows, torso, sash, collar, sleeves, legs, skirt, shoes, headMesh, touched };
}
export { SKIRT_COLS };
