// The rest of the grand action under the strings: hammershank flanges and rail, let-off rail and
// regulating buttons, drop screws, wippens with their heels and springs, jacks, repetition
// levers, and the nickel action brackets that carry the rails.
import * as THREE from 'three';
import { merge, normalise, setConstant, createBins, extrudeXY, rbox, cyl, rod, tube, sweep, roundRect, T } from './geom.js';
import { posedMesh } from './posed.js';

// side profile [[z, y]] cut from a board `width` across the strings
function side(points, width, bevel = 0.35) {
  const g = extrudeXY(points.map(([z, y]) => [-z, y]), width, { bevel, bevelSegments: 1 });
  g.rotateY(Math.PI / 2);
  return normalise(g);
}

// a cast bracket: a webbed frame with windows through it, side on
function bracketGeometry() {
  const flip = (points) => points.map(([z, y]) => [-z, y]);
  const outline = [[112, -130], [104, -98], [92, -90], [36, -64], [24, -22], [14, -4], [-2, -8], [2, -22], [14, -42], [20, -78], [32, -122], [40, -132]];
  const holes = [
    [[46, -93], [84, -101], [95, -122], [47, -123]],
    [[28, -73], [37, -72], [72, -89], [31, -86]],
    [[10, -22], [15, -22], [25, -44], [27, -56], [19, -43]],
  ];
  const g = extrudeXY(flip(outline), 3.2, { bevel: 0.7, bevelSegments: 1, holes: holes.map(flip) });
  g.rotateY(Math.PI / 2);
  return normalise(g);
}

