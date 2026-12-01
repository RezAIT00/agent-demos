// One lighting model for every 3D surface; each surface type supplies a procedural "surface()" function.
import * as THREE from 'three';
import { NOISE, LIGHT_UNIFORMS, BRDF } from './glsl.js';
import { SURFACES } from './surfaces.js';
import { hexLin } from './util.js';

const v3 = () => new THREE.Vector3();
export const LU = {
  uKeyDir: { value: v3() }, uKeyColor: { value: v3() }, uSkyDir: { value: v3() }, uSkyColor: { value: v3() },
  uSkyAxis: { value: new THREE.Vector3(0, 1, 0) },
  uKeyMat: { value: new THREE.Matrix4() }, uSkyMat: { value: new THREE.Matrix4() },
  uKeyMap: { value: null }, uSkyMap: { value: null },
  uAmbTop: { value: v3() }, uAmbBot: { value: v3() }, uEnvTop: { value: v3() }, uEnvHor: { value: v3() }, uEnvBot: { value: v3() },
  uBoxD: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 0, 0.1)) },
  uBoxT: { value: Array.from({ length: 6 }, () => new THREE.Vector4(1, 0, 0, 0.1)) },
  uBoxC: { value: Array.from({ length: 6 }, v3) },
  uNBox: { value: 0 },
  uPtPos: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 1)) },
  uPtCol: { value: Array.from({ length: 4 }, v3) },
  uSeed: { value: 0 }, uTime: { value: 0 },
  uFillDir: { value: new THREE.Vector3(0, 0, 1) }, uFillColor: { value: new THREE.Vector3(0, 0, 0) },
  uShadow: { value: new THREE.Vector4(1.5, 0.0015, 2.0, 2.5) },
};

export const VERT = /* glsl */`
in vec4 aData;
out vec3 vWPos; out vec3 vWNrm; out vec3 vOPos; out vec3 vONrm; out vec2 vUv; out vec4 vData;
out float vScale; out float vInst;
void main(){
  mat4 M = modelMatrix;
  float inst = 0.0;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix; inst = float(gl_InstanceID);
  #endif
  vec4 wp = M * vec4(position,1.0);
  mat3 m3 = mat3(M);
  vec3 s2 = vec3(dot(m3[0],m3[0]), dot(m3[1],m3[1]), dot(m3[2],m3[2]));
  vWNrm = normalize(m3 * (normal / s2));
  vWPos = wp.xyz; vOPos = position + vec3(inst*37.13, inst*11.7, inst*5.3); vONrm = normal; vUv = uv; vData = aData;
  vScale = sqrt((s2.x+s2.y+s2.z)/3.0); vInst = inst;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG_HEAD = /* glsl */`
