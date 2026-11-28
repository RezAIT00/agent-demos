// Input (WP-A): keyboard + mouse + pointer lock + gamepad -> a named ACTION map, with inject() for scripted/deterministic control.
//
//   engine.input.get('pitch')        -> number. Digital actions: 0|1. Analog axes: -1..1  (pitch +1 = nose up, yaw +1 = turn right, roll +1 = roll right)
//   engine.input.axis(a, b)          -> get(b) - get(a)   e.g. axis('strafeL','strafeR'), axis('down','up'), axis('thrustBack','thrustFwd')
//   engine.input.down(name)          -> get(name) > 0.5     pressed(name) -> went down THIS frame     released(name) -> went up THIS frame
//   engine.input.actions             -> live object { thrustFwd: 0, pitch: 0.3, ... } (read-only for you)
//   engine.input.inject({ boost: 1, pitch: -0.4 })   scripted override (wins over devices). inject({boost:null}) releases one, clearInject() all.
//   engine.input.mouse               -> { dx, dy (pixels moved THIS frame), x, y (client px), locked, buttons }
//   engine.input.on('pause', fn)     -> fired on the press edge of an action (also: engine.on('input:'+name, fn))
//   engine.input.setBinding(action, ['KeyW','ArrowUp', 'Mouse0'])   rebind;   engine.input.bindings   current map
//   engine.input.enabled = false     ignore devices (menus); inject still works.     engine.input.requestPointerLock()
// The mouse acts as a virtual stick for pitch/yaw: motion adds to a stick that relaxes with time constant `mouseRelax`, so flight code
// just multiplies get('pitch') by a rotation rate. Everything is frame-based (update(dt) runs at system order 0) -> deterministic with inject().

export const ACTIONS = ['thrustFwd', 'thrustBack', 'strafeL', 'strafeR', 'up', 'down', 'rollL', 'rollR', 'pitch', 'yaw', 'boost', 'brake', 'fire1', 'fire2',
  'target', 'gear', 'map', 'upgrades', 'pause', 'assist', 'cruise', 'warp', 'interact', 'camera'];
export const AXES = new Set(['pitch', 'yaw']);

export const DEFAULT_BINDINGS = {
  thrustFwd: ['KeyW'], thrustBack: ['KeyS'], strafeL: ['KeyA'], strafeR: ['KeyD'],
  up: ['Space'], down: ['ControlLeft', 'KeyC'], rollL: ['KeyQ'], rollR: ['KeyE'],
  boost: ['ShiftLeft'], brake: ['KeyX'], fire1: ['Mouse0'], fire2: ['Mouse2'],
  target: ['KeyT'], gear: ['KeyG'], map: ['KeyM'], upgrades: ['KeyU'], pause: ['Escape', 'KeyP'], assist: ['KeyZ'],
  cruise: ['KeyV'], warp: ['KeyJ'], interact: ['KeyF'], camera: ['Tab', 'Backquote'],
  // pitch / yaw also accept keys (digital +-1); the mouse stick and gamepad right stick add on top
  pitchUp: ['ArrowUp'], pitchDown: ['ArrowDown'], yawLeft: ['ArrowLeft'], yawRight: ['ArrowRight'],
};
// Standard-mapping gamepad buttons -> actions; sticks handled separately.
const PAD_BUTTONS = { 0: 'boost', 1: 'brake', 2: 'target', 3: 'interact', 4: 'rollL', 5: 'rollR', 6: 'fire2', 7: 'fire1', 8: 'map', 9: 'pause',
  10: 'cruise', 11: 'camera', 12: 'up', 13: 'down', 14: 'assist', 15: 'gear' };

