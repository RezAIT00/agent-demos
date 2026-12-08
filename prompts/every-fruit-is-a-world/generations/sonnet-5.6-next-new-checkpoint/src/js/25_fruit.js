// ---------------------------------------------------------------- halves: geometry and rigid-body fall (real g, physical clock)

// Rolling half: (u = depth behind the face, w = up the face) profile in the vertical plane through the cut normal.
function halfProfile(H, R, flat = 0.93, zShift = 0) {
  const pts = [[0, -R], [0, R]];
  for (let i = 0; i <= 90; i++) {
    const g = -Math.PI / 2 + (i / 90) * Math.PI;
    const u = Math.min(H * flat, H * Math.pow(Math.max(0, Math.cos(g)), 0.9));
    pts.push([u, R * Math.sin(g) + zShift]);
  }
  return pts;
}

function rollSim(profile, com, k2, theta0, omega0, { rest = Math.PI / 2, damp = 4, settle = 34, tEnd = 1.6 } = {}) {
  // tabulate contact geometry
  const T0 = -0.3, T1 = 2.4, dT = 0.004, N = Math.ceil((T1 - T0) / dT) + 1;
  const xo = new Float64Array(N), yo = new Float64Array(N), ycom = new Float64Array(N), I = new Float64Array(N);
  const contact = (th) => {
    let best = null, by = 1e9;
    const s = Math.sin(th), c = Math.cos(th);
    for (const p of profile) { const y = -p[0] * s + p[1] * c; if (y < by) { by = y; best = p; } }
    return [best, by];
  };
  const alpha = (th, p) => p[0] * Math.cos(th) + p[1] * Math.sin(th);
  const beta = (th, p) => -p[0] * Math.sin(th) + p[1] * Math.cos(th);
  const i0 = Math.round((0 - T0) / dT);
  const fill = (i) => {
    const th = T0 + i * dT, [cp, by] = contact(th);
    yo[i] = -by; ycom[i] = beta(th, com) - by;
    I[i] = k2 + (cp[0] - com[0]) ** 2 + (cp[1] - com[1]) ** 2;
    return cp;
  };
  xo[i0] = 0;
  for (let i = i0; i < N; i++) { const c = fill(i); if (i + 1 < N) { const th = T0 + i * dT; xo[i + 1] = xo[i] + alpha(th, c) - alpha(th + dT, c); } }
  for (let i = i0; i > 0; i--) { const c = fill(i); const th = T0 + i * dT; xo[i - 1] = xo[i] + alpha(th, c) - alpha(th - dT, c); }
  fill(0);
  const lerpTab = (tab, th) => { const f = clamp((th - T0) / dT, 0, N - 1.001), i = Math.floor(f); return tab[i] + (tab[i + 1] - tab[i]) * (f - i); };
  // rest angle: lowest centre of mass near the requested one
  let restTh = rest, restY = 1e9;
  for (let th = rest - 0.5; th <= rest + 0.5; th += 0.004) { const y = lerpTab(ycom, th); if (y < restY) { restY = y; restTh = th; } }
  // integrate on the physical clock
  const dt = 5e-5, steps = Math.ceil(tEnd / dt), every = 20;
  const tab = new Float32Array(Math.floor(steps / every) + 1);
  let th = theta0, om = omega0;
  for (let i = 0; i <= steps; i++) {
    if (i % every === 0) tab[i / every] = th;
    const dy = (lerpTab(ycom, th + 0.01) - lerpTab(ycom, th - 0.01)) / 0.02;
    const near = Math.exp(-(((th - restTh) / 0.22) ** 2));
    const acc = -G_PHYS * dy / lerpTab(I, th) - (damp + settle * near) * om;
    om += acc * dt; th += om * dt;
    if (th > T1 - 0.05) { th = T1 - 0.05; om *= -0.2; }
  }
  return {
    restTh,
    theta(tp) { const f = clamp(tp / (dt * every), 0, tab.length - 1.001), i = Math.floor(f); return tab[i] + (tab[i + 1] - tab[i]) * (f - i); },
    xoff: (th) => lerpTab(xo, th),
    yoff: (th) => lerpTab(yo, th),
  };
}

