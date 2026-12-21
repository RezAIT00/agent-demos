import * as THREE from 'three';
import { Zip } from '../zip/zip.js';
import { CROSS } from '../film/ifaces.js';
import { curve, smooth, clamp } from '../engine/util.js';
import { Caustics, GL_WATER, GL_GLOW, GLOW_LIGHT, SOFT, OCEAN_SKY, OCEAN_ENV, OCEAN_AIR, OCEAN_VOL, surfaceMat } from './ocean/water.js';
import { buildReef, bakeSandRipples, GL_SAND } from './ocean/reef.js';
import { floorH, surfH, SV, U0, SL } from './ocean/terrain.js';
import { buildFish } from './ocean/fish.js';
import { buildBeasts } from './ocean/beasts.js';
import { Octopus } from './ocean/octopus.js';
import { buildMotes } from './ocean/motes.js';
import { liteZip } from './ocean/kit.js';
import { cameraTime, throughOpening, gapUniforms, GAP_GLSL, GAP_BOUNDS } from './ocean/gap.js';

// The slider's travel (metres along the zipper) with the octopus's heaves on top: a pull and a glide, about 1.4 a second.
const base = curve([[5.2, 0], [6.0, 2.2], [7.2, 6.4], [8.6, 13.4], [9.8, 21], [10.6, 27], [11.6, 34], [12.6, 39]]);
export const sOf = t => { if (t <= 5.2) return 0; const a = .30 * smooth(5.4, 6.4, t) * (1 - smooth(11.6, 12.5, t)); return Math.max(0, base(t) - a * Math.sin((t - 5.2) * 1.45 * 2 * Math.PI) / 2); };