export class Input {
  constructor(engine, { target } = {}) {
    this.engine = engine;
    this.target = target || (typeof window !== 'undefined' ? window : null);
    this.canvas = engine && engine.canvas ? engine.canvas : null;
    this.enabled = true;
    this.sensitivity = 0.0035;      // stick units per mouse pixel
    this.mouseRelax = 0.12;         // seconds: the mouse stick decays toward 0 with this time constant
    this.invertY = false;
    this.deadzone = 0.12;
    this.bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS));
    this.actions = {};
    for (const a of ACTIONS) this.actions[a] = 0;
    this._prev = {}; for (const a of ACTIONS) this._prev[a] = 0;
    this._pressed = {}; this._released = {};
    this._inject = {};
    this._raw = {}; for (const a of ACTIONS) this._raw[a] = 0;
    this._padBtn = {}; this._probe = 0;
    this._keys = new Set();          // currently held KeyboardEvent.code / 'Mouse0'..
    this._handlers = new Map();
    this.mouse = { dx: 0, dy: 0, x: 0, y: 0, locked: false, buttons: 0 };
    this._stick = { x: 0, y: 0 };
    this._acc = { dx: 0, dy: 0 };
    this.pad = { connected: false };
    this.autoLock = true;            // click on the canvas locks the pointer (when enabled)
    this.order = 0;
    this._bound = false;
    this._attach();
  }

  // ---- queries ---------------------------------------------------------------------------------------------------------------
  get(name) { const v = this.actions[name]; return v === undefined ? 0 : v; }
  axis(neg, pos) { return this.get(pos) - this.get(neg); }
  down(name) { return this.get(name) > 0.5; }
  pressed(name) { return !!this._pressed[name]; }
  released(name) { return !!this._released[name]; }
  /** Subscribe to the press edge of an action. Returns an unsubscribe fn. */
  on(name, fn) { return this.engine.on('input:' + name, fn); }

  // ---- scripting -------------------------------------------------------------------------------------------------------------
  inject(map) { for (const k in map) { if (map[k] === null || map[k] === undefined) delete this._inject[k]; else this._inject[k] = +map[k]; } return this; }
  clearInject() { this._inject = {}; return this; }
  setBinding(action, codes) { this.bindings[action] = Array.isArray(codes) ? codes.slice() : [codes]; }
  requestPointerLock() { const c = this.canvas; if (c && c.requestPointerLock && !this.mouse.locked) { try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* needs a user gesture */ } } }
  requestLock() { this.requestPointerLock(); }   // alias (WP-H calls this name)
  exitPointerLock() { if (typeof document !== 'undefined' && document.exitPointerLock) document.exitPointerLock(); }

  // ---- DOM events ------------------------------------------------------------------------------------------------------------
  _attach() {
    if (this._bound || !this.target || typeof window === 'undefined') return;
    this._bound = true;
    const add = (t, ev, fn, opts) => { t.addEventListener(ev, fn, opts); this._handlers.set(ev + (t === document ? ':d' : ''), [t, ev, fn, opts]); };
    const blockKey = (code) => code === 'Tab' || code === 'Space' || code.startsWith('Arrow') || code === 'Backquote';
    add(window, 'keydown', (e) => {
      if (!this.enabled) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      this._keys.add(e.code);
      // stop the browser scrolling / tabbing / ctrl-W'ing during play, but never steal Tab/Space/arrows from a focused menu button or field
      if ((blockKey(e.code) || (e.code === 'KeyW' && e.ctrlKey)) && (this.mouse.locked || e.target === document.body || e.target === this.canvas || e.target === document.documentElement)) e.preventDefault();
    });
    add(window, 'keyup', (e) => { this._keys.delete(e.code); });
    add(window, 'blur', () => { this._keys.clear(); this.mouse.buttons = 0; });
    add(window, 'mousemove', (e) => {
      this.mouse.x = e.clientX; this.mouse.y = e.clientY;
      if (!this.enabled) return;
      const dx = e.movementX || 0, dy = e.movementY || 0;
      if (this.mouse.locked) { this._acc.dx += dx; this._acc.dy += dy; }
    });
    add(window, 'mousedown', (e) => {
      if (!this.enabled) return;
      this._keys.add('Mouse' + e.button); this.mouse.buttons |= 1 << e.button;
      if (this.autoLock && !this.mouse.locked && e.target === this.canvas) this.requestPointerLock();
    });
    add(window, 'mouseup', (e) => { this._keys.delete('Mouse' + e.button); this.mouse.buttons &= ~(1 << e.button); });
    add(window, 'contextmenu', (e) => { if (this.mouse.locked || (this.canvas && e.target === this.canvas)) e.preventDefault(); });
    add(document, 'pointerlockchange', () => {
      const was = this.mouse.locked;
      this.mouse.locked = document.pointerLockElement === this.canvas;
      // browsers swallow Esc while the pointer is locked: these events are how the game learns the player wants out (open the pause menu on 'lost')
      if (this.engine && was !== this.mouse.locked) this.engine.emit(this.mouse.locked ? 'pointerlock:gained' : 'pointerlock:lost');
    });
    add(window, 'gamepadconnected', () => { this.pad.connected = true; });
    add(window, 'gamepaddisconnected', () => { this.pad.connected = false; });
  }
  dispose() { for (const [t, ev, fn, opts] of this._handlers.values()) t.removeEventListener(ev, fn, opts); this._handlers.clear(); this._bound = false; }

  // ---- per-frame ---------------------------------------------------------------------------------------------------------------
  _key(name) { const c = this.bindings[name]; if (!c) return 0; const held = this._keys; for (let i = 0; i < c.length; i++) if (held.has(c[i])) return 1; return 0; }
  _dz(v) { const d = this.deadzone; return Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d); }

  /** Engine system hook (order 0). Computes every action for this frame (allocation-free once warmed up). */
  update(dt) {
    const A = this.actions, raw = this._raw, on = this.enabled;

    // mouse -> virtual stick (relaxes with time constant mouseRelax; fully frame-based)
    const m = this.mouse; m.dx = on ? this._acc.dx : 0; m.dy = on ? this._acc.dy : 0; this._acc.dx = 0; this._acc.dy = 0;
    const s = this._stick, relax = dt > 0 ? Math.exp(-dt / Math.max(1e-3, this.mouseRelax)) : 1;
    s.x = clamp1(s.x * relax + m.dx * this.sensitivity); s.y = clamp1(s.y * relax + m.dy * this.sensitivity * (this.invertY ? -1 : 1));
    if (!on) { s.x = s.y = 0; }

    // gamepad (navigator.getGamepads() allocates: only poll when one was seen, or probe every 32 frames until one shows up)
    let px = 0, py = 0, lx = 0, ly = 0; const padBtn = this._padBtn;
    for (const kk in padBtn) padBtn[kk] = 0;
    if (on && typeof navigator !== 'undefined' && navigator.getGamepads && (this.pad.connected || (this._probe++ & 31) === 0)) {
      const pads = navigator.getGamepads();
      let found = false;
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i]; if (!gp || !gp.connected) continue;
        lx = this._dz(gp.axes[0] || 0); ly = this._dz(gp.axes[1] || 0); px = this._dz(gp.axes[2] || 0); py = this._dz(gp.axes[3] || 0);
        for (const bi in PAD_BUTTONS) { const b = gp.buttons[bi]; if (b && (b.pressed || b.value > 0.5)) padBtn[PAD_BUTTONS[bi]] = 1; }
        found = true; break;
      }
      this.pad.connected = found;
    }

    for (let i = 0; i < ACTIONS.length; i++) { const a = ACTIONS[i]; if (!AXES.has(a)) raw[a] = on ? Math.max(this._key(a), padBtn[a] || 0) : 0; }
    raw.thrustFwd = Math.max(raw.thrustFwd, on ? Math.max(0, -ly) : 0);
    raw.thrustBack = Math.max(raw.thrustBack, on ? Math.max(0, ly) : 0);
    raw.strafeL = Math.max(raw.strafeL, on ? Math.max(0, -lx) : 0);
    raw.strafeR = Math.max(raw.strafeR, on ? Math.max(0, lx) : 0);
    raw.pitch = on ? clamp1(-s.y + (this._key('pitchUp') - this._key('pitchDown')) - py * (this.invertY ? -1 : 1)) : 0;   // mouse up (negative dy) = nose up
    raw.yaw = on ? clamp1(s.x + (this._key('yawRight') - this._key('yawLeft')) + px) : 0;

    // injected values win
    for (const key in this._inject) raw[key] = this._inject[key];

    for (let i = 0; i < ACTIONS.length; i++) {
      const a = ACTIONS[i], v = raw[a] || 0, prev = this._prev[a];
      A[a] = v;
      const dn = v > 0.5, was = prev > 0.5;
      this._pressed[a] = dn && !was; this._released[a] = !dn && was;
      if (dn && !was && this.engine) this.engine.emit('input:' + a, a);
      this._prev[a] = v;
    }
  }
}
function clamp1(v) { return v < -1 ? -1 : v > 1 ? 1 : v; }
