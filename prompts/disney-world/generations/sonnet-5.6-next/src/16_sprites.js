// ───────────────────────────── instanced billboards (smoke, mist, spray, sparks) ─────────────────────────────
/**
 * mode 'puff'  : soft lumpy cloud, alpha blended
 * mode 'glow'  : round additive spark (HDR colours feed the bloom)
 */
class Billboards {
  constructor(max, mode = 'puff') {
    this.max = max; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // xyz, size
    this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // rgb, alpha
    this.c = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); // seed, stretch, dirx, diry (screen-space streak)
    for (const x of [this.a, this.b, this.c]) x.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.a); g.setAttribute('iB', this.b); g.setAttribute('iC', this.c);
    const glow = mode === 'glow';
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `
        attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
        varying vec2 vP; varying vec4 vCol; varying float vSeed;
        void main() {
          vP = position.xy; vCol = iB; vSeed = iC.x;
          vec4 mv = modelViewMatrix * vec4(iA.xyz, 1.0);
          vec2 p = position.xy;
          if (iC.y > 1.001) {
            // streak aligned with the projected velocity
            vec3 dv = (viewMatrix * vec4(iC.z, iC.w, 0.0, 0.0)).xyz;
            vec2 d = normalize(dv.xy + vec2(1e-5, 0.0));
            p = d * position.x * iC.y + vec2(-d.y, d.x) * position.y;
          }
          mv.xy += p * iA.w;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: glow ? `
        varying vec2 vP; varying vec4 vCol; varying float vSeed;
        void main() {
          float r = length(vP);
          if (r > 1.0) discard;
          float a = pow(1.0 - r, 1.7);
          float core = smoothstep(0.42, 0.0, r);
          gl_FragColor = vec4(vCol.rgb * (a + core * 1.6), 1.0) * vCol.a;
        }` : `
        varying vec2 vP; varying vec4 vCol; varying float vSeed;
        float h(vec2 p) { return fract(sin(dot(p, vec2(27.1, 61.7))) * 43758.545); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1,0)), f.x), mix(h(i + vec2(0,1)), h(i + vec2(1,1)), f.x), f.y); }
        void main() {
          float r = length(vP);
          float lump = n2(vP * 2.4 + vSeed * 37.0) * 0.55 + n2(vP * 5.1 - vSeed * 11.0) * 0.25;
          float a = smoothstep(1.0, 0.2, r + (lump - 0.4) * 0.75);
          if (a <= 0.003) discard;
          float lit = clamp(0.5 + vP.y * 0.42 - vP.x * 0.22 + (lump - 0.4) * 0.5, 0.0, 1.0);
          vec3 col = vCol.rgb * mix(vec3(0.66, 0.62, 0.86), vec3(1.14, 1.04, 0.96), lit);
          gl_FragColor = vec4(col, a * vCol.a);
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.geo = g;
  }
  begin() { this.n = 0; }
  add(x, y, z, size, r, g, b, alpha, seed = 0, stretch = 1, dx = 0, dy = 0) {
    if (this.n >= this.max || alpha <= 0.002) return;
    const i = this.n++ * 4;
    const A = this.a.array, B = this.b.array, C = this.c.array;
    A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = size;
    B[i] = r; B[i + 1] = g; B[i + 2] = b; B[i + 3] = alpha;
    C[i] = seed; C[i + 1] = stretch; C[i + 2] = dx; C[i + 3] = dy;
  }
  end() {
    this.geo.instanceCount = this.n;
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}

// chimney smoke: puffs born at a fixed rate from a moving emitter, fully periodic
let SMOKE = null;
const SMOKERS = []; // { at(t, out), rate (puffs per loop), life, rise, size, tone }
function addSmoker(o) { SMOKERS.push(o); }
function buildSmoke() {
  SMOKE = new Billboards(420, 'puff');
  SMOKE.mesh.renderOrder = 5;
  fxScene.add(SMOKE.mesh);
  const p = new THREE.Vector3();
  onFrame((t) => {
    SMOKE.begin();
    for (const s of SMOKERS) {
      const step = T_LOOP / s.rate;
      for (let k = 0; k < s.rate; k++) {
        const born = k * step;
        const age = (t - born + T_LOOP) % T_LOOP;
        if (age > s.life) continue;
        s.at(born, p);
        const u = age / s.life;
        const h = hash2(k, s.rate);
        SMOKE.add(p.x + Math.sin(h * 9 + age * 2.2) * 0.35 * age + age * 0.9, p.y + s.rise * age * (1 - u * 0.35) + 0.2, p.z + Math.cos(h * 13 + age * 1.7) * 0.3 * age,
          s.size * (0.45 + 1.5 * u), s.tone, s.tone * 0.96, s.tone * 0.98, 0.78 * (1 - u) * smooth(0, 0.06, u), h);
      }
    }
    SMOKE.end();
  });
}
