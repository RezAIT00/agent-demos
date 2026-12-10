// ───────────────────────── sky and the sea of clouds ─────────────────────────
const FSQ_VERT = /* glsl */`
precision highp float;
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const _fsqScene = new THREE.Scene(), _fsqCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
let _fsqMesh = null;
function drawFullscreen(renderer, material, target, layer) {
  if (!_fsqMesh) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    _fsqMesh = new THREE.Mesh(g, material);
    _fsqMesh.frustumCulled = false;
    _fsqScene.add(_fsqMesh);
  }
  _fsqMesh.material = material;
  renderer.setRenderTarget(target, layer);
  renderer.render(_fsqScene, _fsqCam);
}
function fsqMaterial(frag, uniforms, extra = {}) {
  return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: FSQ_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
}

// tileable Perlin-Worley volume for cloud shapes, built on the GPU
function makeCloudNoise(renderer) {
  const N = 96;
  const rt = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false });
  rt.texture.type = THREE.UnsignedByteType;
  rt.texture.minFilter = THREE.LinearFilter; rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.RepeatWrapping;
  const mat = fsqMaterial(/* glsl */`
    precision highp float;
    uniform float uZ;
    in vec2 vUv;
    out vec4 o;
    vec3 h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float worley(vec3 p, float f){
      p *= f; vec3 i = floor(p), q = fract(p); float d = 1.0;
      for (int z=-1; z<=1; z++) for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec3 b = vec3(x,y,z); vec3 r = b + h3(mod(i + b, f)) - q; d = min(d, dot(r,r));
      }
      return 1.0 - clamp(sqrt(d), 0.0, 1.0);
    }
    float grad(vec3 i, vec3 f, float per){ vec3 g = h3(mod(i, per) + 17.0) * 2.0 - 1.0; return dot(g, f); }
    float perlin(vec3 p, float per){
      p *= per; vec3 i = floor(p), f = fract(p); vec3 u = f*f*f*(f*(f*6.0-15.0)+10.0);
      return mix(mix(mix(grad(i,f,per), grad(i+vec3(1,0,0),f-vec3(1,0,0),per), u.x), mix(grad(i+vec3(0,1,0),f-vec3(0,1,0),per), grad(i+vec3(1,1,0),f-vec3(1,1,0),per), u.x), u.y),
                 mix(mix(grad(i+vec3(0,0,1),f-vec3(0,0,1),per), grad(i+vec3(1,0,1),f-vec3(1,0,1),per), u.x), mix(grad(i+vec3(0,1,1),f-vec3(0,1,1),per), grad(i+vec3(1,1,1),f-vec3(1,1,1),per), u.x), u.y), u.z);
    }
    void main(){
      vec3 p = vec3(vUv, uZ);
      float pf = 0.0, a = 0.5, f = 4.0;
      for (int k=0; k<4; k++){ pf += a * perlin(p, f); a *= 0.55; f *= 2.0; }
      pf = clamp(pf * 1.1 + 0.5, 0.0, 1.0);
      float w1 = worley(p, 4.0)*0.625 + worley(p, 8.0)*0.25 + worley(p, 16.0)*0.125;
      float w2 = worley(p, 8.0)*0.625 + worley(p, 16.0)*0.25 + worley(p, 32.0)*0.125;
      float w3 = worley(p, 16.0)*0.625 + worley(p, 32.0)*0.375;
      float pw = clamp((pf - (w1 - 1.0)) / (2.0 - w1), 0.0, 1.0);
      o = vec4(pw, w1, w2, w3);
    }
  `, { uZ: { value: 0 } });
  for (let z = 0; z < N; z++) {
    mat.uniforms.uZ.value = (z + 0.5) / N;
    drawFullscreen(renderer, mat, rt, z);
  }
  mat.dispose();
  renderer.setRenderTarget(null);
  return rt.texture;
}

const GLSL_CLOUDS = /* glsl */`
uniform sampler3D uCloudNoise;
uniform float uCloudSteps;
#define CLOUD_BOTTOM -150.0
#define CLOUD_MAX 46.0
// 0 inside the fan (under the lands), rising to 1 well away from it
float awayFromFan(vec3 p){
  float r = length(p.xz);
  float az = atan(p.x, -p.z);
  float d = max(max(uEdgeAz[0] - az, az - uEdgeAz[7]), 0.0) * r;
  if (r < 650.0) d = max(d, (650.0 - r) * 0.5);
  return smoothstep(30.0, 700.0, d);
}
float cloudTopAt(vec3 p, float away){
  float big = noiseT(p.xz * 0.000115 + 0.37).r;
  float mid = noiseT(p.xz * 0.00061 + 0.11).g;
  float billow = noiseT(p.xz * 0.0021 + 0.71).r;
  float puff = noiseT(p.xz * 0.0057 + 0.23).g;
  float t = -34.0 + (mid - 0.5) * 24.0 + (billow - 0.5) * 30.0 * (0.35 + 0.65 * away) + (puff - 0.5) * 17.0 * (0.4 + 0.6 * away);
  t += away * (smoothstep(0.46, 0.8, big) * 62.0 + (mid - 0.5) * 18.0);
  return t;
}
float cloudDensity(vec3 p, float lod){
  if (p.y > CLOUD_MAX || p.y < CLOUD_BOTTOM) return 0.0;
  float away = awayFromFan(p);
  float top = cloudTopAt(p, away);
  float h = top - p.y;
  if (h < -16.0) return 0.0;
  vec3 q = p + vec3(uTime * 3.0, 0.0, uTime * 1.2);
  vec4 n = textureLod(uCloudNoise, q * vec3(0.0034, 0.0060, 0.0034), lod);
  float body = h / 26.0 + (n.r - 0.62) * 1.7 + (n.g - 0.6) * 0.5;
  if (body <= 0.0) return 0.0;
  if (lod < 1.5 && body < 0.85) {
    vec4 d = textureLod(uCloudNoise, q * 0.0173 + n.gba * 0.12, lod);
    body -= (1.0 - (d.g * 0.65 + d.b * 0.35)) * 0.42 * (1.0 - body);
  }
  return clamp(body * 1.7, 0.0, 1.0);
}
vec3 sunColour(){ return vec3(1.0, 0.76, 0.50); }
vec3 cloudLight(vec3 p, vec3 rd, float dens, float away){
  // optical depth toward the low morning sun
  float od = 0.0;
  vec3 q = p;
  float st = 7.0;
  for (int i = 0; i < 4; i++) { q += uSunDir * st; od += cloudDensity(q, 2.0) * st; st *= 1.9; }
  float beer = exp(-od * 0.18) * 0.89 + exp(-od * 0.02) * 0.11;
  float powder = 1.0 - 0.55 * exp(-dens * 2.5);
  float mu = dot(rd, uSunDir);
  float g = 0.55;
  float ph = (1.0 - g*g) / pow(1.0 + g*g - 2.0*g*mu, 1.5) * 0.25 + 0.75;
  float top = cloudTopAt(p, away);
  float hh = clamp(1.0 - (top - p.y) / 55.0, 0.0, 1.0);
  vec3 amb = mix(vec3(0.035, 0.075, 0.31), vec3(0.20, 0.36, 0.80), hh * hh);
  vec3 col = amb * (0.55 + 0.45 * hh) + sunColour() * beer * powder * ph * 1.55;
  // cloud under the open fan takes its band as key light too: the spectrum lies on the cloud sea
  float r = length(p.xz);
  float az = atan(p.x, -p.z);
  float outside = max(max(uEdgeAz[0] - az, az - uEdgeAz[7]), 0.0) * r;
  if (r > 130.0 && outside < 650.0) {
    vec3 pc = p;
    float azc = clamp(az, uEdgeAz[0] + 0.004, uEdgeAz[7] - 0.006);
    pc.x = r * sin(azc); pc.z = -r * cos(azc);
    vec4 b = bandAt(pc);
    float w = exp(-outside / 330.0) * smoothstep(90.0, 340.0, r) * b.a;
    vec3 hue = b.rgb * b.rgb;
    col = mix(col, col * 0.12 + hue * (0.42 + 0.80 * beer), w * 0.93);
  }
  return col;
}
// returns premultiplied radiance in rgb and transmittance in a
vec4 marchClouds(vec3 ro, vec3 rd, float tMax, float jitter){
  float t0 = 0.0, t1 = min(tMax, 42000.0);
  if (abs(rd.y) < 1e-5) rd.y = 1e-5;
  float ta = (CLOUD_MAX - ro.y) / rd.y, tb = (CLOUD_BOTTOM - ro.y) / rd.y;
  t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb));
  if (t1 <= t0) return vec4(0.0, 0.0, 0.0, 1.0);
  float T = 1.0;
  vec3 col = vec3(0.0);
  float t = t0;
  float base = max(2.6, 140.0 / uCloudSteps);
  float firstT = -1.0;
  t += base * jitter * max(1.0, t0 * 0.006);
  for (int i = 0; i < 150; i++) {
    if (float(i) >= uCloudSteps || t >= t1 || T < 0.015) break;
    float dt = base + t * 0.0145 * (64.0 / uCloudSteps);
    vec3 p = ro + rd * t;
    float lod = t > 3500.0 ? 2.0 : t > 1200.0 ? 1.0 : 0.0;
    float away = awayFromFan(p);
    float h = cloudTopAt(p, away) - p.y;
    if (h < -16.0) { t += max(dt, min(-h * 0.7, 40.0 + t * 0.02) ); continue; }
    float d = cloudDensity(p, lod);
    if (d > 0.002) {
      if (firstT < 0.0) firstT = t;
      float a = 1.0 - exp(-d * min(dt, 40.0) * 0.115);
      vec3 c = cloudLight(p, rd, d, away);
      col += T * a * c;
      T *= 1.0 - a;
    }
    t += dt;
  }
  // rays that run out before covering the deck settle into solid distant cloud
  if (rd.y < -0.002 && t < t1 && T > 0.015 && tMax > 40000.0) {
    col += T * vec3(0.46, 0.52, 0.80); T = 0.0; if (firstT < 0.0) firstT = t;
  }
  if (firstT > 0.0) {
    float fog = 1.0 - exp(-max(firstT - 1500.0, 0.0) / 17000.0);
    vec3 hz = skyRadiance(normalize(vec3(rd.x, 0.025, rd.z)));
    col = mix(col, hz * (1.0 - T), fog);
  }
  return vec4(col, T);
}
`;

const SKY_COMPOSITE_FRAG = /* glsl */`
${GLSL_COMMON}
${GLSL_CLOUDS}
uniform sampler2D uScene;
uniform mat4 uProjInv;
uniform mat4 uViewInv;
uniform vec3 uCam;
in vec2 vUv;
out vec4 fragColor;
vec3 sunDisc(vec3 rd){
  float c = dot(rd, uSunDir);
  float ang = acos(clamp(c, -1.0, 1.0));
  float R = 0.00465;
  float d = smoothstep(R * 1.12, R * 0.9, ang);
  float limb = 1.0 - 0.55 * (1.0 - sqrt(max(0.0, 1.0 - pow(ang / R, 2.0))));
  return vec3(1.0, 0.9, 0.72) * (d * limb * 60.0) + vec3(1.0, 0.72, 0.45) * (exp(-ang * 38.0) * 0.55);
}
void main(){
  vec4 s = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0);
  vec4 v = uProjInv * vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
  vec3 rd = normalize((uViewInv * vec4(v.xyz / v.w, 0.0)).xyz);
  bool sky = s.a > 59000.0;
  float tMax = sky ? 1e6 : s.a;
  vec3 col = s.rgb;
  if (sky) {
    col = skyRadiance(rd) + sunDisc(rd);
    // thin high ice cloud, so the dome is never flat
    if (rd.y > 0.01) {
      vec2 p = rd.xz / (rd.y + 0.09);
      float c1 = noiseT(p * vec2(0.043, 0.11) + vec2(uTime * 0.0006, 0.0)).r;
      float c2 = noiseT(p * vec2(0.19, 0.36) + c1 * 0.4).g;
      float ci = smoothstep(0.52, 0.86, c1 * 0.7 + c2 * 0.45) * smoothstep(0.01, 0.12, rd.y) * (1.0 - smoothstep(0.35, 0.8, rd.y));
      col = mix(col, vec3(1.0, 0.93, 0.92), ci * 0.55);
    }
  }
  float jitter = fract(ign(gl_FragCoord.xy) + uSeed);
  vec4 cl = marchClouds(uCam, rd, tMax, jitter);
  col = col * cl.a + cl.rgb;
  col = min(max(col, vec3(0.0)), vec3(400.0));
  fragColor = vec4(col, sky ? 60000.0 : s.a);
}
`;

function makeSkyPass(renderer) {
  const uniforms = Object.assign({}, U, {
    uCloudNoise: { value: makeCloudNoise(renderer) },
    uCloudSteps: { value: 80 },
    uScene: { value: null },
    uProjInv: { value: new THREE.Matrix4() },
    uViewInv: { value: new THREE.Matrix4() },
    uCam: { value: new THREE.Vector3() },
  });
  const mat = fsqMaterial(SKY_COMPOSITE_FRAG, uniforms);
  return {
    uniforms,
    render(camera, sceneTex, target) {
      uniforms.uScene.value = sceneTex;
      uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
      uniforms.uViewInv.value.copy(camera.matrixWorld);
      uniforms.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      // the cloud march is the heaviest pass: send it in four strips
      const w = target.width, h = target.height, n = 4;
      target.scissorTest = true;
      for (let k = 0; k < n; k++) {
        const y0 = Math.floor(h * k / n), y1 = Math.floor(h * (k + 1) / n);
        target.scissor.set(0, y0, w, y1 - y0);
        drawFullscreen(renderer, mat, target);
        renderer.getContext().flush();
      }
      target.scissorTest = false;
    },
    draw(target, layer) { drawFullscreen(renderer, mat, target, layer); },
  };
}
