// Look-development scene (node tools/shot.mjs --test): a corner of a city inside a piano with
// every library material. Not part of the film. A stand-in for judging light, lens and surfaces.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const VIEWS = {
  hero: { position: [118, 62, -4], target: [-24, 36, -122], focalLength: 34, fNumber: 2.4, focusDistance: 140 },
  wide: { position: [190, 95, 70], target: [-60, 50, -200], focalLength: 28, fNumber: 4, focusDistance: 250 },
  close: { position: [46, 40, -12], target: [-4, 32, -66], focalLength: 52, fNumber: 2.0, focusDistance: 70 },
  street: { position: [-3.4, 3.4, -146], target: [-9.5, 3.0, -178], focalLength: 38, fNumber: 1.8, focusDistance: 17 },
  strings: { position: [118, 92, -470], target: [-6, 32, -660], focalLength: 45, fNumber: 2.8, focusDistance: 180 },
  hall: { position: [2900, 1500, 2300], target: [-60, -60, -330], focalLength: 45, fNumber: 2.8, focusDistance: 4000, lensScale: 1000 },
};

let view = 'hero';
export function cameraAt() {
  return VIEWS[view];
}

export async function create(ctx) {
  const { THREE, materials: M, lights, mirrors } = ctx;
  view = new URLSearchParams(location.search).get('view') || 'hero';
  if (view === 'strings') return realStrings(ctx);
  const rand = ctx.rng('testscene');
  const range = (a, b) => a + (b - a) * rand();
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const group = new THREE.Group();

  const add = (geometry, material, x = 0, y = 0, z = 0, ry = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    group.add(m);
    return m;
  };
  // many small parts per material become one mesh
  const bins = new Map();
  const bin = (material, geometry, matrix) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!bins.has(material)) bins.set(material, []);
    bins.get(material).push(g);
  };
  const T = (x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

  // ---------------- soundboard (it starts behind the hammer line)
  const board = new THREE.Shape();
  board.moveTo(-320, 108);
  board.lineTo(300, 108);
  board.lineTo(300, 220);
  board.bezierCurveTo(300, 520, 60, 480, -40, 760);
  board.bezierCurveTo(-90, 900, -320, 900, -320, 700);
  board.closePath();
  const boardGeo = new THREE.ShapeGeometry(board, 48).rotateX(-Math.PI / 2);
  add(boardGeo, M.get('spruce'));

  // ---------------- wires
  const tube = (points, radius, sides = 18, segments = 220) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const g = new THREE.TubeGeometry(curve, segments, radius, sides, false);
    const length = curve.getLength();
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length);
    return g;
  };
  const steel = M.get('steel', 'wire');
  for (let u = -4; u <= 4; u++) {
    for (let k = -1; k <= 1; k++) {
      const x = u * 15 + k * 3.4;
      const hero = u === 0;
      const lift = hero ? 5.2 : 0;
      bin(steel, tube([[x, 30, -26], [x, 30 + lift * 0.45, -45], [x, 30 + lift * 0.92, -58], [x, 30 + lift, -62], [x, 30 + lift * 0.9, -67], [x, 30 + lift * 0.4, -105], [x, 30, -170], [x, 30, -300]], 0.55, 14, 300));
      bin(steel, tube([[x, 30, -300], [x, 24, -345]], 0.55, 10, 10));
    }
  }
  const copper = M.get('copperWinding');
  for (let i = 0; i < 7; i++) {
    const x0 = 75 - i * 17;
    bin(copper, tube([[x0, 52, 8], [x0 - 85, 53, -170], [x0 - 190, 52, -390]], 2.2 + i * 0.12, 24, 260));
  }

  // ---------------- agraffe towers
  const brass = M.get('brass');
  for (let u = -4; u <= 4; u++) {
    const x = u * 15;
    bin(brass, new THREE.CylinderGeometry(4.6, 5.8, 29, 28), T(x, 14.5, -22));
    bin(brass, new THREE.TorusGeometry(5.0, 0.9, 12, 32), T(x, 28.6, -22, 0, Math.PI / 2));
    bin(brass, new THREE.SphereGeometry(4.4, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), T(x, 31.2, -22, 0, 0, 0, 1, 0.55, 1));
    for (let k = -1; k <= 1; k++) bin(brass, new THREE.TorusGeometry(0.95, 0.35, 10, 20), T(x + k * 3.4, 30, -26.4));
    // tuning pins behind
    for (let k = -1; k <= 1; k++) {
      const px = x + k * 4.2, pz = 4 + (k + 1) * 4.5;
      bin(M.get('steel', 'nickel'), new THREE.CylinderGeometry(1.7, 1.7, 24, 14), T(px, 24, pz, 0, 0.1));
      for (let c = 0; c < 4; c++) bin(steel, new THREE.TorusGeometry(2.0, 0.55, 8, 24), T(px, 27 + c * 1.1, pz + 0.3, 0, Math.PI / 2));
      bin(steel, tube([[x + k * 3.4, 30, -26], [px, 30, pz - 2]], 0.55, 8, 12));
    }
  }

  // ---------------- pinblock and plate
  add(new RoundedBoxGeometry(330, 24, 34, 3, 3), M.get('gilt', 'plate'), 10, 0, 12);
  const plate = new THREE.Shape();
  plate.moveTo(-290, 330);
  plate.lineTo(250, 330);
  plate.lineTo(250, 420);
  plate.bezierCurveTo(150, 460, -20, 470, -60, 660);
  plate.lineTo(-290, 660);
  plate.closePath();
  for (const [cx, cy, rx, ry] of [[-215, 390, 40, 30], [-110, 395, 38, 34], [0, 392, 42, 30], [115, 380, 46, 26], [-190, 520, 52, 60], [-90, 500, 28, 40], [-210, 618, 44, 22]]) {
    const hole = new THREE.Path();
    hole.absellipse(cx, cy, rx, ry, 0, Math.PI * 2, true);
    plate.holes.push(hole);
  }
  const plateGeo = new THREE.ExtrudeGeometry(plate, { depth: 14, bevelEnabled: true, bevelSize: 6, bevelThickness: 6, bevelSegments: 5, curveSegments: 40 }).rotateX(-Math.PI / 2);
  add(plateGeo, M.get('gilt', 'plate'), 0, 14, 0);
  // struts: long knife-edge ridges, and bolts like boulders
  for (const [ax, az, bx, bz] of [[-262, -20, -268, -640], [-148, -20, -122, -480], [152, -26, 168, -410]]) {
    const len = Math.hypot(bx - ax, bz - az);
    const sec = new THREE.Shape();
    sec.moveTo(-11, 0);
    sec.quadraticCurveTo(-8, 6, -4, 22);
    sec.quadraticCurveTo(0, 30, 4, 22);
    sec.quadraticCurveTo(8, 6, 11, 0);
    const g = new THREE.ExtrudeGeometry(sec, { depth: len, bevelEnabled: false, curveSegments: 12, steps: 40 });
    add(g, M.get('gilt', 'plate'), ax, 26, az, Math.atan2(bx - ax, bz - az));
  }
  for (let i = 0; i < 34; i++) {
    const x = range(-270, 220), z = range(-420, -345);
    bin(M.get('gilt', 'bolt'), new THREE.CylinderGeometry(4.2, 5, 4, 6), T(x, 35, z, range(0, 6)));
    bin(M.get('gilt', 'bright'), new THREE.SphereGeometry(3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), T(x, 37, z));
  }

  // ---------------- treble bridge with pins
  const bridgePath = new THREE.CatmullRomCurve3([[-90, 0, -330], [-40, 0, -306], [30, 0, -300], [80, 0, -282], [105, 0, -250]].map((p) => new THREE.Vector3(...p)));
  const cross = new THREE.Shape();
  cross.moveTo(-9, 0);
  cross.lineTo(9, 0);
  cross.lineTo(7, 26);
  cross.quadraticCurveTo(6, 29, 3, 29);
  cross.lineTo(-3, 29);
  cross.quadraticCurveTo(-6, 29, -7, 26);
  cross.closePath();
  // extrude shape x maps to the path normal, y to the binormal
  const bridgeGeo = new THREE.ExtrudeGeometry(cross, { extrudePath: bridgePath, steps: 90, curveSegments: 8 });
  add(bridgeGeo, M.get('hardwood', 'maple'));
  for (let u = -4; u <= 4; u++) {
    for (let k = -1; k <= 1; k++) bin(brass, new THREE.CylinderGeometry(0.6, 0.6, 5, 10), T(u * 15 + k * 3.4 + 1.2, 30, -300 + (u * u) * 0.35, 0, 0.25, 0.2));
  }

  // ---------------- hammers: wood core, coloured underfelt, white felt
  const pear = (s) => {
    const p = new THREE.Shape();
    p.moveTo(-9 * s, -22 * s);
    p.bezierCurveTo(-15 * s, -6 * s, -9.5 * s, 8 * s, -4 * s, 13 * s);
    p.bezierCurveTo(-1.8 * s, 16 * s, 1.8 * s, 16 * s, 4 * s, 13 * s);
    p.bezierCurveTo(9.5 * s, 8 * s, 15 * s, -6 * s, 9 * s, -22 * s);
    p.closePath();
    return p;
  };
  const slab = (s, depth, bevel) => new THREE.ExtrudeGeometry(pear(s), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 36 })
    .translate(0, 0, -depth / 2).rotateY(Math.PI / 2);
  const feltOuter = slab(1, 9.0, 1.2), feltUnder = slab(0.66, 9.5, 1.1), core = slab(0.34, 10.2, 0.9);
  for (let u = -4; u <= 4; u++) {
    const x = u * 15;
    // pear() is 15 above its centre at the crown (16.2 with the bevel); the hero touches the wires
    const crownY = u === 0 ? 34.7 : -6 - Math.abs(u) * 1.2;
    const y = crownY - 16.2;
    bin(M.get('felt', 'hammer'), feltOuter, T(x, y, -62));
    bin(M.get('felt', u % 2 ? 'teal' : 'red'), feltUnder, T(x, y - 4.4, -62));
    bin(M.get('hardwood', 'maple'), core, T(x, y - 11, -62));
    bin(M.get('hardwood', 'beech'), new THREE.CylinderGeometry(1.9, 2.3, 62, 16), T(x, y - 34, -36, 0, -0.9));
    bin(M.get('redCloth'), new THREE.TorusGeometry(2.6, 0.9, 10, 24), T(x, y - 53, -12, 0, 0.67));
  }
  // dampers: felt gatehouses on wires
  for (let u = -4; u <= 4; u++) {
    const x = u * 15, lifted = u === 0 ? 18 : 0;
    const y = 33.5 + lifted;
    bin(M.get('felt', 'white'), new RoundedBoxGeometry(11, 7, 15, 4, 2), T(x, y, -92));
    bin(M.get('hardwood', 'mahogany'), new RoundedBoxGeometry(11.5, 3.4, 16, 3, 1), T(x, y + 5, -92));
    bin(M.get('steel', 'nickel'), new THREE.CylinderGeometry(0.55, 0.55, 46, 8), T(x + 4.6, y - 20, -92));
  }

  // ---------------- the dark action below
  for (let i = 0; i < 26; i++) {
    bin(M.get('hardwood', 'beech'), new RoundedBoxGeometry(10, 8, 90, 2, 2), T(-190 + i * 15, -62 - (i % 3), -30, 0, 0.05));
    bin(M.get('redCloth'), new RoundedBoxGeometry(10, 3, 12, 2, 1), T(-190 + i * 15, -54, -42));
  }

  // ---------------- city
  const paints = ['coral', 'teal', 'saffron', 'lilac', 'mint', 'rose', 'sky', 'cream', 'terracotta', 'butter'];
  const roofs = ['terracotta', 'slate', 'green', 'blue', 'ochre', 'plum'];
  const windowMat = M.get('windowGlass');
  const lanternMats = ['amber', 'red', 'pink', 'teal', 'gold', 'white'].map((n) => M.get('lantern', n));
  const lantern = (x, y, z, r = 0.45) => {
    const mat = pick(lanternMats);
    bin(mat, new THREE.SphereGeometry(r, 14, 10), T(x, y, z, 0, 0, 0, 1, 1.25, 1));
    bin(M.get('brass', 'old'), new THREE.CylinderGeometry(r * 0.5, r * 0.5, r * 0.35, 8), T(x, y + r * 1.3, z));
    lights.addGlow({ position: [x, y, z], color: `#${mat.color.getHexString()}`, intensity: 2.2, radius: 11 });
  };
  const roofGeo = (w, d, h) => {
    // two tiled slopes with an overhang, open gables filled separately
    const e = 0.35, hw = w / 2 + e, hd = d / 2 + e;
    const v = [
      [-hw, 0, hd], [hw, 0, hd], [hw, h, 0], [-hw, 0, hd], [hw, h, 0], [-hw, h, 0],
      [hw, 0, -hd], [-hw, 0, -hd], [-hw, h, 0], [hw, 0, -hd], [-hw, h, 0], [hw, h, 0],
    ].flat();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
    g.computeVertexNormals();
    return g;
  };
  const gableGeo = (w, d, h) => {
    const v = [[w / 2, 0, d / 2], [w / 2, 0, -d / 2], [w / 2, h * 0.93, 0], [-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-w / 2, h * 0.93, 0]].flat();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
    g.computeVertexNormals();
    return g;
  };

  function house(x, z, ry) {
    const w = range(4.5, 8.5), d = range(4.2, 7), floors = 1 + Math.floor(rand() * 2.8), h = floors * 3.1 + range(0, 0.8);
    const base = T(x, 0, z, ry);
    const at = (lx, ly, lz, lry = 0, rx = 0) => base.clone().multiply(T(lx, ly, lz, lry, rx));
    const wall = M.get('plaster', pick(paints)), roof = M.get('roofTile', pick(roofs)), trim = M.get('paint', pick(['cream', 'teal', 'indigo', 'terracotta']));
    const rh = range(1.6, 3.2);
    bin(wall, new RoundedBoxGeometry(w, h, d, 2, 0.15), at(0, h / 2, 0));
    bin(roof, roofGeo(w, d, rh), at(0, h, 0));
    bin(wall, gableGeo(w, d, rh), at(0, h, 0));
    bin(M.get('stone'), new RoundedBoxGeometry(w + 0.4, 0.6, d + 0.4, 2, 0.12), at(0, 0.3, 0));
    bin(M.get('plaster', 'terracotta'), new THREE.BoxGeometry(0.8, 1.8, 0.8), at(w * 0.25, h + rh * 0.8, -0.6));
    // front and sides: windows with sills, one door 2.2 tall
    const faces = [[0, d / 2, 0, w], [w / 2, 0, Math.PI / 2, d], [-w / 2, 0, -Math.PI / 2, d], [0, -d / 2, Math.PI, w]];
    faces.forEach(([fx, fz, fr, fw], fi) => {
      const out = base.clone().multiply(T(fx, 0, fz, fr));
      const n = Math.max(1, Math.floor(fw / 2.1));
      for (let f = 0; f < floors; f++) {
        for (let i = 0; i < n; i++) {
          const lx = (i + 0.5) * (fw / n) - fw / 2;
          if (fi === 0 && f === 0 && i === 0) {
            bin(M.get('paint', pick(['teal', 'indigo', 'terracotta', 'saffron'])), new THREE.BoxGeometry(1.15, 2.2, 0.16), out.clone().multiply(T(lx, 1.7, 0.03)));
            continue;
          }
          bin(windowMat, new THREE.PlaneGeometry(1.0, 1.45), out.clone().multiply(T(lx, 1.9 + f * 3.1, 0.09)));
          bin(trim, new THREE.BoxGeometry(1.35, 0.14, 0.34), out.clone().multiply(T(lx, 1.1 + f * 3.1, 0.14)));
          bin(trim, new THREE.BoxGeometry(1.25, 0.12, 0.2), out.clone().multiply(T(lx, 2.68 + f * 3.1, 0.1)));
          if (rand() < 0.25) bin(M.get('foliage', pick(['default', 'flower', 'flowerGold'])), new THREE.IcosahedronGeometry(0.28, 1), out.clone().multiply(T(lx + 0.3, 1.34 + f * 3.1, 0.24)));
        }
      }
      if (fi === 0 && rand() < 0.7) {
        const g = new THREE.PlaneGeometry(fw * 0.8, 1.7, 12, 4);
        bin(M.get('awning', `a${Math.floor(rand() * 7)}`), g, out.clone().multiply(T(0, 3.05, 0.78, 0, -1.15)));
      }
    });
    if (rand() < 0.75) {
      const m = at(w / 2 + 0.35, 3.0, d / 2 + 0.35);
      const p = new THREE.Vector3().setFromMatrixPosition(m);
      lantern(p.x, p.y, p.z, 0.4);
    }
  }
  const taken = [];
  for (let i = 0; i < 1400 && taken.length < 240; i++) {
    const x = range(-250, 215), z = range(-325, -118);
    if (Math.abs(x + 8) < 7 && z > -230) continue; // a street down the middle
    if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 10.5)) continue;
    taken.push([x, z]);
    house(x, z, (rand() - 0.5) * 0.6 + (x < -8 ? Math.PI / 2 : -Math.PI / 2) * (rand() < 0.7 ? 1 : 0));
  }
  // street paving, lantern strings across it, trees
  add(new THREE.PlaneGeometry(13, 200).rotateX(-Math.PI / 2), M.get('stone'), -8, 0.06, -220);
  for (let z = -128; z > -300; z -= 17) {
    for (let i = 0; i <= 10; i++) {
      const x = -15 + i * 1.4;
      const y = 7.4 - Math.sin((i / 10) * Math.PI) * 1.4;
      if (i % 2) lantern(x, y, z, 0.28);
    }
    bin(M.get('steel', 'dark'), new THREE.CylinderGeometry(0.1, 0.14, 8, 8), T(-15, 4, z));
    bin(M.get('steel', 'dark'), new THREE.CylinderGeometry(0.1, 0.14, 8, 8), T(-1, 4, z));
  }
  for (let i = 0; i < 90; i++) {
    const x = range(-250, 220), z = range(-325, -112);
    if (taken.some(([a, b]) => Math.hypot(a - x, b - z) < 6.5)) continue;
    bin(M.get('hardwood', 'walnut'), new THREE.CylinderGeometry(0.2, 0.34, 3, 8), T(x, 1.5, z));
    for (let k = 0; k < 7; k++) bin(M.get('foliage', rand() < 0.25 ? 'dark' : 'default'), new THREE.IcosahedronGeometry(range(0.9, 1.7), 2), T(x + range(-1.2, 1.2), 3.6 + range(-0.6, 1.6), z + range(-1.2, 1.2)));
  }

  // ---------------- citizens, 1.75 tall
  function citizen(x, y, z, ry, pole) {
    const coat = M.get('cloth', pick(M.palette.clothing)), legs = M.get('cloth', pick(['#27324d', '#394048', '#5a3b2a']));
    const skin = M.get('skin', pick(M.palette.skin)), hair = M.get('hair', pick(M.palette.hair));
    const base = T(x, y, z, ry);
    const at = (lx, ly, lz, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => base.clone().multiply(T(lx, ly, lz, 0, rx, rz, sx, sy, sz));
    for (const s of [-1, 1]) {
      bin(legs, new THREE.CapsuleGeometry(0.085, 0.66, 6, 14), at(s * 0.12, 0.45, s * 0.06, s * 0.08));
      bin(M.get('paint', 'black'), new RoundedBoxGeometry(0.15, 0.1, 0.3, 3, 0.04), at(s * 0.12, 0.05, s * 0.06 + 0.04));
      bin(coat, new THREE.CapsuleGeometry(0.058, 0.52, 6, 12), at(s * 0.31, 1.17, 0.07, -0.5, s * 0.35));
      bin(skin, new THREE.SphereGeometry(0.056, 12, 10), at(s * 0.39, 0.9, 0.21));
    }
    bin(coat, new THREE.CapsuleGeometry(0.19, 0.42, 8, 20), at(0, 1.14, 0, 0, 0, 1.05, 1, 0.72));
    bin(coat, new THREE.CylinderGeometry(0.2, 0.28, 0.32, 20, 1, true), at(0, 0.86, 0, 0, 0, 1, 1, 0.75));
    bin(skin, new THREE.CylinderGeometry(0.055, 0.065, 0.12, 12), at(0, 1.49, 0));
    bin(skin, new THREE.SphereGeometry(0.125, 24, 18), at(0, 1.625, 0, 0, 0, 0.94, 1, 0.98));
    bin(hair, new THREE.SphereGeometry(0.134, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), at(0, 1.638, -0.008, -0.42));
    bin(M.get('redCloth'), new THREE.TorusGeometry(0.085, 0.036, 10, 20), at(0, 1.47, 0, Math.PI / 2));
    if (pole) bin(M.get('hardwood', 'bare'), new THREE.CylinderGeometry(0.022, 0.022, 3.6, 8), at(0, 0.93, 0.23, 0, Math.PI / 2));
  }
  for (let u = -2; u <= 2; u++) {
    for (let k = -1; k <= 1; k++) {
      const z = u === 0 ? -44 - (k + 1) * 14 : range(-60, -210);
      if (u !== 0 && rand() < 0.35) continue;
      const lift = u === 0 ? 5.2 * Math.max(0, 1 - Math.abs(z + 62) / 55) : 0;
      citizen(u * 15 + k * 3.4, 30.55 + lift, z, (rand() < 0.5 ? 0 : Math.PI) + range(-0.3, 0.3), true);
    }
  }
  for (let i = 0; i < 120; i++) citizen(range(-13, -3), 0.05, range(-300, -122), range(0, 6.28), false);
  for (let i = 0; i < 60; i++) {
    const x = range(-90, 90);
    citizen(x, 29.2, -300 + range(-3, 3) + Math.max(0, x) ** 2 * 0.004, range(0, 6.28), false);
  }

  // ---------------- case rim and the lid (the sky)
  const lacquer = M.get('lacquer');
  const rimLine = new THREE.CatmullRomCurve3([[-332, 0, 40], [-332, 0, -420], [-322, 0, -780], [-200, 0, -915], [-60, 0, -820], [40, 0, -620], [180, 0, -500], [300, 0, -330], [312, 0, 40]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const wall = new THREE.Shape();
  wall.moveTo(-9, -190);
  wall.lineTo(9, -190);
  wall.lineTo(9, 66);
  wall.quadraticCurveTo(8, 74, 0, 74);
  wall.quadraticCurveTo(-8, 74, -9, 66);
  wall.closePath();
  add(new THREE.ExtrudeGeometry(wall, { extrudePath: rimLine, steps: 200, curveSegments: 10 }), lacquer);

  const lidShape = new THREE.Shape();
  lidShape.moveTo(0, -40);
  lidShape.lineTo(0, 780);
  lidShape.bezierCurveTo(20, 930, 230, 940, 280, 820);
  lidShape.bezierCurveTo(330, 690, 380, 520, 500, 500);
  lidShape.bezierCurveTo(600, 470, 645, 420, 645, 320);
  lidShape.lineTo(645, -40);
  lidShape.closePath();
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: 12, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2);
  const lid = add(lidGeo, lacquer, -330, 86, 0);
  lid.rotation.z = (33 * Math.PI) / 180;
  mirrors.attach(lid, { normal: [0, -1, 0], point: [0, 0, 0], reflectivity: 0.34 });

  // ---------------- the stage floor far below
  add(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), M.get('hardwood', 'stage'), 0, -870, 0);
  for (const [x, z] of [[-250, 40], [250, 40], [-200, -800]]) bin(lacquer, new THREE.CylinderGeometry(55, 38, 660, 32), T(x, -540, z));
  lights.addBeam({ position: [2600, 2600, 900], target: [100, -100, -300], angle: 0.16, color: '#ffb25c', intensity: view === 'hall' ? 0.28 : 0.0 });
  lights.addBeam({ position: [900, 2600, -3200], target: [0, -100, -500], angle: 0.14, color: '#5d86ff', intensity: view === 'hall' ? 0.4 : 0.0 });

  for (const [material, list] of bins) {
    const merged = mergeGeometries(list, false);
    if (!merged) throw new Error(`could not merge ${list.length} geometries for ${material.name}`);
    add(merged, material);
  }
  return { group, update() {} };
}

