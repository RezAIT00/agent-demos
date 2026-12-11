// The case in black polyester lacquer: bent rim with its veneered inside, the lid (mirror
// underneath) on the bass-side hinge with folded front flap and prop stick, keybed, cheek blocks,
// fallboard (blank), key slip, three legs on brass casters, the lyre and the three pedals.
import * as THREE from 'three';
import { createBins, extrudeXY, slabXZ, normalise, rbox, cyl, rod, lathe, sweep, roundRect, smoothPath, smooth, T } from './geom.js';

/** Sweep a closed [d, y] profile along the rim; d runs inward from the outside face. */
function rimSweep(frames, profileAt) {
  const n = profileAt(frames[0]).length;
  const pos = [], nor = [], idx = [];
  // two vertices per corner keeps hard edges where the profile turns sharply
  const rings = frames.map((f) => {
    const pr = profileAt(f);
    const normals = pr.map((p, j) => {
      const q = pr[(j + 1) % n];
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const l = Math.hypot(dx, dy) || 1;
      return [dy / l, -dx / l];
    });
    return { f, pr, normals };
  });
  const sharp = [];
  for (let j = 0; j < n; j++) {
    const a = rings[0].normals[(j + n - 1) % n], b = rings[0].normals[j];
    sharp.push(a[0] * b[0] + a[1] * b[1] < 0.5);
  }
  const place = (f, p) => [f.p[0] + f.d[0] * p[0], p[1], f.p[1] + f.d[1] * p[0]];
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    const base = pos.length / 3;
    for (const { f, pr, normals } of rings) {
      const na = sharp[j] ? normals[j] : [(normals[j][0] + normals[(j + n - 1) % n][0]), (normals[j][1] + normals[(j + n - 1) % n][1])];
      const nb = sharp[k] ? normals[j] : [(normals[j][0] + normals[k][0]), (normals[j][1] + normals[k][1])];
      for (const [p, m] of [[pr[j], na], [pr[k], nb]]) {
        pos.push(...place(f, p));
        const v = new THREE.Vector3(f.d[0] * m[0], m[1], f.d[1] * m[0]).normalize();
        nor.push(v.x, v.y, v.z);
      }
    }
    for (let i = 0; i < rings.length - 1; i++) {
      const A = base + i * 2, B = A + 1, D = A + 2, C = A + 3;
      idx.push(A, B, D, B, C, D);
    }
  }
  for (const [ring, dir] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
    const f = ring.f;
    const base = pos.length / 3;
    const t = new THREE.Vector3(f.t[0] * dir, 0, f.t[1] * dir);
    for (const p of ring.pr) {
      pos.push(...place(f, p));
      nor.push(t.x, t.y, t.z);
    }
    const contour = ring.pr.map((p) => new THREE.Vector2(p[0], p[1]));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const ccw = (contour[b].x - contour[a].x) * (contour[c].y - contour[a].y) - (contour[b].y - contour[a].y) * (contour[c].x - contour[a].x) > 0;
      if (ccw === dir > 0) idx.push(base + a, base + b, base + c);
      else idx.push(base + a, base + c, base + b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return normalise(g);
}

export function createCase(ctx) {
  const { materials: M, layout, mirrors, quality } = ctx;
  const live = quality === 'live';
  const C = layout.case;
  const lid = layout.lid;
  const group = new THREE.Group();
  group.name = 'case';
  const bins = createBins();

  // ------------------------------------------------------------ rim
  const thick = C.thickness;
  const o = C.outline;
  const plan = [o[1], [780, -210], ...o.slice(2), [-780, -1900], [-780, -1500], [-780, -1100], [-780, -700], [-780, -360], [-780, -190], o[0]];
  const curve = smoothPath(plan.map(([x, z]) => [x, 0, z]), live ? 45 : 14).map((p) => [p[0], p[2]]);
  const frames = curve.map((p, i) => {
    const a = curve[Math.max(0, i - 1)], b = curve[Math.min(curve.length - 1, i + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1];
    const l = Math.hypot(tx, tz) || 1;
    tx /= l; tz /= l;
    // the front ends are square to the keyboard
    if (i === 0) { tx = 0; tz = -1; }
    if (i === curve.length - 1) { tx = 0; tz = 1; }
    // the path runs one way round the outline, so this normal always points inward
    return { p, d: [tz, -tx], t: [tx, tz] };
  });
  // the arms drop to the cheek blocks at the keyboard
  const topAt = (z) => -128 + (C.topY + 128) * smooth(2, -235, z);
  const rim = rimSweep(frames, (f) => {
    const t = topAt(f.p[1]);
    return [[0, C.bottomY], [thick, C.bottomY], [thick, t - 11], [thick - 1.4, t - 4.5], [thick - 6, t - 1.1], [thick - 14, t], [14, t], [6, t - 1.1], [1.4, t - 4.5], [0, t - 11]];
  });
  bins.add('lacquer', rim);
  // figured veneer on the inside of the rim, with a brass bead
  const inner = frames.filter((f) => f.p[1] < -236);
  const inset = (f, d) => ({ p: [f.p[0] + f.d[0] * d, f.p[1] + f.d[1] * d], d: f.d, t: f.t });
  bins.add('veneer', rimSweep(inner.map((f) => inset(f, thick - 0.2)), () => [[0, 22], [1.5, 22], [1.5, C.topY - 16], [0, C.topY - 16]]));
  bins.add('brass', rimSweep(inner.map((f) => inset(f, thick + 0.6)), () => [[0, C.topY - 17], [1.6, C.topY - 16.4], [1.6, C.topY - 14.6], [0, C.topY - 14]]));

  // ------------------------------------------------------------ lid
  const hx = lid.hingeX;
  const outline = [[hx, -362], [780, -362], ...curve.filter((p) => p[1] < -366)];
  const rel = outline.map(([x, z]) => [x - hx, z]);
  const lidGroup = new THREE.Group();
  lidGroup.name = 'lid';
  lidGroup.position.set(hx, lid.hingeY, 0);
  lidGroup.rotation.z = lid.angle;
  group.add(lidGroup);
  const lacquer = M.get('lacquer');
  {
    const shape = new THREE.Shape(rel.map(([x, z]) => new THREE.Vector2(x, -z)));
    const under = new THREE.ShapeGeometry(shape);
    // lay it flat facing down
    under.rotateX(-Math.PI / 2);
    const idx = under.index.array;
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    const nor = under.attributes.normal;
    for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, -1, 0);
    const mirror = new THREE.Mesh(under, lacquer);
    mirror.name = 'lid-underside';
    lidGroup.add(mirror);
    mirrors?.attach(mirror, { normal: [0, -1, 0], point: [0, 0, 0], reflectivity: 0.17, blur: 0.0038 });
    const body = new THREE.Mesh(slabXZ(rel, 0.5, lid.thickness, { bevel: 3.2, bevelSegments: 4 }), lacquer);
    body.name = 'lid-body';
    lidGroup.add(body);
    const flapW = 1558;
    const flap = new THREE.Mesh(slabXZ([[1, -362], [flapW, -362], [flapW, -556], [flapW - 16, -562], [17, -562], [1, -556]], lid.thickness + 0.8, lid.thickness * 2 + 0.4, { bevel: 3.2, bevelSegments: 4 }), lacquer);
    flap.name = 'lid-flap';
    lidGroup.add(flap);
    const brass = M.get('brass', 'polished');
    const hinge = new THREE.Mesh(cyl(4, 4, 1550, 12), brass);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(780, lid.thickness + 0.8, -362);
    lidGroup.add(hinge);
  }
  // the lid hinges along the spine
  for (const z of [-520, -1250, -1950]) {
    for (let k = 0; k < 5; k++) bins.add('brass', cyl(8.5, 8.5, 23, 16), T(hx - 2, C.topY + 2, z + (k - 2) * 24, 0, Math.PI / 2));
    bins.add('brass', rbox(34, 3.4, 120, 1.2, 1), T(hx + 20, C.topY + 1.2, z));
    // the other leaf is screwed to the underside of the lid
    const leaf = new THREE.Mesh(rbox(34, 2.4, 120, 0.9, 1), M.get('brass', 'polished'));
    leaf.position.set(22, -1.2, z);
    lidGroup.add(leaf);
    for (const dz of [-44, -15, 15, 44]) {
      bins.add('dark', cyl(3.6, 3.6, 0.9, 12), T(hx + 26, C.topY + 3.0, z + dz));
      bins.add('brass', cyl(2.9, 3.2, 1.3, 12), T(hx + 26, C.topY + 3.1, z + dz));
    }
  }
  // prop stick and its cups
  {
    const b = lid.prop.base, t = lid.prop.top;
    bins.add('lacquer', rod([b[0], b[1] + 4, b[2]], [t[0], t[1] - 4, t[2]], 10.5, 20, 9));
    bins.add('brass', lathe([[0, 0], [17, 0], [17, 4], [13, 10], [11, 18], [0, 18]], 24), T(b[0], b[1] - 2, b[2]));
    bins.add('brass', lathe([[0, 0], [15, 0], [15, 4], [11, 9], [0, 9]], 24), T(t[0], t[1] - 1, t[2], 0, 0, lid.angle + Math.PI));
  }

  // ------------------------------------------------------------ keyboard surround
  bins.add('lacquer', rbox(1558, 40, 486, 6, 3), T(0, -212.3, -238));
  for (const side of [-1, 1]) {
    // cheek block, rounded toward the player
    const g = extrudeXY([[176, -192], [-6, -192], [-10, -176], [-8, -152], [6, -139], [40, -132], [176, -122]], 112, { bevel: 7, bevelSegments: 5 });
    g.rotateY(Math.PI / 2);
    bins.add('lacquer', g, T(side * 670, 0, 0));
  }
  bins.add('lacquer', rbox(1228, 22, 12, 3.5, 3), T(0, -181, 8.5));
  {
    // fallboard: a curved lid folded back, with nothing written on it
    const profile = [[-9, -150], [3, -150], [5, -72], [6, 14], [7, 48], [5, 55], [-2, 55], [-4, 40], [-6, -22], [-9, -92], [-10, -140]];
    const path = [];
    for (let x = -716; x <= 716.1; x += 179) path.push([x, 0, -160]);
    bins.add('lacquer', sweep(path, profile, { crease: 0.9 }));
    bins.add('brass', cyl(2.2, 2.2, 1420, 12), T(0, -150.5, -159, 0, 0, Math.PI / 2));
  }

  // ------------------------------------------------------------ legs and casters
  for (const leg of layout.legs) {
    const [x, , z] = leg.top;
    const floor = leg.bottom[1];
    const sections = [
      [-232, 128], [-248, 128], [-252, 108], [-262, 104], [-266, 116], [-278, 112], [-290, 92],
      [-380, 86], [-520, 76], [-660, 66], [-716, 62], [-724, 74], [-736, 74], [-744, 60], [-752, 58],
    ];
    bins.add('lacquer', sweep(sections.map(([y]) => [x, y, z]), roundRect(1, 1, 0.18, 0, 0, 5), { crease: 1.0, scale: (i) => [sections[i][1], sections[i][1]] }));
    // brass socket, swivel fork and wheel
    bins.add('brass', lathe([[0, 0], [20, 0], [26, 6], [31, 26], [33, 30], [0, 30]], 28), T(x, -782, z));
    bins.add('brass', cyl(11, 14, 16, 20), T(x, -790, z));
    const wheelR = 38;
    const wy = floor + wheelR;
    for (const s of [-1, 1]) bins.add('brass', rbox(6, 52, 24, 3, 2), T(x + s * 19, wy + 20, z));
    bins.add('brass', rbox(44, 9, 30, 3.5, 2), T(x, -800, z));
    bins.add('brass', lathe([[0, -14], [wheelR - 7, -14], [wheelR - 1, -9], [wheelR, 0], [wheelR - 1, 9], [wheelR - 7, 14], [0, 14]], 36), T(x, wy, z, 0, 0, Math.PI / 2));
    bins.add('dark', cyl(6, 6, 48, 16), T(x, wy, z, 0, 0, Math.PI / 2));
  }

  // ------------------------------------------------------------ lyre and pedals
  for (const s of [-1, 1]) {
    const path = smoothPath([[s * 52, -230, -256], [s * 100, -350, -252], [s * 98, -470, -248], [s * 56, -590, -243], [s * 62, -690, -237], [s * 86, -774, -232]], 20);
    bins.add('lacquer', sweep(path, roundRect(28, 22, 9, 0, 0, 4), { flatUp: true }));
    bins.add('lacquer', rod([s * 92, -795, -254], [s * 150, -230, -420], 11, 16, 9));
  }
  bins.add('lacquer', rbox(228, 70, 62, 16, 5), T(0, -805, -228));
  bins.add('lacquer', rbox(180, 30, 52, 8, 3), T(0, -243, -255));
  for (const x of [-30, 0, 30]) bins.add('brass', rod([x * 1.6, -772, -240], [x, -240, -252], 4.2, 12));

  const brass = M.get('brass', 'polished');
  const pedals = layout.pedals.map((p) => {
    const g = new THREE.Group();
    g.name = `pedal-${p.name}`;
    g.position.set(...p.pivot);
    const d = [p.pad[0] - p.pivot[0], p.pad[1] - p.pivot[1], p.pad[2] - p.pivot[2]];
    const at = (u) => [d[0] * u, d[1] * u + Math.sin(u * Math.PI) * 6, d[2] * u];
    const us = [0, 0.15, 0.35, 0.55, 0.7, 0.8, 0.88, 0.96, 1.02, 1.06];
    const widths = [18, 16, 14, 15, 20, 28, p.width + 2, p.width, 22, 9];
    const mesh = new THREE.Mesh(sweep(us.map(at), roundRect(1, 1, 0.34, 0, 0, 5), { scale: (i) => [widths[i], 12 - i * 0.35], crease: 1.1 }), brass);
    g.add(mesh);
    group.add(g);
    return { g, name: p.name, angle: p.travel / Math.hypot(d[1], d[2]) };
  });

  const materials = {
    lacquer,
    veneer: M.get('hardwood', 'rosewood', { color: [0.26, 0.085, 0.03], uDark: [0.07, 0.018, 0.008], uAxis: [0.15, 0.3, 1], roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.05 }),
    brass,
    dark: M.get('steel', 'dark'),
  };
  bins.flush(group, (k) => materials[k], { name: 'case' });

  const values = { sustain: 0, soft: 0, sostenuto: 0 };
  function update() {
    const k = ctx.kinematics;
    if (k) Object.assign(values, k.pedal);
    for (const p of pedals) p.g.rotation.x = p.angle * values[p.name];
  }
  return { group, update, lidGroup };
}
