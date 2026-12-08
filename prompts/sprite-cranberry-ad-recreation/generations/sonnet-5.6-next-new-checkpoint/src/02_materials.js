// ===================== materials =====================
// Shared uniforms: every shot sets its own back-light rim through these.
const U = {
  rimColor: { value: new THREE.Color('#ff8a2a') },
  rimAmt: { value: 0.8 },
  rimDir: { value: V3(0.4, 0.4, -0.2).normalize() },
  time: { value: 0 },
};
function setRim(color, amt, dir = [0.4, 0.5, -0.3]) {
  U.rimColor.value.set(color);
  U.rimAmt.value = amt;
  U.rimDir.value.set(...dir).normalize();
}

const NOISE_GLSL = `
float h13(vec3 p){ p = fract(p*0.3183099+vec3(0.1,0.2,0.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h13(i),h13(i+vec3(1,0,0)),f.x), mix(h13(i+vec3(0,1,0)),h13(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h13(i+vec3(0,0,1)),h13(i+vec3(1,0,1)),f.x), mix(h13(i+vec3(0,1,1)),h13(i+vec3(1,1,1)),f.x),f.y), f.z); }
`;

// Adds clay / fabric shading to a MeshStandard or MeshPhysical material.
//  wrap: warm light wrapping (fake subsurface)   bump/bumpScale: hand-sculpted unevenness
//  mottle: colour variation                      rim: strength of the back-light halo
//  fuzz: grazing-angle sheen of wool fibres
function patch(mat, { wrap = 0, wrapTint = [1, 0.4, 0.25], bump = 0, bumpScale = 9, mottle = 0, mottleScale = 4, rim = 1, rimPow = 2.6, fuzz = 0, rimBase = 0.35 } = {}) {
  const key = [wrap, bump, mottle, rim, fuzz].map((v) => (v > 0 ? 1 : 0)).join('');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uRimColor: U.rimColor, uRimAmt: U.rimAmt, uRimDir: U.rimDir,
      uWrap: { value: V3(wrap * wrapTint[0], wrap * wrapTint[1], wrap * wrapTint[2]) },
      uBump: { value: bump }, uBumpScale: { value: bumpScale },
      uMottle: { value: mottle }, uMottleScale: { value: mottleScale },
      uRimK: { value: rim }, uRimPow: { value: rimPow }, uFuzz: { value: fuzz }, uRimBase: { value: rimBase },
    });
    sh.vertexShader = 'varying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vObj = position;');
    let fs = sh.fragmentShader;
    fs = `varying vec3 vObj;
uniform vec3 uRimColor, uRimDir, uWrap;
uniform float uRimAmt, uBump, uBumpScale, uMottle, uMottleScale, uRimK, uRimPow, uFuzz, uRimBase;
${NOISE_GLSL}
` + fs;
    if (wrap > 0) {
      fs = fs.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace(
        'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
        `float rawNL = dot( geometryNormal, directLight.direction );
         vec3 wr = saturate( ( vec3( rawNL ) + uWrap ) / ( 1.0 + uWrap ) );
         reflectedLight.directDiffuse += max( wr, vec3( dotNL ) ) * directLight.color * BRDF_Lambert( material.diffuseColor );`));
    }
    if (mottle > 0) {
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
        { float m = vn(vObj*uMottleScale)*0.65 + vn(vObj*uMottleScale*3.1)*0.35;
          diffuseColor.rgb *= 1.0 + (m-0.5)*uMottle*2.0; }`);
    }
    if (bump > 0) {
      fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float bh = (vn(vObj*uBumpScale) + 0.45*vn(vObj*uBumpScale*2.7)) * uBump;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(bh)*r1 + dFdy(bh)*r2);
          normal = normalize(abs(det)*normal - grad*length(sx)*18.0); }`);
    }
    fs = fs.replace('#include <opaque_fragment>', `
      { vec3 V = normalize(vViewPosition);
        float fr = pow(1.0 - saturate(dot(normal, V)), uRimPow);
        float side = saturate(dot(normal, uRimDir)*0.8 + 0.35);
        outgoingLight += uRimColor * uRimAmt * uRimK * fr * side * (uRimBase + 1.4*diffuseColor.rgb);
        outgoingLight += diffuseColor.rgb * uFuzz * pow(1.0 - saturate(dot(normal, V)), 1.6);
      }
      #include <opaque_fragment>`);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'patch' + key;
  return mat;
}

const MC = new Map();
const mcached = (key, fn) => { if (!MC.has(key)) MC.set(key, fn()); return MC.get(key); };

