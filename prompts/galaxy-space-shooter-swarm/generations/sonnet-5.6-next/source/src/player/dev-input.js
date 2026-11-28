// WP-F DEV-ONLY keyboard/mouse input, installed only when engine.input (WP-A) is absent.  WASD thrust/strafe, Space/C up/down, Q/E roll, Shift boost, X brake,
// G gear, F assist, J cruise, V camera; mouse = pitch/yaw (click to lock the pointer).  Implements get(name) + inject({name:value}).
export function installDevInput(engine) {
  if (engine.input) return engine.input;
  const keys = new Set(), inj = {};
  const map = { thrustFwd: 'KeyW', thrustBack: 'KeyS', strafeL: 'KeyA', strafeR: 'KeyD', up: 'Space', down: 'KeyC', rollL: 'KeyQ', rollR: 'KeyE', boost: 'ShiftLeft', brake: 'KeyX', gear: 'KeyG', assist: 'KeyF', cruise: 'KeyJ', camera: 'KeyV' };
  let px = 0, py = 0;
  addEventListener('keydown', (e) => keys.add(e.code));
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('mousemove', (e) => { if (document.pointerLockElement) { px += e.movementX; py += e.movementY; } });
  addEventListener('click', () => { try { engine.canvas.requestPointerLock(); } catch (_) { /* headless */ } });
  const input = {
    inject(o) { for (const k in o) { if (o[k] === null || o[k] === undefined) delete inj[k]; else inj[k] = o[k]; } },
    get(name) {
      if (name in inj) return inj[name];
      if (name === 'pitch') return -Math.max(-1, Math.min(1, py * 0.02));
      if (name === 'yaw') return Math.max(-1, Math.min(1, px * 0.02));
      return keys.has(map[name]) ? 1 : 0;
    },
  };
  engine.input = input;
  engine.addSystem({ update() { px *= 0.6; py *= 0.6; } }, 1);
  return input;
}
