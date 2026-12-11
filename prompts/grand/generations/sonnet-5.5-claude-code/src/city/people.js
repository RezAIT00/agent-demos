// The citizens: smooth lofted bodies (1.75 units tall), eight kinds of dress, three levels of
// detail, posed by a small skeleton in the vertex shader. Every time-driven term has a whole
// number of cycles in one pass of the film's loop, so the last frame meets the first.
import { NOISE_GLSL } from '../render/glsl.js';
import { BLAST_GLSL } from './fx.js';

export const POSE = {
  idle: 0, walk: 1, rope: 2, crouch: 3, sit: 4, sing: 5, lookUp: 6, cheer: 7, lamp: 8, porter: 9, lean: 10, flail: 11, wave: 12,
  balance: 13, crouchPole: 14, grip: 15, brace: 16,
};

// The poses of the people on the wires, once: the shader is written from these numbers and the
// balance poles are placed by them (riderHands), so a pole always lies in its owner's hands.
// arm = [pitch, turn, roll, elbow]; turn and roll are mirrored for the left arm.
const RIDER = {
  balance: { armL: [-0.15, 0, 0.5, -1.1], armR: [-0.15, 0, 0.5, -1.1], torso: 0.1, head: 0.22 },
  crouchPole: { armL: [-0.9, 0.2, 0, -1.2], armR: [-0.9, 0.2, 0, -1.2], torso: 0.5, head: -0.55, hip: [-1.2, -0.95], knee: [2.1, 1.75] },
  grip: { armL: [-0.9, 0.2, 0.1, -1.2], armR: [-0.95, -0.2, 0, -0.2], torso: 1.1, head: -0.95, hip: [-1.55, -1.2], knee: [2.4, 2.25] },
};
/** Height of a foot below the standing root for a hip and knee angle (thigh 0.42, shin 0.51). */
const footY = (hip, knee) => 0.93 - 0.42 * Math.cos(hip) - 0.51 * Math.cos(hip + knee);
/** Legs of the tightrope walk at stride phase w: one foot before the other, knees soft. */
const ropeLegs = (w) => {
  const s = Math.sin(w), c = Math.cos(w);
  return { hip: [-0.12 - 0.34 * s, -0.12 + 0.34 * s], knee: [0.34 + 0.55 * Math.max(c, 0), 0.34 + 0.55 * Math.max(-c, 0)] };
};
function riderPose(id, w) {
  const key = id === POSE.crouchPole ? 'crouchPole' : id === POSE.grip ? 'grip' : 'balance';
  const P = RIDER[key];
  const legs = P.hip ? P : ropeLegs(w);
  return { ...P, rootY: -Math.min(footY(legs.hip[0], legs.knee[0]), footY(legs.hip[1], legs.knee[1])) };
}
const rotX = (a, v) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], c * v[1] - s * v[2], s * v[1] + c * v[2]]; };
const rotY = (a, v) => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; };
const rotZ = (a, v) => { const c = Math.cos(a), s = Math.sin(a); return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]]; };
const turnAbout = (p, o, pitch, turn, roll) => {
  const v = rotY(turn, rotZ(roll, rotX(pitch, [p[0] - o[0], p[1] - o[1], p[2] - o[2]])));
  return [v[0] + o[0], v[1] + o[1], v[2] + o[2]];
};
/** The hand at the end of one arm, in the figure's frame. side -1 left, 1 right. */
export function handAt(side, arm, torso = 0, rootY = 0) {
  let p = [side * 0.246, 0.82, 0.004];
  p = turnAbout(p, [side * 0.22, 1.11, 0], arm[3], 0, 0);
  p = turnAbout(p, [side * 0.2, 1.4, 0], arm[0], side * arm[1], side * arm[2]);
  p = turnAbout(p, [0, 1.02, 0], torso, 0, 0);
  p[1] += rootY;
  return p;
}
/**
 * Where the two hands are, in the figure's own frame, for a rider blending pose a into pose b by k
 * at stride phase w: [left, right].
 */
export function riderHands(a, b, k, w) {
  const A = riderPose(a, w), B = riderPose(b, w);
  const mix = (x, y) => x + (y - x) * k;
  const torso = mix(A.torso, B.torso);
  const rootY = mix(A.rootY, B.rootY);
  return [-1, 1].map((side) => {
    const key = side < 0 ? 'armL' : 'armR';
    return handAt(side, A[key].map((x, i) => mix(x, B[key][i])), torso, rootY);
  });
}
export const FLAG = { hat: 1, scarf: 2, bag: 4, pole: 8, staff: 16, sack: 32, folder: 64, lamps: 128, rider: 256 };
export const STRIDE = 1.3;

// parts (colour) and groups (optional pieces)
const SKIN = 0, COAT = 1, LEGS = 2, SHOE = 3, HAIR = 4, HAT = 5, ACCENT = 6, DARK = 7, WOOD = 8, LEATHER = 9, WHITE = 10, GLOW = 11, LIP = 12;
const G_HAT = 1, G_SCARF = 2, G_BAG = 3, G_POLE = 4, G_STAFF = 5, G_SACK = 6, G_FOLDER = 7, G_LAMPS = 8;

export const VARIANTS = [
  { name: 'jacket', hem: 0.8, hair: 'short', hat: 'cap' },
  { name: 'longcoat', hem: 0.52, hair: 'short', hat: 'fedora' },
  { name: 'longskirt', female: true, hem: 0.82, skirt: 0.2, hair: 'bun', hat: 'straw' },
  { name: 'dress', female: true, hem: 0.9, skirt: 0.5, hair: 'bob', hat: 'kerchief' },
  { name: 'child', child: true, hem: 0.82, hair: 'short', hat: 'beanie' },
  { name: 'porter', hem: 0.92, hair: 'short', hat: 'cap', vest: true },
  { name: 'sweater', hem: 0.9, hair: 'long', hat: 'beanie' },
  { name: 'guild', hem: 0.5, hair: 'short', hat: 'tall', buttons: true },
];

