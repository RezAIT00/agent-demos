// ───────────────────────────────────────────────────────────────────────────
// Sky dome (gradient, sun, high cirrus) and the volumetric sea of clouds.
// ───────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { GLSL_NOISE, GLSL_SKY } from './glsl.js';
import { G, ctx, depthFunc } from './gfx.js';
import { CLOUD_BASE, CLOUD_TOP, R_HELIX, STEP } from './config.js';

export function fullscreenTriangle() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  return g;
}

export const FS_VS = /* glsl */ `
out vec2 vUv;
void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.assign(
      {
        uCamWorld: { value: new THREE.Matrix3() },
        uProjInv: { value: new THREE.Vector2(1, 1) },
        uAsteroid: { value: new THREE.Vector4(0, 0, 0, 0) },
      },
      G,
    ),
    vertexShader: /* glsl */ `
      uniform mat3 uCamWorld; uniform vec2 uProjInv;
      out vec3 vDir;
      void main(){
        vDir = uCamWorld*vec3(position.x*uProjInv.x, position.y*uProjInv.y, -1.0);
        gl_Position = vec4(position.xy, ${ctx.reversed ? '0.0' : '1.0'}, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_NOISE}
      ${GLSL_SKY}
      uniform float uTime;
      in vec3 vDir;
      layout(location=0) out vec4 outColor;
      void main(){
        vec3 d = normalize(vDir);
        vec3 c = skyBase(d);
        float sa = max(dot(d, uSunDir), 0.0);
        // sun disc and halo
        c += vec3(1.0,0.78,0.5)*pow(sa, 700.0)*3.2;
        c += vec3(1.0,0.86,0.66)*smoothstep(0.99988, 0.99993, sa)*26.0;
        // high cirrus, lit from below by the low sun
        if(d.y > 0.01){
          vec2 q = d.xz/(d.y+0.12);
          vec2 w = vec2(ntex(q*0.09+0.2).r, ntex(q*0.09+0.7).g)-0.5;
          float s1 = ntex(vec2(q.x*0.055+q.y*0.02, q.y*0.21)+w*0.12 + vec2(uTime*0.0006,0.0)).r;
          float s2 = ntex(q*0.33+w*0.3).g;
          float s3 = ntex(vec2(q.x*0.18, q.y*0.9)+w).r;
          float cov = smoothstep(0.50, 0.82, s1*0.72 + s2*0.16 + s3*0.12);
          cov *= smoothstep(0.015, 0.14, d.y)*(1.0-smoothstep(0.55,0.95,d.y)*0.6);
          vec3 cc = mix(vec3(0.60,0.52,0.66), vec3(1.65,0.86,0.50), pow(sa,2.0));
          cc = mix(cc, vec3(0.75,0.72,0.82), smoothstep(0.1,0.5,d.y)*(1.0-sa));
          c = mix(c, cc, cov*0.78);
          // second, finer deck
          vec2 q2 = d.xz/(d.y+0.05);
          float m = smoothstep(0.60,0.80, ntex(q2*0.55+vec2(0.3,0.1)).r)*smoothstep(0.55,0.75, ntex(q2*0.11).g);
          m *= smoothstep(0.02,0.1,d.y)*(1.0-smoothstep(0.2,0.4,d.y));
          c = mix(c, mix(vec3(0.42,0.34,0.50), vec3(1.25,0.55,0.34), pow(sa,1.5)), m*0.7);
        }
        // a few early stars toward the zenith, away from the sun
        if(d.y > 0.45){
          vec3 cell = floor(d*420.0);
          float h = hash13(cell);
          if(h > 0.9965) c += vec3(0.55,0.62,0.8)*smoothstep(0.45,0.9,d.y)*(h-0.9965)*160.0*(1.0-sa);
        }
        outColor = vec4(c, 1.0);
      }`,
    depthTest: true,
    depthWrite: false,
  });
  mat.depthFunc = depthFunc();
  const mesh = new THREE.Mesh(fullscreenTriangle(), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  return mesh;
}

export function updateSky(sky, camera) {
  const u = sky.material.uniforms;
  u.uCamWorld.value.setFromMatrix4(camera.matrixWorld);
  u.uProjInv.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
}

// ── Cloud sea ─────────────────────────────────────────────────────────────
export function makeCloudMaterial(volume) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms: Object.assign(
      {
        uVol: { value: volume },
        uDepth: { value: null },
        uCamWorld: { value: new THREE.Matrix3() },
        uProjInv: { value: new THREE.Vector2(1, 1) },
        uCamPos: { value: new THREE.Vector3() },
        uSliceShade: { value: Array.from({ length: 10 }, (_, i) => {
          const a = (36 * i * Math.PI) / 180;
          return new THREE.Vector3(Math.sin(a) * R_HELIX, i * STEP - 220, Math.cos(a) * R_HELIX);
        }) },
        uFallLand: { value: new THREE.Vector3() },
      },
      G,
    ),
    vertexShader: FS_VS,
    fragmentShader: /* glsl */ `
      precision highp sampler3D;
      ${GLSL_NOISE}
      ${GLSL_SKY}
      uniform float uTime;
      uniform sampler3D uVol;
      uniform sampler2D uDepth;
      uniform mat3 uCamWorld; uniform vec2 uProjInv; uniform vec3 uCamPos;
      uniform float uNear;
      uniform vec3 uSliceShade[10];
      uniform vec3 uFallLand;
      in vec2 vUv;
      layout(location=0) out vec4 outColor;
      const float TOP = ${CLOUD_TOP.toFixed(1)};
      const float BASE = ${CLOUD_BASE.toFixed(1)};

      float density(vec3 p, bool cheap){
        float h = (p.y - BASE)/(TOP - BASE);
        if(h < 0.0 || h > 1.0) return 0.0;
        vec2 wind = vec2(uTime*3.2, uTime*1.1);
        vec2 q = p.xz + wind;
        float big = ntex(q/23000.0 + 0.13).r;
        float med = ntex(q/6100.0 + 0.55).g;
        float top = 0.34 + 0.50*smoothstep(0.25,0.75, med*0.65+big*0.45);
        vec4 s = texture(uVol, vec3(q.x/2100.0, p.y/1300.0, q.y/2100.0));
        float shape = s.r;
        float d = (top - h) + (shape - 0.62)*0.95;
        d = smoothstep(0.0, 0.20, d);
        d *= smoothstep(0.0, 0.18, h);
        if(d <= 0.0) return 0.0;
        if(!cheap){
          vec4 s2 = texture(uVol, vec3(q.x/520.0, p.y/520.0 - uTime*0.004, q.y/520.0));
          d = clamp(d - (1.0 - s2.g)*0.42*(1.0-d*0.6), 0.0, 1.0);
          vec4 s3 = texture(uVol, vec3(q.x/165.0, p.y/165.0, q.y/165.0));
          d = clamp(d - (1.0 - s3.g)*0.16*(1.0-d), 0.0, 1.0);
        }
        return d;
      }

      void main(){
        vec2 ndc = vUv*2.0-1.0;
        vec3 rv = vec3(ndc.x*uProjInv.x, ndc.y*uProjInv.y, -1.0);
        float rl = length(rv);
        vec3 rd = normalize(uCamWorld*rv);
        float dz = texture(uDepth, vUv).r;
        float sceneDist = dz > 0.0 ? uNear/dz*rl : 1e9;
        vec3 ro = uCamPos;
        float t0, t1;
        if(abs(rd.y) < 1e-4){ outColor = vec4(0.0); return; }
        float ta = (TOP - ro.y)/rd.y, tb = (BASE - ro.y)/rd.y;
        t0 = max(min(ta,tb), 0.0); t1 = max(max(ta,tb), 0.0);
        t1 = min(t1, sceneDist);
        if(t1 <= t0 || t0 > 90000.0){ outColor = vec4(0.0); return; }
        t1 = min(t1, t0 + 5200.0 + t0*0.25);
        float sa = dot(rd, uSunDir);
        float g1 = 0.55;
        float phase = 0.55*(1.0-g1*g1)/pow(1.0+g1*g1-2.0*g1*sa, 1.5) + 0.65;
        vec3 sunC = uSunColor*vec3(1.24,0.87,0.47);
        vec3 ambTop = vec3(0.45,0.41,0.55);
        vec3 ambBot = vec3(0.17,0.13,0.21);
        const int N = 56;
        float len = t1 - t0;
        float jit = ign(gl_FragCoord.xy);
        float T = 1.0;
        vec3 col = vec3(0.0);
        float tHit = -1.0;
        float prev = 0.0;
        for(int i=0;i<N;i++){
          float f0 = prev;
          float f1 = pow((float(i)+1.0)/float(N), 1.35);
          prev = f1;
          float seg = (f1-f0)*len;
          float t = t0 + (f0 + (f1-f0)*jit)*len;
          vec3 p = ro + rd*t;
          float d = density(p, t > 16000.0);
          if(d <= 0.002) continue;
          // light march toward the sun
          float sd = 0.0;
          sd += density(p + uSunDir*60.0, true)*90.0;
          sd += density(p + uSunDir*190.0, true)*180.0;
          sd += density(p + uSunDir*460.0, true)*340.0;
          sd += density(p + uSunDir*900.0, true)*420.0;
          float lt = exp(-sd*0.0085) + 0.12*exp(-sd*0.0018);
          float h = (p.y - BASE)/(TOP - BASE);
          // soft shadows of the slabs falling on the cloud tops
          float shade = 1.0;
          for(int k=0;k<10;k++){
            float tt = (uSliceShade[k].y - p.y)/uSunDir.y;
            vec2 hp = p.xz + uSunDir.xz*tt - uSliceShade[k].xz;
            shade = min(shade, mix(0.45, 1.0, smoothstep(760.0, 1150.0, length(hp))));
          }
          vec3 L = sunC*lt*shade*phase*0.52 + mix(ambBot, ambTop, smoothstep(0.1,0.9,h));
          // where the lowest fall plunges in
          vec3 df = p - uFallLand;
          L += vec3(0.35,0.4,0.45)*exp(-dot(df.xz,df.xz)/30000.0)*0.6;
          float sigma = d*0.017;
          float st = exp(-sigma*seg);
          col += T*(1.0-st)*L;
          if(tHit < 0.0) tHit = t;
          T *= st;
          if(T < 0.012){ T = 0.0; break; }
        }
        float alpha = 1.0 - T;
        if(alpha <= 0.0){ outColor = vec4(0.0); return; }
        // aerial perspective toward the horizon
        float fogd = max(tHit, 0.0);
        float fk = 1.0 - exp(-max(fogd-3000.0, 0.0)/30000.0);
        vec3 fdir = normalize(vec3(rd.x, 0.012, rd.z));
        vec3 hz = skyBase(fdir)*vec3(0.99,0.90,0.77);
        col = mix(col, hz*alpha, fk);
        float edge = 1.0 - smoothstep(60000.0, 90000.0, t0);
        outColor = vec4(col*edge, alpha*edge);
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
  });
}
