// Analytic spark particles: position is a closed form of (t - birth), drawn as velocity streaks.
import * as THREE from 'three';

const VERT = /* glsl */ `
attribute vec3 aO, aV, aN;
attribute vec4 aData;            // birth, life, width (m), brightness
uniform float uTime, uShutter, uFocus, uAperture, uDrag;
uniform vec2 uRes;
varying vec2 vUv; varying float vLen, vW; varying vec3 vCol;

vec3 posAt(float age){
  vec3 p = aO + aV * (1.0 - exp(-uDrag*age)) / uDrag;
  float c = fract(aData.x*913.17 + aData.y*71.3) - 0.5;
  p += cross(aV, aN) * c * age * age * 0.9;   // spin and outgassing bend each track
  float h = dot(p - aO, aN);
  if (h < 0.0) p -= aN * h * 1.5;          // glance off the hull
  return p;
}
void main(){
  float age = uTime - aData.x;
  vUv = vec2(0.0); vLen = 0.0; vW = 1.0; vCol = vec3(0.0);
  if (age < 0.0 || age > aData.y) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  vec3 head = posAt(age), tail = posAt(max(age - uShutter, 0.0));
  vec4 vh = viewMatrix * vec4(head,1.0), vt = viewMatrix * vec4(tail,1.0);
  if (vh.z > -0.08 || vt.z > -0.08) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
  vec4 ch = projectionMatrix * vh, ct = projectionMatrix * vt;
  vec2 half_ = uRes * 0.5;
  vec2 sh = ch.xy / ch.w * half_, st = ct.xy / ct.w * half_;
  vec2 d = sh - st; float len = length(d);
  vec2 dir = len > 1e-3 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float px = projectionMatrix[1][1] * half_.y;
  float depth = -vh.z;
  float wpx = aData.z * px / depth;
  float coc = uAperture * px * abs(1.0/depth - 1.0/uFocus);
  float w = clamp(wpx, 1.15, 28.0);
  float wb = w + min(coc * 0.3, 40.0);
  float cover = clamp(wpx / 1.15, 0.2, 1.0) * pow(w / wb, 1.3);
  vec2 p = mix(st - dir*wb, sh + dir*wb, position.x) + nrm * position.y * wb;
  vec4 c = mix(ct, ch, position.x);
  gl_Position = vec4(p / half_ * c.w, c.z, c.w);
  vUv = vec2(position.x, position.y); vLen = len; vW = wb;
  float k = age / aData.y;
  vec3 hot = vec3(1.0, 0.86, 0.62), mid = vec3(1.0, 0.43, 0.08), low = vec3(0.55, 0.07, 0.01);
  vec3 col = k < 0.25 ? mix(hot, mid, k/0.25) : mix(mid, low, (k-0.25)/0.75);
  float I = mix(9.0, 1.2, smoothstep(0.0, 0.8, k)) * aData.w;
  vCol = col * I * cover * (1.0 - smoothstep(0.75, 1.0, k));
}`;

const FRAG = /* glsl */ `
varying vec2 vUv; varying float vLen, vW; varying vec3 vCol;
void main(){
  float u = vUv.x * (vLen + 2.0*vW) - vW;
  float ex = max(-u, 0.0) + max(u - vLen, 0.0);
  float d = length(vec2(ex, vUv.y * vW)) / vW;
  float a = exp(-d*d*3.6) - 0.027;
  if (a <= 0.0) discard;
  float taper = mix(0.15, 1.0, clamp((u + vW) / (vLen + 2.0*vW), 0.0, 1.0));
  float energy = 1.0 / (1.0 + vLen / (vW * 14.0));
  gl_FragColor = vec4(vCol * a * taper * energy, 1.0);
}`;

export function createSparks(list, { drag = 0.9 } = {}) {
  const n = list.length;
  const O = new Float32Array(n * 3), V = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 4);
  list.forEach((s, i) => {
    O.set([s.o.x, s.o.y, s.o.z], i * 3);
    V.set([s.v.x, s.v.y, s.v.z], i * 3);
    N.set([s.n.x, s.n.y, s.n.z], i * 3);
    D.set([s.birth, s.life, s.width, s.bright], i * 4);
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 3));
  g.setAttribute('aV', new THREE.InstancedBufferAttribute(V, 3));
  g.setAttribute('aN', new THREE.InstancedBufferAttribute(N, 3));
  g.setAttribute('aData', new THREE.InstancedBufferAttribute(D, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: { value: 0 }, uShutter: { value: 1 / 100 }, uRes: { value: new THREE.Vector2(1080, 1350) },
      uFocus: { value: 10 }, uAperture: { value: 0 }, uDrag: { value: drag },
    },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 22;
  mesh.visible = n > 0;
  return mesh;
}

// Random unit vector inside a cone of half-angle `spread` around axis.
export function coneDir(rand, axis, spread) {
  const cz = 1 - rand() * (1 - Math.cos(spread));
  const sz = Math.sqrt(Math.max(0, 1 - cz * cz));
  const a = rand() * Math.PI * 2;
  const t = new THREE.Vector3(0, 1, 0).cross(axis);
  if (t.lengthSq() < 1e-4) t.set(1, 0, 0);
  t.normalize();
  const b = axis.clone().cross(t);
  return axis.clone().multiplyScalar(cz).addScaledVector(t, Math.cos(a) * sz).addScaledVector(b, Math.sin(a) * sz);
}