function body(THREE) {
  const pos = [];
  const nrm = [];
  const rig = [];
  const idx = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();

  /** verts: [{p:[x,y,z], bone, blend}], tris: index triples, centres: per-vertex inside point. */
  function emit(verts, tris, centres, part, group) {
    let sign = 0;
    for (let t = 0; t < tris.length; t += 3) {
      A.fromArray(verts[tris[t]].p);
      B.fromArray(verts[tris[t + 1]].p).sub(A);
      C.fromArray(verts[tris[t + 2]].p).sub(A);
      N.crossVectors(B, C);
      const c = centres[tris[t]];
      sign += N.x * (A.x - c[0]) + N.y * (A.y - c[1]) + N.z * (A.z - c[2]);
    }
    if (sign < 0) for (let t = 0; t < tris.length; t += 3) [tris[t + 1], tris[t + 2]] = [tris[t + 2], tris[t + 1]];
    const normals = verts.map(() => new THREE.Vector3());
    for (let t = 0; t < tris.length; t += 3) {
      A.fromArray(verts[tris[t]].p);
      B.fromArray(verts[tris[t + 1]].p).sub(A);
      C.fromArray(verts[tris[t + 2]].p).sub(A);
      N.crossVectors(B, C);
      for (let k = 0; k < 3; k++) normals[tris[t + k]].add(N);
    }
    const base = pos.length / 3;
    verts.forEach((v, i) => {
      pos.push(...v.p);
      const n = normals[i];
      if (n.lengthSq() < 1e-16) n.set(0, 1, 0);
      n.normalize();
      nrm.push(n.x, n.y, n.z);
      rig.push(v.bone, v.blend ?? 0, part + 16 * group);
    });
    for (const t of tris) idx.push(base + t);
  }

  /**
   * A tube through rings {c:[x,y,z], a, b, bone, blend} with `seg` sides. a is the half width
   * along `u`, b along `v`.
   */
  function loft(rings, seg, part, { group = 0, u = [1, 0, 0], v = [0, 0, 1], capA = true, capB = true, shape = null } = {}) {
    const verts = [];
    const centres = [];
    const tris = [];
    for (const ring of rings) {
      for (let j = 0; j < seg; j++) {
        const th = (j / seg) * Math.PI * 2;
        const cs = Math.cos(th), sn = Math.sin(th);
        let p = [
          ring.c[0] + u[0] * ring.a * cs + v[0] * ring.b * sn,
          ring.c[1] + u[1] * ring.a * cs + v[1] * ring.b * sn,
          ring.c[2] + u[2] * ring.a * cs + v[2] * ring.b * sn,
        ];
        if (shape) p = shape(p);
        verts.push({ p, bone: ring.bone, blend: ring.blend });
        centres.push(ring.c);
      }
    }
    for (let i = 0; i + 1 < rings.length; i++) {
      for (let j = 0; j < seg; j++) {
        const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
        tris.push(a, b, d, a, d, c);
      }
    }
    // consistent winding between wall and caps: caps are checked against the tube's inside
    const caps = [];
    if (capA) caps.push([0, rings[1]]);
    if (capB) caps.push([rings.length - 1, rings[rings.length - 2]]);
    emit(verts, tris, centres, part, group);
    for (const [i, inner] of caps) {
      const ring = rings[i];
      if (ring.a < 1e-3) continue;
      const cv = [{ p: ring.c.slice(), bone: ring.bone, blend: ring.blend }];
      const cc = [inner.c];
      const ct = [];
      for (let j = 0; j < seg; j++) {
        cv.push(verts[i * seg + j]);
        cc.push(inner.c);
      }
      for (let j = 0; j < seg; j++) ct.push(0, 1 + j, 1 + ((j + 1) % seg));
      emit(cv, ct, cc, part, group);
    }
  }

  /** Ellipsoid, optionally deformed. */
  function ball(c, r, ws, hs, part, bone, { group = 0, blend = 0, shape = null } = {}) {
    const rings = [];
    for (let i = 0; i <= hs; i++) {
      const phi = 0.1 + (i / hs) * (Math.PI - 0.2);
      const s = Math.sin(phi);
      rings.push({ c: [c[0], c[1] - r[1] * Math.cos(phi), c[2]], a: r[0] * s, b: r[2] * s, bone, blend });
    }
    loft(rings, ws, part, { group, shape });
  }

  /** Thin rod between two points. */
  function rod(a, b, r, seg, part, bone, { group = 0, r2 = r } = {}) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    u.cross(d).normalize();
    const v = new THREE.Vector3().crossVectors(d, u);
    loft([{ c: a, a: r, b: r, bone }, { c: b, a: r2, b: r2, bone }], seg, part, { group, u: u.toArray(), v: v.toArray() });
  }

  function geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('aRig', new THREE.Float32BufferAttribute(rig, 3));
    g.setIndex(idx);
    return g;
  }
  return { loft, ball, rod, geometry };
}

