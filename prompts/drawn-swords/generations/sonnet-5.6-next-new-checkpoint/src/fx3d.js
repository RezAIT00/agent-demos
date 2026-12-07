// Effects that live in the world: leaves, stone, dust, sparks, blade trails, shockwaves and the
// printed cloud wave. Everything is a closed-form function of time, so any frame can be drawn alone.

const FX = { mats: [], trails: [] };

function setFxDepth(cam) {
  for (const m of FX.mats) {
    m.uniforms.tDepth.value = GL.gbuf.depthTexture;
    m.uniforms.uNear.value = cam.near;
    m.uniforms.uFar.value = cam.far;
    m.uniforms.uStyle.value = SHARED.uStyle.value;
  }
}

// ---------------------------------------------------------------- blade trails
const TRAIL_VS = /* glsl */`
in vec2 aUv;
out vec2 vT; out float vZ;
void main(){ vT = aUv; vec4 mv = viewMatrix*vec4(position,1.); vZ = -mv.z; gl_Position = projectionMatrix*mv; }
`;
// aUv.x: 0 at the blade now, 1 at the oldest sample. aUv.y: 0 near the guard, 1 at the tip.
const TRAIL_FS = /* glsl */`
precision highp float;
layout(location=0) out vec4 outColor;
in vec2 vT; in float vZ;
uniform highp sampler2D tDepth;
uniform float uNear, uFar, uAmt, uSeed;
uniform int uStyle;
uniform vec3 uTint;
${GLSL_COMMON}
void main(){
  float d = texture(tDepth, gl_FragCoord.xy/vec2(1920.,1080.)).r;
  float sz = (uNear*uFar)/(uFar - d*(uFar-uNear));
  if(sz < vZ - .04) discard;
  float age = vT.x, w = vT.y;
  float streak = vn2(vec2(w*38. + uSeed, age*2.2));
  float fine = vn2(vec2(w*110. + uSeed*3., age*4.));
  // the crescent thins toward its old end
  float lo = mix(uStyle==2 ? .22 : .56, .975, pow(age, .7));
  float body = smoothstep(lo-.02, lo+.02, w) * (1.-smoothstep(.985,1.,w));
  vec3 col = vec3(1.); float a = 0.;
  if(uStyle==1){
    float core = step(.8 + age*.14, w);
    float mid = step(.52 + age*.3, w);
    col = core>.5 ? vec3(1.) : mid>.5 ? mix(vec3(1.), uTint, .55) : uTint;
    a = body * (core>.5 ? 1. : mid>.5 ? .88 : .55*step(.38, streak)) * (1.-smoothstep(.72,1.,age + (fine-.5)*.3));
  } else if(uStyle==0){
    col = mix(vec3(1.,.97,.86), uTint, 1.-w);
    a = body * smoothstep(.25,.8, streak*.6+fine*.4 + (w-.6)*.7) * (1.-age) * .85;
  } else if(uStyle==2){
    // dry brush
    float dry = step(age*.9 + .08, streak*.55 + fine*.45);
    float edge = step(.955, w);
    col = edge>.5 && age<.7 ? vec3(.98,.97,.95) : vec3(.045,.035,.035);
    a = body*max(dry, edge*step(age,.7));
  } else if(uStyle==3){
    float key = max(1.-smoothstep(lo+.03, lo+.05, w), step(.955, w));
    col = key>.5 ? vec3(.09,.06,.11) : mix(vec3(1.), uTint, step(w, .7)*.55);
    a = body * step(age, .86) * step(.04, w);
    float gap = step(abs(fract(w*5.)-.5), .09)*step(.45, age);
    a *= 1.-gap;
  } else if(uStyle==4){
    float ln = step(abs(w-.93), .008) + step(abs(w-.62), .006)*step(age,.55);
    col = vec3(.2,.19,.23); a = clamp(ln,0.,1.)*step(age,.8);
  } else if(uStyle==5){
    float core = step(.82 + age*.12, w);
    float h = step(.5, vn2(vec2(w*70., age*1.5+uSeed)));
    col = core>.5 ? vec3(1.,.94,.82) : h>.5 && w<.7 ? vec3(.05,.02,.03) : uTint;
    a = body*(1.-smoothstep(.6,1.,age+(fine-.5)*.5))*(core>.5?1.:.9);
  } else {
    // printed: flat bands cut by a keyline
    float band = floor(w*14.);
    col = mod(band,2.)<1. ? vec3(.96,.93,.84) : uTint;
    float key = step(.4, abs(fract(w*14.)-.5));
    col = mix(col, vec3(.09,.07,.06), key);
    float tail = step(age, .42 + .4*step(.5, fract(band*.37+.2)));
    a = body*tail*step(mix(.74,.97,age), w);
  }
  a *= uAmt;
  if(a < .003) discard;
  outColor = vec4(col, a);
}
`;
function makeTrail(tint) {
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: TRAIL_VS, fragmentShader: TRAIL_FS, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { tDepth: U(null), uNear: U(0.05), uFar: U(3000), uAmt: U(1), uSeed: U(1), uStyle: U(0), uTint: U(col3(tint)) },
  });
  FX.mats.push(mat);
  const geo = new THREE.BufferGeometry();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, mat, geo };
}
const TRAIL_TINT = {
  A: { saku: '#ffb03c', paint: '#ffd9a0', toon: '#ffe437', grim: '#ff7a38', wood: '#c8402a' },
  B: { saku: '#62b8ff', paint: '#bcd4ff', toon: '#7cd8ff', grim: '#7aa8ff', wood: '#2c4a7c' },
};
// samples: array of {guard, tip} from now (index 0) back into the past
function setTrail(who, samples, style, amt, seed) {
  const tr = FX.trails[who === 'A' ? 0 : 1];
  tr.mesh.visible = false;
  if (!samples || amt <= 0) return;
  // only a blade that is moving leaves anything behind
  let travel = 0;
  for (let i = 1; i < samples.length; i++) travel += V.dist(samples[i].tip, samples[i - 1].tip);
  const a = amt * sstep(0.8, 1.9, travel);
  if (a <= 0.01) return;
  // smooth the sparse samples into an arc by swinging direction about the guard
  const M = 40;
  const pos = new Float32Array((M + 1) * 2 * 3), uv = new Float32Array((M + 1) * 2 * 2);
  const gs = curve3(samples.map((s) => s.guard), M + 1);
  const dirs = curve3(samples.map((s) => V.norm(V.sub(s.tip, s.guard))), M + 1);
  const len3 = V.dist(samples[0].tip, samples[0].guard);
  for (let i = 0; i <= M; i++) {
    const g0 = gs[Math.min(i, gs.length - 1)], d = V.norm(dirs[Math.min(i, dirs.length - 1)]);
    for (let k = 0; k < 2; k++) {
      const p = V.mad(g0, d, k ? len3 * 1.02 : len3 * 0.12);
      pos.set(p, (i * 2 + k) * 3);
      uv.set([i / M, k], (i * 2 + k) * 2);
    }
  }
  const idx = [];
  for (let i = 0; i < M; i++) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  tr.geo.dispose();
  tr.geo = new THREE.BufferGeometry();
  tr.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  tr.geo.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  tr.geo.setIndex(idx);
  tr.mesh.geometry = tr.geo;
  tr.mesh.visible = true;
  tr.mat.uniforms.uAmt.value = a;
  tr.mat.uniforms.uSeed.value = seed;
  tr.mat.uniforms.uTint.value.set(TRAIL_TINT[who][style] || '#ffffff');
}

