// ---- env.js : procedural dark studio, prefiltered with PMREM ------------------
import * as THREE from 'three';
import { DEG } from './math.js';

const dir = (az, el) => new THREE.Vector3(Math.cos(el * DEG) * Math.cos(az * DEG), Math.cos(el * DEG) * Math.sin(az * DEG), Math.sin(el * DEG));

// rectangular sources: azimuth, elevation, half width, half height (deg),
// intensity, colour, edge softness (fraction), roll (deg)
export const SOURCES = [
  { name: 'key softbox', az: 122, el: 50, hw: 27, hh: 18, I: 2.3, c: [1.0, 0.965, 0.92], soft: 0.75, roll: 8 },
  { name: 'hard strip right', az: -18, el: 30, hw: 2.4, hh: 34, I: 9.0, c: [1.0, 0.98, 0.96], soft: 0.25, roll: -14 },
  { name: 'top strip', az: 62, el: 66, hw: 38, hh: 2.1, I: 5.5, c: [0.95, 0.97, 1.0], soft: 0.3, roll: 4 },
  { name: 'warm panel', az: -112, el: 15, hw: 22, hh: 8, I: 1.9, c: [1.0, 0.64, 0.34], soft: 0.6, roll: 0 },
  { name: 'cool fill', az: 204, el: 28, hw: 15, hh: 22, I: 0.75, c: [0.74, 0.84, 1.0], soft: 0.7, roll: 0 },
  { name: 'hard strip back', az: 258, el: 46, hw: 1.8, hh: 22, I: 6.5, c: [1.0, 0.98, 0.95], soft: 0.25, roll: 28 },
  { name: 'low rim', az: 70, el: 9, hw: 30, hh: 2.4, I: 3.0, c: [1.0, 0.9, 0.78], soft: 0.4, roll: 0 },
];
export const KEY_ENV_DIR = dir(SOURCES[0].az, SOURCES[0].el);

function studioMaterial() {
  const centres = [], rights = [], ups = [], ext = [], cols = [];
  for (const s of SOURCES) {
    const c = dir(s.az, s.el);
    let r = new THREE.Vector3(0, 0, 1).cross(c).normalize();
    let u = new THREE.Vector3().crossVectors(c, r).normalize();
    r = r.clone().applyAxisAngle(c, s.roll * DEG); u = u.clone().applyAxisAngle(c, s.roll * DEG);
    centres.push(c); rights.push(r); ups.push(u);
    ext.push(new THREE.Vector3(Math.tan(s.hw * DEG), Math.tan(s.hh * DEG), s.soft));
    cols.push(new THREE.Vector3(...s.c).multiplyScalar(s.I));
  }
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { c: { value: centres }, r: { value: rights }, u: { value: ups }, e: { value: ext }, col: { value: cols } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      #define NS ${SOURCES.length}
      uniform vec3 c[NS], r[NS], u[NS], e[NS], col[NS];
      varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        // dark studio: faint ceiling gradient, near black floor
        float z = d.z;
        vec3 base = z > 0.0 ? mix(vec3(0.052,0.054,0.060), vec3(0.125,0.125,0.132), smoothstep(0.0, 1.0, z))
                            : mix(vec3(0.040,0.036,0.032), vec3(0.012,0.010,0.009), smoothstep(0.0, 0.7, -z));
        // broad overhead scrim and soft horizon sweep
        base += vec3(0.22) * pow(max(z, 0.0), 6.0);
        base += vec3(0.030,0.028,0.027) * exp(-abs(z - 0.04) * 9.0);
        // a few black flags give polished steel something dark to reflect
        float az = atan(d.y, d.x);
        base *= 1.0 - 0.75 * smoothstep(0.80, 0.98, cos(az - 0.95)) * smoothstep(0.1, 0.35, z) * (1.0 - smoothstep(0.55, 0.75, z));
        base *= 1.0 - 0.80 * smoothstep(0.86, 0.99, cos(az + 2.7)) * smoothstep(0.15, 0.4, z) * (1.0 - smoothstep(0.6, 0.9, z));
        // ring of diffusers and gaps around the set: what polished bevels see
        float band = smoothstep(0.02, 0.16, z) * (1.0 - smoothstep(0.42, 0.66, z));
        float seg = pow(max(0.0, cos(5.0 * az + 0.9)), 6.0) * 0.9 + pow(max(0.0, cos(3.0 * az - 2.0)), 12.0) * 1.6
                  + pow(max(0.0, cos(11.0 * az + 0.3)), 18.0) * 0.7;
        base += vec3(0.95, 0.93, 0.90) * seg * band;
        // high reflector cards, so that upward bevels flash too
        float hi = smoothstep(0.62, 0.72, z) * (1.0 - smoothstep(0.80, 0.90, z));
        base += vec3(0.9, 0.92, 0.95) * hi * pow(max(0.0, cos(4.0 * az - 0.5)), 8.0) * 0.9;
        // bounce from the bench just below the horizon keeps side walls alive
        base += vec3(0.20,0.17,0.14) * smoothstep(-0.62, -0.12, z) * (1.0 - smoothstep(-0.06, 0.02, z)) * (0.55 + 0.45 * cos(2.0 * az + 0.4));
        vec3 acc = base;
        for (int i = 0; i < NS; i++) {
          float k = dot(d, c[i]);
          if (k <= 0.05) continue;
          float x = dot(d, r[i]) / k, y = dot(d, u[i]) / k;
          float s = e[i].z;
          float wx = 1.0 - smoothstep(e[i].x * (1.0 - s), e[i].x * (1.0 + s), abs(x));
          float wy = 1.0 - smoothstep(e[i].y * (1.0 - s), e[i].y * (1.0 + s), abs(y));
          float hot = 1.0 - 0.35 * clamp((x*x)/(e[i].x*e[i].x) * 0.5 + (y*y)/(e[i].y*e[i].y) * 0.5, 0.0, 1.0);
          acc += col[i] * wx * wy * hot;
        }
        gl_FragColor = vec4(acc, 1.0);
      }`,
  });
}

export function makeEnvironment(renderer) {
  const scene = new THREE.Scene();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(10, 64, 48), studioMaterial());
  scene.add(sphere);
  const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: false });
  const cam = new THREE.CubeCamera(0.1, 100, cubeRT);
  cam.update(renderer, scene);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromCubemap(cubeRT.texture);
  pmrem.dispose(); cubeRT.dispose();
  const h = rt.height;
  const maxMip = Math.log2(h) - 2;
  return {
    texture: rt.texture,
    defines: {
      ENVMAP_TYPE_CUBE_UV: '',
      CUBEUV_TEXEL_WIDTH: (1 / (3 * Math.max(Math.pow(2, maxMip), 112))).toFixed(10),
      CUBEUV_TEXEL_HEIGHT: (1 / h).toFixed(10),
      CUBEUV_MAX_MIP: maxMip.toFixed(1),
    },
  };
}
