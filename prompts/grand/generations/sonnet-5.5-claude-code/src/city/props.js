// The kit of small things: lanterns that sway, posts, trees, gardens, barrels and crates,
// telescopes, benches, railings, washing lines, dogs, dust. Other parts of the city ask for them
// here; each kind is then drawn instanced with levels of detail.
import { builder, mat, lodField } from './util.js';
import { BLAST_GLSL } from './fx.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const LANTERN_HUES = ['#ffa62e', '#ffa62e', '#ffc93c', '#ff4a1f', '#ff5c8a', '#2fd6c4', '#ffe3b0', '#6fe070', '#a77bff'];
const SUN = [0.8, 0.56, 0.3]; // where the stage lights are

export function createProps(ctx, shared) {
  const { THREE, materials: M, lights } = ctx;
  const r = ctx.rng('city-props');
  const pick = (a) => a[Math.floor(r() * a.length)];
  const live = ctx.quality === 'live';
  const loop = shared.loop;

  const lists = new Map();
  const list = (kind) => {
    let l = lists.get(kind);
    if (!l) lists.set(kind, (l = []));
    return l;
  };
  const place = (kind, x, y, z, { yaw = r() * 6.283, scale = 1, rx = 0, rz = 0, color = null, height = 1, radius = 1.5, sy = scale } = {}) => {
    list(kind).push({
      x, y: y + height / 2, z, r: radius * scale,
      matrix: mat(THREE, x, y, z, yaw, rx, rz, scale, sy, scale),
      colors: color ? { c: color } : {},
    });
  };
  const wires = builder(THREE); // static rope and wire
  const color = (hex) => new THREE.Color(hex);

  // ---------------------------------------------------------------- the public kit
  function lantern(x, y, z, { hue = pick(LANTERN_HUES), scale = 0.85 + r() * 0.35, glow = 0, radius = 9 } = {}) {
    list('lantern').push({ x, y, z, r: 0.8, matrix: mat(THREE, x, y, z, r() * 6.28, 0, 0, scale), colors: { c: color(hue) } });
    if (glow > 0) lights.addGlow({ position: [x, y - 0.45, z], color: hue, intensity: glow, radius });
  }
  function post(x, y, z, yaw, { hue, glow = 1.3 } = {}) {
    place('post', x, y, z, { yaw, height: 3.4, radius: 2 });
    lantern(x + Math.sin(yaw) * 0.55, y + 3.28, z + Math.cos(yaw) * 0.55, { hue, glow });
  }
  /** A sagging cord of small lanterns from a to b. */
  function garland(a, b, n, { sag = 0.9, scale = 0.55, glow = 0.7 } = {}) {
    let prev = a;
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
      wires.rod('cord', prev, p, 0.025, 3);
      prev = p;
    }
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
      lantern(p[0], p[1], p[2], { scale: scale * (0.85 + r() * 0.3), glow: i === (n >> 1) ? glow : 0, radius: 8 });
    }
  }
  const washing = [];
  /** A washing line from a to b with clothes pegged on it. */
  function laundry(a, b) {
    let prev = a;
    const sag = 0.5;
    for (let i = 1; i <= 4; i++) {
      const u = i / 4;
      const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
      wires.rod('cord', prev, p, 0.022, 3);
      prev = p;
    }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    for (let d = 0.6; d < len - 0.6; ) {
      const w = 0.55 + r() * 0.9;
      const u = (d + w / 2) / len;
      const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
      washing.push({ m: mat(THREE, p[0], p[1] - 0.02, p[2], yaw + (r() - 0.5) * 0.15, 0, 0, w, 0.6 + r() * 1.2, 1), color: color(pick(['#f2ead8', '#d4343c', '#1f6fb5', '#e9a21c', '#2f8a56', '#8c3fb0', '#f08aa8', '#f2ead8', '#2aa6a0'])), phase: r() * 6.28 });
      d += w + 0.15 + r() * 0.3;
    }
  }
  const LEAVES = {
    tree: ['#3d6e30', '#4f7a2c', '#2f5c32', '#6d7a28', '#a8641f', '#456b34'],
    blossom: ['#a84668', '#bd6a86', '#c9a0a8', '#9c3c5c'],
    poplar: ['#5c7c2e', '#a98a22', '#44682c', '#8a7a26'],
    pine: ['#1f4a30', '#2a5236', '#1c3f34'],
  };
  const tree = (x, y, z, scale = 0.8 + r() * 0.6) => {
    const roll = r();
    const kind = roll < 0.55 ? 'tree' : roll < 0.65 ? 'blossom' : roll < 0.83 ? 'poplar' : 'pine';
    const c = color(pick(LEAVES[kind]));
    c.offsetHSL((r() - 0.5) * 0.05, (r() - 0.5) * 0.15, (r() - 0.5) * 0.08);
    // never taller than the round tree at the same scale: the strings are close above
    place(kind, x, y, z, { scale, sy: scale * (0.78 + r() * 0.22), height: 6, radius: 3.8, color: c });
  };
  const dogs = [];
  function dog(x, y, z, { yaw = r() * 6.28, halfLen = 0, speed = 1.2 } = {}) {
    const scale = 0.8 + r() * 0.45;
    let half = 0, trips = 0;
    if (halfLen) {
      half = Math.max(1, Math.round(halfLen / scale / 0.2)) * 0.2;
      trips = Math.max(1, Math.round((speed * loop) / (4 * half * scale)));
    }
    dogs.push({
      x, y: y + 0.5, z, r: 1 + half * scale,
      matrix: mat(THREE, x, y, z, yaw, 0, 0, scale),
      colors: { c: color(pick(['#8a5326', '#d8b072', '#2a2220', '#f0e6d4', '#a8432a', '#6b6460', '#c9822f'])) },
      attr: { aDog: [half, trips, r(), r() * 6.28] },
    });
  }

  // ---------------------------------------------------------------- shapes
  function lanternShape(lod) {
    const profile = [];
    const n = lod ? 5 : 12;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI;
      const rib = lod ? 1 : 1 + 0.035 * Math.abs(Math.sin(i * Math.PI * 0.5));
      profile.push(new THREE.Vector2(Math.max(0.1, Math.cos(a) * 0.33 * rib), Math.sin(a) * 0.38 - 0.45));
    }
    return new THREE.LatheGeometry(profile, lod ? 6 : 12);
  }
  function lanternFittings() {
    const b = builder(THREE);
    b.cyl('k', 0, -0.055, 0, 0.13, 0.13, 0.08, 10);
    b.cyl('k', 0, -0.85, 0, 0.12, 0.12, 0.07, 10);
    b.cyl('k', 0, 0.0, 0, 0.012, 0.012, 0.12, 4);
    b.cyl('k', 0, -1.02, 0, 0.055, 0.025, 0.26, 6, 0, 0, 0, true);
    return b.geometry('k');
  }
  function postShape(lod) {
    const b = builder(THREE);
    b.cyl('k', 0, 1.7, 0, 0.09, 0.06, 3.4, lod ? 4 : 8);
    b.rod('k', [0, 3.36, 0], [0, 3.32, 0.62], 0.035, 4);
    if (!lod) {
      b.cyl('k', 0, 0.14, 0, 0.17, 0.13, 0.28, 10);
      b.add('k', new THREE.TorusGeometry(0.2, 0.025, 4, 10, Math.PI), mat(THREE, 0, 3.12, 0.2, Math.PI / 2));
      b.sphere('k', 0, 3.45, 0, 0.09, 8, 6);
    }
    return b.geometry('k');
  }
  /** Four kinds of tree, so that a park is not a tray of green balls. */
  const SPECIES = {
    // spreading broadleaf
    tree: { trunk: 2.6, girth: 0.28, clumps: [[0, 4.1, 0, 1.45], [1.15, 3.5, 0.4, 1.0], [-1.05, 3.65, -0.55, 1.05], [0.1, 3.2, -1.15, 0.8], [-0.35, 5.15, 0.55, 0.85], [0.75, 4.7, -0.5, 0.7]], squash: 0.82 },
    blossom: { trunk: 2.0, girth: 0.24, clumps: [[0, 3.2, 0, 1.2], [1.2, 3.0, 0.2, 0.85], [-1.1, 2.85, 0.3, 0.9], [0.2, 4.0, -0.6, 0.8]], squash: 0.7 },
    // a poplar: tall and narrow
    poplar: { trunk: 1.8, girth: 0.2, clumps: [[0, 2.35, 0, 0.72], [0.1, 3.2, 0.05, 0.84], [-0.05, 4.15, 0, 0.74], [0, 5.0, 0, 0.5], [0, 5.55, 0, 0.28]], squash: 1.15 },
    // a pine: shallow tiers on a bare stem
    pine: { trunk: 3.4, girth: 0.24, clumps: [[0, 2.7, 0, 1.55], [0.1, 3.75, 0, 1.2], [-0.05, 4.7, 0.05, 0.85], [0, 5.5, 0, 0.5]], squash: 0.34 },
  };
  function treeShape(lod, kind) {
    const rr = ctx.rng('tree' + kind);
    const sp = SPECIES[kind];
    const b = builder(THREE);
    b.cyl('trunk', 0, sp.trunk / 2, 0, sp.girth, sp.girth * 0.55, sp.trunk, lod ? 5 : 9);
    if (!lod) for (const [x, y, z] of sp.clumps) b.rod('trunk', [0, sp.trunk * 0.7, 0], [x * 0.8, y - 0.2, z * 0.8], 0.08, 5, 0.04);
    const clumps = lod === 2 ? sp.clumps.slice(0, 3) : sp.clumps;
    for (const [x, y, z, rad] of clumps) {
      const g = new THREE.IcosahedronGeometry(rad * (lod === 0 ? 0.74 : lod === 1 ? 0.9 : 1.12), [2, 1, 0][lod]);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + 0.24 * Math.sin(p.getX(i) * 5.1 + x) * Math.sin(p.getY(i) * 4.3) + 0.2 * Math.sin(p.getZ(i) * 7.7 + y);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sp.squash, p.getZ(i) * k);
      }
      b.add('crown', g, mat(THREE, x, y, z));
      if (lod < 2) {
        // a ragged skin of single leaves, which breaks the outline
        const n = lod ? 22 : 100;
        const leaf = lod ? 0.55 : 0.3;
        for (let i = 0; i < n; i++) {
          const th = rr() * 6.283, ph = Math.acos(2 * rr() - 1);
          const d = rad * (0.8 + rr() * 0.42);
          b.add('crown', new THREE.PlaneGeometry(leaf, leaf * 0.66), mat(THREE, x + d * Math.sin(ph) * Math.cos(th), y + d * Math.cos(ph) * sp.squash, z + d * Math.sin(ph) * Math.sin(th), rr() * 6.28, rr() * 6.28, rr() * 6.28));
        }
      }
    }
    return b.geometries();
  }
  function barrelShape(lod) {
    const b = builder(THREE);
    const prof = [[0.36, 0], [0.43, 0.2], [0.47, 0.5], [0.43, 0.8], [0.36, 1.0]].map(([x, y]) => new THREE.Vector2(x, y));
    b.add('k', new THREE.LatheGeometry(prof, lod ? 8 : 18));
    b.add('k', new THREE.CircleGeometry(0.36, lod ? 8 : 18), mat(THREE, 0, 0.99, 0, 0, -Math.PI / 2));
    if (!lod) for (const y of [0.12, 0.35, 0.65, 0.88]) b.add('iron', new THREE.TorusGeometry(y < 0.2 || y > 0.8 ? 0.4 : 0.462, 0.022, 4, 20), mat(THREE, 0, y, 0, 0, Math.PI / 2));
    return b.geometries();
  }
  function crateShape(lod) {
    const b = builder(THREE);
    b.add('k', lod ? new THREE.BoxGeometry(0.9, 0.7, 0.9) : new RoundedBoxGeometry(0.88, 0.68, 0.88, 1, 0.03), mat(THREE, 0, 0.35, 0));
    if (!lod) {
      for (const s of [-1, 1]) {
        for (const y of [0.06, 0.64]) b.box('k', 0, y, s * 0.45, 0.94, 0.1, 0.05);
        for (const x of [-0.42, 0.42]) b.box('k', x, 0.35, s * 0.45, 0.1, 0.7, 0.06);
        b.box('k', 0, 0.35, s * 0.455, 0.08, 0.92, 0.03, 0, 0, 0.9);
      }
    }
    return b.geometries();
  }
  function sackShape() {
    const g = new THREE.SphereGeometry(0.42, 14, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.1 * Math.sin(x * 14) * Math.sin(z * 11);
      if (y > 0.24) { const t = (y - 0.24) / 0.18; x *= 1 - 0.75 * t; z *= 1 - 0.75 * t; y += 0.1 * t; }
      p.setXYZ(i, x * k, Math.max(y * 1.15, -0.34), z * k);
    }
    g.computeVertexNormals();
    return g.translate(0, 0.34, 0);
  }
  function benchShape() {
    const b = builder(THREE);
    for (let i = 0; i < 3; i++) b.box('k', 0, 0.48, -0.17 + i * 0.17, 2.0, 0.07, 0.14);
    for (let i = 0; i < 2; i++) b.box('k', 0, 0.74 + i * 0.2, -0.28 - i * 0.04, 2.0, 0.13, 0.06, 0, -0.18);
    for (const x of [-0.85, 0.85]) {
      b.box('iron', x, 0.24, 0.1, 0.08, 0.48, 0.08);
      b.box('iron', x, 0.52, -0.26, 0.08, 1.05, 0.08, 0, -0.12);
      b.box('iron', x, 0.45, -0.04, 0.08, 0.06, 0.5);
    }
    return b.geometries();
  }
  function railShape(lod) {
    const b = builder(THREE);
    // one 2.4 long length, top at 1.1
    b.rod('k', [-1.2, 1.1, 0], [1.2, 1.1, 0], 0.055, lod ? 4 : 8);
    b.rod('k', [-1.2, 0.6, 0], [1.2, 0.6, 0], 0.03, 4);
    b.cyl('k', -1.2, 0.55, 0, 0.05, 0.05, 1.12, lod ? 4 : 8);
    if (!lod) for (let x = -0.9; x <= 1.0; x += 0.3) b.rod('k', [x, 0, 0], [x, 1.1, 0], 0.017, 4);
    else b.rod('k', [0, 0, 0], [0, 1.1, 0], 0.02, 3);
    if (!lod) b.sphere('k', -1.2, 1.16, 0, 0.075, 8, 6);
    return b.geometry('k');
  }
  function telescopeShape(lod) {
    const b = builder(THREE);
    const d = new THREE.Vector3(...SUN).normalize();
    const at = (s) => [d.x * s, 1.35 + d.y * s, d.z * s];
    b.rod('brass', at(-0.7), at(0.5), 0.1, lod ? 6 : 14);
    b.rod('brass', at(0.5), at(1.15), 0.14, lod ? 6 : 14);
    b.rod('dark', at(1.14), at(1.17), 0.15, lod ? 6 : 14, 0.15);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283;
      b.rod('wood', [Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55], [0, 1.25, 0], 0.035, 4);
    }
    if (!lod) {
      b.rod('brass', at(-0.95), at(-0.7), 0.05, 8);
      b.sphere('brass', 0, 1.28, 0, 0.1, 8, 6);
      for (const s of [0.48, 1.0]) b.add('brass', new THREE.TorusGeometry(0.145, 0.02, 4, 14), new THREE.Matrix4().compose(new THREE.Vector3(...at(s)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d), new THREE.Vector3(1, 1, 1)));
    }
    return b.geometries();
  }
  function bedShape() {
    const b = builder(THREE);
    const rr = ctx.rng('bed');
    b.box('wood', 0, 0.16, 1.3, 2.7, 0.3, 0.12);
    b.box('wood', 0, 0.16, -1.3, 2.7, 0.3, 0.12);
    b.box('wood', 1.3, 0.16, 0, 0.12, 0.3, 2.5);
    b.box('wood', -1.3, 0.16, 0, 0.12, 0.3, 2.5);
    b.box('soil', 0, 0.14, 0, 2.5, 0.22, 2.5);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        const x = -0.93 + i * 0.62 + (rr() - 0.5) * 0.1;
        const z = -0.93 + j * 0.62 + (rr() - 0.5) * 0.1;
        if (j % 2) {
          for (let k = 0; k < 7; k++) b.add('leaf', new THREE.PlaneGeometry(0.2, 0.34), mat(THREE, x, 0.4, z, (k / 7) * 6.28, -0.5 - rr() * 0.4, 0));
          b.add('bloom', new THREE.IcosahedronGeometry(0.09, 0), mat(THREE, x, 0.54 + rr() * 0.1, z));
        } else {
          b.add('leaf', new THREE.IcosahedronGeometry(0.2, 1), mat(THREE, x, 0.36, z, rr() * 6, 0, 0, 1, 0.75, 1));
          for (let k = 0; k < 5; k++) b.add('leaf', new THREE.CircleGeometry(0.17, 8), mat(THREE, x + Math.cos(k * 1.26) * 0.17, 0.33, z + Math.sin(k * 1.26) * 0.17, -k * 1.26, -1.1, 0));
        }
      }
    }
    return b.geometries();
  }
  function tuftShape() {
    const b = builder(THREE);
    const rr = ctx.rng('tuft');
    for (let i = 0; i < 26; i++) {
      const x = (rr() - 0.5) * 1.1, z = (rr() - 0.5) * 1.1;
      const h = 0.18 + rr() * 0.3;
      const lean = [(rr() - 0.5) * 0.22, (rr() - 0.5) * 0.22];
      b.tri('k', [x - 0.035, 0, z], [x + 0.035, 0, z], [x + lean[0], h, z + lean[1]]);
    }
    return b.geometry('k');
  }
  function rockShape(detail, seed) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.28 * Math.sin(x * 3.1 + seed) * Math.sin(y * 2.7) + 0.16 * Math.sin(z * 5.3 + y * 4.1) + 0.07 * Math.sin(x * 11 + z * 9);
      p.setXYZ(i, x * k, y * k * 0.7, z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  // ---------------------------------------------------------------- build
  // Lanterns swing on their hooks: gently always, harder as the piece grows, and wildly as the
  // wave of a loud strike goes by (their light flares with it).
  const swaySpec = {
    key: 'city-sway',
    uniforms: { uTau: ctx.uniforms.uTau, uLoop: { value: loop }, uShake: shared.uShake, uBlast: shared.fx.uniform },
    pars: `uniform float uTau; uniform float uLoop; uniform float uShake;
      varying float vFlare;
      ${BLAST_GLSL}`,
    position: /* glsl */ `
      float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
      float w1 = 6.28318530718 * floor(0.38 * uLoop + 0.5) / uLoop * uTau;
      float w2 = 6.28318530718 * floor(0.61 * uLoop + 0.5) / uLoop * uTau;
      float amp = 0.05 + 0.34 * uShake;
      vec4 hit = blastHit(instanceMatrix[3].xz);
      float kick = 0.0;
      vFlare = 0.0;
      if (hit.y >= 0.0) {
        kick = 1.5 * hit.x * sin(5.6 * hit.y + 0.8 * sin(ph * 3.0));
        vFlare = hit.x * (1.0 - smoothstep(0.25, 1.1, hit.y));
      }
      float ax = amp * sin(w1 + ph) + kick * sin(ph * 5.0 + 1.0), az = amp * 0.7 * sin(w2 + ph * 1.7) + kick * cos(ph * 5.0 + 1.0);
      float cz = cos(az), sz = sin(az), cx = cos(ax), sx = sin(ax);
      transformed.xy = vec2(cz * transformed.x - sz * transformed.y, sz * transformed.x + cz * transformed.y);
      transformed.yz = vec2(cx * transformed.y - sx * transformed.z, sx * transformed.y + cx * transformed.z);`,
    fragmentPars: 'varying float vFlare;',
    fragment: 'totalEmissiveRadiance *= 1.0 + 1.1 * vFlare;',
  };

  function build(group) {
    const out = [];
    const field = (kind, items, levels, extra = {}) => {
      if (!items.length) return;
      const use = live ? items.filter((_, i) => extra.keepAll || i % (extra.thin || 2) === 0) : items;
      out.push(lodField(ctx, group, { name: kind, items: use, levels, ...extra }));
    };
    const part = (geometry, material, o = {}) => ({ geometry, material, ...o });
    const near = (d) => (live ? d * 0.6 : d);

    // lanterns: paper in many colours, swaying on their cords
    const paper = M.get('lantern', 'instanced', { uGlow: 5.5 });
    // far off (and in the lid mirror) a lantern is a soft glow, so that thousands shine and do
    // not sparkle
    const glow = shared.fx.glow(3.0);
    const iron = M.get('steel', 'dark');
    const fit = lanternFittings();
    field('lantern', list('lantern'), [
      { dist: near(80), cap: 320, parts: [part(lanternShape(0), paper, { color: 'c', spec: swaySpec, cast: false }), part(fit, M.get('brass', 'old'), { spec: swaySpec, cast: false })] },
      { dist: near(300), cap: 1800, parts: [part(lanternShape(1), paper, { color: 'c', spec: swaySpec, cast: false })] },
      { dist: 20000, parts: [part(glow.geometry, glow.material, { color: 'c', cast: false, receive: false })] },
    ], { keepAll: true, mirror: [part(glow.geometry, glow.material, { color: 'c', cast: false, receive: false })], keep: 20 });

    field('post', list('post'), [
      { dist: near(170), cap: 700, parts: [part(postShape(0), iron)] },
      { dist: near(550), parts: [part(postShape(1), iron, { cast: false })] },
    ]);

    for (const kind of Object.keys(SPECIES)) {
      const geos = [0, 1, 2].map((l) => treeShape(l, kind));
      const crown = M.get('foliage', 'instanced');
      const trunk = M.get('hardwood', 'walnut', { clearcoat: 0 });
      field(kind, list(kind), [
        { dist: near(90), cap: 60, parts: [part(geos[0].trunk, trunk), part(geos[0].crown, crown, { color: 'c' })] },
        { dist: near(260), cap: 400, parts: [part(geos[1].trunk, trunk), part(geos[1].crown, crown, { color: 'c' })] },
        { dist: 3000, parts: [part(geos[2].crown, crown, { color: 'c', cast: false })] },
      ]);
    }

    const barrel = [barrelShape(0), barrelShape(1)];
    field('barrel', list('barrel'), [
      { dist: near(70), cap: 250, parts: [part(barrel[0].k, M.get('hardwood', 'mahogany')), part(barrel[0].iron, iron)] },
      { dist: near(260), parts: [part(barrel[1].k, M.get('hardwood', 'mahogany'))] },
    ]);
    const crate = [crateShape(0), crateShape(1)];
    field('crate', list('crate'), [
      { dist: near(70), cap: 250, parts: [part(crate[0].k, M.get('hardwood', 'beech', { clearcoat: 0 }))] },
      { dist: near(260), parts: [part(crate[1].k, M.get('hardwood', 'beech', { clearcoat: 0 }))] },
    ]);
    field('sack', list('sack'), [{ dist: near(200), cap: 400, parts: [part(sackShape(), M.get('cloth', '#b08d5a'))] }]);
    const bench = benchShape();
    field('bench', list('bench'), [{ dist: near(220), parts: [part(bench.k, M.get('hardwood', 'beech')), part(bench.iron, iron)] }]);
    const rails = [railShape(0), railShape(1)];
    field('rail', list('rail'), [
      { dist: near(90), cap: 500, parts: [part(rails[0], M.get('brass', 'old'))] },
      { dist: near(420), parts: [part(rails[1], M.get('brass', 'old'), { cast: false })] },
    ]);
    const scope = [telescopeShape(0), telescopeShape(1)];
    const scopeParts = (g) => [part(g.brass, M.get('brass', 'polished')), part(g.wood, M.get('hardwood', 'walnut')), part(g.dark, iron)];
    field('telescope', list('telescope'), [
      { dist: near(120), cap: 160, parts: scopeParts(scope[0]) },
      { dist: near(600), parts: scopeParts(scope[1]) },
    ], { keepAll: true });

    const bed = bedShape();
    field('bed', list('bed'), [{ dist: near(150), cap: 220, parts: [
      part(bed.wood, M.get('hardwood', 'beech', { clearcoat: 0 })), part(bed.soil, M.get('stone', { color: [0.07, 0.04, 0.022] })),
      part(bed.leaf, M.get('foliage')), part(bed.bloom, M.get('foliage', 'flowerGold')),
    ] }]);
    const tuft = tuftShape();
    field('tuft', list('tuft'), [{ dist: near(130), cap: 1500, parts: [part(tuft, M.get('foliage', { color: '#5c8f2c' }), { cast: false })] }], { thin: 5 });

    // dust: grains the size of boulders
    const dustMat = M.get('stone', 'dust');
    field('rock', list('rock'), [
      { dist: near(70), cap: 300, parts: [part(rockShape(3, 1), dustMat)] },
      { dist: near(300), parts: [part(rockShape(1, 1), dustMat)] },
    ]);
    field('pebble', list('pebble'), [{ dist: near(90), cap: 1500, parts: [part(rockShape(1, 4), M.get('stone', { color: [0.33, 0.26, 0.18] }), { cast: false })] }], { thin: 5 });

    shared.stats.props = Object.fromEntries([...lists].map(([k, v]) => [k, v.length]));
    shared.stats.washing = washing.length;
    shared.stats.dogs = dogs.length;
    buildWashing(group);
    buildDogs(group, out);
    for (const [, cords] of wires.chunks()) {
      const mesh = new THREE.Mesh(cords, M.get('steel', 'dark', { roughness: 0.6 }));
      mesh.name = 'cords';
      mesh.userData.castShadow = false;
      group.add(mesh);
    }
    return out;
  }

  function buildWashing(group) {
    if (!washing.length) return;
    const g = new THREE.PlaneGeometry(1, 1, 2, 2).translate(0, -0.5, 0);
    const material = M.get('cloth', 'instanced', { side: 'double' });
    material.side = THREE.DoubleSide;
    const spec = {
      key: 'city-washing',
      uniforms: { uTau: ctx.uniforms.uTau, uLoop: { value: loop }, uShake: shared.uShake, uBlast: shared.fx.uniform },
      pars: `uniform float uTau; uniform float uLoop; uniform float uShake;\n${BLAST_GLSL}`,
      position: /* glsl */ `
        float ph = instanceMatrix[3].x * 0.53 + instanceMatrix[3].z * 0.31;
        float w1 = 6.28318530718 * floor(0.55 * uLoop + 0.5) / uLoop * uTau;
        float hang = -transformed.y;
        vec4 hit = blastHit(instanceMatrix[3].xz);
        transformed.z += hang * hit.x * 1.1 * sin(6.0 * max(hit.y, 0.0) + ph);
        transformed.z += hang * (0.18 + 0.3 * uShake) * sin(w1 + ph + transformed.x * 3.0 + hang * 2.0);
        transformed.z += 0.05 * sin(transformed.x * 17.0 + ph) * hang;
        transformed.x += transformed.x * -0.12 * hang * (1.0 - hang) * 4.0;`,
    };
    // one mesh per tile of the plan, so that lines behind the camera cost nothing
    const tiles = new Map();
    for (const w of washing) {
      const id = `${Math.floor(w.m.elements[12] / 240)},${Math.floor(w.m.elements[14] / 240)}`;
      if (!tiles.has(id)) tiles.set(id, []);
      tiles.get(id).push(w);
    }
    for (const list of tiles.values()) {
      const mesh = new THREE.InstancedMesh(g, material, list.length);
      mesh.name = 'washing';
      list.forEach((w, i) => {
        mesh.setMatrixAt(i, w.m);
        mesh.setColorAt(i, w.color);
      });
      M.animate(mesh, spec);
      mesh.computeBoundingSphere();
      mesh.userData.castShadow = false;
      group.add(mesh);
    }
  }

  // ---------------------------------------------------------------- dogs
  function dogShape(lod) {
    const parts = [];
    const add = (g, bone, m) => {
      const n = g.index ? g.toNonIndexed() : g;
      if (m) n.applyMatrix4(m);
      n.setAttribute('aBone', new THREE.Float32BufferAttribute(new Array(n.attributes.position.count).fill(bone), 1));
      n.deleteAttribute('uv');
      parts.push(n);
    };
    const s = lod ? 6 : 14;
    const cap = (rad, len) => new THREE.CapsuleGeometry(rad, len, lod ? 2 : 5, s);
    add(cap(0.155, 0.34), 0, mat(THREE, 0, 0.46, -0.02, 0, Math.PI / 2));
    add(new THREE.SphereGeometry(0.175, s, s), 0, mat(THREE, 0, 0.485, 0.17, 0, 0, 0, 1, 1.05, 1));
    add(cap(0.07, 0.14), 1, mat(THREE, 0, 0.62, 0.28, 0, 0.85));
    add(new THREE.SphereGeometry(0.115, s, s), 1, mat(THREE, 0, 0.73, 0.34));
    add(cap(0.052, 0.09), 1, mat(THREE, 0, 0.7, 0.46, 0, Math.PI / 2));
    if (!lod) add(new THREE.SphereGeometry(0.025, 8, 6), 1, mat(THREE, 0, 0.715, 0.56));
    for (const x of [-1, 1]) {
      add(new THREE.ConeGeometry(0.05, 0.14, lod ? 4 : 8), 1, mat(THREE, x * 0.075, 0.835, 0.31, 0, -0.25, x * -0.35, 1, 1, 0.45));
      add(cap(0.045, 0.22), x < 0 ? 3 : 4, mat(THREE, x * 0.1, 0.19, 0.2));
      add(cap(0.05, 0.22), x < 0 ? 5 : 6, mat(THREE, x * 0.1, 0.19, -0.22));
    }
    add(cap(0.032, 0.24), 2, mat(THREE, 0, 0.64, -0.37, 0, -0.65));
    // merge by hand (all parts share position, normal, aBone)
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'aBone']) {
      const size = name === 'aBone' ? 1 : 3;
      const total = parts.reduce((a, p) => a + p.attributes[name].count, 0);
      const arr = new Float32Array(total * size);
      let o = 0;
      for (const p of parts) {
        arr.set(p.attributes[name].array, o);
        o += p.attributes[name].array.length;
      }
      g.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    return g;
  }
  function buildDogs(group, out) {
    if (!dogs.length) return;
    const spec = {
      key: 'city-dog',
      uniforms: { uTau: ctx.uniforms.uTau, uLoop: { value: loop } },
      pars: /* glsl */ `
        attribute float aBone;
        attribute vec4 aDog;
        uniform float uTau;
        uniform float uLoop;`,
      position: /* glsl */ `
        int bone = int(aBone + 0.5);
        float half_ = aDog.x, turn = 0.0, offset = 0.0, ph = aDog.w;
        if (half_ > 0.0) {
          float trip = fract(uTau * aDog.y / uLoop + aDog.z);
          float tri = trip < 0.5 ? trip * 2.0 : 2.0 - trip * 2.0;
          offset = (tri - 0.5) * 2.0 * half_;
          turn = 3.14159265 * (smoothstep(0.47, 0.53, trip) + smoothstep(0.97, 1.03, trip) + smoothstep(0.97, 1.03, trip + 1.0) - 1.0);
          ph += 6.28318530718 * trip * 4.0 * half_ / 0.8;
        }
        float wag = 6.28318530718 * floor(2.6 * uLoop + 0.5) / uLoop * uTau + aDog.w * 3.0;
        if (bone >= 3) {
          float a = half_ > 0.0 ? 0.55 * sin(ph + (bone == 3 || bone == 6 ? 0.0 : 3.14159)) : 0.0;
          vec3 pivot = vec3(transformed.x, 0.38, bone < 5 ? 0.2 : -0.22);
          vec3 d = transformed - pivot;
          transformed = pivot + vec3(d.x, d.y * cos(a) - d.z * sin(a), d.y * sin(a) + d.z * cos(a));
        } else if (bone == 2) {
          transformed.x += sin(wag) * max(0.0, transformed.y - 0.5) * 0.9;
        } else if (bone == 1) {
          transformed.y += 0.025 * sin(wag * 0.5);
        }
        float c = cos(turn), s = sin(turn);
        transformed.xz = vec2(c * transformed.x + s * transformed.z, -s * transformed.x + c * transformed.z);
        transformed.z += offset;`,
    };
    const material = M.get('hair', 'instanced', { roughness: 0.7 });
    out.push(lodField(ctx, group, {
      name: 'dog', items: dogs, attrs: { aDog: 4 }, keep: 25,
      levels: [
        { dist: live ? 40 : 80, cap: 60, parts: [{ geometry: dogShape(0), material, color: 'c', spec }] },
        { dist: live ? 150 : 400, parts: [{ geometry: dogShape(1), material, color: 'c', spec }] },
      ],
    }));
  }

  return { place, lantern, post, garland, laundry, tree, dog, build, lanternHues: LANTERN_HUES };
}