// ---------------------------------------------------------------- things thrown about
// frame, kind, centre, count, power, spread
const GATE_HIT = [0.25, 1.9, -2.15];
const EVENTS = [];
const ev = (f, kind, p, n, power, extra) => EVENTS.push(Object.assign({ f, kind, p, n, power }, extra));
function buildEvents() {
  EVENTS.length = 0;
  const feet = (x, z = 0) => [x, groundY3(x, z), z];
  for (const c of CLASH) {
    if (c.tick) continue;
    const x = c.p[0];
    ev(c.f, 'ring', feet(x), Math.round(14 + c.power * 36), c.power);
    ev(c.f, 'leaf', [x, 0.3, 0], Math.round(c.power * 70), c.power);
    if (c.power > 0.45) ev(c.f, 'stone', feet(x), Math.round(c.power * 22), c.power);
  }
  // the first blow stirs the grass at both pairs of feet
  ev(243, 'puff', feet(-1.9), 12, 0.5, { vx: -1.6 });
  for (let f = 245; f <= 261; f += 4) ev(f, 'puff', feet(lerp(-1.8, -0.2, (f - 245) / 16)), 6, 0.35, { vx: -1.2 });
  // the limb comes off the old tree
  ev(396, 'leaf', [4.5, 2.4, -2.8], 110, 0.8, { tree: true });
  ev(414, 'ring', feet(4.2, -2.7), 16, 0.35);
  // first great blow: gate cracks, tree stripped, dust walls
  ev(553, 'stone', GATE_HIT, 40, 0.8);
  ev(553, 'leaf', [5.4, 3.0, -3.0], 160, 1, { tree: true });
  ev(556, 'ring', feet(0, -0.4), 54, 1.3, { wall: true });
  for (let f = 562; f <= 596; f += 3) {
    const x = lerp(-0.6, -1.75, E.out3((f - 562) / 34));
    ev(f, 'puff', feet(x, 0.12), 5, 0.55, { vx: -1.4 });
    ev(f, 'puff', feet(x - 0.1, -0.12), 4, 0.45, { vx: -1.2 });
  }
  ev(642, 'puff', feet(-1.9), 8, 0.3, { vx: -0.3 });
  // the crown of the tree
  ev(780, 'leaf', [5.6, 3.6, -3.2], 200, 1.1, { tree: true });
  ev(798, 'ring', feet(4.6, -3), 24, 0.55);
  ev(870, 'puff', feet(-0.76), 10, 0.4, { vx: 0 });
  // second great blow: the gate is cut in two
  ev(968, 'stone', [0.25, 2.05, -2.15], 46, 0.7);
  ev(992, 'ring', feet(0.9, -2.7), 40, 1.0, { wall: true });
  ev(994, 'stone', feet(0.8, -2.6), 20, 0.5);
  ev(1273, 'leaf', [5.4, 2.4, -3.0], 240, 1.6, { tree: true });
  ev(1276, 'ring', feet(0, -0.3), 70, 1.8, { wall: true });
  // footfalls of the flurry
  for (const f of [1115, 1140, 1153, 1168, 1179]) ev(f, 'puff', feet(f % 2 ? -0.9 : 0.8), 7, 0.4, { vx: f % 2 ? -1 : 1 });
}

