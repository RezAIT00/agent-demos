// ───────────────────────── renderer, voxel material, baked light volume ─────────────────────────
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: RENDER, alpha: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
const scene = new THREE.Scene();
const FOGC = new THREE.Color('#1a1d4a');
scene.fog = new THREE.Fog(FOGC, 300, 900);
const camera = new THREE.PerspectiveCamera(27, 1, 60, 4000);
const fxGroup = new THREE.Group(); scene.add(fxGroup);          // everything additive / transparent (skipped by the AO pass)
const U = {                                                     // shared uniforms
  uTime: { value: 0 }, uVol: { value: null }, uVolDyn: { value: null }, uVolMin: { value: new THREE.Vector3() }, uVolSize: { value: new THREE.Vector3(1, 1, 1) },
  uDyn: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uSTAxis: { value: new THREE.Vector2(ST_AXIS.x, ST_AXIS.z) }, uPxScale: { value: 1000 },
};

// light volume: 1 voxel per unit, trilinear filtered, sampled per pixel (so every lamp throws a coloured pool of light)
const VOL = { x0: -104, y0: -44, z0: -64, nx: 208, ny: 124, nz: 126 };
function bakeLightVolume() {
  const { x0, y0, z0, nx, ny, nz } = VOL, n = nx * ny * nz, S = new Float32Array(n * 3), Dn = new Float32Array(n * 4);
  for (let i = 0; i < LIGHTS.length; i += 8) {
    const lx = LIGHTS[i], ly = LIGHTS[i + 1], lz = LIGHTS[i + 2], r = LIGHTS[i + 3], g = LIGHTS[i + 4], b = LIGHTS[i + 5], rad = LIGHTS[i + 6], grp = LIGHTS[i + 7], r2 = rad * rad;
    const ax = Math.max(0, Math.floor(lx - rad - x0)), bx = Math.min(nx - 1, Math.ceil(lx + rad - x0)), ay = Math.max(0, Math.floor(ly - rad - y0)), by = Math.min(ny - 1, Math.ceil(ly + rad - y0)), az = Math.max(0, Math.floor(lz - rad - z0)), bz = Math.min(nz - 1, Math.ceil(lz + rad - z0));
    for (let z = az; z <= bz; z++) { const dz = z + 0.5 + z0 - lz; for (let y = ay; y <= by; y++) { const dy = y + 0.5 + y0 - ly, row = (z * ny + y) * nx; for (let x = ax; x <= bx; x++) {
      const dx = x + 0.5 + x0 - lx, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r2) continue; const q = 1 - d2 / r2, f = q * q / (1 + 5 * d2 / r2);
      if (grp < 0) { const k = (row + x) * 3; S[k] += r * f; S[k + 1] += g * f; S[k + 2] += b * f; } else Dn[(row + x) * 4 + grp] += (r + g + b) / 3 * f;
    } } }
  }
  const toH = THREE.DataUtils.toHalfFloat, a = new Uint16Array(n * 4), d = new Uint16Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = toH(Math.min(S[i * 3], 60)); a[i * 4 + 1] = toH(Math.min(S[i * 3 + 1], 60)); a[i * 4 + 2] = toH(Math.min(S[i * 3 + 2], 60)); a[i * 4 + 3] = 15360; }
  for (let i = 0; i < n * 4; i++) d[i] = toH(Math.min(Dn[i], 60));
  const mk = arr => { const t = new THREE.Data3DTexture(arr, nx, ny, nz); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  U.uVol.value = mk(a); U.uVolDyn.value = mk(d); U.uVolMin.value.set(x0, y0, z0); U.uVolSize.value.set(nx, ny, nz);
}

