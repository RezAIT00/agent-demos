import * as THREE from 'three';
import { rng } from '../../engine/util.js';
import { front } from './torso.js';
/** Snow from the frozen lake, drifting out of the open jacket: flat six-armed crystals a few millimetres across. They leave
 *  with the cold air that sinks out of the opening and then fall at their own terminal speed (.6 to 1.1 m/s), turning in the sun. */
export function flurry(W, U, n = 420) {
  const R = rng(7331), A = [], B = [], C = []; const Z = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const t0 = -6.75 + 2.55 * Math.pow(R(), .85), u = .07 + .30 * R(), w = .016 + .048 * Math.sin(Math.min(1, u / .40) * Math.PI); const p = front(u, (R() * 2 - 1) * w); A.push(...p, t0); B.push(R(), R(), R(), R()); Z.set(R.gauss() * .10, R.range(-.02, .16), R.range(.16, .62)); C.push(Z.x, Z.y, Z.z, R.range(.60, 1.10)); }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 1, 3, 2]); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  for (const [k, a] of [['iA', A], ['iB', B], ['iC', C]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = n; const uF = { value: 0 };
  const it = W.add({ geometry: g, shadow: false, mirror: false, material: W.material({ name: 'flake', zip: false, shadow: false, side: 'double', uniforms: { uTor: U.uTor, uWind: U.uWind, uFl: uF }, uniformDecl: 'uniform mat4 uTor; uniform vec4 uWind; uniform float uFl;', attribs: 'in vec4 iA; in vec4 iB; in vec4 iC;', varyings: ['vec2 vQ', 'flat vec4 vR'],
    vert: /* glsl */`mat3 rotA(vec3 a,float w){ float c=cos(w),s=sin(w); vec3 k=a*(1.-c); return mat3(a.x*k.x+c,a.y*k.x+a.z*s,a.z*k.x-a.y*s,a.x*k.y-a.z*s,a.y*k.y+c,a.z*k.y+a.x*s,a.x*k.z+a.y*s,a.y*k.z-a.x*s,a.z*k.z+c); }
void vert(inout vec3 p,inout vec3 n){ vQ=p.xy; vR=iB; float a=uFl-iA.w; mat3 T=mat3(uTor); vec3 P=(uTor*vec4(iA.xyz,1.)).xyz; vec3 O=normalize(T*vec3(0.,0.,1.)),L=normalize(T*vec3(1.,0.,0.)); O=normalize(O-vec3(0.,O.y,0.)); vec3 v0=L*iC.x+vec3(0.,1.,0.)*iC.y+O*iC.z; vec3 vt=L*dot(uWind.xyz,L)*.42+O*.10+vec3(0.,-iC.w,0.); float k=9.81/iC.w; float b=max(a,0.),e=(1.-exp(-k*.45*b))/(k*.45); // drag pulls the first push toward the terminal fall
 vec3 c=P+v0*e+vt*(b-e); float w=5.+4.*iB.y; c+=(L*sin(b*w+iB.x*6.28)+O*cos(b*w*.8+iB.z*6.28))*.011*smoothstep(0.,.3,b); float r=mix(.0011,.0027,iB.w*iB.w); if(a<0.||c.y<62.004) r=0.; mat3 M=rotA(normalize(iB.xyz-.5+1e-3),b*(3.+5.*iB.z)+iB.x*6.28); n=M*vec3(0.,0.,1.); p=c+M*vec3(p.xy*r,0.); }`,
    cut: 'bool cut(vec2 uv){ float r=length(vQ); float a=atan(vQ.y,vQ.x),s=abs(mod(a,1.0471976)-.5235988); vec2 q=r*vec2(cos(s),sin(s)); /* q.x runs between two arms */ float d=r*sin(.5235988-s); float arm=d-.085; float br=1.; for(int i=0;i<2;i++){ float x=.46+.26*float(i)+.1*vR.x; float u=r*cos(.5235988-s)-x; br=min(br,abs(u-d*.577)-.055); if(d>.30-.11*float(i)) br=max(br,.1); } float core=q.x-.24-.10*vR.y; return r>.98||min(arm,min(br,core))>0.; }',
    surf: 'void surf(inout Surf s,vec2 uv){ s.albedo=vec3(.86,.91,.97); s.rough=.22; s.spec=.06; s.trans=vec3(.55,.62,.70); s.sss=vec3(.2); s.coat=.5; s.coatRough=.1; }' }) });
  return { it, update(t) { uF.value = t; it.visible = t > -6.8 && t < -2.6; } };
}
