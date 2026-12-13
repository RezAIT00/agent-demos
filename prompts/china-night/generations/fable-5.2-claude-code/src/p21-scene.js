// ───────────────────────── glows, particles, water, sky, lights ─────────────────────────
// additive halo sprites.  static + dynamic buffers share one shader
const GLOW_VS = /* glsl */`attribute vec3 gcol; attribute vec2 gsz; uniform float uTime; uniform float uPxScale; varying vec3 vC;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = min(gsz.x*uPxScale/(-mv.z), 1000.0);
 float tw = gsz.y > 0.0 ? 0.82 + 0.18*sin(uTime*6.2831853/1.5 + gsz.y*6.2831853) : 1.0; vC = gcol*tw; }`;
const GLOW_FS = /* glsl */`varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = max(0.0, 1.0-d); a = a*a*a*0.55 + pow(a, 9.0)*0.6; gl_FragColor = vec4(vC*a, 1.0); }`;
function makeGlowPoints(n, dynamic) {
  const g = new THREE.BufferGeometry(); const pos = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('gcol', new THREE.BufferAttribute(c, 3)); g.setAttribute('gsz', new THREE.BufferAttribute(s, 2));
  if (dynamic) { g.attributes.position.setUsage(THREE.DynamicDrawUsage); g.attributes.gcol.setUsage(THREE.DynamicDrawUsage); }
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: U.uTime, uPxScale: U.uPxScale }, vertexShader: GLOW_VS, fragmentShader: GLOW_FS, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.userData.fx = true; return p;
}
// GPU particles: steam, smoke, spray, sparks – looped analytically in the vertex shader
function makeParticles() {
  const n = PART.length / 14, g = new THREE.BufferGeometry(), a = new Float32Array(PART);
  const ib = new THREE.InterleavedBuffer(a, 14);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('vel', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute('pc', new THREE.InterleavedBufferAttribute(ib, 3, 6)); g.setAttribute('pa', new THREE.InterleavedBufferAttribute(ib, 4, 9)); g.setAttribute('pb', new THREE.InterleavedBufferAttribute(ib, 1, 13));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uPxScale: U.uPxScale }, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false,
    vertexShader: /* glsl */`attribute vec3 vel; attribute vec3 pc; attribute vec4 pa; attribute float pb; uniform float uTime; uniform float uPxScale; varying vec3 vC;
float hh(float n){ return fract(sin(n*91.345)*47453.5453); }
void main(){ float T = pa.y; float u = fract(uTime/T + pa.z); float sd = pa.z*917.0; float spr = abs(pa.w);
 vec3 p = position + vel*u*T; p.x += (hh(sd)-0.5)*spr*2.0*(0.3+u) + sin(u*6.2831853 + sd)*spr*0.5*u; p.z += (hh(sd+3.1)-0.5)*spr*2.0*(0.3+u) + cos(u*6.2831853 + sd)*spr*0.5*u;
 if (pa.w < 0.0) p.y -= vel.y*u*u*T; else if (vel.y < -0.01) p.y -= 0.5*u*u*T*T;
 vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = min(pa.x*(0.45 + pb*u)*uPxScale/(-mv.z), 700.0);
 vC = pc*sin(u*3.14159)*smoothstep(0.0,0.12,u); }`,
    fragmentShader: /* glsl */`varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float a = max(0.0,1.0-d); gl_FragColor = vec4(vC*a*a, 1.0); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.userData.fx = true; return p;
}

// ── lights: cool moon key (shadows), hemisphere sky fill, faint warm city bounce
const MOON_DIR = new THREE.Vector3(-0.52, 0.74, -0.42).normalize();
const hemi = new THREE.HemisphereLight(new THREE.Color('#5a6cd8'), new THREE.Color('#4c3890'), 1.2); scene.add(hemi);
const moonL = new THREE.DirectionalLight(new THREE.Color('#9db8ff'), 2.1);
moonL.position.copy(MOON_DIR).multiplyScalar(260); moonL.target.position.set(0, 0, 0); scene.add(moonL, moonL.target);
moonL.castShadow = true; moonL.shadow.mapSize.set(4096, 4096); const sc = moonL.shadow.camera; sc.left = -125; sc.right = 125; sc.top = 110; sc.bottom = -110; sc.near = 60; sc.far = 480; moonL.shadow.bias = -0.0006; moonL.shadow.normalBias = 0.35; moonL.shadow.radius = 3.5;
const fillL = new THREE.DirectionalLight(new THREE.Color('#6a5cc8'), 0.55); fillL.position.set(120, 90, 220); scene.add(fillL);

// ── sky dome: screen-anchored gradient + direction-anchored stars, rotates 75 % with the camera so the moon stays framed
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { uTime: U.uTime, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }`,
  fragmentShader: /* glsl */`varying vec3 vD; uniform float uTime; uniform vec2 uRes;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ return 0.5*vn(p) + 0.25*vn(p*2.1+3.0) + 0.125*vn(p*4.3+7.0) + 0.0625*vn(p*8.7); }
void main(){ vec3 d = normalize(vD); vec2 s = gl_FragCoord.xy/uRes; float y = s.y;
 vec3 top = vec3(0.012,0.016,0.075), mid = vec3(0.055,0.040,0.185), low = vec3(0.115,0.060,0.250), bot = vec3(0.030,0.045,0.150);
 vec3 c = mix(bot, low, smoothstep(0.0,0.30,y)); c = mix(c, mid, smoothstep(0.25,0.62,y)); c = mix(c, top, smoothstep(0.55,1.05,y));
 vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y,-1.0,1.0)));
 float neb = fb(sp*vec2(3.0,5.0) + 11.0); c += vec3(0.10,0.035,0.20)*smoothstep(0.42,0.80,neb)*0.55 + vec3(0.02,0.06,0.16)*smoothstep(0.5,0.85,fb(sp*vec2(5.0,7.0)+31.0))*0.6;
 vec2 g = sp*vec2(150.0,150.0); vec2 id = floor(g), f = fract(g) - 0.5; float r = h21(id);
 if (r > 0.80) { vec2 o = (vec2(h21(id+1.7), h21(id+9.3)) - 0.5)*0.7; float dd = length(f - o); float b = pow(h21(id+4.1), 3.0); float sz = 0.045 + 0.075*b;
   float tw = 0.7 + 0.3*sin(uTime*6.2831853/(r > 0.9 ? 1.5 : 2.0) + r*90.0); vec3 sc = mix(vec3(0.75,0.85,1.0), vec3(1.0,0.86,0.72), h21(id+2.2));
   c += sc*smoothstep(sz, sz*0.25, dd)*(0.35 + 2.4*b)*tw*smoothstep(0.08,0.5,y); }
 gl_FragColor = vec4(c, 1.0); }`,
});
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = -10; skyMesh.userData.fx = true; skyGroup.add(skyMesh);
// full moon: a far disc with soft maria and a halo
const moonMat = new THREE.ShaderMaterial({
  fog: false, depthWrite: false, transparent: true, uniforms: {},
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: /* glsl */`varying vec2 vUv;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
void main(){ vec2 p = (vUv-0.5)*2.0; float r = length(p)*2.6; float disc = smoothstep(1.0, 0.965, r);
 float maria = smoothstep(0.45,0.7, 0.6*vn(p*6.0+3.0) + 0.4*vn(p*13.0)); float limb = 1.0 - 0.28*pow(clamp(r,0.0,1.0), 3.0);
 vec3 c = mix(vec3(1.0,0.97,0.88), vec3(0.62,0.66,0.78), maria*0.55)*limb*1.15*disc;
 float halo = pow(max(0.0, 1.0 - length(p)), 3.0)*0.22 + exp(-max(0.0, r-1.0)*6.0)*0.3*(1.0-disc);
 gl_FragColor = vec4(c + vec3(0.45,0.58,1.0)*halo, max(disc, clamp(halo*1.5,0.0,1.0))); }`,
});
const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), moonMat); moon.userData.fx = true; moon.renderOrder = -9; skyGroup.add(moon);
// far cloud sea below the island
const cloudMat = new THREE.ShaderMaterial({
  fog: false, depthWrite: false, transparent: true, uniforms: { uTime: U.uTime },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`varying vec3 vW; uniform float uTime;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ return 0.5*vn(p) + 0.25*vn(p*2.1+3.0) + 0.125*vn(p*4.3+7.0) + 0.0625*vn(p*8.7); }
void main(){ float a = uTime*6.2831853/12.0; vec2 o = vec2(cos(a), sin(a))*9.0; vec2 p = vW.xz;
 float n = fb((p + o)*0.0075) * 0.65 + fb((p - o*1.7)*0.019 + 5.0)*0.35; float m = smoothstep(0.36, 0.72, n);
 float fade = smoothstep(820.0, 240.0, length(p)); vec3 c = mix(vec3(0.07,0.07,0.24), vec3(0.34,0.36,0.74), smoothstep(0.45,0.9,n));
 gl_FragColor = vec4(c, m*fade*0.62); }`,
});
const cloudSea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), cloudMat); cloudSea.rotation.x = -Math.PI / 2; cloudSea.position.y = -150; cloudSea.userData.fx = true; cloudSea.renderOrder = -8; fxGroup.add(cloudSea);

