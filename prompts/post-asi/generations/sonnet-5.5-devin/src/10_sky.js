/* ============================ renderer, sky, light, post ===================== */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true, alpha: false });
renderer.setPixelRatio(1);
renderer.setSize(OUT_W, OUT_H, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
renderer.domElement.style.cssText = 'display:block;width:100vw;height:100vh;object-fit:contain;background:#000';
if (RENDER) renderer.domElement.style.cssText = `display:block;width:${OUT_W}px;height:${OUT_H}px`;

const camera = new THREE.PerspectiveCamera(28, OUT_W / OUT_H, 8, 20000);
const skyScene = new THREE.Scene();
const skyCam = new THREE.PerspectiveCamera(28, OUT_W / OUT_H, 1, 10000);

/* sun */
const SUN_DIR = new THREE.Vector3(-0.74, 0.50, 0.48).normalize();
const SUN_COL = new THREE.Color(1.0, 0.80, 0.58);
const FOG_COL = new THREE.Color(0.96, 0.66, 0.52);
scene.fog = new THREE.FogExp2(FOG_COL, 0.00032);

/* shared GLSL for sky + cloud sea */
const SKY_GLSL = /* glsl */`
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,3.7); a*=.5; } return s; }
`;
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  uniforms: { uSun: { value: SUN_DIR.clone() }, uPh: { value: 0 }, uEnv: { value: 0 } },
  vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: SKY_GLSL + `
  varying vec3 vDir; uniform vec3 uSun; uniform float uPh; uniform float uEnv;
  void main(){
    vec3 d = normalize(vDir); float h = d.y; float he = uEnv > 0.5 ? h : (h > 0.0 ? h * 3.4 : h);
    vec3 zen = vec3(0.002,0.010,0.11), mid = vec3(0.016,0.075,0.40), hi = vec3(0.12,0.22,0.70);
    vec3 hor = vec3(1.25,0.66,0.34), horLow = vec3(1.05,0.50,0.36);
    vec3 sky = mix(hor, hi, smoothstep(0.0, 0.14, he));
    sky = mix(sky, mid, smoothstep(0.10, 0.42, he));
    sky = mix(sky, zen, smoothstep(0.35, 0.95, he));
    float sd = max(dot(d, uSun), 0.);
    sky += vec3(1.0,0.50,0.22) * (pow(sd, 5.) * 0.30 + pow(sd, 40.) * 0.6);
    if (uEnv < 0.5) sky += vec3(2.2,1.6,1.0) * smoothstep(0.99935, 0.99975, sd) * 5.0;
    // faint stars high up
    if (uEnv < 0.5 && h > 0.2) { vec2 sp = d.xz / (h+0.3) * 260.; float st = step(0.9965, h21(floor(sp))) * smoothstep(0.25,0.7,h); sky += vec3(st) * 0.9; }
    vec3 col = sky;
    if (h < 0.0) {
      vec3 haze = mix(hor, horLow, smoothstep(0.0,-0.3,h));
      if (uEnv > 0.5) { col = mix(hor*0.9, vec3(0.65,0.45,0.55), smoothstep(0.0,-0.6,h)); }
      else {
        float t = 2.2 / max(-h, 0.015);
        vec2 p = d.xz * t * 0.55 + 0.35*vec2(cos(uPh*6.2831853), sin(uPh*6.2831853));
        float c = fb(p * 0.55), c2 = fb(p * 0.55 + normalize(uSun.xz) * 0.12);
        float cov = smoothstep(0.40, 0.62, c);
        float lit = clamp((c - c2) * 7.0 + 0.55, 0., 1.);
        vec3 cl = mix(vec3(0.46,0.34,0.62), vec3(1.55,0.98,0.66), lit);
        cl = mix(cl, vec3(1.3,1.05,0.92), smoothstep(0.58,0.8,c) * 0.6);
        vec3 deep = vec3(0.14,0.22,0.55);
        vec3 sea = mix(deep, cl, cov);
        float far = smoothstep(-0.02, -0.38, h);
        col = mix(haze, sea, far);
      }
    }
    gl_FragColor = vec4(col, 1.);
  }`
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 24), skyMat);
skyDome.renderOrder = -10; skyDome.frustumCulled = false;
skyScene.add(skyDome);