/** poleLamps: little lanterns under the ends of a balance pole (shown where FLAG.lamps is set). */
export function buildHuman(THREE, vi, lod, { poleLamps = false } = {}) {
  const V = VARIANTS[vi];
  const g = body(THREE);
  const { loft, ball, rod } = g;
  const seg = [18, 9, 5][lod];
  const fem = V.female;
  const ring = (y, a, b, bone, blend = 0, cz = 0, cx = 0) => ({ c: [cx, y, cz], a, b, bone, blend });
  if (lod === 3) {
    // a few pixels high: a coat, two legs, a head and what little else shows
    const open = { capA: false, capB: false };
    loft([ring(0.86, 0.17, 0.12, 0), ring(1.4, 0.2, 0.12, 1), ring(1.5, 0.06, 0.06, 1)], 5, V.vest ? WHITE : COAT, open);
    for (const [s, thigh] of [[-1, 7], [1, 9]]) loft([ring(0.92, 0.085, 0.09, thigh, 0.3, 0, s * 0.09), ring(0.0, 0.055, 0.075, thigh, 0, 0, s * 0.09)], 3, V.skirt ? SKIN : LEGS, open);
    if (V.skirt) loft([ring(1.0, 0.14, 0.11, 11, 1), ring(V.skirt, 0.25, 0.22, 11, 0.1)], 5, LEGS, open);
    for (const [s, up] of [[-1, 3], [1, 5]]) loft([ring(1.42, 0.06, 0.065, up, 0.3, 0, s * 0.21), ring(0.82, 0.035, 0.04, up, 0, 0, s * 0.25)], 3, COAT, open);
    loft([ring(1.51, 0.05, 0.05, 2), ring(1.64, 0.12, 0.12, 2)], 4, SKIN, open);
    loft([ring(1.64, 0.125, 0.13, 2), ring(1.77, 0.05, 0.05, 2)], 4, HAIR, { capA: false });
    rod([-2.1, 1.17, 0.43], [2.1, 1.17, 0.43], 0.03, 3, WOOD, 12, { group: G_POLE });
    rod([0.22, 0.9, 0.34], [0.22, 3.55, 0.34], 0.03, 3, WOOD, 13, { group: G_STAFF });
    loft([ring(3.52, 0.01, 0.01, 13), ring(3.62, 0.08, 0.08, 13), ring(3.74, 0.01, 0.01, 13)], 4, GLOW, { group: G_STAFF, capA: false, capB: false });
    if (poleLamps) for (const s of [-1, 1]) loft([ring(0.82, 0.02, 0.02, 12, 0, 0.43, s * 2.1), ring(0.97, 0.15, 0.15, 12, 0, 0.43, s * 2.1), ring(1.12, 0.02, 0.02, 12, 0, 0.43, s * 2.1)], 4, GLOW, { group: G_LAMPS, capA: false, capB: false });
    return g.geometry();
  }

  // ---- torso
  const sh = fem ? 0.158 : 0.188;
  const waist = fem ? 0.108 : 0.128;
  const hip = fem ? 0.158 : 0.145;
  const torso = lod === 2
    ? [ring(0.88, hip, 0.1, 0, 0), ring(1.16, waist + 0.012, 0.1, 1, 0.4), ring(1.4, sh, 0.11, 1), ring(1.49, 0.062, 0.058, 1)]
    : [
        ring(0.88, hip, 0.105, 0), ring(0.97, hip - 0.01, 0.1, 0), ring(1.06, waist, 0.09, 1, 0.5, 0.004),
        ring(1.16, waist + 0.016, 0.103, 1, 0, 0.012), ring(1.27, sh - 0.022, fem ? 0.128 : 0.12, 1, 0, fem ? 0.022 : 0.014),
        ring(1.355, sh, 0.113, 1, 0, 0.008), ring(1.42, sh - 0.002, 0.096, 1, 0, -0.004), ring(1.46, sh * 0.72, 0.08, 1, 0, -0.006),
        ring(1.487, 0.075, 0.064, 1), ring(1.505, 0.056, 0.052, 1),
      ];
  loft(torso, seg, V.vest ? WHITE : COAT);
  if (V.vest && lod < 2) loft([ring(0.99, waist + 0.016, 0.108, 0), ring(1.15, waist + 0.025, 0.114, 1, 0, 0.01), ring(1.34, sh * 0.88, 0.125, 1, 0, 0.008)], seg, COAT, { capA: false, capB: false });

  // ---- coat hem and skirt (swing with the thighs)
  if (V.hem < 0.9) {
    loft([ring(1.03, waist + 0.012, 0.102, 11, 1), ring(0.9, hip + 0.012, 0.118, 11, 0.7), ring(V.hem, hip + 0.03, 0.135, 11, 0.25)], seg, COAT, { capA: false, capB: false });
  }
  if (V.skirt) {
    const wave = (p) => {
      const k = Math.max(0, (0.92 - p[1]) / 0.45);
      const th = Math.atan2(p[2], p[0]);
      const f = 1 + 0.09 * k * Math.sin(th * 9);
      return [p[0] * f, p[1], p[2] * f];
    };
    loft([ring(1.0, waist + 0.016, 0.105, 11, 1), ring(0.86, hip + 0.025, 0.13, 11, 0.75), ring((V.skirt + 0.86) / 2, hip + 0.06, 0.17, 11, 0.35), ring(V.skirt, hip + 0.095, 0.205, 11, 0.05)], lod === 0 ? 36 : seg, LEGS, { capA: false, capB: false, shape: lod === 0 ? wave : null });
  }
  if (lod < 2) {
    // belt
    loft([ring(1.045, waist + 0.014, 0.104, 0), ring(1.085, waist + 0.012, 0.103, 1, 0.5)], seg, ACCENT, { capA: false, capB: false });
  }

  // ---- legs and shoes
  for (const [s, thigh, shin] of [[-1, 7, 8], [1, 9, 10]]) {
    const x = s * 0.09;
    const bare = V.skirt ? SKIN : LEGS;
    const ls = [10, 7, 4][lod];
    if (lod === 2) {
      loft([ring(0.93, 0.075, 0.08, thigh, 0.4, 0, x), ring(0.51, 0.054, 0.056, thigh, 0, 0, x)], ls, bare, {});
      loft([ring(0.52, 0.054, 0.056, shin, 0.3, 0, x), ring(0.0, 0.042, 0.07, shin, 0, 0.025, x)], ls, bare, {});
      continue;
    }
    loft([
      ring(0.95, 0.072, 0.082, thigh, 0.7, 0, x), ring(0.86, 0.08, 0.086, thigh, 0.15, 0, x), ring(0.7, 0.066, 0.07, thigh, 0, 0.004, x),
      ring(0.56, 0.052, 0.056, thigh, 0, 0.008, x), ring(0.505, 0.05, 0.054, thigh, 0, 0.012, x),
    ], ls, bare, { capB: false });
    loft([
      ring(0.51, 0.05, 0.054, shin, 0.5, 0.012, x), ring(0.45, 0.05, 0.054, shin, 0, 0.004, x), ring(0.35, 0.052, 0.058, shin, 0, -0.008, x),
      ring(0.2, 0.038, 0.042, shin, 0, 0, x), ring(0.09, 0.036, 0.04, shin, 0, 0, x),
    ], ls, bare, { capA: false });
    // shoe: lofted from heel to toe
    const zr = (z, a, b, y) => ({ c: [x, y, z], a, b, bone: shin, blend: 0 });
    loft(
      lod === 0
        ? [zr(-0.065, 0.025, 0.028, 0.045), zr(-0.045, 0.046, 0.05, 0.052), zr(0.01, 0.05, 0.056, 0.056), zr(0.075, 0.052, 0.04, 0.042), zr(0.135, 0.048, 0.031, 0.034), zr(0.175, 0.026, 0.019, 0.026)]
        : [zr(-0.06, 0.044, 0.048, 0.05), zr(0.04, 0.052, 0.052, 0.052), zr(0.17, 0.034, 0.024, 0.028)],
      lod === 0 ? 12 : 6, SHOE, { u: [1, 0, 0], v: [0, 1, 0] },
    );
  }

  // ---- arms and hands
  const armX = sh + 0.022;
  for (const [s, up, fore] of [[-1, 3, 4], [1, 5, 6]]) {
    const x = s * armX;
    const as = [10, 6, 4][lod];
    if (lod === 2) {
      loft([ring(1.43, 0.052, 0.055, up, 0.4, 0, x), ring(1.11, 0.038, 0.04, up, 0, 0, x * 1.1)], as, V.vest ? WHITE : COAT);
      loft([ring(1.12, 0.038, 0.04, fore, 0.3, 0, x * 1.1), ring(0.76, 0.028, 0.032, fore, 0, 0, x * 1.17)], as, V.vest ? SKIN : COAT);
      continue;
    }
    ball([s * (sh - 0.002), 1.405, -0.004], [0.062, 0.062, 0.062], as, lod === 0 ? 8 : 4, V.vest ? WHITE : COAT, up, { blend: 0.6 });
    loft([
      ring(1.42, 0.05, 0.056, up, 0.25, 0, x), ring(1.3, 0.048, 0.05, up, 0, 0, x * 1.03), ring(1.18, 0.041, 0.043, up, 0, 0, x * 1.08),
      ring(1.105, 0.04, 0.041, up, 0, 0, x * 1.1),
    ], as, V.vest ? WHITE : COAT, { capB: false });
    loft([
      ring(1.11, 0.04, 0.041, fore, 0.5, 0, x * 1.1), ring(1.05, 0.039, 0.04, fore, 0, 0, x * 1.11), ring(0.95, 0.033, 0.035, fore, 0, 0, x * 1.14),
      ring(0.875, 0.031, 0.033, fore, 0, 0, x * 1.16),
    ], as, V.vest ? SKIN : COAT, { capA: false });
    const hx = x * 1.17;
    if (lod === 0) {
      loft([ring(0.885, 0.034, 0.036, fore, 0, 0, hx), ring(0.862, 0.035, 0.037, fore, 0, 0, hx)], 10, WHITE, { capA: false, capB: false });
      loft([ring(0.875, 0.02, 0.024, fore, 0, 0.002, hx), ring(0.835, 0.019, 0.036, fore, 0, 0.004, hx), ring(0.795, 0.017, 0.037, fore, 0, 0.004, hx), ring(0.775, 0.012, 0.03, fore, 0, 0.004, hx)], 8, SKIN);
      for (let f = 0; f < 4; f++) {
        const z = -0.025 + f * 0.017;
        const len = [0.05, 0.062, 0.064, 0.05][f];
        rod([hx, 0.785, z], [hx - s * 0.006, 0.785 - len * 0.6, z + 0.004], 0.0095, 5, SKIN, fore);
        rod([hx - s * 0.006, 0.787 - len * 0.6, z + 0.004], [hx - s * 0.018, 0.785 - len, z + 0.006], 0.0088, 5, SKIN, fore, { r2: 0.006 });
      }
      rod([hx - s * 0.008, 0.85, 0.028], [hx - s * 0.02, 0.8, 0.058], 0.012, 6, SKIN, fore, { r2: 0.008 });
    } else {
      ball([hx, 0.82, 0.004], [0.024, 0.058, 0.036], 6, 4, SKIN, fore);
    }
  }

  // ---- neck, head, face
  const headY = V.child ? 1.635 : 1.628;
  const hr = V.child ? [0.108, 0.125, 0.118] : [0.093, 0.118, 0.106];
  if (lod < 2) loft([ring(1.47, 0.056, 0.056, 1), ring(1.52, 0.047, 0.05, 2, 0.6, 0.004), ring(1.575, 0.046, 0.05, 2, 0.1, 0.01)], lod ? 6 : 12, SKIN, { capA: false, capB: false });
  const jaw = (p) => {
    const dy = (p[1] - headY) / hr[1];
    if (dy < 0) {
      const k = -dy;
      return [p[0] * (1 - 0.3 * k * k), p[1], p[2] > 0 ? p[2] + 0.012 * k * (1 - k) * 4 * Math.max(0, 1 - Math.abs(p[0]) / 0.07) : p[2] * (1 - 0.18 * k)];
    }
    return p;
  };
  ball([0, headY, 0.006], hr, [20, 10, 6][lod], [16, 7, 4][lod], SKIN, 2, { shape: jaw });
  if (lod === 0) {
    const z = hr[2];
    loft([ring(headY + 0.022, 0.008, 0.006, 2, 0, z - 0.004), ring(headY - 0.012, 0.012, 0.012, 2, 0, z + 0.008), ring(headY - 0.03, 0.018, 0.014, 2, 0, z + 0.006), ring(headY - 0.038, 0.008, 0.008, 2, 0, z - 0.004)], 8, SKIN);
    for (const s of [-1, 1]) {
      ball([s * 0.032, headY + 0.008, z - 0.003], [0.0125, 0.008, 0.007], 8, 5, WHITE, 2);
      ball([s * 0.032, headY + 0.008, z + 0.0035], [0.0062, 0.0062, 0.004], 8, 5, DARK, 2);
      rod([s * 0.016, headY + 0.029, z + 0.004], [s * 0.052, headY + 0.031, z - 0.006], 0.0044, 5, HAIR, 2);
      ball([s * hr[0] * 0.99, headY - 0.004, -0.004], [0.011, 0.027, 0.018], 8, 6, SKIN, 2);
    }
    ball([0, headY - 0.056, z + 0.002], [0.025, 0.0065, 0.009], 10, 5, LIP, 2);
  }

  // ---- hair: a shell round the skull, tucked inside the head where the face shows
  {
    const r = [hr[0] * 1.085, hr[1] * 1.075, hr[2] * 1.1];
    const low = V.hair === 'short' ? headY - 0.035 : headY - 0.085;
    const clip = (p) => {
      const front = p[2] > 0.035;
      const hairline = front ? headY + 0.067 - Math.min(0.05, p[0] * p[0] * 4) : p[2] > -0.015 ? headY + 0.005 : low;
      if (p[1] >= hairline) return p;
      return [p[0] * 0.8, Math.max(p[1], hairline - 0.012), (p[2] - 0.006) * 0.8 + 0.006];
    };
    ball([0, headY + 0.006, -0.002], r, [20, 10, 6][lod], [14, 7, 4][lod], HAIR, 2, { shape: clip });
    if (lod < 2) {
      if (V.hair === 'bun') ball([0, headY + 0.045, -0.112], [0.048, 0.045, 0.042], lod ? 7 : 12, lod ? 5 : 9, HAIR, 2);
      if (V.hair === 'bob') loft([ring(headY + 0.02, 0.108, 0.1, 2, 0, -0.022), ring(headY - 0.06, 0.112, 0.092, 2, 0, -0.032), ring(headY - 0.095, 0.09, 0.07, 2, 0, -0.032)], lod ? 8 : 16, HAIR, { capA: false });
      if (V.hair === 'long') loft([ring(headY + 0.02, 0.104, 0.095, 2, 0, -0.025), ring(1.52, 0.1, 0.075, 2, 0.4, -0.055), ring(1.37, 0.1, 0.035, 1, 0, -0.1), ring(1.27, 0.05, 0.015, 1, 0, -0.115)], lod ? 8 : 16, HAIR, {});
    }
  }

  // ---- hats (optional)
  if (lod < 2) {
    const hs = lod ? 8 : 18;
    const top = headY + hr[1];
    const o = { group: G_HAT };
    if (V.hat === 'cap') {
      loft([ring(top - 0.055, 0.104, 0.12, 2, 0, -0.002), ring(top - 0.005, 0.108, 0.128, 2, 0, 0.004), ring(top + 0.022, 0.07, 0.085, 2, 0, 0.006), ring(top + 0.03, 0.01, 0.012, 2, 0, 0.006)], hs, HAT, { ...o, capA: false });
      loft([ring(top - 0.052, 0.075, 0.05, 2, 0, 0.115), ring(top - 0.04, 0.07, 0.045, 2, 0, 0.11)], hs, HAT, o);
    } else if (V.hat === 'fedora') {
      loft([ring(top - 0.062, 0.175, 0.185, 2), ring(top - 0.048, 0.17, 0.18, 2)], hs, HAT, o);
      loft([ring(top - 0.05, 0.106, 0.118, 2), ring(top + 0.02, 0.096, 0.108, 2), ring(top + 0.062, 0.082, 0.09, 2), ring(top + 0.05, 0.03, 0.05, 2)], hs, HAT, { ...o, capA: false });
      loft([ring(top - 0.046, 0.109, 0.121, 2), ring(top - 0.015, 0.105, 0.117, 2)], hs, ACCENT, { ...o, capA: false, capB: false });
    } else if (V.hat === 'straw') {
      loft([ring(top - 0.06, 0.215, 0.215, 2, 0, -0.01), ring(top - 0.043, 0.2, 0.2, 2, 0, -0.01)], hs, HAT, o);
      loft([ring(top - 0.046, 0.108, 0.118, 2), ring(top + 0.02, 0.09, 0.1, 2), ring(top + 0.036, 0.045, 0.05, 2)], hs, HAT, { ...o, capA: false });
      loft([ring(top - 0.042, 0.111, 0.121, 2), ring(top - 0.018, 0.106, 0.116, 2)], hs, ACCENT, { ...o, capA: false, capB: false });
    } else if (V.hat === 'kerchief') {
      const clip = (p) => (p[1] < headY + (p[2] > 0.02 ? 0.075 : -0.04) ? [p[0] * 0.75, p[1], p[2] * 0.75] : p);
      ball([0, headY + 0.012, -0.006], [hr[0] * 1.17, hr[1] * 1.14, hr[2] * 1.18], hs, lod ? 6 : 12, HAT, 2, { ...o, shape: clip });
      loft([ring(headY - 0.04, 0.045, 0.03, 2, 0, -0.115), ring(headY - 0.13, 0.008, 0.006, 2, 0, -0.14)], 6, HAT, o);
    } else if (V.hat === 'beanie') {
      loft([ring(top - 0.075, 0.109, 0.126, 2), ring(top - 0.045, 0.113, 0.13, 2), ring(top + 0.015, 0.088, 0.102, 2), ring(top + 0.05, 0.03, 0.034, 2)], hs, HAT, { ...o, capA: false });
      ball([0, top + 0.062, 0], [0.03, 0.03, 0.03], 8, 6, ACCENT, 2, o);
    } else if (V.hat === 'tall') {
      loft([ring(top - 0.055, 0.15, 0.165, 2), ring(top - 0.04, 0.148, 0.162, 2)], hs, DARK, o);
      loft([ring(top - 0.045, 0.1, 0.112, 2), ring(top + 0.13, 0.108, 0.12, 2)], hs, DARK, { ...o, capA: false });
      loft([ring(top - 0.035, 0.103, 0.115, 2), ring(top + 0.0, 0.104, 0.116, 2)], hs, ACCENT, { ...o, capA: false, capB: false });
    }
  }

  // ---- scarf, bag, buttons (optional dressing)
  if (lod < 2) {
    const o = { group: G_SCARF };
    loft([ring(1.462, 0.078, 0.07, 1, 0, 0.006), ring(1.49, 0.084, 0.082, 1, 0, 0.012), ring(1.525, 0.062, 0.064, 1, 0, 0.008)], lod ? 7 : 16, ACCENT, { ...o, capA: false, capB: false });
    loft([ring(1.47, 0.034, 0.012, 1, 0, 0.09, 0.04), ring(1.3, 0.04, 0.012, 1, 0, 0.142, 0.055), ring(1.14, 0.045, 0.01, 1, 0, 0.125, 0.06)], 6, ACCENT, o);
    const bag = { group: G_BAG };
    ball([hip + 0.075, 0.9, 0.02], [0.045, 0.11, 0.12], lod ? 6 : 14, lod ? 4 : 10, LEATHER, 0, bag);
    rod([-sh * 0.55, 1.45, 0.05], [0.02, 1.27, 0.137], 0.012, 4, LEATHER, 1, bag);
    rod([0.02, 1.27, 0.137], [hip + 0.07, 0.99, 0.05], 0.012, 4, LEATHER, 1, bag);
    rod([-sh * 0.55, 1.45, -0.05], [hip + 0.07, 0.99, -0.03], 0.012, 4, LEATHER, 1, bag);
  }
  if (lod === 0) {
    for (let i = 0; i < 4; i++) {
      const y = 1.34 - i * 0.075;
      ball([0.014, y, i < 2 ? 0.133 : 0.115], [0.0085, 0.0085, 0.006], 6, 4, V.buttons ? HAT : ACCENT, 1);
      if (V.buttons) ball([-0.05, y, i < 2 ? 0.128 : 0.11], [0.01, 0.01, 0.007], 6, 4, HAT, 1);
    }
    for (const s of [-1, 1]) {
      // collar points and pocket flaps
      loft([ring(1.485, 0.03, 0.008, 1, 0, 0.066, s * 0.034), ring(1.42, 0.012, 0.006, 1, 0, 0.108, s * 0.062)], 6, V.vest ? WHITE : COAT);
      if (!V.skirt) ball([s * 0.07, 0.99, 0.101], [0.035, 0.012, 0.006], 8, 4, V.vest ? LEGS : COAT, 0);
    }
  }

  // ---- things carried (optional)
  const ps = [8, 5, 3][lod];
  rod([-2.1, 1.17, 0.43], [2.1, 1.17, 0.43], 0.022, ps, WOOD, 12, { group: G_POLE });
  for (const s of [-1, 1]) ball([s * 2.12, 1.17, 0.43], [0.06, 0.06, 0.06], ps + 2, 4, ACCENT, 12, { group: G_POLE });
  if (poleLamps) {
    for (const s of [-1, 1]) {
      rod([s * 2.1, 1.17, 0.43], [s * 2.1, 1.08, 0.43], 0.008, 3, DARK, 12, { group: G_LAMPS });
      ball([s * 2.1, 0.94, 0.43], [0.13, 0.15, 0.13], [10, 7, 5][lod], [7, 5, 3][lod], GLOW, 12, { group: G_LAMPS });
    }
  }
  rod([armX * 1.16, 0.9, 0.34], [armX * 1.16, 3.55, 0.34], 0.022, ps, WOOD, 13, { group: G_STAFF });
  ball([armX * 1.16, 3.62, 0.34], [0.055, 0.095, 0.055], ps + 2, 5, GLOW, 13, { group: G_STAFF });
  if (lod < 2) {
    const lumpy = (p) => {
      const k = 1 + 0.12 * Math.sin(p[0] * 38) * Math.sin(p[1] * 31) + 0.08 * Math.sin(p[2] * 47);
      return [p[0] * k, p[1], -0.2 + (p[2] + 0.2) * k];
    };
    ball([0, 1.3, -0.235], [0.19, 0.25, 0.15], lod ? 8 : 18, lod ? 6 : 14, LEATHER, 1, { group: G_SACK, shape: lumpy });
    rod([-0.12, 1.45, -0.1], [-0.12, 1.2, 0.12], 0.012, 4, WOOD, 1, { group: G_SACK });
    rod([0.12, 1.45, -0.1], [0.12, 1.2, 0.12], 0.012, 4, WOOD, 1, { group: G_SACK });
    loft([ring(1.1, 0.12, 0.006, 1, 0, 0.3), ring(1.27, 0.12, 0.006, 1, 0, 0.34)], 4, WHITE, { group: G_FOLDER });
  }
  return g.geometry();
}