// One fruit that starts whole and is opened along a vertical plane.
class SplitFruit {
  constructor(o) {
    this.opts = o;
    this.name = o.name;
    this.center = V3(o.x, 0, o.z);          // cut-plane centre projected on the board
    this.yaw = o.yaw || 0;                  // cut normal = (cos yaw, 0, -sin yaw)
    this.n = V3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.H = o.H; this.R = o.R;
    this.tOpen = o.tOpen;                   // film time at which the halves start to fall freely
    this.profile = o.profile || halfProfile(o.H, o.R);
    this.com = o.com || [o.H * 0.375, 0];
    this.k2 = o.k2 || 0.14 * o.H * o.H + 0.2 * o.R * o.R;
    this.halves = [new THREE.Group(), new THREE.Group()];
    this.worlds = [new THREE.Group(), new THREE.Group()];
    this.sides = [1, -1];
    this.kin = o.kin;                        // per half {th0, om0, delay (film s)}
    this.sims = this.kin.map((k) => rollSim(this.profile, this.com, this.k2, k.th0, k.om0, { rest: Math.PI / 2, ...(k.opt || {}) }));
    this.pre = o.pre || 0.9;                 // film seconds over which the knife wedge opens to th0
    this.faces = [new THREE.Group(), new THREE.Group()];      // cut face + its world: pressed flat while still inside the cut
    this.halves.forEach((h, i) => { h.add(this.faces[i]); this.faces[i].add(this.worlds[i]); h.matrixAutoUpdate = false; });
    this.override = null;                    // explore mode: custom timing
  }
  state(i, t) {
    const k = this.kin[i];
    const open = (this.override != null ? this.override : this.tOpen) + (k.delay || 0);
    const tt = t - open;
    if (tt >= 0) return this.sims[i].theta(tt / SLOWMO);
    // wedge phase: the blade pushes the halves apart
    const pre = k.pre ?? this.pre, f = sat(1 + tt / pre);
    // arrive at the release angle already turning at om0, so there is no kink in the motion
    return k.th0 * Math.pow(f, clamp((k.om0 / SLOWMO) * pre / k.th0, 1.2, 3));
  }
  transform(i, t, out) {
    const s = this.sides[i];
    const sim = this.sims[i];
    const th = this.state(i, t);
    const open = (this.override != null ? this.override : this.tOpen);
    const sep = 0.35 * smooth(open - this.pre, open - this.pre * 0.5, t);
    const Y = this.n.clone().multiplyScalar(-s * Math.cos(th)).add(V3(0, Math.sin(th), 0));
    const Z = this.n.clone().multiplyScalar(-s * Math.sin(th)).add(V3(0, -Math.cos(th), 0));
    const X = V3().crossVectors(Y, Z);
    const pos = this.center.clone().addScaledVector(this.n, s * (sim.xoff(th) + sep)).add(V3(0, sim.yoff(th), 0));
    out.makeBasis(X, Y, Z);
    out.setPosition(pos);
    return th;
  }
  update(t) {
    const open = (this.override != null ? this.override : this.tOpen);
    for (let i = 0; i < 2; i++) {
      const th = this.transform(i, t, this.halves[i].matrix);
      this.halves[i].matrixWorldNeedsUpdate = true;
      this.worlds[i].visible = th > 0.012 || t > open + (this.kin[i].delay || 0);
      const relief = Math.max(smooth(0.02, 0.3, th), smooth(0, 0.8, t - open - (this.kin[i].delay || 0)));
      this.faces[i].scale.y = lerp(0.015, 1, relief);
    }
  }
  // face frame of half i when at rest (for camera paths): returns a Matrix4
  restMatrix(i = 0) {
    const m = new THREE.Matrix4();
    const keep = this.override; this.override = null;
    this.transform(i, this.tOpen + 60, m);
    this.override = keep;
    return m;
  }
  matrixAt(i, t) { const m = new THREE.Matrix4(); this.transform(i, t, m); return m; }
}

// ---------- the outer skin of one half: face outline at y = 0, bulging to y = -H
function skinGeom(outline, H, { nu = 180, nv = 64, bulge = 1.0, noise = 0.0, noiseF = 0.12, seed = 1, tipFlat = 0.93, lipDrop = 0.35, shape = null } = {}) {
  return gridSurface(nu, nv, (u, v) => {
    const a = u * TAU;
    const [ox, oz] = outline(a);
    const g = v * Math.PI / 2;
    let k = Math.pow(Math.cos(g), bulge), y = -H * Math.min(tipFlat, Math.sin(g)) / 1.0 - (v > 0.985 ? 0 : 0);
    if (shape) [k, y] = shape(v, k, y, a);
    const n = noise ? 1 + noise * fbm3(Math.cos(a) * 2 + seed, Math.sin(a) * 2, v * 6 * (noiseF / 0.12), 4) * (v < 0.04 ? v / 0.04 : 1) : 1;
    const lip = v < 0.02 ? (1 - v / 0.02) : 0;
    return V3(ox * k * n, y - lip * lipDrop * 0.0, oz * k * n);
  }, { closedU: true, flip: false });
}