// The real strings from the layout, vibrating through the physics' GPU state. Also the example
// of how shader-placed geometry uses the library's wire materials.
function realStrings(ctx) {
  const { THREE, materials: M, layout, stringState } = ctx;
  const group = new THREE.Group();
  if (!layout || !stringState) return { group, update() {} };
  const template = new THREE.CylinderGeometry(1, 1, 1, 10, 500, true);
  for (const wound of [false, true]) {
    const strings = layout.strings.filter((s) => !!s.wound === wound);
    const g = new THREE.InstancedBufferGeometry();
    g.index = template.index;
    for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, template.attributes[name]);
    g.setAttribute('aString', new THREE.InstancedBufferAttribute(Float32Array.from(strings, (s) => s.id), 1));
    g.instanceCount = strings.length;
    const mesh = new THREE.Mesh(g, M.get(wound ? 'copperWinding' : 'steel'));
    mesh.frustumCulled = false;
    const place = `
      float s = position.y + 0.5;
      vec3 c, tangent;
      stringFrame(aString, s, c, tangent);
      vec3 side = normalize(cross(tangent, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(side, tangent);
      float a = atan(position.z, position.x);
      vec3 radial = side * cos(a) + up * sin(a);
      transformed = c + radial * stringRadius(aString);
      grandUv = vec2(s * distance(stringRest(aString, 0.0), stringRest(aString, 1.0)), a / 6.28318530718);
      grandAnchor = transformed;`;
    M.animate(mesh, {
      key: 'test-strings',
      uniforms: stringState.uniforms,
      pars: `${stringState.glsl}\nattribute float aString;`,
      normal: `
        float s0 = position.y + 0.5;
        vec3 c0, t0;
        stringFrame(aString, s0, c0, t0);
        vec3 side0 = normalize(cross(t0, vec3(0.0, 1.0, 0.0)));
        float a0 = atan(position.z, position.x);
        objectNormal = side0 * cos(a0) + cross(side0, t0) * sin(a0);`,
      position: place,
    });
    group.add(mesh);
  }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1500, 2400).rotateX(-Math.PI / 2), M.get('spruce'));
  board.position.set(0, 0, -1550);
  group.add(board);
  return { group, update() {} };
}
