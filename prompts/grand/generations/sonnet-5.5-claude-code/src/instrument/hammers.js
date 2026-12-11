// The 88 hammers, as a technician knows them: a pear-shaped head of white felt over a coloured
// underfelt, wrapped round a pointed hardwood moulding that runs down past the shank into the
// tail the backcheck catches. The sides are the knife-cut face, so every layer shows there; the
// shoulders carry the voicing needle holes, the crown the grooves of its own strings, and loose
// wool stands off the felt where the camera comes close.
import * as THREE from 'three';
import { merge, normalise, setConstant, smooth, cyl, rod, lerp } from './geom.js';
import { posedMesh } from './posed.js';
import { unisonSpacing } from './pose.js';

// profiles as [z / half length, y / rise], from the keyboard side over the crown to the tail side
const half = (pts) => pts.concat(pts.slice(0, -1).reverse().map(([z, y]) => [-z, y]));
const OUTER = half([[0.52, 0.17], [0.74, 0.20], [0.895, 0.265], [0.975, 0.355], [1.0, 0.465], [0.965, 0.575], [0.865, 0.685], [0.71, 0.785], [0.53, 0.875], [0.355, 0.942], [0.19, 0.985], [0, 1.0]]);
const INNER = half([[0.43, 0.185], [0.575, 0.255], [0.645, 0.37], [0.65, 0.50], [0.585, 0.625], [0.455, 0.735], [0.30, 0.815], [0.135, 0.862], [0, 0.872]]);
// the wooden wedge inside the felt
const CORE = half([[0.34, 0.185], [0.40, 0.29], [0.39, 0.42], [0.33, 0.545], [0.245, 0.655], [0.15, 0.73], [0.06, 0.772], [0, 0.778]]);
// the moulding below the felt: the shank passes through it, the tail curves back for the check
const TAIL = [[-0.46, 0.09], [-0.59, -0.08], [-0.66, -0.24], [-0.53, -0.36], [-0.23, -0.375], [0.03, -0.275], [0.24, -0.11], [0.38, 0.06]];
const LENGTHEN = 1.14; // the head along the string, against the layout's nominal length

function samples(ctrl, n, power) {
  const curve = new THREE.SplineCurve(ctrl.map((p) => new THREE.Vector2(p[0], p[1])));
  curve.arcLengthDivisions = 400;
  const out = [];
  for (let i = 0; i < n; i++) {
    const w = (2 * i) / (n - 1) - 1;
    out.push(curve.getPointAt(0.5 + 0.5 * Math.sign(w) * Math.abs(w) ** power));
  }
  return out;
}

const toGeometry = (pos, idx, normals) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setIndex(idx);
  if (!normals) g.computeVertexNormals();
  return normalise(g);
};

