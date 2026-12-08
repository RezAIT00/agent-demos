// ===================== effects: steam, snow, sparkles, magic ribbons =====================
// All effects are closed-form functions of time, so any frame can be rendered on its own.

function puffs(parent, { n = 40, seed = 3, color = '#d8c8bc', opacity = 0.22, size = 1.2, additive = false } = {}) {
  const r = rng(seed);
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map: smokeTex(), color, transparent: true, opacity: 0, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, rotation: r() * 6.28 });
    const s = new THREE.Sprite(m);
    parent.add(s);
    list.push({ s, m, ph: r(), a: r() * 6.28, b: r(), c: r(), rot: (r() - 0.5) * 1.2 });
  }
  // emit(t) with a plume: origin [x,y,z], rise per second, drift, life, spread, amount
  return (t, { from = [0, 0, 0], rise = 1, drift = [0, 0, 0], life = 1.6, spread = 0.5, grow = 1.6, amount = 1, t0 = -100 } = {}) => {
    for (const p of list) {
      const local = t - t0 - p.ph * life;
      const u = ((local % life) + life) % life / life;
      const born = local >= 0 ? 1 : 0;
      p.s.position.set(
        from[0] + Math.cos(p.a) * spread * (0.3 + u) * p.b + drift[0] * u * life + Math.sin(u * 5 + p.a) * 0.12,
        from[1] + rise * u * life * (0.6 + p.c * 0.7),
        from[2] + Math.sin(p.a) * spread * 0.4 * p.b + drift[2] * u * life,
      );
      p.s.scale.setScalar(size * (0.35 + u * grow) * (0.7 + p.b * 0.6));
      p.m.opacity = opacity * amount * born * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (u < 0.87 ? 1 : 0.3);
      p.m.rotation = p.a + t * p.rot;
      p.s.visible = p.m.opacity > 0.003;
    }
  };
}

// drifting snow flakes inside a box
function snowfall(parent, { n = 260, box = [12, 8, 3], at = [0, 0, 0], size = 0.06, speed = 0.55, seed = 12, k = 1.4 } = {}) {
  const r = rng(seed);
  const mat = new THREE.SpriteMaterial({ map: glowTex(0.55), color: new THREE.Color('#dce8ff').multiplyScalar(k), transparent: true, opacity: 0.85, depthWrite: false });
  const list = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(mat);
    parent.add(s);
    list.push({ s, x: r(), y: r(), z: r(), sp: 0.6 + r() * 0.8, sw: r() * 6.28, sz: 0.4 + r() * 1.1 });
  }
  return (t) => {
    for (const f of list) {
      const y = (((f.y - (t * speed * f.sp) / box[1]) % 1) + 1) % 1;
      f.s.position.set(at[0] + (f.x - 0.5) * box[0] + Math.sin(t * 0.9 + f.sw) * 0.12, at[1] + (y - 0.5) * box[1], at[2] + (f.z - 0.5) * box[2]);
      f.s.scale.setScalar(size * f.sz);
    }
  };
}

// twinkling four-point sparkles; place(i, t) -> [x, y, z, scale, alpha]
function sparkles(parent, n, { color = '#ffffff', k = 3.2, tex = 'sparkle', seed = 8 } = {}) {
  const r = rng(seed);
  const list = [];
  const map = tex === 'flake' ? flakeTex() : sparkleTex();
  for (let i = 0; i < n; i++) {
    const m = new THREE.SpriteMaterial({ map, color: new THREE.Color(color).multiplyScalar(k), transparent: true, opacity: 0, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending });
    const s = new THREE.Sprite(m);
    parent.add(s);
    list.push({ s, m, a: r(), b: r(), c: r(), d: r(), e: r() });
  }
  return (t, place) => {
    list.forEach((p, i) => {
      const v = place(i, t, p);
      if (!v || v[4] <= 0.004) { p.s.visible = false; return; }
      p.s.visible = true;
      p.s.position.set(v[0], v[1], v[2]);
      p.s.scale.setScalar(v[3]);
      p.m.opacity = v[4];
      p.m.rotation = v[5] ?? p.a * 6.28;
    });
  };
}
const twinkle = (t, p, rate = 6) => Math.pow(0.5 + 0.5 * Math.sin(t * rate * (0.6 + p.b) + p.c * 6.28), 3);

