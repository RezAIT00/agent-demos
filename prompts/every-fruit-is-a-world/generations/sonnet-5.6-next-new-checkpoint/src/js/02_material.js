// ---------------------------------------------------------------- material system
const GU = {
  uSunDir: { value: V3(-0.40, 0.56, -0.72).normalize() },
  uSunColor: { value: new THREE.Vector3(10.4, 9.3, 7.6) },
  uShadow0: { value: null }, uShadow1: { value: null }, uSkyShadow: { value: null },
  uShadowM0: { value: new THREE.Matrix4() }, uShadowM1: { value: new THREE.Matrix4() }, uSkyM: { value: new THREE.Matrix4() },
  uShadowP: { value: new THREE.Vector4(0.05, 0.3, 0.2, 1) },
  uEnv: { value: null }, uEnvMips: { value: 8 },
  uSH: { value: Array.from({ length: 9 }, () => V3()) },
  uTime: { value: 0 },
  uAmbTint: { value: V3(1, 1, 1) },
  uSkyTop: { value: V3(0.3, 0.6, 1.2) }, uSkyHor: { value: V3(1.2, 1.2, 1.1) }, uSkyW: { value: 0 },
  uSkyGlow: { value: V3() }, uSunAz: { value: V3(1, 0, 0) }, uSkyCentre: { value: V3(0, -9999, 0) }, uSkyRad: { value: V2(1, 1) }, uStars: { value: 0 }, uCloud: { value: 0 },
  uSkyRayM: { value: new THREE.Matrix4() }, uSkyEye: { value: V3() }, uSkyRes: { value: V2(1, 1) },
  uRefract: { value: null }, uRes: { value: V2(1, 1) },
};

// Every material = a colour program plus a matching depth-only program for shadow maps.
function makeMaterial(o) {
  const uniforms = Object.assign({}, GU, o.uniforms || {});
  const defines = Object.assign({}, o.defines || {});
  const vary = `
    varying vec3 vWPos; varying vec3 vWNrm; varying vec2 vUv; varying vec3 vObj;
    #ifdef USE_INSTANCING_COLOR
    varying vec3 vICol;
    #endif
    ${o.varyings || ''}`;
  const vs = `
    ${GLSL_NOISE}
    uniform float uTime;
    ${vary}
    ${o.vertexPars || ''}
    void main(){
      #ifdef USE_INSTANCING
        mat4 M = modelMatrix * instanceMatrix;
      #else
        mat4 M = modelMatrix;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vICol = instanceColor;
      #endif
      vec3 p = position; vec3 n = normal; vUv = uv;
      ${o.vertex || ''}
      vec4 wp = M * vec4(p, 1.0);
      vec3 wn = mat3(M) * (n / max(vec3(1e-8), vec3(dot(M[0].xyz,M[0].xyz), dot(M[1].xyz,M[1].xyz), dot(M[2].xyz,M[2].xyz))));
      ${o.vertexWorld || ''}
      vWPos = wp.xyz; vWNrm = wn; vObj = p;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`;
  const fs = o.fragment || `
    ${GLSL_NOISE}
    ${GLSL_LIGHT}
    ${vary}
    ${o.fragmentPars || ''}
    layout(location = 0) out highp vec4 fragColor;
    void surface(inout Surface s){
      ${o.surface || ''}
    }
    void main(){
      ${o.alpha || ''}
      Surface s = defaultSurface();
      vec3 ng = normalize(vWNrm);
      ${o.side === THREE.DoubleSide ? 'if (!gl_FrontFacing) ng = -ng;' : ''}
      s.Ng = ng; s.N = ng; s.coatN = ng;
      vec3 V = normalize(cameraPosition - vWPos);
      surface(s);
      vec3 col = shade(s, vWPos, V);
      ${o.final || ''}
      if (uSkyW > 0.001) col = mix(col, skyBackdrop(skyRay()), uSkyW * beyondWorld(vWPos));
      float vz = -(viewMatrix * vec4(vWPos, 1.0)).z;
      fragColor = vec4(col, ${o.transparent ? 's.alpha' : 'vz'});
    }`;
  const base = { uniforms, defines, glslVersion: THREE.GLSL3, side: o.side ?? THREE.FrontSide };
  const mat = new THREE.ShaderMaterial(Object.assign({}, base, {
    vertexShader: vs, fragmentShader: fs,
    transparent: !!o.transparent,
    depthWrite: o.depthWrite ?? !o.transparent,
    depthTest: o.depthTest ?? true,
  }));
  if (o.transparent) {
    // keep linear depth in alpha for the lens passes
    mat.blending = THREE.CustomBlending;
    mat.blendSrc = o.additive ? THREE.OneFactor : THREE.SrcAlphaFactor;
    mat.blendDst = o.additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
    mat.blendSrcAlpha = THREE.ZeroFactor;
    mat.blendDstAlpha = THREE.OneFactor;
  }
  mat.name = o.name || 'mat';
  const depth = new THREE.ShaderMaterial(Object.assign({}, base, {
    vertexShader: vs,
    fragmentShader: `
      ${GLSL_NOISE}
      uniform float uTime;
      ${vary}
      ${o.fragmentPars && o.alpha ? o.fragmentPars : ''}
      layout(location = 0) out highp vec4 fragColor;
      void main(){ ${o.alpha || ''} fragColor = vec4(1.0); }`,
    colorWrite: false,
    side: o.shadowSide ?? o.side ?? THREE.FrontSide,
  }));
  mat.userData.depth = depth;
  return mat;
}

