// ------------------------------------------------------------------ GPU ant animation + cuticle shading
const STRIDE = 0.34, DUTY = 0.58;
const CYCLE_LEN = STRIDE / DUTY; // body lengths travelled per gait cycle, so stance feet never slide

const ANT_VERT = /* glsl */`
${GLSL_NOISE}
attribute vec4 aData;
attribute vec4 iPos;   // position, scale
attribute vec4 iQuat;
attribute vec4 iAnim;  // gait phase (cycles), walk amount, seed, hanging spread 0..1
attribute vec4 iExtra; // mandible opening, ambient occlusion, feet-texture row (-1 none), follow height field
uniform vec3 uHip[6];
uniform vec3 uFoot[6];
uniform vec4 uLen[6];
uniform vec3 uAntBase[2];
uniform vec3 uAntElbow[2];
uniform vec3 uMandBase[2];
uniform float uTime;
uniform sampler2D uHeightTex;
uniform vec4 uHeightXf; // origin x, origin z, 1/extent, enabled
uniform sampler2D uFeetTex;
#ifndef DEPTH_PASS
varying vec3 vWorld;
varying vec3 vNrm;
varying vec3 vObj;
varying vec4 vData;
varying vec2 vInst;
#endif

const float STRIDE = ${STRIDE.toFixed(4)};
const float DUTY = ${DUTY.toFixed(4)};

vec3 rotX(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(v.x, c*v.y - s*v.z, s*v.y + c*v.z); }
vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c*v.x + s*v.z, v.y, -s*v.x + c*v.z); }

void main(){
  float part = floor(aData.x + 0.5);
  float seed = iAnim.z;
  float walk = iAnim.y;
  float spread = iAnim.w;
  vec3 pos = position;
  vec3 nrm = normal;
  float bob = sin(iAnim.x*12.566 + 1.0)*0.008*walk;
  float sway = sin(iAnim.x*6.283)*0.007*walk;
  float localAO = 1.0;

  if (part > 9.5) {
    int li = int(part - 9.5);
    int leg = li / 4, seg = li - (li/4)*4;
    float side = leg < 3 ? 1.0 : -1.0;
    int k = leg < 3 ? leg : leg - 3;
    float fl = float(leg);
    vec3 hip = uHip[leg] + vec3(sway, bob, 0.0);
    vec3 foot = uFoot[leg];
    // alternating tripod: L1 R2 L3 against R1 L2 R3
    float ofs = (leg == 0 || leg == 2 || leg == 4) ? 0.0 : 0.5;
    float ph = fract(iAnim.x + ofs + (hash11(seed*91.7 + fl*1.37) - 0.5)*0.07);
    float z, lift = 0.0;
    if (ph < DUTY) { z = STRIDE*(0.5 - ph/DUTY); }
    else { float q = (ph - DUTY)/(1.0 - DUTY); z = STRIDE*(q*q*(3.0 - 2.0*q) - 0.5); lift = sin(3.14159*q)*0.095; }
    foot.z += z*walk;
    foot.x += side*sin(ph*6.2832)*0.012*walk;
    foot.xz += (vec2(hash11(seed*17.0 + fl*3.1), hash11(seed*29.0 + fl*7.7)) - 0.5)*0.075;
    if (spread > 0.001) {
      vec3 r = vec3(hash13(vec3(seed*57.0, fl, 1.0)), hash13(vec3(seed*31.0, fl, 2.0)), hash13(vec3(seed*13.0, fl, 3.0))) - 0.5;
      vec3 sp = uFoot[leg]*vec3(0.90, 1.0, 1.05) + r*vec3(0.36, 0.0, 0.40);
      sp.y = r.y*0.40 - 0.05;
      sp.y += sin(uTime*(2.0 + 3.0*hash11(seed*7.0 + fl)) + seed*40.0 + fl)*0.016;
      sp.xz += vec2(sin(uTime*1.7 + seed*20.0 + fl*2.0), cos(uTime*2.3 + seed*11.0 + fl))*0.014;
      foot = mix(foot, sp, spread);
    }
    float linkW = 0.0;
    if (iExtra.z > -0.5) {
      vec4 t = texelFetch(uFeetTex, ivec2(leg, int(iExtra.z + 0.5)), 0);
      linkW = t.w;
      foot = mix(foot, t.xyz, linkW);
    }
    float lifted = lift*walk*(1.0 - spread)*(1.0 - linkW);
    if (iExtra.w > 0.5 && uHeightXf.w > 0.5) {
      vec3 wf = iPos.xyz + qrot(iQuat, foot*iPos.w);
      float h = textureLod(uHeightTex, (wf.xz - uHeightXf.xy)*uHeightXf.z, 0.0).r;
      wf.y += clamp(h + (0.012 + lifted)*iPos.w - wf.y, -0.30*iPos.w, 0.30*iPos.w);
      foot = qrot(vec4(-iQuat.xyz, iQuat.w), wf - iPos.xyz)/iPos.w;
    } else foot.y += lifted + 0.008;

    vec3 flat_ = vec3(foot.x - hip.x, 0.0, foot.z - hip.z) + vec3(side*0.04, 0.0, 0.0);
    vec3 outDir = normalize(flat_);
    float Lc = uLen[leg].x, Lf = uLen[leg].y, Lt = uLen[leg].z, Ls = uLen[leg].w;
    vec3 tars = normalize(outDir*0.9 + vec3(0.0, -0.40, 0.0))*Ls;
    tars = mix(tars, normalize(foot - hip + vec3(0.0, -0.25, 0.0))*Ls, max(spread, linkW)*0.75);
    vec3 ankle = foot - tars;
    vec3 C = hip + normalize(vec3(outDir.x, -0.38, outDir.z*0.8))*Lc;
    vec3 d = ankle - C;
    float dist = max(length(d), 1e-4);
    float cd = clamp(dist, abs(Lf - Lt) + 0.012, Lf + Lt - 0.004);
    vec3 dn = d/dist;
    float a = (Lf*Lf - Lt*Lt + cd*cd)/(2.0*cd);
    float hk = sqrt(max(Lf*Lf - a*a, 0.0));
    vec3 pole = vec3(0.0, 1.0, 0.0) + outDir*0.30 + vec3(0.0, 0.0, k == 0 ? 0.30 : (k == 2 ? -0.28 : 0.0));
    pole = normalize(pole - dn*dot(pole, dn) + vec3(side*0.002, 0.0, 0.001));
    vec3 K = C + dn*a + pole*hk;
    vec3 A = C + dn*cd;
    vec3 F = A + tars;
    vec3 planeN = -normalize(cross(dn, pole));
    vec3 p0, p1;
    if (seg == 0) { p0 = hip; p1 = C; } else if (seg == 1) { p0 = C; p1 = K; } else if (seg == 2) { p0 = K; p1 = A; } else { p0 = A; p1 = F; }
    vec3 ax = p1 - p0; float segLen = max(length(ax), 1e-4); ax /= segLen;
    vec3 sideV = normalize(planeN - ax*dot(planeN, ax) + vec3(0.0, 0.0, 1e-4));
    vec3 upV = cross(ax, sideV);
    pos = p0 + ax*(position.x*segLen) + sideV*position.y + upV*position.z;
    nrm = ax*normal.x + sideV*normal.y + upV*normal.z;
    localAO = seg == 0 ? 0.55 : (seg == 1 ? mix(0.7, 1.0, position.x) : 1.0);
  } else {
    float sidx = part < 5.5 ? 1.0 : -1.0;
    if (part > 3.5 && part < 7.5) {
      int ai = sidx > 0.0 ? 0 : 1;
      float h = hash11(seed*3.3 + sidx);
      if (part == 5.0 || part == 7.0) {
        vec3 e = uAntElbow[ai];
        float bend = sin(uTime*(8.5 + 4.0*h) + seed*47.0 + sidx*2.2)*0.24 + sin(uTime*3.1 + seed*5.0)*0.10;
        pos = e + rotX(pos - e, bend); nrm = rotX(nrm, bend);
      }
      vec3 b = uAntBase[ai];
      float yaw = sin(uTime*(5.5 + 2.5*h) + seed*30.0 + sidx*1.7)*0.24 + sin(uTime*12.3 + seed*11.0 + sidx)*0.05;
      float pit = sin(uTime*(7.2 + 2.0*h) + seed*19.0 - sidx*1.3)*0.17;
      pos = b + rotY(rotX(pos - b, pit), yaw*sidx); nrm = rotY(rotX(nrm, pit), yaw*sidx);
    }
    if (part == 2.0 || part == 3.0) {
      float sm = part == 2.0 ? 1.0 : -1.0;
      vec3 b = uMandBase[part == 2.0 ? 0 : 1];
      float open = (iExtra.x + 0.07*max(0.0, sin(uTime*4.3 + seed*20.0)))*0.55*sm;
      pos = b + rotY(pos - b, open); nrm = rotY(nrm, open);
    }
    if (part > 0.5 && part < 7.5) {
      vec3 n0 = vec3(0.0, 0.205, 0.255);
      float yaw = sin(uTime*2.1 + seed*50.0)*0.13 + sin(iAnim.x*6.283)*0.05*walk;
      float pit = sin(uTime*3.3 + seed*23.0)*0.07 - 0.03;
      pos = n0 + rotY(rotX(pos - n0, pit), yaw); nrm = rotY(rotX(nrm, pit), yaw);
    }
    if (part == 8.0) {
      vec3 w0 = vec3(0.0, 0.178, -0.172);
      float pit = sin(uTime*1.9 + seed*9.0)*0.05 + sin(iAnim.x*12.566)*0.035*walk - spread*(hash11(seed*5.7) - 0.5)*0.55;
      float yaw = sin(iAnim.x*6.283 + 1.4)*0.05*walk;
      pos = w0 + rotY(rotX(pos - w0, pit), yaw); nrm = rotY(rotX(nrm, pit), yaw);
    }
    pos += vec3(sway, bob, 0.0);
    localAO = mix(0.5, 1.0, smoothstep(-0.9, 0.35, normal.y));
  }

  vec3 wp = iPos.xyz + qrot(iQuat, pos*iPos.w);
#ifndef DEPTH_PASS
  vWorld = wp;
  vNrm = qrot(iQuat, nrm);
  vObj = position;
  vData = aData;
  vInst = vec2(seed, iExtra.y*localAO);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

const ANT_FRAG = /* glsl */`
${GLSL_NOISE}
${GLSL_LIGHT}
uniform float uWet;
varying vec3 vWorld;
varying vec3 vNrm;
varying vec3 vObj;
varying vec4 vData;
varying vec2 vInst;
void main(){
  float mat = floor(vData.y + 0.5);
  float along = vData.z;
  float part = floor(vData.x + 0.5);
  float seed = vInst.x;
  float tint = fract(seed*7.317);
  float tint2 = fract(seed*13.73);
  vec3 N = normalize(vNrm);
  vec3 V = normalize(cameraPosition - vWorld);
  if (mat == 5.0 && !gl_FrontFacing) N = -N;
  vec3 Ng = N;
  Surf s;
  s.rough = 0.30; s.f0 = 0.05; s.ao = vInst.y; s.trans = vec3(0.0); s.sheen = vec3(0.17, 0.095, 0.04); s.wrap = 0.12;
  vec3 body = mix(vec3(0.052, 0.0135, 0.0055), vec3(0.135, 0.036, 0.0105), tint);
  if (mat == 0.0) {
    s.albedo = body;
    if (part == 1.0) s.albedo *= mix(0.8, 1.12, smoothstep(0.15, 0.7, along));
    if (part == 9.0) s.albedo = body*1.35;
  } else if (mat == 1.0) {
    s.albedo = mix(vec3(0.085, 0.022, 0.006), vec3(0.27, 0.088, 0.016), tint2*tint2*0.85 + 0.08);
    float band = 0.0, dark = 0.0;
    for (int i = 0; i < 4; i++) {
      float b = i == 0 ? 0.2 : (i == 1 ? 0.37 : (i == 2 ? 0.55 : 0.73));
      band = max(band, smoothstep(0.045, 0.004, abs(along - b - 0.03)));
      dark = max(dark, smoothstep(0.02, 0.003, abs(along - b)));
    }
    s.albedo = mix(s.albedo, vec3(0.34, 0.15, 0.038), band*0.55);
    s.albedo *= 1.0 - dark*0.6;
    s.rough = 0.25; s.sheen = vec3(0.26, 0.15, 0.05);
  } else if (mat == 2.0) {
    s.albedo = mix(vec3(0.085, 0.023, 0.007), vec3(0.215, 0.068, 0.0145), tint*0.7 + along*0.35);
    float joint = max(max(smoothstep(0.05, 0.0, abs(along - 0.25)), smoothstep(0.05, 0.0, abs(along - 0.5))), smoothstep(0.04, 0.0, abs(along - 0.75)));
    s.albedo *= 1.0 - joint*0.45;
    s.trans = s.albedo*vec3(2.0, 1.15, 0.5)*0.55;
    s.rough = 0.34;
  } else if (mat == 3.0) {
    s.albedo = vec3(0.004); s.rough = 0.1; s.f0 = 0.06; s.sheen = vec3(0.0);
  } else if (mat == 4.0) {
    s.albedo = mix(vec3(0.17, 0.045, 0.009), vec3(0.016, 0.005, 0.003), smoothstep(0.35, 0.96, along));
    s.trans = vec3(0.12, 0.045, 0.008)*(1.0 - along*0.7);
    s.rough = 0.22;
  } else if (mat == 5.0) {
    s.albedo = vec3(0.34, 0.19, 0.07)*(0.6 + 0.8*vData.w); s.rough = 0.55; s.f0 = 0.03; s.wrap = 0.6;
    s.trans = vec3(0.34, 0.19, 0.06); s.sheen = vec3(0.12, 0.08, 0.03);
  } else if (mat == 6.0) {
    s.albedo = mix(vec3(0.36, 0.14, 0.032), vec3(0.55, 0.29, 0.085), tint);
    s.albedo = mix(s.albedo, vec3(0.16, 0.052, 0.012), smoothstep(0.84, 1.0, along)*0.8 + smoothstep(0.2, 0.0, along)*0.5);
    s.trans = vec3(0.26, 0.12, 0.025); s.rough = 0.27; s.wrap = 0.25; s.sheen = vec3(0.2, 0.13, 0.05);
    s.albedo *= 0.72 + 0.5*smoothstep(0.25, 0.75, vnoise3(vObj*27.0 + seed*17.0));
    float seam = smoothstep(0.011, 0.002, abs(vObj.x))*step(0.23, vObj.y);
    s.albedo = mix(s.albedo, vec3(0.13, 0.045, 0.011), seam*0.75);
    s.rough += 0.14*vnoise3(vObj*63.0);
  } else if (mat == 8.0) {
    // a major's ice-tong jaws: amber at the root, darkening to a hard black point
    s.albedo = mix(vec3(0.40, 0.135, 0.022), vec3(0.045, 0.012, 0.004), smoothstep(0.5, 0.98, along));
    s.trans = vec3(0.22, 0.08, 0.012)*(1.0 - along*0.6);
    s.rough = 0.2; s.f0 = 0.06; s.sheen = vec3(0.3, 0.14, 0.04); s.ao = max(s.ao, 0.85);
  } else {
    s.albedo = mix(vec3(0.075, 0.022, 0.008), vec3(0.24, 0.095, 0.022), smoothstep(0.35, 1.0, along));
    s.trans = s.albedo*0.8; s.rough = 0.38;
  }
  s.albedo *= 0.84 + 0.32*vnoise3(vObj*13.0 + seed*31.0);
  // cuticle punctation, faded out before it can alias
  if (mat != 5.0 && mat != 3.0 && part < 9.5) {
    float fw = length(fwidth(vObj));
    float k = clamp(1.25 - fw*190.0, 0.0, 1.0);
    if (k > 0.0) {
      vec3 q = vObj*150.0 + seed*19.0;
      float n0 = vnoise3(q);
      s.albedo *= 1.0 + (n0 - 0.5)*0.55*k;
      s.rough = clamp(s.rough + (n0 - 0.5)*0.22*k, 0.08, 0.8);
      N = normalize(N + (vec3(vnoise3(q*0.7 + 3.1), vnoise3(q*0.7 + 7.7), vnoise3(q*0.7 + 13.3)) - 0.5)*0.30*k);
    }
  }
  s.rough = mix(s.rough, s.rough*0.78, uWet);
  vec3 dN = fwidth(normalize(vNrm));
  s.rough = min(sqrt(s.rough*s.rough + min(dot(dN, dN)*0.09, 0.12)), 0.85);
  vec3 col = shadeSurf(s, vWorld, N, Ng, V, 1.0);
  gl_FragColor = vec4(col, 1.0);
}
`;

const dummyHeight = new THREE.DataTexture(new Float32Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
dummyHeight.needsUpdate = true;
const dummyFeet = new THREE.DataTexture(new Float32Array(6 * 4), 6, 1, THREE.RGBAFormat, THREE.FloatType);
dummyFeet.needsUpdate = true;

// Per-set environment for ants: height field for foot placement and optional linked-feet targets.
function antEnv(heightField) {
  return {
    uHeightTex: { value: heightField ? heightField.tex : dummyHeight },
    uHeightXf: { value: heightField ? new THREE.Vector4(heightField.x0, heightField.z0, 1 / heightField.size, 1) : new THREE.Vector4(0, 0, 1, 0) },
    uFeetTex: { value: dummyFeet },
    uWet: { value: 0.5 },
  };
}

function antMaterials(caste, env) {
  const spec = casteSpec(caste);
  const uniforms = {
    uHip: { value: spec.legs.map(l => V3(...l.hip)) },
    uFoot: { value: spec.legs.map(l => V3(...l.foot)) },
    uLen: { value: spec.legs.map(l => new THREE.Vector4(...l.len)) },
    uAntBase: { value: [V3(...spec.antBaseL), V3(-spec.antBaseL[0], spec.antBaseL[1], spec.antBaseL[2])] },
    uAntElbow: { value: [V3(...spec.antElbowL), V3(-spec.antElbowL[0], spec.antElbowL[1], spec.antElbowL[2])] },
    uMandBase: { value: [V3(...spec.mandBaseL), V3(-spec.mandBaseL[0], spec.mandBaseL[1], spec.mandBaseL[2])] },
    ...env,
  };
  return {
    mat: litMaterial({ vert: ANT_VERT, frag: ANT_FRAG, uniforms, side: THREE.DoubleSide }),
    depth: depthMaterial(ANT_VERT, uniforms),
  };
}

// ------------------------------------------------------------------ instance bucketing with LOD + culling
const _frustum = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sphere = new THREE.Sphere(V3(), 1);
const VIEW = { cam: null, focal: 1000, pos: V3(), focus: 10, aperture: 10, frame: 0 };
function setView(camera, focus, aperture) {
  camera.updateMatrixWorld(true);
  _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_pm);
  VIEW.cam = camera; VIEW.pos.copy(camera.position);
  VIEW.focal = (1080 / 2) / Math.tan(camera.fov * Math.PI / 360);
  VIEW.focus = focus; VIEW.aperture = aperture;
}
const LOD_PX = [150, 52, 21];
const ANT_FIELDS = [];

class AntField {
  constructor(scene, caste, env, caps, opts = {}) {
    this.mats = antMaterials(caste, env);
    this.lods = caps.map((cap, i) => {
      const base = ANT_GEO[caste][i];
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const n of ['position', 'normal', 'aData']) g.setAttribute(n, base.attributes[n]);
      const L = { cap: Math.max(1, cap), count: 0, geo: g, arr: [] };
      for (const n of ['iPos', 'iQuat', 'iAnim', 'iExtra']) {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(L.cap * 4), 4);
        a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); L.arr.push(a);
      }
      [L.p, L.q, L.a, L.e] = L.arr.map(a => a.array);
      L.mesh = new THREE.Mesh(g, this.mats.mat);
      L.mesh.frustumCulled = false;
      if (opts.castShadow !== false) L.mesh.userData.depthMat = this.mats.depth;
      scene.add(L.mesh);
      return L;
    });
    this.minLod = 0;
    this.total = 0;
    this.scene = scene;
    ANT_FIELDS.push(this);
  }
  begin() { for (const L of this.lods) L.count = 0; this.total = 0; }
  // q is an array holding xyzw at offset qo
  add(x, y, z, s, q, qo, phase, walk, seed, spread, mand, ao, row, terrain, lodBias = 1) {
    _sphere.center.set(x, y, z); _sphere.radius = s * 1.7;
    if (!_frustum.intersectsSphere(_sphere)) return;
    const dx = x - VIEW.pos.x, dy = y - VIEW.pos.y, dz = z - VIEW.pos.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const blur = VIEW.aperture * Math.abs(d - VIEW.focus) / Math.max(d, 0.1);
    const px = s * VIEW.focal / Math.max(d, 0.05) / (1 + Math.min(blur, 30) / 7) * lodBias;
    let lod = px > LOD_PX[0] ? 0 : px > LOD_PX[1] ? 1 : px > LOD_PX[2] ? 2 : 3;
    if (lod < this.minLod) lod = this.minLod;
    let L = this.lods[lod];
    while (L.count >= L.cap && lod < 3) L = this.lods[++lod];
    if (L.count >= L.cap) return;
    const o = L.count++ * 4;
    L.p[o] = x; L.p[o + 1] = y; L.p[o + 2] = z; L.p[o + 3] = s;
    L.q[o] = q[qo]; L.q[o + 1] = q[qo + 1]; L.q[o + 2] = q[qo + 2]; L.q[o + 3] = q[qo + 3];
    L.a[o] = phase; L.a[o + 1] = walk; L.a[o + 2] = seed; L.a[o + 3] = spread;
    L.e[o] = mand; L.e[o + 1] = ao; L.e[o + 2] = row; L.e[o + 3] = terrain;
    this.total++;
  }
  end() {
    for (const L of this.lods) {
      L.geo.instanceCount = L.count;
      L.mesh.visible = L.count > 0;
      if (!L.count) continue;
      for (const a of L.arr) { a.clearUpdateRanges(); a.addUpdateRange(0, L.count * 4); a.needsUpdate = true; }
    }
  }
}
