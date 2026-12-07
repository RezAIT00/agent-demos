// ============================================================================
// Textured G-buffer surfaces (printed card, signs, logos, wood).
// ============================================================================
function texturedMaterial(map, opt = {}) {
  const uniforms = {
    tMap: { value: map }, uRough: { value: opt.rough ?? 0.5 }, uMetal: { value: opt.metal ?? 0 },
    uEmis: { value: opt.emissive ?? 0 }, uRepeat: { value: new THREE.Vector2(...(opt.repeat || [1, 1])) },
    uGain: { value: opt.gain ?? 1 }, uFlag: { value: opt.flag ?? 0 },
  };
  const instanced = !!opt.atlas;
  const vs = /* glsl */`
    varying vec2 vUv; varying vec3 vW, vN; varying float vEm;
    uniform vec2 uRepeat;
    #ifdef ATLAS
    attribute vec4 aTint;
    #endif
    void main(){
      vec2 uv2 = uv*uRepeat;
      vEm = 1.0;
      #ifdef ATLAS
        float i = floor(aTint.x*63.999);
        uv2 = (vec2(mod(i,8.0), floor(i/8.0)) + vec2(uv.x, 1.0-uv.y))/8.0;
        vEm = 0.55 + aTint.y;
      #endif
      vUv = uv2;
      #ifdef USE_INSTANCING
        vec4 op = instanceMatrix*vec4(position,1.0); vec3 on = mat3(instanceMatrix)*normal;
      #else
        vec4 op = vec4(position,1.0); vec3 on = normal;
      #endif
      vec4 wp = modelMatrix*op;
      vW = wp.xyz; vN = normalize(mat3(modelMatrix)*on);
      gl_Position = projectionMatrix*viewMatrix*wp;
      #ifdef SHADOW_PASS
      vW = (viewMatrix*wp).xyz;
      #endif
    }`;
  const fs = /* glsl */`
    uniform sampler2D tMap; uniform float uRough, uMetal, uEmis, uGain, uFlag;
    varying vec2 vUv; varying vec3 vW, vN; varying float vEm;
    ${GLSL_COMMON}
    ${GBUF_OUT}
    void main(){
      vec3 N = normalize(vN); if(!gl_FrontFacing) N = -N;
      vec4 t = texture(tMap, vUv);
      vec3 alb = t.rgb*uGain;
      float rough = uRough;
      writeG(alb*(1.0-sat(uEmis)*0.6), rough, N, uMetal, t.rgb*uEmis*vEm, uFlag, vW);
    }`;
  const defines = instanced ? { ATLAS: 1 } : {};
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, defines, side: opt.side ?? THREE.FrontSide });
  mat.userData.shadow = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: SHADOW_FRAG, uniforms: { ...uniforms, uShadowRange: SHADOW_RANGE }, defines: { ...defines, SHADOW_PASS: 1 }, side: THREE.DoubleSide });
  return mat;
}

// brushed / machined metal and lacquer detail for the big machine parts
const METAL_SURF = /* glsl */`
  if(type == 20.0 || type == 21.0){
    vec3 Q = vObj*uDetailScale;
    float f = fp;
    float a = vnoise3(vec3(Q.x*0.15, Q.y*6.0, Q.z*6.0)), b = vnoise3(Q*1.3), c = vnoise3(Q*9.0);
    float k = sat(1.0 - f*1.5), kk = sat(1.0 - f*8.0);
    if(type == 20.0){          // drawn metal: long grain, handling smears, pits
      rough = clamp(rough + (a-0.5)*0.13*k + (b-0.5)*0.05, 0.05, 0.9);
      alb *= 0.93 + 0.14*b - 0.12*smoothstep(0.82,0.92,c)*kk;
      N = normalize(N + (vec3(vnoise3(Q*3.0), vnoise3(Q*3.0+7.0), vnoise3(Q*3.0+13.0))-0.5)*0.018*k);
    } else {                   // lacquer: orange peel and fine scratches
      rough = clamp(rough + (b-0.5)*0.08 + smoothstep(0.72,0.9,a)*0.1*k, 0.04, 0.9);
      alb *= 0.9 + 0.2*b;
      N = normalize(N + (vec3(vnoise3(Q*2.0), vnoise3(Q*2.0+7.0), vnoise3(Q*2.0+13.0))-0.5)*0.035*k);
    }
  }`;
