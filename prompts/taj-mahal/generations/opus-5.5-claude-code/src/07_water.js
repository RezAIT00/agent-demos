// ============================================================================
//  Sky, planar reflections, water
// ============================================================================
const SUN_DIR = new THREE.Vector3(0.83, 0.30, 0.47).normalize();   // low morning sun, east-south-east
const SUN_COL = new THREE.Color(1.0, 0.77, 0.58);
const FOG_COL = new THREE.Color(0.86, 0.64, 0.50);

const GLSL_NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), u.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), u.x), u.y); }
float fbm2(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.1,9.3); a*=0.5; } return s; }
`;

function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: SUN_DIR }, time: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }`,
    fragmentShader: (location.search.includes('dbgsky') ? '#define DBG \n' : '') + `varying vec3 vDir; uniform vec3 sunDir; uniform float time;
${GLSL_NOISE}
void main(){
  vec3 d = normalize(vDir);
  float h = d.y;
  float sd = max(dot(d, sunDir), 0.0);
  vec3 zen = vec3(0.30, 0.46, 0.78), hor = vec3(0.96, 0.68, 0.54);
  vec3 col = mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.4));
  col += vec3(1.6, 0.9, 0.45) * pow(sd, 6.0) * 0.6 + vec3(4.0, 2.6, 1.6) * pow(sd, 400.0);
  if (h < 0.0) {
    // a sea of soft morning cloud far below the island (anti-solar side: pink band, lavender depths)
    float t = 900.0 / max(-h, 0.02);
    vec2 p = d.xz * t * 0.0016 + vec2(time * 0.004, time * 0.0015);
    float c = fbm2(p * 1.2);
    float c2 = fbm2(p * 3.0 + 7.0);
    float c3 = fbm2(p * 7.0 - 3.0);
    float cov = smoothstep(0.36, 0.66, c * 0.85 + c2 * 0.3);
    float hh = -h;
    vec3 haze = mix(vec3(0.92, 0.62, 0.50), vec3(0.62, 0.46, 0.54), smoothstep(0.0, 0.16, hh));
    haze = mix(haze, vec3(0.30, 0.34, 0.56), smoothstep(0.14, 0.85, hh));
    float lit = smoothstep(0.25, 0.85, c2 * 0.8 + c3 * 0.35);
    vec3 cloudCol = mix(vec3(0.38, 0.37, 0.58), vec3(0.92, 0.66, 0.54), lit) + vec3(0.5, 0.3, 0.15) * pow(sd, 3.0);
    vec3 below = mix(haze, cloudCol, cov * smoothstep(0.015, 0.2, hh) * 0.85);
    col = mix(hor, below, smoothstep(0.0, 0.04, hh));
  }
  #ifdef DBG
  col = h < 0.0 ? vec3(2.0,0.0,0.0) : vec3(0.0,2.0,0.0);
  #endif
  gl_FragColor = vec4(col, 1.0);
}`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), mat);
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

// ---- planar reflector for a horizontal plane at height h
function makeReflector(h, scale) {
  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4 });
  const cam = new THREE.PerspectiveCamera();
  const texMat = new THREE.Matrix4();
  const tmp = { n: new THREE.Vector3(0, 1, 0), plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(),
    view: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3(), rot: new THREE.Matrix4(), rp: new THREE.Vector3(0, h, 0) };
  function update(renderer, scene, camera, hideList) {
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.round(sz.x * scale), hh = Math.round(sz.y * scale);
    if (rt.width !== w || rt.height !== hh) rt.setSize(w, hh);
    const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    tmp.rp.set(camPos.x, h, camPos.z);
    tmp.view.subVectors(tmp.rp, camPos);
    if (tmp.view.dot(tmp.n) > 0) return;
    tmp.view.reflect(tmp.n).negate().add(tmp.rp);
    tmp.rot.extractRotation(camera.matrixWorld);
    tmp.look.set(0, 0, -1).applyMatrix4(tmp.rot).add(camPos);
    tmp.target.subVectors(tmp.rp, tmp.look).reflect(tmp.n).negate().add(tmp.rp);
    cam.position.copy(tmp.view);
    cam.up.set(0, 1, 0).applyMatrix4(tmp.rot).reflect(tmp.n);
    cam.lookAt(tmp.target);
    cam.far = camera.far; cam.near = camera.near;
    cam.updateMatrixWorld();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    texMat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    texMat.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    tmp.plane.setFromNormalAndCoplanarPoint(tmp.n, tmp.rp).applyMatrix4(cam.matrixWorldInverse);
    tmp.clip.set(tmp.plane.normal.x, tmp.plane.normal.y, tmp.plane.normal.z, tmp.plane.constant);
    const pm = cam.projectionMatrix.elements;
    tmp.q.x = (Math.sign(tmp.clip.x) + pm[8]) / pm[0];
    tmp.q.y = (Math.sign(tmp.clip.y) + pm[9]) / pm[5];
    tmp.q.z = -1.0; tmp.q.w = (1.0 + pm[10]) / pm[14];
    tmp.clip.multiplyScalar(2.0 / tmp.clip.dot(tmp.q));
    pm[2] = tmp.clip.x; pm[6] = tmp.clip.y; pm[10] = tmp.clip.z + 1.0 - 0.003; pm[14] = tmp.clip.w;
    for (const o of hideList) o.visible = false;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    for (const o of hideList) o.visible = true;
  }
  return { rt, texMat, update };
}

