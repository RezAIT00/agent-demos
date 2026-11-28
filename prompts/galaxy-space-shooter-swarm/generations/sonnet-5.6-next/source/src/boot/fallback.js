// FALLBACK player used ONLY when WP-F's installPlayer is missing or failed: a kinematic ship (no flight model) + a chase camera, so the
// integrated build can still render orbit/approach shots and the title. Implements the §4.6 surface that main.js / scenarios touch.
import * as THREE from 'three';

export function installFallbackPlayer(engine, mods) {
  const ship = {
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), angVel: new THREE.Vector3(),
    mode: 'cruise', throttle: 0, boosting: false, gearDown: false, speed: 0, altitude: 0, nearest: null,
  };
  const stats = { hull: 100, hullMax: 100, shield: 100, shieldMax: 100, energy: 100, energyMax: 100, warpCharge: 0 };
  const player = {
    fallback: true, ship, stats, model: null, tier: 1,
    camera: { mode: 'chase', setMode(m) { this.mode = m; }, shake() {} },
    teleport(pos, quat, vel) { ship.pos.copy(pos); if (quat) ship.quat.copy(quat); if (vel) ship.vel.copy(vel); else ship.vel.set(0, 0, 0); },
    damage() {}, respawn() {},
    setTier(n) { player.tier = n; buildModel(); },
    autopilot: { goTo() {}, descendTo() {}, orbit() {}, hover() {}, release() {} },
  };
  const chase = new THREE.Vector3(0, 7, 38);
  function buildModel() {
    try {
      if (player.model) { engine.scene.remove(player.model.group); if (player.model.dispose) player.model.dispose(); player.model = null; }
      if (mods && mods.ship && mods.ship.buildPlayerShip) {
        player.model = mods.ship.buildPlayerShip({ tier: player.tier, seed: 1 });
        engine.scene.add(player.model.group);
        if (player.model.chaseOffset) chase.copy(player.model.chaseOffset);
      }
    } catch (e) { console.warn('[ascendant] fallback ship model failed: ' + (e && e.message)); player.model = null; }
  }
  buildModel();
  const q = new THREE.Quaternion(), v = new THREE.Vector3();
  engine.addSystem({
    update(dt) { ship.pos.addScaledVector(ship.vel, dt); ship.speed = ship.vel.length(); },
    sync(e) {
      const m = player.model; if (!m) return;
      e.rel(ship.pos, m.group.position); m.group.quaternion.copy(ship.quat);
      if (m.update) m.update(e.dt, e);
    },
  }, 20);
  engine.addSystem({
    update(dt, e) {
      v.copy(chase).applyQuaternion(ship.quat);
      e.camPos.copy(ship.pos).add(v);
      q.copy(ship.quat); e.camQuat.copy(q); e.fov = 60;
    },
  }, 40);
  engine.player = player;
  return player;
}