/** Parametric head parts. Points are Vector2(z, y); x runs across the strings. */
function headBuilder(h, halfLen, shank) {
  const H = h.rise;
  const centre = new THREE.Vector2(0, H * 0.45);
  const w = h.width;
  const re = Math.min(0.8, w * 0.09); // the sawn sides are only just broken at the edge
  const shrink = (p, e) => {
    const dx = p.x - centre.x, dy = p.y - centre.y;
    const l = Math.hypot(dx, dy) || 1;
    return [p.x - (dx / l) * e, p.y - (dy / l) * e];
  };
  const edge = (x, width) => {
    const d = Math.abs(x) - (width / 2 - re);
    return d > 0 ? re - Math.sqrt(Math.max(0, re * re - d * d)) : 0;
  };
  const xs = (nv, width) => {
    const out = [];
    for (let j = 0; j <= nv; j++) {
      const t = j / nv;
      out.push(-width / 2 + width * lerp(t, 0.5 - 0.5 * Math.cos(Math.PI * t), 0.6));
    }
    return out;
  };
  /*
   * aLayer on the felt: (arc length from the crown, 0..1 through the layer, kind, note), where kind
   * is 0 on the pressed outer surface, 1 on a sawn side face and 2 on the cut tails.
   */
  const layered = (g, data) => {
    g.setAttribute('aLayer', new THREE.Float32BufferAttribute(data, 4));
    return g;
  };
  /** Surface swept across x; wear(x, y) lowers points. */
  function skin(prof, nv, { width = w, wear = null, closed = false, arcs = null, note = 0 } = {}) {
    const X = xs(nv, width);
    const pos = [], idx = [], lay = [];
    const n = prof.length;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= nv; j++) {
        const [z, y] = shrink(prof[i], edge(X[j], width));
        pos.push(X[j], y - (wear ? wear(X[j], y) : 0), z - shank);
        if (arcs) lay.push(arcs[i], 1, 0, note);
      }
    }
    const nu = closed ? n : n - 1;
    const m = nv + 1;
    for (let i = 0; i < nu; i++) {
      const i2 = (i + 1) % n;
      for (let j = 0; j < nv; j++) {
        const a = i * m + j, b = i2 * m + j, c = i2 * m + j + 1, d = i * m + j + 1;
        idx.push(a, b, c, a, c, d);
      }
    }
    // face outward
    const i = Math.floor(n / 2), j = Math.floor(nv / 2);
    const at = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
    const A = at(i * m + j), B = at((i + 1) * m + j), C = at((i + 1) * m + j + 1);
    const normal = B.clone().sub(A).cross(C.clone().sub(A));
    const outward = A.clone().sub(new THREE.Vector3(A.x, centre.y, centre.x - shank));
    if (normal.dot(outward) < 0) for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]];
    const g = toGeometry(pos, idx);
    return arcs ? layered(g, lay) : g;
  }
  /** The two side faces: the ring between two profiles (in `rows` bands), or the whole of one. */
  function caps(outer, inner, { width = w, rows = 1, arcs = null, note = 0 } = {}) {
    const out = [];
    for (const side of [-1, 1]) {
      const x = (side * width) / 2;
      const pos = [], idx = [], nor = [], lay = [];
      const push = (p) => { pos.push(x, p[1], p[0] - shank); nor.push(side, 0, 0); };
      const tri = (a, b, c) => {
        const ax = pos[a * 3 + 2], ay = pos[a * 3 + 1];
        const cross = (pos[b * 3 + 2] - ax) * (pos[c * 3 + 1] - ay) - (pos[b * 3 + 1] - ay) * (pos[c * 3 + 2] - ax);
        // looking from +x, z runs to the left, so a positive (z,y) cross faces -x
        if (cross * side < 0) idx.push(a, b, c);
        else idx.push(a, c, b);
      };
      if (inner) {
        const m = rows + 1;
        for (let i = 0; i < outer.length; i++) {
          const a = shrink(outer[i], re), b = shrink(inner[i], re);
          for (let r = 0; r <= rows; r++) {
            const t = r / rows;
            push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
            if (arcs) lay.push(arcs[i], 1 - t, 1, note);
          }
        }
        for (let i = 0; i < outer.length - 1; i++) {
          for (let r = 0; r < rows; r++) {
            const a = i * m + r;
            tri(a, a + 1, a + m + 1);
            tri(a, a + m + 1, a + m);
          }
        }
      } else {
        const pts = outer.map((p) => shrink(p, re));
        for (const p of pts) push(p);
        const tris = THREE.ShapeUtils.triangulateShape(pts.map((p) => new THREE.Vector2(p[0], p[1])), []);
        for (const [a, b, c] of tris) tri(a, b, c);
      }
      const g = toGeometry(pos, idx, nor);
      out.push(arcs ? layered(g, lay) : g);
    }
    return out;
  }
  /** Close the two open ends of the felt shell. */
  function ends(outer, inner, nv, { arcs, note }) {
    const X = xs(nv, w);
    const out = [];
    for (const k of [0, outer.length - 1]) {
      const pos = [], idx = [], lay = [];
      for (let j = 0; j <= nv; j++) {
        const a = shrink(outer[k], edge(X[j], w)), b = shrink(inner[k], edge(X[j], w));
        pos.push(X[j], a[1], a[0] - shank, X[j], b[1], b[0] - shank);
        lay.push(arcs[k], 1, 2, note, arcs[k], 0, 2, note);
      }
      for (let j = 0; j < nv; j++) {
        const a = j * 2;
        if (k === 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      out.push(layered(toGeometry(pos, idx), lay));
    }
    return out;
  }
  return { skin, caps, ends, shrink, edge, re, w, H, centre };
}

function profilesFor(note, h, nOuter) {
  const u = (note - 1) / 87;
  const L2 = (h.length / 2) * LENGTHEN;
  // bass crowns are broad and round, treble crowns pointed
  const broaden = lerp(1.25, 0.8, u);
  const map = (ctrl) => ctrl.map(([z, y]) => {
    const k = 1 + (broaden - 1) * smooth(0.76, 0.97, y) * (1 - smooth(0.4, 0.75, Math.abs(z)));
    return [z * L2 * k, y * h.rise];
  });
  const outer = samples(map(OUTER), nOuter, 1.35);
  const inner = samples(map(INNER), nOuter, 1.35);
  const core = samples(map(CORE), nOuter, 1.25);
  const coreCtrl = map(CORE).concat(TAIL.map(([z, y]) => [z * L2, y * h.rise]));
  const closed = samples(coreCtrl.concat([coreCtrl[0]]), Math.max(23, nOuter), 1.0);
  closed.pop();
  // signed arc length along the outer surface, from the crown
  const arcs = [0];
  for (let i = 1; i < outer.length; i++) arcs.push(arcs[i - 1] + outer[i].distanceTo(outer[i - 1]));
  const crown = arcs[(outer.length - 1) >> 1];
  for (let i = 0; i < arcs.length; i++) arcs[i] -= crown;
  return { outer, inner, core, moulding: closed, arcs, L2 };
}

const tag = (g, note, rise, soft, shankZ) => {
  setConstant(g, 'aNote', note - 1);
  setConstant(g, 'aRise', rise);
  setConstant(g, 'aSoft', soft);
  setConstant(g, 'aShankZ', shankZ);
  return g;
};

function colourise(g, colour) {
  const c = new THREE.Color(colour);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

// detail levels: close-up, across the room of the action, and from the air
//            nu  nv  moulding  shank  knuckle  cap rows
const RES = [[97, 48, 8, 14, 18, 6], [49, 22, 4, 10, 12, 3], [21, 8, 3, 6, 8, 1]];

// what the felt shaders know about each point of the head (see aLayer in headBuilder)
const LAYERS = {
  extraPars: 'attribute vec4 aLayer;\nvarying vec4 vLayer;',
  extraPosition: 'vLayer = aLayer;',
  fragmentPars: 'varying vec4 vLayer;',
};

const FELT_FRAGMENT = /* glsl */ `
  float arc = vLayer.x, deep = vLayer.y, kind = vLayer.z;
  float count = vFeltRest.z;
  float spacing = count > 2.5 ? 3.6 : (count > 1.5 ? 5.0 : 0.0);
  if (kind < 0.5) {
    // graphite and dust from the wires darken the crown in one line per string
    float crown = exp(-pow(arc / 4.6, 2.0));
    float line = 0.0;
    for (int k = 0; k < 3; k++) {
      if (float(k) > count - 0.5) break;
      float dx = vFeltRest.x - (float(k) - (count - 1.0) * 0.5) * spacing;
      line = max(line, exp(-dx * dx / 0.2));
    }
    float grime = 0.5 + 0.5 * gNoise(vec3(vFeltRest.x * 2.3, arc * 0.55, vLayer.w));
    diffuseColor.rgb *= 1.0 - crown * line * (0.36 + 0.26 * grime) * vec3(0.86, 0.96, 1.08);
    diffuseColor.rgb *= 1.0 - crown * (0.07 + 0.10 * grime) * vec3(0.8, 0.95, 1.15);
    // wool packed hard where it strikes takes a dull shine
    roughnessFactor = mix(roughnessFactor, 0.55, crown * line);
    // needling: staggered rows of punctures down both shoulders, where the voicer worked
    float a = abs(arc);
    if (a > 5.4 && a < 13.5) {
      float row = floor((a - 5.4) / 1.35);
      float xs = vFeltRest.x / 1.05 + row * 0.47;
      vec3 h = gHash33(vec3(floor(xs), row + (arc > 0.0 ? 17.0 : 0.0), vLayer.w));
      vec2 d = vec2((fract(xs) - 0.5 - (h.x - 0.5) * 0.4) * 1.05, a - 5.4 - (row + 0.5 + (h.y - 0.5) * 0.35) * 1.35);
      float r = length(d * vec2(1.25, 0.8));
      float aa = max(fwidth(r), 0.025);
      float there = step(0.1, h.z) * gFade(0.9);
      float hole = (1.0 - smoothstep(0.15 - aa, 0.15 + aa, r)) * there;
      float lip = smoothstep(0.15, 0.22, r) * (1.0 - smoothstep(0.22, 0.38, r)) * there;
      diffuseColor.rgb *= (1.0 - 0.68 * hole) * (1.0 + 0.14 * lip);
    }
  } else if (kind < 1.5) {
    // the sawn side: wool pressed in layers that follow the curve, fibres running out of the wood
    float lam = gNoise(vec3(deep * 13.0, arc * 0.07, vLayer.w));
    float ray = gNoise(vec3(arc * 2.1, deep * 1.7, vLayer.w + 3.0));
    diffuseColor.rgb *= (1.0 + 0.11 * lam * gFade(3.0) + 0.10 * ray * gFade(2.1)) * vec3(0.99, 0.965, 0.90);
    diffuseColor.rgb *= mix(vec3(0.46, 0.36, 0.30), vec3(1.0), smoothstep(0.0, 0.11, deep));
    // denser, greyer wool under the strike point
    diffuseColor.rgb *= 1.0 - 0.13 * exp(-pow(arc / 5.5, 2.0)) * smoothstep(0.45, 1.0, deep);
  }
  // old wool yellows where it is not touched
  float crownY = smoothstep(-4.5, -0.4, vFeltRest.y);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.95, 0.85), smoothstep(-30.0, -9.0, vFeltRest.y) * (1.0 - crownY) * 0.7);
  // light thrown back up by the spruce and the gold fills the wires' shadows
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.062, 0.042, 0.028);`;

const UNDER_FRAGMENT = /* glsl */ `
  float deep = vLayer.y;
  float ray = gNoise(vec3(vLayer.x * 2.4, deep * 2.0, vLayer.w + 9.0));
  diffuseColor.rgb *= 1.0 + 0.16 * ray * gFade(2.4);
  // a line of glue against the wood and against the white felt
  diffuseColor.rgb *= mix(0.4, 1.0, smoothstep(0.0, 0.12, deep) * smoothstep(0.0, 0.07, 1.0 - deep));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.07, 0.04, 0.03);`;

/*
 * The heads stand just under 230 wires: at full strength the key light stripes them like a
 * towel. They take the strings' shadows at a little over half, as under a photographer's fill.
 * (A macro, so the other shader patches still find their includes.)
 */
function softenShadows(material) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>
#ifdef USE_SHADOWMAP
float grandFillShadow(sampler2D map, vec2 size, float strength, float bias, float radius, vec4 coord) {
  return mix(1.0, getShadow(map, size, strength, bias, radius, coord), 0.58);
}
#define getShadow grandFillShadow
#endif`);
  };
  material.customProgramCacheKey = () => `${key}|fill`;
}