const MAX_BOATS = 28, MAX_RINGS = 40;
function waterMaterial(refl, o) {
  const boats = []; for (let i = 0; i < MAX_BOATS; i++) boats.push(new THREE.Vector4(0, 0, 0, 0));
  const rings = []; for (let i = 0; i < MAX_RINGS; i++) rings.push(new THREE.Vector4(0, 0, 0, 0));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tRefl: { value: refl.rt.texture }, texMat: { value: refl.texMat }, time: { value: 0 },
      sunDir: { value: SUN_DIR }, sunCol: { value: SUN_COL }, deep: { value: new THREE.Color(o.deep) },
      reflAmt: { value: o.refl }, waveAmp: { value: o.wave }, boats: { value: boats }, rings: { value: rings },
      fogCol: { value: FOG_COL }, fogNear: { value: 700 }, fogFar: { value: 2600 }, foamAmt: { value: o.foam ?? 1 },
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vW;
uniform sampler2D tRefl; uniform mat4 texMat; uniform float time; uniform vec3 sunDir; uniform vec3 sunCol; uniform vec3 deep;
uniform float reflAmt; uniform float waveAmp; uniform vec4 boats[${MAX_BOATS}]; uniform vec4 rings[${MAX_RINGS}];
uniform vec3 fogCol; uniform float fogNear; uniform float fogFar; uniform float foamAmt;
${GLSL_NOISE}
void main(){
  vec2 p = vW.xz;
  // gentle swell + fine ripples (analytic gradient)
  vec2 g = vec2(0.0);
  g += vec2(0.8, 0.3) * cos(dot(p, vec2(0.8, 0.3)) * 0.9 + time * 1.3) * 0.35;
  g += vec2(-0.4, 0.9) * cos(dot(p, vec2(-0.4, 0.9)) * 1.4 + time * 1.7) * 0.25;
  g += vec2(0.6, -0.7) * cos(dot(p, vec2(0.6, -0.7)) * 2.6 + time * 2.3) * 0.16;
  g += vec2(-0.9, -0.2) * cos(dot(p, vec2(-0.9, -0.2)) * 4.1 + time * 2.9) * 0.10;
  float n1 = vn(p * 1.7 + vec2(time * 0.35, time * 0.2)), n2 = vn(p * 1.7 + vec2(0.37, 0.0) + vec2(time * 0.35, time * 0.2)), n3 = vn(p * 1.7 + vec2(0.0, 0.37) + vec2(time * 0.35, time * 0.2));
  g += vec2(n2 - n1, n3 - n1) * 1.6;
  g *= waveAmp;
  float foam = 0.0;
  for (int i = 0; i < ${MAX_BOATS}; i++) {
    vec4 b = boats[i]; if (b.w <= 0.0) continue;
    vec2 d = p - b.xy; vec2 fw = vec2(cos(b.z), sin(b.z)); vec2 rt = vec2(-fw.y, fw.x);
    float al = dot(d, fw), la = dot(d, rt);
    float L = 3.0 + b.w * 3.0;
    if (al < L && al > -90.0) {
      float a = max(-al + L * 0.6, 0.0);
      float arm = exp(-pow((abs(la) - a * 0.36) / (0.5 + a * 0.06), 2.0)) * exp(-a / (14.0 + b.w * 10.0));
      float core = exp(-la * la / (0.6 + a * 0.05)) * exp(-a / (5.0 + b.w * 4.0)) * step(al, L * 0.3);
      float w = (arm + core) * min(b.w, 1.5);
      foam += w * (0.55 + 0.45 * vn(p * 3.0 + time * 2.0));
      g += rt * sign(la) * sin(abs(la) * 3.5 - a * 1.4 + time * 4.0) * arm * 0.9 * min(b.w, 1.2);
    }
  }
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    vec4 r = rings[i]; if (r.w <= 0.0) continue;
    vec2 d = p - r.xy; float rr = length(d) + 1e-3;
    float wv = sin(rr * 4.0 - time * 5.0 - r.z) * exp(-rr * 0.45) * r.w;
    g += d / rr * wv * 0.7;
    foam += exp(-rr * rr * 1.5) * r.w * 0.35;
  }
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 V = normalize(cameraPosition - vW);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec4 pc = texMat * vec4(vW + vec3(N.x, 0.0, N.z) * 1.6, 1.0);
  vec3 refl = texture2DProj(tRefl, pc).rgb;
  float k = clamp(reflAmt + fres * 0.5, 0.0, 1.0);
  vec3 body = deep * (0.55 + 0.6 * max(dot(N, sunDir), 0.0)) * vec3(1.0, 0.95, 0.85);
  vec3 col = mix(body, refl, k);
  vec3 H = normalize(sunDir + V);
  float nh = max(dot(N, H), 0.0);
  col += sunCol * (pow(nh, 900.0) * 60.0 + pow(nh, 90.0) * 1.2) * (0.35 + fres);
  float sp = smoothstep(0.86, 1.0, vn(p * 6.0 + time * 1.5) * vn(p * 7.3 - time * 1.1 + 3.0) * 1.9);
  col += sunCol * sp * pow(nh, 30.0) * 6.0;
  foam = clamp(foam * foamAmt, 0.0, 1.0);
  col = mix(col, vec3(1.15, 1.05, 0.95) * (0.6 + 0.5 * max(dot(N, sunDir), 0.0)), foam * 0.8);
  float dist = length(cameraPosition - vW);
  col = mix(col, fogCol, smoothstep(fogNear, fogFar, dist) * 0.85);
  gl_FragColor = vec4(col, 1.0);
}`,
  });
  return mat;
}

// geometry of horizontal quads for a set of cells
function quadsGeometry(cells, y) {   // cells: [x0, z0, x1, z1] world rects
  const pos = new Float32Array(cells.length * 12), idx = new Uint32Array(cells.length * 6);
  cells.forEach(([x0, z0, x1, z1], n) => {
    pos.set([x0, y, z0, x0, y, z1, x1, y, z1, x1, y, z0], n * 12);
    idx.set([n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3], n * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}
