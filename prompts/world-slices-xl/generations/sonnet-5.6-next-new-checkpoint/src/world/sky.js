// Sky dome, cirrus and the endless sea of clouds below the disc, drawn as one far-plane pass.
import * as THREE from 'three';
import { COMMON, SKY } from '../render/glsl.js';
import { uniforms } from '../render/uniforms.js';
import { fsTriangle } from '../render/pipeline.js';
import { R_OUTER, TAN_HALF } from '../config.js';

const VERT = /* glsl */ `
uniform mat4 uInvViewProj;
uniform float uReversed;
varying vec3 vFar;
void main(){
  vec4 p = uInvViewProj*vec4(position.xy, 0.5, 1.0);
  vFar = p.xyz/p.w - cameraPosition;
  gl_Position = vec4(position.xy, uReversed > 0.5 ? 0.0 : 1.0, 1.0);
}
`;

// the same corner-ray reconstruction but linear across the screen
const VERT_RAY = /* glsl */ `
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform float uReversed;
varying vec3 vRay;
void main(){
  vec4 v = uInvProj*vec4(position.xy, 0.5, 1.0);
  vec3 view = v.xyz/v.w;
  view /= -view.z;
  vRay = mat3(uCamWorld)*view;
  gl_Position = vec4(position.xy, uReversed > 0.5 ? 0.0 : 1.0, 1.0);
}
`;