// ---------------------------------------------------------------- shader
const armGLSL = (key) => {
  const f = (x) => x.toFixed(3);
  const { armL: l, armR: r } = RIDER[key];
  return `P.shL = vec3(${f(l[0])}, ${f(-l[1])}, ${f(-l[2])}); P.shR = vec3(${f(r[0])}, ${f(r[1])}, ${f(r[2])}); P.elbow = vec2(${f(l[3])}, ${f(r[3])});`;
};
const PARS = /* glsl */ `
#ifndef GRAND_CITIZEN
#define GRAND_CITIZEN
attribute vec3 aRig;
attribute vec3 aCoat;
attribute vec3 aPants;
attribute vec3 aAccent;
attribute vec3 aSkin;
attribute vec3 aHair;
attribute vec4 aAnim; // pose a + 32 * pose b, blend, phase, note
attribute vec4 aMove; // half walk length, trips per loop, start, flags
uniform float uTau;
uniform float uLoop;
uniform float uLookUp;
uniform vec4 uNote[23];
${BLAST_GLSL}
varying vec3 vCol;
varying vec3 vMat;
varying vec3 vRest;

float cOsc(float hz) { return 6.28318530718 * floor(hz * uLoop + 0.5) / uLoop * uTau; }
mat3 cRotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 cRotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 cRotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

struct CPose {
	vec3 shL; vec3 shR; vec3 hipL; vec3 hipR; // pitch (x), turn (y), roll (z)
	vec2 elbow; vec2 knee; vec3 torso; vec3 head; float rootY;
};

float cFoot(float h, float k) { return 0.93 - 0.42 * cos(h) - 0.51 * cos(h + k); }

CPose cPose(int id, float seed, float w) {
	CPose P;
	P.shL = vec3(0.02, 0.0, -0.09); P.shR = vec3(0.02, 0.0, 0.09);
	P.hipL = vec3(0.0, 0.0, -0.015); P.hipR = vec3(0.0, 0.0, 0.015);
	P.elbow = vec2(-0.2); P.knee = vec2(0.04);
	P.torso = vec3(0.02, 0.0, 0.0); P.head = vec3(0.0); P.rootY = 0.0;
	float g = fract(seed * 13.71);
	float br = sin(cOsc(0.24) + seed * 41.0);
	if (id == 0) {
		P.torso.z = 0.025 * br;
		P.torso.y = 0.12 * sin(cOsc(0.11) + seed * 9.0);
		P.head.y = 0.55 * sin(cOsc(0.14) + seed * 23.0);
		P.head.x = -0.05 + 0.1 * sin(cOsc(0.19) + seed * 5.0);
		if (g < 0.3) { P.shR.x = -0.45 + 0.18 * sin(cOsc(0.8) + seed * 11.0); P.elbow.y = -1.25 + 0.35 * sin(cOsc(1.2) + seed * 7.0); }
		else if (g < 0.45) { P.shL = vec3(0.28, 0.0, -0.05); P.shR = vec3(0.28, 0.0, 0.05); P.elbow = vec2(-0.55); }
		else if (g < 0.55) { P.shL.z = -0.55; P.shR.z = 0.55; P.elbow = vec2(-1.9); }
	} else if (id == 1 || id == 8 || id == 9) {
		float s = sin(w), c = cos(w);
		P.hipL.x = -0.5 * s; P.hipR.x = 0.5 * s;
		P.knee = vec2(0.08 + 0.95 * max(c, 0.0), 0.08 + 0.95 * max(-c, 0.0));
		P.shL.x = 0.4 * s; P.shR.x = -0.4 * s;
		P.elbow = vec2(-0.3 - 0.3 * max(-s, 0.0), -0.3 - 0.3 * max(s, 0.0));
		P.torso = vec3(0.07, 0.1 * s, 0.025 * c);
		P.head.y = -0.08 * s + 0.2 * sin(cOsc(0.12) + seed * 19.0);
		P.rootY = 0.04 * abs(c) - 0.03;
		if (id == 8) { P.shR = vec3(-2.4, 0.0, 0.03); P.elbow.y = -0.2; P.head.x = -0.45; }
		if (id == 9) { P.torso.x = 0.36; P.head.x = -0.25; P.shL.x = -0.22; P.shR.x = -0.22; P.elbow = vec2(-1.85); }
	} else if (id == 2) {
		float s = sin(w), c = cos(w);
		P.hipL = vec3(-0.3 * s, 0.0, 0.075); P.hipR = vec3(0.3 * s, 0.0, -0.075);
		P.knee = vec2(0.18 + 0.5 * max(c, 0.0), 0.18 + 0.5 * max(-c, 0.0));
		P.shL = vec3(-0.55, 0.0, -0.55); P.shR = vec3(-0.55, 0.0, 0.55); P.elbow = vec2(-1.1);
		P.torso = vec3(0.09, 0.0, 0.075 * sin(cOsc(0.55) + seed * 6.28));
		P.head = vec3(0.2, 0.15 * br, -P.torso.z);
		P.rootY = -0.045;
	} else if (id == 3) {
		P.hipL = vec3(-1.25, 0.0, -0.13); P.hipR = vec3(-1.05, 0.0, 0.13);
		P.knee = vec2(2.15, 1.9); P.rootY = -0.45;
		P.torso = vec3(0.52, 0.0, 0.05 * sin(cOsc(2.5) + seed * 20.0));
		P.shL = vec3(-0.75, 0.0, -0.5); P.shR = vec3(-0.75, 0.0, 0.5); P.elbow = vec2(-0.9);
		P.head = vec3(-0.5, 0.25 * br, 0.0);
	} else if (id == 4) {
		float k = 0.35 * sin(cOsc(0.7) + seed * 31.0);
		P.hipL.x = -1.52; P.hipR.x = -1.52; P.knee = vec2(1.45 + k, 1.45 - k); P.rootY = -0.42;
		P.shL.x = -0.28; P.shR.x = -0.28; P.elbow = vec2(-0.75);
		P.head.y = 0.5 * sin(cOsc(0.16) + seed * 17.0);
	} else if (id == 5) {
		P.shL = vec3(-0.32, 0.0, -0.1); P.shR = vec3(-0.32, 0.0, 0.1); P.elbow = vec2(-1.4);
		P.torso.z = 0.045 * sin(cOsc(0.8) + seed * 1.3);
		P.head.x = -0.14 + 0.06 * sin(cOsc(1.6) + seed * 2.0);
	} else if (id == 6) {
		P.head = vec3(-0.78, 0.25 * sin(cOsc(0.1) + seed * 29.0), 0.0); P.torso.x = -0.09;
		if (g < 0.4) { P.shR = vec3(-1.55, 0.0, 0.4); P.elbow.y = -2.05; }
		else if (g < 0.55) { P.shR = vec3(-2.45, 0.0, 0.15); P.elbow.y = -0.15; }
	} else if (id == 7) {
		float a = 0.3 * sin(cOsc(2.1) + seed * 9.0);
		P.shL = vec3(-0.1, 0.0, -2.55 + a); P.shR = vec3(-0.1, 0.0, 2.55 + a); P.elbow = vec2(-0.45);
		P.head.x = -0.4; P.rootY = 0.05 * abs(sin(cOsc(1.05) + seed * 4.0));
	} else if (id == 10) {
		P.torso.x = 0.42; P.shL.x = -1.05; P.shR.x = -1.05; P.elbow = vec2(-0.95);
		P.head = vec3(-0.25, 0.6 * sin(cOsc(0.13) + seed * 37.0), 0.0);
		P.hipR.x = -0.12; P.knee.y = 0.3;
	} else if (id == 11) {
		float a = sin(cOsc(2.6) + seed * 9.0), b = sin(cOsc(1.9) + seed * 5.0);
		P.shL = vec3(-0.35 + 0.5 * a, 0.0, -1.85 - 0.3 * b); P.shR = vec3(-0.35 - 0.5 * a, 0.0, 1.85 + 0.3 * a);
		P.elbow = vec2(-0.55);
		P.hipL = vec3(-0.75 + 0.35 * b, 0.0, -0.3); P.hipR = vec3(-0.2 - 0.35 * b, 0.0, 0.3);
		P.knee = vec2(1.15, 0.7); P.torso.x = -0.22; P.head.x = -0.3;
	} else if (id == 13) {
		// a tightrope walker: one foot before the other on the wire, knees soft, arms out to the pole
		float s = sin(w), c = cos(w);
		P.hipL = vec3(-0.12 - 0.34 * s, 0.0, 0.08); P.hipR = vec3(-0.12 + 0.34 * s, 0.0, -0.08);
		P.knee = vec2(0.34 + 0.55 * max(c, 0.0), 0.34 + 0.55 * max(-c, 0.0));
		${armGLSL('balance')}
		P.torso = vec3(${RIDER.balance.torso.toFixed(3)}, 0.0, 0.06 * sin(cOsc(0.55) + seed * 6.28));
		P.head = vec3(${RIDER.balance.head.toFixed(3)}, 0.18 * br, -P.torso.z);
		P.rootY = -min(cFoot(P.hipL.x, P.knee.x), cFoot(P.hipR.x, P.knee.y));
	} else if (id == 14 || id == 15) {
		// crouched on the wire: gripping the pole (14), or with one hand down on the wire (15)
		if (id == 14) {
			P.hipL = vec3(${RIDER.crouchPole.hip[0].toFixed(3)}, 0.0, 0.07); P.hipR = vec3(${RIDER.crouchPole.hip[1].toFixed(3)}, 0.0, -0.07);
			P.knee = vec2(${RIDER.crouchPole.knee[0].toFixed(3)}, ${RIDER.crouchPole.knee[1].toFixed(3)});
			${armGLSL('crouchPole')}
			P.torso = vec3(${RIDER.crouchPole.torso.toFixed(3)}, 0.0, 0.05 * sin(cOsc(2.5) + seed * 20.0));
			P.head = vec3(${RIDER.crouchPole.head.toFixed(3)}, 0.25 * br, 0.0);
		} else {
			P.hipL = vec3(${RIDER.grip.hip[0].toFixed(3)}, 0.0, 0.07); P.hipR = vec3(${RIDER.grip.hip[1].toFixed(3)}, 0.0, -0.07);
			P.knee = vec2(${RIDER.grip.knee[0].toFixed(3)}, ${RIDER.grip.knee[1].toFixed(3)});
			${armGLSL('grip')}
			P.torso = vec3(${RIDER.grip.torso.toFixed(3)}, 0.0, 0.0);
			P.head = vec3(${RIDER.grip.head.toFixed(3)}, 0.3 * br, 0.0);
		}
		P.rootY = -min(cFoot(P.hipL.x, P.knee.x), cFoot(P.hipR.x, P.knee.y));
	} else if (id == 16) {
		// braced against the shaking: feet apart, knees bent, arms out
		P.hipL = vec3(-0.42, 0.0, -0.15); P.hipR = vec3(-0.12, 0.0, 0.15);
		P.knee = vec2(0.78, 0.5);
		P.shL = vec3(-0.75, 0.0, -0.8 - 0.4 * g); P.shR = vec3(-0.75, 0.0, 0.8 + 0.4 * fract(g * 7.0));
		P.elbow = vec2(-1.0, -1.0);
		P.torso = vec3(0.18, 0.0, 0.04 * sin(cOsc(3.0) + seed * 13.0));
		P.head = vec3(-0.35, 0.0, 0.0);
		P.rootY = -min(cFoot(P.hipL.x, P.knee.x), cFoot(P.hipR.x, P.knee.y));
	} else {
		P.shR = vec3(-0.15, 0.0, 2.35 + 0.4 * sin(cOsc(2.4) + seed * 12.0)); P.elbow.y = -0.8;
		P.head.x = -0.35; P.torso.z = -0.06;
	}
	return P;
}

CPose cMix(CPose a, CPose b, float k) {
	a.shL = mix(a.shL, b.shL, k); a.shR = mix(a.shR, b.shR, k);
	a.hipL = mix(a.hipL, b.hipL, k); a.hipR = mix(a.hipR, b.hipR, k);
	a.elbow = mix(a.elbow, b.elbow, k); a.knee = mix(a.knee, b.knee, k);
	a.torso = mix(a.torso, b.torso, k); a.head = mix(a.head, b.head, k);
	a.rootY = mix(a.rootY, b.rootY, k);
	return a;
}

void cJoint(inout vec3 p, inout vec3 n, vec3 pivot, vec3 ang, float keep) {
	mat3 R = cRotY(ang.y) * cRotZ(ang.z) * cRotX(ang.x);
	p = mix(pivot + R * (p - pivot), p, keep);
	n = normalize(mix(R * n, n, keep));
}

void citizenRig(inout vec3 p, inout vec3 n) {
	int bone = int(aRig.x + 0.5);
	float keep = aRig.y;
	float code = floor(aRig.z + 0.5);
	int group = int(floor(code / 16.0));
	int flags = int(aMove.w + 0.5);
	if (group > 0 && (flags & (1 << (group - 1))) == 0) { p = vec3(0.0, 0.9, 0.0); return; }

	float half_ = aMove.x;
	float trip = 0.0, turn = 0.0, offset = 0.0;
	float walk = aAnim.z;
	float seed = fract(aMove.z * 13.17 + 0.37);
	if (half_ > 0.0) {
		trip = fract(uTau * aMove.y / uLoop + aMove.z);
		float tri = trip < 0.5 ? trip * 2.0 : 2.0 - trip * 2.0;
		offset = (tri - 0.5) * 2.0 * half_;
		turn = 3.14159265 * (smoothstep(0.47, 0.53, trip) + smoothstep(0.97, 1.03, trip) + smoothstep(0.97, 1.03, trip + 1.0) - 1.0);
		walk = 6.28318530718 * (trip * 4.0 * half_ / ${STRIDE.toFixed(3)}) + aAnim.z;
	}
	int pa = int(mod(aAnim.x + 0.5, 32.0));
	int pb = int(floor((aAnim.x + 0.5) / 32.0));
	CPose P = cPose(pa, seed, walk);
	if (aAnim.y > 0.001) P = cMix(P, cPose(pb, seed, walk), aAnim.y);

	// heads turn up to listen: pedal held, or this crowd's own note sounding
	float note = aAnim.w;
	float react = 0.0;
	if (note > 0.5) {
		int k = int(note + 0.5);
		react = uNote[k / 4][k - (k / 4) * 4];
	}
	float calm = (pa == 0 || pa == 1 || pa == 10 || pa == 4 || pa == 12) ? 1.0 : 0.0;
	float up = max(uLookUp * (0.55 + 0.45 * fract(seed * 7.3)), react) * calm;
	P.head.x = mix(P.head.x, -0.72, up);
	P.head.y *= 1.0 - up;
	if (react > 0.0 && pa == 0 && fract(seed * 5.7) > 0.45) {
		float side = fract(seed * 9.1) > 0.5 ? 1.0 : 0.0;
		P.shR = mix(P.shR, vec3(-0.1, 0.0, 2.5), react);
		P.shL = mix(P.shL, vec3(-0.1, 0.0, -2.5), react * side);
		P.elbow.y = mix(P.elbow.y, -0.4, react);
	}

	// the crescendo: as the shock arrives they turn to it and brace (those on the wires are posed
	// by their own code, which holds their poles)
	float bodyTurn = 0.0, hop = 0.0;
#ifdef USE_INSTANCING
	if ((flags & 256) == 0) {
		vec4 hit = blastHit(instanceMatrix[3].xz);
		if (hit.x > 0.001) {
			float k = min(1.0, hit.x * 1.35);
			vec2 to = hit.zw - instanceMatrix[3].xz;
			float yaw = atan(instanceMatrix[2].x, instanceMatrix[2].z);
			float turn_ = mod(atan(to.x, to.y) - yaw + 3.14159265, 6.28318531) - 3.14159265;
			bool seated = pa == 4;
			bodyTurn = seated ? 0.0 : turn_ * k * (0.95 - 0.35 * fract(seed * 3.1));
			if (!seated && pa != 5) P = cMix(P, cPose(16, seed, walk), k);
			P.head.y = mix(P.head.y, clamp(turn_ - bodyTurn, -1.25, 1.25), k);
			P.head.x = mix(P.head.x, -0.5, k);
			hop = hit.y < 0.45 ? 0.32 * hit.x * sin(hit.y / 0.45 * 3.14159265) * fract(seed * 7.7) : 0.0;
		}
	}
#endif

	float sh = 0.2;
	if (bone == 3 || bone == 4) {
		if (bone == 4) cJoint(p, n, vec3(-sh * 1.1, 1.11, 0.0), vec3(P.elbow.x, 0.0, 0.0), keep);
		cJoint(p, n, vec3(-sh, 1.40, 0.0), P.shL, bone == 3 ? keep : 0.0);
	} else if (bone == 5 || bone == 6) {
		if (bone == 6) cJoint(p, n, vec3(sh * 1.1, 1.11, 0.0), vec3(P.elbow.y, 0.0, 0.0), keep);
		cJoint(p, n, vec3(sh, 1.40, 0.0), P.shR, bone == 5 ? keep : 0.0);
	} else if (bone == 2) {
		cJoint(p, n, vec3(0.0, 1.52, 0.0), P.head, keep);
	} else if (bone == 7 || bone == 8) {
		if (bone == 8) cJoint(p, n, vec3(-0.09, 0.51, 0.01), vec3(P.knee.x, 0.0, 0.0), keep);
		cJoint(p, n, vec3(-0.09, 0.93, 0.0), P.hipL, bone == 7 ? keep : 0.0);
	} else if (bone == 9 || bone == 10) {
		if (bone == 10) cJoint(p, n, vec3(0.09, 0.51, 0.01), vec3(P.knee.y, 0.0, 0.0), keep);
		cJoint(p, n, vec3(0.09, 0.93, 0.0), P.hipR, bone == 9 ? keep : 0.0);
	} else if (bone == 11) {
		// cloth follows whichever thigh is further forward on its side
		float lead = p.x < 0.0 ? P.hipL.x : P.hipR.x;
		float mean = 0.5 * (P.hipL.x + P.hipR.x);
		float swing = mix(mean, lead, clamp(abs(p.x) * 8.0, 0.0, 0.7));
		cJoint(p, n, vec3(0.0, 0.98, 0.0), vec3(swing * 0.85, 0.0, 0.0), keep);
	}
	if ((bone >= 1 && bone <= 6) || bone >= 12) {
		cJoint(p, n, vec3(0.0, 1.02, 0.0), P.torso, bone == 1 ? keep : 0.0);
	}
	p.y += P.rootY + hop;
	if (bodyTurn != 0.0) {
		mat3 B = cRotY(bodyTurn);
		p = B * p;
		n = B * n;
	}
	if (half_ > 0.0) {
		mat3 T = cRotY(turn);
		p = T * p;
		n = T * n;
		p.z += offset;
	}
}
#endif
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vCol;
varying vec3 vMat;
varying vec3 vRest;
${NOISE_GLSL}
`;

