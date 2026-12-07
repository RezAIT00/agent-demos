/* the true DOM tree: roots under the page, then a great tree, then the ribs of the flower */
const Tree = (() => {
  const LEN = [900, 820, 760, 620, 470, 360, 280, 220, 180, 150, 130, 120];

  // a three dimensional shape for the real parent and child structure
  function layout(model, base) {
    const nodes = model.nodes;
    const pos = new Array(nodes.length), dirs = new Array(nodes.length);
    const rnd = U.rng(5);
    const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    pos[0] = [base[0], base[1] + 760, base[2]]; dirs[0] = [0, 1, 0];
    const queue = [0];
    while (queue.length) {
      const id = queue.shift(), n = nodes[id], P = pos[id], D = dirs[id];
      if (!n.children.length) continue;
      const kids = n.children.slice().sort((a, b) => nodes[b].size - nodes[a].size);
      const ref = Math.abs(D[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const U1 = norm(cross(D, ref)), V1 = norm(cross(D, U1));
      const turn = rnd() * U.TAU;
      kids.forEach((c, i) => {
        const child = nodes[c];
        const share = child.size / Math.max(1, n.size - 1);
        const leader = i === 0 && share > 0.3;
        const phi = turn + i * 2.39996;
        const theta = kids.length === 1 ? 0.18 + rnd() * 0.2 : leader ? 0.16 : 0.6 + 0.55 * (1 - share) + rnd() * 0.22;
        const side = [Math.cos(phi) * U1[0] + Math.sin(phi) * V1[0], Math.cos(phi) * U1[1] + Math.sin(phi) * V1[1], (Math.cos(phi) * U1[2] + Math.sin(phi) * V1[2])];
        let d = norm([
          D[0] * Math.cos(theta) + side[0] * Math.sin(theta),
          D[1] * Math.cos(theta) + side[1] * Math.sin(theta) + 0.2 - (child.depth > 5 ? 0.14 : 0),
          (D[2] * Math.cos(theta) + side[2] * Math.sin(theta)) * 0.72,
        ]);
        const len = (LEN[Math.min(child.depth, LEN.length - 1)]) * (0.55 + 0.55 * Math.pow(share, 0.3)) * (0.85 + rnd() * 0.3);
        pos[c] = [P[0] + d[0] * len, Math.max(base[1] + 500, P[1] + d[1] * len), P[2] + d[2] * len];
        dirs[c] = d;
        queue.push(c);
      });
    }
    nodes.forEach((n, i) => { if (!pos[i]) { pos[i] = pos[Math.max(0, n.parent)].slice(); dirs[i] = [0, 1, 0]; } });
    return { pos, dirs };
  }

  const VERT = `
    in vec3 position;
    in vec4 iA, iB, iC, iD;
    out vec3 vW, vN; out vec2 vS; out vec4 vD;
    void main(){
      float s = position.x, ang = position.y * 6.2831853;
      vec3 a = iA.xyz, b = iB.xyz, c = iC.xyz;
      float k = 1.0 - s;
      vec3 p = k * k * a + 2.0 * k * s * c + s * s * b;
      vec3 t = normalize(2.0 * k * (c - a) + 2.0 * s * (b - c) + vec3(1e-4));
      vec3 u = normalize(cross(t, abs(t.z) < 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0))), v = cross(t, u);
      vec3 n = u * cos(ang) + v * sin(ang);
      float r = mix(iA.w, iB.w, s) * (1.0 + 0.16 * exp(-s * 9.0));
      vW = p + n * r; vN = n;
      vS = vec2(position.y * 6.2831853 * max(iA.w, 1.0), s * length(b - a));
      vD = vec4(iD.x, iD.y, iA.w, iC.w);
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      if (iA.w <= 0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }`;
  const FRAG = `
    in vec3 vW, vN; in vec2 vS; in vec4 vD;
    ${Shade.COMMON}
    ${Shade.NOISE}
    uniform vec3 uPal[6];
    void main(){
      vec3 N = normalize(vN), V = normalize(uCamPos - vW);
      float around = vS.x, along = vS.y;
      // bark: deep furrows, and nested boxes glowing inside it, as the page's elements nest
      vec2 cell = vec2(clamp(vD.z * 1.6, 26.0, 150.0), clamp(vD.z * 2.4, 40.0, 220.0));
      vec2 g = vec2(around, along) / cell;
      g.x += step(1.0, mod(g.y, 2.0)) * 0.5;
      vec2 q = abs(fract(g) - 0.5);
      float m = max(q.x, q.y);
      float rings = abs(fract(m * 5.0 - uTime * 0.18 - vD.x * 0.37) - 0.5) * 2.0;
      vec2 fw = fwidth(g);
      float aa = clamp(1.0 - max(fw.x, fw.y) * 6.0, 0.0, 1.0);
      float line = smoothstep(0.72, 0.98, rings) * aa + (1.0 - aa) * 0.16;
      float groove = vnoise(vec2(around * 0.09, along * 0.016)) * 0.6 + vnoise(vec2(around * 0.33, along * 0.07)) * 0.4;
      N = normalize(N + (vec3(vnoise(vec2(around * 0.2, along * 0.05)), vnoise(vec2(along * 0.05, around * 0.2)), 0.5) - 0.5) * 0.7);
      vec3 albedo = mix(vec3(0.012, 0.009, 0.032), vec3(0.09, 0.055, 0.13), groove);
      vec3 col = shade(vW, N, V, albedo, 0.62, 0.0, 0.035);
      int hue = int(mod(vD.x, 6.0));
      vec3 glow = mix(uPal[hue], uPal[(hue + 1) % 6], 0.5 + 0.5 * sin(along * 0.004 + uTime * 0.5));
      float pulse = 0.55 + 0.45 * pow(0.5 + 0.5 * sin(along * 0.011 - uTime * 3.2 + vD.x * 1.7), 6.0) * 2.0;
      col += glow * line * pulse * vD.y;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
      col += (uSunColor * 0.5 + glow * 0.22) * rim;
      col = applyFog(col, vW);
      float a = vD.w;
      outColor = vec4(col * a, a);
    }`;

  function create(core, dir, shared) {
    const { THREE, model } = core;
    const nodes = model.nodes, N = nodes.length, K = dir.K;
    const great = layout(model, dir.TREE);
    const total = nodes[0].size;
    const rnd = U.rng(17);
    const info = nodes.map((n, i) => {
      let host = i;
      while (host > 0 && !nodes[host].rect) host = nodes[host].parent;
      const r = nodes[host].rect || { x: V.w / 2, y: V.h / 2, w: 0, h: 0 };
      const layer = nodes[host].layer || 0;
      // under the page, each element hangs from its own place
      let lx = r.x + r.w / 2 - V.w / 2 + (rnd() - 0.5) * 46, ly = dir.localY(r.y + r.h / 2, layer) + (rnd() - 0.5) * 36;
      if (ly < -1000) ly = -1000 + (ly + 1000) * 0.18;
      lx *= 0.94;
      return { lx, ly, lz: -(190 + n.depth * 92) - rnd() * 40, radius: 150 * Math.pow(n.size / total, 0.47) + 4, d: rnd(), arm: 0, slot: 0 };
    });
    // ribs of the flower: branches sorted by depth into twelve arms
    const branches = [];
    for (let i = 1; i < N; i++) branches.push(i);
    const byDepth = branches.slice().sort((a, b) => nodes[a].depth - nodes[b].depth || a - b);
    byDepth.forEach((c, k) => { info[c].arm = k % 12; info[c].slot = Math.floor(k / 12); });

    const seg = 10, sides = 8;
    const geo = GL.grid(THREE, seg, sides);
    const B = branches.length + 1;
    const iA = GL.inst(THREE, geo, 'iA', 4, B), iB = GL.inst(THREE, geo, 'iB', 4, B), iC = GL.inst(THREE, geo, 'iC', 4, B), iD = GL.inst(THREE, geo, 'iD', 4, B);
    geo.instanceCount = B;
    const pal = ['#5457e5', '#8b5cf6', '#f45ba0', '#ff7a59', '#ffb938', '#38bdf8'].map(h => new THREE.Vector3(...U.hexLin(h)));
    const mesh = GL.mesh(THREE, geo, GL.mat(THREE, VERT, FRAG, { ...shared, uPal: { value: pal } }, { ...Shade.premultiplied(THREE) }), 2);

    const nodePos = new Float32Array(N * 3), nodeScale = new Float32Array(N);
    const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
    const sm = U.smoother;
    const bloomR = c => 130 + info[c].slot * 31 + (info[c].arm % 2) * 12;
    // ribs leave each arm as mirrored pairs of slow waves
    const bloomAng = c => info[c].arm / 12 * U.TAU + Math.PI / 12 + Math.sin(info[c].slot * 0.21) * 0.15 * (info[c].arm % 2 ? 1 : -1) * Math.min(1, info[c].slot / 9);

    // where each node is at time t
    function pose(t, st) {
      for (let i = 0; i < N; i++) {
        const n = nodes[i], f = info[i];
        let x, y, z, scale;
        if (t < K.tree0) {
          // roots hang beneath the page, one node for every node of the document
          // they draw back in as the ground closes over them
          scale = sm(K.tIn + 2.1 + n.depth * 0.3, K.tIn + 3.1 + n.depth * 0.34, t) * (1 - sm(K.tOut + 1.6, K.tOut + 3.4, t));
          v.set(f.lx, f.ly, f.lz * Math.max(0.15, st.spread) + dir.peel.height(f.lx, f.ly, t)).applyMatrix4(st.matrix);
          x = v.x; y = v.y; z = v.z;
        } else {
          // by now the road has buried them; they come up again as a tree, trunk first
          scale = sm(K.tree0 + 0.5 + n.depth * 0.52 + f.d * 0.45, K.tree0 + 2.1 + n.depth * 0.66 + f.d * 0.45, t);
          const g = great.pos[i];
          const sway = U.noise3(g[0] * 0.0006 + t * 0.19, g[1] * 0.0006, g[2] * 0.0006) * 34 * U.clamp((g[1] - dir.TREE[1]) / 3000);
          // the whole crown leans toward the visitor's light
          const lean = U.clamp((g[1] - dir.TREE[1]) / 4000);
          x = g[0] + sway + st.curLean[0] * 150 * lean * lean;
          y = g[1] + st.curLean[1] * 60 * lean;
          z = g[2] + sway * 0.6;
        }
        nodePos[i * 3] = x; nodePos[i * 3 + 1] = y; nodePos[i * 3 + 2] = z;
        nodeScale[i] = scale;
      }
    }

    function update(t, st) {
      pose(t, st);
      const homeFade = 1 - sm(K.home0 + 0.2, K.home0 + 1.9, t);
      for (let k = 0; k < B; k++) {
        const c = k < branches.length ? branches[k] : 0;
        const n = nodes[c], f = info[c];
        const trunk = k === branches.length;
        const p = trunk ? -1 : n.parent;
        const w = t < K.tree0 ? 0 : 1;
        const grown = nodeScale[c];
        if (trunk) {
          const g = dir.TREE;
          const up = sm(K.tree0, K.tree0 + 1.5, t);
          a.set(g[0], g[1] - 30, g[2]);
          b.set(nodePos[0], nodePos[1], nodePos[2]);
          if (up <= 0.001) { iA.array.set([0, 0, 0, 0], k * 4); continue; }
          b.lerpVectors(a, b, up);
        } else {
          a.set(nodePos[p * 3], nodePos[p * 3 + 1], nodePos[p * 3 + 2]);
          b.set(nodePos[c * 3], nodePos[c * 3 + 1], nodePos[c * 3 + 2]);
          b.lerpVectors(a, b, grown);
        }
        let r0 = trunk ? 250 : U.lerp(info[p].radius * 0.22 + 1.8, info[p].radius, w) * grown;
        let r1 = trunk ? info[0].radius * 1.1 : U.lerp(f.radius * 0.17 + 1.4, f.radius * 0.8, w) * grown;
        // control point: grow out along the parent's direction
        const d = trunk ? [0, 1, 0] : great.dirs[p];
        const len = a.distanceTo(b);
        v.addVectors(a, b).multiplyScalar(0.5);
        v.x = U.lerp(v.x, a.x + d[0] * len * 0.55, w * 0.8); v.y = U.lerp(v.y + (-30 - len * 0.08) * grown, a.y + d[1] * len * 0.55, w * 0.8); v.z = U.lerp(v.z, a.z + d[2] * len * 0.55, w * 0.8);
        let glow = U.lerp(2.1, 0.8, w) * (1 + 0.6 * st.cursorGlow);
        // gathering into twelve ribs
        const g = trunk ? sm(K.gather0, K.gather0 + 1.6, t) : sm(K.gather0 + f.d * 0.8, K.gather0 + 2.4 + f.d * 0.8, t);
        if (g > 0 && !trunk) {
          const r = bloomR(c), ang = bloomAng(c);
          dir.bloomPoint(Math.max(40, r - 150), ang * 1, -260 - r * 0.1, t, bv1);
          dir.bloomPoint(r + 60, bloomAng(c), -260 - r * 0.22, t, bv2);
          dir.bloomPoint(r - 40, bloomAng(c) + 0.05 * (f.arm % 2 ? 1 : -1), -200 - r * 0.16, t, bv3);
          a.lerp(bv1, g); b.lerp(bv2, g); v.lerp(bv3, g);
          const thin = 2.5 + 9 * Math.pow(1 - Math.min(1, r / 2000), 2);
          r0 = U.lerp(r0, thin, g); r1 = U.lerp(r1, thin * 0.4, g);
          glow = U.lerp(glow, 1.5, g);
        }
        let alpha = 1;
        if (trunk) { r0 *= 1 - g; r1 *= 1 - g; }
        r0 *= homeFade; r1 *= homeFade;
        iA.array.set([a.x, a.y, a.z, r0], k * 4);
        iB.array.set([b.x, b.y, b.z, r1], k * 4);
        iC.array.set([v.x, v.y, v.z, alpha], k * 4);
        iD.array.set([n.depth + (f.arm % 3) * 0.2, glow * (0.4 + 0.6 * Math.max(w, 0.7)), 0, 0], k * 4);
      }
      iA.needsUpdate = iB.needsUpdate = iC.needsUpdate = iD.needsUpdate = true;
      mesh.visible = t > K.tIn + 2.0 && homeFade > 0.001;
    }
    const bv1 = new THREE.Vector3(), bv2 = new THREE.Vector3(), bv3 = new THREE.Vector3();

    return { mesh, update, pose, nodePos, great, info };
  }
  return { create, layout };
})();
