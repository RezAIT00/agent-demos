// What holds the wires: tuning pins with their coils and maple bushings, brass agraffe towers
// with an eye for every string, the capo bar, and the leaning pins on the bridges.
import * as THREE from 'three';
import { createBins, normalise, extrudeXY, lathe, cyl, rbox, sweep, smooth, T } from './geom.js';

function instanced(group, name, geometry, material, matrices) {
  if (!matrices.length) return null;
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.name = name;
  group.add(mesh);
  return mesh;
}
const byChunk = (items, key, size = 260) => {
  const map = new Map();
  for (const it of items) {
    const p = key(it);
    const k = `${Math.floor(p[0] / size)}_${Math.floor(p[2] / size)}`;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(it);
  }
  return [...map.values()];
};

// tuning pin: shank, collar and the square head the tuning hammer fits
function pinGeometry(height, radial) {
  const shank = lathe([[0, -6], [3.5, -6], [3.5, height - 10.2], [3.75, height - 9.8], [3.75, height - 9.2], [2.9, height - 8.6], [0, height - 8.6]], radial);
  const head = rbox(5.3, 9, 5.3, 1.1, 2);
  const p = head.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 - 0.16 * smooth(-4.5, 4.5, p.getY(i));
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  head.computeVertexNormals();
  head.translate(0, height - 4.6, 0);
  const crown = new THREE.SphereGeometry(2.1, radial, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  crown.scale(1, 0.35, 1);
  crown.translate(0, height - 0.3, 0);
  return [shank, head, crown].map(normalise);
}

// the becket coil: tight turns climbing the pin, ending in the eye
function coilGeometry(wire, turns, radial, per) {
  const pts = [];
  const n = Math.round(turns * per);
  const R = 3.5 + wire * 0.92;
  for (let i = 0; i <= n; i++) {
    const t = i / per;
    const a = t * Math.PI * 2;
    const into = smooth(turns - 0.18, turns, t);
    const rr = R - into * (wire + 1.4);
    pts.push(new THREE.Vector3(Math.cos(a) * rr, t * wire * 2.04, -Math.sin(a) * rr));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const g = new THREE.TubeGeometry(curve, n, wire, radial, false);
  const length = curve.getLength();
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length);
  return normalise(g);
}

export function createPins(ctx, strings) {
  const { materials: M, layout, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'pins';
  const r = ctx.rng('tuning-pins');
  const plateTop = layout.plate.topY;

  // ------------------------------------------------------------ tuning pins
  const pins = layout.tuningPins.map((p) => {
    const s = layout.strings[p.stringId];
    const contact = strings.pinContact(s);
    const phase = Math.atan2(-(contact[2] - p.base[2]), contact[0] - p.base[0]);
    const wire = s.wound ? s.coreRadius : s.radius;
    return {
      ...p, s, phase,
      wire: [0.43, 0.5, 0.6, 0.78, 1.0, 1.35].reduce((best, w) => (Math.abs(w - wire) < Math.abs(best - wire) ? w : best), 0.43),
      height: p.top[1] - p.base[1],
      tiltX: -0.045 + r.range(-0.012, 0.012),
      tiltZ: r.range(-0.014, 0.014),
      spin: r.range(0, Math.PI / 2),
      matrix: null,
    };
  });
  const stand = (p, ry, dy = 0) => {
    const m = T(p.base[0], p.base[1], p.base[2], 0, p.tiltX, p.tiltZ);
    return m.multiply(T(0, dy, 0, ry));
  };
  const pinMaterial = M.get('steel', 'nickel');
  const steel = M.get('steel', 'wire');
  const dark = M.get('steel', 'dark', { color: [0.015, 0.014, 0.013], roughness: 0.7 });
  const maple = M.get('hardwood', 'maple', { uAxis: [0, 1, 0] });
  const bushing = lathe([[3.55, -0.5], [5.7, -0.5], [5.7, 0.9], [5.1, 1.7], [4.1, 1.8], [3.55, 1.2]], live ? 12 : 24);
  const eye = new THREE.CylinderGeometry(0.62, 0.62, 5.7, 8);
  eye.rotateZ(Math.PI / 2);
  const coils = [];
  const geoCache = new Map();
  const cached = (key, make) => {
    if (!geoCache.has(key)) geoCache.set(key, make());
    return geoCache.get(key);
  };
  for (const list of byChunk(pins, (p) => p.base)) {
    for (const wound of [false, true]) {
      const set = list.filter((p) => !!p.s.wound === wound);
      if (!set.length) continue;
      const geos = cached(`pin${wound}`, () => pinGeometry(set[0].height, live ? 10 : 16));
      for (const g of geos) instanced(group, 'tuning-pins', g, pinMaterial, set.map((p) => stand(p, p.spin)));
    }
    instanced(group, 'pin-bushings', bushing, maple, list.map((p) => T(p.base[0], plateTop, p.base[2], p.spin)));
    const eyes = instanced(group, 'pin-eyes', eye, dark, list.map((p) => stand(p, p.phase, p.coilY - plateTop + 3.4 * p.wire * 2.04)));
    if (eyes) coils.push(eyes);
    for (const wire of new Set(list.map((p) => p.wire))) {
      const set = list.filter((p) => p.wire === wire);
      const g = cached(`coil${wire}`, () => coilGeometry(wire, 3.4, live ? 4 : 6, live ? 9 : 15));
      const mesh = instanced(group, 'pin-coils', g, steel, set.map((p) => stand(p, p.phase, p.coilY - plateTop)));
      coils.push(mesh);
    }
  }

  // ------------------------------------------------------------ agraffes
  const bins = createBins({ chunk: 240 });
  const seg = live ? 10 : 16;
  for (const a of layout.agraffes) {
    const nt = layout.notes[a.note - 1];
    const cy = a.center[1];
    const w = a.radius * 2 + (nt.stringIds.length === 1 ? 0.8 : 0);
    const wire = nt.radius;
    const bottom = cy - Math.max(4.2, wire + 1.8);
    const topY = cy + Math.max(4.4, wire + 2.0);
    const eyeR = wire + 0.5;
    const holes = a.eyes.map((e) => {
      const off = (e[0] - a.center[0]) * Math.cos(nt.angle) + (e[2] - a.center[2]) * Math.sin(nt.angle);
      return { x: off, y: 0, r: eyeR };
    });
    const outline = [[-w / 2 + 1.4, bottom - cy], [w / 2 - 1.4, bottom - cy], [w / 2, bottom - cy + 1.6]];
    const shoulder = topY - cy - 2.0;
    for (let i = 0; i <= 12; i++) {
      const t = (i / 12) * Math.PI;
      outline.push([(w / 2) * Math.cos(t), shoulder + 2.0 * Math.sin(t) ** 0.8]);
    }
    outline.push([-w / 2, bottom - cy + 1.6]);
    const head = extrudeXY(outline, 6.6, { holes, bevel: 0.55, bevelSegments: live ? 1 : 3, curveSegments: live ? 8 : 20 });
    bins.add('brass', head, T(a.center[0], cy, a.center[2], a.yaw));
    // a finial and the turned neck, on a hex collar
    bins.add('brass', lathe([[0, 0], [1.5, 0], [1.1, 0.5], [0.55, 0.8], [1.0, 1.5], [0.7, 2.2], [0, 2.4]], seg), T(a.center[0], topY - 0.2, a.center[2]));
    const h = bottom - plateTop;
    bins.add('brass', lathe([[0, 0], [4.5, 0], [4.5, h * 0.1], [3.3, h * 0.17], [3.0, h * 0.28], [3.45, h * 0.34], [2.75, h * 0.42], [2.6, h * 0.7], [3.3, h * 0.8], [4.1, h * 0.9], [4.4, h + 0.4], [0, h + 0.4]], seg), T(a.center[0], plateTop, a.center[2]));
    const hex = lathe([[0, 0], [5.6, 0], [5.6, 1.9], [4.8, 2.5], [0, 2.5]], 6).toNonIndexed();
    hex.computeVertexNormals();
    bins.add('collar', hex, T(a.center[0], plateTop - 0.1, a.center[2], r.range(0, 6.28)));
  }

  // ------------------------------------------------------------ capo d'astro bar
  // a cast section with a V bearing edge underneath, upright flanks and a ground flat on top
const capoProfile = [[0, -5.5], [0.8, -4.7], [3.7, -1.7], [4.4, -0.9], [4.4, 3.5], [3.3, 4.9], [1.2, 5.3], [-1.2, 5.3], [-3.3, 4.9], [-4.4, 3.5], [-4.4, -0.9], [-3.7, -1.7], [-0.8, -4.7]];
  const path = layout.capo.path;
  bins.add('capo', sweep(path, capoProfile, { crease: 1.0, flatUp: true }));
  const supports = [path[0], path[path.length - 1]];
  for (const p of supports) {
    const height = p[1] + 2 - plateTop;
    bins.add('capo', rbox(11, height, 15, 3.5, 3), T(p[0], plateTop + height / 2, p[2]));
  }
  for (let i = 3; i < path.length - 2; i += 5) {
    bins.add('capoBolt', lathe([[0, 0], [2.6, 0], [2.6, 0.9], [1.9, 1.8], [0, 2.1]], 12), T(path[i][0] + 7, path[i][1] + 4.8, path[i][2]));
  }
  const materials = {
    brass: M.get('brass', 'polished', { color: [0.93, 0.7, 0.34], roughness: 0.2, uVerdigris: 0.08 }),
    collar: M.get('brass', 'old', { uVerdigris: 0.3 }),
    capo: M.get('gilt', 'bright'),
    capoBolt: M.get('gilt', 'bolt'),
  };
  bins.flush(group, (k) => materials[k], { name: 'agraffes' });

  // ------------------------------------------------------------ bridge pins
  const bridgePins = [...layout.bridges.long.pins, ...layout.bridges.bass.pins];
  const unit = normalise(lathe([[0, -3.4], [1, -3.4], [1, 0.86], [0.82, 0.95], [0.42, 1.0], [0, 1.0]], live ? 6 : 12));
  const up = new THREE.Vector3(0, 1, 0);
  for (const list of byChunk(bridgePins, (p) => p.pos, 300)) {
    const matrices = list.map((p) => {
      const axis = new THREE.Vector3(...layout.strings[p.stringId].dir).setY(0).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, p.lean);
      const q2 = new THREE.Quaternion().setFromAxisAngle(up, r.range(0, 6.28));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(...p.pos), q.multiply(q2), new THREE.Vector3(p.radius, p.height * (1 + r.range(-0.05, 0.05)), p.radius));
      return m;
    });
    // unit pin is 1 tall above the cap; the 3.4 below is buried
    instanced(group, 'bridge-pins', unit, pinMaterial, matrices);
  }

  function update(state) {
    const c = state.camera.position;
    for (const mesh of coils) {
      const s = mesh.boundingSphere;
      mesh.visible = Math.hypot(c.x - s.center.x, c.y - s.center.y, c.z - s.center.z) - s.radius < (live ? 500 : 1300);
    }
  }
  return { group, update };
}