export async function create(E) { const HQ = E.film;
  const W = E.world({ id: 1, name: 'ocean', near: .05, far: 160, shadowDepth: 40, ao: { radius: .35, strength: 1.25, max: .10 }, sun: { dir: [.38, .80, .34], color: [13.5, 12.2, 9.6], size: .02 },
    uniforms: { tSrp: { value: bakeSandRipples(E) }, uCaus: { value: E.black }, uTf: { value: 0 }, uOpen: { value: new THREE.Vector3(0, 0, 0) } }, common: GL_WATER + GL_GLOW, sky: OCEAN_SKY, envSky: OCEAN_ENV, air: OCEAN_AIR, light: GLOW_LIGHT,
    portalPattern: `vec3 portalPattern(vec3 p,vec3 n){ float a=causRaw(p.xz*.6+p.y*.3+uTime*.05,11.,1.); return vec3(.45+.6*a); }` });
  W.glow = [.35, 1.9, 2.4]; W.holeGlow = [1.5, .52, .16]; const caus = new Caustics(E); W.U.uCaus.value = caus.rt.texture;
  let octo = null; const z = new Zip(E, W, { pull: t => z.pullHang(octo ? octo.lift(t) : .3, 0), name: 'ocean', L: SL, V: SV, flip: true, NU: 200, NV: 48, RU: 1400, RV: 160, rest: (u, v) => [v, floorH(v, U0 - u), U0 - u], s: sOf, t0: 5, t1: 12.6, tooth: { reach: .15, engage: .064, h: .115, pitch: .125, gap: 0, res: HQ ? 1 : .55 }, slider: { len: .86, wedge: .25, pull: .62 }, sim: { g: [0, -8.2, 0], drag: .045 } });
  z.build({ uniforms: {}, common: GL_SAND, ...(HQ ? { topOpts: { shSoft: SOFT } } : {}), cols: HQ ? 150 : 72, rows: HQ ? 1400 : 560, fibres: HQ ? 9000 : 2600, stitch: .05, tapeW: .26, hemW: .20, thick: .05, sheet: `float dist=length(uCam-s.pos),lo=smoothstep(.004,.16,vLoose),nz=abs(uv.y)-uZd.w; float tr=tfbm(vec3(uv.x*2.3,nz*.5,2.)); gRip=(1.-.80*smoothstep(.05,.85,vLoose))*smoothstep(.10,.60,nz+.30*tr); sandSurf(s,rest.xz,dist); { float fl=tfbm(vec3(uv.x*5.2+.6*tr,nz*.75-uTime*.5*lo,5.))*.7+.45*tfbm(vec3(uv.x*15.,nz*1.7-uTime*1.1*lo,9.)); s.N=bumpN(s.N,s.pos,fl*.011*lo,smoothstep(16.,5.,dist)); s.albedo*=1.+.16*fl*lo; } /* on the moving cloth the ripples run out into tongues of sliding sand */`, lining: `float q=tfbm(vec3(uv*1.3,1.))*.5+.5; vec2 w=uv*260.; s.albedo=mix(vec3(.03,.30,.34),vec3(.05,.45,.47),q); s.rough=.42; s.sheen=vec3(.10,.30,.30); s.spec=.04;`,
    tooth: `float nv=sat(dot(s.N,s.V)); float l=tfbm(o*22.+id*40.); float ban=tfbm(o*vec3(60.,18.,40.)+id*9.); float d=1.15+.55*l+.25*ban+.5*nv; float bg=tfbm(o*5.+id*13.),gr=sin((o.z*38.+o.x*9.+bg*7.+l*2.5)); d+=1.15*bg+.03*gr; vec3 ir=.5+.5*cos(TAU*(d*.62*vec3(1.,1.17,1.38)+vec3(.02,.36,.66))); ir=mix(vec3(dot(ir,vec3(.33))),ir,1.25); ir=mix(ir,vec3(1.,.84,.80),.30); s.albedo=mix(vec3(.86,.84,.80),max(ir,0.),.16+.22*pow(1.-nv,2.))*(.84+.12*ban+.05*gr+.10*bg); s.metal=.42; s.rough=.23; s.spec=.07; s.coat=1.; s.coatRough=.035; s.sss=vec3(.16,.13,.13); s.sheen=max(ir,0.)*.55*pow(1.-nv,1.6); s.sheenRough=.45; s.N=bumpN(s.N,s.pos,gr*.0006+l*.0016,1.);`, tapeCol: 'vec3(.62,.60,.52)', threadCol: 'vec3(.60,.54,.43)' });
  liteZip(W, z);
  // the sky of this world: the moving surface seen from below
  { const g = new THREE.PlaneGeometry(360, 260, 1, 130); g.rotateX(Math.PI / 2); g.translate(0, 0, -100); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, surfH(p.getZ(i))); W.add({ geometry: g, material: surfaceMat(W), shadow: false }); }
  W.cam = [
    { t: 6.5, p: [.6, 8.2, 3.6], look: [.2, 1.8, -13], fov: 60, focus: 14 },
    { t: 7.5, p: [2.3, 1.75, -11.0], look: [.1, .5, -15.9], fov: 54, focus: 5.2 },
    { t: 8.6, p: [2.15, .90, -18.95], look: [.02, .42, -21.35], fov: 50, focus: 3.3 },
    { t: 9.6, p: [1.55, 1.15, -25.7], look: [0, .45, -28.6], fov: 52, focus: 3.5 },
    { t: 10.6, p: [.7, 3.0, -30.0], look: [0, -.4, -34.5], fov: 58, focus: 6 },
    { t: CROSS[1], p: [0, 0, -34], dir: [0, -1, -.35], up: [0, .3, -1], fov: 62, focus: 12 }];
  const reef = buildReef(E, W, [{ p: [0, 15.3, 21] }, { p: [0, 16.9, 16] }, { p: [.2, 13.9, 10.5] }, ...W.cam]); reef.finish();
  const fish = buildFish(W, (x, y, zz) => reef.S.dist(x, y, zz)), beasts = buildBeasts(W); octo = new Octopus(W); buildMotes(W);
  const gu = gapUniforms(); W.volume = { glsl: OCEAN_VOL, steps: 20, maxDist: 46, dist: 'a', ...(HQ ? {} : { common: GAP_GLSL, uniforms: gu, bounds: GAP_BOUNDS }) };
  W.portal = () => { const st = z.strips(8, (u, s) => Math.min(SV * .62, (s - u) * .42)); return st.length ? { strips: st, color: [5.2, 2.9, 1.15], near: .05, far: 60, offset: .25, tan: 2.4 } : null; };
  W.shadowFocus = (t, cam) => { const d = .5 + cam.pos.y * .25; const at = k => { const c = cam.pos.clone().addScaledVector(cam.fwd, k); return [c.x, clamp(c.y, -1, 14), c.z]; }; return [{ c: at(3.2), r: 3.4 + d * .4 }, { c: at(10), r: 13 }, { c: at(32), r: 42 }]; };
  W.visFocus = (t, cam) => { const c = cam.pos.clone().addScaledVector(cam.fwd, 9); return { c: [c.x, clamp(c.y, 0, 10), c.z], r: 14 }; };
  const camT = cameraTime(W, 3.4, 11.6); W.update = (t, ctx) => { const ck = ctx && ctx.clock || 0; W.U.uTf.value = ck && ctx.film ? camT(ctx.film, ctx.chain) : t; caus.update(t + ck); beasts.update(t, ck); z.s = z.live ? z.sLive : z.o.s(t); octo.pose(z, t, ck); W.U.uOpen.value.set(z.s, 1, 0); }; W.bake = () => z.bake(); caus.update(0); W.buildEnv(); W.parts = { z, reef, fish, octo }; W.lodEase = () => .42 + .42 * smooth(5.3, 6.7, W.U.uTf.value); throughOpening(W, [60, .75, 620], gu); return W;
}