const POOL = {};
function instPool(name, geo, mat, count, scene) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  scene.add(mesh);
  POOL[name] = { mesh, count, used: 0 };
  return POOL[name];
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function put(pool, p, rot, s) {
  if (pool.used >= pool.count) return;
  _e.set(rot[0], rot[1], rot[2]);
  _q.setFromEuler(_e);
  _p.set(p[0], p[1], p[2]);
  _s.set(s[0], s[1], s[2]);
  _m4.compose(_p, _q, _s);
  pool.mesh.setMatrixAt(pool.used++, _m4);
}

function initFx(scene) {
  buildEvents();
  // a leaf: pointed, with a fold down the middle
  const leaf = new MB();
  {
    const rows = [[-1, 0], [-0.5, 0.34], [0.1, 0.42], [0.6, 0.26], [1, 0]];
    const grid = rows.map(([x, w]) => [[x, 0.1, -w], [x, -0.04, 0], [x, 0.1, w]]);
    leaf.sheet(grid, { id: 1 });
  }
  instPool('leaf', leaf.geometry(), surface('leaf', { kind: 7, id: 244, side: THREE.DoubleSide, fog: 0.4, line: 0.55, fill: 0.5 }), 1400, scene);
  const stone = new MB();
  stoneBlock(stone, [0, 0, 0], [1, 0.72, 0.86], { id: 1, seed: 5, amp: 0.22, round: 0.18 });
  instPool('stone', stone.geometry(), surface('rock', { kind: 4, id: 246, fog: 0.4, line: 1 }), 260, scene);
  const puff = new MB();
  puff.ball([0, 0, 0], [1, 1, 1], { id: 1, lat: 14, lon: 20, bump: (d) => 1 + noise3(d[0] * 2.3 + 5, d[1] * 2.3, d[2] * 2.3) * 0.34 });
  instPool('dust', puff.geometry(), surface('dust', { kind: 0, id: 248, fog: 0.5, line: 0.35, fill: 0.4 }), 900, scene);
  for (const name of ['leaf', 'stone', 'dust']) POOL[name].mesh.layers.disable(1);
  POOL.stone.mesh.layers.enable(1);
  FX.trails = [makeTrail('#ffb03c'), makeTrail('#62b8ff')];
  FX.scene = new THREE.Scene();
  for (const t of FX.trails) FX.scene.add(t.mesh);
  buildWave();
  scene.add(FX.wave);
}