// ── water: planar reflection per level + rippled, vertically stretched sampling
const WATERS = [];
const waterVS = `attribute float aRip; varying float vRip; varying vec3 vW; void main(){ vRip = aRip; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const waterFS = /* glsl */`precision highp sampler3D; varying vec3 vW; varying float vRip; uniform sampler2D tRefl; uniform mat4 uTexMat; uniform vec3 uCam; uniform vec3 uDeep; uniform float uRip; uniform vec3 uMoonDir; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar;
${GLSL_COMMON}
vec2 rip(vec2 p, float t){ vec2 g = vec2(0.0);
#define WV(dx,dz,k,n,a) { float ph = dot(p, vec2(dx,dz))*k + t*6.2831853*n/12.0; g += vec2(dx,dz)*k*a*cos(ph); }
 WV(0.8,0.6,1.1,5.0,0.060) WV(-0.5,0.86,1.9,7.0,0.040) WV(0.2,-0.98,3.3,11.0,0.024) WV(-0.9,-0.3,5.3,13.0,0.014) WV(0.6,-0.8,8.7,17.0,0.008)
 return g; }
void main(){ vec2 g = rip(vW.xz, uTime)*uRip*vRip; vec3 N = normalize(vec3(-g.x, 1.0, -g.y)); vec3 V = normalize(uCam - vW);
 vec4 uv = uTexMat*vec4(vW,1.0); vec2 base = uv.xy/uv.w; vec2 off = vec2(N.x*0.030 + N.z*0.012, N.z*0.11 + N.x*0.03);
 vec3 refl = vec3(0.0); for (int i = 0; i < 7; i++) { float fi = float(i) - 3.0; refl += texture2D(tRefl, clamp(base + off + vec2(0.0, fi*0.0035 + fi*abs(N.z)*0.02), 0.001, 0.999)).rgb; } refl /= 7.0;
 float fres = 0.50 + 0.50*pow(1.0 - max(dot(N, V), 0.0), 3.0);
 vec3 lit = volLight(vW, vec3(0.0,1.0,0.0));
 vec3 c = uDeep*(1.0 + 0.6*g.y*6.0) + refl*fres*1.15 + uDeep*lit*3.0 + lit*0.035;
 vec3 H = normalize(V + uMoonDir); c += vec3(0.6,0.75,1.0)*pow(max(dot(N,H),0.0), 160.0)*1.2;
 float fogF = smoothstep(fogNear, fogFar, length(uCam - vW)); c = mix(c, fogColor, fogF);
 gl_FragColor = vec4(c, 1.0); }`;
function makeWater(cells, level, deep, rip, ripAt) {
  const n = cells.length / 2, pos = new Float32Array(n * 12), idx = new Uint32Array(n * 6), ar = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const x = cells[i * 2], z = cells[i * 2 + 1], o = i * 12; pos.set([x, level, z, x + 1, level, z, x + 1, level, z + 1, x, level, z + 1], o); idx.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2], i * 6); ar.fill(ripAt ? ripAt(x, z) : 1, i * 4, i * 4 + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.setAttribute("aRip", new THREE.BufferAttribute(ar, 1)); g.computeVertexNormals();
  const rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: QS.has('msaa') ? Math.min(2, +QS.get('msaa')) : (RENDER ? 0 : 2) });
  const mat = new THREE.ShaderMaterial({ vertexShader: waterVS, fragmentShader: waterFS, uniforms: { ...U, tRefl: { value: rt.texture }, uTexMat: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Color(deep) }, uRip: { value: rip }, uMoonDir: { value: MOON_DIR }, fogColor: { value: FOGC }, fogNear: { value: 300 }, fogFar: { value: 900 } } });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = false; scene.add(mesh);
  const w = { mesh, rt, level, mat, vcam: new THREE.PerspectiveCamera() }; WATERS.push(w); return w;
}
const _rp = new THREE.Plane(), _n = new THREE.Vector3(0, 1, 0), _rw = new THREE.Vector3(), _cw = new THREE.Vector3(), _rm = new THREE.Matrix4(), _lk = new THREE.Vector3(), _vw = new THREE.Vector3(), _tg = new THREE.Vector3(), _cp = new THREE.Vector4(), _q = new THREE.Vector4();
function renderReflection(w) {
  const vc = w.vcam; _rw.set(0, w.level, 0); _cw.setFromMatrixPosition(camera.matrixWorld); _rm.extractRotation(camera.matrixWorld);
  _vw.subVectors(_rw, _cw); if (_vw.dot(_n) > 0) return; _vw.reflect(_n).negate().add(_rw);
  _lk.set(0, 0, -1).applyMatrix4(_rm).add(_cw); _tg.subVectors(_rw, _lk).reflect(_n).negate().add(_rw);
  vc.position.copy(_vw); vc.up.set(0, 1, 0).applyMatrix4(_rm).reflect(_n); vc.lookAt(_tg); vc.near = camera.near; vc.far = camera.far; vc.updateMatrixWorld(); vc.projectionMatrix.copy(camera.projectionMatrix); vc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  w.mat.uniforms.uTexMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
  _rp.setFromNormalAndCoplanarPoint(_n, _rw).applyMatrix4(vc.matrixWorldInverse); _cp.set(_rp.normal.x, _rp.normal.y, _rp.normal.z, _rp.constant);
  const pm = vc.projectionMatrix.elements; _q.x = (Math.sign(_cp.x) + pm[8]) / pm[0]; _q.y = (Math.sign(_cp.y) + pm[9]) / pm[5]; _q.z = -1; _q.w = (1 + pm[10]) / pm[14];
  _cp.multiplyScalar(2 / _cp.dot(_q)); pm[2] = _cp.x; pm[6] = _cp.y; pm[10] = _cp.z + 1 - 0.003; pm[14] = _cp.w;
  w.mat.uniforms.uCam.value.copy(_cw);
  const ps = U.uPxScale.value; U.uPxScale.value = ps * w.rt.height / renderer.domElement.height;
  for (const o of WATERS) o.mesh.visible = false; cloudSea.visible = false;
  renderer.setRenderTarget(w.rt); renderer.clear(); renderer.render(scene, vc); renderer.setRenderTarget(null);
  for (const o of WATERS) o.mesh.visible = true; cloudSea.visible = true; U.uPxScale.value = ps;
}
