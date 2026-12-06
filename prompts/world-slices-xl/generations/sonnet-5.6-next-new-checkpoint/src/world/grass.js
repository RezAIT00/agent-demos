// Blade grass that follows the viewer: a pure function of camera position and time.
import * as THREE from 'three';
import { LIB } from '../render/glsl.js';
import { G, uniforms } from '../render/uniforms.js';
import { rng, TAU } from '../lib/math.js';
import { GRID_SIZE, R_OUTER, HALF_ANGLE } from '../config.js';

const VERT = /* glsl */ `
precision highp float;
uniform float uTime;
uniform float uOffset;
uniform vec3 uViewPos;
uniform sampler2D uHeight;
uniform sampler2D uGrassMask;
uniform vec2 uCamDisc;
uniform float uSpacing;
uniform vec4 uRange;     // fade in start/end, fade out start/end
attribute vec2 aCell;
attribute vec4 aBlade;   // t along blade, side, blade seed, unused
varying vec3 vW;
varying vec3 vN;
varying vec4 vInfo;      // t, biome, hash, root height
float h12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }

void main(){
  vec2 cell = floor(uCamDisc/uSpacing) + aCell;
  float r1 = h12(cell), r2 = h12(cell + 17.3), r3 = h12(cell + 41.7);
  vec2 D = (cell + vec2(r1, r2))*uSpacing;
  float a = floor(atan(D.x, -D.y)/0.78539816339 + 0.5);
  float biome = mod(a, 8.0);
  vec2 dir = vec2(sin(a*0.78539816339), -cos(a*0.78539816339));
  float along = dot(D, dir), across = abs(dot(D, vec2(-dir.y, dir.x)));
  float edge = min(along*${Math.sin(HALF_ANGLE).toFixed(6)} - across*${Math.cos(HALF_ANGLE).toFixed(6)}, ${R_OUTER.toFixed(1)} - length(D));
  vec2 uv = D/${GRID_SIZE.toFixed(1)} + 0.5;
  float amount = textureLod(uGrassMask, uv, 0.0).r;
  float y = textureLod(uHeight, uv, 0.0).r;
  vec3 root = vec3(D.x + dir.x*uOffset, y, D.y + dir.y*uOffset);
  float dist = distance(uViewPos, root);
  float fade = smoothstep(uRange.x, uRange.y, dist)*(1.0 - smoothstep(uRange.z, uRange.w, dist));
  if (r3 > amount*1.15 || fade <= 0.01 || edge < 0.7 || y < -900.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }

  // per-biome stature: height and width of a tuft
  float hs = 0.36, ws = 1.0;
  if (biome == 1.0) { hs = 0.40; }
  else if (biome == 2.0) { hs = 0.22; ws = 1.1; }
  else if (biome == 3.0) { hs = 0.38; ws = 1.5; }
  else if (biome == 4.0) { hs = 0.30; ws = 0.8; }
  else if (biome == 5.0) { hs = 0.24; }
  else if (biome == 6.0) { hs = 0.42; ws = 0.7; }
  else if (biome == 7.0) { hs = 0.66; ws = 0.8; }
  float clump = textureLod(uGrassMask, uv, 3.0).r;
  float tall = hs*(0.55 + 0.9*h12(floor(D/2.6) + 5.0))*(0.7 + 0.6*r1)*(0.65 + 0.35*clump)*mix(0.35, 1.0, min(fade*1.4, 1.0));

  float ang = r2*6.2831853 + aBlade.z*6.2831853;
  vec2 f = vec2(cos(ang), sin(ang)), s = vec2(-f.y, f.x);
  float t = aBlade.x;
  float spread = uSpacing*0.34*fract(aBlade.z*7.31 + r1);
  float lean = (0.22 + 0.55*fract(aBlade.z*3.17 + r3))*tall;
  vec3 p = root;
  p.xz += f*(spread + lean*t*t) + s*aBlade.y*uSpacing*0.045*ws*(1.0 - t*0.85)*(0.8 + uSpacing*0.5);
  p.y += tall*(t - 0.18*t*t)*(0.75 + 0.5*fract(aBlade.z*11.7)) - 0.03;
  float gust = sin(uTime*1.7 - D.x*0.16 - D.y*0.11) + 0.6*sin(uTime*3.1 + D.x*0.41 + aBlade.z*7.0);
  p.xz += vec2(0.82, 0.57)*gust*0.095*t*t*tall*1.6;
  vW = p;
  vN = normalize(vec3(f.x*0.25 + s.x*aBlade.y*0.45, 1.0, f.y*0.25 + s.y*aBlade.y*0.45));
  vInfo = vec4(t, biome, r2 + aBlade.z*0.31, y);
  gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.0);
}
`;

