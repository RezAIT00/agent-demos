// Alpha-to-coverage foliage with bark in the same draw, translucency and wind.
import * as THREE from 'three';
import { LIB } from './glsl.js';
import { uniforms } from './uniforms.js';
import { PROP_VERT, PROP_DEPTH_FRAG } from './props.js';
import { M } from '../world/geo.js';

let leafTex = { value: null };
export function setLeafAtlas(t) {
  leafTex.value = t;
}

const FRAG = /* glsl */ `
precision highp float;
${LIB}
uniform sampler2D uLeaf;
varying vec3 vW;
varying vec3 vN;
varying vec2 vUv;
varying vec3 vColor;
varying vec4 vMat;
varying vec3 vObj;
varying float vSeed;
varying vec2 vFade;
void main(){
#ifdef LODFADE
  float dn = ign(gl_FragCoord.xy);
  if (dn >= vFade.x || dn < vFade.y) discard;
#endif
  int id = int(vMat.x + 0.5);
  vec3 V = normalize(cameraPosition - vW);
  vec3 col;
  float alpha = 1.0;
  if (id == ${M.FOLIAGE}) {
    vec4 t = texture(uLeaf, vUv);
    alpha = clamp((t.a - 0.42)/max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0);
    if (alpha < 0.02) discard;
    vec3 N = normalize(vN);
    vec3 alb = t.rgb*vColor*(0.88 + 0.28*hash11(vSeed*91.7));
    float ao = vMat.y;
    float sh = sunShadow(vW, N);
    float wrap = max((dot(N, uSunDir) + 0.55)/1.55, 0.0);
    col = alb*uSunColor*wrap*sh*(0.35 + 0.65*ao);
    col += alb*skyIrradiance(N)*(0.40 + 0.60*ao);
    float back = pow(saturate1(dot(-V, uSunDir)), 4.0);
    col += alb*vec3(1.15, 1.10, 0.55)*uSunColor*back*0.55*(0.25 + 0.75*sh)*ao;
    // waxy glint
    vec3 H = normalize(uSunDir + V);
    col += uSunColor*pow(saturate1(dot(N, H)), 26.0)*0.035*sh*ao;
    col += alb*lampLight(vW, N);
  } else if (id == ${M.BARK}) {
    vec3 N = normalize(vN);
    float a = texture(uNoise, vec2(vUv.x*1.9, vUv.y*0.17)).r;
    float b = texture(uNoise, vec2(vUv.x*6.0, vUv.y*0.83)).g;
    float px = max(length(dFdx(vUv)), length(dFdy(vUv)));
    float fade = 1.0 - smoothstep(0.03, 0.15, px);
    vec3 alb = vColor*(0.5 + 1.0*a)*(1.0 + (b - 0.5)*0.5*fade);
    float ring = vMat.y > 0.5 ? smoothstep(0.1, 0.45, abs(fract(vObj.y*3.4 + b*0.3) - 0.5)) : 1.0;
    alb *= mix(1.0, 0.55 + 0.45*ring, fade);
    float h = (a*0.045 + b*0.012 + ring*0.02*step(0.5, vMat.y))*fade;
    vec3 Nb = bumpN(N, vW, h, 1.0);
    col = shadeSurface(vW, Nb, V, alb, 0.95, 0.0, 0.8, sunShadow(vW, N));
  } else {
    // distant solid crowns
    vec3 N = normalize(vN);
    float n = nz(vW.xz*0.11 + vW.y*0.07), n2 = nz2(vW.xz*0.53 - vW.y*0.31);
    vec3 alb = vColor*(0.62 + 0.55*n + 0.5*(n2 - 0.4));
    N = normalize(N + (vec3(n2, n, nz(vW.zy*0.37)) - 0.5)*1.1);
    float sh = sunShadow(vW, N);
    float wrap = max((dot(N, uSunDir) + 0.5)/1.5, 0.0);
    col = alb*uSunColor*wrap*sh*0.8 + alb*skyIrradiance(N)*0.75;
    col += alb*uSunColor*pow(saturate1(dot(-V, uSunDir)), 3.0)*0.22*sh;
  }
  gl_FragColor = vec4(applyFog(col, vW), alpha);
}
`;

const DEPTH_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D uLeaf;
varying vec2 vUv;
varying vec4 vMat;
varying vec2 vFade;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
#ifdef LODFADE
  float dn = ign(gl_FragCoord.xy);
  if (dn >= vFade.x || dn < vFade.y) discard;
#endif
  if (int(vMat.x + 0.5) == ${M.FOLIAGE} && texture(uLeaf, vUv).a < 0.42) discard;
  gl_FragColor = vec4(1.0);
}
`;

const cache = new Map();
export function foliageMaterial(lod) {
  const key = lod.join(',');
  let m = cache.get(key);
  if (m) return m;
  const defines = { INSTANCED: 1, LODFADE: 1 };
  const mk = () => ({ uLeaf: leafTex, uLod: { value: new THREE.Vector4(...lod) } });
  const color = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: FRAG, uniforms: uniforms(mk()), defines, side: THREE.DoubleSide });
  color.alphaToCoverage = true;
  const depth = new THREE.ShaderMaterial({ vertexShader: PROP_VERT, fragmentShader: DEPTH_FRAG, uniforms: uniforms(mk(), false), defines, side: THREE.DoubleSide, colorWrite: false });
  m = { color, depth };
  cache.set(key, m);
  return m;
}
