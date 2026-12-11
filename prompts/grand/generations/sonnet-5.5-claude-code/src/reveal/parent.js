// A parent in the front row, filming. The phone's screen shows only their child: a second, small
// render of the child from where the phone is.
import { field, mesh, roundCone, ellipsoid, capsule } from './sdf.js';
import { geometryFrom, detail } from './child.js';
import { buildHead } from './body.js';
import { buildHair, buildCap } from './hair.js';
import { buildHandMesh, skinVertex } from './handmesh.js';
import { solveHand } from './handrig.js';
import { gridGeometry, updateSleeve, SLEEVE_ROWS, SLEEVE_COLS, CUFF_ROW } from './cloth.js';
import { add, sub, mul, mad, norm, len, dot } from './vec.js';
import { PARENT_SEAT } from './hall.js';

// everything below is in the sitter's own space: origin on the seat, facing -z
const PHONE = [-92, 792, -238];
const PHONE_TILT = [0.15, 0.1, 0]; // leans a little toward the face
const HAND_SCALE = 1.34;

export function createParent(ctx, surfaces, child) {
  const { THREE } = ctx;
  const film = ctx.quality !== 'live';
  const group = new THREE.Group();
  group.position.set(PARENT_SEAT.x, PARENT_SEAT.y, PARENT_SEAT.z);
  group.rotation.y = Math.PI / 2; // faces the stage (-X)
  const lin = (c) => new THREE.Color().setRGB(...c);
  const toSeatWorld = (l) => [PARENT_SEAT.x + l[2], PARENT_SEAT.y + l[1], PARENT_SEAT.z - l[0]];

  const coat = surfaces.cloth('parent-coat', { color: [0.2, 0.095, 0.022], roughness: 0.9, sheen: 1, sheenColor: [0.7, 0.44, 0.18], weave: 0.55, bumpH: 0.45, mottle: 0.22, rest: 'aRest', vertexPars: 'attribute vec3 aRest;', side: THREE.DoubleSide });
  const blouse = surfaces.cloth('parent-blouse', { color: [0.55, 0.5, 0.45], roughness: 0.7, sheen: 0.4, sheenColor: [0.8, 0.75, 0.7], weave: 1.6, bumpH: 0.1, mottle: 0.05, side: THREE.DoubleSide });

  // ---------------------------------------------------------------- body
  const torsoField = field([
    { prims: [ellipsoid([0, 95, 62], [170, 110, 138]), ellipsoid([0, 235, 55], [132, 130, 98]), ellipsoid([0, 375, 56], [160, 135, 106])], k: 70 },
    { prims: [roundCone([36, 505, 50], [168, 462, 56], 70, 55), roundCone([-36, 505, 50], [-168, 462, 56], 70, 55)], k: 50, join: 55 },
    { prims: [roundCone([90, 85, 40], [105, 75, -300], 82, 60), roundCone([-90, 85, 40], [-105, 75, -300], 82, 60)], k: 25, join: 40 },
    // the coat's turned collar
    { prims: [capsule([-52, 535, 62], [0, 548, 92], 19), capsule([52, 535, 62], [0, 548, 92], 19), capsule([-52, 535, 62], [-30, 500, -34], 17), capsule([52, 535, 62], [30, 500, -34], 17)], k: 12, join: 16 },
  ]);
  const torsoGeo = geometryFrom(THREE, mesh(torsoField, [-260, -20, -380], [260, 600, 215], film ? 4.5 : 9));
  torsoGeo.setAttribute('aRest', torsoGeo.attributes.position);
  group.add(new THREE.Mesh(torsoGeo, coat));

  const neckData = mesh(field([{ prims: [roundCone([0, 500, 38], [0, 640, 22], 52, 45)] }]), [-65, 440, -30], [65, 695, 100], 3);
  const nv = neckData.positions.length / 3;
  const skinC = [0.4, 0.22, 0.16];
  const nc = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) nc.set(skinC, v * 3);
  const neckGeo = geometryFrom(THREE, { ...neckData, colors: nc, gloss: new Float32Array(nv), thin: new Float32Array(nv) });
  group.add(new THREE.Mesh(neckGeo, surfaces.skin));

  // head: tipped a little up toward the screen
  const head = new THREE.Group();
  const HS = 1.14;
  head.position.set(0, 610, 22);
  head.rotation.set(0.16, -0.12, 0.03, 'YXZ');
  head.scale.setScalar(HS);
  group.add(head);
  const headData = buildHead({ voxel: detail(film).head });
  const headMesh = new THREE.Mesh(geometryFrom(THREE, headData), surfaces.skin);
  headMesh.userData.receiveShadow = false;
  head.add(headMesh);
  const cap = new THREE.Mesh(geometryFrom(THREE, buildCap(headData)), surfaces.scalp);
  cap.userData.castShadow = false;
  head.add(cap);
  const hairM = surfaces.hair({ color: [0.028, 0.012, 0.006], width: film ? 0.5 : 1.5, key: 'parent-hair' });
  const hair = new THREE.Mesh(buildHair(THREE, { count: film ? 11000 : 2500, seed: 'parent', steps: 16, length: 1.1, nape: 92, part: -22, wave: 2.2, cut: -22 }), hairM.material);
  hair.customDepthMaterial = hairM.depth;
  hair.frustumCulled = false;
  head.add(hair);
  const gold = ctx.materials.get('brass', 'polished');
  for (const s of [1, -1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.5, 1.3, 12, 32), gold);
    ring.position.set(s * 78, 38, 6);
    ring.rotation.y = Math.PI / 2;
    head.add(ring);
  }

  // ---------------------------------------------------------------- phone
  const phone = new THREE.Group();
  phone.position.set(...PHONE);
  phone.rotation.set(...PHONE_TILT);
  group.add(phone);
  const slab = (w, h, d, r) => {
    const s = new THREE.Shape();
    const x = w / 2, y = h / 2;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y);
    s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    s.lineTo(x, y - r);
    s.absarc(x - r, y - r, r, 0, Math.PI / 2);
    s.lineTo(-x + r, y);
    s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + r);
    s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2, bevelEnabled: true, bevelThickness: 1, bevelSize: 1, bevelSegments: 3, curveSegments: 10 });
    g.translate(0, 0, -(d - 2) / 2);
    return g;
  };
  const alu = new THREE.MeshPhysicalMaterial({ color: lin([0.16, 0.17, 0.2]), metalness: 1, roughness: 0.28 });
  phone.add(new THREE.Mesh(slab(79, 163, 8.6, 12), alu));
  const glass = new THREE.MeshPhysicalMaterial({ color: lin([0.002, 0.002, 0.003]), metalness: 0, roughness: 0.04, clearcoat: 1 });
  const front = new THREE.Mesh(slab(76, 160, 2.2, 11), glass);
  front.position.z = 4.0;
  phone.add(front);
  for (const [x, y] of [[22, 62], [22, 44], [4, 53]]) {
    const cam = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 3, 24), glass);
    cam.rotation.x = Math.PI / 2;
    cam.position.set(x, y, -5.6);
    phone.add(cam);
  }
  const SW = 70, SH = 152;
  const target = new THREE.WebGLRenderTarget(film ? 336 : 144, film ? 730 : 312, { type: THREE.HalfFloatType, samples: film ? 4 : 0 });
  const screenMat = new THREE.MeshBasicMaterial({ map: target.texture, color: lin([1.5, 1.5, 1.5]), fog: false });
  const screenGeo = new THREE.ShapeGeometry((() => {
    const s = new THREE.Shape();
    const x = SW / 2, y = SH / 2, r = 8;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y);
    s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    s.lineTo(x, y - r);
    s.absarc(x - r, y - r, r, 0, Math.PI / 2);
    s.lineTo(-x + r, y);
    s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + r);
    s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  })(), 12);
  {
    const p = screenGeo.attributes.position, uv = screenGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / SW + 0.5, p.getY(i) / SH + 0.5);
  }
  const screen = new THREE.Mesh(screenGeo, screenMat);
  screen.position.z = 6.4;
  screen.userData.castShadow = false;
  phone.add(screen);

  // ---------------------------------------------------------------- hands and arms
  phone.updateMatrix();
  const onPhone = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(phone.matrix).toArray();
  for (const m of [1, -1]) {
    // m = +1: right hand, holding the right-hand edge; fingers behind, thumb in front
    const wrist = onPhone(m * 112, -130, 0);
    const fwd = norm([-m * 0.66, 0.72, -0.22]);
    const up = norm([m * 0.86, 0.45, 0.24]);
    const tips = [
      onPhone(m * 44, -42, 7), // thumb along the edge, clear of the picture
      onPhone(m * 8, -6, -14),
      onPhone(m * 2, -29, -15),
      onPhone(m * 5, -52, -15),
      onPhone(m * 16, -72, -16),
    ];
    // solve in hand-sized units about the wrist
    const local = (p) => add(wrist, mul(sub(p, wrist), 1 / HAND_SCALE));
    const forearm = norm([-m * 0.22, 0.86, -0.46]);
    const solved = solveHand({ wrist, fwd, up, forearm }, m, tips.map(local));
    const data = buildHandMesh(m, { voxel: detail(film).hand });
    const n = data.positions.length / 3;
    const positions = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const w = skinVertex(data, v, solved.bones);
      positions.set(add(wrist, mul(sub(w, wrist), HAND_SCALE)), v * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
    geo.setAttribute('aGloss', new THREE.BufferAttribute(data.gloss, 1));
    geo.setAttribute('aThin', new THREE.BufferAttribute(data.thin, 1));
    geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
    geo.computeVertexNormals();
    group.add(new THREE.Mesh(geo, surfaces.skin));
    // sleeve: shoulder, elbow by two-bone reach, wrist
    const S = [m * 182, 462, 54];
    const W = mad(wrist, forearm, -8);
    const L1 = 292, L2 = 268;
    const d = sub(W, S);
    const D = Math.min(len(d), L1 + L2 - 1);
    const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D);
    const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const axis = norm(d);
    let pole = norm([m * 0.62, -0.78, -0.1]);
    pole = norm(mad(pole, axis, -dot(pole, axis)));
    const elbow = mad(mad(S, axis, a), pole, h);
    const sleeve = gridGeometry(THREE, SLEEVE_ROWS, SLEEVE_COLS, { splitRow: CUFF_ROW });
    updateSleeve(sleeve, mad(S, [1, 0, 0], -m * 26), elbow, W, [0, 0, 1], m, 1.34);
    group.add(new THREE.Mesh(sleeve, [coat, blouse]));
  }
  group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });

  // ---------------------------------------------------------------- the picture on the screen
  const stage = new THREE.Scene();
  stage.background = lin([0.034, 0.007, 0.012]); // the curtain behind her, out of the light
  const copies = [];
  child.group.traverse((o) => {
    if (!o.isMesh || o.userData.shadowOnly) return;
    let c;
    if (o.isSkinnedMesh) {
      c = new THREE.SkinnedMesh(o.geometry, o.material);
      c.bind(o.skeleton, new THREE.Matrix4());
    } else c = new THREE.Mesh(o.geometry, o.material);
    c.matrixAutoUpdate = false;
    c.frustumCulled = false;
    stage.add(c);
    copies.push([o, c]);
  });
  const lamp = (color, intensity, at) => {
    const l = new THREE.PointLight(color, intensity, 0, 0);
    stage.add(l);
    return [l, at];
  };
  const lamps = [
    lamp(0xffc488, 1.7, [1300, 900, 700]),
    lamp(0xb4c0f0, 0.4, [-700, 800, 900]),
    lamp(0xffe6d4, 1.6, [2300, 400, 700]),
  ];
  stage.add(new THREE.AmbientLight(0x8a7a74, 0.45));
  const camera = new THREE.PerspectiveCamera(20, SW / SH, 100, 20000);
  let shown = -1;

  /**
   * Redraw the screen for a film frame. `pose()` must leave the child posed for that frame.
   * origin: the floating origin; tau: piano time of the frame.
   */
  function drawScreen(frameIndex, origin, tau, body) {
    shown = frameIndex;
    const r = ctx.renderer;
    child.group.updateWorldMatrix(true, true);
    for (const [from, to] of copies) {
      to.matrix.copy(from.matrixWorld);
      to.matrixWorldNeedsUpdate = true;
    }
    // a held phone is never quite still
    const sway = [Math.sin(tau * 1.7) * 7 + Math.sin(tau * 4.3) * 2.5, Math.sin(tau * 2.3 + 1) * 6 + Math.sin(tau * 5.1) * 2, 0];
    const at = toSeatWorld(add(PHONE, [0, 55, -12]));
    const look = [
      body.head.o[0] * 0.6 + body.pelvis.o[0] * 0.4 + sway[2],
      body.head.o[1] * 0.55 + body.pelvis.o[1] * 0.45 - 30 + sway[1],
      body.head.o[2] * 0.6 + body.pelvis.o[2] * 0.4 + sway[0],
    ];
    const dist = len(sub(look, at));
    camera.fov = (2 * Math.atan(430 / dist) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    camera.position.set(at[0] - origin[0], at[1] - origin[1], at[2] - origin[2]);
    camera.lookAt(look[0] - origin[0], look[1] - origin[1], look[2] - origin[2]);
    camera.updateMatrixWorld(true);
    for (const [l, p] of lamps) l.position.set(p[0] - origin[0], p[1] - origin[1], p[2] - origin[2]);
    const keep = { target: r.getRenderTarget(), auto: r.autoClear, shadows: r.shadowMap.needsUpdate };
    r.shadowMap.needsUpdate = false;
    r.autoClear = true;
    r.setRenderTarget(target);
    r.clear();
    r.render(stage, camera);
    r.setRenderTarget(keep.target);
    r.autoClear = keep.auto;
    r.shadowMap.needsUpdate = keep.shadows;
  }

  const screenOn = (on) => screenMat.color.setScalar(on ? 1.5 : 0);

  return { group, drawScreen, screenOn, shownFrame: () => shown, phoneWorld: toSeatWorld(PHONE) };
}
