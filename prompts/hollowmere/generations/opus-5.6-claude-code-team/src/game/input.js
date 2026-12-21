// Keyboard, mouse, pointer lock. Tests call setKey / look / mouse directly. OWNER: agent C.
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.pressed = new Set(); this.btn = [false, false, false]; this.clicked = [false, false, false]; this.dx = 0; this.dy = 0; this.wheel = 0; this.locked = false; this.virtual = false; this.enabled = true;
    this.onLock = null; this.onKey = null; this.lastMove = 0;
    const typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '');
    addEventListener('keydown', e => { if (typing(e)) return; if (['Tab', 'Space', 'F3', 'F2', 'ArrowUp', 'ArrowDown', 'Slash', 'AltLeft'].includes(e.code)) e.preventDefault(); if (e.repeat) return; this.setKey(e.code, true); });
    addEventListener('keyup', e => { this.setKey(e.code, false); });
    addEventListener('blur', () => this.reset());
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === this.el; if (was !== this.locked) { this.reset(); this.onLock?.(this.locked); } });
    document.addEventListener('pointerlockerror', () => {});
    addEventListener('mousemove', e => { if (!this.locked) return; const mx = e.movementX, my = e.movementY; if (Math.abs(mx) > 700 || Math.abs(my) > 700) return; this.look(mx, my); });
    addEventListener('mousedown', e => { if (this.locked) { e.preventDefault(); this.mouse(e.button, true); } });
    addEventListener('mouseup', e => { this.mouse(e.button, false); });
    addEventListener('wheel', e => { if (this.locked) { this.wheel += Math.sign(e.deltaY); e.preventDefault(); } }, { passive: false });
    addEventListener('contextmenu', e => { if (this.locked || e.target === this.el) e.preventDefault(); });
  }
  setKey(code, down) { if (down) { if (!this.keys.has(code)) { this.pressed.add(code); this.onKey?.(code); } this.keys.add(code); } else this.keys.delete(code); }
  look(dx, dy) { this.dx += dx; this.dy += dy; }
  mouse(b, down) { if (down && !this.btn[b]) this.clicked[b] = true; this.btn[b] = !!down; }
  down(c) { return this.keys.has(c); }
  hit(c) { return this.pressed.has(c); }
  reset() { this.keys.clear(); this.pressed.clear(); this.btn.fill(false); this.clicked.fill(false); this.dx = this.dy = this.wheel = 0; }
  endFrame() { this.pressed.clear(); this.clicked.fill(false); this.dx = this.dy = this.wheel = 0; }
  async lock() { if (this.locked) return; try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); if (p?.catch) await p.catch(() => this.el.requestPointerLock()?.catch?.(() => {})); } catch { try { this.el.requestPointerLock(); } catch {} } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
}