/* moon */
const moonMat = new THREE.ShaderMaterial({
  depthWrite: false, fog: false, transparent: false,
  uniforms: { uSun: { value: SUN_DIR.clone() } },
  vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(position); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: SKY_GLSL + `
  varying vec3 vN; varying vec3 vP; uniform vec3 uSun;
  void main(){
    vec3 n = normalize(vN);
    vec3 L = normalize(vec3(-0.55, 0.35, 0.75));
    float cr = fb(n.xy * 5.0 + n.z*3.) * 0.7 + fb(n.xz*14. + n.y*9.) * 0.3;
    float maria = smoothstep(0.45, 0.62, fb(n.yz*2.3 + 4.0));
    vec3 base = mix(vec3(0.92,0.9,0.88), vec3(0.34,0.36,0.46), maria*0.85);
    base *= 0.55 + 0.75 * smoothstep(0.35, 0.7, cr);
    float lit = clamp(dot(n, L)*1.2 + 0.18, 0., 1.);
    vec3 col = base * (0.05 + 0.62 * lit);
    gl_FragColor = vec4(col, 1.);
  }`
});
const moon = new THREE.Mesh(new THREE.SphereGeometry(95, 40, 24), moonMat);
moon.frustumCulled = false; moon.renderOrder = -5;
skyScene.add(moon);
const moonHalo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `varying vec2 vUv; void main(){ float d = length(vUv-0.5)*2.; float g = exp(-d*d*4.0)*0.35 + exp(-d*d*14.)*0.4; gl_FragColor = vec4(vec3(0.75,0.8,1.0)*g, g); }`
}));
moonHalo.frustumCulled = false; moonHalo.renderOrder = -6;
skyScene.add(moonHalo);

/* orbital ring + station (placed in sky-camera space) */
const orbital = new THREE.Group(); skyScene.add(orbital);

/* environment lighting (PMREM from a clean sky) */
(function makeEnv() {
  const pm = new THREE.PMREMGenerator(renderer);
  const es = new THREE.Scene();
  const m = skyMat.clone(); m.uniforms = { uSun: { value: SUN_DIR.clone() }, uPh: { value: 0 }, uEnv: { value: 1 } };
  es.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), m));
  scene.environment = pm.fromScene(es, 0.02).texture;
  scene.environmentIntensity = 0.42;
  pm.dispose();
})();

/* lights */
const sun = new THREE.DirectionalLight(SUN_COL, 4.4);
sun.castShadow = true;
sun.shadow.mapSize.set(RENDER ? 8192 : 4096, RENDER ? 8192 : 4096);
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.35; sun.shadow.radius = 3.0;
scene.add(sun); scene.add(sun.target);
const fillUp = new THREE.DirectionalLight(new THREE.Color(0.62, 0.50, 0.85), 0.4);
fillUp.position.set(120, -300, 160); scene.add(fillUp);
const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.68, 1.0), new THREE.Color(1.0, 0.72, 0.55), 0.18);
scene.add(hemi);
function fitSun(cx, cy, cz, ext) {
  sun.target.position.set(cx, cy, cz);
  sun.position.copy(SUN_DIR).multiplyScalar(900).add(sun.target.position);
  const c = sun.shadow.camera; c.left = -ext; c.right = ext; c.top = ext * 0.78; c.bottom = -ext * 0.78; c.near = 300; c.far = 1700; c.updateProjectionMatrix();
}

/* ---------------------------------------------------------------- post */
const rtMain = new THREE.WebGLRenderTarget(OUT_W * SS, OUT_H * SS, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rtMain);
composer.setPixelRatio(SS); composer.setSize(OUT_W, OUT_H);
const rpSky = new RenderPass(skyScene, skyCam); rpSky.clear = true;
const rpMain = new RenderPass(scene, camera); rpMain.clear = false; rpMain.clearDepth = true;
composer.addPass(rpSky); composer.addPass(rpMain);
const bloom = new UnrealBloomPass(new THREE.Vector2(OUT_W, OUT_H), 0.40, 0.7, 1.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTexel: { value: new THREE.Vector2(1 / (OUT_W * SS), 1 / (OUT_H * SS)) }, uSS: { value: SS } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `
  uniform sampler2D tDiffuse; uniform vec2 uTexel; uniform float uSS; varying vec2 vUv;
  float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  void main(){
    vec3 c = vec3(0.); float ws = 0.;
    float sp = max(uSS, 1.0);
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
      vec2 o = (vec2(float(i), float(j)) - 1.5) * (sp * 0.5);
      float wx = (i == 0 || i == 3) ? 1.0 : 5.0, wy = (j == 0 || j == 3) ? 1.0 : 5.0;
      float w = wx * wy; c += texture2D(tDiffuse, vUv + o * uTexel).rgb * w; ws += w;
    }
    c /= ws;
    // grade (display-referred)
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.20);
    c = c * c * (3.0 - 2.0 * c) * 0.18 + c * 0.82;
    vec2 q = vUv - 0.5; float v = 1.0 - dot(q, q) * 0.42; c *= v;
    c += (h12(gl_FragCoord.xy) - 0.5) / 255.0 * 1.1;
    gl_FragColor = vec4(clamp(c, 0., 1.), 1.0);
  }`
};
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);