// place every airborne thing as it is at (fractional) frame f
function updateParticles(f, style, camPos) {
  const time = f / FPS;
  for (const k of Object.keys(POOL)) POOL[k].used = 0;
  const dead = style === 'dead', toon = style === 'toon';
  const stride = dead ? 7 : toon ? 2 : 1;
  // leaves riding the wind all through the duel
  for (let i = 0; i < 90; i += stride) {
    const r = RNG(4000 + i);
    const x0 = r() * 34 - 17, y0 = 0.15 + r() * r() * 5.5, z0 = r() * 14 - 9;
    const sp = 1.4 + r() * 1.8;
    const x = ((((x0 - time * sp + 17) % 34) + 34) % 34) - 17;
    const p = [x, groundY3(x, z0) + y0 + Math.sin(time * (1 + r()) + i) * 0.3, z0 + Math.sin(time * 0.7 + i * 3) * 0.6];
    if (camPos && V.dist(p, camPos) < 0.5) continue;
    const s = 0.028 + r() * 0.022;
    put(POOL.leaf, p, [time * (2 + r() * 4) + i, time * (1 + r() * 2), time * (3 + r() * 3)], [s, s, s]);
  }
  let n = 0;
  for (const e of EVENTS) {
    n++;
    const age = (f - e.f) / FPS;
    if (age < 0 || age > 7) continue;
    const r = RNG(7000 + n * 37);
    if (e.kind === 'leaf') {
      if (age > 5.5) continue;
      for (let i = 0; i < e.n; i += stride) {
        const a = r() * TAU, el = r() * 1.4 - 0.2, sp = (1.2 + r() * 5.5) * e.power;
        const drag = 2.2;
        const d = (1 - Math.exp(-drag * age)) / drag;
        const wind = age - d;
        const p = [e.p[0] + Math.cos(a) * Math.cos(el) * sp * d - wind * (1.1 + r()), e.p[1] + Math.sin(el) * sp * d + (e.tree ? 0 : sp * d * 0.3) - wind * (0.35 + r() * 0.35) + Math.sin(age * 5 + i) * 0.08, e.p[2] + Math.sin(a) * Math.cos(el) * sp * d + Math.sin(age * 3 + i * 2) * 0.12];
        const gy = groundY3(p[0], p[2]) + 0.02;
        if (p[1] < gy) p[1] = gy;
        const s = (0.03 + r() * 0.035) * clamp((5.5 - age) * 1.2);
        put(POOL.leaf, p, [age * (4 + r() * 8) + i, i, age * (3 + r() * 7)], [s, s, s]);
      }
    } else if (e.kind === 'stone') {
      for (let i = 0; i < e.n; i += stride) {
        const a = r() * TAU, sp = (0.8 + r() * 4.2) * (0.5 + e.power), up = 1.2 + r() * 4.4 * e.power;
        const s = (0.014 + r() * r() * 0.085) * (0.6 + e.power * 0.6);
        // fall until it meets the ground, then lie there
        let t = age;
        const y = (t0) => e.p[1] + up * t0 - 4.9 * t0 * t0;
        const px = (t0) => e.p[0] + Math.cos(a) * sp * t0, pz = (t0) => e.p[2] + Math.sin(a) * sp * t0 * 0.8;
        const tLand = (up + Math.sqrt(Math.max(0, up * up + 19.6 * (e.p[1] - groundY3(e.p[0], e.p[2]))))) / 9.8;
        const landed = t > tLand;
        if (landed) t = tLand;
        const p = [px(t), landed ? groundY3(px(t), pz(t)) + s * 0.4 : y(t), pz(t)];
        if (camPos && V.dist(p, camPos) < 0.45) continue;
        put(POOL.stone, p, [t * (3 + r() * 9), i, t * (2 + r() * 8)], [s, s, s]);
      }
    } else if (e.kind === 'ring' || e.kind === 'puff') {
      const ring = e.kind === 'ring';
      for (let i = 0; i < e.n; i += stride) {
        const life = (ring ? 0.65 : 0.42) + r() * 0.5 + e.power * (ring ? 0.45 : 0.2);
        const a = ring ? (i / e.n) * TAU + r() * 0.25 : r() * TAU;
        const sp = ring ? (2.6 + r() * 3.4) * (0.45 + e.power) : 0.3 + r() * 0.9;
        const rr = r(), rise = r();
        if (age > life) continue;
        const drag = 3.4;
        const d = (1 - Math.exp(-drag * age)) / drag;
        const x = e.p[0] + Math.cos(a) * (ring ? 0.25 + sp * d : sp * d) + (e.vx || 0) * d * 1.3;
        const z = e.p[2] + Math.sin(a) * (ring ? 0.25 + sp * d : sp * d) * (ring ? 1 : 0.5);
        const grow = E.out3(clamp(age / 0.18)) * (1 - E.in2(clamp((age - life * 0.35) / (life * 0.65))));
        const s = (0.045 + rr * 0.075) * (0.55 + e.power * (e.wall ? 1.35 : 0.7)) * grow;
        if (s < 0.004) continue;
        const y = groundY3(x, z) + s * 0.45 + d * (0.15 + rise * (e.wall ? 2.6 : 0.8));
        const p = [x, y, z];
        if (camPos && V.dist(p, camPos) < s * 2.5 + 0.6) continue;
        put(POOL.dust, p, [i, i * 2.4 + age, i * 1.7], [s * 1.12, s * 0.6, s * 1.12]);
      }
    }
  }
  for (const k of Object.keys(POOL)) {
    const P = POOL[k];
    P.mesh.count = P.used;
    P.mesh.instanceMatrix.needsUpdate = true;
  }
}

