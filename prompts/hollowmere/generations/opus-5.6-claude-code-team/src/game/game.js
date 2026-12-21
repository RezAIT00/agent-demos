// The game: states, rules, interaction, saving. OWNER: agent C.
import { B, NAME } from '../world/blocks.js';
import { ITEMS, SMELT, propsOf, collisionBoxes, pickBoxes, isDoor, dropFor, mineTime, itemForBlock } from './items.js';
import { Inventory, HOT } from './inventory.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { UI } from './ui.js';
import { Saves, bootInfo } from './saves.js';
import { Models } from './models.js';
import { Creatures } from './creatures.js';
import { GameAudio } from './audio.js';
export { bootInfo };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, REACH = 5, key3 = (x, y, z) => x + ',' + y + ',' + z;
const TURNS = new Set([B.workbench, B.furnace, B.chest, B.bedroll]); // furniture that turns its front to whoever places it
const DEF = { preset: 'high', renderScale: 1, fov: 68, viewDist: 240, sens: 1, invertY: false, headMotion: true, autoStep: false, volMaster: 0.8, volMusic: 0.5, volFx: 0.9, volAmb: 0.8 };
export class Game {
  constructor(o) {
    Object.assign(this, o); this.uiRoot = o.ui; this.drawers = []; this.dynamicLights = []; this.mining = null; this.state = 'boot'; this.mode = 'survival'; this.settings = { ...DEF };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem('hollowmere.settings') || '{}')); } catch {}
    this.photoSet = { time: 12, weather: 'fair', focal: 35, fstop: 5.6, focus: 12, ev: 0, roll: 0, grid: false };
    this.canvas = this.gpu?.canvas || document.querySelector('canvas'); this.input = new Input(this.canvas); this.player = new Player(this.world); this.inv = new Inventory(); this.boxes = new Map(); this.turns = new Map(); this.drops = []; this.pops = []; this.stats = { health: 100, food: 100, stamina: 100, breath: 100 };
    this.worldSeed = this.world?.seed ?? 0; this.underwater = 0; this.days = 0; this.useCd = 0; this.swing = 0; this.hitCd = 0; this.t = 0; this.hurtT = 0; this.sinceHurt = 99; this.flow = []; this.flags = {}; this.lastSpace = -9; this.quality = this.settings.preset;
    this.ui = new UI(this, this.uiRoot); this.models = new Models(this); this.creatures = new Creatures(this); this.audio = new GameAudio(this);
    this.input.onLock = l => { if (!l && this.state === 'play' && !this.input.virtual) this.openPause(); };
    this.canvas?.addEventListener('mousedown', () => { this.audio.start(); if (this.state === 'play' && !this.input.locked) this.input.lock(); });
    addEventListener('pointerdown', () => this.audio.start()); addEventListener('keydown', e => { this.audio.start(); if (e.code === 'F11') { e.preventDefault(); this.fullscreen(); } });
    addEventListener('pagehide', () => this.save(true)); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(true); });
    this.world?.changeListeners?.push((x, y, z, a, b) => this.models.blockChanged(x, y, z, a, b));
  }
  fullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  async init(onProgress = () => {}) {
    onProgress(0.05, 'Shaping tools'); await this.models.init(f => onProgress(0.05 + f * 0.5, 'Shaping tools')); onProgress(0.6, 'Waking the animals'); await this.creatures.init(); onProgress(0.85, 'Packing'); await this.models.renderIcons(this.ui); this.drawers.push(this.models.drawer);
    for (const k of ['preset', 'renderScale', 'viewDist', 'volMaster']) this.applySettings(k, true); this.applySettings('fov', true);
    const q = new URLSearchParams(location.search); if (q.has('shot')) { this.state = 'shot'; this.ui.hud(false); onProgress(1); return; }
    if (q.get('world')) { const w = await Saves.get(q.get('world')); if (w && String(w.seed) === String(this.worldSeed)) { this.enter(w, true); onProgress(1); return; } }
    await this.titleScreen(); onProgress(1);
  }
  applySettings(k, boot) {
    const S = this.settings, R = this.renderer; if (!boot) try { localStorage.setItem('hollowmere.settings', JSON.stringify(S)); } catch {}
    try { if (k === 'preset') { R?.setPreset?.(S.preset); this.quality = S.preset;  }
      if (k === 'renderScale' && R?.settings) { if (R.setScale) R.setScale(S.renderScale); else R.settings.renderScale = S.renderScale; }
      if (k === 'viewDist') { if (this.world?.setViewDist) this.world.setViewDist(S.viewDist); else if (this.world?.options) this.world.options.viewDist = S.viewDist; if (R?.settings) R.settings.viewDist = S.viewDist; } } catch (e) { console.warn('setting ' + k + ': ' + e.message); }
    if (k.startsWith('vol')) this.audio.volumes(S);
  }
  // ---- worlds
  async titleScreen() { this.state = 'title'; this.input.unlock(); const s = this.world.findSpot?.('dawn_valley') || this.world.findSpot('spawn'); this.titleCam = { pos: [...s.pos], yaw: s.yaw, pitch: s.pitch }; this.env?.setTime?.(7.4); this.env?.setWeather?.('fair', true); this.creatures.clear(); await this.ui.title(); }
  async create({ name, seed, mode }) { const id = 'w' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); const w = { id, name, seed, mode, created: Date.now(), played: Date.now(), data: null }; try { await Saves.put(w); } catch (e) { console.warn('save store unavailable: ' + e.message); } if (String(seed) === String(this.worldSeed) && !this.touched) return this.enter(w); this.go(id, seed); }
  async play(id) { const w = await Saves.get(id); if (!w) return; if (String(w.seed) === String(this.worldSeed) && !this.touched) return this.enter(w); this.go(id, w.seed); }
  go(id, seed) { this.leaving = true; this.ui.fade(true); const u = new URL(location.href); u.search = ''; if (id) { u.searchParams.set('world', id); u.searchParams.set('seed', seed); } setTimeout(() => location.href = u.href, 350); }
  async enter(w, fromBoot) {
    this.touched = true; if (this.env) this.env.dayLength = 1440; this.meta = w; this.mode = w.mode; const d = w.data; this.state = 'loading'; this.ui.fade(true); this.boxes.clear(); this.turns.clear(); this.drops.length = 0; this.stats = { health: 100, food: 100, stamina: 100, breath: 100 }; const sp = this.world.findSpot('spawn');
    if (!fromBoot) this.input.lock();
    if (d) { if (d.edits) this.world.loadEdits(d.edits); this.inv.load(d.inv); this.player.teleport(d.pos, d.yaw, d.pitch); this.player.fly = !!d.fly && this.mode === 'creative'; Object.assign(this.stats, d.stats); this.env?.setTime?.(d.time ?? 8); this.env?.setWeather?.(d.weather || 'fair', true); this.days = d.days || 0; this.spawn = d.spawn || sp.pos; this.flags = d.flags || {}; for (const [k, b] of d.boxes || []) { const c = this.makeBox(b.kind); c.inv.load(b.inv); if (b.k) c.k = b.k; this.boxes.set(k, c); } for (const [k, q] of d.turns || []) this.turns.set(k, q); }
    else { this.inv = new Inventory(); this.ui.cv = -1; this.player.teleport([sp.pos[0], this.groundY(sp.pos[0], sp.pos[2], sp.pos[1]), sp.pos[2]], sp.yaw, clamp(sp.pitch || 0, -0.4, 0.4)); this.spawn = [...this.player.pos]; this.days = 0; this.flags = {}; this.env?.setTime?.(7.6); this.env?.setWeather?.('fair', true);
      if (this.mode === 'creative') for (const i of ['stone_brick', 'oak_planks', 'glass', 'limestone', 'thatch', 'door', 'lantern', 'torch', 'oak_log', 'cobble']) this.inv.add(i, 64); else { this.inv.slots[8] = { item: 'torch', n: 3 }; this.inv.slots[9] = { item: 'berries', n: 4 }; this.inv.touch(); } }
    this.player.frozen = true; this.player.update(0, { x: 0, z: 0 }, this.opt(), this.camera); const t0 = performance.now(); this.ui.show(null);
    while (performance.now() - t0 < 25000) { const f = this.world.loadedFraction ? this.world.loadedFraction(56) : 1; if (f > 0.97 && this.world.isLoaded(Math.floor(this.player.pos[0]), Math.floor(this.player.pos[2]))) break; await new Promise(r => setTimeout(r, 60)); }
    if (!d) { this.player.pos[1] = this.groundY(this.player.pos[0], this.player.pos[2], this.player.pos[1]); this.spawn = [...this.player.pos]; this.player.teleport(this.player.pos); } this.unstick(); this.player.frozen = false; this.ui.hud(true); this.ui.fade(false); this.state = 'play'; this.saveT = 25; this.input.reset();
    if (fromBoot && !this.input.locked) this.ui.hint('Click to begin', 60000); else if (!d) this.ui.hint(this.mode === 'survival' ? 'Hold the left mouse button on a tree trunk to gather wood.' : 'Press E for every material. Double-tap Space to fly.', 9000);
  }
  groundY(x, z, y) { let h = Math.floor(this.world.isLoaded(Math.floor(x), Math.floor(z)) ? Math.min(250, y + 6) : y); if (!this.world.isLoaded(Math.floor(x), Math.floor(z))) return this.world.heightAt(Math.floor(x), Math.floor(z)); while (h > 1 && !collisionBoxes(this.world.getBlock(Math.floor(x), h - 1, Math.floor(z))).length) h--; return h; }
  unstick() { const p = this.player.pos; for (let i = 0; i < 60 && this.player.overlaps(p); i++) p[1] = Math.floor(p[1]) + 1; this.player.teleport(p); }
  async save(quiet) {
    if (!this.meta || this.leaving || this.state === 'loading' || this.state === 'title' || this.state === 'shot') return; const p = this.player; const boxes = []; for (const [k, b] of this.boxes) boxes.push([k, { kind: b.kind, inv: b.inv.dump(), k: b.k }]);
    this.meta.played = Date.now(); this.meta.data = { edits: this.world.getEdits?.(), inv: this.inv.dump(), pos: [...p.pos], yaw: p.yaw, pitch: p.pitch, fly: p.fly, stats: { ...this.stats }, time: this.env?.timeOfDay, weather: this.env?.weather, days: this.days, spawn: this.spawn, flags: this.flags, boxes, turns: [...this.turns] };
    if (!quiet) { const th = await this.thumb(); if (th) this.meta.thumb = th; } try { await Saves.put(this.meta); } catch (e) { console.warn('save failed: ' + e.message); }
  }
  thumb() { return new Promise(ok => { const c = document.createElement('canvas'); c.width = 320; c.height = 180; requestAnimationFrame(() => { try { const im = this.canvas, k = Math.max(320 / im.width, 180 / im.height), w = im.width * k, h = im.height * k; c.getContext('2d').drawImage(im, (320 - w) / 2, (180 - h) / 2, w, h); ok(c.toDataURL('image/jpeg', 0.82)); } catch { ok(null); } }); setTimeout(() => ok(null), 600); }); }
  async toTitle() { await this.save(); this.go(null); }
  // ---- states
  openPause() { if (this.state !== 'play') return; this.state = 'pause'; this.input.unlock(); this.ui.pause(); this.save(true); }
  resume() { this.state = 'play'; this.ui.show(null); this.input.lock(); this.input.reset(); }
  openPack(station) { this.state = 'pack'; this.input.unlock(); this.ui.openPack(station); }
  openBox(k, kind) { let b = this.boxes.get(k); if (!b) this.boxes.set(k, b = this.makeBox(kind)); this.state = 'pack'; this.input.unlock(); this.ui.openBox(b); this.audio.play('wood_open'); }
  makeBox(kind) { const b = { kind, inv: new Inventory(kind === 'kiln' ? 3 : 30) }; b.inv.sel = -1; if (kind === 'kiln') b.k = { prog: 0, burn: 0 }; return b; }
  closePack() { this.ui.show(null); this.state = 'play'; this.input.lock(); this.input.reset(); }
  setShot(shot) {
    this.state = 'shot'; this.shot = shot; this.ui.show(null); this.ui.hud(!!shot.hud); this.input.unlock(); this.player.frozen = true; let s = shot; if (shot.spot && this.world.findSpot) s = { ...this.world.findSpot(shot.spot), ...shot }; if (s.pos) { this.player.teleport([s.pos[0], s.pos[1] - 1.62, s.pos[2]], s.yaw || 0, s.pitch || 0); Object.assign(this.camera, { pos: [...s.pos], yaw: s.yaw || 0, pitch: s.pitch || 0, roll: s.roll || 0 }); if (s.fov) this.camera.fov = s.fov * Math.PI / 180; }
    this.creatures.clear(); if (shot.creatures) this.creatures.stage(shot.creatures, this.camera); if (shot.hold) { this.inv.slots[0] = { item: shot.hold, n: 1 }; this.inv.sel = 0; }
  }
  saveNow() { return this.save(true); }
  onResize(w, h) { this.w = w; this.h = h; }
  opt() { const S = this.settings; return { fov: S.fov * Math.PI / 180, headMotion: S.headMotion, autoStep: S.autoStep, canSprint: this.mode === 'creative' || (this.stats.stamina > (this.player.sprint ? 0.5 : 12) && this.stats.food > 5) }; }
  // ---- main update
  update(dt) {
    dt = Math.min(dt, 0.1); this.t += dt; const I = this.input, st = this.state; this.useCd -= dt; this.hitCd -= dt; this.hurtT = Math.max(0, this.hurtT - dt * 1.6); this.sinceHurt += dt;
    if (I.hit('F3')) this.ui.toggleF3(); this.promptText = ''; this.mining = st === 'play' ? this.mining : null; this.worldSeed = this.world.seed ?? this.worldSeed;
    if (st === 'title') { const c = this.titleCam, a = Math.sin(this.t * 0.045) * 0.05; Object.assign(this.camera, { pos: [...c.pos], yaw: c.yaw + a, pitch: c.pitch + Math.sin(this.t * 0.037) * 0.012, roll: 0, fov: 50 * Math.PI / 180 }); }
    else if (st === 'play') this.playing(dt);
    else if (st === 'pack') { if (I.hit('KeyE') || I.hit('Escape') || I.hit('Tab')) this.closePack(); else { for (let i = 0; i < 10; i++) if (I.hit('Digit' + ((i + 1) % 10)) && this.ui.hover && !this.ui.cursor) { const [inv, k] = this.ui.hover; const t = inv.slots[k]; inv.slots[k] = this.inv.slots[i]; this.inv.slots[i] = t; inv.touch(); this.inv.touch(); this.ui.refresh(); } this.physics(dt, true); } }
    else if (st === 'pause') { if (I.hit('Escape')) { if (this.ui.screen === 'sett') this.ui.show('pause'); else this.resume(); } }
    else if (st === 'photo') this.photoUpdate(dt);
    else if (st === 'dead' || st === 'sleep') this.physics(dt, true);
    if (this.env) this.env.paused = st === 'pause' || st === 'photo' || st === 'shot' || st === 'loading' || (st === 'title');
    const live = st === 'play' || st === 'pack' || st === 'dead' || st === 'sleep'; if (live) { this.worldTick(dt); const day = this.env?.timeOfDay ?? 12; if (this.lastDay !== undefined && day < this.lastDay - 12) this.days++; this.lastDay = day; if ((this.saveT -= dt) < 0) { this.saveT = 25; this.save(true); } }
    const sim = live || st === 'title' || (st === 'shot' && this.shot?.creatures); this.creatures.update(sim ? dt : 0, st); this.underwater = this.player.fluidAt(...this.camera.pos) ? 1 : 0;
    this.lights(); this.models.update(st === 'pause' || st === 'photo' ? 0 : dt, st); this.audio.update(dt, st); this.ui.update(dt); I.endFrame();
  }
  physics(dt, idle) {
    const I = this.input, P = this.player, S = this.settings; const k = 0.0021 * S.sens; if (!idle && (I.dx || I.dy)) { P.yaw += I.dx * k; P.pitch = clamp(P.pitch - I.dy * k * (S.invertY ? -1 : 1), -1.553, 1.553); if (P.yaw > Math.PI) P.yaw -= 2 * Math.PI; else if (P.yaw < -Math.PI) P.yaw += 2 * Math.PI; }
    const D = c => !idle && I.down(c); const inp = { x: (D('KeyD') || D('ArrowRight') ? 1 : 0) - (D('KeyA') || D('ArrowLeft') ? 1 : 0), z: (D('KeyW') || D('ArrowUp') ? 1 : 0) - (D('KeyS') || D('ArrowDown') ? 1 : 0), up: D('Space'), jump: !idle && I.hit('Space'), crouch: D('KeyC'), sprint: D('ShiftLeft') || D('ShiftRight'), slow: this.using ? 0.45 : 1 };
    if (!this.world.isLoaded(Math.floor(P.pos[0]), Math.floor(P.pos[2])) && !P.fly) { P.frozen = true; } else P.frozen = false; P.update(dt, inp, this.opt(), this.camera);
    for (const e of P.events) { if (e[0] === 'step') this.audio.step(propsOf(e[1]).s, e[2], this.env?.wetness || 0); else if (e[0] === 'land') { this.audio.step(propsOf(e[2]).s, 1.2); if (e[1] > 3.6 && this.mode === 'survival') this.hurt((e[1] - 3.4) * 8, 'You fell from a height.'); } else if (e[0] === 'splash') this.audio.play('splash', e[1]); else if (e[0] === 'swim') this.audio.play('swim'); else if (e[0] === 'jump' && this.mode === 'survival') { this.stats.stamina = Math.max(0, this.stats.stamina - 4); this.restT = 0; } } P.events.length = 0;
  }
  playing(dt) {
    const I = this.input, P = this.player, inv = this.inv; if (this.flags.begun !== 1 && (I.locked || I.virtual)) { this.flags.begun = 1; } if (I.locked && this.ui.$('#hint').textContent === 'Click to begin') this.ui.hint('', 1);
    if (this.mode === 'creative') { if (I.hit('Space')) { if (this.t - this.lastSpace < 0.3) { P.fly = !P.fly; P.vel[1] = 0; } this.lastSpace = this.t; } if (I.hit('KeyG')) P.fly = !P.fly; }
    this.physics(dt); this.vitals(dt); if (this.state !== 'play') return;
    for (let i = 0; i < 10; i++) if (I.hit('Digit' + ((i + 1) % 10))) { inv.sel = i; inv.touch(); } if (I.wheel) { inv.sel = ((inv.sel + I.wheel) % HOT + HOT) % HOT; inv.touch(); }
    if (I.hit('KeyE') || I.hit('Tab')) return this.openPack(this.nearStation()); if (I.hit('Escape')) return this.openPause(); if (I.hit('KeyP')) return this.enterPhoto(); if (I.hit('KeyH')) this.ui.hud(this.ui.hudOff); if (I.hit('KeyQ') && inv.held) { const s = inv.held; this.dropItem(s.item, 1, true, s.dur); inv.useSel(); }
    this.interact(dt); this.tutor(); this.unl = I.locked || I.virtual ? 0 : (this.unl || 0) + dt; if (this.unl > 1.5) this.promptText = 'Click to look around';
  }
  nearStation() { const p = this.player.pos; for (let y = -1; y <= 2; y++) for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (this.world.getBlock(Math.floor(p[0]) + x, Math.floor(p[1]) + y, Math.floor(p[2]) + z) === B.workbench) return 'workbench'; return 'hand'; }
  dir() { const c = this.camera, cp = Math.cos(c.pitch); return [Math.sin(c.yaw) * cp, Math.sin(c.pitch), -Math.cos(c.yaw) * cp]; }
  pick(o, d, max) { // shape-accurate ray cast through the block grid
    let x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]); const s = d.map(v => v < 0 ? -1 : 1), inv = d.map(v => 1 / (Math.abs(v) < 1e-9 ? 1e-9 * (v < 0 ? -1 : 1) : v)); const c = [x, y, z]; const tm = [0, 1, 2].map(i => ((c[i] + (s[i] > 0 ? 1 : 0)) - o[i]) * inv[i]), td = inv.map(Math.abs); let t = 0;
    for (let i = 0; i < 40 && t <= max; i++) { const id = this.world.getBlock(c[0], c[1], c[2]); if (id && !propsOf(id).fluid) { let best = null; for (const b of pickBoxes(id)) { let t0 = -1e9, t1 = 1e9, ax = 0; for (let a = 0; a < 3; a++) { let n = (c[a] + b[a] - o[a]) * inv[a], f = (c[a] + b[a + 3] - o[a]) * inv[a]; if (n > f) [n, f] = [f, n]; if (n > t0) { t0 = n; ax = a; } t1 = Math.min(t1, f); } if (t0 <= t1 && t1 > 0 && t0 <= max && (!best || t0 < best.t)) best = { t: Math.max(0, t0), ax }; } if (best) { const face = [0, 0, 0]; face[best.ax] = -s[best.ax]; return { x: c[0], y: c[1], z: c[2], id, face, t: best.t, point: o.map((v, k) => v + d[k] * best.t) }; } }
      const a = tm[0] < tm[1] ? (tm[0] < tm[2] ? 0 : 2) : (tm[1] < tm[2] ? 1 : 2); t = tm[a]; tm[a] += td[a]; c[a] += s[a]; } return null; }
  interact(dt) {
    const I = this.input, d = this.dir(), o = this.camera.pos, inv = this.inv, held = inv.held, W = this.world; const hit = this.target = this.pick(o, d, REACH), an = this.creatures.pick(o, d, hit ? Math.min(hit.t, 3.4) : 3.4); this.swing = Math.max(0, this.swing - dt * (I.btn[0] && hit ? 3.1 : 3.4));
    // attack
    if (I.btn[0] && (an || !hit) && !this.mining) { if (this.swing <= 0 && (I.clicked[0] || an)) { this.swing = 1; this.audio.play('swing', 0.5); this.pendHit = an ? 0.13 : 0; } }
    if (this.pendHit > 0 && (this.pendHit -= dt) <= 0) { const a2 = this.creatures.pick(o, d, 3.6); if (a2) { const t = held && ITEMS[held.item]; this.creatures.damage(a2, t?.dmg || 3, d); this.audio.play('thud', 0.8); if (t?.dur && this.mode === 'survival') this.wearHeld(); } }
    // mining
    if (I.btn[0] && hit && !an) { const id = hit.id; if (!this.mining || this.mining.x !== hit.x || this.mining.y !== hit.y || this.mining.z !== hit.z) this.mining = { x: hit.x, y: hit.y, z: hit.z, progress: 0, id };
      const m = this.mining, T = this.mode === 'creative' ? 0.16 : mineTime(id, held?.item); if (this.mode === 'creative' && I.clicked[0]) m.progress = 1; else if (T < Infinity) m.progress += dt / T; if (this.swing <= 0.02) this.swing = 1; this.mt = (this.mt || 0) - dt; if (this.mt <= 0 && T < Infinity) { this.mt = 0.32; this.audio.hit(propsOf(id).s, 0.7); this.models.chips(hit, 5); }
      if (m.progress >= 1 && (this.mode === 'survival' || this.useCd <= 0)) { this.breakBlock(hit.x, hit.y, hit.z, true); this.useCd = this.mode === 'creative' ? 0.16 : 0.05; this.mining = null; } }
    else { if (this.mining) { this.mining.progress -= dt * 3; if (this.mining.progress <= 0) this.mining = null; } this.mt = 0; }
    if (I.clicked[2]) this.useCd = 0; const def = held && ITEMS[held.item]; this.place = null;
    if (hit) { const id = hit.id; let use = null; if (isDoor(id)) use = NAME[id].includes('open') ? 'Close' : 'Open'; else if (id === B.chest) use = 'Open'; else if (id === B.furnace || id === B.furnace_lit) use = 'Use kiln'; else if (id === B.workbench) use = 'Craft'; else if (id === B.bedroll) use = 'Sleep'; else if (id === B.berry_bush) use = 'Pick berries';
      if (use) { this.promptText = `<kbd>Right mouse</kbd>${use}`; if (I.btn[2] && this.useCd <= 0 && !I.down('KeyC')) { this.useCd = 0.35; return this.useBlock(hit); } }
      if (def?.block !== undefined && !(use && !I.down('KeyC'))) { const c = this.placeCell(hit, def); if (c) { this.place = c; if (I.btn[2] && this.useCd <= 0) { this.useCd = 0.2; this.placeBlock(c, held); } } } }
    // eating: hold
    if (I.btn[2] && def?.food && !this.place && !this.promptText && (this.stats.food < 98 || def.food.health > 0 && this.stats.health < 99)) { this.using = (this.using || 0) + dt; this.eatT = (this.eatT || 0) - dt; if (this.eatT <= 0) { this.eatT = 0.27; this.audio.play('eat', 0.6); } if (this.using > 1.3) { this.using = 0; const f = def.food; this.stats.food = Math.min(100, this.stats.food + f.hunger); if (f.health < 0) this.hurt(-f.health, 'Raw meat did not agree with you.'); else this.stats.health = Math.min(100, this.stats.health + f.health); inv.useSel(); } } else this.using = 0;
    if (I.clicked[1] && hit && this.mode === 'creative') { const it = itemForBlock(hit.id); if (it) { const k = inv.slots.findIndex((s, i) => i < HOT && s?.item === it); if (k >= 0) inv.sel = k; else inv.slots[inv.sel] = { item: it, n: ITEMS[it].max }; inv.touch(); } }
  }
  wearHeld() { if (this.inv.wear()) { this.audio.play('snap', 0.8); this.ui.hint('Your tool wore out.', 2500); } }
  placeCell(hit, def) {
    const W = this.world, rep = id => !id || propsOf(id).fluid === 'water'; let x = hit.x, y = hit.y, z = hit.z; if (hit.id === B.mushroom) { } else { x += hit.face[0]; y += hit.face[1]; z += hit.face[2]; } if (y < 1 || y > 254) return null; if (!rep(W.getBlock(x, y, z)) && W.getBlock(x, y, z) !== B.mushroom) return null;
    let id = def.block, hi = 0; if (def.id === 'door') { const c = Math.cos(this.player.yaw); const z0 = Math.abs(c) > 0.707; id = z0 ? B.door_x_closed_lo : B.door_z_closed_lo; hi = id + 1; if (!rep(W.getBlock(x, y + 1, z)) || !this.solid(x, y - 1, z)) return null; }
    if (/^(mushroom|bedroll)$/.test(def.id) && !this.solid(x, y - 1, z)) return null; if (def.id === 'torch' && (!this.support(x, y, z) || W.getBlock(x, y, z) === B.water)) return null;
    const P = this.player, p = P.pos; for (const [yy, b0] of hi ? [[y, id], [y + 1, hi]] : [[y, id]]) for (const b of collisionBoxes(b0)) if (p[0] - 0.3 < x + b[3] && p[0] + 0.3 > x + b[0] && p[1] < yy + b[4] - 1e-3 && p[1] + P.h > yy + b[1] && p[2] - 0.3 < z + b[5] && p[2] + 0.3 > z + b[2]) return null; if (this.creatures.blocks(x, y, z)) return null; return { x, y, z, id, hi };
  }
  solid(x, y, z) { const b = collisionBoxes(this.world.getBlock(x, y, z)); return b.length > 0 && b[0][4] - b[0][1] > 0.95 && b[0][3] - b[0][0] > 0.95 && b[0][5] - b[0][2] > 0.95; }
  support(x, y, z) { return this.solid(x, y - 1, z) || this.solid(x + 1, y, z) || this.solid(x - 1, y, z) || this.solid(x, y, z + 1) || this.solid(x, y, z - 1); }
  placeBlock(c, held) { if (TURNS.has(c.id)) this.turns.set(c.x + ',' + c.y + ',' + c.z, (Math.round(Math.atan2(this.player.pos[0] - c.x - 0.5, this.player.pos[2] - c.z - 0.5) / (Math.PI / 2)) + 4) & 3); this.world.setBlock(c.x, c.y, c.z, c.id); if (c.hi) this.world.setBlock(c.x, c.y + 1, c.z, c.hi); this.audio.hit(propsOf(c.id).s, 1, 0.8); this.swing = 0.7; if (this.mode === 'survival') this.inv.useSel(); this.flags.placed = 1; if (c.id === B.torch) this.flags.torch = 1; if (c.id === B.workbench) this.flags.bench = 1; }
  breakBlock(x, y, z, byHand) {
    const W = this.world, id = W.getBlock(x, y, z); if (!id || id === B.bedrock) return; const held = this.inv.held; const cen = [x + 0.5, y + 0.5, z + 0.5]; this.models.burst(x, y, z, id); this.audio.hit(propsOf(id).s, 1.25, 0.72); W.setBlock(x, y, z, 0); this.turns.delete(x + ',' + y + ',' + z);
    if (isDoor(id)) { const lo = (id & 1) === 0, oy = lo ? y + 1 : y - 1; if (isDoor(W.getBlock(x, oy, z))) W.setBlock(x, oy, z, 0); }
    const bx = this.boxes.get(key3(x, y, z)); if (bx) { for (const s of bx.inv.slots) if (s) this.spawnDrop(s.item, s.n, cen, s.dur); this.boxes.delete(key3(x, y, z)); }
    if (this.mode === 'survival') { for (const [it, n] of dropFor(id, held?.item)) this.spawnDrop(it, n, cen); if (byHand && held && ITEMS[held.item].dur && propsOf(id).h > 0.15) this.wearHeld(); this.stats.food = Math.max(0, this.stats.food - 0.03); if (/log/.test(NAME[id])) this.flags.wood = 1; }
    for (const [dx, dy, dz] of [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0]]) { const q = W.getBlock(x + dx, y + dy, z + dz); if (!q) continue; if (q === B.torch && !this.support(x + dx, y + dy, z + dz)) this.breakBlock(x + dx, y + dy, z + dz); else if (dy === 1 && (q === B.mushroom || q === B.berry_bush || q === B.bedroll || (isDoor(q) && !(q & 1)))) this.breakBlock(x, y + 1, z); if (dy >= 0 && q === B.water) this.flow.push([x, y, z, 220]); }
  }
  useBlock(h) {
    const W = this.world, id = h.id; if (isDoor(id)) { const lo = (id & 1) === 0 ? h.y : h.y - 1; const base = id >= B.door_z_closed_lo ? B.door_z_closed_lo : B.door_x_closed_lo; const open = id - base >= 2; const n = base + (open ? 0 : 2); this.models.doorSwing(h.x, lo, h.z, open); W.setBlock(h.x, lo, h.z, n); W.setBlock(h.x, lo + 1, h.z, n + 1); this.audio.play(open ? 'door_close' : 'door_open'); this.unstick(); }
    else if (id === B.chest) this.openBox(key3(h.x, h.y, h.z), 'chest'); else if (id === B.furnace || id === B.furnace_lit) this.openBox(key3(h.x, h.y, h.z), 'kiln'); else if (id === B.workbench) this.openPack('workbench'); else if (id === B.bedroll) this.sleep(h);
    else if (id === B.berry_bush) { const n = 2 + Math.floor(Math.random() * 3); this.spawnDrop('berries', n, [h.x + 0.5, h.y + 0.7, h.z + 0.5]); this.audio.hit('leaves', 1); this.models.burst(h.x, h.y, h.z, B.berry_bush, 10); W.setBlock(h.x, h.y, h.z, 0); }
  }
  async sleep(h) { const t = this.env?.timeOfDay ?? 12; this.spawn = [h.x + 0.5, h.y + 0.2, h.z + 0.5]; if (t > 5.6 && t < 18.6) return this.ui.hint('You will wake here if you die. You can sleep once it is dark.', 3500); if (this.creatures.threatNear(this.player.pos, 16)) return this.ui.hint('Something is moving nearby. It is not safe to sleep.', 3500); this.state = 'sleep'; this.ui.fade(true); await new Promise(r => setTimeout(r, 1500)); if (t > 12) this.days++; this.env.setTime(6.35); this.lastDay = 6.35; this.creatures.clearThreats(); this.stats.health = Math.min(100, this.stats.health + 45); this.stats.food = Math.max(8, this.stats.food - 14); this.stats.stamina = 100; await new Promise(r => setTimeout(r, 500)); this.ui.fade(false); this.state = 'play'; this.save(true); }
  vitals(dt) {
    const s = this.stats, P = this.player; if (this.mode !== 'survival') { s.health = 100; s.food = 100; s.stamina = 100; s.breath = 100; return; } const run = P.sprint && P.moveAmt > 3;
    if (run) { s.stamina = Math.max(0, s.stamina - dt * 8); this.restT = 0; } else { this.restT = (this.restT || 0) + dt; if (this.restT > 0.7) s.stamina = Math.min(100, s.stamina + dt * (s.food > 20 ? 19 : 8)); } s.food = Math.max(0, s.food - dt * (run ? 0.17 : 0.062));
    if (s.food > 45 && this.sinceHurt > 5) s.health = Math.min(100, s.health + dt * 1.3); if (s.food <= 0) { this.starve = (this.starve || 0) + dt; if (this.starve > 3) { this.starve = 0; this.hurt(4, 'You starved.', true); } }
    if (P.headIn) { s.breath = Math.max(0, s.breath - dt * 5.2); if (s.breath <= 0) { this.drown = (this.drown || 0) + dt; if (this.drown > 1) { this.drown = 0; this.hurt(13, 'You ran out of air.'); } } } else s.breath = Math.min(100, s.breath + dt * 45); if (P.inLava) { this.burn = (this.burn || 0) + dt; if (this.burn > 0.3) { this.burn = 0; this.hurt(14, 'You burned.'); } }
  }
  hurt(n, why, soft) { if (this.mode !== 'survival' || this.state === 'dead') return; this.stats.health -= n; this.sinceHurt = 0; this.hurtT = Math.min(1, 0.35 + n / 40); if (!soft) this.player.landDip = 0.1; this.audio.play('hurt', 0.7); if (this.stats.health <= 0) { this.stats.health = 0; this.die(why); } }
  die(why) { if (this.state === 'pack') this.ui.show(null); this.state = 'dead'; this.input.unlock(); const p = this.player.pos; for (let i = 0; i < this.inv.slots.length; i++) { const s = this.inv.slots[i]; if (s) this.spawnDrop(s.item, s.n, [p[0], p[1] + 0.9, p[2]], s.dur, 1.6, 600); this.inv.slots[i] = null; } this.inv.touch(); this.ui.death(why); }
  async respawn() { this.stats = { health: 100, food: 80, stamina: 100, breath: 100 }; const s = this.spawn; this.ui.fade(true); this.input.lock(); await new Promise(r => setTimeout(r, 700)); this.player.teleport([s[0], s[1] + 0.05, s[2]]); this.creatures.clearThreats(); const t0 = performance.now(); while (!this.world.isLoaded(Math.floor(s[0]), Math.floor(s[2])) && performance.now() - t0 < 12000) await new Promise(r => setTimeout(r, 50)); this.player.pos[1] = Math.max(1, this.groundY(s[0], s[2], s[1] + 1)); this.unstick(); this.state = 'play'; this.ui.show(null); this.ui.fade(false); this.input.reset(); this.ui.hint('What you carried is still lying where you fell.', 5000); }
  // ---- items in the world
  spawnDrop(item, n, p, dur, spread = 1, life = 300) { if (!ITEMS[item] || n <= 0) return; const a = Math.random() * 6.28; this.drops.push({ item, n, dur, pos: [p[0], p[1], p[2]], vel: [Math.cos(a) * 0.9 * spread, 2.2, Math.sin(a) * 0.9 * spread], age: 0, life, rot: Math.random() * 6.28, on: false }); if (this.drops.length > 220) this.drops.shift(); }
  dropItem(item, n, thrown, dur) { const d = this.dir(), o = this.camera.pos; this.spawnDrop(item, n, [o[0] + d[0] * 0.5, o[1] - 0.3 + d[1] * 0.4, o[2] + d[2] * 0.5], dur); const q = this.drops[this.drops.length - 1]; q.vel = [d[0] * 4.5, d[1] * 4 + 1.6, d[2] * 4.5]; q.age = -1.2; }
  worldTick(dt) {
    const W = this.world, p = this.player.pos; const solidAt = (x, y, z) => { const id = W.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)); if (!id) return false; const b = collisionBoxes(id); return b.length > 0 && y - Math.floor(y) < b[0][4]; };
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.age += dt; const dx = p[0] - d.pos[0], dy = p[1] + 0.8 - d.pos[1], dz = p[2] - d.pos[2], r = Math.hypot(dx, dy, dz);
      if (d.age > 0.35 && r < 2.3 && this.state !== 'dead' && this.inv.fits(d.item)) { const k = dt * 9; d.pos[0] += dx * k; d.pos[1] += dy * k; d.pos[2] += dz * k; if (r < 0.65) { const left = this.inv.add(d.item, d.n, d.dur !== undefined ? { dur: d.dur } : undefined); if (left < d.n) { this.ui.toast(d.item, d.n - left); this.audio.play('pick', 0.5); } if (left) { d.n = left; d.age = -2; } else { this.drops.splice(i, 1); continue; } } }
      else { const wet = this.player.fluidAt(...d.pos) === 'water'; d.vel[1] += (wet ? 5 : -16) * dt; if (wet) { const f = Math.exp(-dt * 3); d.vel[0] *= f; d.vel[1] *= f; d.vel[2] *= f; } for (const a of [0, 2, 1]) { const q = [...d.pos]; q[a] += d.vel[a] * dt; if (solidAt(q[0], q[1] - 0.12, q[2])) { if (a === 1) { if (d.vel[1] < 0) { d.pos[1] = Math.max(d.pos[1] + d.vel[1] * dt, d.on ? d.pos[1] : -1e9); } d.vel[1] = d.vel[1] < -2 ? -d.vel[1] * 0.25 : 0; d.vel[0] *= Math.exp(-dt * 9); d.vel[2] *= Math.exp(-dt * 9); d.on = true; } else d.vel[a] = 0; } else d.pos[a] = q[a]; } if (solidAt(d.pos[0], d.pos[1] - 0.1, d.pos[2])) d.pos[1] += dt * 2.5; }
      if (d.age > d.life || d.pos[1] < -10) this.drops.splice(i, 1); }
    // kilns
    for (const [k, b] of this.boxes) if (b.kind === 'kiln') { const s = b.inv.slots, r = s[0] && SMELT[s[0].item], K = b.k; const ok = r && (!s[2] || (s[2].item === r[0] && s[2].n < 64)); if (K.burn <= 0 && ok && s[1] && ITEMS[s[1].item].fuel) { K.burn = ITEMS[s[1].item].fuel * 7; if (--s[1].n <= 0) s[1] = null; b.inv.touch(); } const lit = K.burn > 0; if (lit) K.burn -= dt; if (lit && ok) { K.prog += dt / r[1]; if (K.prog >= 1) { K.prog = 0; if (--s[0].n <= 0) s[0] = null; if (s[2]) s[2].n++; else s[2] = { item: r[0], n: 1 }; b.inv.touch(); } } else K.prog = Math.max(0, K.prog - dt * 0.3); if (lit !== b.lit) { b.lit = lit; const [x, y, z] = k.split(',').map(Number), id = W.getBlock(x, y, z); if (id === B.furnace || id === B.furnace_lit) W.setBlock(x, y, z, lit ? B.furnace_lit : B.furnace); } }
    // water runs into opened space at or below its level
    this.flowT = (this.flowT || 0) - dt; if (this.flow.length && this.flowT <= 0) { this.flowT = 0.12; const batch = this.flow.splice(0, 12); for (const [x, y, z, n] of batch) { if (n <= 0 || W.getBlock(x, y, z) !== 0) continue; const src = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => propsOf(W.getBlock(x + a, y + b, z + c)).fluid === 'water'); if (!src) continue; W.setBlock(x, y, z, B.water); if (W.getBlock(x, y - 1, z) === 0) this.flow.push([x, y - 1, z, n - 1]); else for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (W.getBlock(x + a, y, z + c) === 0) this.flow.push([x + a, y, z + c, n - 14]); } if (this.flow.length > 400) this.flow.length = 400; }
  }
  lights() { const L = this.dynamicLights; L.length = 0; const h = this.inv.held?.item; if (!(h === 'torch' && this.underwater) && (this.state === 'play' || this.state === 'pack' || this.state === 'photo' || (this.state === 'shot' && this.shot?.hold)) && h) { const c = h === 'torch' ? [1.7, 0.84, 0.28] : h === 'lantern' ? [2.2, 1.23, 0.53] : h === 'lamp' ? [2.6, 1.82, 1.1] : null; if (c) { const fl = h === 'torch' ? 0.9 + 0.1 * Math.sin(this.t * 11.3) * Math.sin(this.t * 7.1 + 1) + 0.05 * Math.sin(this.t * 23) : 1; const p = this.models.handLight || this.camera.pos; L.push({ x: p[0], y: p[1], z: p[2], color: c.map(v => v * fl), radius: h === 'torch' ? 18 : 24 }); } } }
  tutor() { // one quiet hint at a time, each only once per world
    if (this.mode !== 'survival' || this.t < (this.hintT || 0)) return; const f = this.flags, n = i => this.inv.count(i), hour = this.env?.timeOfDay ?? 12;
    const say = (k, text, s = 8) => { f[k] = 1; this.hintT = this.t + s + 1; this.ui.hint(text, s * 1000); };
    if (!f.h3 && hour > 17.2) say('h3', 'The light is going. Find or build shelter, and keep a torch close.');
    else if (!f.h7 && this.stats.food < 45) say('h7', 'You are getting hungry. Choose something to eat and hold the right mouse button.');
    else if (f.wood && !f.h1 && n('@logs') > 0) say('h1', 'Press E to open your pack. Saw the trunk into boards, then make a workbench.', 9);
    else if (!f.bench && !f.h5 && n('workbench') > 0) say('h5', 'Choose the workbench, then right-click the ground to put it down.');
    else if (f.bench && !f.h2) say('h2', 'Stand near the workbench and press E for tools, storage, doors and a kiln.', 9);
    else if (!f.h6 && n('cobble') >= 8 && !n('furnace')) say('h6', 'Eight rubble make a kiln at the workbench. It cooks food and melts ore.');
  }
  onCraft(item) { if (item.endsWith('_pick') && !this.flags.h4) { this.flags.h4 = 1; this.hintT = this.t + 9.6; setTimeout(() => this.ui.hint('With a pick you can take stone. Dark specks in the rock are coal, green ones are copper.', 8000), 600); } }
  // ---- photo mode
  enterPhoto() { const e = this.env, P = this.photoSet, c = this.camera; this.state = 'photo'; this.input.unlock(); P.time = e?.timeOfDay ?? 12; P.weather = e?.weather || 'fair'; P.focal = Math.round(12 / Math.tan(this.settings.fov * Math.PI / 360)); P.roll = 0; P.ev = 0; this.photoBack = { time: P.time, weather: P.weather }; const f = this.pick(c.pos, this.dir(), 400) || this.world.raycast?.(c.pos, this.dir(), 200); P.focus = f ? clamp(f.t, 0.3, 1000) : 1000; this.pc = { pos: [...c.pos], yaw: c.yaw, pitch: c.pitch, vel: [0, 0, 0] }; const R = this.renderer; if (R?.photo) { R.photo.on = true; } this.applyPhoto(); this.ui.photo(); }
  exitPhoto() { const R = this.renderer; if (R?.photo) { R.photo.on = false; R.photo.ev = 0; } const e = this.env; if (e && this.photoBack) { e.setTime?.(this.photoBack.time); if (e.weather !== this.photoBack.weather) e.setWeather?.(this.photoBack.weather, true); } this.resume(); }
  applyPhoto(k) {
    const P = this.photoSet, e = this.env, R = this.renderer; if (k === 'time') e?.setTime?.(P.time); if (k === 'weather') e?.setWeather?.(P.weather, true); const fov = 2 * Math.atan(12 / P.focal), ap = P.focal / 1000 / P.fstop / 2;
    if (R?.photo) Object.assign(R.photo, { aperture: P.fstop, focusDist: P.focus, ev: P.ev, target: 256 }); if (R?.photo && k) R.photo.accum = 0; this.pfov = fov; this.ui.photoUpd?.();
  }
  photoUpdate(dt) {
    const I = this.input, c = this.pc, P = this.photoSet; if (I.hit('Escape') || I.hit('KeyP')) return this.exitPhoto(); if (I.hit('KeyH')) this.ui.$('#photo').classList.toggle('noui'); const k = 0.0016 * this.settings.sens * Math.min(1, 35 / P.focal); if (I.dx || I.dy) { c.yaw += I.dx * k; c.pitch = clamp(c.pitch - I.dy * k * (this.settings.invertY ? -1 : 1), -1.55, 1.55); }
    const D = q => I.down(q) ? 1 : 0; const f = D('KeyW') - D('KeyS'), r = D('KeyD') - D('KeyA'), u = D('Space') - D('KeyC'), s = I.down('ShiftLeft') ? 14 : 3.2; const cp = Math.cos(c.pitch), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); const w = [(sy * cp * f + cy * r) * s, (Math.sin(c.pitch) * f + u) * s, (-cy * cp * f + sy * r) * s]; const a = 1 - Math.exp(-dt * 8); for (let i = 0; i < 3; i++) { c.vel[i] += (w[i] - c.vel[i]) * a; if (Math.abs(c.vel[i]) < 0.002) c.vel[i] = 0; const q = [...c.pos]; q[i] += c.vel[i] * dt; const id = this.world.getBlock(Math.floor(q[0]), Math.floor(q[1]), Math.floor(q[2])); if (!collisionBoxes(id).length) c.pos = q; else c.vel[i] = 0; }
    const sig = c.pos.map(v => v.toFixed(3)).join() + c.yaw.toFixed(4) + c.pitch.toFixed(4) + P.roll + this.pfov; if (sig !== this.psig) { this.psig = sig; if (this.renderer?.photo) this.renderer.photo.accum = 0; } Object.assign(this.camera, { pos: [...c.pos], yaw: c.yaw, pitch: c.pitch, roll: P.roll * Math.PI / 180, fov: this.pfov || 0.7 });
  }
  focusAt(u, v) { const c = this.camera, asp = innerWidth / innerHeight, t = Math.tan(c.fov / 2), cp = Math.cos(c.pitch), sp = Math.sin(c.pitch), sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), F = [sy * cp, sp, -cy * cp]; let R = [cy, 0, sy], U = [-sy * sp, cp, cy * sp]; const cr = Math.cos(c.roll || 0), sr = Math.sin(c.roll || 0); const R2 = R.map((q, i) => q * cr + U[i] * sr), U2 = U.map((q, i) => q * cr - R[i] * sr); const x = (u * 2 - 1) * t * asp, y = (1 - v * 2) * t; const d = F.map((q, i) => q + R2[i] * x + U2[i] * y), l = Math.hypot(...d), n = d.map(q => q / l); const h = this.world.raycast?.(c.pos, n, 230, { fluids: true }) || this.pick(c.pos, n, 60), an = this.creatures.pick(c.pos, n, 120); const dist = Math.min(h ? h.t : 1000, an ? an.hitT : 1000); this.photoSet.focus = clamp(dist / l, 0.3, 1000); this.applyPhoto('focus'); }
  async savePhoto(scale) { const m = this.ui.$('#pmsg'); m.textContent = 'Developing...'; try { const b = await this.renderer.capture({ scale }); const a = document.createElement('a'), d = new Date(), z = n => String(n).padStart(2, '0'); a.href = URL.createObjectURL(b); a.download = `Hollowmere ${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}.${z(d.getMinutes())}.${z(d.getSeconds())}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); this.lastPhoto = b; m.textContent = 'Saved to your Downloads folder.'; } catch (e) { m.textContent = 'Could not save this picture. Try a smaller size.'; console.warn('capture: ' + e.message); } }
}