const GLSL_COMMON = /* glsl */`
uniform float uTime; uniform sampler3D uVol; uniform sampler3D uVolDyn; uniform vec3 uVolMin; uniform vec3 uVolSize; uniform vec3 uDyn[4]; uniform vec2 uSTAxis;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
vec3 hsvL(float h, float s, float v){ vec3 p = abs(fract(vec3(h) + vec3(1.,2./3.,1./3.))*6.-3.); vec3 c = v*mix(vec3(1.), clamp(p-1.,0.,1.), s); return c*c; }
vec3 volLight(vec3 p, vec3 n){ vec3 q = (p + n*0.75 - uVolMin)/uVolSize; vec3 s = texture(uVol, q).rgb; vec4 d = texture(uVolDyn, q); s += d.x*uDyn[0] + d.y*uDyn[1] + d.z*uDyn[2] + d.w*uDyn[3]; float m = max(s.r, max(s.g, s.b)); return s/(1.0 + 0.55*m); }
`;
const GLSL_PATTERN = /* glsl */`
{
  vec3 pp = vPat, pn = vPatN; float mode = vFx.y, str = vFx.x, p1 = vFx.z, p2 = vFx.w; bool side = abs(pn.y) < 0.5;
  vec2 fuv = side ? vec2(abs(pn.x) > 0.5 ? pp.z : pp.x, pp.y) : pp.xz;
  float cell = h31(floor((pp - pn*0.02)*2.0 + 0.001));
  vec3 alb = diffuseColor.rgb; float TAU = 6.2831853;
  if (mode < 0.5) { alb *= 0.88 + 0.24*cell; fxEm = vEm*str; }
  else if (mode < 1.5) {                                     // lit window grid
    alb *= 0.9 + 0.2*cell;
    if (side) { vec2 q = fuv/p1; vec2 id = floor(q), f = fract(q); float win = step(0.2,f.x)*step(f.x,0.8)*step(0.25,f.y)*step(f.y,0.8); float r = h21(id + floor(pn.xz*3.0)*7.0);
      float lit = step(r, p2); alb = mix(alb, vec3(0.02,0.03,0.06), win*0.85); fxEm = vEm*str*win*lit*(0.55 + 0.9*h21(id+3.7)); }
  }
  else if (mode < 2.5) {                                     // LED media facade: slow synchronized colour waves
    if (side) { vec2 q = fuv/max(p2,0.1); vec2 f = fract(q); float px = step(0.16,f.x)*step(0.2,f.y);
      float hue = fract(uTime/12.0 + pp.y*0.011 + p1 + 0.56); float wave = 0.5 + 0.5*sin(TAU*(pp.y*0.055 - uTime/4.0 + p1*3.0));
      float sweep = smoothstep(0.75, 1.0, sin(TAU*(fuv.x*0.06 + uTime/6.0 + p1*5.0)));
      fxEm = hsvL(hue + 0.12*sweep, 0.82, 1.0)*str*px*(0.28 + 0.72*wave + 0.5*sweep); alb *= 0.5; } else alb *= 0.6;
  }
  else if (mode < 3.5) {                                     // stone courses
    float ch = max(p1, 0.1); float row = floor(fuv.y/ch); float u = fuv.x/(ch*2.2) + 0.5*mod(row,2.0); vec2 f = vec2(fract(u), fract(fuv.y/ch));
    float mortar = clamp(step(f.x,0.09) + step(f.y,0.16), 0.0, 1.0); alb *= mix(1.0, 0.55, mortar*p2*2.0)*(0.82 + 0.36*h21(vec2(floor(u),row)));
  }
  else if (mode < 4.5) {                                     // glazed roof tiles
    if (!side) { float s = fract((p1 > 0.0 ? pp.x : pp.z)/abs(p1)); alb *= 0.74 + 0.5*smoothstep(0.0,0.5,abs(s-0.5)*2.0); } else alb *= 1.12;
    fxEm = vEm*str;
  }
  else if (mode < 5.5) {                                     // Shanghai Tower: light spiralling up the facade
    float ang = atan(vWPos.z - uSTAxis.y, vWPos.x - uSTAxis.x); float s = fract(ang/TAU*2.0 - vWPos.y*0.05 + uTime/6.0);
    float band = smoothstep(0.0,0.07,s)*smoothstep(0.42,0.2,s); float fl = 0.55 + 0.45*step(0.28, fract(vWPos.y/0.5));
    fxEm = side ? (vEm*(0.34 + 1.5*band) + vec3(0.5,0.75,1.0)*band*0.5)*str*fl : vec3(0.0); alb *= 0.7;
  }
  else if (mode < 6.5) {                                     // Oriental Pearl: magenta / violet LED patterns running over the spheres
    float w1 = 0.5 + 0.5*sin(pp.y*4.2 - uTime*TAU/2.0 + p1); float w2 = 0.5 + 0.5*sin((pp.x*0.9 + pp.z*1.3)*2.0 + uTime*TAU/3.0 + p1*2.0);
    float sp = step(0.86, h31(floor(pp*2.0) + mod(floor(uTime*2.0), 24.0)));
    vec3 c = mix(vEm, vec3(0.20,0.04,1.0), w2*0.85); fxEm = (c*(0.45 + 0.75*w1) + vec3(1.0,0.75,0.95)*sp*0.9)*str; alb *= 0.6;
  }
  else if (mode < 7.5) { fxEm = vEm*str*(0.84 + 0.16*sin(uTime*TAU/1.5 + p1*TAU)); }                       // lantern
  else if (mode < 8.5) { float s = max(0.0, sin(TAU*(uTime/max(p1,0.25) + p2))); fxEm = vEm*str*(0.08 + pow(s, 6.0)); }   // beacon
  else if (mode < 9.5) {                                     // edge outline in light
    vec3 a = (0.5 - abs(vLocal))*vBox; vec3 an = abs(vLocalN); float dx = an.x > 0.5 ? 1e3 : a.x, dy = (an.y > 0.5 || p2 > 0.5) ? 1e3 : a.y, dz = an.z > 0.5 ? 1e3 : a.z;
    float e = step(min(dx, min(dy, dz)), p1); alb *= 0.85 + 0.2*cell;
    if (side) { vec2 q = fuv/0.5; vec2 f = fract(q); float win = step(0.2,f.x)*step(0.3,f.y); float lit = step(h21(floor(q)), 0.34); fxEm = vec3(0.75,0.85,1.0)*0.55*win*lit; alb = mix(alb, vec3(0.03,0.04,0.08), win*0.7); }
    fxEm = mix(fxEm, vEm*str, e);
  }
  else if (mode < 10.5) {                                    // falling water streaks
    float ci_ = floor(fuv.x*3.0); float hh = h21(vec2(ci_, 3.0)); float sp = 0.5 + 0.25*floor(hh*3.0);
    float v = fuv.y*0.11 + uTime*sp + hh*7.0; float st = 0.5 + 0.5*sin(TAU*v); st *= st; float st2 = 0.5 + 0.5*sin(TAU*(v*2.0 + hh*3.0));
    float edge = smoothstep(0.0, 0.35, abs(fract(fuv.x*3.0) - 0.5));
    alb = mix(vec3(0.30,0.50,0.84), vec3(0.93,0.97,1.0), clamp(0.28 + 0.5*st + 0.22*st2*hh + 0.12*edge, 0.0, 1.0)); fxEm = alb*str*(0.55 + 0.45*st);
  }
  else if (mode < 11.5) { float f = fract(fuv.y/max(p1,0.1)); float band = side ? step(f, p2) : 0.0; alb *= 0.88 + 0.24*cell; fxEm = vEm*str*band; }   // light bands
  else if (mode < 12.5) {                                    // Harbin ice: candy colours shifting from inside
    float hue = fract(p1 + uTime/12.0 + pp.y*0.03 + pp.x*0.012); float pulse = 0.72 + 0.28*sin(TAU*(uTime/3.0 + p1*4.0 + cell));
    fxEm = hsvL(hue, 0.93, 1.0)*str*pulse*(0.55 + 0.5*cell); alb = mix(alb, hsvL(hue, 0.6, 0.8), 0.6);
  }
  else if (mode < 13.5) { float hue = fract(p1 + (vLocal.x*vBox.x + vLocal.z*vBox.z)*0.21 + uTime/3.0); float dot_ = step(0.3, fract((vLocal.x*vBox.x + vLocal.z*vBox.z + vLocal.y*vBox.y)*2.0)); fxEm = hsvL(hue, 0.9, 1.0)*str*(0.35 + 0.65*dot_); }   // multicolour LED strings
  else if (mode < 14.5) { vec3 lp = vLocal*vBox; float sc = floor(lp.x*2.5 + 0.5*floor(lp.y*2.5)) ; float hue = fract(p1 + 0.19*mod(sc + floor(lp.y*2.5)*2.0, 5.0)); fxEm = hsvL(hue, 0.95, 1.0)*str*(0.75 + 0.25*sin(TAU*(uTime/2.0 + p1*3.0))); alb = hsvL(hue, 0.9, 0.9); }   // dragon scales
  else { fxEm = vEm*str; }
  diffuseColor.rgb = alb;
}`;

