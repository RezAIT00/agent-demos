/* the page's icons uncoil into creatures made of their own strokes; its avatars rise as moons */
const Creatures = (() => {
  const K = 36;                                   // points along every strand
  const TAU = U.TAU;
  const bez = (p, u) => {                         // cubic bezier in 3D
    const a = 1 - u;
    return [0, 1, 2].map(i => a * a * a * p[0][i] + 3 * a * a * u * p[1][i] + 3 * a * u * u * p[2][i] + u * u * u * p[3][i]);
  };
  const curve = (...p) => { const out = []; for (let i = 0; i < K; i++) out.push(bez(p, i / (K - 1))); return out; };
  const chain = (...segs) => { const out = []; for (let i = 0; i < K; i++) { const x = i / (K - 1) * segs.length, s = Math.min(segs.length - 1, Math.floor(x)); out.push(bez(segs[s], x - s)); } return out; };
  const mirrorZ = s => s.map(p => [p[0], p[1], -p[2]]);
  const strand = (pts, w = 1, tag = 0) => ({ pts, w, tag });
  const both = (pts, w, tag) => [strand(pts, w, tag), strand(mirrorZ(pts), w, tag)];

  // body drawn as meridians: top, belly and flanks (x forward, y up, z right, length 1)
  function hull(top, belly, flank, w = 1) {
    return [strand(chain(...top), w * 1.1), strand(chain(...belly), w), ...both(chain(...flank), w * 0.75)];
  }

  const SHAPES = {
    whale: () => [
      ...hull(
        [[[0.5, -0.03, 0], [0.48, 0.15, 0], [0.22, 0.17, 0], [0.0, 0.14, 0]], [[0.0, 0.14, 0], [-0.2, 0.1, 0], [-0.34, 0.03, 0], [-0.46, 0.02, 0]]],
        [[[0.5, -0.03, 0], [0.44, -0.14, 0], [0.2, -0.2, 0], [0.0, -0.17, 0]], [[0.0, -0.17, 0], [-0.2, -0.13, 0], [-0.34, -0.03, 0], [-0.46, 0.0, 0]]],
        [[[0.5, -0.03, 0], [0.42, 0.0, 0.15], [0.2, 0.01, 0.17], [0.0, 0.0, 0.14]], [[0.0, 0.0, 0.14], [-0.2, 0.0, 0.09], [-0.34, 0.01, 0.025], [-0.46, 0.01, 0]]]),
      ...both(chain([[-0.45, 0.01, 0], [-0.5, 0.02, 0.07], [-0.54, 0.02, 0.17], [-0.66, 0.03, 0.2]], [[-0.66, 0.03, 0.2], [-0.58, 0.01, 0.1], [-0.57, 0.01, 0.05], [-0.52, 0.01, 0]]), 1, 1),
      ...both(chain([[0.2, -0.1, 0.13], [0.12, -0.16, 0.3], [-0.02, -0.24, 0.38], [-0.14, -0.25, 0.42]], [[-0.14, -0.25, 0.42], [-0.03, -0.18, 0.28], [0.03, -0.14, 0.2], [0.09, -0.12, 0.13]]), 0.9, 2),
      ...both(curve([0.49, -0.045, 0.01], [0.4, -0.08, 0.12], [0.28, -0.06, 0.16], [0.2, -0.03, 0.17]), 0.6),
      ...both(curve([0.42, -0.12, 0.06], [0.25, -0.185, 0.09], [0.05, -0.17, 0.09], [-0.16, -0.1, 0.045]), 0.4),
      strand(curve([0.42, -0.14, 0.0], [0.25, -0.2, 0.03], [0.1, -0.19, 0.04], [-0.08, -0.15, 0.02]), 0.4),
    ],
    manta: () => [
      ...both(chain([[0.3, 0, 0.07], [0.22, 0.01, 0.22], [0.1, 0, 0.45], [-0.08, 0, 0.7]], [[-0.08, 0, 0.7], [-0.1, 0, 0.48], [-0.14, 0, 0.3], [-0.25, 0, 0.1]]), 1.1, 3),
      ...both(curve([0.18, 0.02, 0.06], [0.1, 0.02, 0.24], [0.02, 0.01, 0.42], [-0.07, 0, 0.62]), 0.5, 3),
      ...both(curve([0.02, 0.03, 0.05], [-0.04, 0.02, 0.18], [-0.08, 0.01, 0.3], [-0.1, 0, 0.45]), 0.5, 3),
      ...both(curve([-0.12, 0.02, 0.04], [-0.16, 0.01, 0.09], [-0.18, 0.0, 0.16], [-0.17, 0, 0.25]), 0.45, 3),
      ...both(curve([0.3, 0, 0.07], [0.4, 0, 0.11], [0.43, -0.03, 0.08], [0.37, -0.06, 0.05]), 0.8),
      strand(curve([0.3, 0.0, -0.07], [0.33, 0.03, -0.03], [0.33, 0.03, 0.03], [0.3, 0.0, 0.07]), 0.8),
      strand(curve([0.28, 0.04, 0], [0.05, 0.11, 0], [-0.15, 0.06, 0], [-0.27, 0, 0]), 1),
      ...both(curve([-0.25, 0, 0.1], [-0.27, 0, 0.05], [-0.29, 0, 0.02], [-0.3, 0, 0]), 0.8),
      strand(curve([-0.28, 0, 0], [-0.45, 0.0, 0.01], [-0.62, 0.02, -0.02], [-0.82, 0.01, 0.01]), 0.45, 4),
    ],
    bird: () => [
      ...both(chain([[0.14, 0.02, 0.05], [0.2, 0.06, 0.24], [0.14, 0.09, 0.45], [-0.02, 0.07, 0.72]], [[-0.02, 0.07, 0.72], [-0.12, 0.05, 0.62], [-0.2, 0.04, 0.5], [-0.24, 0.03, 0.4]]), 1.1, 5),
      ...both(chain([[-0.24, 0.03, 0.4], [-0.14, 0.02, 0.33], [-0.18, 0.02, 0.26], [-0.2, 0.01, 0.22]], [[-0.2, 0.01, 0.22], [-0.1, 0.01, 0.17], [-0.12, 0.0, 0.1], [-0.12, 0.0, 0.05]]), 0.8, 5),
      ...both(curve([0.1, 0.04, 0.06], [0.1, 0.07, 0.25], [0.04, 0.08, 0.42], [-0.18, 0.05, 0.53]), 0.55, 5),
      ...both(curve([0.03, 0.04, 0.06], [0.0, 0.06, 0.2], [-0.08, 0.05, 0.3], [-0.2, 0.03, 0.38]), 0.5, 5),
      ...hull(
        [[[0.34, 0.05, 0], [0.27, 0.13, 0], [0.18, 0.1, 0], [0.08, 0.08, 0]], [[0.08, 0.08, 0], [-0.08, 0.07, 0], [-0.18, 0.02, 0], [-0.28, 0.01, 0]]],
        [[[0.34, 0.05, 0], [0.26, 0.0, 0], [0.2, -0.07, 0], [0.04, -0.09, 0]], [[0.04, -0.09, 0], [-0.1, -0.09, 0], [-0.18, -0.03, 0], [-0.28, -0.01, 0]]],
        [[[0.34, 0.05, 0], [0.24, 0.03, 0.06], [0.14, 0.0, 0.08], [0.02, 0.0, 0.07]], [[0.02, 0.0, 0.07], [-0.1, 0.0, 0.06], [-0.2, 0.0, 0.03], [-0.28, 0.0, 0]]]),
      strand(curve([0.34, 0.06, 0], [0.38, 0.055, 0], [0.41, 0.045, 0], [0.45, 0.03, 0]), 1),
      ...both(curve([-0.27, 0.0, 0.01], [-0.4, 0.0, 0.05], [-0.52, 0.01, 0.13], [-0.66, 0.02, 0.19]), 0.85),
      ...both(curve([-0.27, 0.0, 0.0], [-0.36, 0.0, 0.02], [-0.44, 0.0, 0.04], [-0.52, 0.0, 0.05]), 0.6),
    ],
    butterfly: () => [
      ...both(chain([[0.04, 0, 0.03], [0.24, 0, 0.14], [0.46, 0, 0.34], [0.4, 0, 0.56]], [[0.4, 0, 0.56], [0.34, 0, 0.66], [0.12, 0, 0.46], [0.02, 0, 0.04]]), 1.1, 6),
      ...both(chain([[0.0, 0, 0.04], [-0.08, 0, 0.3], [-0.14, 0, 0.5], [-0.3, 0, 0.42]], [[-0.3, 0, 0.42], [-0.46, 0, 0.32], [-0.3, 0, 0.1], [-0.04, 0, 0.03]]), 1, 6),
      ...both(curve([0.03, 0, 0.04], [0.14, 0, 0.17], [0.28, 0, 0.32], [0.37, 0, 0.5]), 0.5, 6),
      ...both(curve([0.02, 0, 0.05], [0.07, 0, 0.2], [0.14, 0, 0.34], [0.2, 0, 0.47]), 0.45, 6),
      ...both(curve([-0.01, 0, 0.05], [-0.08, 0, 0.18], [-0.18, 0, 0.28], [-0.29, 0, 0.36]), 0.45, 6),
      ...both(chain([[0.22, 0, 0.26], [0.34, 0, 0.3], [0.36, 0, 0.4], [0.3, 0, 0.46]], [[0.3, 0, 0.46], [0.24, 0, 0.42], [0.18, 0, 0.34], [0.22, 0, 0.26]]), 0.5, 6),
      strand(curve([0.2, 0.02, 0], [0.05, 0.03, 0], [-0.15, 0.02, 0], [-0.34, 0, 0]), 1.8),
      ...both(curve([0.2, 0.02, 0.01], [0.3, 0.05, 0.03], [0.38, 0.1, 0.1], [0.45, 0.09, 0.15]), 0.4),
    ],
    turtle: () => [
      ...both(chain([[0.26, 0.04, 0], [0.24, 0.03, 0.24], [0.05, 0.02, 0.3], [-0.14, 0.02, 0.25]], [[-0.14, 0.02, 0.25], [-0.28, 0.02, 0.19], [-0.34, 0.02, 0.08], [-0.36, 0.02, 0]]), 1.2),
      strand(curve([0.26, 0.04, 0], [0.12, 0.2, 0], [-0.18, 0.21, 0], [-0.36, 0.02, 0]), 1),
      ...both(curve([0.22, 0.06, 0.09], [0.1, 0.17, 0.15], [-0.14, 0.17, 0.15], [-0.3, 0.05, 0.08]), 0.7),
      strand(curve([0.1, 0.15, -0.14], [0.14, 0.2, -0.05], [0.14, 0.2, 0.05], [0.1, 0.15, 0.14]), 0.6),
      strand(curve([-0.12, 0.15, -0.15], [-0.09, 0.21, -0.05], [-0.09, 0.21, 0.05], [-0.12, 0.15, 0.15]), 0.6),
      ...both(chain([[0.26, 0.02, 0.04], [0.34, 0.03, 0.07], [0.47, 0.05, 0.08], [0.49, 0.04, 0.0]], [[0.49, 0.04, 0.0], [0.45, -0.02, 0], [0.32, -0.02, 0.03], [0.24, -0.02, 0.03]]), 0.9),
      ...both(chain([[0.16, 0, 0.26], [0.22, 0, 0.42], [0.1, 0, 0.58], [-0.14, 0, 0.62]], [[-0.14, 0, 0.62], [0.0, 0, 0.5], [0.02, 0, 0.36], [0.02, 0, 0.29]]), 1, 7),
      ...both(chain([[-0.24, 0, 0.18], [-0.32, 0, 0.26], [-0.42, 0, 0.34], [-0.52, 0, 0.3]], [[-0.52, 0, 0.3], [-0.46, 0, 0.24], [-0.4, 0, 0.16], [-0.32, 0, 0.1]]), 0.9, 8),
    ],
    fish: () => [
      ...hull(
        [[[0.45, 0, 0], [0.36, 0.17, 0], [0.12, 0.22, 0], [-0.02, 0.18, 0]], [[-0.02, 0.18, 0], [-0.18, 0.13, 0], [-0.26, 0.04, 0], [-0.32, 0.035, 0]]],
        [[[0.45, 0, 0], [0.36, -0.13, 0], [0.12, -0.19, 0], [-0.02, -0.16, 0]], [[-0.02, -0.16, 0], [-0.18, -0.11, 0], [-0.26, -0.04, 0], [-0.32, -0.035, 0]]],
        [[[0.45, 0, 0], [0.34, 0.0, 0.09], [0.12, 0.0, 0.11], [-0.02, 0.0, 0.09]], [[-0.02, 0.0, 0.09], [-0.16, 0.0, 0.06], [-0.26, 0.0, 0.02], [-0.32, 0.0, 0]]]),
      strand(chain([[-0.31, 0.035, 0], [-0.4, 0.07, 0], [-0.46, 0.16, 0], [-0.58, 0.22, 0]], [[-0.58, 0.22, 0], [-0.5, 0.06, 0], [-0.5, -0.06, 0], [-0.58, -0.22, 0]]), 1, 4),
      strand(curve([-0.58, -0.22, 0], [-0.46, -0.16, 0], [-0.4, -0.07, 0], [-0.31, -0.035, 0]), 1, 4),
      strand(curve([0.14, 0.2, 0], [0.04, 0.34, 0], [-0.1, 0.3, 0], [-0.14, 0.14, 0]), 0.8),
      ...both(curve([0.22, 0.12, 0.075], [0.15, 0.05, 0.12], [0.15, -0.05, 0.12], [0.22, -0.11, 0.07]), 0.6),
      ...both(curve([0.12, -0.05, 0.1], [0.04, -0.12, 0.22], [-0.06, -0.14, 0.24], [-0.02, -0.07, 0.09]), 0.6),
      ...both(chain([[0.34, 0.06, 0.065], [0.36, 0.085, 0.07], [0.38, 0.06, 0.07], [0.36, 0.04, 0.072]], [[0.36, 0.04, 0.072], [0.33, 0.035, 0.07], [0.32, 0.055, 0.067], [0.34, 0.06, 0.065]]), 0.7),
    ],
    swift: () => [
      ...both(curve([0.12, 0, 0.02], [0.16, 0.02, 0.22], [0.02, 0.03, 0.42], [-0.28, 0.01, 0.6]), 1.2, 5),
      ...both(curve([-0.28, 0.01, 0.6], [-0.1, 0.01, 0.4], [-0.07, 0, 0.18], [-0.07, 0, 0.03]), 0.8, 5),
      strand(curve([0.24, 0, 0], [0.12, 0.04, 0], [-0.1, 0.02, 0], [-0.2, 0, 0]), 1.6),
      ...both(curve([-0.18, 0, 0.01], [-0.28, 0, 0.04], [-0.34, 0, 0.1], [-0.42, 0, 0.14]), 0.9),
    ],
    jelly: () => {
      const out = [];
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU, c = Math.cos(a), s = Math.sin(a);
        out.push(strand(curve([0.0, 0.34, 0], [0.22 * c, 0.34, 0.22 * s], [0.36 * c, 0.18, 0.36 * s], [0.33 * c, -0.02, 0.33 * s]), 0.7, 9));
      }
      for (let k = 0; k < 2; k++) {
        const pts = [];
        for (let i = 0; i < K; i++) { const a = i / (K - 1) * TAU, rr = (k ? 0.2 : 0.33) * (1 + (k ? 0 : 0.03 * Math.sin(a * 8))); pts.push([Math.cos(a) * rr, k ? 0.26 : -0.02, Math.sin(a) * rr]); }
        out.push(strand(pts, k ? 0.4 : 0.9, 9));
      }
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * TAU, rr = 0.08 + (i % 3) * 0.08, c = Math.cos(a) * rr, s = Math.sin(a) * rr;
        out.push(strand(curve([c, 0.0, s], [c * 1.5, -0.3, s * 1.5], [c * 0.5, -0.55, s * 0.5], [c * 1.3, -0.95 - (i % 3) * 0.1, s * 1.3]), 0.38, 10));
      }
      return out;
    },
    mark: () => {
      const petal = a => {
        const c = Math.cos(a), s = Math.sin(a), R = (x, y) => [x * c - y * s, x * s + y * c, 0];
        return strand(chain([R(0, 0.06), R(0.16, 0.2), R(0.1, 0.46), R(0, 0.5)], [R(0, 0.5), R(-0.1, 0.46), R(-0.16, 0.2), R(0, 0.06)]), 1.4);
      };
      return [petal(0), petal(Math.PI / 2), petal(Math.PI), petal(-Math.PI / 2)];
    },
  };
  SHAPES.minnow = SHAPES.fish;

  // surfaces stretched between strands: [a, b, how]  0: side by side, 1: fill a's own loop, 2: b reversed
  const body = (t, b, l, r) => [[t, l, 0], [l, b, 0], [t, r, 0], [r, b, 0]];
  const fold = (...i) => i.map(k => [k, k, 1]);
  const SKINS = {
    whale: [...body(0, 1, 2, 3), ...fold(4, 5, 6, 7)],
    manta: fold(0, 1),
    bird: [[0, 2, 2], [1, 3, 2], ...body(8, 9, 10, 11), [13, 15, 0], [14, 16, 0]],
    butterfly: fold(0, 1, 2, 3),
    turtle: [[0, 3, 0], [3, 2, 0], [2, 4, 0], [4, 1, 0], ...fold(9, 10, 11, 12)],
    fish: [...body(0, 1, 2, 3), [4, 5, 2], ...fold(6)],
    swift: [[0, 2, 2], [1, 3, 2]],
    jelly: [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i, (i + 1) % 8, 0]),
    mark: fold(0, 1, 2, 3),
  };
  SKINS.minnow = SKINS.fish;

  const SKIN_VERT = `
    in vec3 position; in vec4 aColor; in vec2 aUv;
    out vec3 vW; out vec4 vColor; out vec2 vUv;
    void main(){ vW = position; vColor = aColor; vUv = aUv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); if (aColor.a <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`;
  const SKIN_FRAG = `
    in vec3 vW; in vec4 vColor; in vec2 vUv;
    ${Shade.COMMON}
    void main(){
      vec3 V = normalize(uCamPos - vW);
      vec3 N = normalize(cross(dFdx(vW), dFdy(vW)));
      if (dot(N, V) < 0.0) N = -N;
      float nv = max(dot(N, V), 0.0);
      float F = fresnel(nv, 0.06);
      float edge = pow(abs(vUv.y * 2.0 - 1.0), 3.0);
      float vein = pow(abs(sin(vUv.x * 62.0 + sin(vUv.y * 9.0) * 1.6)), 30.0);
      vec3 col = vColor.rgb * (0.14 + 0.55 * edge + 0.3 * (1.0 - nv) + 0.16 * vein) + envColor(reflect(-V, N), 0.08) * F * 0.7;
      col += vColor.rgb * pow(max(dot(-V, uSunDir), 0.0), 3.0) * 0.45;
      col = applyFog(col, vW);
      float a = (0.34 + 0.3 * edge + F * 0.4) * vColor.a;
      outColor = vec4(col * a * 1.25, a * 0.72);
    }`;

  // how each kind moves, applied in place to a local point
  function animate(kind, tag, p, t, ph) {
    const [x, y, z] = p;
    switch (kind) {
      case 'whale': { const w = Math.max(0, 0.25 - x); p[1] = y + Math.sin(t * 1.9 + x * 4.2 + ph) * 0.11 * w * w + Math.sin(t * 0.95 + ph) * 0.012; if (tag === 2) p[1] += Math.sin(t * 1.3 + ph) * 0.06 * Math.abs(z); break; }
      case 'manta': case 'turtle': case 'bird': case 'swift': {
        const sp = kind === 'bird' ? 5.2 : kind === 'swift' ? 11 : kind === 'turtle' ? 2.1 : 2.5;
        const wing = tag === 3 || tag === 5 || tag === 7 || tag === 8;
        if (wing) {
          const span = Math.max(0, Math.abs(z) - 0.05);
          const a = Math.sin(t * sp + ph - span * (kind === 'manta' ? 3.4 : 2.0) + (tag === 8 ? 2.4 : 0)) * (kind === 'swift' ? 0.7 : kind === 'bird' ? 0.62 : 0.42) * Math.min(1, span * 2.2);
          p[1] = y + Math.sin(a) * span; p[2] = Math.sign(z) * (Math.abs(z) - span * (1 - Math.cos(a)));
        }
        if (tag === 4) p[2] += Math.sin(t * 2.1 + x * 7 + ph) * 0.03 * (-x);
        p[1] += Math.sin(t * sp + ph + 1.8) * 0.025;
        break;
      }
      case 'butterfly': {
        if (tag === 6) { const a = 0.25 + 0.85 * Math.sin(t * 7.5 + ph); const r = Math.abs(z); p[1] = y + Math.sin(a) * r; p[2] = Math.sign(z) * Math.cos(a) * r; }
        p[1] += Math.sin(t * 7.5 + ph + 2.2) * 0.04;
        break;
      }
      case 'fish': case 'minnow': { const w = Math.max(0, 0.3 - x); p[2] = z + Math.sin(t * (kind === 'minnow' ? 11 : 4.6) + x * 6 + ph) * 0.14 * w * w; break; }
      case 'jelly': {
        const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + ph), 2);
        if (tag === 9) { const k = 1 - 0.2 * beat * (1 - y / 0.34); p[0] = x * k; p[2] = z * k; p[1] = y * (1 + 0.12 * beat); }
        else { const d = Math.max(0, -y); p[0] = x + Math.sin(t * 1.7 + y * 6 + ph) * 0.07 * d; p[2] = z + Math.cos(t * 1.4 + y * 5 + ph) * 0.07 * d; p[1] = y + 0.04 * beat; }
        break;
      }
      case 'mark': break;
    }
    return p;
  }

  // arc-length resampling of an icon's own polyline to K points
  function resample(line) {
    const len = [0];
    for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const total = len[len.length - 1] || 1;
    const out = [];
    let j = 0;
    for (let i = 0; i < K; i++) {
      const s = total * i / (K - 1);
      while (j < line.length - 2 && len[j + 1] < s) j++;
      const f = U.clamp((s - len[j]) / (len[j + 1] - len[j] || 1));
      out.push([line[j][0] + (line[j + 1][0] - line[j][0]) * f, line[j][1] + (line[j + 1][1] - line[j][1]) * f]);
    }
    return out;
  }

  const TUBE_VERT = `
    in vec3 position;
    in vec4 iA, iB, iColor;
    out vec2 vP; out float vLen, vR; out vec4 vColor; out vec3 vW, vSide, vFwd;
    uniform vec3 uCamPos;
    void main(){
      vec3 a = iA.xyz, b = iB.xyz;
      vec3 d = b - a;
      float len = length(d);
      vec3 f = len > 1e-4 ? d / len : vec3(1.0, 0.0, 0.0);
      vec3 mid = (a + b) * 0.5, view = normalize(uCamPos - mid);
      vec3 side = cross(f, view);
      side = dot(side, side) > 1e-6 ? normalize(side) : vec3(0.0, 1.0, 0.0);
      float r = max(iA.w, iB.w);
      float halo = r * 3.2;
      float x = mix(-halo, len + halo, position.x), y = (position.y - 0.5) * 2.0 * halo;
      vW = a + f * x + side * y;
      vP = vec2(x, y); vLen = len; vR = mix(iA.w, iB.w, position.x); vColor = iColor; vSide = side; vFwd = view;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      if (r <= 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const TUBE_FRAG = `
    in vec2 vP; in float vLen, vR; in vec4 vColor; in vec3 vW, vSide, vFwd;
    ${Shade.COMMON}
    void main(){
      float dx = vP.x - clamp(vP.x, 0.0, vLen);
      float d = length(vec2(dx, vP.y));
      float fw = fwidth(vP.y) + 1e-4;
      float core = 1.0 - smoothstep(vR - fw, vR + fw, d);
      float s = clamp(vP.y / max(vR, 1e-3), -1.0, 1.0);
      vec3 N = normalize(vSide * s + normalize(vFwd) * sqrt(max(0.0, 1.0 - s * s)));
      vec3 V = normalize(uCamPos - vW);
      vec3 base = vColor.rgb;
      vec3 col = shade(vW, N, V, base, 0.22, 0.0, 0.06);
      col += base * vColor.a * (0.55 + 0.9 * pow(max(dot(N, V), 0.0), 2.0)) + vec3(1.0) * pow(max(dot(N, V), 0.0), 24.0) * vColor.a * 0.5;
      col += (base + uSunColor * 0.3) * pow(1.0 - max(dot(N, V), 0.0), 2.0) * 0.7;
      col = mix(base, col, uLit);
      col = applyFog(col, vW);
      // light spilling around the tube
      float spill = exp(-max(d - vR, 0.0) / max(vR * 0.85, 0.5)) * (1.0 - core) * vColor.a * 0.17 * uLit;
      float a = core;
      outColor = vec4(col * a + base * spill, a);
    }`;

  const MOON_VERT = `
    in vec3 position;
    in vec4 iPos, iUV, iFx;
    uniform vec3 uCamPos;
    out vec3 vN, vW, vL; out vec4 vUV, vFx;
    void main(){
      vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), back = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
      // the disc inflates into a sphere facing the eye
      vec3 r = normalize(mix(vec3(1.0, 0.0, 0.0), right, iFx.y)), u = normalize(mix(vec3(0.0, 1.0, 0.0), up, iFx.y)), b = normalize(mix(vec3(0.0, 0.0, 1.0), back, iFx.y));
      vec3 p = r * position.x + u * position.y + b * position.z * iFx.y;
      vW = iPos.xyz + p * iPos.w;
      vN = position; vL = vec3(r.x, u.x, b.x); vUV = iUV; vFx = iFx;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      if (iFx.x <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const MOON_FRAG = `
    in vec3 vN, vW, vL; in vec4 vUV, vFx;
    ${Shade.COMMON}
    ${Shade.NOISE}
    uniform sampler2D uA0, uA1;
    void main(){
      vec3 n = normalize(vN);
      vec2 uv = vUV.xy + (n.xy * vec2(0.5, -0.5) * 0.96 + 0.5) * vUV.zw;
      vec4 t = vFx.w < 0.5 ? textureLod(uA0, uv, 0.0) : textureLod(uA1, uv, 0.0);
      vec3 base = toLinear(t.rgb / max(t.a, 0.001));
      // seas, craters and ridges over the avatar's own gradient
      vec3 q = n * 3.1 + vFx.z * 9.0;
      float sea = vnoise3(q) * 0.6 + vnoise3(q * 2.3) * 0.3 + vnoise3(q * 5.1) * 0.1;
      float crater = 0.0; vec3 bump = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float sc = 4.0 + float(i) * 6.0;
        vec3 c = n * sc + vFx.z * 5.0;
        vec3 id = floor(c), f = fract(c) - 0.5;
        float h = h13(id);
        float rr = 0.18 + 0.26 * h13(id + 7.0);
        float dd = length(f);
        if (h > 0.55) { float rim = exp(-pow((dd - rr) * 11.0, 2.0)), bowl = smoothstep(rr, 0.0, dd); crater += (rim * 0.22 - bowl * 0.18) / (1.0 + float(i) * 0.6); bump += normalize(f + 1e-4) * (rim * 0.5) * sign(rr - dd) / (1.0 + float(i)); }
      }
      vec3 N = normalize(vec3(n.xy - bump.xy * 0.45, n.z));
      vec3 L = normalize(vec3(-0.82, 0.3, 0.42));
      float lam = max(dot(N, L), 0.0);
      float day = smoothstep(-0.04, 0.22, dot(n, L));
      vec3 albedo = base * (0.62 + 0.55 * sea + crater);
      vec3 col = albedo * (lam * 1.55 * day + 0.012) + base * uHorizon * 0.055;
      // a thin breath of air on the limb
      float rim = pow(1.0 - max(n.z, 0.0), 3.0);
      col += mix(base, vec3(0.6, 0.7, 1.0), 0.4) * rim * (0.15 + 0.7 * day);
      col = mix(base, col, uLit * vFx.y);
      col = mix(col, applyFog(col, vW), 0.25);
      float edge = smoothstep(0.0, 0.06, n.z) + vFx.y;
      float a = t.a * vFx.x * clamp(edge, 0.0, 1.0);
      outColor = vec4(col * a, a);
    }`;

  function create(core, dir, shared, sheets) {
    const { THREE, model, painted, textures } = core;
    const Kt = dir.K, sm = U.smoother;
    const brand = U.hexLin('#6d70f2');
    const rnd = U.rng(63);

    /* ---------- creatures from icons ---------- */
    const icons = sheets.items.filter(i => i.role === 'icon' && i.part.creature);
    const list = [];
    const counts = {};
    for (const it of icons) {
      const part = it.part;
      let kind = part.creature;
      counts[kind] = (counts[kind] || 0) + 1;
      if (kind === 'mark' && counts.mark > 1) kind = 'minnow';
      const strands = SHAPES[kind]();
      const own = [];
      for (const s of part.shapes) for (const line of Measure.samplePath(s.d, 0.35)) if (line.length > 1) own.push({ pts: resample(line), color: (s.stroke && s.stroke[3] > 0 ? s.stroke : s.fill) || [0.33, 0.34, 0.9, 1], width: s.stroke && s.stroke[3] > 0 ? s.width : 1.2 });
      if (!own.length) continue;
      const [vx, vy, vw, vh] = part.vb;
      const scale = Math.min(part.w / vw, part.h / vh);
      const col = own[0].color;
      let color = [U.lin(col[0]), U.lin(col[1]), U.lin(col[2])];
      // greys take the brand's light once they are alive
      const spread = Math.max(...color) - Math.min(...color);
      const alive = spread < 0.12 || Math.max(...color) < 0.15 ? null : color;
      list.push({ it, part, kind, strands, own, scale, vb: [vx, vy, vw, vh], iconColor: color, alive, seat: counts[part.creature] - 1, phase: rnd() * TAU, d: rnd() });
    }
    const PALETTE = ['#38bdf8', '#ff7a59', '#ffb938', '#38bdf8', '#10b9a6', '#f45ba0', '#8b5cf6'].map(U.hexLin);
    list.forEach((c, i) => { if (!c.alive) c.alive = PALETTE[i % PALETTE.length]; });

    // where each creature lives in the world: centre path, size
    const LIFE = {
      whale: { size: 2100, path: t => [-2600 + (t - 30) * 255, 2250 + Math.sin(t * 0.23) * 220, -5200 + Math.sin(t * 0.17) * 500] },
      manta: { size: 1000, path: t => [2300 - (t - 30) * 150, 1250 + Math.sin(t * 0.41) * 190, -3300 - (t - 30) * 70] },
      bird: { size: 640, path: t => [-1150 + Math.sin((t - 28) * 0.34) * 900, 920 + Math.sin(t * 0.63) * 190, -1700 + Math.cos((t - 28) * 0.34) * 1000 - (t - 30) * 120] },
      butterfly: { size: 520, path: t => [620 + Math.sin(t * 0.7) * 260, 520 + Math.sin(t * 1.3) * 110, -1500 - (t - 33) * 230 + Math.cos(t * 0.55) * 240] },
      turtle: { size: 760, path: t => [-1900 + (t - 30) * 55, 640 + Math.sin(t * 0.37) * 120, -4300 + (t - 30) * 40] },
      fish: { size: 620, path: t => [1750 + Math.sin(t * 0.29) * 500, 330 + Math.sin(t * 0.71) * 90, -3900 + Math.cos(t * 0.29) * 900] },
    };
    function life(c, t, out) {
      if (LIFE[c.kind]) { const p = LIFE[c.kind].path(t); out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; return LIFE[c.kind].size; }
      if (c.kind === 'swift') {
        const s = c.seat;
        const a = t * (0.75 + (s % 3) * 0.12) + s * 0.52;
        const centre = s < 6 ? [1720, 2000, -3550] : [-1620, 1500, -2900];
        out[0] = centre[0] + Math.cos(a) * (480 + (s % 4) * 90); out[1] = centre[1] + Math.sin(a * 1.7 + s) * 230 + (s % 5) * 90; out[2] = centre[2] + Math.sin(a) * (480 + (s % 4) * 90);
        return 190 + (s % 3) * 30;
      }
      if (c.kind === 'jelly') {
        const s = c.seat;
        const X = [-3000, -1000, 900, 3100, -2100, 2000][s % 6], Z = [-2400, -6900, -6300, -3900, -900, -800][s % 6];
        out[0] = X + Math.sin(t * 0.21 + s) * 180; out[1] = 380 + (s % 3) * 420 + Math.sin(t * 2.2 + c.phase - 1.2) * 45 + (t - 30) * 12; out[2] = Z + Math.cos(t * 0.17 + s * 2) * 160;
        return 430 + (s % 3) * 90;
      }
      // minnows and the little mark swim together
      const s = c.seat;
      out[0] = -300 + Math.sin(t * 0.8 + s * 0.4) * 520 + s * 120; out[1] = 180 + Math.sin(t * 1.1 + s) * 90 + s * 55; out[2] = -2000 - (t - 33) * 190 + Math.cos(t * 0.8 + s * 0.4) * 420;
      return 190;
    }

    // seats in the flower
    function flowerSeat(c) {
      if (c.kind === 'mark') return { r: 0, ang: Math.PI / 4, size: 430, z: 60 };
      const six = ['fish', 'manta', 'whale', 'turtle', 'bird', 'butterfly'].indexOf(c.kind);
      if (six >= 0) return { r: 1500, ang: six / 6 * TAU + Math.PI / 12, size: 380, z: -40 };
      if (c.kind === 'jelly') return { r: 1500, ang: c.seat / 6 * TAU + Math.PI / 6 + Math.PI / 12, size: 300, z: -80 };
      if (c.kind === 'swift') return { r: 1090, ang: c.seat / 12 * TAU + Math.PI / 12, size: 205, z: 40 };
      return { r: 300, ang: c.seat / 3 * TAU + Math.PI / 6, size: 120, z: 170 };
    }

    // membranes
    let skinVerts = 0;
    for (const c of list) { c.skins = SKINS[c.kind] || []; c.skinAt = skinVerts; skinVerts += c.skins.length * K * 2; c.points = new Float32Array(c.strands.length * K * 3); }
    const skinGeo = new THREE.BufferGeometry();
    const sPos = new THREE.BufferAttribute(new Float32Array(skinVerts * 3), 3), sCol = new THREE.BufferAttribute(new Float32Array(skinVerts * 4), 4), sUv = new THREE.BufferAttribute(new Float32Array(skinVerts * 2), 2);
    sPos.setUsage(THREE.DynamicDrawUsage); sCol.setUsage(THREE.DynamicDrawUsage);
    const sIdx = [];
    for (let s = 0; s < skinVerts / (K * 2); s++) for (let i = 0; i < K - 1; i++) { const a = s * K * 2 + i * 2; sIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    for (let s = 0; s < skinVerts / (K * 2); s++) for (let i = 0; i < K; i++) { sUv.array.set([i / (K - 1), 0], (s * K * 2 + i * 2) * 2); sUv.array.set([i / (K - 1), 1], (s * K * 2 + i * 2 + 1) * 2); }
    skinGeo.setAttribute('position', sPos); skinGeo.setAttribute('aColor', sCol); skinGeo.setAttribute('aUv', sUv); skinGeo.setIndex(sIdx);
    const skins = GL.mesh(THREE, skinGeo, GL.mat(THREE, SKIN_VERT, SKIN_FRAG, { ...shared }, { ...Shade.premultiplied(THREE), depthWrite: false }), 9);

    const segTotal = list.reduce((a, c) => a + c.strands.length * (K - 1), 0);
    const geo = GL.grid(THREE, 1, 1);
    const iA = GL.inst(THREE, geo, 'iA', 4, segTotal), iB = GL.inst(THREE, geo, 'iB', 4, segTotal), iCol = GL.inst(THREE, geo, 'iColor', 4, segTotal);
    geo.instanceCount = segTotal;
    const tubes = GL.mesh(THREE, geo, GL.mat(THREE, TUBE_VERT, TUBE_FRAG, { ...shared }, { ...Shade.premultiplied(THREE) }), 4);

    /* ---------- moons from avatars ---------- */
    const avatars = sheets.items.filter(i => i.role === 'avatar');
    const sphere = new THREE.SphereGeometry(1, 64, 48);
    const mg = new THREE.InstancedBufferGeometry();
    mg.setAttribute('position', sphere.getAttribute('position')); mg.setIndex(sphere.getIndex());
    const M = avatars.length;
    const mPos = GL.inst(THREE, mg, 'iPos', 4, M), mUV = GL.inst(THREE, mg, 'iUV', 4, M, false), mFx = GL.inst(THREE, mg, 'iFx', 4, M);
    mg.instanceCount = M;
    const MOONS = [[-5200, 4300, -14500, 880], [4700, 5600, -17000, 1150], [7400, 2500, -13000, 430], [-8200, 2600, -15500, 520], [2600, 3200, -16500, 300], [-2500, 6900, -19000, 640], [9300, 5200, -18500, 380], [-9800, 6000, -17500, 460]];
    avatars.forEach((a, i) => {
      const sp = painted.sprites.find(s => s.part === a.part);
      const S = core.flat.S;
      const [rx, ry, rw, rh] = a.part.rectDev;
      mUV.array.set([(sp.x + rx - sp.ox) / 4096, (sp.y + ry - sp.oy) / 4096, rw / 4096, rh / 4096], i * 4);
      a.page = sp.page;
    });
    const moons = GL.mesh(THREE, mg, GL.mat(THREE, MOON_VERT, MOON_FRAG, { ...shared, uA0: { value: textures[0] }, uA1: { value: textures[1] || textures[0] } }, { ...Shade.premultiplied(THREE), side: THREE.FrontSide }), 1);

    const v = new THREE.Vector3(), basis = new THREE.Matrix4(), q = new THREE.Quaternion(), qb = new THREE.Quaternion();
    const fwd = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), centre = new THREE.Vector3(), wp = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);
    const P0 = [0, 0, 0], P1 = [0, 0, 0], PM = [0, 0, 0];
    const iconC = new THREE.Vector3(), spot = new THREE.Vector3();
    const pts = new Float32Array(K * 3);
    const lp = [0, 0, 0];

    function update(t, st) {
      let seg = 0;
      for (const c of list) {
        const it = c.it;
        const start = Kt.tOut + 2.0 + c.d * 3.0;
        const rise = sm(start, start + 4.6, t);                 // lifting from the page
        const morph = sm(start + 0.9, start + 4.2, t);          // uncoiling
        const g = sm(Kt.gather0 + c.d * 0.9, Kt.gather0 + c.d * 0.9 + 2.5, t);
        const h = sm(Kt.home0 + c.d * 0.6, Kt.home0 + c.d * 0.6 + 2.15, t);
        const shown = t > Kt.tOut + 1.9 ? (1 - sm(0.93, 1, h)) : 0;
        const nS = c.strands.length;
        if (shown <= 0.001) {
          for (let s = 0; s < nS * (K - 1); s++) iA.array.set([0, 0, 0, 0], (seg + s) * 4), iB.array[(seg + s) * 4 + 3] = 0;
          for (let v0 = 0; v0 < c.skins.length * K * 2; v0++) sCol.array[(c.skinAt + v0) * 4 + 3] = 0;
          seg += nS * (K - 1); continue;
        }

        // living pose: where it is and which way it heads
        const size = life(c, t, P0);
        life(c, t - 0.12, P1); life(c, t + 0.12, PM);
        fwd.set(PM[0] - P1[0], PM[1] - P1[1], PM[2] - P1[2]);
        if (fwd.lengthSq() < 1e-4) fwd.set(1, 0, 0);
        fwd.normalize();
        // it turns toward the visitor
        v.set(st.curPos.x - P0[0], st.curPos.y - P0[1], st.curPos.z - P0[2]);
        const dist = v.length() || 1;
        v.multiplyScalar(1 / dist);
        if (c.kind !== 'jelly') fwd.lerp(v, 0.16 * st.world).normalize();
        centre.set(P0[0], P0[1], P0[2]);
        centre.addScaledVector(v, Math.min(220, dist * 0.06) * st.world);
        fwd.y *= 0.45; fwd.normalize();
        if (c.kind === 'jelly') fwd.set(1, 0, 0);
        side.crossVectors(fwd, Y).normalize(); up.crossVectors(side, fwd).normalize();
        basis.makeBasis(fwd, up, side);
        q.setFromRotationMatrix(basis);
        let sizeNow = size, thick = 1;
        // the flower
        if (g > 0) {
          const seat = flowerSeat(c);
          dir.bloomPoint(seat.r, seat.ang, seat.z, t, wp);
          centre.lerp(wp, g);
          centre.x += Math.sin(Math.PI * g) * Math.cos(c.phase) * 500; centre.y += Math.sin(Math.PI * g) * Math.sin(c.phase) * 400;
          // flat to the eye, head outward
          if (c.kind === 'mark') dir.bloomQuat(seat.ang, 0, t, qb, seat.r);
          else if (c.kind === 'jelly') dir.bloomQuat(seat.ang, 0, t, qb, seat.r);
          else {
            dir.bloomQuat(seat.ang, 0, t, qb, seat.r);
            const flatTurn = new THREE.Quaternion();
            // head (x) points outward, wings (z) spread across the petal
            basis.makeBasis(v.set(0, 1, 0), side.set(0, 0, 1), up.set(1, 0, 0));
            flatTurn.setFromRotationMatrix(basis);
            if (c.kind === 'fish' || c.kind === 'minnow' || c.kind === 'whale') { basis.makeBasis(v.set(0, 1, 0), side.set(-1, 0, 0), up.set(0, 0, 1)); flatTurn.setFromRotationMatrix(basis); }
            qb.multiply(flatTurn);
          }
          q.slerp(qb, g);
          sizeNow = U.lerp(sizeNow, seat.size, g);
          thick = U.lerp(1, c.kind === 'mark' ? 1.5 : 1.2, g);
        }
        // the icon on the page, and the icon at home
        const [vx, vy, vw, vh] = c.vb;
        const anim = t * (g > 0.5 ? 0.55 : 1);
        // the icon travels as one small drawing from its place to the creature's, opening as it goes
        const fly = sm(start, start + 4.2, t);
        iconC.set(it.lx, it.ly, it.lz * st.spread).applyMatrix4(st.matrix);
        iconC.y += rise * 320 * (1 - fly);
        spot.lerpVectors(iconC, centre, fly);
        spot.y += Math.sin(Math.PI * fly) * 260 * (1 - g);
        for (let s = 0; s < nS; s++) {
          const st2 = c.strands[s], own = c.own[s % c.own.length];
          for (let i = 0; i < K; i++) {
            lp[0] = st2.pts[i][0]; lp[1] = st2.pts[i][1]; lp[2] = st2.pts[i][2];
            animate(c.kind, st2.tag, lp, anim, c.phase);
            v.set(lp[0] * sizeNow, lp[1] * sizeNow, lp[2] * sizeNow).applyQuaternion(q);
            const px = (own.pts[i][0] - vx - vw / 2) * c.scale, py = -(own.pts[i][1] - vy - vh / 2) * c.scale;
            if (morph < 1) {
              const grow = U.lerp(1, 6, fly);
              wp.set(px * grow, py * grow, 0).applyQuaternion(st.quat);
              const m = U.clamp(morph * 1.35 - (i / K) * 0.35);
              v.lerpVectors(wp, v, m);
            }
            v.add(spot);
            if (h > 0) {
              wp.set(dir.localX(it.x) + px, dir.homeY(it.y) + py, 0);
              v.lerp(wp, h);
            }
            pts[i * 3] = v.x; pts[i * 3 + 1] = v.y; pts[i * 3 + 2] = v.z;
          }
          c.points.set(pts, s * K * 3);
          // radius: the icon's stroke on the page, a tube of light in the world
          const iconR = own.width * c.scale * 0.5;
          const liveR = sizeNow * 0.0105 * st2.w * thick;
          let r = U.lerp(iconR, liveR, morph);
          r = U.lerp(r, iconR, h) * shown;
          const glowK = (0.95 + 0.45 * st.cursorGlow) * morph * (1 - h);
          const mix = morph * (1 - h);
          const cr = U.lerp(c.iconColor[0], c.alive[0], mix), cg = U.lerp(c.iconColor[1], c.alive[1], mix), cb = U.lerp(c.iconColor[2], c.alive[2], mix);
          const taper = c.kind === 'mark' ? 0 : 1;
          for (let i = 0; i < K - 1; i++) {
            const t0 = 1 - taper * morph * (1 - h) * 0.55 * Math.pow(Math.abs(i / (K - 1) * 2 - 1), 3);
            const t1 = 1 - taper * morph * (1 - h) * 0.55 * Math.pow(Math.abs((i + 1) / (K - 1) * 2 - 1), 3);
            iA.array[seg * 4] = pts[i * 3]; iA.array[seg * 4 + 1] = pts[i * 3 + 1]; iA.array[seg * 4 + 2] = pts[i * 3 + 2]; iA.array[seg * 4 + 3] = r * t0;
            iB.array[seg * 4] = pts[i * 3 + 3]; iB.array[seg * 4 + 1] = pts[i * 3 + 4]; iB.array[seg * 4 + 2] = pts[i * 3 + 5]; iB.array[seg * 4 + 3] = r * t1;
            iCol.array[seg * 4] = cr; iCol.array[seg * 4 + 1] = cg; iCol.array[seg * 4 + 2] = cb; iCol.array[seg * 4 + 3] = glowK;
            seg++;
          }
        }
        const film = sm(0.6, 1, morph) * (1 - sm(0.1, 0.5, h)) * shown;
        const P = c.points;
        for (let k = 0; k < c.skins.length; k++) {
          const [a, b, how] = c.skins[k];
          for (let i = 0; i < K; i++) {
            const v0 = c.skinAt + (k * K + i) * 2;
            // fill a closed outline by joining its two halves
            const ia = (how === 1 ? Math.round(i * 0.5) : i), ib = how === 1 ? K - 1 - Math.round(i * 0.5) : how === 2 ? K - 1 - i : i;
            const pa = (a * K + ia) * 3, pb = (b * K + ib) * 3;
            sPos.array[v0 * 3] = P[pa]; sPos.array[v0 * 3 + 1] = P[pa + 1]; sPos.array[v0 * 3 + 2] = P[pa + 2];
            sPos.array[v0 * 3 + 3] = P[pb]; sPos.array[v0 * 3 + 4] = P[pb + 1]; sPos.array[v0 * 3 + 5] = P[pb + 2];
            for (let w = 0; w < 2; w++) { sCol.array[(v0 + w) * 4] = c.alive[0]; sCol.array[(v0 + w) * 4 + 1] = c.alive[1]; sCol.array[(v0 + w) * 4 + 2] = c.alive[2]; sCol.array[(v0 + w) * 4 + 3] = film; }
          }
        }
      }
      iA.needsUpdate = iB.needsUpdate = iCol.needsUpdate = true;
      sPos.needsUpdate = sCol.needsUpdate = true;
      tubes.visible = skins.visible = t > Kt.tOut + 1.9;

      avatars.forEach((a, i) => {
        const M0 = MOONS[i % MOONS.length];
        const start = Kt.tOut + 1.2 + i * 0.35;
        const rise = sm(start, start + 7.5, t);
        const g = sm(Kt.gather0 + i * 0.1, Kt.gather0 + i * 0.1 + 2.8, t);
        const h = sm(Kt.home0 + 0.2 + i * 0.05, Kt.home0 + 2.4 + i * 0.05, t);
        v.set(a.lx, a.ly, a.lz * st.spread).applyMatrix4(st.matrix);
        centre.set(M0[0], M0[1], M0[2]);
        let r = U.lerp(a.part.w / 2, M0[3], U.easeIn(rise));
        v.lerp(centre, rise);
        v.y += Math.sin(Math.PI * rise) * 900;
        if (g > 0) { dir.bloomPoint(1690, i / 8 * TAU + Math.PI / 8, -260, t, wp); v.lerp(wp, g); r = U.lerp(r, 104, g); }
        if (h > 0) { wp.set(dir.localX(a.x), dir.homeY(a.y), 0); v.lerp(wp, h); r = U.lerp(r, a.part.w / 2, h); }
        const inflate = sm(0.02, 0.3, rise) * (1 - sm(0.55, 1, h));
        const alpha = t > start ? 1 - sm(0.93, 1, h) : 0;
        mPos.array.set([v.x, v.y, v.z, r], i * 4);
        mFx.array.set([alpha, inflate, U.hash(i + 2), a.page], i * 4);
      });
      mPos.needsUpdate = mFx.needsUpdate = true;
      moons.visible = t > Kt.tOut + 1.1;
    }

    return { tubes, skins, moons, update, list, avatars, segments: segTotal };
  }
  return { create };
})();
