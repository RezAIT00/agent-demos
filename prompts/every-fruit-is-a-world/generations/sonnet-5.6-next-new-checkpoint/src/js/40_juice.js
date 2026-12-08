// ---------------------------------------------------------------- juice: ligaments, droplets, spray and the last drop
// All positions are closed-form functions of film time, so any frame can be rendered on its own.
// gravity on the physical clock is 9810 mm/s^2; on the film clock that is G_FILM = 9810/32^2 = 9.58 mm/s^2.
const JUICE = { sigma: 0.047, rho: 1050 };  // N/m, kg/m^3 (fruit juice)

function juiceMaterial(tint) {
  return makeMaterial({
    name: 'juice',
    uniforms: { uTintD: { value: C3(tint) } },
    fragmentPars: 'uniform sampler2D uRefract; uniform vec2 uRes; uniform vec3 uTintD;',
    surface: `s.rough = 0.02; s.albedo = vec3(0.0); s.F0 = vec3(0.025);`,
    final: `
      {
        vec2 suv = gl_FragCoord.xy / uRes;
        vec3 nv = normalize(mat3(viewMatrix) * s.N);
        float vzW = -(viewMatrix * vec4(vWPos,1.0)).z;
        float ndv = max(dot(s.N, V), 0.0);
        // a thread of liquid is a lens: it shows the scene behind, flipped and magnified
        vec3 bg = texture(uRefract, suv - nv.xy * (9.0/max(vzW,20.0))).rgb;
        vec3 through = bg * mix(vec3(1.0), uTintD, 0.55) * (1.0 + 0.35*ndv);
        float F = 0.025 + 0.975*pow(1.0-ndv, 5.0);
        vec3 refl = envSpec(reflect(-V,s.N), 0.0);
        // backlight focused through the liquid
        vec3 Lr = refract(-V, s.N, 0.74);
        float focus = pow(max(0.0, dot(Lr, uSunDir)), 6.0) + 0.35*pow(max(0.0, dot(-V, uSunDir)*0.5+0.5), 3.0);
        vec3 glow = uTintD * uSunColor * focus * 0.16;
        vec3 H = normalize(uSunDir + V);
        float gl = min(30.0, D_GGX(sat(dot(s.N,H)), 0.02)*0.03);
        vec3 H2 = normalize(normalize(vec3(0.5,0.6,0.62)) + V);
        float gl2 = pow(sat(dot(s.N,H2)), 90.0)*1.4;
        col = through*(1.0-F) + refl*F*1.6 + glow + uSunColor*gl + vec3(1.0,0.95,0.85)*gl2;
        col *= mix(0.72, 1.0, smoothstep(0.0, 0.4, ndv));
      }
    `,
  });
}