function std(color, opts = {}) {
  const { rim = 0.35, patchOpts, ...rest } = opts;
  return patch(new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...rest }), { rim, ...(patchOpts || {}) });
}
// clay skin: wrap-lit, slightly glossy, lumpy
function clay(color, opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: 0.56, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.4,
    specularIntensity: 0.32, vertexColors: !!opts.vertexColors,
  });
  return patch(m, { wrap: 0.45, wrapTint: [1, 0.55, 0.38], bump: opts.bump ?? 0.0085, bumpScale: opts.bumpScale ?? 6, mottle: opts.mottle ?? 0.12, mottleScale: opts.mottleScale ?? 3.2, rim: opts.rim ?? 0.22, rimBase: 0.02, rimPow: 3.4 });
}
function knit(map, opts = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: map || null,
    color: opts.color || '#ffffff',
    roughness: 0.93,
    normalMap: opts.normalMap || knitNormalTex(opts.nRepeat || [8, 8]),
    normalScale: new THREE.Vector2(opts.nScale ?? 0.9, opts.nScale ?? 0.9),
    vertexColors: !!opts.vertexColors,
    side: opts.side ?? THREE.FrontSide,
  });
  return patch(m, { wrap: 0.35, wrapTint: [1, 0.8, 0.7], rim: opts.rim ?? 1.1, rimPow: 2.2, fuzz: opts.fuzz ?? 0.22, mottle: 0.06, mottleScale: 18 });
}
function metal(color, roughness = 0.28, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMapIntensity: opts.env ?? 1.4, ...(opts.map ? { map: opts.map } : {}) });
}
function glossy(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: opts.rough ?? 0.25, metalness: opts.metal ?? 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: opts.env ?? 1, map: opts.map || null });
}
// emissive HDR colour (drives bloom and bokeh)
function glow(color, intensity = 4, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), ...opts });
  return m;
}
function spriteMat(map, color, intensity = 1, opacity = 1, additive = true) {
  return new THREE.SpriteMaterial({
    map, color: new THREE.Color(color).multiplyScalar(intensity), transparent: true, opacity, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

// ---------- wool fibres standing off a surface ----------
const fuzzUniform = { uLight: { value: new THREE.Color('#ffb070') } };
function addFuzz(target, { count = 2500, length = 0.05, color = '#333333', rim = 1.0, seed = 7 } = {}) {
  const geo = target.geometry;
  const pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const areas = new Float32Array(triCount);
  const a = V3(), b = V3(), c = V3(), ab = V3(), ac = V3();
  let total = 0;
  const vid = (t, k) => (idx ? idx.getX(t * 3 + k) : t * 3 + k);
  for (let t = 0; t < triCount; t++) {
    a.fromBufferAttribute(pos, vid(t, 0)); b.fromBufferAttribute(pos, vid(t, 1)); c.fromBufferAttribute(pos, vid(t, 2));
    total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() / 2;
    areas[t] = total;
  }
  const r = rng(seed);
  const out = new Float32Array(count * 6), normals = new Float32Array(count * 6), tip = new Float32Array(count * 2);
  const n = V3(), p = V3(), na = V3();
  for (let i = 0; i < count; i++) {
    const x = r() * total;
    let lo = 0, hi = triCount - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; areas[mid] < x ? (lo = mid + 1) : (hi = mid); }
    let u = r(), v = r();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = [1 - u - v, u, v];
    p.set(0, 0, 0); n.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      p.addScaledVector(a.fromBufferAttribute(pos, vid(lo, k)), w[k]);
      n.addScaledVector(na.fromBufferAttribute(nor, vid(lo, k)), w[k]);
    }
    n.normalize();
    const L = length * (0.5 + r());
    const q = p.clone().addScaledVector(n, L);
    q.x += (r() - 0.5) * L * 1.5; q.y += (r() - 0.5) * L * 1.5; q.z += (r() - 0.5) * L * 1.5;
    out.set([p.x, p.y, p.z, q.x, q.y, q.z], i * 6);
    normals.set([n.x, n.y, n.z, n.x, n.y, n.z], i * 6);
    tip.set([0, 1], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(out, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.setAttribute('tip', new THREE.BufferAttribute(tip, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uRimColor: U.rimColor, uRimAmt: U.rimAmt, uK: { value: rim }, uLight: fuzzUniform.uLight },
    vertexShader: `attribute float tip; varying float vTip; varying float vFr;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0);
        vec3 n = normalize(normalMatrix*normal); vFr = pow(max(1e-4, 1.0-abs(dot(n, normalize(-mv.xyz)))), 3.0); vTip = tip;
        gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor, uRimColor, uLight; uniform float uRimAmt, uK; varying float vTip; varying float vFr;
      void main(){ vec3 c = uColor*uLight*(0.7+0.5*vTip) + uRimColor*uRimAmt*uK*pow(max(vFr, 1e-4),1.4)*1.7;
        gl_FragColor = vec4(c, (1.0-vTip*0.72)*(0.35+0.6*vFr)); }`,
    transparent: true,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(g, mat);
  lines.userData.noCast = true;
  target.add(lines);
  return lines;
}

// ---------- environment maps made from coloured panels ----------
function makeEnv(renderer, kind) {
  const sc = new THREE.Scene();
  const base = { warm: '#2a0c06', bright: '#8d8a88', cosy: '#451409', door: '#6b7a90' }[kind];
  sc.background = new THREE.Color(base);
  const panel = (color, k, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    sc.add(m);
  };
  const r = rng(101);
  if (kind === 'warm' || kind === 'cosy') {
    panel('#ff8a30', 5, 0, -1, -9, 7, 4);
    panel('#ffd9a8', kind === 'cosy' ? 3.4 : 2.2, -7, 5, 6, 6, 5);
    panel('#ff5a20', 1.5, 8, 1, 2, 4, 6);
    panel('#7a2018', 1, 0, 3, 9, 14, 8);
    for (let i = 0; i < 60; i++) panel('#ffca80', 9, r() * 18 - 9, 2 + r() * 5, r() > 0.5 ? -8 : 8, 0.25, 0.25);
  } else {
    panel('#ffffff', 3.2, -5, 7, 5, 9, 6);
    panel('#9cc4ff', 2.4, -9, 1, -2, 5, 8);
    panel('#fff1dd', 2.0, 8, 3, 4, 5, 6);
    panel('#b8d2ff', 1.8, 0, 0, -9, 6, 7);
    panel('#a01a1a', 1.2, 9, 1, -5, 5, 7);
    panel('#8a5a34', 0.9, 0, -8, 0, 16, 16);
    for (let i = 0; i < 50; i++) panel(['#ff4040', '#40ff60', '#4080ff', '#ffe040', '#ffffff'][i % 5], 8, r() * 18 - 9, 3 + r() * 4, r() > 0.5 ? -8 : 8, 0.25, 0.25);
  }
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(sc, 0.035).texture;
  pm.dispose();
  return tex;
}
