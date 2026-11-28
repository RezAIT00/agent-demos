// WP-E: PMREM environment for ship metals/glass (procedural space "studio": dim nebula, soft key, cool overhead softbox, rim strips, planet bounce).
import * as THREE from 'three';

let ENV = null;
export const ENV_SUN = new THREE.Vector3(0.55, 0.62, 0.56).normalize(); // key direction baked into the env (rotate envMapRotation to align with the real sun)

export function getShipEnvironment() { return ENV; }

export function makeShipEnvironment(renderer) {
  if (ENV) return ENV;
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: { uSun: { value: ENV_SUN.clone() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec3 vD; uniform vec3 uSun;
      float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = vec3(0.03, 0.038, 0.055) * (0.55 + 0.45 * smoothstep(-0.8, 0.9, d.y));
        // gradient: cool above, warm bounce below
        c += vec3(0.02, 0.035, 0.07) * smoothstep(-0.2, 1.0, d.y);
        c += vec3(0.20, 0.13, 0.09) * 0.5 * smoothstep(0.1, -1.0, d.y);
        // planet below (blue-white bounce)
        c += vec3(0.30, 0.52, 0.95) * 0.55 * smoothstep(-0.35, -0.95, d.y);
        // nebula lobes
        float n = vn(d * 2.2) * 0.6 + vn(d * 5.1) * 0.4;
        c += vec3(0.55, 0.12, 0.7) * pow(max(dot(d, normalize(vec3(-0.8, 0.25, -0.5))), 0.0), 3.0) * (0.35 + n * 0.9);
        c += vec3(0.05, 0.38, 0.7) * pow(max(dot(d, normalize(vec3(0.2, -0.1, 0.95))), 0.0), 3.0) * (0.35 + n * 0.9);
        // sun key (soft blob + hot core)
        float sd = max(dot(d, uSun), 0.0);
        c += vec3(1.0, 0.93, 0.8) * (pow(sd, 6.0) * 1.6 + pow(sd, 90.0) * 22.0 + pow(sd, 1400.0) * 160.0);
        // cool overhead softbox
        c += vec3(0.7, 0.85, 1.0) * 2.2 * smoothstep(0.86, 0.96, d.y) * (1.0 - smoothstep(0.995, 1.0, d.y));
        // long rim strips (give hulls defined sheen lines)
        float strip1 = smoothstep(0.035, 0.0, abs(d.y - 0.18)) * smoothstep(0.2, 0.5, d.x * 0.8 - d.z * 0.6);
        float strip2 = smoothstep(0.03, 0.0, abs(d.y + 0.08)) * smoothstep(0.1, 0.6, -d.x * 0.9 + d.z * 0.4);
        c += vec3(0.25, 0.8, 1.0) * 5.0 * strip1 + vec3(1.0, 0.5, 0.2) * 3.0 * strip2;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 64, 32), mat));
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.012, 0.1, 100);
  pm.dispose();
  mat.dispose(); scene.children[0].geometry.dispose();
  ENV = rt.texture;
  return ENV;
}