// a bendable tube with a radius profile, rewritten every sample
class Ligament {
  constructor(mat, nSeg = 56, nRad = 12) {
    this.ns = nSeg; this.nr = nRad;
    const n = (nSeg + 1) * (nRad + 1);
    this.pos = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3);
    const idx = [];
    const w = nRad + 1;
    for (let i = 0; i < nSeg; i++) for (let j = 0; j < nRad; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nrm, 3).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.layers.set(1); this.mesh.frustumCulled = false; this.mesh.userData.cast = false;
  }
  // curve(s) -> Vector3, radius(s) -> mm
  set(curve, radius) {
    const P = [], R = [];
    for (let i = 0; i <= this.ns; i++) { P.push(curve(i / this.ns)); R.push(radius(i / this.ns)); }
    let nx = null;
    for (let i = 0; i <= this.ns; i++) {
      const t = P[Math.min(this.ns, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize();
      if (!nx) { nx = Math.abs(t.y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0); }
      nx.addScaledVector(t, -nx.dot(t)).normalize();
      const bx = t.clone().cross(nx);
      const dr = (R[Math.min(this.ns, i + 1)] - R[Math.max(0, i - 1)]) / Math.max(1e-4, P[Math.min(this.ns, i + 1)].distanceTo(P[Math.max(0, i - 1)]));
      for (let j = 0; j <= this.nr; j++) {
        const a = (j / this.nr) * TAU, c = Math.cos(a), s = Math.sin(a);
        const dx = nx.x * c + bx.x * s, dy = nx.y * c + bx.y * s, dz = nx.z * c + bx.z * s;
        const k = (i * (this.nr + 1) + j) * 3;
        this.pos[k] = P[i].x + dx * R[i]; this.pos[k + 1] = P[i].y + dy * R[i]; this.pos[k + 2] = P[i].z + dz * R[i];
        const l = Math.hypot(1, dr);
        this.nrm[k] = (dx - t.x * dr) / l; this.nrm[k + 1] = (dy - t.y * dr) / l; this.nrm[k + 2] = (dz - t.z * dr) / l;
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.normal.needsUpdate = true;
  }
}

// instanced droplets, each stretched along its velocity
class Drops {
  constructor(mat, n) {
    const g = new THREE.IcosahedronGeometry(1, 3);
    this.mesh = new THREE.InstancedMesh(g, mat, n);
    this.mesh.layers.set(1); this.mesh.frustumCulled = false; this.mesh.userData.cast = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = V3(); this.i = 0;
  }
  begin() { this.i = 0; }
  add(p, r, axis = null, stretch = 1, squash = 1) {
    if (this.i >= this.mesh.count && this.i >= this.mesh.instanceMatrix.count) return;
    if (axis) this.q.setFromUnitVectors(V3(0, 1, 0), axis); else this.q.identity();
    const k = 1 / Math.sqrt(stretch);
    this.s.set(r * k, r * stretch * squash, r * k);
    this.m.compose(p, this.q, this.s);
    this.mesh.setMatrixAt(this.i++, this.m);
  }
  end() {
    for (let k = this.i; k < this.mesh.instanceMatrix.count; k++) this.mesh.setMatrixAt(k, this.m.makeScale(0, 0, 0));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const ballistic = (p0, v0, tau) => V3(p0.x + v0.x * tau, p0.y + v0.y * tau - 0.5 * G_FILM * tau * tau, p0.z + v0.z * tau);

// juice thrown and drawn out when one fruit is opened
class CutJuice {
  constructor(scene, fruit, knifeAt, { seed = 1, tint = '#e6ff9e', heightFn = () => 0, outline, nLig = 13, nSpray = 150, t0 = 0, t1 = 2.5, lig = true, ligSpan = [0, 1] } = {}) {
    this.fruit = fruit; this.knifeAt = knifeAt;
    const r = rng(seed);
    const mat = juiceMaterial(tint);
    this.group = new THREE.Group(); scene.add(this.group);
    this.ligs = [];
    const R = fruit.R;
    for (let i = 0; lig && i < nLig; i++) {
      // pairs of points that were touching before the cut: (x,z) on one face is (-x,z) on the other
      const toKnife = i < Math.ceil(nLig * 0.55);
      const x = lerp(-R * 0.75, R * 0.75, (i + r.range(0.1, 0.9)) / nLig * (toKnife ? 1.7 : 1) % 1);
      const z = toKnife ? r.range(-R * 0.15, R * 0.5) : r.range(R * 0.2, R * 0.72);
      const l = new Ligament(mat);
      this.group.add(l.mesh);
      this.ligs.push({ l, x, z, toKnife, r0: r.range(0.26, 0.6), Lmax: r.range(15, 34), sag: r.range(0.5, 2.6), ph: r.range(0, 6), tBreak: null, pre: null });
    }
    this.spray = Array.from({ length: nSpray }, () => ({
      tb: lerp(t0, t1, Math.pow(r(), 1.3)), u: r.range(-1, 1), side: r.sign(),
      v: V3(r.range(1.5, 9), r.range(1.0, 12), r.range(-5, 5)), r: 0.16 + Math.pow(r(), 3) * 0.75,
    }));
    this.drops = new Drops(mat, nSpray + this.ligs.length * 7);
    this.group.add(this.drops.mesh);
    this.heightFn = heightFn;
    this.t0 = t0; this.t1 = t1;
  }
  facePoint(i, x, z, t) {
    const f = this.fruit;
    const m = f.matrixAt(i, t);
    const th = f.state(i, t);
    const open = f.override != null ? f.override : f.tOpen;
    const relief = Math.max(smooth(0.02, 0.3, th), smooth(0, 0.8, t - open - (f.kin[i].delay || 0)));
    return V3(x, (this.heightFn(x, z) + 0.15) * lerp(0.015, 1, relief), z).applyMatrix4(m);
  }
  ends(L, t) {
    const f = this.fruit;
    const a = this.facePoint(0, L.x, L.z, t);
    let b;
    if (L.toKnife) {
      const k = this.knifeAt(t);
      const d = a.clone().sub(f.center);
      const along = V3(-f.n.z, 0, f.n.x);
      const s = d.dot(along);
      const y = Math.max(k.y + 2.0 + 0.12 * s * 0, a.y * 0.82 + 1.0);
      b = f.center.clone().addScaledVector(along, s + 1.2 * Math.sin(L.ph)).addScaledVector(f.n, 1.25).setY(y);
    } else b = this.facePoint(1, -L.x, L.z, t);
    return [a, b];
  }
  breakTime(L) {
    if (L.tBreak != null) return L.tBreak;
    for (let t = this.t0 - 0.2; t < this.t0 + 14; t += 0.02) {
      const [a, b] = this.ends(L, t);
      if (a.distanceTo(b) > L.Lmax) { L.tBreak = t; return t; }
    }
    L.tBreak = this.t0 + 3.5 + (L.ph % 2);
    return L.tBreak;
  }
  update(t) {
    const live = t > this.t0 - 1.2 && t < this.t1 + 7;
    this.group.visible = live;
    if (!live) return;
    this.drops.begin();
    for (const L of this.ligs) {
      const tb = this.breakTime(L);
      const shown = t < tb && t > this.t0 - 0.5;
      L.l.mesh.visible = shown;
      const shape = (tt) => {
        const [a, b] = this.ends(L, tt);
        const len = a.distanceTo(b);
        const sag = L.sag * sat(len / 14);
        return { a, b, len, curve: (s) => a.clone().lerp(b, s).add(V3(0, -sag * 4 * s * (1 - s), 0)) };
      };
      if (shown) {
        const c = shape(t);
        if (c.len < 0.5) { L.l.mesh.visible = false; continue; }
        const stretch = sat(c.len / L.Lmax);
        const rMid = L.r0 * (1 - 0.72 * Math.sqrt(stretch));
        // Rayleigh-Plateau: beads spaced ~9 radii apart grow on the thinning thread
        const lambda = 9.01 * Math.max(0.2, rMid);
        const nb = Math.max(1, Math.round(c.len / lambda));
        const eps = 0.92 * Math.pow(stretch, 2.2);
        L.l.set(c.curve, (s) => {
          const ends = Math.exp(-s * c.len / 1.4) + Math.exp(-(1 - s) * c.len / 1.4);
          const bead = Math.pow(0.5 - 0.5 * Math.cos(TAU * nb * s + 0.4 * Math.sin(L.ph)), 3);
          return rMid * (1 - eps * 0.55 + eps * 3.0 * bead) + L.r0 * 1.7 * ends;
        });
      } else if (t >= tb) {
        // the thread has broken into its beads; they leave with the thread's own velocity and fall
        const tau = t - tb;
        if (tau > 5) continue;
        const c0 = shape(tb - 0.04), c1 = shape(tb);
        const rMid = L.r0 * 0.28;
        const n = clamp(Math.round(c1.len / (9.01 * Math.max(0.35, rMid))), 2, 6);
        for (let k = 0; k < n; k++) {
          const s = (k + 0.5) / n;
          const p0 = c1.curve(s);
          const v = p0.clone().sub(c0.curve(s)).multiplyScalar(25);
          // surface tension snaps the loose ends back toward the nearer face
          v.addScaledVector(c1.b.clone().sub(c1.a).normalize(), (s - 0.5) * 3.2);
          const p = ballistic(p0, v, tau);
          if (p.y < 0.4) continue;
          const vv = v.clone().add(V3(0, -G_FILM * tau, 0));
          const wob = 1 + 0.35 * Math.exp(-tau * 1.4) * Math.cos(tau * 9 + k * 2);
          this.drops.add(p, L.r0 * (k % 3 === 1 ? 1.35 : 0.8), vv.lengthSq() > 0.01 ? vv.normalize() : null, wob);
        }
      }
    }
    // spray flicked off the edge as the blade goes through
    const f = this.fruit;
    const along = V3(-f.n.z, 0, f.n.x);
    for (const d of this.spray) {
      const tau = t - d.tb;
      if (tau < 0 || tau > 7) continue;
      const k = this.knifeAt(d.tb);
      const p0 = f.center.clone().addScaledVector(along, d.u * f.R * 0.9).addScaledVector(f.n, d.side * 1.3).setY(Math.max(1, k.y + 1.0));
      if (p0.y > f.R * 2.05) continue;
      const v = f.n.clone().multiplyScalar(d.side * d.v.x).add(V3(0, d.v.y, 0)).addScaledVector(along, d.v.z);
      const p = ballistic(p0, v, tau);
      if (p.y < 0.3) continue;
      const vv = v.clone().add(V3(0, -G_FILM * tau, 0));
      const sp = vv.length();
      this.drops.add(p, d.r * smooth(0, 0.08, tau), vv.normalize(), 1 + sp * 0.025);
    }
    this.drops.end();
  }
}

// the last drop: hangs from the knife, pinches off, falls and rings the crater lake
class LastDrop {
  constructor(scene, lakeWorld, tImpact, { h = 36, R = 1.9 } = {}) {
    this.lake = lakeWorld.clone(); this.tI = tImpact; this.h = h; this.R = R;
    this.tFall = Math.sqrt((2 * h) / G_FILM);
    this.td = tImpact - this.tFall;
    this.top = this.lake.clone().add(V3(0, h + R, 0));
    const mat = juiceMaterial('#dcff78');
    this.group = new THREE.Group(); scene.add(this.group);
    this.neck = new Ligament(mat, 64, 20);
    this.jet = new Ligament(mat, 40, 20);
    this.crown = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    this.crown.layers.set(1); this.crown.frustumCulled = false; this.crown.userData.cast = false;
    const nU = 128, nV = 10;
    this.crownGeo = gridSurface(nU, nV, () => V3(), {});
    this.crown.geometry = this.crownGeo; this.nU = nU; this.nV = nV;
    this.drops = new Drops(mat, 80);
    this.group.add(this.neck.mesh, this.jet.mesh, this.crown, this.drops.mesh);
    const r = rng(9090);
    this.splash = Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * TAU + r.range(-0.1, 0.1), vr: r.range(3.0, 5.6), vy: r.range(4.5, 8.5), r: r.range(0.16, 0.42), t: r.range(0.12, 0.3) }));
  }
  update(t) {
    const R = this.R;
    const show = t > this.td - 1.8 && t < this.tI + 5;
    this.group.visible = show;
    if (!show) return;
    this.drops.begin();
    // pendant drop swelling on the edge of the blade, then pinching off
    const hang = t < this.td;
    this.neck.mesh.visible = hang;
    if (hang) {
      const g = smooth(this.td - 1.8, this.td, t);
      const y0 = this.top.y + R * 1.5;
      const yb = this.top.y + R * 1.2 * (1 - g);
      this.neck.set((s) => V3(this.top.x, lerp(y0 + R * 0.4, yb - R * (0.5 + 0.5 * g), s), this.top.z), (s) => {
        const body = Math.sqrt(Math.max(0, 1 - Math.pow((s - 0.74) / 0.26, 2))) * R * (0.5 + 0.5 * g);
        const root = (1 - smooth(0, 0.4, s)) * R * 0.85;
        const thread = R * 0.42 * (1 - smooth(0.7, 1.0, g) * 0.88) * (1 - smooth(0.62, 0.8, s));
        return Math.max(body, root, thread, 0.02);
      });
    } else if (t < this.tI) {
      const tau = t - this.td;
      const p = V3(this.top.x, this.top.y - 0.5 * G_FILM * tau * tau, this.top.z);
      // Rayleigh's l=2 oscillation of a free drop: w^2 = 8 sigma / (rho R^3)
      const w = Math.sqrt((8 * JUICE.sigma) / (JUICE.rho * Math.pow(R * 1e-3, 3))) / SLOWMO;
      const st = 1 + 0.34 * Math.exp(-tau * 0.7) * Math.cos(w * tau);
      this.drops.add(p, R, V3(0, 1, 0), st);
      // satellite from the broken neck
      const q = V3(this.top.x, this.top.y + R * 1.25 + 1.5 * tau - 0.5 * G_FILM * tau * tau, this.top.z);
      if (tau < 2.2) this.drops.add(q, R * 0.28, V3(0, 1, 0), 1.2);
    }
    // impact: crown, then the Worthington jet and its droplet
    const k = t - this.tI;
    const crownT = 0.85;
    this.crown.visible = k > 0 && k < crownT;
    if (this.crown.visible) {
      const u = k / crownT;
      const rad = R * 0.75 + R * 2.3 * Math.sqrt(u);
      const hgt = R * 1.9 * Math.sin(Math.PI * Math.min(1, u * 1.05)) + 0.02;
      const p = this.crownGeo.attributes.position;
      for (let j = 0; j <= this.nV; j++) for (let i = 0; i <= this.nU; i++) {
        const a = (i / this.nU) * TAU, v = j / this.nV;
        const finger = 1 + 0.38 * Math.pow(Math.max(0, Math.cos(a * 13)), 6) * smooth(0.55, 1, v) * smooth(0.1, 0.5, u);
        const rr = rad + v * v * hgt * 0.55;
        const y = this.lake.y + hgt * v * finger * (1 - 0.15 * v);
        p.setXYZ(j * (this.nU + 1) + i, this.lake.x + Math.cos(a) * rr, y - 0.05, this.lake.z + Math.sin(a) * rr);
      }
      p.needsUpdate = true;
      this.crownGeo.computeVertexNormals();
    }
    for (const d of this.splash) {
      const tau = k - d.t;
      if (tau < 0) continue;
      const p = V3(this.lake.x + Math.cos(d.a) * (R * 1.6 + d.vr * tau), this.lake.y + 1.4 + d.vy * tau - 0.5 * G_FILM * tau * tau, this.lake.z + Math.sin(d.a) * (R * 1.6 + d.vr * tau));
      if (p.y > this.lake.y) this.drops.add(p, d.r);
    }
    const tj = k - 0.55;
    const jh = tj > 0 ? R * 4.6 * Math.max(0, Math.sin(Math.min(Math.PI, tj * 2.0))) : 0;
    this.jet.mesh.visible = jh > 0.05;
    if (jh > 0.05) {
      this.jet.set((s) => V3(this.lake.x, this.lake.y - 0.1 + s * jh, this.lake.z), (s) => R * (0.95 * Math.pow(1 - s, 2) + 0.2 + 0.28 * smooth(0.75, 0.9, s) * (1 - smooth(0.93, 1, s))) * smooth(1.0, 0.96, s) + 0.02);
    }
    const td2 = tj - 0.75;
    if (td2 > 0) {
      const y = this.lake.y + R * 4.4 + 1.2 * td2 - 0.5 * G_FILM * td2 * td2;
      if (y > this.lake.y) this.drops.add(V3(this.lake.x, y, this.lake.z), R * 0.5, V3(0, 1, 0), 1 + 0.2 * Math.cos(td2 * 12) * Math.exp(-td2));
    }
    this.drops.end();
  }
}
