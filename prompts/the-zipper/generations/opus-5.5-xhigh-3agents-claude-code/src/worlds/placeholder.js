import * as THREE from 'three';
import { Zip } from '../zip/zip.js';
import { rng, Inst, instanced, rbox, smooth } from '../engine/util.js';
// A plain but complete world: sky, air, a sheet with a working zipper, a few blocks that ride on the sheet.
export function placeholder(E, c) {
  const W = E.world({ id: c.id, name: c.name, near: c.near || .05, far: c.far || 3000, shadowDepth: c.far * .3, shadowR: c.shadowR, visR: c.visR, ao: { radius: c.ao || 1, strength: 1 },
    sun: { dir: c.sun || [.5, .6, .3], color: c.sunCol || [8, 7, 6], size: .012 },
    sky: `vec3 sky(vec3 d){ float h=sat(d.y*.5+.5); vec3 c=mix(vec3(${c.hor}),vec3(${c.zen}),smoothstep(.48,1.,h)); c=mix(vec3(${c.gnd}),c,smoothstep(-.06,.02,d.y)); float s=max(dot(d,uSunDir),0.); return c+uSunCol*(pow(s,600.)*3.+pow(s,8.)*.04); }`,
    air: `void air(vec3 ro,vec3 rd,float d,out vec3 T,out vec3 I){ float od=airOD(ro,rd,d,0.,${(c.H || 60).toFixed(1)})*${(c.fog || .002).toFixed(6)}; T=exp(-od*vec3(.8,1.,1.2)); I=sky(normalize(vec3(rd.x,max(rd.y,.02),rd.z)))*(1.-T)*.9; }` });
  W.glow = c.glow || [1, 1, 1];
  const z = new Zip(E, W, { name: c.name, ...c.zip });
  z.build({ sheet: `s.albedo=vec3(${c.col})*(.75+.35*fbm2(uv*${(8 / c.zip.V).toFixed(4)},4)); s.rough=.8;`, lining: `s.albedo=vec3(.7,.5,.25); s.rough=.45; s.sheen=vec3(.2);`, tooth: `s.albedo=vec3(${c.metal || '.8,.6,.3'}); s.metal=${c.isMetal === false ? '0.' : '1.'}; s.rough=.3;`, ...(c.build || {}) });
  if (c.ground) { const g = new THREE.PlaneGeometry(c.far * 1.6, c.far * 1.6, 1, 1); g.rotateX(-Math.PI / 2); W.add({ geometry: g, shadow: false, material: W.material({ name: 'ground', shadow: false, cut: `bool cut(vec2 uv){ return ${c.ground}; }`, surf: `void surf(inout Surf s,vec2 uv){ s.albedo=vec3(${c.col})*(.75+.35*fbm2(s.pos.xz*${(8 / c.zip.V).toFixed(4)},4)); s.rough=.8; }` }) }); }
  if (c.blocks) { const r = rng(c.id + 3), I = new Inst(); for (let i = 0; i < c.blocks.n; i++) { const b = c.blocks.at(r, i); I.addTRS(new THREE.Vector3(...b.p), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(...b.s), { iA: [b.uv[0], b.uv[1], r(), r()] }); } W.add({ geometry: instanced(rbox(1, 1, 1, .06), I), material: W.material({ name: 'blocks', instanced: true, attribs: 'in vec4 iA;', varyings: ['vec3 vC'], vert: 'void vert(inout vec3 p,inout vec3 n){ p=instP(p); n=instN(n); zipWarp(p,n,iA.xy); vC=hsv(iA.z,.6,.7); }', surf: 'void surf(inout Surf s,vec2 uv){ s.albedo=vC; }' }) }); }
  W.portal = t => { const st = z.strips(8, (u, s) => Math.min(c.zip.V * .5, (s - u) * .3)); return st.length ? { strips: st, color: c.through || [2, 2, 2], near: c.zip.V * .05, far: c.far * .5, offset: c.zip.V * .02 } : null; };
  W.cam = c.cam; W.cam6 = c.cam6; W.zipTime = c.zipTime; W.bake = () => z.bake(); W.buildEnv();
  return W;
}
export const ramp = (t0, t1, L) => t => L * smooth(t0, t1, t);
