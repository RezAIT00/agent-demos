// Space backdrop (baked cube map + star points + sun disc) and the reflection environment.
import * as THREE from 'three';
import { rng } from './util.js';

const NOISE = /* glsl */ `
float h31(vec3 p){ p = fract(p*0.3183099 + vec3(0.1,0.2,0.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<6;i++){ s+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return s; }
`;

const GALAXY_N = new THREE.Vector3(0.42, 0.78, 0.46).normalize();

function bakeSky(renderer) {
  const rt = new THREE.WebGLCubeRenderTarget(1536, { type: THREE.HalfFloatType, generateMipmaps: false });
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { gn: { value: GALAXY_N } },
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 d; uniform vec3 gn;
      ${NOISE}
      void main(){
        vec3 n = normalize(d);
        float lat = dot(n, gn);
        float band = exp(-lat*lat*16.0);
        float wide = exp(-lat*lat*3.0);
        float cl = fbm(n*4.0 + fbm(n*7.0)*1.6);
        float fine = fbm(n*23.0);
        float lanes = smoothstep(0.42, 0.72, fbm(n*8.5 + vec3(4.0)) + (fine-0.5)*0.35);
        float core = pow(max(dot(n, normalize(vec3(-0.6,0.05,-0.8))),0.0), 5.0);
        vec3 col = vec3(0.0016, 0.0021, 0.0042);
        vec3 milk = mix(vec3(0.020,0.027,0.050), vec3(0.075,0.052,0.040), core);
        col += milk * band * pow(cl,2.2) * 2.6 * (1.0 - lanes*0.8);
        col += vec3(0.006,0.006,0.012) * wide * cl;
        float dust = pow(vnoise(n*620.0), 14.0) * band * (1.0-lanes*0.7);
        col += vec3(0.5,0.55,0.7) * dust * 0.35;
        col += vec3(0.010,0.003,0.014) * pow(fbm(n*2.2+vec3(8.0)),4.0) * 3.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), mat));
  const cam = new THREE.CubeCamera(0.1, 100, rt);
  cam.update(renderer, scene);
  mat.dispose();
  return rt.texture;
}

function makeStars(rand) {
  const N = 11000;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const t1 = new THREE.Vector3(1, 0, 0).cross(GALAXY_N).normalize();
  const t2 = GALAXY_N.clone().cross(t1);
  const p = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    if (rand() < 0.45) {
      const a = rand() * Math.PI * 2;
      const l = (rand() + rand() + rand() - 1.5) * 0.28;
      p.set(0, 0, 0).addScaledVector(t1, Math.cos(a)).addScaledVector(t2, Math.sin(a)).addScaledVector(GALAXY_N, l).normalize();
    } else {
      const z = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      p.set(r * Math.cos(a), z, r * Math.sin(a));
    }
    pos.set([p.x * 50, p.y * 50, p.z * 50], i * 3);
    const m = Math.pow(rand(), 7); // few bright, many faint
    const temp = rand();
    const c = temp < 0.2 ? [1.0, 0.78, 0.55] : temp < 0.45 ? [1.0, 0.93, 0.82] : temp < 0.75 ? [0.92, 0.95, 1.0] : [0.7, 0.8, 1.0];
    const b = 0.05 + m * 2.4 + rand() * 0.09;
    col.set([c[0] * b, c[1] * b, c[2] * b], i * 3);
    size[i] = 1.15 + m * 2.0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { gain: { value: 1 }, px: { value: 1 } },
    vertexShader: `attribute vec3 aColor; attribute float aSize; varying vec3 c; uniform float px;
      void main(){ c=aColor; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_PointSize = aSize*px + 0.6; }`,
    fragmentShader: `varying vec3 c; uniform float gain;
      void main(){ vec2 q = gl_PointCoord*2.0-1.0; float a = exp(-dot(q,q)*3.2); gl_FragColor = vec4(c*a*gain, 1.0); }`,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = 1;
  return pts;
}

