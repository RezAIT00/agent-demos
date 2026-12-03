/* ============================ EFFECTS ============================ */

class ParticleSys {
  constructor(max, additive) {
    this.max = max; this.n = 0;
    this.d = new Float32Array(max * 16); // x y z vx vy vz r g b size life max grav drag stretch grow
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aVel = mk(3); this.aCol = mk(4); this.aSize = mk(2);
    g.setAttribute('aPos', this.aPos); g.setAttribute('aVel', this.aVel); g.setAttribute('aCol', this.aCol); g.setAttribute('aSize', this.aSize);
    g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 aPos; attribute vec3 aVel; attribute vec4 aCol; attribute vec2 aSize; varying vec2 vP; varying vec4 vC;
        void main(){
          vP = position.xy; vC = aCol;
          vec4 mv = viewMatrix*vec4(aPos,1.0);
          vec3 vv = mat3(viewMatrix)*aVel;
          float sp = length(vv.xy);
          vec2 dir = sp > 0.001 ? vv.xy/sp : vec2(1.0,0.0);
          vec2 per = vec2(-dir.y, dir.x);
          float len = aSize.x + min(sp*aSize.y, 3.0);
          mv.xy += dir*position.x*len + per*position.y*aSize.x;
          gl_Position = projectionMatrix*mv;
        }`,
      fragmentShader: additive
        ? `varying vec2 vP; varying vec4 vC;
          void main(){ float d = length(vP); float a = max(0.0, 1.0-d); a *= a;
            gl_FragColor = vec4(vC.rgb*a*vC.a, 1.0); }`
        : `varying vec2 vP; varying vec4 vC;
          void main(){ float d = length(vP); float a = smoothstep(1.0, 0.1, d);
            gl_FragColor = vec4(vC.rgb, a*vC.a); }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 12 : 11;
    this.geo = g;
  }
  spawn(x, y, z, vx, vy, vz, r, g, b, size, life, grav = 0, drag = 0, stretch = 0, grow = 0) {
    let i = this.n;
    if (i >= this.max) i = (Math.random() * this.max) | 0; else this.n++;
    const d = this.d, o = i * 16;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    d[o + 6] = r; d[o + 7] = g; d[o + 8] = b; d[o + 9] = size; d[o + 10] = life; d[o + 11] = life;
    d[o + 12] = grav; d[o + 13] = drag; d[o + 14] = stretch; d[o + 15] = grow;
  }
  update(dt) {
    const d = this.d, P = this.aPos.array, V = this.aVel.array, C = this.aCol.array, S = this.aSize.array;
    let i = 0;
    while (i < this.n) {
      const o = i * 16;
      d[o + 10] -= dt;
      if (d[o + 10] <= 0) {
        this.n--;
        if (i < this.n) d.copyWithin(o, this.n * 16, this.n * 16 + 16);
        continue;
      }
      const k = d[o + 13] > 0 ? Math.exp(-d[o + 13] * dt) : 1;
      d[o + 3] *= k; d[o + 4] = d[o + 4] * k - d[o + 12] * dt; d[o + 5] *= k;
      d[o] += d[o + 3] * dt; d[o + 1] += d[o + 4] * dt; d[o + 2] += d[o + 5] * dt;
      d[o + 9] += d[o + 15] * dt;
      const f = d[o + 10] / d[o + 11];
      P[i * 3] = d[o]; P[i * 3 + 1] = d[o + 1]; P[i * 3 + 2] = d[o + 2];
      V[i * 3] = d[o + 3]; V[i * 3 + 1] = d[o + 4]; V[i * 3 + 2] = d[o + 5];
      C[i * 4] = d[o + 6]; C[i * 4 + 1] = d[o + 7]; C[i * 4 + 2] = d[o + 8]; C[i * 4 + 3] = Math.min(1, f * 1.6);
      S[i * 2] = d[o + 9]; S[i * 2 + 1] = d[o + 14];
      i++;
    }
    this.geo.instanceCount = this.n;
    if (this.n > 0) { this.aPos.needsUpdate = true; this.aVel.needsUpdate = true; this.aCol.needsUpdate = true; this.aSize.needsUpdate = true; }
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
}

/* Camera-facing quads between two points: tracers, bolts, lasers, tethers. */
class BeamSys {
  constructor(max) {
    this.max = max;
    this.timed = [];
    for (let i = 0; i < max; i++) this.timed.push({ a: new Vector3(), b: new Vector3(), r: 1, g: 1, bl: 1, w: 0.1, life: 0, max: 1, alpha: 1 });
    this.next = 0;
    this.imm = new Float32Array(max * 11); this.immN = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const cap = max * 2;
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aA = mk(3); this.aB = mk(3); this.aCol = mk(4); this.aW = mk(1);
    g.setAttribute('aA', this.aA); g.setAttribute('aB', this.aB); g.setAttribute('aCol', this.aCol); g.setAttribute('aW', this.aW);
    g.instanceCount = 0;
    this.geo = g; this.cap = cap;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 aA; attribute vec3 aB; attribute vec4 aCol; attribute float aW; varying vec2 vP; varying vec4 vC;
        void main(){
          vC = aCol; vP = position.xy;
          vec3 p = mix(aA, aB, position.x);
          vec3 d = aB - aA;
          vec3 s = cross(d, cameraPosition - p);
          float l = length(s);
          s = l > 1e-5 ? s/l : vec3(0.0,1.0,0.0);
          p += s*position.y*aW;
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: `varying vec2 vP; varying vec4 vC;
        void main(){
          float x = 1.0 - abs(vP.y);
          float core = pow(x, 6.0);
          float ends = smoothstep(0.0, 0.08, vP.x) * smoothstep(1.0, 0.92, vP.x);
          gl_FragColor = vec4((vC.rgb*x*x*0.8 + (vC.rgb + vec3(1.0))*core*0.8)*vC.a*ends, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
  }
  add(a, b, r, g, bl, w, life, alpha = 1) {
    const t = this.timed[this.next]; this.next = (this.next + 1) % this.max;
    t.a.copy(a); t.b.copy(b); t.r = r; t.g = g; t.bl = bl; t.w = w; t.life = t.max = life; t.alpha = alpha;
  }
  line(a, b, r, g, bl, w, alpha = 1) {
    if (this.immN >= this.max) return;
    const o = this.immN++ * 11, m = this.imm;
    m[o] = a.x; m[o + 1] = a.y; m[o + 2] = a.z; m[o + 3] = b.x; m[o + 4] = b.y; m[o + 5] = b.z;
    m[o + 6] = r; m[o + 7] = g; m[o + 8] = bl; m[o + 9] = w; m[o + 10] = alpha;
  }
  flush(dt) {
    const A = this.aA.array, B = this.aB.array, C = this.aCol.array, Wd = this.aW.array;
    let n = 0;
    for (let i = 0; i < this.max; i++) {
      const t = this.timed[i];
      if (t.life <= 0) continue;
      t.life -= dt;
      const f = Math.max(0, t.life / t.max);
      A[n * 3] = t.a.x; A[n * 3 + 1] = t.a.y; A[n * 3 + 2] = t.a.z;
      B[n * 3] = t.b.x; B[n * 3 + 1] = t.b.y; B[n * 3 + 2] = t.b.z;
      C[n * 4] = t.r; C[n * 4 + 1] = t.g; C[n * 4 + 2] = t.bl; C[n * 4 + 3] = f * t.alpha;
      Wd[n] = t.w * (0.5 + 0.5 * f);
      n++;
    }
    const m = this.imm;
    for (let i = 0; i < this.immN; i++) {
      const o = i * 11;
      A[n * 3] = m[o]; A[n * 3 + 1] = m[o + 1]; A[n * 3 + 2] = m[o + 2];
      B[n * 3] = m[o + 3]; B[n * 3 + 1] = m[o + 4]; B[n * 3 + 2] = m[o + 5];
      C[n * 4] = m[o + 6]; C[n * 4 + 1] = m[o + 7]; C[n * 4 + 2] = m[o + 8]; C[n * 4 + 3] = m[o + 10];
      Wd[n] = m[o + 9];
      n++;
    }
    this.immN = 0;
    this.geo.instanceCount = n;
    this.aA.needsUpdate = true; this.aB.needsUpdate = true; this.aCol.needsUpdate = true; this.aW.needsUpdate = true;
  }
  clear() { for (const t of this.timed) t.life = 0; this.immN = 0; }
}

const DISTORT_VERT_BILL = `uniform float uScale; varying vec2 vD;
  void main(){ vD = position.xy*2.0; vec4 mv = modelViewMatrix*vec4(0.0,0.0,0.0,1.0); mv.xy += position.xy*uScale*2.0; gl_Position = projectionMatrix*mv; }`;

function distortMat(frag, uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: Object.assign({ uScale: { value: 1 }, uAmp: { value: 0.02 }, uTime: { value: 0 } }, uniforms || {}),
    vertexShader: DISTORT_VERT_BILL,
    fragmentShader: 'uniform float uAmp; uniform float uTime; varying vec2 vD;\n' + frag,
  });
}

const FX = {
  add: null, soft: null, beams: null,
  decals: null, decalNext: 0, decalMax: 360,
  waves: [], waveNext: 0,
  trails: [], trailNext: 0,
  hazes: [],
  trauma: 0, kickDir: new Vector3(), stop: 0,
  flashCol: new Color(1, 1, 1), flashA: 0, flashDecay: 4,
  _m: new Matrix4(), _q: new Quaternion(), _q2: new Quaternion(), _s: new Vector3(), _v: new Vector3(), _w: new Vector3(),
  _z: new Vector3(0, 0, 1),

  init() {
    this.add = new ParticleSys(3200, true);
    this.soft = new ParticleSys(900, false);
    this.beams = new BeamSys(260);
    scene.add(this.add.mesh, this.soft.mesh, this.beams.mesh);

    const dg = new THREE.PlaneGeometry(1, 1);
    const dm = new THREE.MeshBasicMaterial({ map: TEX.scorch, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.decals = new THREE.InstancedMesh(dg, dm, this.decalMax);
    this.decals.frustumCulled = false;
    this.decals.renderOrder = 2;
    this._m.makeScale(0, 0, 0);
    for (let i = 0; i < this.decalMax; i++) this.decals.setMatrixAt(i, this._m);
    scene.add(this.decals);

    // shockwaves: a glowing ring plus a refracting bubble
    const ringGeo = new THREE.RingGeometry(0.86, 1.0, 64);
    const quad = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 12; i++) {
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.visible = false; ring.frustumCulled = false; scene.add(ring);
      const dist = new THREE.Mesh(quad, distortMat(`void main(){ float r = length(vD); float band = exp(-pow((r-0.82)*9.0, 2.0)); vec2 o = r > 0.001 ? vD/r : vec2(0.0); gl_FragColor = vec4(o*band*uAmp, 0.0, 1.0); }`));
      dist.visible = false; dist.frustumCulled = false; distortScene.add(dist);
      this.waves.push({ ring, dist, t: 0, dur: 1, r: 1, color: new Color(), horizontal: true });
    }

    // heat haze above the molten channels
    const hazeFrag = `float h(vec2 p){ return fract(sin(dot(p, vec2(41.3,289.1)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ float r = length(vD*vec2(0.8,1.0)); float m = smoothstep(1.0, 0.2, r);
        vec2 p = vD*vec2(5.0,7.0) + vec2(0.0, -uTime*3.2);
        vec2 o = vec2(n(p)-0.5, n(p+13.7)-0.5);
        gl_FragColor = vec4(o*m*uAmp, 0.0, 1.0); }`;
    for (const [x, z] of [[-36, -18], [-12, -18], [14, -18], [38, -18], [-36, 18], [-12, 18], [14, 18], [38, 18], [-6, -4], [6, 6]]) {
      const m = new THREE.Mesh(quad, distortMat(hazeFrag));
      m.position.set(x, 1.6, z); m.frustumCulled = false;
      m.material.uniforms.uScale.value = 7; m.material.uniforms.uAmp.value = 0.0046;
      distortScene.add(m); this.hazes.push(m);
    }

    for (let i = 0; i < 4; i++) this.trails.push(this.makeTrail());
  },

  /* ionized spiral left by the railgun */
  makeTrail() {
    const SEG = 360;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SEG * 2 * 3), 3));
    g.setAttribute('aRad', new THREE.BufferAttribute(new Float32Array(SEG * 2 * 3), 3));
    g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(SEG * 2), 1));
    const idx = [];
    for (let i = 0; i < SEG - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uAge: { value: 0 }, uLife: { value: 1.4 } },
      vertexShader: `attribute vec3 aRad; attribute float aT; uniform float uAge; varying float vT;
        void main(){ vT = aT; vec3 p = position + aRad*(0.16 + uAge*0.75); gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      fragmentShader: `uniform float uAge; uniform float uLife; varying float vT;
        void main(){ float k = clamp(1.0 - uAge/uLife, 0.0, 1.0);
          float flicker = 0.7 + 0.3*sin(vT*140.0 - uAge*40.0);
          gl_FragColor = vec4(vec3(0.25,1.7,2.8)*k*k*flicker, 1.0); }`,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 14;
    scene.add(mesh);

    const dgeo = new THREE.PlaneGeometry(1, 1);
    const dmat = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: new Vector3() }, uB: { value: new Vector3() }, uW: { value: 1.2 }, uAmp: { value: 0.02 }, uTime: { value: 0 } },
      vertexShader: `uniform vec3 uA; uniform vec3 uB; uniform float uW; varying vec2 vP; varying vec2 vPer; varying float vLen;
        void main(){
          vP = vec2(position.x+0.5, position.y*2.0);
          vec3 p = mix(uA, uB, vP.x);
          vec3 d = uB-uA; vec3 s = normalize(cross(d, cameraPosition - p) + 1e-5);
          p += s*vP.y*uW;
          vPer = normalize((viewMatrix*vec4(s,0.0)).xy + 1e-5);
          vLen = length(d)*vP.x;
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.0);
        }`,
      fragmentShader: `uniform float uAmp; uniform float uTime; varying vec2 vP; varying vec2 vPer; varying float vLen;
        void main(){ float m = 1.0 - abs(vP.y); float w = sin(vLen*3.1 - uTime*26.0 + vP.y*5.0);
          gl_FragColor = vec4(vPer*w*m*m*uAmp, 0.0, 1.0); }`,
    });
    const dmesh = new THREE.Mesh(dgeo, dmat);
    dmesh.frustumCulled = false; dmesh.visible = false;
    distortScene.add(dmesh);
    return { mesh, dmesh, age: 9, life: 1.4 };
  },

  railTrail(a, b, power) {
    const tr = this.trails[this.trailNext]; this.trailNext = (this.trailNext + 1) % this.trails.length;
    const g = tr.mesh.geometry;
    const P = g.attributes.position.array, R = g.attributes.aRad.array, T = g.attributes.aT.array;
    const SEG = 360;
    const dir = this._v.subVectors(b, a);
    const len = dir.length(); dir.multiplyScalar(1 / (len || 1));
    const u = this._w.set(0, 1, 0).cross(dir); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize();
    const vx = dir.y * u.z - dir.z * u.y, vy = dir.z * u.x - dir.x * u.z, vz = dir.x * u.y - dir.y * u.x;
    const turns = len * 0.85;
    for (let i = 0; i < SEG; i++) {
      const t = i / (SEG - 1);
      const ang = t * turns * TAU / 1.6;
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = u.x * c + vx * s, ry = u.y * c + vy * s, rz = u.z * c + vz * s;
      const px = a.x + dir.x * len * t, py = a.y + dir.y * len * t, pz = a.z + dir.z * len * t;
      for (let k = 0; k < 2; k++) {
        const o = (i * 2 + k) * 3, w = k ? 0.05 : -0.05;
        P[o] = px + dir.x * w; P[o + 1] = py + dir.y * w; P[o + 2] = pz + dir.z * w;
        R[o] = rx; R[o + 1] = ry; R[o + 2] = rz;
        T[i * 2 + k] = t;
      }
    }
    g.attributes.position.needsUpdate = true; g.attributes.aRad.needsUpdate = true; g.attributes.aT.needsUpdate = true;
    tr.age = 0; tr.life = 0.9 + power * 0.8;
    tr.mesh.material.uniforms.uLife.value = tr.life;
    tr.mesh.visible = true; tr.dmesh.visible = true;
    tr.dmesh.material.uniforms.uA.value.copy(a); tr.dmesh.material.uniforms.uB.value.copy(b);
    this.beams.add(a, b, 0.4, 1.9, 3.0, 0.2 + power * 0.18, 0.22);
    this.beams.add(a, b, 1.5, 2.6, 3.0, 0.07, 0.5);
  },

  /* ---- particle recipes ---- */
  sparks(p, nx, ny, nz, count, speed = 9, r = 4.2, g = 2.0, b = 0.45) {
    count = Math.ceil(count * QUALITY[SETTINGS.quality].particles);
    for (let i = 0; i < count; i++) {
      const s = speed * rand(0.35, 1.3);
      this.add.spawn(p.x, p.y, p.z,
        (nx + rand(-0.9, 0.9)) * s, (ny + rand(-0.6, 1.0)) * s, (nz + rand(-0.9, 0.9)) * s,
        r, g, b, rand(0.015, 0.045), rand(0.18, 0.65), 18, 1.2, 0.028);
    }
  },
  glow(p, r, g, b, size, life, grow = 0) { this.add.spawn(p.x, p.y, p.z, 0, 0, 0, r, g, b, size, life, 0, 0, 0, grow); },
  burst(p, count, speed, r, g, b, size, life, grav = 0, drag = 3, stretch = 0.02) {
    count = Math.ceil(count * QUALITY[SETTINGS.quality].particles);
    for (let i = 0; i < count; i++) {
      let x = rand(-1, 1), y = rand(-1, 1), z = rand(-1, 1);
      const l = Math.hypot(x, y, z) || 1; const s = speed * rand(0.4, 1.15) / l;
      this.add.spawn(p.x, p.y, p.z, x * s, y * s, z * s, r, g, b, size * rand(0.6, 1.4), life * rand(0.6, 1.3), grav, drag, stretch);
    }
  },
  smoke(p, count, size = 0.5, spread = 1.5, tone = 0.06) {
    count = Math.ceil(count * QUALITY[SETTINGS.quality].particles);
    for (let i = 0; i < count; i++) {
      this.soft.spawn(p.x + rand(-0.2, 0.2), p.y + rand(-0.2, 0.2), p.z + rand(-0.2, 0.2),
        rand(-1, 1) * spread, rand(0.2, 1.2) * spread, rand(-1, 1) * spread,
        tone, tone * 0.9, tone * 0.9, size * rand(0.6, 1.2), rand(0.5, 1.3), -0.4, 1.8, 0, size * 1.5);
    }
  },
  dust(p, radius, count) {
    count = Math.ceil(count * QUALITY[SETTINGS.quality].particles);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rand(-0.2, 0.2), s = radius * rand(1.4, 2.8);
      this.soft.spawn(p.x + Math.cos(a) * 0.4, p.y + 0.15, p.z + Math.sin(a) * 0.4,
        Math.cos(a) * s, rand(0.1, 1.4), Math.sin(a) * s, 0.2, 0.15, 0.13, rand(0.25, 0.55), rand(0.4, 0.9), 0, 3.2, 0, 1.3);
    }
  },
  ringPuff(p, r, g, b, radius = 5) {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU;
      this.add.spawn(p.x, p.y, p.z, Math.cos(a) * radius, -0.5, Math.sin(a) * radius, r, g, b, 0.07, 0.32, 0, 5, 0.04);
    }
  },
  explosion(p, size, magenta = false) {
    const r = magenta ? 4.0 : 4.5, g = magenta ? 0.35 : 1.5, b = magenta ? 2.6 : 0.2;
    this.glow(p, r * 1.6, g * 1.8, b * 1.5, size * 0.9, 0.16, size * 9);
    this.burst(p, 26 + size * 14, 9 + size * 5, r, g, b, 0.07 + size * 0.025, 0.55, 8, 2.2, 0.035);
    this.burst(p, 14, 4 + size * 2, r * 0.7, g * 0.7, b * 0.7, 0.35 * size, 0.35, 0, 4, 0);
    this.smoke(p, 8 + size * 4, size * 0.65, size * 1.4);
    LIGHTS.flash(p, magenta ? 0xff3fc8 : 0xff7a1e, 160 * size, 0.3, 10 + size * 8);
    this.shockwave(p, size * 3.2, 0.35, r * 0.35, g * 0.35, b * 0.35, false, 0.025);
  },
  shockwave(p, radius, dur, r, g, b, horizontal = true, amp = 0.045) {
    const w = this.waves[this.waveNext]; this.waveNext = (this.waveNext + 1) % this.waves.length;
    w.t = dur; w.dur = dur; w.r = radius; w.horizontal = horizontal;
    w.ring.position.copy(p); w.dist.position.copy(p);
    w.color.setRGB(r, g, b);
    w.ring.visible = true; w.dist.visible = true;
    w.dist.material.uniforms.uAmp.value = amp;
    if (horizontal) w.ring.rotation.set(-PI / 2, 0, 0);
  },
  decal(p, nx, ny, nz, size) {
    const n = this._v.set(nx, ny, nz).normalize();
    this._q.setFromUnitVectors(this._z, n);
    this._q2.setFromAxisAngle(this._z, rand(0, TAU));
    this._q.multiply(this._q2);
    const lift = 0.012 + (this.decalNext % 8) * 0.001;
    this._w.set(p.x + n.x * lift, p.y + n.y * lift, p.z + n.z * lift);
    this._s.set(size, size, 1);
    this._m.compose(this._w, this._q, this._s);
    this.decals.setMatrixAt(this.decalNext, this._m);
    this.decalNext = (this.decalNext + 1) % this.decalMax;
    this.decals.instanceMatrix.needsUpdate = true;
  },
  shake(amount, dx = 0, dy = 0, dz = 0) {
    if (!SETTINGS.shake) return;
    this.trauma = Math.min(1, this.trauma + amount);
    this.kickDir.x += dx * amount; this.kickDir.y += dy * amount; this.kickDir.z += dz * amount;
  },
  shakeAt(pos, amount, range = 30) {
    const d = pos.distanceTo(P.pos);
    if (d < range) this.shake(amount * (1 - d / range));
  },
  hitstop(t) { this.stop = Math.max(this.stop, t); },
  screenFlash(r, g, b, a, decay = 4) { this.flashCol.setRGB(r, g, b); this.flashA = Math.max(this.flashA, a); this.flashDecay = decay; },