const FRAG = /* glsl */ `
precision highp float;
${LIB}
varying vec3 vW;
varying vec3 vN;
varying vec4 vInfo;
void main(){
  int b = int(vInfo.y + 0.5);
  float t = vInfo.x;
  vec3 root, tip;
  if (b == 0) { root = vec3(0.030, 0.062, 0.008); tip = vec3(0.150, 0.250, 0.040); }
  else if (b == 1) { root = vec3(0.045, 0.075, 0.010); tip = vec3(0.220, 0.270, 0.045); }
  else if (b == 2) { root = vec3(0.042, 0.062, 0.010); tip = vec3(0.230, 0.230, 0.055); }
  else if (b == 3) { root = vec3(0.016, 0.060, 0.007); tip = vec3(0.095, 0.240, 0.028); }
  else if (b == 4) { root = vec3(0.085, 0.085, 0.030); tip = vec3(0.360, 0.310, 0.130); }
  else if (b == 5) { root = vec3(0.032, 0.070, 0.008); tip = vec3(0.160, 0.280, 0.040); }
  else if (b == 6) { root = vec3(0.150, 0.095, 0.028); tip = vec3(0.560, 0.390, 0.130); }
  else { root = vec3(0.150, 0.092, 0.016); tip = vec3(0.640, 0.430, 0.100); }
  float patch_ = nz(vW.xz*0.017);
  tip = mix(tip, tip.grb*vec3(1.35, 0.95, 0.8), smoothstep(0.55, 0.75, patch_)*0.5);
  vec3 alb = mix(root, tip, smoothstep(0.05, 0.95, t))*(0.78 + 0.44*fract(vInfo.z*5.7));
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  // sample shadows at the root so blades do not self-shimmer
  float sh = sunShadow(vec3(vW.x, vInfo.w + 0.16, vW.z), vec3(0.0, 1.0, 0.0));
  float ao = 0.42 + 0.58*t;
  float wrap = max((dot(N, uSunDir) + 0.5)/1.5, 0.0);
  vec3 col = alb*uSunColor*wrap*sh*ao;
  col += alb*skyIrradiance(N)*ao;
  float back = pow(saturate1(dot(-V, uSunDir)), 5.0);
  col += alb*uSunColor*vec3(1.1, 1.0, 0.6)*back*0.9*sh*t;
  col += alb*lampLight(vW, N);
  gl_FragColor = vec4(applyFog(col, vW), 1.0);
}
`;

function ring(spacing, radius, blades, segs, range, seed) {
  const r = rng(seed);
  const pos = [], blade = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const s = r();
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      for (const side of [-1, 1]) { pos.push(0, 0, 0); blade.push(t, side, s, 0); }
    }
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const n = Math.ceil(radius / spacing);
  const cells = [];
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const d = Math.hypot(i, j) * spacing;
      if (d > radius + spacing || d < range[0] - spacing * 2) continue;
      cells.push([i, j, d]);
    }
  }
  cells.sort((a, b) => a[2] - b[2]);
  const data = new Float32Array(cells.length * 2);
  cells.forEach((c, i) => { data[i * 2] = c[0]; data[i * 2 + 1] = c[1]; });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 4));
  g.setAttribute('aCell', new THREE.InstancedBufferAttribute(data, 2));
  g.setIndex(idx);
  g.instanceCount = cells.length;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
    uniforms: uniforms({ uCamDisc: { value: new THREE.Vector2() }, uSpacing: { value: spacing }, uRange: { value: new THREE.Vector4(...range) } }, true, ['uHeight', 'uGrassMask']),
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 5;
  mesh.userData.maxRange = range[3];
  return mesh;
}

export function createGrass(world) {
  const rings = [
    ring(0.34, 34, 7, 3, [-2, -1, 24, 33], 1),
    ring(0.9, 95, 6, 2, [24, 33, 70, 92], 2),
    ring(2.3, 250, 6, 1, [70, 92, 170, 245], 3),
  ];
  for (const m of rings) world.scene.add(m);
  world.updaters.push((t, camera) => {
    const L = world.locate(camera.position);
    const gd = world.groundDistance(camera.position);
    for (const m of rings) {
      m.visible = gd < m.userData.maxRange;
      m.material.uniforms.uCamDisc.value.set(L.X, L.Z);
    }
  });
}
