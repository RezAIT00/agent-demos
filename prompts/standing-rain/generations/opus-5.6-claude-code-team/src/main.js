import * as THREE from 'three';
import { makeCtx } from './core/ctx.js';
import { buildPhysics } from './core/physics.js';
import { stubs } from './core/stubs.js';
const params = new URLSearchParams(location.search), canvas = document.getElementById('c'), ctx = makeCtx(canvas, params);
window.game = ctx; ctx.ready = false; ctx.errors = [];
const skip = new Set((params.get('stub') || '').split(',').filter(Boolean)); // ?stub=world,combat uses the stand-ins
async function load(name, importer) {
  if (!skip.has(name)) try { return await (await importer()).create(ctx); } catch (e) { ctx.errors.push(name + ': ' + e.message); console.error('[module ' + name + ' failed, using stub]', e); }
  return stubs[name](ctx);
}
// Order matters: image first (it may patch shader chunks and own the render targets), then world, then the rest.
ctx.image = await load('image', () => import('./image/index.js'));
ctx.world = await load('world', () => import('./world/index.js'));
ctx.physics = buildPhysics(ctx.world.colliders);
const combat = await load('combat', () => import('./combat/index.js')); ctx.player = combat.player; ctx.weapons = combat.weapons; ctx.enemies = combat.enemies;
ctx.colossus = await load('colossus', () => import('./image/colossus.js'));
ctx.audio = await load('audio', () => import('./core/audio.js'));
ctx.hud = await load('hud', () => import('./core/hud.js'));
ctx.director = await load('director', () => import('./core/director.js'));
ctx.scene.traverse(o => { if (o.isLight) o.layers.enable(ctx.VIEW_LAYER); });
function resize(w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, 1.5)) { ctx.width = Math.round(w * pr); ctx.height = Math.round(h * pr); ctx.renderer.setPixelRatio(1); ctx.renderer.setSize(ctx.width, ctx.height, false); for (const c of [ctx.camera, ctx.viewCamera]) { c.aspect = w / h; c.updateProjectionMatrix(); } ctx.image.resize?.(ctx.width, ctx.height); }
ctx.resize = resize; if (!params.has('render')) { addEventListener('resize', () => resize()); } resize();
const T = ctx.time, U = ctx.uniforms, sq = new THREE.Vector3();
const safe = (n, f) => { try { f(); } catch (e) { if (ctx.errors.length < 30) { ctx.errors.push(n + ' update: ' + e.message); console.error(n, e); } } };
// One fixed or variable step of the whole game. Everything derives from ctx.time and ctx.rand: no Date.now, performance.now or Math.random in game code.
ctx.step = (realDt, draw = true) => {
  T.realDt = realDt; T.real += realDt; T.frame++;
  const was = T.still > .5; T.still += (Number(ctx.input.still) - T.still) * (1 - Math.exp(-realDt * 9)); if (Math.abs(T.still - Number(ctx.input.still)) < .002) T.still = Number(ctx.input.still);
  if (was !== T.still > .5) ctx.events.emit(was ? 'stillOff' : 'stillOn');
  T.scale = 1 + (.022 - 1) * T.still ** .6; T.dt = realDt * T.scale; T.now += T.dt; T.playerDt = realDt * (1 - .45 * T.still);
  U.uTime.value = T.now; U.uReal.value = T.real; U.uStill.value = T.still;
  safe('director', () => ctx.director.update(T.dt, realDt)); safe('player', () => ctx.player.update(T.playerDt)); 
  safe('weapons', () => ctx.weapons.update(T.playerDt, T.dt)); safe('enemies', () => ctx.enemies.update(T.dt)); safe('colossus', () => ctx.colossus.update(T.dt));
  safe('world', () => ctx.world.update(T.dt));
  if (ctx.shakeAmt > 0) { const s = ctx.shakeAmt ** 2, t = T.real * 31; ctx.camera.rotation.x += Math.sin(t * 1.1) * .018 * s; ctx.camera.rotation.y += Math.sin(t * 1.37 + 2) * .018 * s; ctx.camera.rotation.z += Math.sin(t * .93 + 5) * .03 * s; ctx.shakeAmt = Math.max(0, ctx.shakeAmt - realDt * 1.4); }
  if (ctx.camOverride) { const c = ctx.camOverride; ctx.camera.position.set(c[0], c[1], c[2]); ctx.camera.up.set(0, 1, 0); ctx.camera.lookAt(c[3], c[4], c[5]); }
  ctx.camera.updateMatrixWorld(true); U.uCamPos.value.setFromMatrixPosition(ctx.camera.matrixWorld);
  ctx.updateFlashes(T.dt); safe('image', () => ctx.image.update(T.dt, realDt)); safe('hud', () => ctx.hud.update(realDt)); safe('audio', () => ctx.audio.update(realDt));
  if (draw) safe('render', () => ctx.image.render());
};
if (!params.has('dev') && !params.has('render')) {
  const I = ctx.input; addEventListener('keydown', e => { I.keys[e.code] = true; if (e.code === 'KeyQ') I.q = true; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); }); const ups = []; addEventListener('keyup', e => ups.push(() => { I.keys[e.code] = false; if (e.code === 'KeyQ') I.q = false; }));
  addEventListener('mousemove', e => { if (I.locked) { const k = ctx.sens ?? 1; I.mx += e.movementX * k; I.my += e.movementY * k; } }); addEventListener('mousedown', e => { if (!I.locked) return; if (e.button === 0) I.fire = true; if (e.button === 2) I.ads = true; }); addEventListener('mouseup', e => ups.push(() => { if (e.button === 0) I.fire = false; if (e.button === 2) I.ads = false; })); addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { I.locked = !!document.pointerLockElement; if (!I.locked) { I.fire = I.ads = I.still = I.q = false; I.keys = {}; } ctx.events.emit('lock', { on: I.locked }); });
  let last = performance.now(); const loop = n => { const dt = Math.min(.05, (n - last) / 1000); last = n; const n0 = ups.length; if (!ctx.paused) ctx.step(dt); for (const f of ups.splice(0, n0)) f(); requestAnimationFrame(loop); }; // releases wait one step, so a tap shorter than a frame still counts
  requestAnimationFrame(loop);
}
ctx.ready = true; console.log('READY', ctx.errors.length ? ctx.errors : 'no errors', ctx.physics.triangles, 'collision tris');