const FRAG = /* glsl */ `
{
	float part = floor(vMat.x + 0.5);
	vec3 base = vCol;
	float rough = 0.78;
	float cloth = (part == 1.0 || part == 2.0 || part == 5.0 || part == 6.0 || part == 10.0) ? 1.0 : 0.0;
	float foot = length(fwidth(vRest));
	vec3 hN = vec3(0.0);
	if (cloth > 0.5) {
		float fineFade = clamp(1.4 - foot * 140.0, 0.0, 1.0);
		float weave = gNoise(vRest * 130.0 + vMat.y * 50.0) * fineFade;
		float soft = gNoise(vRest * vec3(14.0, 8.0, 14.0) + vMat.y * 91.0);
		base *= 1.0 + 0.16 * weave + 0.14 * soft;
		// folds, hanging mostly downwards
		vec4 f = gNoiseD(vRest * vec3(23.0, 7.0, 23.0) + vMat.y * 17.0);
		hN = f.yzw * vec3(23.0, 7.0, 23.0) * 0.013 * clamp(1.5 - foot * 25.0, 0.0, 1.0);
		rough = 0.9;
		// woven patterns on some coats and skirts, so that no two are the same painted figure
		float style = fract(vMat.y * 7.31);
		if ((part == 1.0 || part == 5.0) && style < 0.46) {
			float near_ = clamp(1.5 - foot * 70.0, 0.0, 1.0);
			float down = smoothstep(-0.35, 0.35, sin((vRest.x + vRest.z * 0.6) * 90.0));
			float across = smoothstep(-0.35, 0.35, sin(vRest.y * 90.0));
			float pattern = style < 0.18 ? down : style < 0.32 ? 0.5 * (down + across) : across;
			base *= 1.0 + 0.42 * (pattern - 0.5) * near_;
		}
		// shade gathers low down, as it does on real figures under high lamps
		base *= 0.8 + 0.28 * smoothstep(0.1, 1.5, vRest.y);
	} else if (part == 0.0) {
		float m = gNoise(vRest * 55.0 + vMat.y * 31.0) * clamp(1.4 - foot * 55.0, 0.0, 1.0);
		base *= vec3(1.0 + 0.07 * m, 1.0, 1.0 - 0.02 * m);
		rough = 0.5;
		totalEmissiveRadiance += base * vec3(0.03, 0.01, 0.006);
	} else if (part == 4.0) {
		float s = gNoise(vec3(vRest.x * 260.0, vRest.y * 28.0, vRest.z * 260.0)) * clamp(1.4 - foot * 200.0, 0.0, 1.0);
		base *= 1.0 + 0.7 * s;
		rough = 0.46 + 0.2 * s;
	} else if (part == 3.0 || part == 9.0) {
		base *= 1.0 + 0.25 * gNoise(vRest * 40.0);
		rough = part == 3.0 ? 0.34 : 0.55;
	} else if (part == 7.0) {
		rough = 0.18;
	} else if (part == 11.0) {
		totalEmissiveRadiance += vec3(9.0, 4.2, 1.1);
	}
	if (cloth > 0.5) {
		vec3 g = mat3(viewMatrix) * hN;
		g -= normal * dot(g, normal);
		normal = normalize(normal - g);
	}
	// a little light caught in the nap of cloth and hair at grazing angles
	float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
	base *= 1.0 + 0.55 * rim * cloth;
	diffuseColor.rgb = base;
	roughnessFactor = rough;
	metalnessFactor = 0.0;
}
`;