export function createAction(ctx, pose) {
  const { materials: M, layout, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'action';
  const notes = layout.notes;

  // ------------------------------------------------------------ moving parts
  const WIPPEN = [[93, -94], [93, -106], [62, -108], [34, -109], [4, -108], [-8, -111], [-34, -108], [-36, -97], [-27, -94], [-23, -100], [-12, -102], [10, -98], [30, -93], [58, -91]];
  const JACK = [[-21.2, -105], [13, -102], [14.5, -96], [-15, -95], [-15.6, -13], [-17.6, -9], [-20.8, -11]];
  const REP = [[26, -44], [24, -51], [-2, -47], [-9, -42], [-9, -37], [6, -38]];
  const parts = (lod) => {
    const wippen = [side(WIPPEN, 7.2, lod ? 0 : 0.5)];
    const post = rbox(5, 46, 6, 1.2, 1);
    post.translate(0, -72, 23);
    wippen.push(normalise(post));
    const cushion = [normalise(rbox(7.6, 4.4, 13, 1.4, 1).translate(0, -111, 10))];
    const jack = [side(JACK, 4.2, lod ? 0 : 0.4)];
    const jackTip = [normalise(rbox(4.3, 1.8, 4.4, 0.7, 1).translate(0, -9.4, -18.7))];
    const rep = [side(REP, 7.4, lod ? 0 : 0.35)];
    for (const x of [-3.2, 3.2]) rep.push(normalise(rbox(1.7, 4.2, 25, 0.6, 1).translate(x, -38.6, -19.5)));
    const repFelt = [];
    for (const x of [-3.2, 3.2]) repFelt.push(normalise(rbox(1.8, 1.0, 9, 0.4, 1).translate(x, -36.2, -20)));
    const spring = [];
    if (!lod) {
      spring.push(normalise(tube([[1.6, -90, -14], [1.4, -70, 6], [0.4, -61, 19], [1.2, -56, 22], [2.2, -60, 20], [1.0, -52, 10], [0.6, -43, -3]], 0.34, 6, 30)));
      spring.push(normalise(new THREE.TorusGeometry(1.5, 0.34, 6, 14).rotateY(Math.PI / 2).translate(1.7, -58, 21.5)));
    }
    return { wippen, cushion, jack, jackTip, rep, repFelt, spring };
  };
  const materials = {
    wippen: [M.get('hardwood', 'beech', { uAxis: [0, 0, 1] }), 'wippen'],
    cushion: [M.get('felt', 'green'), 'wippen'],
    jack: [M.get('hardwood', 'maple', { uAxis: [0, 1, 0] }), 'jack'],
    jackTip: [M.get('graphite'), 'jack'],
    rep: [M.get('hardwood', 'maple', { uAxis: [0, 0, 1] }), 'rep'],
    repFelt: [M.get('redCloth'), 'rep'],
    spring: [M.get('brass', 'polished'), 'rep'],
  };
  const CHUNK = 11;
  const chunks = [];
  for (let first = 1; first <= 88; first += CHUNK) {
    const list = [];
    for (let n = first; n < first + CHUNK && n <= 88; n++) list.push(n);
    const centre = new THREE.Vector3();
    for (const n of list) centre.add(new THREE.Vector3(...notes[n - 1].strike));
    centre.divideScalar(list.length);
    const lods = [];
    for (const lod of live ? [1] : [0, 1]) {
      const base = parts(lod);
      const g = new THREE.Group();
      for (const [name, [material, mode]] of Object.entries(materials)) {
        if (!base[name].length) continue;
        const geos = [];
        for (const n of list) {
          for (const src of base[name]) {
            const c = src.clone();
            setConstant(c, 'aNote', n - 1);
            geos.push(c);
          }
        }
        const mesh = posedMesh(ctx, pose, material, merge(geos), mode, list);
        mesh.name = `action-${name}-${first}-${lod}`;
        g.add(mesh);
      }
      group.add(g);
      lods.push({ lod, g });
    }
    chunks.push({ centre, lods });
  }

  // ------------------------------------------------------------ fixed to the keyframe
  const bins = createBins({ chunk: 420 });
  const world = (nt) => T(nt.hammer.pivot[0], nt.hammer.pivot[1], nt.hammer.pivot[2], nt.hammer.yaw);
  for (const nt of notes) {
    const W = world(nt);
    const at = (x, y, z, rx = 0, rz = 0) => W.clone().multiply(T(x, y, z, 0, rx, rz));
    // hammershank flange: a fork round the centre pin
    bins.add('maple', rbox(7.2, 8, 14, 1.4, 2), at(0, -1.5, 5.6));
    for (const x of [-3.3, 3.3]) {
      bins.add('maple', rbox(1.6, 8, 8, 0.7, 1), at(x, -0.5, -2.2));
      bins.add('bush', cyl(1.9, 1.9, 0.5, 12), at(x * 1.27, 0, 0, 0, Math.PI / 2));
    }
    bins.add('nickel', cyl(0.75, 0.75, 9.4, 8), at(0, 0, 0, 0, Math.PI / 2));
    bins.add('brass', cyl(1.9, 1.9, 1.2, 12), at(0, 3.0, 8.5));
    bins.add('dark', new THREE.BoxGeometry(3.2, 0.5, 0.6), at(0, 3.6, 8.5));
    // drop screw over the repetition lever
    bins.add('brass', cyl(0.8, 0.8, 30, 8), at(0, -19, -6.5));
    bins.add('bush', cyl(1.8, 1.8, 2.4, 10), at(0, -34.5, -6.5));
    // regulating button over the jack's toe
    bins.add('nickel', cyl(0.7, 0.7, 14, 8), at(0, -76, 9));
    bins.add('maple', cyl(2.6, 2.6, 4, 12), at(0, -84, 9));
    bins.add('bush', cyl(2.7, 2.7, 1.2, 12), at(0, -86.6, 9));
    // wippen flange
    bins.add('beech', rbox(8, 9, 11, 1.5, 1), at(0, -101, 97));
    bins.add('nickel', cyl(0.8, 0.8, 9.6, 8), at(0, -100, 90, 0, Math.PI / 2));
    bins.add('brass', cyl(1.8, 1.8, 1.2, 12), at(0, -96, 99));
  }
  // rails: a bar under each row of flanges
  const rail = (key, dy, dz, w, h) => {
    const path = notes.map((nt) => {
      const m = world(nt);
      const p = new THREE.Vector3(0, dy, dz).applyMatrix4(m);
      return [p.x, p.y, p.z];
    });
    path.unshift([path[0][0] - 9, path[0][1], path[0][2]]);
    path.push([path[path.length - 1][0] + 9, path[path.length - 1][1], path[path.length - 1][2]]);
    // one piece per bar so frustum culling can work
    for (let i = 0; i < path.length - 1; i += 15) {
      bins.add(key, sweep(path.slice(i, i + 16), roundRect(w, h, 1.2, 0, 0, 2)));
    }
  };
  rail('maple', -10.4, 9, 11, 9.5);
  rail('maple', -67, 11, 9, 7);
  rail('beech', -110, 99, 13, 10);
  // action brackets between the sections
  for (const i of [0, 20, 40, 52, 70, 87]) {
    const nt = notes[i];
    const dx = i === 0 ? -9 : i === 87 ? 9 : 6.8;
    bins.add('bracket', bracketGeometry(), world(nt).multiply(T(dx, 0, 0)));
  }
  const fixed = {
    maple: M.get('hardwood', 'maple', { uAxis: [1, 0, 0] }),
    beech: M.get('hardwood', 'beech', { uAxis: [1, 0, 0] }),
    bush: M.get('redCloth'),
    nickel: M.get('steel', 'nickel'),
    brass: M.get('brass', 'polished'),
    dark: M.get('steel', 'dark'),
    bracket: M.get('steel', 'nickel', { roughness: 0.38 }),
  };
  bins.flush(group, (k) => fixed[k], { name: 'action-fixed' });

  function update(state) {
    const c = state.camera.position;
    for (const ch of chunks) {
      const d = Math.hypot(c.x - ch.centre.x, c.y - ch.centre.y, c.z - ch.centre.z);
      for (const l of ch.lods) {
        // the underside of the action is only ever glimpsed between the strings
        l.g.visible = d < 1400 && (ch.lods.length === 1 || (d < 330 ? l.lod === 0 : l.lod === 1));
      }
    }
  }
  return { group, update };
}