// grass bows in rings from each blow, and under the feet
function setGrassForces(f, poses) {
  const g = GL.grass.uniforms;
  const rings = CLASH.filter((c) => !c.tick && f >= c.f && f < c.f + 60).slice(-6);
  for (let i = 0; i < 6; i++) {
    const c = rings[i];
    if (c) g.uShock.value[i].set(c.p[0], 0, (f - c.f) / FPS, Math.min(1.4, c.power + 0.2));
    else g.uShock.value[i].set(0, 0, -1, 0);
  }
  const P = [poses.A, poses.B];
  for (let i = 0; i < 2; i++) g.uPush.value[i].set(P[i].x, P[i].z, 0.42, P[i].y > 0.15 ? 0 : 0.9);
}

// ---------------------------------------------------------------- sparks, thrown in depth
const SPARK_COL = {
  paint: ['#fff6d0', '#ffd080', '#ffb468'], saku: ['#ffffff', '#ffe070', '#ff7a28'], ink: ['#0b0909', '#0b0909', '#0b0909'],
  toon: ['#ffe437', '#ffffff', '#ff8a2a'], dead: ['#34323a', '#34323a', '#34323a'], grim: ['#fff4dc', '#ffb060', '#ff5a20'], wood: ['#f6ecd0', '#c8402a', '#e8a23c'],
};
function sparks3(g, style, cam, p0, age, power, seed, count) {
  if (age < 0 || age > 1.1) return;
  const r = RNG(seed);
  const cols = SPARK_COL[style];
  const step = style === 'dead' ? 11 : style === 'toon' ? 5 : style === 'wood' ? 2 : 1;
  g.save();
  g.lineCap = 'round';
  if (style === 'saku' || style === 'grim') g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < count; i++) {
    const u = r() * 2 - 1, a = r() * TAU;
    const q = Math.sqrt(1 - u * u);
    // thrown mostly across the line of the duel
    const dir = [q * Math.cos(a) * 0.55, u * 0.9 + 0.18, q * Math.sin(a)];
    const sp = (1.6 + r() * r() * 11) * (0.55 + power * 0.65);
    const life = 0.2 + r() * 0.75;
    const wdt = 0.0035 + r() * 0.0085;
    const ci = r();
    if (i % step || age > life) continue;
    const at3 = (t) => {
      const d = (1 - Math.exp(-3.6 * t)) / 3.6;
      return [p0[0] + dir[0] * sp * d, p0[1] + dir[1] * sp * d - 3.2 * t * t, p0[2] + dir[2] * sp * d];
    };
    const head = at3(age), tail = at3(Math.max(0, age - 0.045));
    const ph = project(cam, head), pt = project(cam, tail);
    if (ph[2] > 1 || pt[2] > 1) continue;
    const k = pxPerMetre(cam, head);
    const f = 1 - age / life;
    const w = clamp(wdt * k * (0.35 + f), 0.7, 34);
    const col = cols[ci < 0.4 ? 0 : ci < 0.75 ? 1 : 2];
    if (style === 'toon') {
      const st = [];
      for (let j = 0; j < 10; j++) st.push(at([ph[0], ph[1]], (j / 10) * TAU + age * 9 + i, (j % 2 ? 0.9 : 2.3) * w + 2));
      fill(g, st, col, 1);
      line(g, st, 3.5, '#17101c', true);
    } else if (style === 'paint') {
      circle(g, ph, w * 0.9, col, f * 0.95);
    } else if (style === 'wood') {
      const dx = ph[0] - pt[0], dy = ph[1] - pt[1], l = Math.hypot(dx, dy) || 1, n = [-dy / l, dx / l];
      const poly = [[pt[0], pt[1]], [(ph[0] + pt[0]) / 2 + n[0] * w, (ph[1] + pt[1]) / 2 + n[1] * w], [ph[0], ph[1]], [(ph[0] + pt[0]) / 2 - n[0] * w, (ph[1] + pt[1]) / 2 - n[1] * w]];
      fill(g, poly, col);
      line(g, poly, 1.6, '#171210', true);
    } else if (style === 'ink') {
      brush(g, [pt, ph], (v) => w * 1.5 * v + 0.4, '#0b0909');
      if (ci < 0.3) brush(g, [pt, ph], (v) => w * 0.5 * v + 0.2, '#fbf9f4');
    } else if (style === 'dead') {
      line(g, [pt, ph], 2.6, col);
    } else {
      brush(g, [pt, ph], (v) => w * 1.35 * v + 0.4, col);
    }
  }
  g.restore();
}