// a glowing swirl of soda-white ribbon following path(u) for u in [0,1]
class Ribbon {
  constructor(parent, { width = 0.12, seg = 160, color = '#ffffff', k = 1.7, opacity = 0.9, seed = 1 } = {}) {
    this.seg = seg;
    this.width = width;
    this.seed = seed;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3));
    const uv = new Float32Array((seg + 1) * 4);
    const idx = [];
    for (let i = 0; i <= seg; i++) {
      uv.set([i / seg, 0, i / seg, 1], i * 4);
      if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color).multiplyScalar(k) }, uA: { value: opacity }, uT: U.time, uHead: { value: 1 }, uTail: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uA, uT, uHead, uTail; varying vec2 vUv; ${NOISE_GLSL}
        void main(){
          float u = vUv.x;
          float win = smoothstep(uTail, uTail+0.18, u) * (1.0 - smoothstep(uHead-0.05, uHead, u));
          float edge = 1.0 - abs(vUv.y*2.0-1.0);
          float streak = 0.45 + 0.75*vn(vec3(u*26.0 - uT*9.0, vUv.y*5.0, 1.0));
          float a = uA*win*smoothstep(0.0,0.75,edge)*streak;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor*(0.8+0.5*edge), a);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    parent.add(this.mesh);
  }
  set(path, head, tail, opacity) {
    this.mesh.visible = head > 0 && tail < 1 && opacity > 0.01;
    if (!this.mesh.visible) return;
    this.mat.uniforms.uHead.value = head;
    this.mat.uniforms.uTail.value = tail;
    if (opacity !== undefined) this.mat.uniforms.uA.value = opacity;
    const pos = this.mesh.geometry.attributes.position.array;
    const T = V3(), N = V3(), view = V3(0, 0, 1);
    for (let i = 0; i <= this.seg; i++) {
      const u = i / this.seg;
      const p = path(u), q = path(Math.min(1, u + 0.004)), q0 = path(Math.max(0, u - 0.004));
      T.set(q[0] - q0[0], q[1] - q0[1], q[2] - q0[2]).normalize();
      N.crossVectors(T, view).normalize();
      const w = this.width * (0.25 + 0.75 * Math.sin(Math.PI * u)) * (0.75 + 0.5 * noise3(u * 7, this.seed, 0));
      pos.set([p[0] + N.x * w, p[1] + N.y * w, p[2] + N.z * w, p[0] - N.x * w, p[1] - N.y * w, p[2] - N.z * w], i * 6);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}
// helix path helper around a vertical axis
const helix = (cx, cy, cz, r0, r1, y0, y1, turns, ph = 0) => (u) => {
  const a = u * turns * Math.PI * 2 + ph;
  const r = lerp(r0, r1, u);
  return [cx + Math.cos(a) * r, cy + lerp(y0, y1, u), cz + Math.sin(a) * r * 0.45];
};

// big soft out-of-focus lights drifting behind the action
function bokehField(parent, { n = 80, box = [14, 5, 3], at = [0, 0, -5], size = 0.14, colors = [WARM], k = 5, seed = 20 } = {}) {
  const r = rng(seed);
  const list = [];
  for (let i = 0; i < n; i++) {
    const col = colors[(r() * colors.length) | 0];
    const m = new THREE.Mesh(SPH(1, 8, 6), bulbMatFor(col, k));
    m.position.set(at[0] + (r() - 0.5) * box[0], at[1] + (r() - 0.5) * box[1], at[2] + (r() - 0.5) * box[2]);
    m.scale.setScalar(size * (0.5 + r() * 0.8));
    parent.add(m);
    list.push(m);
  }
  return list;
}
