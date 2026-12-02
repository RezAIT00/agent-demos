// ---------------------------------------------------------------------------------------------
// INPUT: pointer lock, remappable keys, mouse buttons and wheel, Keyboard Lock in fullscreen.
// ---------------------------------------------------------------------------------------------
const KEY_ACTIONS = [
  ['forward', 'Walk forward'], ['back', 'Walk back'], ['left', 'Strafe left'], ['right', 'Strafe right'], ['jump', 'Jump · swim up'], ['sneak', 'Sneak'], ['sprint', 'Sprint'],
  ['inventory', 'Satchel'], ['drop', 'Drop item'], ['offhand', 'Swap to off hand'], ['chat', 'Chat and commands'], ['command', 'Command line'], ['milestones', 'Milestones'], ['atlas', 'Realm Atlas'],
  ['lensWheel', 'Lens wheel (hold)'], ['lensPrev', 'Previous Lens'], ['lensNext', 'Next Lens'], ['cutaway', 'Cutaway view (Blueprint)'], ['hideUI', 'Hide interface'], ['screenshot', 'Screenshot'], ['debug', 'Debug overlay'], ['perspective', 'Change camera']];
const DEFAULT_KEYS = { forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sneak: 'ShiftLeft', sprint: 'ControlLeft', inventory: 'KeyE', drop: 'KeyQ', offhand: 'KeyF', chat: 'KeyT', command: 'Slash', milestones: 'KeyJ', atlas: 'KeyM', lensWheel: 'KeyL', lensPrev: 'BracketLeft', lensNext: 'BracketRight', cutaway: 'KeyC', hideUI: 'F1', screenshot: 'F2', debug: 'F3', perspective: 'F5' };
const LENS_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];