const VERT_VARS = /* glsl */ `
{
	float code = floor(aRig.z + 0.5);
	float part = mod(code, 16.0);
	vRest = position;
	float seed = fract(aMove.z * 13.17 + 0.37);
	vMat = vec3(part, seed, 0.0);
	vec3 c = aCoat;
	if (part == 0.0) c = aSkin;
	else if (part == 2.0) c = aPants;
	else if (part == 3.0) c = mix(vec3(0.03, 0.018, 0.012), aPants * 0.25, step(0.6, seed));
	else if (part == 4.0) c = aHair;
	else if (part == 5.0) c = mix(aPants, aAccent * 0.65, step(0.45, fract(seed * 3.0)));
	else if (part == 6.0) c = aAccent;
	else if (part == 7.0) c = vec3(0.012, 0.008, 0.008);
	else if (part == 8.0) c = vec3(0.26, 0.14, 0.055);
	else if (part == 9.0) c = mix(vec3(0.17, 0.085, 0.03), vec3(0.32, 0.23, 0.12), step(0.5, seed));
	else if (part == 10.0) c = vec3(0.72, 0.68, 0.6);
	else if (part == 12.0) c = aSkin * vec3(0.8, 0.45, 0.45);
	vCol = c;
}
`;

export function citizenSpec(uniforms) {
  return {
    key: 'city-citizen',
    uniforms,
    pars: PARS,
    normal: 'vec3 cp = position; vec3 cn = objectNormal; citizenRig(cp, cn); objectNormal = cn;',
    position: `vec3 cp2 = transformed; vec3 cn2 = vec3(0.0, 1.0, 0.0); citizenRig(cp2, cn2); transformed = cp2;\n${VERT_VARS}`,
    fragmentPars: FRAG_PARS,
    fragment: FRAG,
  };
}

