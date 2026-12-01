// Full-frame effect passes on the composited 2D frame.
const DIR = /* glsl */`
uniform vec2 uDir; uniform float uN;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c = vec3(0.0);
  const int N = 40;
  for(int i=0;i<N;i++){ float k = (float(i)+0.5)/float(N) - 0.5; c += texture(t, clamp(uv + uDir*k/uRes, vec2(0.0005), vec2(0.9995))).rgb; }
  outColor = vec4(c/float(N), 1.0);
}`;
const ZOOM = /* glsl */`
uniform vec2 uCenter; uniform float uAmount, uScale; uniform vec3 uTint; uniform float uTintAmt;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec2 ctr = vec2(uCenter.x/uRes.x, 1.0 - uCenter.y/uRes.y);
  vec3 c = vec3(0.0);
  const int N = 40;
  for(int i=0;i<N;i++){ float k = (float(i)+0.5)/float(N) - 0.5; float s = uScale*(1.0 + uAmount*k);
    c += texture(t, clamp(ctr + (uv-ctr)/s, vec2(0.0005), vec2(0.9995))).rgb; }
  outColor = vec4(mix(c/float(N), uTint, uTintAmt), 1.0);
}`;
const GAUSS = /* glsl */`
uniform float uR;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c = vec3(0.0); float w = 0.0;
  for(int i=0;i<48;i++){ float a = float(i)*2.39996; float r = sqrt((float(i)+0.5)/48.0);
    vec2 o = vec2(cos(a), sin(a))*r*uR/uRes; float k = exp(-r*r*2.0); c += texture(t, clamp(uv+o, vec2(0.0005), vec2(0.9995))).rgb*k; w += k; }
  outColor = vec4(c/w, 1.0);
}`;
import * as THREE from 'three';

export function dirBlur(E, g, dx, dy) {
  E.fxPass(g, E.stage, DIR, { uDir: new THREE.Vector2(dx, -dy), uN: 40 }, 'dir');
}
export function zoomBlur(E, g, cx, cy, amount, scale = 1, tint = [1, 1, 1], tintAmt = 0) {
  E.fxPass(g, E.stage, ZOOM, { uCenter: new THREE.Vector2(cx, cy), uAmount: amount, uScale: scale, uTint: new THREE.Vector3(...tint), uTintAmt: tintAmt }, 'zoom');
}
export function blur(E, g, r) {
  E.fxPass(g, E.stage, GAUSS, { uR: r }, 'gauss');
}
