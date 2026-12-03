// Ignition shock ring and the ionised wake the ship leaves behind it.
import * as THREE from 'three';
import { smooth } from '../util.js';
import { IGNITION, shipOffset } from '../timeline.js';

const add = (extra) => ({ blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra });

export function createWake({ rig, noiseTex }) {
  const { engineCenter: EC, engineSpread: ES } = rig;

  // thin expanding disc of gas in the plane of the nozzles
  const ring = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial(add({
      uniforms: { uI: { value: 0 }, tNoise: { value: noiseTex } },
      vertexShader: `varying vec2 q; void main(){ q = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 q; uniform float uI; uniform sampler2D tNoise;
        void main(){ float r = length(q); if (r > 1.0) discard;
          float a = atan(q.y, q.x);
          float n = texture2D(tNoise, vec2(a*1.5915, r*1.7)).r;
          float m = texture2D(tNoise, vec2(a*0.477, 0.31)).r;
          float edge = exp(-pow((r-0.78 + (n-0.5)*0.24 + (m-0.5)*0.12)*8.0, 2.0)) * smoothstep(0.2, 0.85, m) * 0.9;
          float fill = smoothstep(0.25, 0.9, r) * (1.0 - smoothstep(0.9, 1.0, r)) * n * n * 0.5;
          gl_FragColor = vec4(vec3(0.55,0.72,1.0) * (edge*(0.15+n*n*1.4) + fill*0.7) * uI * (1.0 - smoothstep(0.88, 1.0, r)), 1.0); }`,
    }))
  );
  ring.rotation.y = Math.PI / 2;
  ring.renderOrder = 23;
  ring.frustumCulled = false;

  // a camera-facing ribbon from the dock to the stern
  const geo = new THREE.PlaneGeometry(1, 2, 120, 1);
  const wake = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial(add({
      uniforms: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uI: { value: 0 }, uW: { value: 1 }, uTime: { value: 0 }, tNoise: { value: noiseTex } },
      vertexShader: `uniform vec3 uA, uB; uniform float uW; varying vec2 vUv; varying float vX;
        void main(){
          float k = position.x + 0.5;
          vec3 p = mix(uA, uB, k);
          vec3 side = normalize(cross(uB - uA, cameraPosition - p));
          float w = uW * mix(2.6, 0.55, k);
          p += side * position.y * w;
          vUv = vec2(k, position.y); vX = p.x;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `varying vec2 vUv; varying float vX; uniform float uI, uTime; uniform sampler2D tNoise;
        void main(){
          float n = texture2D(tNoise, vec2(vX*0.0021 + uTime*0.03, vUv.y*0.22 + 0.5)).r;
          float n2 = texture2D(tNoise, vec2(vX*0.0067 - uTime*0.05, vUv.y*0.6)).r;
          float across = exp(-vUv.y*vUv.y*5.0) - 0.0067;
          float along = pow(vUv.x, 1.7) * (1.0 - smoothstep(0.985, 1.0, vUv.x));
          vec3 c = mix(vec3(0.30,0.12,0.75), vec3(0.25,0.55,1.0), pow(vUv.x, 3.0));
          gl_FragColor = vec4(c * across * along * smoothstep(0.2, 0.85, n*0.7 + n2*0.5) * uI, 1.0);
        }`,
    }))
  );
  wake.renderOrder = 23;
  wake.frustumCulled = false;

  return {
    objects: [ring, wake],
    update(ts) {
      const age = ts - IGNITION - 0.05;
      ring.visible = age > 0 && age < 1.5;
      if (ring.visible) {
        const r = ES * (1.2 + 9 * (1 - Math.exp(-age * 2.2)));
        ring.position.set(EC.x - ES * 0.4 + shipOffset(ts), EC.y, EC.z);
        ring.scale.set(r, r, 1);
        ring.material.uniforms.uI.value = 0.3 * Math.exp(-age * 3.8) * smooth(0, 0.06, age);
      }
      const off = shipOffset(ts);
      wake.visible = off > 8;
      if (wake.visible) {
        const u = wake.material.uniforms;
        u.uB.value.set(EC.x + off - ES * 0.5, EC.y, EC.z);
        u.uA.value.set(EC.x - ES * 3 + off * 0.12, EC.y, EC.z);
        u.uW.value = ES * 0.9;
        u.uI.value = 0.6 * smooth(8, 400, off);
        u.uTime.value = ts;
      }
    },
  };
}
