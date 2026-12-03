// ===================== weather: rain, snow, splashes, lightning =====================
U.uRainMap = { value: null }; U.uRainOrigin = { value: new THREE.Vector2() }; U.uPrecip = { value: 0 }; U.uSnowFall = { value: 0 };
const RAIN_VS = /* glsl */`
in vec3 position; in float aId;
uniform sampler2D uRainMap; uniform vec2 uRainOrigin; uniform float uPrecip, uSnowFall;
out vec2 vUv; out float vA; out vec3 vWorld;
void main(){
  float id = aId; vec3 h = h33(vec3(id*0.137, id*0.071, 3.3));
  float R = 28.; float H = 36.;
  vec2 cell = h.xy*2.*R;
  vec2 xz = uCamPos.xz + mod(cell - uCamPos.xz, 2.*R) - R;
  bool snow = uSnowFall > 0.5;
  float speed = snow ? 1.6 + h.z*0.8 : 11. + h.z*3.;
  float y = uCamPos.y + H*0.6 - mod(uTime*speed + h.z*H, H);
  vec2 drift = uWind.xy*uWind.z*(snow ? 1.6 : 2.8);
  if (snow) { xz += vec2(sin(uTime*0.9 + id), cos(uTime*0.7 + id*1.3))*0.6; }
  xz += drift*(H*0.6 - (uCamPos.y + H*0.6 - y))/speed*0.;
  vec3 c = vec3(xz.x, y, xz.y);
  // occlusion: below roofs / canopy -> hide
  vec2 muv = (c.xz - uRainOrigin)/128. + 0.5; float top = texture(uRainMap, muv).r;
  float vis = step(top, c.y) * step(float(int(id)) / 6000., uPrecip);
  vec3 vel = normalize(vec3(drift.x, -speed, drift.y));
  vec3 toC = normalize(uCamPos - c); vec3 side = normalize(cross(vel, toC));
  float len = snow ? 0.05 : 0.55 + h.x*0.3; float wid = snow ? 0.05 : 0.012;
  vec3 wp = snow ? c + (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0])*position.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1])*position.y)*0.06
                 : c + side*position.x*wid*2. + vel*position.y*len;
  vUv = position.xy + 0.5; vA = vis; vWorld = wp;
  gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.);
  if (vis < 0.5) gl_Position = vec4(2., 2., 2., 1.);
}`;
const RAIN_FS = /* glsl */`
in vec2 vUv; in float vA; in vec3 vWorld; uniform float uSnowFall; layout(location=0) out vec4 o;
void main(){
  vec2 p = vUv*2. - 1.;
  float a = uSnowFall > 0.5 ? smoothstep(1., 0.3, length(p)) : smoothstep(1., 0., abs(p.x))*smoothstep(1., 0.6, abs(p.y));
  vec3 light = uSkyHor*0.9 + uLightCol*0.15 + vec3(0.7,0.75,1.)*uLightning*0.6;
  float d = length(vWorld - uCamPos); a *= smoothstep(0.3, 1.5, d) * (uSnowFall > 0.5 ? 0.9 : 0.22);
  o = vec4(light*(uSnowFall > 0.5 ? 1.2 : 1.6)*a, a);
}`;
const SPLASH_VS = /* glsl */`
in vec3 position; in float aId; uniform sampler2D uRainMap; uniform vec2 uRainOrigin; uniform float uPrecip;
out vec2 vUv; out float vA;
void main(){
  float id = aId; float cyc = 0.45; float tt = uTime/cyc + h11(id*0.31)*10.; float k = floor(tt); float ph = fract(tt);
  vec3 h = h33(vec3(id, k, 7.1));
  vec2 xz = floor(uCamPos.xz) + (h.xy - 0.5)*36.;
  vec2 muv = (xz - uRainOrigin)/128. + 0.5; float top = texture(uRainMap, muv).r;
  vec3 c = vec3(xz.x, top + 0.02, xz.y);
  float s = 0.05 + ph*0.18;
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 wp = c + r*position.x*s + vec3(0,1,0)*(position.y + 0.5)*s*0.6;
  vUv = position.xy + 0.5; vA = (1. - ph)*step(id/1200., uPrecip)*step(abs(top - uCamPos.y), 30.);
  gl_Position = projectionMatrix*viewMatrix*vec4(wp, 1.);
}`;
const SPLASH_FS = /* glsl */`
in vec2 vUv; in float vA; layout(location=0) out vec4 o;
void main(){ vec2 p = vUv*2. - 1.; float ring = smoothstep(0.25, 0.0, abs(length(p*vec2(1., 1.6)) - 0.7)); float a = ring*vA*0.35; vec3 l = uSkyHor + uLightCol*0.1; o = vec4(l*a*1.5, a); }`;
const BOLT_FS = /* glsl */`
in vec2 vUv; uniform float uBoltI; layout(location=0) out vec4 o;
void main(){ float a = exp(-pow((vUv.x - 0.5)*4.5, 2.)); o = vec4(vec3(0.8, 0.85, 1.0)*a*uBoltI*400., a); }`;
class Weather {
  constructor() {
    const N = 6000; const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const ids = new Float32Array(N); for (let i = 0; i < N; i++) ids[i] = i; g.setAttribute('aId', new THREE.InstancedBufferAttribute(ids, 1)); g.instanceCount = N;
    const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    this.rain = new THREE.Mesh(g, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + RAIN_VS, fragmentShader: GLSL_COMMON + RAIN_FS, uniforms: U }, blend)));
    this.rain.frustumCulled = false; this.rain.renderOrder = 6; RENDER_.transScene.add(this.rain);
    const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('position', g.attributes.position); sg.setIndex([0, 1, 2, 0, 2, 3]); const sid = new Float32Array(1200); for (let i = 0; i < 1200; i++) sid[i] = i; sg.setAttribute('aId', new THREE.InstancedBufferAttribute(sid, 1)); sg.instanceCount = 1200;
    this.splash = new THREE.Mesh(sg, new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + SPLASH_VS, fragmentShader: GLSL_COMMON + SPLASH_FS, uniforms: U }, blend)));
    this.splash.frustumCulled = false; this.splash.renderOrder = 6; RENDER_.transScene.add(this.splash);
    this.map = new Float32Array(128 * 128).fill(-1000); this.mapTex = new THREE.DataTexture(this.map, 128, 128, THREE.RedFormat, THREE.FloatType); this.mapTex.minFilter = this.mapTex.magFilter = THREE.NearestFilter; this.mapTex.needsUpdate = true;
    U.uRainMap.value = this.mapTex; this.mapOrigin = V3(1e9, 0, 1e9); this.mapT = 0;
    this.boltMat = new THREE.RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: GLSL_COMMON + `in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: GLSL_COMMON + BOLT_FS, uniforms: Object.assign({}, U, { uBoltI: { value: 0 } }) }, blend, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.boltMesh = null; this.nextBolt = 8; this.flashT = -10;
  }
  updateMap(cam) {
    const ox = Math.floor(cam.x), oz = Math.floor(cam.z);
    if (Math.abs(ox - this.mapOrigin.x) < 6 && Math.abs(oz - this.mapOrigin.z) < 6 && this.mapT > 0) { this.mapT -= 1; return; }
    this.mapT = 30; this.mapOrigin.set(ox, 0, oz); U.uRainOrigin.value.set(ox, oz);
    const W = G.world; let k = 0;
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const x = ox - 64 + i, z = oz - 64 + j; let top = -1000;
      const c = W.getChunk(x >> 4, z >> 4);
      if (c && c.blocks) { const lx = x & 15, lz = z & 15; for (let y = WORLD_H - 1; y > 0; y--) { const id = c.blocks[IDX(lx, y, lz)]; if (id && RENDER[id] !== RT.plant && id !== B.torch) { top = y + (id === B.water ? 0.875 : 1); break; } } }
      this.map[k++] = top;
    }
    this.mapTex.needsUpdate = true;
  }
  makeBolt(seed, start, end) {
    const rng = mulberry32(seed); const segs = [];
    const rec = (a, b, d, w) => { if (d === 0) { segs.push([a, b, w]); return; } const m = a.clone().lerp(b, 0.5); const len = a.distanceTo(b); m.add(V3((rng() - 0.5) * len * 0.35, (rng() - 0.5) * len * 0.12, (rng() - 0.5) * len * 0.35)); rec(a, m, d - 1, w); rec(m, b, d - 1, w);
      if (d > 2 && rng() < 0.45) { const dir = V3().subVectors(b, a).normalize(); const br = m.clone().add(dir.multiplyScalar(len * 0.6).add(V3((rng() - 0.5) * len * 0.7, -len * 0.25, (rng() - 0.5) * len * 0.7))); rec(m, br, d - 2, w * 0.5); } };
    rec(start, end, 8, 1);
    const pos = [], uv = [], cam = RENDER_.camera.position;
    for (const [a, b, w] of segs) { const dir = V3().subVectors(b, a); const side = V3().crossVectors(dir, V3().subVectors(cam, a)).normalize().multiplyScalar(2.2 * w + 0.4);
      const p0 = a.clone().sub(side), p1 = a.clone().add(side), p2 = b.clone().add(side), p3 = b.clone().sub(side);
      pos.push(...p0.toArray(), ...p1.toArray(), ...p2.toArray(), ...p0.toArray(), ...p2.toArray(), ...p3.toArray()); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (this.boltMesh) { this.boltMesh.geometry.dispose(); RENDER_.transScene.remove(this.boltMesh); }
    this.boltMesh = new THREE.Mesh(g, this.boltMat); this.boltMesh.frustumCulled = false; this.boltMesh.renderOrder = 7; RENDER_.transScene.add(this.boltMesh);
  }
  strike(seed, camPos, opts = {}) {
    const rng = mulberry32(seed * 7 + 1); const a = rng() * 6.28, r = opts.r !== undefined ? opts.r : 120 + rng() * 300;
    const gx = camPos.x + Math.cos(a) * r, gz = camPos.z + Math.sin(a) * r; const gy = opts.gy !== undefined ? opts.gy : (G.world.gen.surfaceY(Math.floor(gx), Math.floor(gz)) + 1);
    const top = V3(gx + (rng() - 0.5) * 200, 1300, gz + (rng() - 0.5) * 200);
    this.makeBolt(seed, top, V3(gx, gy, gz));
    ENV.bolt = { cloudPos: top.clone().add(V3(0, 300, 0)), ground: V3(gx, gy, gz) };
    this.flashT = opts.t !== undefined ? opts.t : G.t;
    if (G.audio && !DEMO) G.audio.thunder(r / 340, clamp(400 / (r + 100), 0.3, 1.5));
  }
  flashCurve(dt) { if (dt < 0 || dt > 1.2) return 0; return Math.max(Math.exp(-dt * 12), dt > 0.12 ? 0.8 * Math.exp(-(dt - 0.12) * 14) : 0, dt > 0.3 ? 0.6 * Math.exp(-(dt - 0.3) * 9) : 0); }
  update(dt, camPos, biomeCold, opts = {}) {
    // weather state machine (game only)
    if (!opts.scripted) {
      ENV.weatherTimer -= dt;
      if (ENV.weatherTimer <= 0) { ENV.weatherTimer = 150 + Math.random() * 240; const r = Math.random(); ENV.weatherTarget = r < 0.45 ? { rain: 0, storm: 0, coverage: 0.3 + Math.random() * 0.25 } : r < 0.65 ? { rain: 0, storm: 0, coverage: 0.6 } : r < 0.88 ? { rain: 1, storm: 0, coverage: 0.75 } : { rain: 1, storm: 1, coverage: 0.85 }; }
      const k = Math.min(1, dt * 0.05); ENV.rain = lerp(ENV.rain, ENV.weatherTarget.rain, k); ENV.storm = lerp(ENV.storm, ENV.weatherTarget.storm, k); ENV.coverage = lerp(ENV.coverage, ENV.weatherTarget.coverage, k);
      ENV.wetness = clamp((ENV.wetness || 0) + (ENV.rain > 0.3 && !biomeCold ? dt * 0.03 : -dt * 0.008), 0, 1);
      if (ENV.storm > 0.6) { this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = 4 + Math.random() * 12; this.strike((Math.random() * 1e6) | 0, camPos); } }
      ENV.lightning = this.flashCurve(G.t - this.flashT) * (ENV.storm > 0.3 ? 1 : 0);
    }
    if (this.boltMesh) { this.boltMat.uniforms.uBoltI.value = ENV.lightning; this.boltMesh.visible = ENV.lightning > 0.02; }
    const snowing = biomeCold; U.uSnowFall.value = snowing ? 1 : 0;
    U.uPrecip.value = clamp(ENV.rain, 0, 1);
    this.rain.visible = ENV.rain > 0.02; this.splash.visible = ENV.rain > 0.05 && !snowing;
    if (this.rain.visible) this.updateMap(camPos);
  }
}