// expanding ring in the air round a blow, drawn in true perspective
function ring3(g, style, cam, p, age, power) {
  if (age < 0 || age > 0.5) return;
  const R2 = 0.15 + E.out3(age / 0.5) * 3.4 * (0.4 + power);
  const f = 1 - age / 0.5;
  // lies in the plane across the line of the duel, tipped to read from any side
  const right = v3([1, 0, 0]).applyQuaternion(cam.quaternion).toArray();
  const up = v3([0, 1, 0]).applyQuaternion(cam.quaternion).toArray();
  const pts = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * TAU;
    const q = project(cam, V.add(p, V.add(V.mul(right, Math.cos(a) * R2), V.mul(up, Math.sin(a) * R2 * 0.55))));
    if (q[2] > 1) return;
    pts.push([q[0], q[1]]);
  }
  if (style === 'ink' || style === 'toon') {
    for (let i = 0; i < 24; i++) brush(g, pts.slice(i * 3, i * 3 + 3), swell(4 + 18 * f * power), style === 'toon' ? '#17101c' : '#0b0909', f);
  } else if (style === 'wood') {
    line(g, pts, 5, '#f6ecd0', true, f);
    line(g, pts, 2, '#c8402a', true, f);
  } else if (style !== 'dead') {
    line(g, pts, 2 + 9 * f * power, '#ffffff', true, f * (style === 'paint' ? 0.4 : 0.8));
    if (style !== 'paint') line(g, pts, 1 + 3 * f, style === 'grim' ? '#0a0508' : '#ffd890', true, f * 0.8);
  }
}