/** Everything of one hammer, in hammer space. */
function hammerParts(nt, lod, rng) {
  const h = nt.hammer;
  const shank = h.shank;
  const [nu, nv, mouldSeg, shankSeg, knuckleSeg, rows] = RES[lod];
  const P = profilesFor(nt.note, h, nu);
  const B = headBuilder(h, P.L2, shank);
  const count = nt.stringIds.length;
  const spacing = unisonSpacing(count);
  const offsets = nt.stringIds.map((_, k) => (k - (count - 1) / 2) * spacing);
  const depth = 0.3 + rng() * 0.16;
  const jitter = offsets.map(() => (rng() - 0.5) * 0.3);
  // years of playing leave a groove under every string
  const wear = (x, y) => {
    const crown = smooth(h.rise - 4.5, h.rise - 0.3, y);
    if (crown <= 0) return 0;
    let d = 0;
    offsets.forEach((o, k) => { d = Math.max(d, Math.exp(-(((x - o - jitter[k]) / 0.55) ** 2))); });
    return d * depth * crown;
  };
  const soft = (g) => tag(g, nt.note, h.rise, 1, -shank);
  const hard = (g) => tag(g, nt.note, h.rise, 0, -shank);
  const lay = { arcs: P.arcs, note: nt.note };
  const felt = [
    soft(B.skin(P.outer, nv, { wear, ...lay })),
    ...B.caps(P.outer, P.inner, { rows, ...lay }).map(soft),
    ...B.ends(P.outer, P.inner, nv, lay).map(hard),
  ];
  const under = B.caps(P.inner, P.core, { rows, ...lay }).map((g) => colourise(soft(g), h.colour));
  const wood = [
    hard(B.skin(P.moulding, mouldSeg, { width: h.width - 0.35, closed: true })),
    ...B.caps(P.moulding, null, { width: h.width - 0.35 }).map(hard),
  ];
  // the round shank into the moulding, with the collar where it is glued
  const stem = [];
  const len = shank - P.L2 * 0.25 - 4;
  const sg = new THREE.CylinderGeometry(2.3, 3.05, len, shankSeg, 1, true);
  sg.rotateX(-Math.PI / 2);
  sg.translate(0, 0, -4 - len / 2);
  stem.push(hard(normalise(sg)));
  const collar = new THREE.CylinderGeometry(2.62, 2.72, 1.5, shankSeg, 1, false);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, 0, -shank + P.L2 * 0.66);
  stem.push(hard(normalise(collar)));
  const leather = [];
  const bush = [];
  const wire = [];
  const knuckle = new THREE.CylinderGeometry(3.7, 3.7, 6.4, knuckleSeg);
  knuckle.rotateZ(Math.PI / 2);
  knuckle.translate(0, -4.4, -18);
  leather.push(hard(normalise(knuckle)));
  if (lod < 2) {
    const cloth = new THREE.CylinderGeometry(2.1, 2.1, 6.7, 12);
    cloth.rotateZ(Math.PI / 2);
    cloth.translate(0, -4.4, -18);
    bush.push(hard(normalise(cloth)));
    if (nt.note <= 28) {
      // the staple that holds the thick bass felt to the moulding
      const y = h.rise * 0.33;
      for (const side of [-1, 1]) {
        const x = side * (h.width / 2 + 0.05);
        wire.push(hard(normalise(rod([x, y, -shank - P.L2 * 0.8], [x, y, -shank + P.L2 * 0.8], 0.32, 8))));
      }
    }
  }
  return { felt, under, wood, stem, leather, bush, wire, profiles: P, builder: B };
}