class Input {
  constructor(game, canvas) {
    this.game = game; this.canvas = canvas; this.down = new Set(); this.buttons = [false, false, false]; this.pressed = [false, false, false];
    this.sprintTap = 0; this.jumpTap = 0; this.sprintLatch = false; this.virtual = {};
    document.addEventListener('keydown', (e) => this.key(e, true));
    document.addEventListener('keyup', (e) => this.key(e, false));
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (this.game.audio) this.game.audio.unlock();
      if (!this.game.playing || this.game.ui.isOpen()) return;
      if (!this.locked) { this.capture(); return; }
      this.buttons[e.button] = true; this.pressed[e.button] = true;
      if (e.button === 1) this.pickBlock();
    });
    window.addEventListener('mouseup', (e) => { this.buttons[e.button] = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (!this.locked || !this.game.playing || this.game.ui.isOpen()) return;
      const p = this.game.player, S = this.game.settings;
      const k = 0.0022 * S.sensitivity;
      p.yaw -= e.movementX * k; p.pitch -= e.movementY * k * (S.invertY ? -1 : 1);
      p.pitch = PH.clamp(p.pitch, -1.5605, 1.5605);
    });
    document.addEventListener('wheel', (e) => {
      if (!this.game.playing || this.game.ui.isOpen() || !e.deltaY) return;
      const p = this.game.player;
      if (this.game.photo) { this.game.photo.fov = PH.clamp(this.game.photo.fov + Math.sign(e.deltaY) * 4, 15, 110); return; }
      p.sel = (p.sel + Math.sign(e.deltaY) + 9) % 9;
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === this.canvas;
      if (was && !this.locked) {
        this.buttons = [false, false, false];
        if (this.game.playing && !this.game.ui.isOpen() && !this.expectUnlock && !this.chatting) this.game.ui.open('pause');
      }
      this.expectUnlock = false;
    });
    window.addEventListener('blur', () => { this.down.clear(); this.buttons = [false, false, false]; });
    this.chat = game.ui.chatInput;
    this.chat.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { const v = this.chat.value.trim(); this.closeChat(); if (v) this.game.command(v); }
      else if (e.key === 'Escape') this.closeChat();
      else if (e.key === 'ArrowUp') { this.chat.value = this.lastChat || ''; e.preventDefault(); }
      else if (e.key === 'Tab') { e.preventDefault(); this.chat.value = this.game.complete(this.chat.value); }
    });
  }
  capture() { if (this.game.playing && !this.game.noPointerLock && this.canvas.requestPointerLock) { try { const r = this.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (e) { /* not permitted yet */ } } }
  release() { if (this.locked) { this.expectUnlock = true; document.exitPointerLock(); } }
  openChat(prefix) { this.chatting = true; this.release(); this.chat.style.display = 'block'; this.chat.value = prefix || ''; this.down.clear(); setTimeout(() => this.chat.focus(), 10); }
  closeChat() { if (this.chat.value.trim()) this.lastChat = this.chat.value; this.chatting = false; this.chat.style.display = 'none'; this.chat.blur(); this.capture(); }
  is(action) { return this.down.has(this.game.keys[action]) || !!this.virtual[action]; }
  state() {
    const sneakKey = this.game.keys.sneak, alt = sneakKey === 'ShiftLeft' && this.down.has('ShiftRight');
    if (!this.is('forward')) this.sprintLatch = false;
    return { f: this.is('forward'), b: this.is('back'), l: this.is('left'), r: this.is('right'), jump: this.is('jump'), sneak: this.is('sneak') || alt, sprint: this.is('sprint') || this.sprintLatch };
  }
  pickBlock() {
    const p = this.game.player, t = p.target;
    if (!t) return;
    const name = PH.BLOCKS[this.game.world.id(t.x, t.y, t.z)].name;
    const item = ITEMS[name] ? name : name === 'spark_wire' ? 'sparkdust' : null;
    if (!item) return;
    const at = p.inv.slots.findIndex((s, i) => i < 9 && s && s.name === item);
    if (at >= 0) p.sel = at;
    else if (p.creative) p.inv.set(p.sel, mkStack(item, 1));
    else { const k = p.inv.slots.findIndex((s, i) => i >= 9 && i < 36 && s && s.name === item); if (k >= 0) { const tmp = p.inv.get(p.sel); p.inv.set(p.sel, p.inv.get(k)); p.inv.set(k, tmp); } }
  }
  key(e, isDown) {
    const g = this.game, K = g.keys, code = e.code;
    if (isDown && g.audio) g.audio.unlock();
    if (this.chatting) return;
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT');
    if (!isDown) {
      this.down.delete(code);
      if (code === K.lensWheel && g.ui.screen && g.ui.screen.name === 'lenswheel') g.ui.screen.commit();
      return;
    }
    if (/^F[1-5]$/.test(code) || (e.ctrlKey && /^Key[WSDQAE]$/.test(code))) e.preventDefault();
    if (g.credits && g.credits.active && (code === 'Escape' || code === 'Space' || code === 'Enter')) { g.credits.skip(); return; }
    if (g.bosses && g.bosses.intro && (code === 'Space' || code === 'Escape' || code === 'Enter')) { g.bosses.skipIntro(); e.preventDefault(); return; }
    if (g.ui.isOpen()) {
      const name = g.ui.screen.name;
      if (typing && code !== 'Escape') return;
      if (code === 'Escape') { e.preventDefault(); if (name === 'title' || name === 'death') return; if (!g.playing) { g.ui.open('title'); return; } g.ui.close(); }
      else if (code === K.inventory && g.playing && !['pause', 'settings', 'controls', 'death', 'sign', 'book'].includes(name)) { e.preventDefault(); g.ui.close(); }
      else if (code === K.atlas && name === 'atlas') { e.preventDefault(); g.ui.close(); }
      return;
    }
    if (!g.playing) return;
    if (code === 'Tab' || code === 'Space' || code === 'Slash') e.preventDefault();
    const repeat = e.repeat || this.down.has(code);
    this.down.add(code);
    if (repeat) return;
    const now = performance.now(), p = g.player;
    if (code === K.forward) { if (now - this.sprintTap < 280) this.sprintLatch = true; this.sprintTap = now; }
    if (code === K.jump) {
      if (now - this.jumpTap < 300) { if (p.creative) { p.flying = !p.flying; p.vy = 0; } this.jumpTap = 0; } else this.jumpTap = now;
      if (!p.onGround && !p.flying && !p.inWater && p.vy < -2 && p.glider()) { p.gliding = !p.gliding; if (p.gliding) { g.sound('glide', p); g.emit('glide', {}); } }
    }
    const li = LENS_KEYS.indexOf(code);
    if (li >= 0 && LENSES[li]) { if (g.settings.unify) g.switchLens(LENSES[li].id); else g.toast('Every Realm wears its own Lens. Turn on "Unify the world in one Lens" in Settings to choose one.'); return; }
    if (code === 'Escape') g.ui.open('pause');
    else if (code === K.inventory) { if (!p.spectator) g.ui.open('inventory'); }
    else if (code === K.drop) { const s = p.inv.take(p.sel, e.ctrlKey ? 64 : 1); if (s) p.dropStack(s); }
    else if (code === K.offhand) { const a = p.inv.get(p.sel), b = p.inv.get(40); p.inv.set(p.sel, b); p.inv.set(40, a); }
    else if (code === K.chat) { e.preventDefault(); this.openChat(''); }
    else if (code === K.command) { e.preventDefault(); this.openChat('/'); }
    else if (code === K.milestones) g.ui.open('milestones');
    else if (code === K.atlas) g.ui.open('atlas');
    else if (code === K.lensWheel) { if (g.settings.unify) g.ui.open('lenswheel'); else g.toast('Lenses belong to the Realms now. "Unify the world in one Lens" in Settings brings the wheel back.'); }
    else if (code === K.lensPrev) { if (g.settings.unify) g.cycleLens(-1); }
    else if (code === K.lensNext) { if (g.settings.unify) g.cycleLens(1); }
    else if (code === K.cutaway) g.toggleCutaway();
    else if (code === K.hideUI) g.ui.setHidden(!g.ui.hidden);
    else if (code === K.screenshot) g.screenshot();
    else if (code === K.debug) { g.ui.debugOn = !g.ui.debugOn; g.ui.debug.style.display = g.ui.debugOn ? 'block' : 'none'; }
    else if (code === K.perspective) g.thirdPerson = ((g.thirdPerson || 0) + 1) % 3;
    else if (code === 'KeyP' && p.spectator) g.togglePhoto();
  }
}