// ---------------------------------------------------------------- looks
const CLOTHES = ['#b52a2f', '#1f5fa8', '#e0a020', '#2f7d4a', '#6a3a8c', '#d96b2b', '#127f86', '#c94f7c', '#e8ddc4', '#27324d', '#7a1f3d', '#4d6b2a', '#8a5a34', '#394048', '#d8c05a', '#3d8fb0', '#a8323a'];
const TROUSERS = ['#27324d', '#394048', '#5a3b2a', '#23304a', '#6b5636', '#2c2a2e', '#7a6a50', '#1f4a52', '#5a2733'];
const ACCENTS = ['#e8443a', '#f0b323', '#14a39a', '#f2e8cf', '#8a3fb0', '#e66a2c', '#2f7dd6', '#d94c86', '#6fae3d'];
const SKINS = ['#f1c9a8', '#e0ac84', '#c68b62', '#a5694a', '#7d4a30', '#58321f'];
const HAIRS = ['#1a120d', '#33210f', '#59371a', '#8c5a26', '#c9a15c', '#6d2a12', '#8d8a86', '#d6d2cc'];

const tmp = new Map();
const lin = (THREE, hex) => {
  let c = tmp.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    tmp.set(hex, c);
  }
  return [c.r, c.g, c.b];
};