function makeVoxelMaterial(dynamic) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.0 });
  m.defines = dynamic ? { DYNBOX: '' } : {};
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iFx; attribute vec3 iEm; uniform float uTime;
varying vec4 vFx; varying vec3 vEm; varying vec3 vWPos; varying vec3 vWN; varying vec3 vLocal; varying vec3 vLocalN; varying vec3 vBox; varying vec3 vPat; varying vec3 vPatN;`)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
mat4 iM4 = mat4(1.0);
#ifdef USE_INSTANCING
iM4 = instanceMatrix;
#endif
mvPosition = iM4 * mvPosition;
if (iFx.y > 6.5 && iFx.y < 7.5) { float a = uTime*6.2831853/3.0 + iFx.z*6.2831853; mvPosition.x += sin(a)*iFx.w; mvPosition.z += cos(a*2.0 + 1.0)*iFx.w*0.5; }
vec4 wp4 = modelMatrix * mvPosition; vWPos = wp4.xyz; vWN = normalize(mat3(modelMatrix) * mat3(iM4) * normal);
vLocal = position; vLocalN = normal; vBox = vec3(length(iM4[0].xyz), length(iM4[1].xyz), length(iM4[2].xyz)); vFx = iFx; vEm = iEm;
#ifdef DYNBOX
vPat = position * vBox; vPatN = normal;
#else
vPat = vWPos; vPatN = vWN;
#endif
mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vFx; varying vec3 vEm; varying vec3 vWPos; varying vec3 vWN; varying vec3 vLocal; varying vec3 vLocalN; varying vec3 vBox; varying vec3 vPat; varying vec3 vPatN;
${GLSL_COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 fxEm = vec3(0.0);
${GLSL_PATTERN}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance += fxEm;`)
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * volLight(vWPos, normalize(vWN));
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => dynamic ? 'vox-dyn' : 'vox';
  return m;
}
const BOXGEO = new THREE.BoxGeometry(1, 1, 1);
function makeBoxMesh(store, dynamic) {
  const g = BOXGEO.clone(), n = store.n;
  const mesh = new THREE.InstancedMesh(g, makeVoxelMaterial(dynamic), n);
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(store.m.subarray(0, n * 16), 16); if (dynamic) mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(store.c.subarray(0, n * 3), 3);
  g.setAttribute('iFx', new THREE.InstancedBufferAttribute(store.fx.subarray(0, n * 4), 4));
  g.setAttribute('iEm', new THREE.InstancedBufferAttribute(store.em.subarray(0, n * 3), 3));
  mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