/** Loose wool fibres: tiny curved ribbons rooted on the felt. */
function fibres(nt, parts, rng, amount) {
  const h = nt.hammer;
  const { profiles: P, builder: B } = parts;
  const pos = [], nor = [], idx = [];
  const prof = P.outer;
  const root = new THREE.Vector3(), n = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), mid = new THREE.Vector3(), tip = new THREE.Vector3();
  const push = (p, q) => { pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); };
  for (let k = 0; k < amount; k++) {
    const t = 1 + rng() * (prof.length - 3);
    const i = Math.floor(t), f = t - i;
    const a = prof[i], b = prof[i + 1];
    const z = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
    let tz = b.x - a.x, ty = b.y - a.y;
    const tl = Math.hypot(tz, ty) || 1;
    tz /= tl; ty /= tl;
    // outward from the head
    let nz = -ty, ny = tz;
    if (nz * z + ny * (y - B.centre.y) < 0) { nz = -nz; ny = -ny; }
    let x, e;
    const onSide = rng() < 0.2;
    if (onSide) {
      // standing off the side faces, just inside the edge
      const s = rng() < 0.5 ? -1 : 1;
      x = (s * h.width) / 2;
      const depth = rng() * 3.6;
      root.set(x, y - ny * (B.re + depth), z - nz * (B.re + depth) - h.shank);
      n.set(s, 0, 0);
    } else {
      x = (rng() - 0.5) * (h.width - 0.3);
      e = B.edge(x, h.width);
      const dx = z, dy = y - B.centre.y, l = Math.hypot(dx, dy) || 1;
      root.set(x, y - (dy / l) * e, z - (dx / l) * e - h.shank);
      n.set(x > h.width / 2 - B.re ? 0.6 : x < -h.width / 2 + B.re ? -0.6 : 0, ny, nz).normalize();
    }
    d.set(n.x + (rng() - 0.5) * 1.9, n.y + (rng() - 0.5) * 1.9, n.z + (rng() - 0.5) * 1.9).normalize();
    if (d.dot(n) < 0.1) d.addScaledVector(n, 0.9).normalize();
    const len = 0.12 + rng() ** 2.5 * (y > h.rise - 1.5 ? 0.22 : 0.6);
    const wdt = 0.008 + rng() * 0.009;
    side.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(d).normalize().multiplyScalar(wdt);
    mid.copy(root).addScaledVector(d, len * 0.55);
    tip.copy(mid).addScaledVector(d, len * 0.45);
    tip.x += (rng() - 0.5) * len * 0.7;
    tip.y += (rng() - 0.5) * len * 0.7 - len * 0.12;
    tip.z += (rng() - 0.5) * len * 0.7;
    const base = pos.length / 3;
    push(root.clone().add(side), n);
    push(root.clone().sub(side), n);
    push(mid.clone().addScaledVector(side, 0.65), n);
    push(mid.clone().addScaledVector(side, -0.65), n);
    push(tip, n);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  return tag(toGeometry(pos, idx, nor), nt.note, h.rise, 1, -h.shank);
}