  update(dt, time) {
    this.add.update(dt); this.soft.update(dt);
    for (const w of this.waves) {
      if (w.t <= 0) continue;
      w.t -= dt;
      if (w.t <= 0) { w.ring.visible = false; w.dist.visible = false; continue; }
      const k = 1 - w.t / w.dur, e = 1 - (1 - k) * (1 - k);
      const r = Math.max(0.05, w.r * e);
      w.ring.scale.set(r, r, r);
      if (!w.horizontal) w.ring.quaternion.copy(camera.quaternion);
      w.ring.material.color.copy(w.color).multiplyScalar((1 - k) * (1 - k));
      w.dist.material.uniforms.uScale.value = r * 1.15;
      w.dist.material.uniforms.uAmp.value *= Math.exp(-dt * 3.0);
    }
    for (const tr of this.trails) {
      if (!tr.mesh.visible) continue;
      tr.age += dt;
      tr.mesh.material.uniforms.uAge.value = tr.age;
      tr.dmesh.material.uniforms.uTime.value = time;
      tr.dmesh.material.uniforms.uAmp.value = 0.022 * Math.max(0, 1 - tr.age / tr.life);
      if (tr.age >= tr.life) { tr.mesh.visible = false; tr.dmesh.visible = false; }
    }
    for (const h of this.hazes) h.material.uniforms.uTime.value = time;
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    this.kickDir.multiplyScalar(Math.exp(-dt * 9));
    this.flashA = Math.max(0, this.flashA - dt * this.flashDecay);
  },
  clear() {
    this.add.clear(); this.soft.clear(); this.beams.clear();
    for (const w of this.waves) { w.t = 0; w.ring.visible = false; w.dist.visible = false; }
    for (const tr of this.trails) { tr.mesh.visible = false; tr.dmesh.visible = false; }
    this._m.makeScale(0, 0, 0);
    for (let i = 0; i < this.decalMax; i++) this.decals.setMatrixAt(i, this._m);
    this.decals.instanceMatrix.needsUpdate = true;
    this.decalNext = 0;
    this.trauma = 0; this.stop = 0; this.flashA = 0;
  },
};