const FRAG = /* glsl */ `
${COMMON}
${SKY}
uniform float uCamY;
uniform float uSteps;
varying vec3 vRay;

const float TOP = -1260.0;
const float BOT = -1720.0;

// rounded billow: a smooth dome over each noise cell
float dome(vec2 uv){
  float d = textureLod(uNoise, uv, 0.0).a;
  return max(1.0 - d*d*1.35, 0.0);
}
float cloudH(vec2 p){
  vec2 q = p + vec2(5.5, 2.1)*uTime;
  vec2 warp = textureLod(uNoise, q*0.000071, 0.0).rg - 0.5;
  float big = textureLod(uNoise, q*0.000092 + warp*0.10, 0.0).r;
  vec2 wq = q + vec2(2.0, -1.2)*uTime + warp*900.0;
  float a = dome(wq*0.000150);
  float b = dome(wq*0.000385 + 0.37);
  float c = dome(wq*0.00093 + 0.71);
  float h = big*1.05 - 0.40 + sqrt(a)*0.30 + b*0.17*(0.4 + big) + c*0.065;
  return BOT + 40.0 + clamp(h, 0.0, 1.15)*390.0;
}
float cloudDetail(vec2 p){
  vec2 q = p + vec2(7.0, 3.0)*uTime;
  q += (textureLod(uNoise, q*0.0009, 0.0).rg - 0.5)*220.0;
  float c = dome(q*0.0017);
  float d = dome(q*0.0041 + 0.5);
  return c*15.0 + d*6.0 - 11.0;
}
float discShadow(vec3 p){
  float s = (-230.0 - p.y)/uSunDir.y;
  vec2 q = p.xz + uSunDir.xz*s;
  vec2 dir = sectorDir(q);
  vec2 l = q - dir*uOffset;
  float x = dot(l, dir);
  float z = dot(l, vec2(-dir.y, dir.x));
  float edge = max(abs(z) - x*${TAN_HALF.toFixed(6)}, length(l) - ${R_OUTER.toFixed(1)});
  return smoothstep(-55.0, 75.0, edge);
}

void main(){
  vec3 rd = normalize(vRay);
  vec3 ro = cameraPosition;
  vec3 col = skyColor(rd);
  float mu = max(dot(rd, uSunDir), 0.0);

  if (rd.y > 0.015) {
    // thin high cirrus catching the low sun
    vec2 p = ro.xz + rd.xz*((5200.0 - ro.y)/rd.y);
    float a = texture(uNoise, p*vec2(0.000021, 0.000074) + uTime*0.00006).r;
    float b = texture(uNoise, p*vec2(0.000065, 0.00029) + 0.3).g;
    float c = smoothstep(0.52, 0.86, a*0.68 + b*0.42);
    c *= smoothstep(0.015, 0.16, rd.y)*exp(-length(p - ro.xz)*0.000022);
    vec3 cc = mix(vec3(0.80,0.62,0.70), vec3(2.0,1.22,0.70), pow(mu, 2.0));
    col = mix(col, cc, c*0.55);
  }
  col += vec3(34.0, 22.0, 11.0)*smoothstep(0.99992, 0.999965, dot(rd, uSunDir));

  if (rd.y < -0.004 && ro.y > TOP) {
    float t = (ro.y - TOP)/(-rd.y);
    float tEnd = min((ro.y - BOT)/(-rd.y), t + 26000.0);
    float steps = uSteps;
    float dt = (tEnd - t)/steps;
    float jitter = ign(gl_FragCoord.xy);
    float tt = t + dt*jitter*0.6;
    float prevT = t;
    bool hit = false;
    for (int i = 0; i < 48; i++) {
      if (float(i) >= steps || t > 90000.0) break;
      vec3 p = ro + rd*tt;
      if (p.y < cloudH(p.xz)) { hit = true; break; }
      prevT = tt;
      tt += dt;
    }
    if (!hit) tt = tEnd;
    float lo = prevT, hi = tt;
    for (int i = 0; i < 5; i++) {
      float m = 0.5*(lo+hi);
      vec3 p = ro + rd*m;
      if (p.y < cloudH(p.xz)) hi = m; else lo = m;
    }
    tt = hi;
    vec3 p = ro + rd*tt;
    float detailFade = 1.0 - smoothstep(5000.0, 16000.0, tt);
    float e = max(46.0, tt*0.0028);
    float h0 = cloudH(p.xz) + cloudDetail(p.xz)*detailFade;
    float hx = cloudH(p.xz + vec2(e,0.0)) + cloudDetail(p.xz + vec2(e,0.0))*detailFade;
    float hz = cloudH(p.xz + vec2(0.0,e)) + cloudDetail(p.xz + vec2(0.0,e))*detailFade;
    vec3 N = normalize(vec3(h0 - hx, e*1.5, h0 - hz));
    vec2 sdir = normalize(uSunDir.xz);
    float tanE = uSunDir.y/length(uSunDir.xz);
    float sh = 1.0;
    for (int i = 1; i <= 5; i++) {
      float d = 42.0*float(i*i)*0.6 + 25.0*float(i);
      float hh = cloudH(p.xz + sdir*d);
      sh = min(sh, 1.0 - smoothstep(-26.0, 62.0, hh - (p.y + d*tanE)));
    }
    float ds = discShadow(p);
    float lit = max(dot(N, uSunDir)*0.55 + 0.45, 0.0)*sh*ds;
    float height01 = clamp((p.y - (BOT+40.0))/300.0, 0.0, 1.0);
    vec3 shadowCol = mix(vec3(0.130,0.180,0.390), vec3(0.36,0.37,0.62), height01);
    vec3 sunCol = mix(vec3(1.55,0.70,0.30), vec3(2.45,1.40,0.60), height01);
    vec3 cloud = shadowCol + sunCol*pow(lit, 1.7)*0.86;
    // silver lining when looking toward the sun
    cloud += vec3(1.6,0.95,0.5)*pow(mu, 6.0)*(0.25 + 0.75*sh)*0.55*height01*ds;
    // warm glow from the molten core spilling down through the opening
    float cd = length(p.xz);
    cloud += vec3(0.55,0.16,0.03)*exp(-cd*cd/(620.0*620.0))*0.9;
    // gaps between cloud masses fall into hazy blue depth
    float low = 1.0 - smoothstep(0.02, 0.2, (p.y - (BOT+40.0))/390.0);
    cloud = mix(cloud, vec3(0.20,0.27,0.48), low*0.75);
    float haze = 1.0 - exp(-tt*0.000052);
    vec3 hd = normalize(vec3(rd.x, 0.012, rd.z));
    vec3 hazeCol = skyColor(hd)*0.9;
    cloud = mix(cloud, hazeCol, clamp(haze*haze*1.15 + haze*0.12, 0.0, 1.0));
    float horizonBlend = smoothstep(-0.004, -0.05, rd.y);
    col = mix(col, cloud, horizonBlend);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

export function createSky(reversed) {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT_RAY,
    fragmentShader: FRAG,
    uniforms: uniforms({ uInvProj: { value: new THREE.Matrix4() }, uCamWorld: { value: new THREE.Matrix4() }, uReversed: { value: reversed ? 1 : 0 }, uCamY: { value: 0 }, uSteps: { value: 34 } }, false),
    depthWrite: false,
    depthTest: true,
  });
  const mesh = new THREE.Mesh(fsTriangle, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  mesh.onBeforeRender = (r, s, camera) => {
    material.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
    material.uniforms.uCamWorld.value.copy(camera.matrixWorld);
    material.uniformsNeedUpdate = true;
  };
  return mesh;
}
