// A pool of camera-facing HDR glows and soft vapour puffs, refilled every sample.
import * as THREE from 'three';

const VERT = /* glsl */ `
attribute vec3 aPos; attribute vec4 aColor; attribute vec4 aParm;   // size, shape, rotation, push
varying vec2 vQ; varying vec4 vColor; varying vec2 vParm;
void main(){
  vec4 v = viewMatrix * vec4(aPos, 1.0);
  float push = min(aParm.w, max(-v.z - 0.1, 0.0));
  v.xyz *= 1.0 - push / max(length(v.xyz), 1e-4);          // lift off the surface behind it
  float c = cos(aParm.z), s = sin(aParm.z);
  v.xy += mat2(c, s, -s, c) * position.xy * aParm.x;
  gl_Position = projectionMatrix * v;
  vQ = position.xy; vColor = aColor; vParm = vec2(aParm.y, aParm.z);
}`;

const FRAG = /* glsl */ `
varying vec2 vQ; varying vec4 vColor; varying vec2 vParm;
uniform sampler2D tNoise;
void main(){
  float r = length(vQ);
  if (r >= 1.0) discard;
  float a;
  float edge = 1.0 - r*r;
  if (vParm.x < 0.5) {                       // soft glow with a hot core
    a = (exp(-r*r*40.0) + exp(-r*r*7.0)*0.18 + exp(-r*4.0)*0.05) * edge;
  } else if (vParm.x < 1.5) {                // arc / flare star
    float ang = atan(vQ.y, vQ.x);
    float rays = pow(abs(cos(ang*3.0 + 0.3)), 60.0) + 0.5*pow(abs(cos(ang*5.0 - 1.1)), 120.0);
    a = (exp(-r*r*260.0)*3.0 + exp(-r*r*40.0)*0.35 + rays*exp(-r*6.5)*0.5) * edge;
  } else {                                   // vapour puff
    float n = texture2D(tNoise, vQ*0.33 + vec2(vParm.y*0.37, vParm.y*0.11)).r;
    float n2 = texture2D(tNoise, vQ*0.9 + vec2(vParm.y*0.71, 0.3)).r;
    a = smoothstep(0.0, 0.8, edge) * clamp(n*1.7 + n2*0.7 - 0.72, 0.0, 1.0);
  }
  gl_FragColor = vec4(vColor.rgb * a * vColor.a, 1.0);
}`;

export function noiseTexture2D(rand, size = 256) {
  const data = new Uint8Array(size * size);
  const layer = (cells) => {
    const g = new Float32Array(cells * cells).map(() => rand());
    return (x, y) => {
      const fx = (x / size) * cells, fy = (y / size) * cells;
      const ix = Math.floor(fx), iy = Math.floor(fy);
      let u = fx - ix, v = fy - iy;
      u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      const at = (i, j) => g[(j % cells) * cells + (i % cells)];
      return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v;
    };
  };
  const a = layer(5), b = layer(11), c = layer(23), d = layer(47);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) data[y * size + x] = Math.round(255 * (a(x, y) * 0.5 + b(x, y) * 0.27 + c(x, y) * 0.15 + d(x, y) * 0.08));
  const t = new THREE.DataTexture(data, size, size, THREE.RedFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function createGlows(noiseTex, capacity = 2048) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const col = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const prm = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPos', pos);
  g.setAttribute('aColor', col);
  g.setAttribute('aParm', prm);
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: { tNoise: { value: noiseTex } },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 21;
  let n = 0;
  const api = {
    mesh,
    begin() { n = 0; },
    // shape: 0 glow, 1 star, 2 puff
    add(p, r, gr, b, intensity, size, shape = 0, rot = 0, push = 0) {
      if (n >= capacity || intensity <= 0 || size <= 0) return;
      pos.setXYZ(n, p.x, p.y, p.z);
      col.setXYZW(n, r, gr, b, intensity);
      prm.setXYZW(n, size, shape, rot, push);
      n++;
    },
    end() {
      g.instanceCount = n;
      mesh.visible = n > 0;
      pos.needsUpdate = col.needsUpdate = prm.needsUpdate = true;
    },
  };
  return api;
}