export function createHammers(ctx, pose) {
  const { materials: M, layout, quality } = ctx;
  const live = quality === 'live';
  const group = new THREE.Group();
  group.name = 'hammers';
  const CHUNK = 8;
  const heroNote = ctx.score?.notes?.[0]?.note ?? 56;
  const fuzzy = new Set();
  if (!live) {
    for (let n = heroNote - 3; n <= heroNote + 3; n++) fuzzy.add(n);
    for (let n = 46; n <= 52; n++) fuzzy.add(n);
  }

  const underBase = M.get('felt', 'instanced');
  const chunks = [];
  for (let first = 1; first <= 88; first += CHUNK) {
    const notes = [];
    for (let n = first; n < first + CHUNK && n <= 88; n++) notes.push(n);
    const centre = new THREE.Vector3();
    for (const n of notes) centre.add(new THREE.Vector3(...layout.notes[n - 1].strike));
    centre.divideScalar(notes.length);
    const lods = [];
    // live skips the finest tier; the middle one still resolves the grooves under the wires
    for (let lod = live ? 1 : 0; lod < 3; lod++) {
      const bag = { felt: [], under: [], wood: [], stem: [], leather: [], bush: [], wire: [], fuzz: [] };
      for (const n of notes) {
        const nt = layout.notes[n - 1];
        const parts = hammerParts(nt, lod, ctx.rng(`hammer${n}`));
        for (const k of Object.keys(bag)) if (parts[k]) bag[k].push(...parts[k]);
        if (lod === 0 && fuzzy.has(n)) {
          const amount = Math.abs(n - heroNote) <= 1 ? 6500 : 2200;
          bag.fuzz.push(fibres(nt, parts, ctx.rng(`fuzz${n}`), amount));
        }
      }
      const g = new THREE.Group();
      const add = (list, material, mode, options) => {
        if (!list.length) return null;
        const mesh = posedMesh(ctx, pose, material, merge(list), mode, notes, { ...options, crease: lod === 0 });
        mesh.name = `hammer-${first}-${lod}`;
        softenShadows(mesh.material);
        g.add(mesh);
        return mesh;
      };
      add(bag.felt, M.get('felt', 'hammer', { uNeedle: 0.12 }), 'felt', { name: 'hammer-felt', ...LAYERS, fragment: FELT_FRAGMENT });
      const under = add(bag.under, underBase, 'felt', { name: 'hammer-under', ...LAYERS, fragment: UNDER_FRAGMENT });
      if (under) {
        under.material.vertexColors = true;
        under.material.needsUpdate = true;
      }
      // hornbeam moulding, its grain up the wedge; the shank's grain runs along it
      add(bag.wood, M.get('hardwood', 'maple', { color: [0.50, 0.255, 0.095], uDark: [0.27, 0.115, 0.038], uAxis: [0, 1, 0.14], clearcoat: 0.35 }), 'hammer');
      add(bag.stem, M.get('hardwood', 'maple', { uAxis: [0, 0, 1] }), 'hammer');
      add(bag.leather, M.get('felt', { color: '#a9754a' }), 'hammer');
      add(bag.bush, M.get('redCloth'), 'hammer');
      add(bag.wire, M.get('brass', 'old'), 'hammer');
      // fibres are lit as part of the surface they stand on, front or back
      const fz = add(bag.fuzz, M.get('felt', { color: '#f4efe2' }, { side: 'double' }), 'felt', { fragment: 'normal = normalize(vNormal);\n/* fuzz */' });
      if (fz) {
        fz.userData.castShadow = false;
        fz.userData.receiveShadow = false;
      }
      group.add(g);
      lods.push({ lod, g });
    }
    chunks.push({ centre, lods });
  }

  function update(state) {
    const c = state.camera.position;
    for (const ch of chunks) {
      const d = Math.hypot(c.x - ch.centre.x, c.y - ch.centre.y, c.z - ch.centre.z);
      const want = Math.max(d < 120 ? 0 : d < 430 ? 1 : 2, ch.lods[0].lod);
      for (const l of ch.lods) l.g.visible = l.lod === want;
    }
  }
  return { group, update };
}
