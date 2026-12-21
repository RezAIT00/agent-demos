import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish } from './geo.js';
import { makeTextures, surface, sharedMats } from './materials.js';
import { buildRig, buildOuter } from './rig.js';
import { makeSky } from './sky.js';
import { makeOcean } from './ocean.js';
import { makeFlare } from './flare.js';
import { signAtlas, windowAtlas } from './signs.js';
export async function create(ctx) {
  const { scene, L, uniforms: U, events } = ctx, T = makeTextures(ctx); sharedMats(ctx, T);
  // ---- shared sinks the rig builder writes into
  const em = {}, signs = [], wins = [[], []], grates = [], atlas = signAtlas(ctx), wtex = windowAtlas(ctx);
  const setUV = (g, r) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1])); return g; };
  const S = {
    solid: surface(ctx, T, {}), filmMat: surface(ctx, T, { film: true }),
    emit(k, g) { (em[k] ||= []).push(g); },
    sign(n, x, y, z, ry, w, h) { if (!w) return; const r = [...atlas.rects[n]]; if (n === 'stripe') r[2] = r[0] + (r[2] - r[0]) * Math.min(1, w / h / 42); signs.push(setUV(new THREE.PlaneGeometry(w, h), r).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)).translate(Math.sin(ry) * .012, 0, Math.cos(ry) * .012)); },
    win(x, y, z, ry, w, h, m, lit = true) { const k = Math.floor(ctx.rand() * 8), c = k % 4, r = k >> 2; const g = setUV(new THREE.PlaneGeometry(w, h), [c / 4 + .002, r / 2 + .002, (c + 1) / 4 - .002, (r + 1) / 2 - .002]).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); if (m) g.applyMatrix4(m); wins[lit ? 0 : 1].push(g); },
    grating(x0, x1, z0, z1, y) { grates.push(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2)); }
  };
  const K = buildRig(ctx, S); buildOuter(ctx, S, K);
  finish(K.film, scene, S.filmMat, { cast: false });
  const add = (g, m, sh = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = sh; o.matrixAutoUpdate = false; scene.add(o); return o; };
  const col = { cold: [0xdcebff, 26], bridge: [0xe8f0ff, 16], red: [0xff1a08, 22], warm: [0xffb060, 7], dial: [0x7fe0c0, 1.6], green: [0x30ff80, 7], amber: [0xffa020, 8] }, emM = {};
  for (const k in em) { const m = emM[k] = new THREE.MeshBasicMaterial({ color: new THREE.Color(col[k][0]).multiplyScalar(col[k][1]), fog: false }); m.userData.base = m.color.clone(); add(mergeGeometries(em[k].map(g => g.index ? g : g)), m); }
  add(mergeGeometries(signs), new THREE.MeshStandardMaterial({ map: atlas.tex, transparent: true, roughness: .32, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), true);
  add(mergeGeometries(wins[0]), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .06, metalness: 0, emissive: 0xffffff, emissiveMap: wtex, emissiveIntensity: 3.2 }));
  if (wins[1].length) add(mergeGeometries(wins[1]), new THREE.MeshStandardMaterial({ color: 0x06090a, roughness: .05, metalness: .2, envMapIntensity: 1.5 }));
  const gm = surface(ctx, T, { plain: true, grate: true, transparent: true, color: 0x6a7074, paint: 0, rust: .4, side: THREE.DoubleSide }); add(mergeGeometries(grates), gm, true).renderOrder = 2;
  // ---- light with a cause
  const V = (...a) => new THREE.Vector3(...a);
  const spot = (c, I, p, t, ang, pen, shadow) => { const l = new THREE.SpotLight(c, I, 0, ang, pen, 2); l.position.copy(p); l.target.position.copy(t); l.target.updateMatrixWorld(); scene.add(l, l.target); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.bias = -.0004; l.shadow.normalBias = .03; } l.userData.I = I; return l; };
  const tip = V(...L.flare.tip), flamePos = tip.clone().add(V(-4.5, 6, 2.5));
  const key = spot(0xff8636, 25000, flamePos, V(-2, 2, -8), 1.08, .35, 4096); key.shadow.camera.near = 9; key.shadow.camera.far = 190; key.shadow.radius = 2.2; key.shadow.normalBias = .06;
  const flood = spot(0xcfe2ff, 1700, V(-12.4, 7.75, 22.7), V(1.5, 0, 35), .82, .55, 2048); flood.shadow.camera.near = .6; flood.shadow.camera.far = 60;
  const floor = spot(0xd4e4ff, 1500, V(0, 13, 5.2), V(0, 4, 11), 1.12, .7), heli = spot(0xd8e6ff, 2600, V(-13.0, 12.5, -65.9), V(1.5, 6, -50), .95, .6);
  const point = (c, I, p, d) => { const l = new THREE.PointLight(c, I, d, 2); l.position.copy(p); scene.add(l); l.userData.I = I; return l; };
  const pts = [point(0xdfeaff, 90, V(0, 6.5, -24), 26), point(0xffa050, 60, V(0, 2.9, 48.6), 18), point(0xffb468, 70, V(8.2, 6.3, -3.6), 16), point(0xffb878, 150, V(0, 3.0, 19.2), 26), point(0xbcd6ff, 420, V(0, 10.5, 0), 55), point(0xff2008, 90, V(-14.6, 11.6, -47), 30)];
  const bolt = new THREE.DirectionalLight(0xbcd2ff, 0); bolt.position.set(120, 90, -160); bolt.castShadow = true; bolt.shadow.mapSize.set(3072, 3072); const sc = bolt.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 1; sc.far = 420; bolt.shadow.bias = -.0006; bolt.shadow.normalBias = .08; bolt.shadow.autoUpdate = false; bolt.shadow.needsUpdate = true; scene.add(bolt, bolt.target);
  scene.add(new THREE.HemisphereLight(0x74aebb, 0x33241a, 1.25)); scene.fog = new THREE.FogExp2(0x0c2329, .0042);
  const dirOf = l => l.target.position.clone().sub(l.position).normalize();
  for (const l of [flood, floor, heli]) ctx.volLights.push({ type: 'spot', pos: l.position, dir: dirOf(l), angle: l.angle, color: l.color, intensity: l.intensity * .16, range: 38 });
  ctx.volLights.push({ type: 'spot', pos: V(12.4, 7.75, 40), dir: V(-.85, -.5, -.3).normalize(), angle: .7, color: flood.color, intensity: 320, range: 26 }, { type: 'point', pos: flamePos, dir: V(0, -1, 0), angle: Math.PI, color: key.color, intensity: 2200, range: 60 }, { type: 'point', pos: pts[0].position, dir: V(0, -1, 0), angle: Math.PI, color: pts[0].color, intensity: 90, range: 14 });
  // ---- sky, sea, flame
  const sky = makeSky(ctx, T), flare = makeFlare(ctx, T), ocean = makeOcean(ctx, T, { sky, legs: K.legs, flamePos, tip });
  sky.bakeEnvironment(flamePos);
  // ---- lightning: three quick strokes, then the glow dies. It all runs on storm time, so Standing Rain freezes it.
  let sT = 9, sP = 1, next = 4, blink = 0, spl = 0; const target = V();
  function lightning(power = 1, pos) {
    const a = ctx.rand() * Math.PI * 1.5 - Math.PI * .75, d = 420 + ctx.rand() * 700, p = pos ? pos.clone?.() ?? V(...pos) : V(Math.sin(a) * d, 0, -Math.cos(a) * d); if (p.y < 60) p.y = 300 + ctx.rand() * 120;
    sT = 0; sP = power; next = 5 + ctx.rand() * 7; U.uLightningPos.value.copy(p); sky.strike(p, power); target.copy(p).setY(Math.max(180, p.y)).normalize(); bolt.position.copy(target).multiplyScalar(190); bolt.shadow.needsUpdate = true; events.emit('lightning', { pos: p.clone(), power });
  }
  const env = t => { const s = (a, w) => t < a ? 0 : Math.exp(-(t - a) / w); return Math.min(1, s(0, .05) + .75 * s(.09, .05) + .9 * s(.2, .09) + .22 * s(.2, .4)); };
  function update(dt) {
    const t = ctx.time.now; sT += dt; next -= dt; if (next < 0) lightning(.45 + ctx.rand() * .5);
    const l = sT < 2 ? env(sT) * sP : 0; U.uLightning.value = Math.min(1, l); bolt.intensity = l * 9; scene.environmentIntensity = 1.6 + l * 5;
    const f = 1 + .13 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + .09 * Math.sin(t * 17.7 + 2) + .07 * Math.sin(t * 29.3) + .1 * Math.sin(t * 1.7); U.uFlare.value = f; key.intensity = key.userData.I * f; key.position.set(flamePos.x + Math.sin(t * 5.1) * .5, flamePos.y + Math.sin(t * 6.7 + 1) * .7, flamePos.z + Math.sin(t * 4.3 + 2) * .5); ctx.volLights[4].intensity = 2200 * f;
    blink = Math.max(0, Math.sin(t * 2.6)) ** 3; emM.red.color.copy(emM.red.userData.base).multiplyScalar(.08 + blink); pts[5].intensity = 90 * blink; const buzz = Math.sin(t * 1.3) > .985 ? .35 : 1; pts[3].intensity = 150 * buzz;
    const s = Math.sin(t * .6) * .05; if (K.hook) K.hook.rotation.set(s, t * .1, Math.sin(t * .47 + 1) * .07);
    sky.update(dt); flare.update(dt); ocean.update(dt);
    spl -= dt; if (spl < 0) { spl = .5 + ctx.rand() * .8; const g = K.legs[Math.floor(ctx.rand() * K.legs.length)], y = ocean.height(g[0] + 2, g[1]); if (y > L.oceanY + 1.5) events.emit('splash', { pos: V(g[0] + g[2], y + .5, g[1]), power: Math.min(2, (y - L.oceanY) / 4) }); }
  }
  return { colliders: K.cols, oceanHeight: ocean.height, lightning, rogueWave: ocean.rogueWave, wetness: 1, update, textures: T, flamePos };
}