// ---------------------------------------------------------------- the printed cloud wave
// An original design: stacked spiral curls of cloud rearing behind the duel, in three flats at
// three depths, so the camera finds parallax between them.
function waveCanvas(layer) {
  return cached('wave' + layer, () => {
    const cv = mkCanvas(2048, 1024);
    const g = cv.getContext('2d');
    const r = RNG(77 + layer * 19);
    const fillC = ['#3f6590', '#8fb0c4', '#f2ead4'][layer];
    const lineC = '#1c2c4c';
    const scale = [1, 0.84, 0.68][layer];
    const curl = (cx, cy, R2, dirn, turns) => {
      const pts = [];
      for (let i = 0; i <= 90; i++) {
        const u = i / 90;
        const a = Math.PI * (dirn > 0 ? 0.9 : 0.1) + dirn * u * TAU * turns;
        const rr = R2 * (1 - u * 0.86);
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      return pts;
    };
    // the body of the wave
    const crest = [];
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const x = u * 2048;
      const y = 1024 - (130 + Math.pow(Math.sin(u * Math.PI), 1.4) * 560 * scale + Math.sin(u * 19 + layer * 2) * 46);
      crest.push([x, y]);
    }
    const body = [[0, 1024], ...crest, [2048, 1024]];
    fill(g, body, fillC);
    line(g, crest, 9, lineC);
    // scallops along the crest, each ending in a curl
    for (let i = 3; i < 46; i += 3) {
      const p = crest[i];
      const R2 = (56 + r() * 74) * scale;
      const dirn = i < 24 ? 1 : -1;
      circle(g, [p[0], p[1] + R2 * 0.2], R2, fillC);
      line(g, ellipsePts([p[0], p[1] + R2 * 0.2], R2, R2, 0, 40, Math.PI * 0.95, Math.PI * 2.05), 8, lineC);
      line(g, curl(p[0], p[1] + R2 * 0.2, R2 * 0.74, dirn, 1.5), 6, lineC);
      for (let k = 1; k < 4; k++) circle(g, [p[0] + dirn * R2 * (0.7 + k * 0.34), p[1] - R2 * (0.2 + k * 0.06)], R2 * (0.24 - k * 0.05), '#f6efdc');
    }
    // two great spirals in the face of it
    for (const [x, y, R2, d] of [[640, 640, 250, 1], [1420, 660, 220, -1]]) {
      const s = curl(x, y + layer * 40, R2 * scale, d, 2.2);
      brush(g, s, taper(46 * scale, 0.02, 0.5), '#f6efdc', layer === 2 ? 0.6 : 0.92);
      line(g, s, 6, lineC);
    }
    // printed streaks following the swell
    for (let k = 1; k < 7; k++) {
      const stripe = crest.map((p) => [p[0], p[1] + k * 62 + Math.sin(p[0] * 0.01 + k) * 14]);
      line(g, stripe.slice(2, 46), 3, lineC, false, 0.45);
    }
    // bokashi: deepen toward the foot
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = lingrad(g, [0, 300], [0, 1024], [[0, 'rgba(28,44,76,0)'], [1, 'rgba(28,44,76,0.72)']]);
    g.fillRect(0, 0, 2048, 1024);
    g.globalCompositeOperation = 'source-over';
    const t = canvasTex(cv, { clamp: true });
    t.generateMipmaps = true;
    return t;
  });
}
function buildWave() {
  FX.wave = new THREE.Group();
  FX.waveMats = [];
  for (let layer = 0; layer < 3; layer++) {
    const mat = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide,
      vertexShader: 'out vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }',
      fragmentShader: 'precision highp float; layout(location=0) out vec4 c; layout(location=1) out vec4 i; in vec2 vU; uniform sampler2D tMap; void main(){ vec4 t = texture(tMap, vU); if(t.a < .5) discard; c = vec4(t.rgb, 1.); i = vec4(.5,.5,' + (250 + layer) + './255., .0); }',
      uniforms: { tMap: U(null) },
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), mat);
    m.frustumCulled = false;
    FX.waveMats.push(mat);
    FX.wave.add(m);
  }
  FX.wave.visible = false;
}
function setWave(k, style) {
  FX.wave.visible = k > 0.001 && style === 'wood';
  if (!FX.wave.visible) return;
  FX.wave.children.forEach((m, layer) => {
    FX.waveMats[layer].uniforms.tMap.value = waveCanvas(layer);
    const rise = E.out2(clamp(k * 1.25 - layer * 0.12));
    m.position.set(layer * 3.5 - 3, -22 + rise * 19.5 + layer * -0.8, -26 + layer * 5);
  });
}
