import * as THREE from 'three';
import { L } from './layout.js';
export function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
class Events { constructor() { this.m = {}; } on(k, f) { (this.m[k] ||= []).push(f); return () => { this.m[k] = this.m[k].filter(x => x !== f); }; } emit(k, d = {}) { for (const f of this.m[k] || []) { try { f(d); } catch (e) { console.error('event ' + k, e); } } } }
export function makeCtx(canvas, params) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: params.has('dev') || params.has('render') });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(74, 16 / 9, 0.05, 4000);
  const viewCamera = new THREE.PerspectiveCamera(50, 16 / 9, 0.01, 20); viewCamera.layers.set(1);
  scene.add(camera); camera.add(viewCamera);
  const ctx = {
    THREE, L, params, canvas, renderer, scene, camera, viewCamera, VIEW_LAYER: 1,
    quality: params.get('q') || 'high', width: 1280, height: 720,
    // now/dt: storm (world) time, slowed by Standing Rain. real/realDt: real time. playerDt: the player keeps moving faster than the storm.
    time: { now: 0, real: 0, dt: 0, realDt: 0, playerDt: 0, scale: 1, still: 0, frame: 0 },
    uniforms: { uTime: { value: 0 }, uReal: { value: 0 }, uStill: { value: 0 }, uLightning: { value: 0 }, uLightningPos: { value: new THREE.Vector3(200, 160, -500) }, uFlare: { value: 1 }, uWet: { value: 1 }, uWind: { value: new THREE.Vector3(-9, 0, 5) }, uCamPos: { value: new THREE.Vector3() } },
    rand: mulberry(20261221), events: new Events(), volLights: [], shakeAmt: 0,
    shake(a) { ctx.shakeAmt = Math.min(1.5, ctx.shakeAmt + a); },
    input: { keys: {}, fire: false, ads: false, still: false, mx: 0, my: 0, locked: false },
    mats: {}, world: null, physics: null, player: null, weapons: null, enemies: null, colossus: null, image: null, audio: null, hud: null, director: null
  };
  // Pooled dynamic lights: never add or remove lights during play (it recompiles every material).
  const pool = []; for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffffff, 0, 30, 2); l.layers.enable(1); scene.add(l); pool.push({ l, life: 0, max: 1, i0: 0 }); }
  ctx.flash = (pos, color = 0xffb060, intensity = 200, life = 0.08, range = 30) => { let b = pool[0]; for (const p of pool) if (p.life < b.life) b = p; b.l.position.copy(pos); b.l.color.set(color); b.l.distance = range; b.i0 = intensity; b.life = b.max = life; b.l.intensity = intensity; return b.l; };
  ctx.updateFlashes = dt => { for (const p of pool) { p.life = Math.max(0, p.life - dt); p.l.intensity = p.i0 * (p.life / p.max) ** 1.5; } };
  return ctx;
}