/** Random colours for one citizen: { aCoat, aPants, aAccent, aSkin, aHair }. */
export function look(THREE, r, variant) {
  const V = VARIANTS[variant];
  if (V.name === 'guild') {
    return {
      aCoat: lin(THREE, '#223d78'), aPants: lin(THREE, '#1d2233'), aAccent: lin(THREE, '#e8b23a'),
      aSkin: lin(THREE, SKINS[1]), aHair: lin(THREE, HAIRS[2]),
    };
  }
  const pick = (a) => a[Math.floor(r() * a.length)];
  return {
    aCoat: lin(THREE, pick(CLOTHES)),
    aPants: lin(THREE, V.skirt ? pick(CLOTHES) : pick(TROUSERS)),
    aAccent: lin(THREE, pick(ACCENTS)),
    aSkin: lin(THREE, pick(SKINS)),
    aHair: lin(THREE, pick(HAIRS)),
  };
}

export const CITIZEN_ATTRS = { aCoat: 3, aPants: 3, aAccent: 3, aSkin: 3, aHair: 3, aAnim: 4, aMove: 4 };

/** Random optional dressing as flag bits. */
export function dressing(r, variant) {
  const V = VARIANTS[variant];
  let f = 0;
  if (V.name === 'guild' || r() < 0.55) f |= FLAG.hat;
  if (r() < 0.3) f |= FLAG.scarf;
  if (r() < 0.2 && !V.child) f |= FLAG.bag;
  return f;
}