function makeSunDisc(sunDir) {
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    uniforms: { dir: { value: sunDir }, gain: { value: 1 } },
    vertexShader: `uniform vec3 dir; varying vec2 q;
      void main(){ vec3 c = mat3(viewMatrix) * (dir*50.0); q = position.xy;
        gl_Position = projectionMatrix * vec4(c + vec3(position.xy*7.0, 0.0), 1.0); }`,
    fragmentShader: /* glsl */ `varying vec2 q; uniform float gain;
      void main(){
        float r = length(q)*7.0/50.0;           // angle from sun centre, radians
        float R = 0.0105;
        float disc = 1.0 - smoothstep(R*0.9, R*1.08, r);
        float limb = 1.0 - 0.45*pow(clamp(r/R,0.0,1.0), 3.0);
        vec3 col = vec3(1.0,0.93,0.82)*disc*limb*38.0;
        col += vec3(1.0,0.66,0.36) * (exp(-max(r-R,0.0)*150.0)*2.2 + exp(-r*38.0)*0.28) * (1.0-disc);
        col *= 1.0 - smoothstep(0.1, 0.14, r);
        gl_FragColor = vec4(col*gain, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}

export function createSky(renderer, sunDir, seed) {
  const scene = new THREE.Scene();
  const cube = bakeSky(renderer);
  scene.background = cube;
  const stars = makeStars(rng(seed * 31 + 5));
  const sun = makeSunDisc(sunDir);
  scene.add(stars, sun);
  const camera = new THREE.PerspectiveCamera(40, 1, 1, 200);
  return {
    scene,
    camera,
    stars,
    sun,
    // Draw into the current target; the caller has cleared it.
    render(mainCamera, starGain) {
      camera.quaternion.copy(mainCamera.quaternion);
      camera.projectionMatrix.copy(mainCamera.projectionMatrix);
      camera.projectionMatrixInverse.copy(mainCamera.projectionMatrixInverse);
      camera.position.set(0, 0, 0);
      camera.updateMatrixWorld(true);
      stars.material.uniforms.gain.value = starGain;
      renderer.render(scene, camera);
    },
  };
}

// Image based lighting: what a metal hull sees in this yard.
export function createEnvironment(renderer, sunDir) {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { sunDir: { value: sunDir } },
    vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 d; uniform vec3 sunDir;
      ${NOISE}
      float panel(vec3 n, vec3 c, float k){ return pow(max(dot(n, normalize(c)),0.0), k); }
      void main(){
        vec3 n = normalize(d);
        vec3 col = vec3(0.010,0.013,0.022);
        // planet below: ocean blue, clouds, warm terminator toward the sun
        float hz = -0.16;
        float below = smoothstep(hz+0.03, hz-0.05, n.y);
        float toSun = max(dot(normalize(vec3(n.x,0.0,n.z)), normalize(vec3(sunDir.x,0.0,sunDir.z))), 0.0);
        vec3 ground = mix(vec3(0.030,0.075,0.155), vec3(0.20,0.20,0.22), smoothstep(0.45,0.75,fbm(n*5.0)));
        ground += vec3(0.28,0.11,0.035) * pow(toSun, 4.0) * smoothstep(-0.6, hz, n.y);
        col = mix(col, ground, below);
        float limb = exp(-abs(n.y - hz)*38.0);
        col += mix(vec3(0.05,0.18,0.5), vec3(2.2,0.85,0.25), pow(toSun,6.0)) * limb;
        col += vec3(1.0,0.72,0.45) * (panel(n, sunDir, 900.0)*26.0 + panel(n, sunDir, 25.0)*0.5);
        // yard floodlight banks
        col += vec3(1.0,0.82,0.58) * panel(n, vec3(0.35,0.55,0.75), 90.0) * 3.2;
        col += vec3(0.55,0.72,1.0) * panel(n, vec3(-0.85,0.25,0.35), 60.0) * 1.7;
        col += vec3(1.0,0.9,0.8) * panel(n, vec3(0.1,0.98,-0.1), 40.0) * 0.9;
        col += vec3(0.8,0.9,1.0) * panel(n, vec3(0.8,0.2,0.5), 200.0) * 2.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 48), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.015, 0.1, 100);
  pmrem.dispose();
  mat.dispose();
  return rt.texture;
}