precision highp float; precision highp int;
layout(location = 0) out highp vec4 outColor;
in vec3 vWPos; in vec3 vWNrm; in vec3 vOPos; in vec3 vONrm; in vec2 vUv; in vec4 vData; in float vScale; in float vInst;
uniform vec3 uColA, uColB, uColC, uColD; uniform vec4 uP, uQ; uniform sampler2D uMap;
${LIGHT_UNIFORMS}
${NOISE}
${BRDF}
struct Surf { vec3 alb; float rough; float f0; float coat; float coatR; vec3 trans; float wrap; float ao; vec3 emit; float bump; float metal; float alpha; vec3 wrapTint; float specK; float lift; };
`;

const FRAG_MAIN = /* glsl */`
vec3 perturb(vec3 N, vec3 P, float h){
  vec3 dx=dFdx(P), dy=dFdy(P); float hx=dFdx(h), hy=dFdy(h);
  vec3 r1=cross(dy,N), r2=cross(N,dx); float det=dot(dx,r1);
  vec3 g=sign(det)*(hx*r1+hy*r2);
  return normalize(abs(det)*N-g);
}
void main(){
  vec3 Ng = normalize(vWNrm);
  if(!gl_FrontFacing) Ng = -Ng;
  Surf s; s.alb=vec3(0.5); s.rough=0.5; s.f0=0.035; s.coat=0.0; s.coatR=0.12; s.trans=vec3(0.0); s.wrap=0.0; s.ao=1.0;
  s.emit=vec3(0.0); s.bump=0.0; s.metal=0.0; s.alpha=1.0; s.wrapTint=vec3(1.0); s.specK=1.0; s.lift=0.0;
  vec3 V = normalize(cameraPosition - vWPos);
  surface(s, Ng, V);
  if(s.alpha <= 0.001) discard;
  vec3 N = perturb(Ng, vWPos, s.bump * vScale);
  if(dot(N,V) < 0.02) N = normalize(N + V*(0.02-dot(N,V)));
  vec3 L = normalize(uKeyDir);
  float shK = shadowPCF(uKeyMap, uKeyMat, vWPos, Ng, uShadow.x, L);
  float shS = shadowPCF(uSkyMap, uSkyMat, vWPos, Ng, uShadow.w, uSkyDir);
  shK = mix(shK, 1.0, s.lift); shS = mix(shS, 1.0, s.lift*0.8);
  vec3 diffCol = s.alb * (1.0 - s.metal);
  vec3 f0 = mix(vec3(s.f0), s.alb, s.metal);
  float NoV = sat(dot(N,V)) + 1e-4;
  float NoL = dot(N,L);
  float wr = sat((NoL + s.wrap)/(1.0 + s.wrap));
  vec3 wrapCol = mix(s.wrapTint, vec3(1.0), sat(NoL*1.5+0.3));
  vec3 col = diffCol * uKeyColor * wr * wrapCol * mix(shK, 1.0, 0.08*s.wrap);
  // key specular (base + clearcoat)
  if(NoL > 0.0){
    vec3 H = normalize(L+V); float NoH = sat(dot(N,H)), VoH = sat(dot(V,H));
    float a = max(s.rough*s.rough, 0.01);
    vec3 spec = D_GGX(NoH,a) * V_Sm(NoV,NoL,a) * F_Sch(VoH,f0) * s.specK;
    if(s.coat>0.0){
      vec3 Hc = H; float ac = max(s.coatR*s.coatR, 0.008);
      spec += vec3(D_GGX(sat(dot(Ng*0.35+N*0.65,Hc)/length(Ng*0.35+N*0.65)),ac) * V_Sm(NoV,NoL,ac) * (0.04+0.96*pow(1.0-VoH,5.0))) * s.coat;
    }
    col += min(spec * PI, vec3(60.0)) * uKeyColor * NoL * shK;
  }
  // translucency (light from behind / through thin parts)
  float back = pow(sat(dot(V,-L)*0.5+0.5), 2.0);
  col += s.trans * uKeyColor * (0.35 + back*0.9) * (0.35 + 0.65*sat(0.6 - NoL*0.6)) * (0.4+0.6*shK);
  // sky sample (uniform hemisphere around uSkyAxis, pdf correction 2.0) -> soft ambient with occlusion
  float NoS = sat((dot(N,uSkyDir) + s.wrap*0.5)/(1.0+s.wrap*0.5));
  col += diffCol * uSkyColor * NoS * 2.0 * shS * s.ao;
  col += s.trans * uSkyColor * 0.4 * s.ao;
  // unshadowed bounce ambient
  col += diffCol * mix(uAmbBot, uAmbTop, dot(N,uSkyAxis)*0.5+0.5) * s.ao;
  col += diffCol * uFillColor * sat(dot(N,uFillDir)*0.75+0.25) * mix(1.0, s.ao, 0.7);
  // point lights (fire glow)
  for(int i=0;i<4;i++){
    if(uPtCol[i].r + uPtCol[i].g + uPtCol[i].b <= 0.0) continue;
    vec3 d = uPtPos[i].xyz - vWPos; float r = uPtPos[i].w; float att = 1.0/(1.0 + dot(d,d)/(r*r));
    vec3 l = normalize(d); float nl = sat((dot(N,l)+0.3+s.wrap)/(1.3+s.wrap));
    vec3 H = normalize(l+V); float a = max(s.rough*s.rough,0.03);
    vec3 sp = D_GGX(sat(dot(N,H)),a)*V_Sm(NoV,sat(dot(N,l))+1e-3,a)*F_Sch(sat(dot(V,H)),f0)*PI*sat(dot(N,l))*s.specK;
    col += (diffCol*nl + min(sp,vec3(20.0)) + s.trans*0.5) * uPtCol[i] * att * mix(1.0,s.ao,0.5);
  }
  // environment reflection
  vec3 R = reflect(-V,N); R = normalize(mix(R, N, s.rough*s.rough*0.5));
  float so = sat(0.55 + 0.6*dot(R,uSkyAxis)) * mix(0.35, 1.0, shS*0.7+0.3) * s.ao;
  col += envRadiance(R, s.rough) * envBRDF(f0, s.rough, NoV) * so * s.specK;
  if(s.coat>0.0){
    vec3 Nc = normalize(mix(N,Ng,0.35)); vec3 Rc = reflect(-V,Nc);
    col += envRadiance(Rc, s.coatR) * (0.04 + 0.96*pow(1.0-sat(dot(Nc,V)),5.0)) * s.coat * so;
  }
  col += s.emit;
  outColor = vec4(col * s.alpha, s.alpha);
}`;

const cache = new Map();
function fragFor(type) {
  if (!cache.has(type)) {
    if (!SURFACES[type]) throw new Error('no surface ' + type);
    cache.set(type, FRAG_HEAD + SURFACES[type] + FRAG_MAIN);
  }
  return cache.get(type);
}

const col3 = (c, d) => {
  if (c === undefined) c = d;
  const a = typeof c === 'string' ? hexLin(c) : c;
  return new THREE.Vector3(a[0], a[1], a[2]);
};

// mat('patty', {a:'#4a2414', b:..., c:..., p:[..], q:[..], map, side})
export function mat(type, o = {}) {
  const uniforms = Object.assign({}, LU, {
    uColA: { value: col3(o.a, '#808080') }, uColB: { value: col3(o.b, '#808080') },
    uColC: { value: col3(o.c, '#808080') }, uColD: { value: col3(o.d, '#808080') },
    uP: { value: new THREE.Vector4(...(o.p || [0, 0, 0, 0])) },
    uQ: { value: new THREE.Vector4(...(o.q || [0, 0, 0, 0])) },
    uMap: { value: o.map || null },
  });
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: fragFor(type), uniforms,
    side: o.side ?? THREE.FrontSide,
  });
  if (o.alphaBlend) { m.transparent = true; m.premultipliedAlpha = true; m.depthWrite = false; }
  return m;
}

// shadow catcher: writes only darkness (premultiplied black) so 2D backgrounds show through.
export function catcherMat(strength = 0.55, color = '#3a2410', fadeR = 0, center = [0, 0, 0]) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: VERT,
    fragmentShader: /* glsl */`
      precision highp float; layout(location=0) out highp vec4 outColor;
      in vec3 vWPos; in vec3 vWNrm; in vec3 vOPos; in vec2 vUv;
      uniform vec3 uCol; uniform float uStrength, uFadeR; uniform vec3 uCenter;
      ${LIGHT_UNIFORMS}
      ${NOISE}
      ${BRDF}
      void main(){
        float shK = shadowPCF(uKeyMap, uKeyMat, vWPos, vec3(0.0,1.0,0.0), uShadow.x, uKeyDir);
        float shS = shadowPCF(uSkyMap, uSkyMat, vWPos, vec3(0.0,1.0,0.0), uShadow.w, uSkyDir);
        float a = uStrength * clamp((1.0-shK)*0.55 + (1.0-shS)*0.75, 0.0, 1.0);
        if(uFadeR>0.0) a *= 1.0 - smoothstep(uFadeR*0.6, uFadeR, distance(vWPos, uCenter));
        outColor = vec4(uCol*a, a);
      }`,
    uniforms: Object.assign({}, LU, {
      uCol: { value: col3(color) }, uStrength: { value: strength }, uFadeR: { value: fadeR }, uCenter: { value: new THREE.Vector3(...center) },
    }),
    transparent: true, premultipliedAlpha: true, depthWrite: false,
  });
}

export const depthMaterial = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  vertexShader: /* glsl */`void main(){ mat4 M = modelMatrix;
    #ifdef USE_INSTANCING
      M = modelMatrix*instanceMatrix;
    #endif
    gl_Position = projectionMatrix*viewMatrix*M*vec4(position,1.0); }`,
  fragmentShader: 'layout(location=0) out highp vec4 outColor; void main(){ outColor = vec4(1.0); }',
  side: THREE.DoubleSide,
});
