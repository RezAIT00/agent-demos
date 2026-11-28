// WP-G2 dev scene with fakes: world (planet + moon + a real D2 asteroid belt), input, game state (credits/resources from 'loot'), DOM objective panel.
// Params: shot=scan|mine|obj  hold=<frame the interact/fire2 key goes down>  sim="kill:4,scan:1"  danger=0..1  seed  cam=chase|side|front  frames
import * as THREE from 'three';
import { boot } from '../dev/boot.js';
import { installCombat } from '../combat/index.js';
import { addBackdrop, makeFakePlayer, addCamera, lookQuat } from '../combat/g_dev_kit.js';
import { AsteroidBelt } from '../sky/belt.js';
import { installMissions } from './index.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

boot(async (engine, p) => {
  const shot = p.shot || 'scan', seed = +(p.seed || 5), danger = p.danger != null ? +p.danger : 0.6, hold = +(p.hold || 12);
  addBackdrop(engine, { seed });
  engine.post.exposure = +(p.exp || 0.9);
  // ---- fakes ----------------------------------------------------------------------------------------------------------------------------
  const act = {}; window.__act = act;
  engine.input = { actions: act, get: (n) => act[n] || 0, pressed: () => false, down: (n) => (act[n] || 0) > 0.5, bindings: { interact: ['KeyF'] } };
  const game = { credits: 0, resources: { ore: 0, crystal: 0, salvage: 0, data: 0 }, kills: 0, mods: () => ({ damage: 1, magnet: 1 }) };
  engine.on('loot', (e) => { if (e.kind === 'credits') game.credits += e.amount; else game.resources[e.kind] = (game.resources[e.kind] || 0) + e.amount; });
  engine.on('enemy:destroyed', () => game.kills++);
  engine.game = game;
  const star = { id: 's0', kind: 'star', desc: { name: 'Auralis' }, centerUniv: V(0, 0, 0), radius: 7e8, parts: {} };
  const planet = { id: 's0.p1', kind: 'planet', desc: { name: 'Elysia', type: 'terran' }, centerUniv: V(0, 0, -3e7), radius: 3e6, parts: {} };
  const moon = { id: 's0.p1.m1', kind: 'moon', desc: { name: 'Elysia I', type: 'barren' }, centerUniv: V(2e7, 0, -4.4e7), radius: 9e5, parts: {} };
  const beltBody = { id: 's0.belt0', kind: 'belt', desc: { name: 'Kessel Drift', inner: 4e9, outer: 6e9, count: 6000, seed: 777 }, centerUniv: V(0, 0, 0), parts: {}, radius: 6e9 };
  const belt = new AsteroidBelt(engine, beltBody); engine.addSystem(belt); beltBody.parts.belt = belt;
  engine.world = { system: { desc: { id: 7, seed: 1234, name: 'AURALIS', danger } }, bodies: [star, planet, moon], belts: [beltBody] };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(planet.radius, 64, 32), new THREE.MeshStandardMaterial({ color: 0x3f86c4, roughness: 0.85 }));
  const mesh2 = new THREE.Mesh(new THREE.SphereGeometry(moon.radius, 32, 16), new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.95 }));
  engine.scene.add(mesh, mesh2);
  engine.addSystem({ order: 60, sync(e) { e.rel(planet.centerUniv, mesh.position); e.rel(moon.centerUniv, mesh2.position); } });

  const player = makeFakePlayer(engine, { pos: shot === 'mine' ? [5e9, 0, 0] : [0, 0, 0] });
  const combat = installCombat(engine, { seed, director: false });
  const missions = installMissions(engine, {});
  const ship = player.ship;
  addCamera(engine, { mode: p.cam || (shot === 'mine' ? 'side' : 'chase'), dist: shot === 'mine' ? 34 : 40 });

  // ---- dev HUD panel (stand-in for WP-H's objective slot) -------------------------------------------------------------------------------
  const panel = document.createElement('div');
  panel.style.cssText = "position:fixed;left:18px;top:18px;width:300px;padding:10px 12px;background:rgba(6,20,32,.72);border:1px solid rgba(120,220,255,.35);color:#bfeeff;font:600 12px 'Segoe UI',system-ui,sans-serif;letter-spacing:.06em;pointer-events:none;z-index:50";
  document.body.appendChild(panel);
  let last = '';
  const draw = () => {
    const rows = missions.current.map((o) => `<div style="margin:5px 0"><div style="display:flex;justify-content:space-between;${o.done ? 'opacity:.55;text-decoration:line-through' : ''}"><span>${o.text}</span><b>${o.done ? '✓ ' : ''}${Math.round(o.progress)}/${o.goal}</b></div><div style="height:3px;background:rgba(120,220,255,.18)"><div style="height:3px;width:${(100 * o.progress / o.goal) | 0}%;background:#7fe8ff"></div></div><div style="font-size:10px;opacity:.6">+${o.reward.credits} CR${o.reward.kind ? ' +' + o.reward.amount + ' ' + o.reward.kind.toUpperCase() : ''}</div></div>`).join('');
    const html = `<div style="opacity:.7;font-size:10px;margin-bottom:4px">OBJECTIVES · DANGER ${(danger * 100) | 0}%</div>${rows}<div style="margin-top:8px;font-size:11px;opacity:.85">CR ${game.credits}  ORE ${game.resources.ore}  CRYSTAL ${game.resources.crystal}  DATA ${game.resources.data}  SALVAGE ${game.resources.salvage}</div>`;
    if (html !== last) { last = html; panel.innerHTML = html; }
  };

  // ---- scripted scenario -----------------------------------------------------------------------------------------------------------------
  let n = 0;
  engine.addSystem({ order: 19, update(dt) {
    if (!(dt > 0)) return; n++;
    const st = player.stats; st.energy = st.energyMax; st.shield = st.shieldMax; st.hull = st.hullMax;
    if (shot === 'mine' && n === 4) {
      const rocks = belt.nearby(ship.pos, 3000).filter((r) => r.radius > 24 && r.radius < 70).sort((a, b) => a.pos.distanceTo(ship.pos) - b.pos.distanceTo(ship.pos));
      const r = rocks[0];
      if (r) { const d = ship.pos.clone().sub(r.pos).normalize(); ship.pos.copy(r.pos).addScaledVector(d, r.radius + 110); lookQuat(ship.quat, d.clone().negate()); window.__rock = { id: r.id, radius: r.radius }; }
    }
    if (shot === 'scan' && n === 2) { ship.quat.identity(); }
    if (n === hold) { if (shot === 'scan') act.interact = 1; if (shot === 'mine') act.fire2 = 1; }
    if (p.sim && n === 20) for (const part of p.sim.split(',')) { const [t, k] = part.split(':'); window.__sim(t, +k || 1); }
  } });
  window.__sim = (type, k = 1) => {
    for (let i = 0; i < k; i++) {
      if (type === 'kill') engine.emit('enemy:destroyed', { entity: { kind: 'drone' }, loot: [] });
      else if (type === 'scan') engine.emit('discovery', { body: planet, kind: 'planet' });
      else if (type === 'ore') engine.emit('loot', { kind: 'ore', amount: 1 });
      else if (type === 'land') engine.emit('landed', { body: planet });
      else if (type === 'credits') engine.emit('loot', { kind: 'credits', amount: 20 });
    }
  };
  engine.addSystem({ order: 95, sync() { draw(); } });
  window.__g2 = { engine, combat, missions, player, belt, game, act, panel };
});