// A general vertex-coloured PBR material: acol = albedo, amat = (roughness, translucency, coat, emissive).
function paintedMaterial(opts = {}) {
  return makeMaterial(Object.assign({
    name: 'painted',
    varyings: 'varying vec3 vCol; varying vec4 vMat;',
    vertexPars: `attribute vec3 acol; attribute vec4 amat;
      #ifdef HAS_ITINT
      attribute vec3 itint;
      #endif
      ${opts.vpars || ''}`,
    vertex: `vCol = acol; vMat = amat;
      #ifdef HAS_ITINT
      vCol *= itint;
      #endif
      ${opts.vertex2 || ''}`,
    surface: `
      s.albedo = vCol; s.rough = vMat.x; s.trans = vMat.y; s.transColor = sat3(vCol*1.4 + 0.02);
      s.coat = vMat.z; s.coatRough = 0.12;
      s.emissive = vCol * vMat.w;
      float g = fbm3o(vObj * ${(opts.grain ?? 7.0).toFixed(2)});
      s.albedo *= 0.82 + 0.36*g;
      s.wrap = vMat.y*0.6;
      ${opts.surface2 || ''}
    `,
  }, opts, { uniforms: opts.uniforms, defines: opts.defines }));
}

// Solid PBR material with optional procedural surface code.
function pbr({ color, rough = 0.5, metal = 0, f0 = 0.04, coat = 0, coatRough = 0.08, side, surface = '', name, uniforms, fragmentPars, vertex, vertexPars, varyings, final, trans = 0, transColor }) {
  const c = C3(color);
  const tc = transColor ? C3(transColor) : c;
  return makeMaterial({
    name: name || 'pbr', side, uniforms: Object.assign({ uColor: { value: c }, uTC: { value: tc } }, uniforms || {}),
    fragmentPars: 'uniform vec3 uColor; uniform vec3 uTC;\n' + (fragmentPars || ''),
    vertex, vertexPars, varyings, final,
    surface: `
      s.albedo = uColor; s.rough = ${rough.toFixed(3)}; s.metal = ${metal.toFixed(3)}; s.F0 = vec3(${f0.toFixed(3)});
      s.coat = ${coat.toFixed(3)}; s.coatRough = ${coatRough.toFixed(3)};
      s.trans = ${trans.toFixed(3)}; s.transColor = uTC;
      ${surface}
    `,
  });
}