// polar face grid over an outline; heightFn(x,z) in face coords
function faceGeom(outline, heightFn, nr = 170, na = 480, { center = [0, 0], rimOnly = false } = {}) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nr; j++) {
    const rr = j / nr;
    // more rings toward the edge
    const r = rr;
    for (let i = 0; i <= na; i++) {
      const a = (i / na) * TAU;
      const [ox, oz] = outline(a);
      const x = center[0] + (ox - center[0]) * r, z = center[1] + (oz - center[1]) * r;
      pos.push(x, heightFn(x, z), z);
      uv.push(x, z);
    }
  }
  const w = na + 1;
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
    const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = geomFrom(pos, null, idx, { uv: [uv, 2] });
  // seam + centre normals
  const nn = g.attributes.normal;
  for (let j = 0; j <= nr; j++) {
    const a = j * w, b = j * w + na;
    const v = V3(nn.getX(a) + nn.getX(b), nn.getY(a) + nn.getY(b), nn.getZ(a) + nn.getZ(b)).normalize();
    nn.setXYZ(a, v.x, v.y, v.z); nn.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

// bake JS anatomy masks into a float texture covering [-ext, ext]^2 in face coords
function bakeMask(size, extX, extZ, fn) {
  const data = new Float32Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    const z = ((j + 0.5) / size * 2 - 1) * extZ;
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size * 2 - 1) * extX;
      const v = fn(x, z);
      const k = (j * size + i) * 4;
      data[k] = v[0]; data[k + 1] = v[1]; data[k + 2] = v[2]; data[k + 3] = v[3];
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.FloatType);
  const half = new Uint16Array(size * size * 4);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const th = new THREE.DataTexture(half, size, size, THREE.RGBAFormat, THREE.HalfFloatType);
  th.magFilter = THREE.LinearFilter; th.minFilter = THREE.LinearMipmapLinearFilter; th.generateMipmaps = true; th.needsUpdate = true;
  t.dispose();
  return th;
}

// beads of juice sitting on a surface
function dewMaterial(tint = '#ffffff', sunScale = 1) {
  return makeMaterial({
    name: 'dew', transparent: false,
    uniforms: { uTintD: { value: C3(tint) } },
    fragmentPars: 'uniform sampler2D uRefract; uniform vec2 uRes; uniform vec3 uTintD;',
    surface: `s.rough = 0.02; s.albedo = vec3(0.0); s.F0 = vec3(0.025);`,
    final: `
      {
        vec2 suv = gl_FragCoord.xy / uRes;
        vec3 nv = normalize(mat3(viewMatrix) * s.N);
        float vzW = -(viewMatrix * vec4(vWPos,1.0)).z;
        vec3 bg = texture(uRefract, suv - nv.xy * (6.0/max(vzW,20.0))).rgb;
        float ndv = max(dot(s.N, V), 0.0);
        vec3 through = bg * mix(vec3(1.0), uTintD, 0.8) * (1.05 + 0.2*ndv);
        // the drop focuses the sun on its far side
        float focus = pow(max(0.0, dot(reflect(-uSunDir, s.N), V)), 2.0);
        float caus = pow(max(0.0, dot(-s.N, normalize(uSunDir + vec3(0.0,0.2,0.0)))), 3.0);
        vec3 inner = uTintD * uSunColor * s.sunScale * (caus * 0.06);
        float F = 0.025 + 0.975*pow(1.0-ndv, 5.0);
        vec3 H = normalize(uSunDir + V);
        float gl = min(8.0, D_GGX(sat(dot(s.N,H)), 0.01)*0.012) * sunShadow(vWPos, s.Ng);
        col = through*(1.0-F) + envSpec(reflect(-V,s.N), 0.0)*F*1.4 + inner + uSunColor*gl;
        col *= mix(0.75, 1.0, smoothstep(0.0, 0.45, ndv));
      }
    `,
  });
}
function dewDrops(list, mat) {
  const g = new THREE.SphereGeometry(1, 20, 14);
  const m = instanced(g, mat, list.map((d) => ({ p: d.p, q: orient(d.n), s: [d.r, d.r * (d.h ?? 0.62), d.r] })), { cast: false });
  m.layers.set(1);
  m.frustumCulled = false;
  return m;
}
