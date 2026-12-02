// ---------------------------------------------------------------------------------------------
// BOSSES, GATES AND THE ENDING. Six guardians with arenas, phases, telegraphs and real changes
// to the world; the Cinder and Pale gates; the credits that follow the Pale Sovereign.
// ---------------------------------------------------------------------------------------------
const BOSS_INFO = {
  bramble_matriarch: { title: 'The Bramble Matriarch', sub: 'Mother of Thorns', color: '#7ab83a', music: 'boss_matriarch' },
  geode_colossus: { title: 'The Geode Colossus', sub: 'Keeper of the Singing Core', color: '#7af0ff', music: 'boss_colossus' },
  coral_tyrant: { title: 'The Coral Tyrant', sub: 'Lord of the Drowned Hall', color: '#ff7a8a', music: 'boss_tyrant' },
  cinder_king: { title: 'The Cinder King', sub: 'Wearer of the Furnace', color: '#ff7a2a', music: 'boss_king' },
  hollow_herald: { title: 'The Hollow Herald', sub: 'Rider of the Gloam Host', color: '#b8a0d8', music: 'boss_herald' },
  pale_sovereign: { title: 'The Pale Sovereign', sub: 'Moth of the Last Light', color: '#d8d0ff', music: 'boss_sovereign' },
};
const BOSS_ORDER = ['bramble_matriarch', 'geode_colossus', 'coral_tyrant', 'cinder_king', 'hollow_herald', 'pale_sovereign'];

// ---- rigs ---------------------------------------------------------------------------------------
RIGS.bramble_matriarch = makeRig({
  bark: ['#3a2a14', '#5a4020', PAT.bark], bone: ['#cfc4a0', '#8a7e5c', PAT.bone], moss: ['#3a6a1c', '#6a9a2c', PAT.moss], heart: ['#ff5a3a', '#ffb050', PAT.glow, BF.emissive], thorn: ['#d8cc9c', '#7a6a44', PAT.bone],
  root: ['#2c2010', '#4a3418', PAT.bark], eye: ['#b8ff40', '#f0ff90', PAT.glow, BF.emissive], leaf: ['#4a7a22', '#82b43a', PAT.moss],
}, [
  ['body', null, [0, 3.7, 0], [[0, 0, -0.55, 2.5, 3.4, 0.9, 'bark'], [-1.0, 0, 0.3, 0.55, 3.4, 1.1, 'bark'], [1.0, 0, 0.3, 0.55, 3.4, 1.1, 'bark'], [0, 1.5, 0.3, 1.6, 0.5, 1.1, 'bark'], [0, -1.5, 0.3, 1.6, 0.5, 1.1, 'bark'], [0, 0, 0.82, 2.0, 0.18, 0.22, 'bone'], [0, -0.6, 0.82, 2.0, 0.18, 0.22, 'bone'], [0, 0.6, 0.82, 2.0, 0.18, 0.22, 'bone'], [0, 1.2, 0.82, 1.8, 0.18, 0.22, 'bone'], [-0.7, 0.1, 0.84, 0.2, 2.6, 0.2, 'bone'], [0.7, 0.1, 0.84, 0.2, 2.6, 0.2, 'bone'], [0, 0.15, 0.15, 0.95, 1.05, 0.6, 'heart'], [-1.1, 1.8, 0, 1.2, 0.8, 1.6, 'moss'], [1.1, 1.8, 0, 1.2, 0.8, 1.6, 'moss'], [0, 0.4, -1.1, 1.6, 2.4, 0.5, 'moss']]],
  ['head', 'body', [0, 1.8, 0.2], [[0, 0.6, 0, 1.3, 1.2, 1.2, 'bark'], [-0.32, 0.72, 0.62, 0.3, 0.2, 0.06, 'eye'], [0.32, 0.72, 0.62, 0.3, 0.2, 0.06, 'eye'], [0, 0.25, 0.64, 0.8, 0.3, 0.1, 'thorn'], [-0.55, 1.5, 0, 0.12, 1.2, 0.12, 'thorn'], [0.55, 1.5, 0, 0.12, 1.2, 0.12, 'thorn'], [0, 1.55, 0.2, 0.12, 0.9, 0.12, 'thorn'], [0, 1.3, -0.3, 1.5, 0.4, 0.9, 'leaf']]],
  ['armL', 'body', [1.5, 1.2, 0], [[0.25, -1.4, 0, 0.55, 2.9, 0.55, 'root'], [0.45, -3.0, 0.2, 0.8, 0.5, 0.9, 'root'], [0.8, -3.1, 0.7, 0.14, 0.14, 0.7, 'thorn'], [0.3, -3.1, 0.8, 0.14, 0.14, 0.7, 'thorn']]],
  ['armR', 'body', [-1.5, 1.2, 0], [[-0.25, -1.4, 0, 0.55, 2.9, 0.55, 'root'], [-0.45, -3.0, 0.2, 0.8, 0.5, 0.9, 'root'], [-0.8, -3.1, 0.7, 0.14, 0.14, 0.7, 'thorn'], [-0.3, -3.1, 0.8, 0.14, 0.14, 0.7, 'thorn']]],
  ...[[0.9, 0.8], [-0.9, 0.8], [0.9, -0.8], [-0.9, -0.8]].map(([x, z], i) => ['leg' + i, 'body', [x, -1.6, z], [[0, -1.0, 0, 0.7, 2.2, 0.7, 'root'], [x * 0.2, -2.15, 0.3, 1.0, 0.3, 1.2, 'root']]]),
], (e, p, t) => {
  const a = Math.min(1, e.anim.speed * 0.3), w = e.anim.walk, rear = e.anim.rear || 0;
  for (let i = 0; i < 4; i++) p['leg' + i] = { rx: Math.sin(w + (i % 2) * Math.PI) * 0.5 * a };
  p.body = { y: Math.sin(t * 1.3) * 0.05 - rear * 0.2, rx: -rear * 0.6 };
  p.head = { ry: e.headYaw, rx: e.headPitch - rear * 0.2 };
  p.armL = { rx: Math.sin(w) * 0.4 * a - 0.2 + (e.anim.attack > 0 ? -2.0 * Math.sin(e.anim.attack * 3.14) : 0) - rear * 2.2, rz: -0.18 - rear * 0.5 };
  p.armR = { rx: -Math.sin(w) * 0.4 * a - 0.2 + (e.anim.attack > 0 ? -2.0 * Math.sin(e.anim.attack * 3.14) : 0) - rear * 2.2, rz: 0.18 + rear * 0.5 };
});
RIGS.geode_colossus = makeRig({
  rock: ['#3a3a48', '#5a5a6e', PAT.plate], geode: ['#6a3ab8', '#c8a0ff', PAT.crystal, BF.emissive], core: ['#7af0ff', '#e0ffff', PAT.glow, BF.emissive], quartz: ['#e8e4f0', '#a8a0c0', PAT.crystal], eye: ['#7af0ff', '#e0ffff', PAT.glow, BF.emissive],
  back: ['#8a58e8', '#e0c8ff', PAT.crystal, BF.emissive],
}, [
  ['body', null, [0, 3.6, 0], [[0, 0, 0, 3.0, 3.2, 1.9, 'rock'], [0, 0.1, 0.96, 1.2, 1.3, 0.1, 'core'], [-1.0, 0.9, 0.95, 0.6, 0.8, 0.14, 'geode'], [1.0, -0.2, 0.95, 0.7, 0.9, 0.14, 'geode'], [0, 1.9, 0, 3.4, 0.7, 2.3, 'rock'], [-1.9, 1.6, 0, 0.9, 0.9, 1.1, 'quartz'], [1.9, 1.6, 0, 0.9, 0.9, 1.1, 'quartz']]],
  ['backCrystals', 'body', [0, 0.4, -1.0], [[0, 0.6, -0.2, 0.7, 2.4, 0.7, 'back'], [-0.9, 0.2, -0.2, 0.5, 1.6, 0.5, 'back'], [0.9, 0.3, -0.2, 0.5, 1.8, 0.5, 'back'], [0, -0.8, -0.2, 0.6, 1.0, 0.6, 'back'], [-0.5, 1.8, -0.2, 0.4, 1.0, 0.4, 'back'], [0.5, 1.9, -0.2, 0.4, 1.2, 0.4, 'back']]],
  ['head', 'body', [0, 2.3, 0.1], [[0, 0.55, 0, 1.3, 1.1, 1.2, 'rock'], [-0.3, 0.65, 0.61, 0.3, 0.14, 0.05, 'eye'], [0.3, 0.65, 0.61, 0.3, 0.14, 0.05, 'eye'], [0, 1.3, 0, 0.3, 0.8, 0.3, 'geode'], [-0.6, 1.0, 0, 0.25, 0.7, 0.25, 'geode'], [0.6, 1.0, 0, 0.25, 0.7, 0.25, 'geode']]],
  ['armL', 'body', [2.0, 1.2, 0], [[0.1, -1.5, 0, 1.0, 3.0, 1.0, 'rock'], [0.1, -3.2, 0.1, 1.5, 1.3, 1.5, 'geode'], [0.5, -0.6, 0.5, 0.4, 0.9, 0.4, 'quartz']]],
  ['armR', 'body', [-2.0, 1.2, 0], [[-0.1, -1.5, 0, 1.0, 3.0, 1.0, 'rock'], [-0.1, -3.2, 0.1, 1.5, 1.3, 1.5, 'geode'], [-0.5, -0.6, 0.5, 0.4, 0.9, 0.4, 'quartz']]],
  ['legL', null, [0.9, 2.2, 0], [[0, -1.1, 0, 1.2, 2.2, 1.3, 'rock'], [0, -2.1, 0.2, 1.4, 0.4, 1.7, 'quartz']]],
  ['legR', null, [-0.9, 2.2, 0], [[0, -1.1, 0, 1.2, 2.2, 1.3, 'rock'], [0, -2.1, 0.2, 1.4, 0.4, 1.7, 'quartz']]],
], (e, p, t) => {
  const a = Math.min(1, e.anim.speed * 0.4), w = e.anim.walk, k = e.stunned ? 1 : 0, sl = e.anim.slam || 0;
  p.legL = { rx: Math.sin(w) * 0.5 * a - k * 1.3 }; p.legR = { rx: -Math.sin(w) * 0.5 * a - k * 1.3 };
  p.body = { y: Math.abs(Math.sin(w)) * 0.12 * a - k * 1.0, rx: k * 0.85 + sl * 0.2 };
  p.head = { ry: e.headYaw, rx: e.headPitch + k * 0.6 };
  p.armL = { rx: -Math.sin(w) * 0.3 * a - sl * 2.8 - k * 0.5, rz: -0.12 }; p.armR = { rx: Math.sin(w) * 0.3 * a - sl * 2.8 - k * 0.5, rz: 0.12 };
  if (!k) p.backCrystals = { hide: true };
});
RIGS.coral_tyrant = makeRig({
  shell: ['#c8483a', '#8a2a20', PAT.plate], belly: ['#f0c8a0', '#c8987a', PAT.skin], spot: ['#38c8b8', '#e8fff8', PAT.glow, BF.emissive], coral: ['#ff7a8a', '#ffd0d8', PAT.spots], eye: ['#ffe040', '#ff8010', PAT.glow, BF.emissive],
  claw: ['#e8604a', '#ffc0a8', PAT.plate], leg: ['#a83a2c', '#6a2218', PAT.plate],
}, [
  ['body', null, [0, 1.7, 0], [[0, 0, 0, 3.6, 2.0, 5.0, 'shell'], [0, -0.7, 0.2, 3.0, 0.5, 4.2, 'belly'], [0, 1.1, 0, 3.0, 0.3, 4.4, 'coral'], [-1.2, 0.6, 1.4, 0.4, 0.4, 0.1, 'spot'], [1.2, 0.6, 1.4, 0.4, 0.4, 0.1, 'spot'], [0, 0.4, -2.6, 2.4, 1.6, 1.8, 'shell'], [0, 0.3, -3.8, 1.8, 1.2, 1.5, 'shell'], [0, 0.2, -4.9, 2.6, 0.5, 1.4, 'coral']]],
  ['head', 'body', [0, 0.3, 2.6], [[0, 0.1, 0.3, 2.4, 1.6, 1.2, 'shell'], [-0.9, 0.9, 0.4, 0.55, 0.55, 0.5, 'eye'], [0.9, 0.9, 0.4, 0.55, 0.55, 0.5, 'eye'], [-0.5, 1.1, 0.5, 0.06, 1.2, 0.06, 'leg'], [0.5, 1.1, 0.5, 0.06, 1.2, 0.06, 'leg']]],
  ['clawL', 'body', [1.9, -0.2, 2.0], [[0.1, 0, 0.9, 0.9, 0.9, 2.0, 'claw'], [0.1, 0.1, 2.3, 0.6, 0.6, 1.2, 'claw'], [0.1, -0.4, 2.0, 0.5, 0.4, 1.4, 'belly']]],
  ['clawR', 'body', [-1.9, -0.2, 2.0], [[-0.1, 0, 0.9, 0.9, 0.9, 2.0, 'claw'], [-0.1, 0.1, 2.3, 0.6, 0.6, 1.2, 'claw'], [-0.1, -0.4, 2.0, 0.5, 0.4, 1.4, 'belly']]],
  ...Array.from({ length: 8 }, (_, i) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2); return ['leg' + i, 'body', [s * 1.4, -0.9, 1.4 - k * 1.1], [[s * 0.5, -0.5, 0, 1.0, 0.18, 0.18, 'leg'], [s * 1.0, -1.0, 0, 0.18, 1.2, 0.18, 'leg']]]; }),
], (e, p, t) => {
  const w = e.anim.walk, sp = Math.min(1, e.anim.speed * 0.3), at = e.anim.attack > 0 ? Math.sin(e.anim.attack * 3.14) : 0;
  for (let i = 0; i < 8; i++) p['leg' + i] = { rz: Math.sin(w * 1.5 + i) * 0.35 * sp + Math.sin(t * 3 + i) * 0.06 };
  p.body = { y: Math.sin(t * 1.4) * 0.12, rx: -at * 0.1 };
  p.clawR = { rx: -at * 1.6 - (e.anim.cavitate || 0) * 0.8, ry: 0.2, z: at * 0.8 }; p.clawL = { rx: Math.sin(t * 1.6) * 0.1 + (e.anim.cavitate ? 0.5 : 0), ry: -0.2 };
  p.head = { ry: e.headYaw * 0.6, rx: e.headPitch * 0.5 };
});
RIGS.cinder_king = makeRig({
  plate: ['#2a2220', '#4a3c38', PAT.plate, BF.metal], ember: ['#ff7a1a', '#ffd040', PAT.glow, BF.emissive], crack: ['#3a2a24', '#ff6a14', PAT.cracks], crown: ['#ffb830', '#ff6a10', PAT.glow, BF.emissive],
  blade: ['#ff6a1c', '#ffe080', PAT.cracks, BF.emissive], cloth: ['#6a1c10', '#2a0a06', PAT.cloth], eye: ['#fff0a0', '#ffd040', PAT.glow, BF.emissive], bone: ['#cfc4a0', '#8a7e5c', PAT.bone],
}, [
  ['torso', null, [0, 2.6, 0], [[0, 0.3, 0, 1.7, 1.9, 1.1, 'plate'], [0, 0.35, 0.56, 1.1, 1.0, 0.1, 'ember'], [0, -0.9, 0, 1.5, 0.5, 1.0, 'crack'], [0, -1.6, 0.1, 1.6, 1.0, 1.2, 'cloth'], [-1.15, 1.1, 0, 0.8, 0.8, 1.2, 'plate'], [1.15, 1.1, 0, 0.8, 0.8, 1.2, 'plate'], [-1.3, 1.6, 0, 0.2, 0.7, 0.2, 'bone'], [1.3, 1.6, 0, 0.2, 0.7, 0.2, 'bone'], [0, 0.4, -0.62, 1.4, 1.5, 0.12, 'cloth']]],
  ['head', 'torso', [0, 1.35, 0.05], [[0, 0.4, 0, 0.9, 0.9, 0.9, 'plate'], [0, 0.45, 0.46, 0.7, 0.1, 0.06, 'eye'], [0, 1.0, 0, 1.0, 0.25, 1.0, 'crown'], [-0.4, 1.4, 0, 0.18, 0.5, 0.18, 'crown'], [0, 1.5, 0, 0.18, 0.7, 0.18, 'crown'], [0.4, 1.4, 0, 0.18, 0.5, 0.18, 'crown']]],
  ['armL', 'torso', [1.35, 1.0, 0], [[0.1, -0.9, 0, 0.7, 1.9, 0.7, 'plate'], [0.1, -2.0, 0.1, 0.8, 0.8, 0.8, 'crack']]],
  ['armR', 'torso', [-1.35, 1.0, 0], [[-0.1, -0.9, 0, 0.7, 1.9, 0.7, 'plate'], [-0.1, -2.0, 0.1, 0.8, 0.8, 0.8, 'crack']]],
  ['sword', 'armR', [-0.1, -2.0, 0.3], [[0, 0, 1.4, 0.35, 0.9, 3.2, 'blade'], [0, 0, 0, 0.5, 0.5, 0.5, 'plate'], [0, 0, -0.1, 1.3, 0.2, 0.3, 'plate']]],
  ['legL', null, [0.5, 1.6, 0], [[0, -0.8, 0, 0.8, 1.6, 0.9, 'plate'], [0, -1.55, 0.2, 0.9, 0.35, 1.2, 'crack']]],
  ['legR', null, [-0.5, 1.6, 0], [[0, -0.8, 0, 0.8, 1.6, 0.9, 'plate'], [0, -1.55, 0.2, 0.9, 0.35, 1.2, 'crack']]],
], (e, p, t) => {
  const a = Math.min(1, e.anim.speed * 0.35), w = e.anim.walk, sw = e.anim.swing || 0;
  p.legL = { rx: Math.sin(w) * 0.6 * a }; p.legR = { rx: -Math.sin(w) * 0.6 * a };
  p.torso = { y: Math.abs(Math.sin(w)) * 0.08 * a, ry: sw * 0.9, rx: e.flying ? 0.25 : 0 };
  p.head = { ry: e.headYaw - sw * 0.5, rx: e.headPitch };
  p.armL = { rx: -Math.sin(w) * 0.4 * a - 0.2, rz: -0.15 };
  p.armR = { rx: -0.6 - (sw ? -2.0 * sw : 0) + Math.sin(w) * 0.3 * a, ry: sw * -1.2, rz: 0.1 };
  if (e.flying) { p.legL = { rx: 0.4 }; p.legR = { rx: 0.2 }; }
});
RIGS.hollow_herald = makeRig({
  hide: ['#4a2a1c', '#2a1408', PAT.fur, BF.fur], horn: ['#e8dcb8', '#8a7a54', PAT.bone], cloak: ['#2a1c3a', '#140c20', PAT.cloth], mask: ['#e4d6b4', '#a8281c', PAT.mask], eye: ['#ff5030', '#ffd040', PAT.glow, BF.emissive],
  steel: ['#8a929c', '#4a525c', PAT.plate, BF.metal], saddle: ['#6a2418', '#c8982a', PAT.cloth], glow: ['#b8a0ff', '#ffffff', PAT.glow, BF.emissive],
}, [
  ['body', null, [0, 1.5, 0], [[0, 0, 0, 2.2, 1.9, 3.8, 'hide'], [0, 1.0, -0.2, 1.8, 0.5, 2.4, 'saddle'], [0, 0.2, -1.8, 1.8, 1.7, 0.6, 'hide']]],
  ['head', 'body', [0, 0.3, 2.0], [[0, 0, 0.6, 1.8, 1.6, 1.4, 'hide'], [-0.6, 0.3, 1.31, 0.3, 0.2, 0.06, 'eye'], [0.6, 0.3, 1.31, 0.3, 0.2, 0.06, 'eye'], [-0.9, 0.9, 0.5, 0.35, 1.5, 0.35, 'horn'], [0.9, 0.9, 0.5, 0.35, 1.5, 0.35, 'horn'], [-0.55, -0.55, 1.2, 0.3, 0.7, 0.3, 'horn'], [0.55, -0.55, 1.2, 0.3, 0.7, 0.3, 'horn'], [0, 1.0, 0.1, 1.3, 0.4, 1.4, 'hide']]],
  ['rider', 'body', [0, 1.25, -0.2], [[0, 0.7, 0, 0.9, 1.3, 0.6, 'cloak'], [0, 1.6, 0.05, 0.7, 0.7, 0.7, 'cloak'], [0, 1.6, 0.4, 0.55, 0.6, 0.1, 'mask'], [-0.5, 2.1, 0.1, 0.18, 0.5, 0.18, 'horn'], [0.5, 2.1, 0.1, 0.18, 0.5, 0.18, 'horn'], [0.7, 0.8, 0.3, 0.3, 1.0, 0.3, 'cloak']]],
  ['horn', 'rider', [-0.6, 1.2, 0.5], [[0, 0, 0.5, 0.3, 0.3, 1.2, 'horn'], [0, 0, 1.2, 0.7, 0.7, 0.3, 'horn'], [0, 0, 1.3, 0.4, 0.4, 0.1, 'glow']]],
  ...[[0.7, 1.3], [-0.7, 1.3], [0.7, -1.3], [-0.7, -1.3]].map(([x, z], i) => ['leg' + i, 'body', [x, -0.7, z], [[0, -0.7, 0, 0.6, 1.5, 0.6, 'hide'], [0, -1.4, 0.15, 0.7, 0.3, 0.8, 'horn']]]),
], (e, p, t) => {
  const a = Math.min(1, e.anim.speed * 0.25), w = e.anim.walk, ch = e.charging ? 1 : 0;
  for (let i = 0; i < 4; i++) p['leg' + i] = { rx: Math.sin(w * (1 + ch * 0.5) + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.8 : 0)) * 0.7 * a };
  p.body = { y: Math.abs(Math.sin(w)) * 0.1 * a, rx: ch * 0.12 };
  p.head = { ry: e.headYaw, rx: e.headPitch + ch * 0.25 + (e.anim.attack > 0 ? 0.4 : 0) };
  p.rider = { rx: -ch * 0.25 + Math.sin(t * 1.6) * 0.02, rz: e.anim.hornT > 0 ? Math.sin(t * 24) * 0.04 : 0 };
  p.horn = { rx: e.anim.hornT > 0 ? -0.6 : 0.4 };
});
RIGS.pale_sovereign = makeRig({
  scale: ['#d8d0f0', '#8a80b8', PAT.scales], wing: ['#7a6ac8', '#e8e0ff', PAT.ghost, BF.ghost], eye: ['#ffffff', '#b8f8ff', PAT.glow, BF.emissive], fang: ['#f0ecff', '#a8a0d8', PAT.bone], void: ['#08041a', '#2a1a58', PAT.stars],
  core: ['#c8b8ff', '#ffffff', PAT.glow, BF.emissive],
}, [
  ['body', null, [0, 0, 0], [[0, 0, 0, 3.2, 3.0, 4.8, 'scale'], [0, 0.3, -2.0, 2.4, 2.6, 2.2, 'scale'], [0, 0, 0.6, 1.6, 1.6, 0.2, 'core']]],
  ['head', 'body', [0, 0.2, 2.6], [[0, 0, 0.8, 3.0, 2.6, 2.6, 'scale'], [-0.9, 0.5, 2.15, 0.7, 0.55, 0.12, 'eye'], [0.9, 0.5, 2.15, 0.7, 0.55, 0.12, 'eye'], [0, -0.9, 1.8, 2.0, 0.5, 1.4, 'fang'], [-0.7, -1.3, 2.3, 0.2, 1.0, 0.2, 'fang'], [0.7, -1.3, 2.3, 0.2, 1.0, 0.2, 'fang'], [-1.0, 1.7, 0.5, 0.18, 2.4, 0.18, 'wing'], [1.0, 1.7, 0.5, 0.18, 2.4, 0.18, 'wing']]],
  ['wingL', 'body', [1.6, 0.8, 0], [[3.8, 0.1, 0.0, 7.6, 0.2, 5.6, 'wing'], [7.2, 0.0, 0.8, 4.0, 0.15, 3.6, 'wing']]],
  ['wingR', 'body', [-1.6, 0.8, 0], [[-3.8, 0.1, 0.0, 7.6, 0.2, 5.6, 'wing'], [-7.2, 0.0, 0.8, 4.0, 0.15, 3.6, 'wing']]],
], (e, p, t) => {
  const f = Math.sin(t * 2.4 + e.id) * (e.diving ? 0.2 : 0.45);
  p.wingL = { rz: f }; p.wingR = { rz: -f }; p.head = { ry: e.headYaw * 0.5, rx: e.headPitch * 0.5 + (e.diving ? 0.5 : 0) };
});

// ---- helpers -----------------------------------------------------------------------------------
const BH = {
  player(e, range) { const p = e.mgr.game.player; return p && !p.dead && !p.spectator && !p.creative && Math.hypot(p.x - e.x, p.z - e.z) < range && Math.abs(p.y - e.y) < 30 ? p : null; },
  hurt(e, dmg, kb = 7) { const p = e.mgr.game.player; if (p.dead) return false; const ok = p.damage(dmg, 'boss', e); if (ok !== false && kb) { const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1; p.vx = (p.vx || 0) + dx / d * kb; p.vz = (p.vz || 0) + dz / d * kb; p.vy = Math.max(p.vy || 0, 5.5); } return ok; },
  chase(e, t, speed) { const a = e.ai; a.path = [[t.x, e.flying || e.def.swims ? t.y + (e.def.hover || 0) : t.y, t.z]]; a.pi = 0; a.speed = speed; e.turnToward(t.x, t.z, 0.12); },
  hold(e) { e.ai.path = null; },
  tele(e, kind, x, y, z, dur, r, color, extra) { const d = e.mgr.game.bosses; d.tele.push(Object.assign({ kind, x, y, z, t: 0, dur, r, color: color || [1, 0.3, 0.2], e }, extra)); },
  ground(w, x, z, y0) { for (let y = y0 + 3; y > y0 - 8; y--) if (PH.T_SOLID[w.id(x, y - 1, z)] && !PH.T_SOLID[w.id(x, y, z)]) return y; return y0; },
  ring(g, x, y, z, r, col, n = 24) { g.fx.burst(n, (i, rn) => { const a = i / n * 6.283; return { x: x + Math.cos(a) * r, y: y + 0.2, z: z + Math.sin(a) * r, v: [Math.cos(a) * 1.2, 1.2, Math.sin(a) * 1.2], g: 3, drag: 1.2, life: 0.55, size: 0.28, col, a: 1, shape: SPR.glowdot, add: true }; }); },
  shake(g, n) { g.shakeAmt = Math.max(g.shakeAmt || 0, n); },
  setBlock(g, x, y, z, v, undoAfter, original) { const w = g.world; const old = w.get(x, y, z); w.set(x, y, z, v); if (undoAfter) g.bosses.undo.push({ x, y, z, t: g.state.ticks + undoAfter, v: original !== undefined ? original : old, now: v }); },
  raiseFloor(g, x, y, z, vy) { const w = g.world, v = w.get(x, y, z); if (!PH.T_SOLID[v & 1023] || PH.BLOCKS[v & 1023].h < 0 || PH.T_SOLID[w.id(x, y + 1, z)]) return; w.set(x, y, z, 0); g.entities.spawn('falling', x + 0.5, y + 0.02, z + 0.5, { block: v, v: [0, vy, 0] }).vy = vy; },
  bossDamage(e, amount, src, cause) { return amount; },
};
function bossSpecies(type, o) {
  const info = BOSS_INFO[type];
  SPECIES[type] = Object.assign({ name: info.title.replace('The ', ''), rig: type, boss: true, hostile: true, faction: 'boss', w: 2, h: 3, hp: 300, speed: 2.5, heavy: true, noPuff: true, puff: '#d8d0b8', deathTicks: 60, xp: 80, hitPad: 0.3, opensDoors: true, immune: ['sleep', 'drown'], drops: [],
    init(e) { e.noKnock = true; e.bs = { phase: 1, t: 0, move: null, cool: 60, n: 0 }; e.arena = e.data.arena || { x: e.x, y: e.y, z: e.z, r: 24 }; e.intro = !!e.data.intro; e.persistent = false; e.stunned = 0; if (e.def.setup) e.def.setup(e); },
    onDeath(e, info) { e.mgr.game.bosses && e.mgr.game.bosses.finish(e, info); },
    save() { return {}; } }, o);
  SPECIES[type].cause = 'boss';
}
const phaseOf = (e, ...cuts) => { const f = e.hp / e.maxHp; let p = 1; for (const c of cuts) if (f <= c) p++; return p; };
function bossCommon(e) {
  const g = e.mgr.game, D = g.bosses;
  if (e.stunned > 0) { e.stunned--; e.ai.path = null; if (e.stunned === 0) { e.anim.rear = 0; } }
  if (D.intro && D.intro.e === e) { e.ai.path = null; return false; }
  // stay in the arena
  const dx = e.x - e.arena.x, dz = e.z - e.arena.z, d = Math.hypot(dx, dz);
  if (d > e.arena.r && !e.flying) { e.ai.path = [[e.arena.x, e.y, e.arena.z]]; e.ai.pi = 0; e.ai.speed = e.def.speed; }
  return true;
}

// ---- Bramble Matriarch ----------------------------------------------------------------------------
bossSpecies('bramble_matriarch', {
  w: 3.4, h: 7.0, hp: 260, speed: 2.1, drops: [['heartwood', 1, 1], ['bog_moss', 2, 5], ['tree_resin', 1, 3]],
  ai(e) {
    if (!bossCommon(e)) return;
    const g = e.mgr.game, w = e.mgr.world, bs = e.bs, p = BH.player(e, e.arena.r + 14);
    const ph = e.phase = phaseOf(e, 0.6, 0.3);
    if (ph !== bs.lastPhase) { if (bs.lastPhase) { g.toast('The Matriarch shrieks and the ground splits!', 'bad'); BH.shake(g, 0.8); g.sound('boss_roar', e, { boss: e.type }); } bs.lastPhase = ph; bs.move = null; bs.cool = 40; }
    if (!p) { BH.hold(e); e.lookAt(e.arena.x, e.y + 3, e.arena.z, 0.05); if (e.hp < e.maxHp && e.age % 40 === 0) e.hp = Math.min(e.maxHp, e.hp + 3); return; }
    e.lookAt(p.x, p.y + 1.4, p.z, 0.15);
    const d = e.distTo(p);
    bs.cool--;
    e.anim.rear = Math.max(0, (e.anim.rear || 0) - 0.04);
    if (e.rearing > 0) { e.rearing--; e.anim.rear = Math.min(1, (e.anim.rear || 0) + 0.12); e.weakpoint = true; if (e.rearing === 0) { e.weakpoint = false; } BH.hold(e); return; }
    if (bs.move) { bs.move(e, p, d); return; }
    // movement between attacks
    if (d > 6) BH.chase(e, p, e.def.speed * (ph === 3 ? 1.4 : 1)); else BH.hold(e);
    if (d < 5.2 && bs.cool <= 0 && e.ai.cool <= 0) { e.anim.attack = 1; e.ai.cool = 28; BH.hurt(e, 9, 9); g.sound('mob_attack', e, { species: 'thornling' }); bs.cool = 20; }
    if (bs.cool > 0) return;
    const r = e.rng();
    if (r < 0.34) bs.move = rootLines;
    else if (r < 0.58) bs.move = spawnThornlings;
    else if (r < 0.8) bs.move = sporeCloud;
    else if (ph >= 2) { e.rearing = 70; g.toast('Her heart is exposed: strike now!', 'warn'); g.sound('boss_roar', e, { boss: e.type }); bs.cool = 90; return; }
    else bs.move = rootLines;
    bs.t = 0;
    if (ph === 3 && r > 0.45) bs.move = charge;
  },
  onHurt(e, src, cause) { const g = e.mgr.game; g.sound('mob_hurt', e, { species: 'thornling' }); },
  onDamage(e, amount, source, cause) { if (e.weakpoint) { e.mgr.game.fx.hit(e, true); return amount * 2.6; } return amount * 0.5; },
});
function rootLines(e, p, d) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs, n = e.phase === 3 ? 5 : e.phase === 2 ? 4 : 3;
  bs.t++;
  if (bs.t === 1) {
    e.anim.attack = 1; g.sound('boss_cast', e, { boss: e.type });
    bs.lines = [];
    for (let k = 0; k < n; k++) {
      const a = Math.atan2(p.x - e.x, p.z - e.z) + (k - (n - 1) / 2) * 0.32, cells = [];
      for (let s = 3; s < 20; s++) { const x = Math.floor(e.x + Math.sin(a) * s), z = Math.floor(e.z + Math.cos(a) * s), y = BH.ground(w, x, z, Math.floor(e.y)); if (Math.hypot(x - e.arena.x, z - e.arena.z) > e.arena.r + 1) break; cells.push([x, y - 1, z]); }
      bs.lines.push(cells);
    }
  }
  if (bs.t < 40) {
    for (const cells of bs.lines) for (let i = 0; i < cells.length; i += 2) { const [x, y, z] = cells[i]; if ((bs.t + i) % 5 === 0) g.fx.burst(2, (q, r) => ({ x: x + 0.5 + (r() - 0.5) * 0.7, y: y + 1.05, z: z + 0.5 + (r() - 0.5) * 0.7, v: [0, 0.8 + r(), 0], g: 4, drag: 1, life: 0.4, size: 0.16, col: [0.55, 0.38, 0.2], a: 0.9, shape: SPR.puff })); }
    if (bs.t % 12 === 4) g.sound('crack', e);
    return;
  }
  if (bs.t === 40) {
    g.sound('boss_slam', e); BH.shake(g, 0.5);
    for (const cells of bs.lines) cells.forEach(([x, y, z], i) => {
      const above = w.get(x, y + 1, z);
      if (above && !PH.BLOCKS[above & 1023].repl && PH.BLOCKS[above & 1023].r !== PH.R.CROSS) return;
      if (!PH.T_SOLID[w.id(x, y, z)]) return;
      BH.setBlock(g, x, y + 1, z, PH.V('thorns'), 20 * 14, above);
      if (i % 3 === 0) g.fx.blockBreak(PH.V('thorns'), x, y + 1, z, 8);
    });
    // anyone standing on a line is lanced
    const px = Math.floor(p.x), pz = Math.floor(p.z);
    for (const cells of bs.lines) if (cells.some(c => Math.abs(c[0] - px) <= 0 && Math.abs(c[2] - pz) <= 0)) BH.hurt(e, 8, 4);
  }
  if (bs.t > 56) { bs.move = null; bs.cool = e.phase === 3 ? 30 : 60; }
}
function spawnThornlings(e, p, d) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { e.anim.attack = 1; g.sound('boss_cast', e, { boss: e.type }); }
  if (bs.t === 18) {
    const alive = g.entities.count(o => o.type === 'thornling' && !o.dead);
    for (let i = 0; i < Math.min(4, 8 - alive); i++) { const a = i / 4 * 6.283 + e.rng() * 0.5, x = e.x + Math.cos(a) * 4, z = e.z + Math.sin(a) * 4; const t = g.entities.spawn('thornling', x, BH.ground(e.mgr.world, Math.floor(x), Math.floor(z), Math.floor(e.y)), z, { persistent: false }); if (t) { t.ai.target = p; t.ai.memory = 400; g.fx.puff(x, e.y + 0.5, z, [0.4, 0.6, 0.2], 10); } }
  }
  if (bs.t > 40) { bs.move = null; bs.cool = 80; }
}
function sporeCloud(e, p, d) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { e.anim.attack = 1; g.sound('boss_cast', e, { boss: e.type }); bs.cx = p.x; bs.cz = p.z; bs.cy = p.y; }
  if (bs.t < 30) { g.fx.spores(bs.cx, bs.cy + 1, bs.cz, 1); }
  if (bs.t === 30) g.bosses.clouds.push({ x: bs.cx, y: bs.cy + 1, z: bs.cz, r: 4.2, t: 0, life: 20 * 7, e });
  if (bs.t > 36) { bs.move = null; bs.cool = 70; }
}
function charge(e, p, d) {
  const g = e.mgr.game, bs = e.bs, w = e.mgr.world; bs.t++;
  if (bs.t === 1) { g.toast('The Matriarch tears her roots free!', 'bad'); g.sound('boss_roar', e, { boss: e.type }); bs.dir = [p.x - e.x, p.z - e.z]; const l = Math.hypot(...bs.dir) || 1; bs.dir = [bs.dir[0] / l, bs.dir[1] / l]; e.charging = true; }
  if (bs.t < 28) { e.turnToward(p.x, p.z, 0.2); bs.dir = [Math.sin(e.yaw), Math.cos(e.yaw)]; if (bs.t % 6 === 0) BH.ring(g, e.x, e.y, e.z, 2.4 + (28 - bs.t) * 0.05, [0.5, 0.35, 0.2], 14); BH.hold(e); return; }
  // run along the line
  const sp = 9.5;
  e.ai.path = [[e.x + bs.dir[0] * 6, e.y, e.z + bs.dir[1] * 6]]; e.ai.pi = 0; e.ai.speed = sp; e.anim.attack = 0.5;
  const t = bs.t - 28;
  if (e.age % 3 === 0) { const x = Math.floor(e.x - bs.dir[0] * 1.5), z = Math.floor(e.z - bs.dir[1] * 1.5), y = BH.ground(w, x, z, Math.floor(e.y)); if (!w.id(x, y, z) && PH.T_SOLID[w.id(x, y - 1, z)]) BH.setBlock(g, x, y, z, PH.V('thorns'), 20 * 10, 0); }
  if (e.distTo(p) < 3.4) { BH.hurt(e, 12, 12); bs.t = 80; }
  if (e.hitWall || t > 40) { e.charging = false; if (e.hitWall || t > 40) { BH.shake(g, 0.9); g.sound('boss_slam', e); e.stunned = 20 * 4; e.weakpoint = true; e.anim.rear = 0; g.toast('Stunned against the wall: hit her now!', 'warn'); bs.move = null; bs.cool = 20 * 4 + 30; setTimeout(() => { e.weakpoint = false; }, 4000); } }
  if (t > 28 || bs.t > 80) { e.charging = false; bs.move = null; bs.cool = 60; }
}

// ---- Geode Colossus -------------------------------------------------------------------------------
bossSpecies('geode_colossus', {
  w: 3.4, h: 7.2, hp: 340, speed: 1.9, armor: 0.35, drops: [['resonant_core', 1, 1], ['geode_shard', 6, 12], ['quartz', 4, 9], ['amber', 2, 5]],
  ai(e) {
    if (!bossCommon(e)) return;
    const g = e.mgr.game, bs = e.bs, p = BH.player(e, e.arena.r + 10);
    const ph = e.phase = phaseOf(e, 0.66, 0.33);
    if (!p) { BH.hold(e); return; }
    e.lookAt(p.x, p.y + 1.4, p.z, 0.1);
    e.anim.slam = Math.max(0, (e.anim.slam || 0) - 0.07);
    // drinks the light of every torch near it
    if (e.age % 30 === 0) drinkLight(e, ph);
    if (e.stunned > 0) { return; }
    bs.cool--;
    if (bs.move) { bs.move(e, p); return; }
    const d = e.distTo(p);
    if (d > 4.5) BH.chase(e, p, e.def.speed * (1 + (ph - 1) * 0.2)); else BH.hold(e);
    if (d < 5.2 && e.ai.cool <= 0) { e.anim.slam = 1; e.ai.cool = 36; BH.hurt(e, 10, 10); g.sound('boss_slam', e); BH.shake(g, 0.5); }
    if (bs.cool > 0) return;
    const r = e.rng(); bs.t = 0;
    bs.move = r < 0.45 ? shockwave : r < 0.8 ? shardVolley : (ph >= 2 ? crystalReel : shockwave);
    if (e.charge >= 3 && ph >= 1) { bs.move = crystalReel; }
  },
  onDamage(e, amount, source, cause) {
    // the back crystals only take real damage while it is stunned and you strike from behind
    e.hits = (e.hits || 0) + 1;
    if (e.stunned > 0 && source && source.x !== undefined) { const behind = Math.sin(e.yaw) * (source.x - e.x) + Math.cos(e.yaw) * (source.z - e.z) < 0; if (behind) { e.mgr.game.fx.sparkle(e.x, e.y + 4, e.z, [0.7, 0.5, 1], 12); e.mgr.game.sound('crystal_hit', e); return amount * 3.2; } return amount * 0.6; }
    if (e.hits % 16 === 0 && !e.bs.move) { e.bs.move = crystalReel; e.bs.t = 0; }
    return amount * 0.35;
  },
});
function drinkLight(e, ph) {
  const g = e.mgr.game, w = e.mgr.world, R = 18;
  let n = 0;
  for (let k = 0; k < 40 && n < 2; k++) {
    const x = Math.floor(e.x + (e.rng() - 0.5) * R * 2), z = Math.floor(e.z + (e.rng() - 0.5) * R * 2), y0 = Math.floor(e.arena.y);
    for (let y = y0 + 1; y < y0 + 8; y++) { const id = w.id(x, y, z); if (id === PH.ID.torch || id === PH.ID.lantern || id === PH.ID.spark_torch) { w.set(x, y, z, 0); n++; g.bosses.streams.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, e, t: 0 }); break; } }
  }
  if (n) { e.charge = Math.min(4, (e.charge || 0) + n * 0.5); e.hp = Math.min(e.maxHp, e.hp + 1.5 * n); g.sound('drink_light', e); if (!g.state.flags.colossusWarned) { g.state.flags.colossusWarned = true; g.toast('It drinks the torchlight! Bring more, or strike it while it reels.', 'warn'); } }
  g.state.bossDark = Math.min(0.5, (e.charge || 0) * 0.12);
}
function shockwave(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { bs.x = e.x; bs.z = e.z; bs.y = Math.floor(e.y); e.anim.slam = 0.6; g.sound('boss_cast', e, { boss: e.type }); BH.tele(e, 'ring', e.x, e.y + 0.1, e.z, 36, 0, [0.5, 0.9, 1]); }
  if (bs.t < 22) { e.anim.slam = Math.min(1, bs.t / 22); return; }
  if (bs.t === 22) { g.sound('boss_slam', e); BH.shake(g, 0.9); e.anim.slam = 1; bs.r = 2; bs.hit = false; }
  if (bs.t >= 22) {
    const spd = e.phase === 3 ? 0.9 : 0.7; bs.r += spd;
    const R = bs.r, n = Math.ceil(R * 7);
    for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.floor(bs.x + Math.cos(a) * R), z = Math.floor(bs.z + Math.sin(a) * R); if (Math.hypot(x - e.arena.x, z - e.arena.z) > e.arena.r) continue; const y = BH.ground(w, x, z, bs.y) - 1; if (i % 2 === 0) BH.raiseFloor(g, x, y, z, 7.5); }
    const pd = Math.hypot(p.x - bs.x, p.z - bs.z);
    if (!bs.hit && Math.abs(pd - R) < 1.2 && p.y < bs.y + 1.7 && (p.onGround || p.y < bs.y + 1.2)) { bs.hit = true; BH.hurt(e, 11, 6); }
    if (R > e.arena.r) { bs.move = null; bs.cool = 40; e.anim.slam = 0; }
  }
}
function shardVolley(e, p) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { g.sound('boss_cast', e, { boss: e.type }); e.anim.slam = 0.4; }
  if (bs.t > 14 && bs.t % 5 === 0 && bs.t < 14 + 5 * (e.phase === 3 ? 9 : 6)) {
    const sx = e.x, sy = e.y + 4.2, sz = e.z, a = Math.atan2(p.x - sx, p.z - sz) + (e.rng() - 0.5) * 0.9, sp = 15;
    const pr = g.entities.spawn('projectile', sx, sy, sz, { kind: 'shard', damage: 6 });
    pr.vx = Math.sin(a) * sp; pr.vz = Math.cos(a) * sp; pr.vy = (p.y + 1 - sy) / ((Math.hypot(p.x - sx, p.z - sz) || 1) / sp) * 0.5 + 2; pr.owner = e; pr.pickup = false; pr.life = 20 * 6;
    g.sound('crystal_hit', e);
  }
  if (bs.t > 70) { bs.move = null; bs.cool = 50; e.anim.slam = 0; }
}
function crystalReel(e, p) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { e.stunned = 20 * 7; e.charge = 0; g.state.bossDark = 0; g.toast('The Colossus reels: mine the crystals on its back!', 'warn'); g.sound('boss_roar', e, { boss: e.type }); BH.shake(g, 0.6); }
  if (bs.t > 2) { bs.move = null; bs.cool = 20 * 7 + 40; }
}

// ---- Coral Tyrant ---------------------------------------------------------------------------------
bossSpecies('coral_tyrant', {
  w: 4.4, h: 3.2, hp: 320, speed: 3.4, swims: true, hover: 0, armor: 0.3, drops: [['tidepearl', 1, 1], ['shell', 4, 9], ['ink_sac', 2, 4], ['amber', 2, 5]],
  ai(e) {
    if (!bossCommon(e)) return;
    const g = e.mgr.game, bs = e.bs, p = BH.player(e, e.arena.r + 6);
    const ph = e.phase = phaseOf(e, 0.66, 0.33);
    if (e.pillarLeft === undefined) e.pillarLeft = (e.arena.pillars || []).map(q => q.slice());
    if (!p) { BH.hold(e); return; }
    e.lookAt(p.x, p.y + 1, p.z, 0.15);
    bs.cool--;
    if (bs.move) { bs.move(e, p); return; }
    const d = e.distTo(p);
    BH.chase(e, { x: p.x, y: p.y + 0.3, z: p.z }, e.def.speed * (1 + (ph - 1) * 0.18));
    if (d < 4.4 && e.ai.cool <= 0) { e.anim.attack = 1; e.ai.cool = 24; BH.hurt(e, 8, 6); g.sound('mob_attack', e, { species: 'kelp_wraith' }); }
    if (bs.cool > 0) return;
    bs.t = 0; const r = e.rng();
    bs.move = r < 0.5 ? cavitation : (e.pillarLeft.length ? smashPillar : cavitation);
  },
  onDamage(e, amount, source, cause) { return e.stunned > 0 ? amount * 1.9 : amount * 0.55; },
});
function cavitation(e, p) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { e.anim.cavitate = 1; g.sound('boss_cast', e, { boss: e.type }); bs.dx = p.x - e.x; bs.dy = p.y + 1 - e.y; bs.dz = p.z - e.z; BH.tele(e, 'line', e.x, e.y, e.z, 24, 0, [1, 0.5, 0.6], { to: [p.x, p.y + 1, p.z] }); }
  BH.hold(e); e.turnToward(p.x, p.z, 0.3);
  if (bs.t < 24) return;
  if (bs.t === 24) {
    e.anim.attack = 1; e.anim.cavitate = 0; g.sound('boss_slam', e); BH.shake(g, 0.4);
    const L = Math.hypot(bs.dx, bs.dy, bs.dz) || 1, dir = [bs.dx / L, bs.dy / L, bs.dz / L];
    for (let s = 2; s < 22; s += 0.5) g.fx.burst(1, (i, r) => ({ x: e.x + dir[0] * s, y: e.y + 0.6 + dir[1] * s, z: e.z + dir[2] * s, v: [0, 0.2, 0], g: -0.2, drag: 1, life: 0.5, size: 0.35, col: [0.8, 1, 1], a: 0.8, shape: SPR.bubble }));
    const hit = PHYS.rayBox ? PHYS.rayBox(e.x, e.y + 0.6, e.z, dir[0], dir[1], dir[2], [p.x - 0.7, p.y - 0.1, p.z - 0.7, p.x + 0.7, p.y + 2, p.z + 0.7]) : null;
    if (hit && hit.t < 22) { BH.hurt(e, 9, 8); p.addEffect && p.addEffect('slowness', 3); g.sound('stun', p); }
  }
  if (bs.t > 34) { bs.move = null; bs.cool = e.phase === 3 ? 30 : 56; }
}
function smashPillar(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { bs.pil = e.pillarLeft.reduce((a, q) => (!a || Math.hypot(q[0] - e.x, q[2] - e.z) < Math.hypot(a[0] - e.x, a[2] - e.z) ? q : a), null); if (!bs.pil) { bs.move = null; return; } g.sound('boss_cast', e, { boss: e.type }); g.toast('The Tyrant lunges for a pillar!', 'warn'); }
  const q = bs.pil;
  if (Math.hypot(q[0] - e.x, q[2] - e.z) > 3.4 && bs.t < 150) { BH.chase(e, { x: q[0], y: q[1] + 2, z: q[2] }, e.def.speed * 2.1); return; }
  BH.hold(e); e.anim.attack = 1;
  if (!bs.smashed) {
    bs.smashed = true; g.sound('boss_slam', e); BH.shake(g, 1);
    // knock the pillar out: its blocks and the roof slab above fall
    const [px, py, pz, h] = q, top = py - 1 + h;
    for (let y = py; y < top; y++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const v = w.get(px + dx, y, pz + dz); if (v) { w.set(px + dx, y, pz + dz, y % 2 ? 0 : PH.ID.water); g.fx.blockBreak(v, px + dx, y, pz + dz, 4); } }
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { const v = w.get(px + dx, top, pz + dz); if (v && PH.T_SOLID[v & 1023]) { w.set(px + dx, top, pz + dz, PH.ID.water); g.entities.spawn('falling', px + dx + 0.5, top + 0.5, pz + dz + 0.5, { block: v, debris: true, v: [(e.rng() - 0.5) * 3, 1 + e.rng() * 2, (e.rng() - 0.5) * 3], spin: 1 + e.rng() * 2 }); } }
    e.pillarLeft.splice(e.pillarLeft.indexOf(q), 1);
    g.bosses.currents.push({ x: px, z: pz, y: py, t: 0, life: 20 * 8, power: 1.0 });
    g.toast('The roof comes down and the sea rushes in!', 'bad');
    e.stunned = 20 * 3;
  }
  if (bs.t > 190 || (bs.smashed && e.stunned <= 0)) { bs.smashed = false; bs.move = null; bs.cool = 70; }
}

// ---- Cinder King ----------------------------------------------------------------------------------
bossSpecies('cinder_king', {
  w: 2.2, h: 5.0, hp: 400, speed: 2.7, armor: 0.3, immune: ['sleep', 'fire', 'lava', 'burning'], drops: [['crown_ember', 1, 1], ['embersteel_ingot', 2, 4], ['ember_crystal', 2, 5], ['amber', 3, 7]], hover: 3,
  ai(e) {
    if (!bossCommon(e)) return;
    const g = e.mgr.game, w = e.mgr.world, bs = e.bs, p = BH.player(e, e.arena.r + 12);
    const ph = e.phase = phaseOf(e, 0.5);
    if (ph === 2 && !e.flying) { e.flying = true; e.noFall = true; g.toast('The Cinder King sheds his armour and takes to the air!', 'bad'); g.sound('boss_roar', e, { boss: e.type }); BH.shake(g, 1); bs.move = null; bs.cool = 40; }
    if (!p) { BH.hold(e); return; }
    e.lookAt(p.x, p.y + 1.4, p.z, 0.15);
    e.anim.swing = Math.max(0, (e.anim.swing || 0) - 0.06);
    bs.cool--;
    if (bs.move) { bs.move(e, p); return; }
    const d = e.distTo(p);
    if (e.flying) {
      const a = e.age * 0.02, tx = e.arena.x + Math.cos(a) * 9, tz = e.arena.z + Math.sin(a) * 9;
      e.ai.path = [[tx, e.arena.y + 5.5 + Math.sin(e.age * 0.05) * 1.2, tz]]; e.ai.pi = 0; e.ai.speed = 4.2; e.turnToward(p.x, p.z, 0.2);
    } else if (d > 3.6) BH.chase(e, p, e.def.speed * 1.15); else BH.hold(e);
    if (!e.flying && d < 4.2 && e.ai.cool <= 0) { e.anim.swing = 1; e.ai.cool = 30; BH.hurt(e, 11, 10); g.sound('boss_slam', e); }
    if (bs.cool > 0) return;
    bs.t = 0; const r = e.rng();
    bs.move = e.flying ? (r < 0.5 ? fireRain : r < 0.8 ? flamePillars : lavaDive) : (r < 0.4 ? lavaSwing : r < 0.7 ? flamePillars : houndCall);
  },
  onDamage(e, amount, source, cause) { if (cause === 'fire' || cause === 'lava') return false; return e.stunned > 0 ? amount * 1.6 : e.flying ? amount * 0.9 : amount * 0.6; },
});
function lavaSwing(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { e.turnToward(p.x, p.z, 1); bs.a0 = e.yaw - 1.1; BH.tele(e, 'arc', e.x, e.y + 0.1, e.z, 26, 8.5, [1, 0.4, 0.1], { a: e.yaw, w: 1.2 }); g.sound('boss_cast', e, { boss: e.type }); BH.hold(e); }
  if (bs.t < 26) { e.anim.swing = -bs.t / 26 * 0.4; return; }
  if (bs.t === 26) g.sound('boss_slam', e);
  const k = (bs.t - 26) / 8;
  if (k <= 1) {
    e.anim.swing = 1; const a = bs.a0 + k * 2.2;
    for (let s = 2; s < 9; s++) { const x = Math.floor(e.x + Math.sin(a) * s), z = Math.floor(e.z + Math.cos(a) * s), y = BH.ground(w, x, z, Math.floor(e.arena.y)); if (Math.hypot(x - e.arena.x, z - e.arena.z) > e.arena.r) continue; if (!w.id(x, y, z) && PH.T_SOLID[w.id(x, y - 1, z)]) { BH.setBlock(g, x, y, z, PH.ID.lava, 20 * 6, PH.ID.basalt); g.bosses.cooling.push({ x, y, z, t: g.state.ticks + 20 * 6 }); } }
    const pa = Math.atan2(p.x - e.x, p.z - e.z), pd = Math.hypot(p.x - e.x, p.z - e.z);
    let da = pa - a; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) < 0.3 && pd < 9.2 && !bs.hit && p.y < e.y + 2.5) { bs.hit = true; BH.hurt(e, 13, 11); p.fire = 80; }
    BH.shake(g, 0.15);
  }
  if (bs.t > 48) { bs.move = null; bs.hit = false; bs.cool = 55; }
}
function flamePillars(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { g.sound('boss_cast', e, { boss: e.type }); bs.sp = []; const n = e.phase === 2 ? 6 : 4; for (let i = 0; i < n; i++) { const a = e.rng() * 6.283, d = i === 0 ? 0 : e.rng() * 10, x = i === 0 ? p.x : e.arena.x + Math.cos(a) * d, z = i === 0 ? p.z : e.arena.z + Math.sin(a) * d; bs.sp.push([x, z]); BH.tele(e, 'disc', x, e.arena.y + 0.2, z, 34, 2.1, [1, 0.45, 0.1]); } }
  if (bs.t === 34) {
    g.sound('boss_slam', e); BH.shake(g, 0.4);
    for (const [x, z] of bs.sp) {
      for (let k = 0; k < 24; k++) g.fx.burst(1, (i, r) => ({ x: x + (r() - 0.5) * 3, y: e.arena.y + 0.5 + k * 0.4, z: z + (r() - 0.5) * 3, v: [0, 3 + r() * 2, 0], g: -1, drag: 0.4, life: 0.8, size: 0.7, size2: 0.2, col: [1, 0.55, 0.15], a: 0.95, shape: SPR.flame, add: true }));
      if (Math.hypot(p.x - x, p.z - z) < 2.3 && p.y < e.arena.y + 8) { BH.hurt(e, 12, 4); p.fire = 80; }
      for (const o of g.entities.near(x, e.arena.y, z, 2.3, o => o !== e && o.def.hostile === false && o.type !== 'villager')) o.damage(8, e, 'fire');
    }
  }
  if (bs.t > 50) { bs.move = null; bs.cool = e.phase === 2 ? 40 : 65; }
}
function houndCall(e, p) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { g.sound('boss_cast', e, { boss: e.type }); e.anim.swing = 0.5; BH.hold(e); }
  if (bs.t === 20) { const alive = g.entities.count(o => o.type === 'ash_hound' && !o.dead); for (let i = 0; i < Math.min(3, 6 - alive); i++) { const a = e.rng() * 6.283, x = e.arena.x + Math.cos(a) * 9, z = e.arena.z + Math.sin(a) * 9; const h = g.entities.spawn('ash_hound', x, e.arena.y + 1, z, { persistent: false }); if (h) { h.ai.target = p; h.ai.memory = 400; g.fx.puff(x, e.arena.y + 1, z, [1, 0.5, 0.15], 10); } } }
  if (bs.t > 36) { bs.move = null; bs.cool = 60; }
}
function fireRain(e, p) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) g.sound('boss_cast', e, { boss: e.type });
  if (bs.t > 12 && bs.t % 8 === 0 && bs.t < 70) { const pr = g.entities.spawn('projectile', e.x, e.y + 3, e.z, { kind: 'fireball', damage: 8 }); const a = Math.atan2(p.x - e.x, p.z - e.z) + (e.rng() - 0.5) * 0.5, sp = 12; pr.vx = Math.sin(a) * sp; pr.vz = Math.cos(a) * sp; pr.vy = (p.y + 1 - e.y - 3) / ((Math.hypot(p.x - e.x, p.z - e.z) || 1) / sp); pr.owner = e; pr.life = 20 * 5; }
  if (bs.t > 80) { bs.move = null; bs.cool = 50; }
}
function lavaDive(e, p) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { BH.tele(e, 'disc', p.x, e.arena.y + 0.2, p.z, 32, 3.2, [1, 0.3, 0.1]); bs.tx = p.x; bs.tz = p.z; g.sound('boss_cast', e, { boss: e.type }); }
  if (bs.t < 32) { e.ai.path = [[bs.tx, e.arena.y + 9, bs.tz]]; e.ai.pi = 0; e.ai.speed = 6; return; }
  if (bs.t < 42) { e.ai.path = [[bs.tx, e.arena.y + 1.5, bs.tz]]; e.ai.pi = 0; e.ai.speed = 18; if (Math.hypot(p.x - e.x, p.z - e.z) < 3 && p.y < e.y + 3 && !bs.hit) { bs.hit = true; BH.hurt(e, 15, 12); } return; }
  if (bs.t === 42) { g.sound('boss_slam', e); BH.shake(g, 1); BH.ring(g, e.x, e.arena.y + 0.5, e.z, 3, [1, 0.5, 0.1], 30); e.stunned = 20 * 2; g.toast('The King is grounded: strike!', 'warn'); }
  if (bs.t > 46) { bs.move = null; bs.hit = false; bs.cool = 60; }
}

// ---- Hollow Herald --------------------------------------------------------------------------------
bossSpecies('hollow_herald', {
  w: 2.6, h: 4.6, hp: 230, speed: 3.4, armor: 0.2, drops: [['heralds_horn', 1, 1], ['raider_token', 3, 6], ['amber', 5, 11]], opensDoors: true,
  setup(e) { e.arena = e.data.arena || { x: e.x, y: e.y, z: e.z, r: 52 }; e.raid = true; e.goal = e.data.goal ? { x: e.data.goal[0] + 0.5, y: e.data.goal[1], z: e.data.goal[2] + 0.5 } : null; },
  ai(e) {
    const g = e.mgr.game, w = e.mgr.world, bs = e.bs;
    if (g.bosses.intro && g.bosses.intro.e === e) { e.ai.path = null; return; }
    if (e.stunned > 0) { e.stunned--; e.ai.path = null; return; }
    const p = BH.player(e, 60);
    const ph = e.phase = phaseOf(e, 0.55);
    let target = p && e.distTo(p) < 48 ? p : null;
    if (!target) { const v = e.mgr.nearest(e.x, e.y, e.z, 50, o => (o.type === 'villager' || o.type === 'hearthguard') && !o.dead); target = v; }
    if (!target) { if (e.goal && !e.ai.path) e.goTo(e.goal.x, e.goal.y, e.goal.z, e.def.speed); return; }
    e.lookAt(target.x, target.y + 1.4, target.z, 0.15);
    bs.cool--; e.anim.hornT = Math.max(0, (e.anim.hornT || 0) - 1);
    if (bs.move) { bs.move(e, target); return; }
    const d = e.distTo(target);
    BH.chase(e, target, e.def.speed * (ph === 2 ? 1.25 : 1)); e.charging = false;
    if (d < 4.2 && e.ai.cool <= 0) { e.anim.attack = 1; e.ai.cool = 26; if (target === g.player) BH.hurt(e, 10, 10); else target.damage(12, e, 'mob'); g.sound('mob_attack', e, { species: 'gloam_raider' }); }
    if (bs.cool > 0) return;
    bs.t = 0; bs.move = e.rng() < 0.5 ? hornCall : heraldCharge;
  },
});
function hornCall(e, t) {
  const g = e.mgr.game, bs = e.bs; bs.t++;
  if (bs.t === 1) { e.anim.hornT = 60; g.sound('herald_horn', e); BH.hold(e); g.toast('The Herald sounds the horn: reinforcements!', 'bad'); }
  if (bs.t % 12 === 0 && bs.t < 48) BH.ring(g, e.x, e.y + 2, e.z, 1.5 + bs.t * 0.25, [0.7, 0.55, 1], 18);
  if (bs.t === 40) { const alive = g.entities.count(o => (o.type === 'gloam_raider' || o.type === 'gloam_archer') && !o.dead); const goal = e.goal || { x: t.x, y: t.y, z: t.z }; for (let i = 0; i < Math.min(5, 14 - alive); i++) { const a = e.rng() * 6.283, x = e.x + Math.cos(a) * 5, z = e.z + Math.sin(a) * 5; const r = g.entities.spawn(i % 3 === 2 ? 'gloam_archer' : 'gloam_raider', x, BH.ground(e.mgr.world, Math.floor(x), Math.floor(z), Math.floor(e.y)), z, { persistent: false, raid: true, goal }); if (r) g.fx.puff(x, e.y + 0.5, z, [0.5, 0.3, 0.6], 8); } }
  if (bs.t > 60) { bs.move = null; bs.cool = 80; }
}
function heraldCharge(e, t) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { BH.hold(e); bs.dir = [t.x - e.x, t.z - e.z]; const l = Math.hypot(...bs.dir) || 1; bs.dir = [bs.dir[0] / l, bs.dir[1] / l]; e.charging = true; g.sound('boss_cast', e, { boss: e.type }); BH.tele(e, 'line', e.x, e.y + 0.3, e.z, 28, 0, [1, 0.5, 0.3], { to: [e.x + bs.dir[0] * 24, e.y + 0.3, e.z + bs.dir[1] * 24] }); }
  if (bs.t < 28) { e.turnToward(t.x, t.z, 0.2); bs.dir = [Math.sin(e.yaw), Math.cos(e.yaw)]; BH.hold(e); return; }
  e.ai.path = [[e.x + bs.dir[0] * 8, e.y, e.z + bs.dir[1] * 8]]; e.ai.pi = 0; e.ai.speed = 11;
  // the beast shoulders through walls
  for (let s = 1; s <= 3; s++) for (let dy = 0; dy < 4; dy++) for (const side of [-1, 0, 1]) {
    const x = Math.floor(e.x + bs.dir[0] * s - bs.dir[1] * side), y = Math.floor(e.y) + dy, z = Math.floor(e.z + bs.dir[1] * s + bs.dir[0] * side), v = w.get(x, y, z);
    if (v && PH.T_SOLID[v & 1023] && PH.BLOCKS[v & 1023].h >= 0 && PH.BLOCKS[v & 1023].h < 12 && (y > Math.floor(e.y) || dy > 0)) { w.set(x, y, z, 0); if (e.age % 2 === 0) g.fx.blockBreak(v, x, y, z, 5); if (e.age % 5 === 0) g.sound('block_break', { x, y, z }, { family: PH.BLOCKS[v & 1023].snd }); }
  }
  for (const o of e.mgr.near(e.x, e.y, e.z, 3.2, o => o.type === 'villager' || o.type === 'hearthguard')) o.damage(14, e, 'mob');
  if (e.distTo(g.player) < 3.2 && !bs.hit) { bs.hit = true; BH.hurt(e, 14, 13); }
  if (bs.t > 28 + 30 || e.hitWall) { e.charging = false; e.stunned = 20 * 3; BH.shake(g, 0.5); bs.move = null; bs.hit = false; bs.cool = 50; g.toast('The Herald’s beast is winded: strike!', 'warn'); }
}

// ---- Pale Sovereign -------------------------------------------------------------------------------
bossSpecies('pale_sovereign', {
  w: 6, h: 5, hp: 640, speed: 7, flies: true, noFall: true, noPhysics: true, armor: 0.2, hover: 0, hitPad: 0.6, deathTicks: 80, drops: [['moth_glider', 1, 1], ['prism_heart', 1, 1], ['void_silk', 4, 8], ['amber', 6, 12]], immune: ['sleep', 'drown', 'void', 'fall'],
  setup(e) { e.noPhysics = true; e.trail = []; for (let i = 0; i < 80; i++) e.trail.push([e.x, e.y, e.z, e.yaw]); e.ang = 0; e.alt = 112; e.rad = 46; },
  ai(e) {
    const g = e.mgr.game, w = e.mgr.world, bs = e.bs, D = g.bosses;
    const lit = D.spiresLit();
    const frac = e.hp / e.maxHp;
    const ph = e.phase = lit < 6 && frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    e.lit = lit;
    const p = BH.player(e, 160) || g.player;
    if (D.intro && D.intro.e === e) { e.ang += 0.006; sovereignFly(e); return; }
    if (ph !== bs.lastPhase) { if (bs.lastPhase) { g.toast(ph === 2 ? 'The Sovereign tears at the islands!' : 'The Sovereign dives for you!', 'bad'); BH.shake(g, 1); g.sound('boss_roar', e, { boss: e.type }); } bs.lastPhase = ph; bs.move = null; bs.cool = 60; }
    if (e.stunned > 0) { e.stunned--; e.y += (e.arena.y + 7 - e.y) * 0.05; sovereignFly(e, true); return; }
    // the lit spires burn it from afar
    if (lit > 0 && e.age % 60 === 0 && ph === 1) { e.hp = Math.max(1, e.hp - 6 * lit); g.fx.sparkle(e.x, e.y + 1, e.z, [1, 0.95, 0.6], 20); g.sound('spire_beam', e); }
    if (ph === 1 && lit >= 6 && !bs.fell) { bs.fell = true; e.stunned = 20 * 8; g.toast('All six lanterns burn: the Sovereign falls to the island!', 'good'); g.sound('boss_roar', e, { boss: e.type }); }
    bs.cool--;
    if (bs.move) { bs.move(e, p); sovereignFly(e); return; }
    e.ang += (ph === 3 ? 0.012 : 0.009) * (1 + (1 - frac) * 0.4);
    e.alt = e.arena.y + (ph === 3 ? 30 : 42); e.rad = ph === 3 ? 34 : 46;
    sovereignFly(e);
    if (bs.cool > 0) return;
    bs.t = 0;
    bs.move = ph === 1 ? drinkLightMove : ph === 2 ? (e.rng() < 0.6 ? tearIslands : drinkLightMove) : (e.rng() < 0.7 ? sovereignDive : tearIslands);
  },
  onDamage(e, amount, source, cause) { if (e.stunned > 0) return amount * 2.2; if (e.lit < 6 && e.phase === 1) { e.mgr.game.fx.sparkle(e.x, e.y + 2, e.z, [0.8, 0.8, 1], 6); return amount * 0.15; } return amount * 0.7; },
});
function sovereignFly(e, still) {
  const bs = e.bs, a = e.ang;
  const tx = e.arena.x + Math.cos(a) * e.rad, tz = e.arena.z + Math.sin(a) * e.rad, ty = e.alt + Math.sin(e.age * 0.03) * 2.5;
  if (!still) { const k = 0.08; e.px = e.x; e.py = e.y; e.pz = e.z; if (!bs.diveMode) { e.x += (tx - e.x) * k; e.y += (ty - e.y) * k * 0.7; e.z += (tz - e.z) * k; } }
  const dx = e.x - e.px, dz = e.z - e.pz, dy = e.y - e.py;
  if (Math.hypot(dx, dz) > 0.02) { e.pyaw = e.yaw; e.yaw = Math.atan2(dx, dz); }
  e.trail.unshift([e.x, e.y, e.z, e.yaw]); if (e.trail.length > 120) e.trail.pop();
  e.flying = true; e.noPhysics = true;
}
function drinkLightMove(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { g.sound('boss_cast', e, { boss: e.type }); }
  if (bs.t % 20 === 0 && bs.t < 160) {
    // light-giving blocks near the player lose their grip and fall
    let n = 0;
    for (let k = 0; k < 120 && n < 3; k++) {
      const x = Math.floor(p.x + (e.rng() - 0.5) * 50), z = Math.floor(p.z + (e.rng() - 0.5) * 50), y0 = Math.floor(p.y);
      for (let y = y0 + 10; y > y0 - 14; y--) { const v = w.get(x, y, z), B = PH.BLOCKS[v & 1023]; if (v && B.light && B.light[0] + B.light[1] + B.light[2] > 12 && (v & 1023) !== PH.ID.spire_core) { w.set(x, y, z, 0); g.entities.spawn('falling', x + 0.5, y + 0.5, z + 0.5, { block: v, debris: true, v: [0, -2, 0], spin: 2 }); g.bosses.streams.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, e, t: 0 }); n++; break; } }
    }
    if (n) g.sound('drink_light', e);
  }
  g.state.bossDark = Math.min(0.8, bs.t / 60);
  if (bs.t > 170) { bs.move = null; bs.cool = e.phase === 1 ? 60 : 90; }
}
function tearIslands(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { g.sound('boss_cast', e, { boss: e.type }); BH.shake(g, 0.6); bs.cx = p.x; bs.cz = p.z; bs.y = Math.floor(p.y); BH.tele(e, 'disc', p.x, p.y - 0.8, p.z, 40, 6.5, [0.6, 0.5, 1]); }
  if (bs.t === 40) {
    g.sound('boss_slam', e); BH.shake(g, 1.2);
    const R = 6.5, cx = Math.floor(bs.cx), cz = Math.floor(bs.cz);
    for (let dx = -7; dx <= 7; dx++) for (let dz = -7; dz <= 7; dz++) {
      if (Math.hypot(dx, dz) > R) continue;
      for (let y = bs.y + 2; y > bs.y - 18; y--) {
        const v = w.get(cx + dx, y, cz + dz), id = v & 1023;
        if (v && PH.T_SOLID[id] && PH.BLOCKS[id].h >= 0 && id !== PH.ID.relic_socket && id !== PH.ID.spire_core && !(PH.BLOCKS[id].name.indexOf('pale_pillar') === 0 && false)) { if (e.rng() < 0.7 || y > bs.y - 3) { w.set(cx + dx, y, cz + dz, 0); g.entities.spawn('falling', cx + dx + 0.5, y + 0.5, cz + dz + 0.5, { block: v, debris: true, v: [dx * 0.25 + (e.rng() - 0.5), 1 + e.rng() * 3, dz * 0.25 + (e.rng() - 0.5)], spin: 1 + e.rng() * 2 }); } }
      }
    }
    BH.ring(g, cx + 0.5, bs.y, cz + 0.5, 6, [0.7, 0.6, 1], 30);
  }
  if (bs.t > 70) { bs.move = null; bs.cool = e.phase === 3 ? 60 : 80; }
}
function sovereignDive(e, p) {
  const g = e.mgr.game, w = e.mgr.world, bs = e.bs; bs.t++;
  if (bs.t === 1) { bs.diveMode = true; bs.tx = p.x; bs.tz = p.z; bs.ty = p.y + 1; BH.tele(e, 'line', e.x, e.y, e.z, 40, 0, [0.9, 0.7, 1], { to: [bs.tx, bs.ty, bs.tz] }); g.sound('boss_cast', e, { boss: e.type }); e.diving = true; }
  if (bs.t < 40) { e.px = e.x; e.py = e.y; e.pz = e.z; e.y += 0.15; e.trail.unshift([e.x, e.y, e.z, e.yaw]); e.trail.pop(); e.yaw += (Math.atan2(bs.tx - e.x, bs.tz - e.z) - e.yaw) * 0.2; return; }
  const dx = bs.tx - e.x, dy = bs.ty - e.y, dz = bs.tz - e.z, L = Math.hypot(dx, dy, dz) || 1, sp = 1.6;
  e.px = e.x; e.py = e.y; e.pz = e.z;
  if (bs.t < 70 && L > 3) { e.x += dx / L * sp; e.y += dy / L * sp; e.z += dz / L * sp; e.yaw = Math.atan2(dx, dz); e.trail.unshift([e.x, e.y, e.z, e.yaw]); e.trail.pop(); if (e.distTo(p) < 4.2 && !bs.hit) { bs.hit = true; BH.hurt(e, 15, 13); } return; }
  if (bs.t < 120) { if (!bs.landed) { bs.landed = true; g.sound('boss_slam', e); BH.shake(g, 1); e.stunned = 20 * 3; g.toast('The Sovereign is grounded: strike its head!', 'warn'); BH.ring(g, e.x, e.y, e.z, 4, [0.8, 0.7, 1], 30); } return; }
  bs.diveMode = false; e.diving = false; bs.hit = false; bs.landed = false; bs.move = null; bs.cool = 70;
}

// ---- the director --------------------------------------------------------------------------------
class BossDirector {
  constructor(g) {
    this.g = g; this.markers = []; this.tele = []; this.clouds = []; this.undo = []; this.cooling = []; this.streams = []; this.currents = [];
    this.intro = null; this.ending = null; this.active = new Set();
  }
  attach(world) {
    this.world = world; this.loadMarkers(world); this.tele.length = 0; this.clouds.length = 0; this.undo.length = 0; this.cooling.length = 0; this.streams.length = 0; this.currents.length = 0;
    const g = this.g;
    g.mech.rush = (x, y, z) => this.current(x, y, z);
  }
  marker(rec) { /* markers are read straight from the structure plans, see loadMarkers */ }
  loadMarkers(world) {
    const dim = world.dim, gen = world.gen, names = dim === 0 ? ['matriarch_lair', 'colossus_lair', 'tyrant_lair'] : dim === 1 ? ['cinder_citadel'] : ['sovereign_isle'];
    this.markers = this.markers.filter(m => m.dim !== dim);
    for (const n of names) { let r = null; try { r = gen.locate('structure', n, 0, 0); } catch (e) { r = null; } if (!r || !r.plan) continue; const ent = r.plan.ents.find(q => q.type === 'boss_marker'); if (!ent) continue; const d = ent.data; this.markers.push({ type: d.boss, dim, x: ent.x, y: ent.y, z: ent.z, arena: { x: d.arena[0] + 0.5, y: d.arena[1] + 1, z: d.arena[2] + 0.5, r: d.radius, pillars: d.pillars, pockets: d.pockets, spires: d.spires } }); }
  }
  isBoss(type) { return !!(SPECIES[type] && SPECIES[type].boss); }
  defeated(type) { return !!(this.g.state.bosses[type] && this.g.state.bosses[type].defeated); }
  current(x, y, z) {
    for (const c of this.currents) { const dx = x + 0.5 - c.x, dz = z + 0.5 - c.z, d = Math.hypot(dx, dz); if (d < 14 && Math.abs(y - c.y) < 12) { const f = (1 - d / 14) * Math.min(1, (c.life - c.t) / 40) * c.power; return [-dx / (d || 1) * f * 1.2, -dz / (d || 1) * f * 1.2, 0.1]; } }
    return null;
  }
  spiresLit() { let n = 0; for (const k in this.g.state.spires) if (this.g.state.spires[k]) n++; return n; }
  summon(type, x, y, z, opts = {}) {
    const g = this.g, m = this.markers.find(q => q.type === type && q.dim === g.world.dim);
    const arena = opts.arena || (m && m.arena) || { x, y, z, r: 26 };
    const e = g.entities.spawn(type, x, y, z, { persistent: false, arena, intro: opts.intro, raid: opts.raid, goal: opts.goal, village: opts.village });
    if (!e) return null;
    e.boss = true;
    if (opts.intro && !g.world.film) this.startIntro(e);
    g.state.bossActive = type;
    g.emit('boss_start', { type, e });
    g.sound('boss_roar', e, { boss: type });
    return e;
  }
  startIntro(e) {
    const g = this.g, info = BOSS_INFO[e.type];
    this.intro = { e, t: 0, dur: 4.8, ang: e.yaw + 0.8 };
    if (g.ui && g.ui.root) { const el = h('div', 'boss-intro', g.ui.root); el.innerHTML = '<div class="bi-title" style="color:' + info.color + '">' + info.title + '</div><div class="bi-sub">' + info.sub + '</div><div class="bi-skip">Space to skip</div>'; this.intro.el = el; }
  }
  skipIntro() { if (this.intro) this.endIntro(); }
  endIntro() { const i = this.intro; if (!i) return; if (i.el) { i.el.classList.add('out'); setTimeout(() => i.el.remove(), 600); } this.intro = null; this.g.emit('boss_intro_end', {}); }
  introCamera(camera, alpha) {
    const i = this.intro; if (!i) return;
    const e = i.e, t = i.t / i.dur, big = Math.max(e.h, e.def.w * 1.4, e.type === 'pale_sovereign' ? 20 : 0);
    const d = big * 1.9 + 4, a = i.ang + t * 1.2, cy = e.y + e.h * (0.55 + 0.25 * t) + (e.type === 'pale_sovereign' ? 3 : 0);
    camera.position.set(e.x + Math.sin(a) * d, cy + 1.5 - t * 0.5, e.z + Math.cos(a) * d);
    camera.lookAt(e.x, cy - big * 0.12, e.z);
    camera.rotation.order = 'YXZ';
    camera.fov = 66 - t * 14; camera.updateProjectionMatrix();
  }
  bars() {
    const out = [], g = this.g;
    if (this.ending) return out;
    for (const e of g.entities.list) {
      if (!e.def.boss || e.removed || e.dead || !g.player) continue;
      if (Math.hypot(e.x - g.player.x, e.z - g.player.z) > 140) continue;
      const info = BOSS_INFO[e.type];
      let note = '';
      if (e.type === 'bramble_matriarch') note = e.weakpoint ? 'HEART EXPOSED' : e.phase === 3 ? 'Uprooted' : '';
      else if (e.type === 'geode_colossus') note = e.stunned > 0 ? 'STUNNED: mine its back' : '';
      else if (e.type === 'coral_tyrant') note = e.stunned > 0 ? 'STUNNED' : '';
      else if (e.type === 'cinder_king') note = e.flying ? 'Airborne' : '';
      else if (e.type === 'pale_sovereign') note = 'Spires lit ' + this.spiresLit() + '/6' + (e.stunned > 0 ? ' · GROUNDED' : '');
      out.push({ name: info.title.replace('The ', ''), frac: Math.max(0, e.hp / e.maxHp), note, color: info.color });
    }
    return out;
  }
  tick() {
    const g = this.g, w = g.world, p = g.player;
    if (!w || !p) return;
    if (this.intro) { this.intro.t += 1 / 20; if (this.intro.t > this.intro.dur || !this.intro.e || this.intro.e.removed) this.endIntro(); }
    // arena triggers
    if (!w.film && g.playing && !g.travelling && g.state.ticks % 10 === 0) for (const m of this.markers) {
      if (m.dim !== w.dim || m.type === 'hollow_herald' || this.defeated(m.type)) continue;
      if (g.entities.list.some(e => e.type === m.type && !e.dead && !e.removed)) continue;
      if (p.creative && !m.force) { /* creative players can wander in without waking it */ }
      const a = m.arena, dx = p.x - a.x, dz = p.z - a.z;
      const inside = m.type === 'pale_sovereign' ? Math.hypot(dx, dz) < 60 && p.y > 40 : Math.hypot(dx, dz) < a.r - 2 && Math.abs(p.y - a.y) < 22 && (m.type !== 'coral_tyrant' || p.y < SEA_LEVEL + 3);
      if (!inside || p.spectator || p.creative) continue;
      let sy = a.y + 0.2, sx = a.x, sz = a.z;
      if (m.type === 'bramble_matriarch') { sx = a.x - Math.sin(p.yaw) * 6; sz = a.z - Math.cos(p.yaw) * 6; sx = a.x; sz = a.z - 6; }
      else if (m.type === 'geode_colossus') { sx = a.x; sz = a.z; }
      else if (m.type === 'coral_tyrant') { sx = a.x; sz = a.z - 9; }
      else if (m.type === 'cinder_king') { sx = a.x; sz = a.z - 9; sy = a.y + 3; }
      else if (m.type === 'pale_sovereign') { sx = a.x + 46; sz = a.z; sy = a.y + 46; }
      this.summon(m.type, sx, sy, sz, { intro: true, arena: a });
    }
    // timed block changes (thorns, cooled lava)
    const now = g.state.ticks;
    if (this.undo.length) { const keep = []; for (const u of this.undo) { if (now < u.t) keep.push(u); else if (w.id(u.x, u.y, u.z) === (u.now & 1023)) { w.set(u.x, u.y, u.z, u.v); if (u.now === PH.V('thorns')) g.fx.blockBreak(u.now, u.x, u.y, u.z, 3); } } this.undo = keep; }
    if (this.cooling.length) { const keep = []; for (const c of this.cooling) { if (now < c.t) { keep.push(c); if (now % 7 === 0) g.fx.burst(1, (i, r) => ({ x: c.x + 0.5, y: c.y + 1.1, z: c.z + 0.5, v: [0, 1, 0], g: -0.3, drag: 0.5, life: 0.8, size: 0.2, col: [1, 0.6, 0.2], a: 0.8, shape: SPR.flame, add: true })); } else if (w.id(c.x, c.y, c.z) === PH.ID.lava) { w.set(c.x, c.y, c.z, PH.ID.basalt); g.fx.steam(c.x + 0.5, c.y + 1, c.z + 0.5); } } this.cooling = keep; }
    // spore clouds poison whoever stands in them
    for (const c of this.clouds) { c.t++; if (c.t % 4 === 0) g.fx.spores(c.x + (g.rng() - 0.5) * c.r, c.y + (g.rng() - 0.3), c.z + (g.rng() - 0.5) * c.r, 2); if (c.t % 20 === 0 && Math.hypot(p.x - c.x, p.z - c.z) < c.r && Math.abs(p.y + 1 - c.y) < 3 && !p.dead) { p.damage(2, 'boss', c.e); p.addEffect && p.addEffect('poison', 3); } }
    this.clouds = this.clouds.filter(c => c.t < c.life);
    for (const t of this.tele) t.t++;
    this.tele = this.tele.filter(t => t.t < t.dur + 6 && !(t.e && (t.e.dead || t.e.removed)));
    for (const s of this.streams) s.t++;
    this.streams = this.streams.filter(s => s.t < 24);
    for (const c of this.currents) c.t++;
    this.currents = this.currents.filter(c => c.t < c.life);
    if (this.currents.length && w.dim === 0) for (const c of this.currents) if (c.t % 4 === 0) g.fx.burst(1, (i, r) => ({ x: c.x + (r() - 0.5) * 12, y: c.y + 1 + r() * 4, z: c.z + (r() - 0.5) * 12, v: [0, 0.2, 0], g: 0, drag: 1, life: 0.8, size: 0.3, col: [0.8, 0.95, 1], a: 0.6, shape: SPR.bubble }));
    if (this.ending) this.tickEnding();
    // the boss fight ends if the player dies: the Matriarch heals, others leave
    if (p.dead) for (const e of g.entities.list) if (e.def.boss && !e.dead && e.type !== 'pale_sovereign') { if (!e.deathAck) { e.deathAck = 1; e.hp = e.maxHp; g.state.bossDark = 0; e.removed = e.type !== 'hollow_herald'; } }
    if (g.state.bossActive && !g.entities.list.some(e => e.def.boss && !e.dead && !e.removed)) { g.state.bossActive = null; g.state.bossDark = this.ending ? g.state.bossDark : 0; }
  }
  render(batches, alpha, time) {
    const g = this.g, { sprites, glows, boxes } = batches;
    for (const t of this.tele) {
      const k = Math.min(1, t.t / t.dur), a = (0.35 + 0.5 * Math.sin(t.t * 0.8) ** 2) * (t.t > t.dur ? Math.max(0, 1 - (t.t - t.dur) / 6) : 1), [r, gr, b] = t.color;
      if (t.kind === 'disc') { for (let i = 0; i < 16; i++) { const an = i / 16 * 6.283 + time * 0.8; glows.push(t.x + Math.cos(an) * t.r * k, t.y + 0.15, t.z + Math.sin(an) * t.r * k, 0.5, r, gr, b, a, SPR.glowdot, 0, 1, 1); } for (let i = 0; i < 24; i++) { const an = i / 24 * 6.283; glows.push(t.x + Math.cos(an) * t.r, t.y + 0.15, t.z + Math.sin(an) * t.r, 0.45, r, gr, b, a, SPR.glowdot, 0, 1, 1); } }
      else if (t.kind === 'ring') { const R = 2 + k * (t.e.arena ? t.e.arena.r : 20) * 0.55; for (let i = 0; i < 28; i++) { const an = i / 28 * 6.283; glows.push(t.x + Math.cos(an) * R, t.y + 0.1, t.z + Math.sin(an) * R, 0.45, r, gr, b, a * 0.8, SPR.glowdot, 0, 1, 1); } }
      else if (t.kind === 'line' && t.to) { const dx = t.to[0] - t.x, dy = t.to[1] - t.y, dz = t.to[2] - t.z, n = 22; for (let i = 1; i <= n; i++) { const f = i / n * (0.4 + 0.6 * k); glows.push(t.x + dx * f, t.y + dy * f, t.z + dz * f, 0.34, r, gr, b, a, SPR.glowdot, 0, 1, 1); } }
      else if (t.kind === 'arc') { for (let s = 2; s < t.r; s += 1.2) for (let q = -3; q <= 3; q++) { const an = t.a + q * 0.22 * t.w * k; glows.push(t.x + Math.sin(an) * s, t.y + 0.15, t.z + Math.cos(an) * s, 0.4, r, gr, b, a * 0.8, SPR.glowdot, 0, 1, 1); } }
    }
    for (const s of this.streams) { const e = s.e; if (!e || e.removed) continue; const f = s.t / 24, x = s.x + (e.x - s.x) * f, y = s.y + (e.y + e.h * 0.6 - s.y) * f + Math.sin(f * 3.14) * 1.2, z = s.z + (e.z - s.z) * f; glows.push(x, y, z, 0.5 * (1 - f * 0.5), 1, 0.85, 0.4, 0.9, SPR.glowdot, 0, 1, 1); }
    for (const c of this.clouds) for (let i = 0; i < 6; i++) { const an = i * 1.05 + time * 0.3; sprites.push(c.x + Math.cos(an) * c.r * 0.5, c.y + Math.sin(an * 1.3) * 0.5, c.z + Math.sin(an) * c.r * 0.5, 2.4, 0.55, 0.25, 0.7, 0.28 * Math.min(1, (c.life - c.t) / 40), SPR.puff, an, 1, 0.8); }
    // the Sovereign's serpent body follows its flight path
    for (const e of g.entities.list) if (e.type === 'pale_sovereign' && !e.removed) this.renderSerpent(e, boxes, alpha, time);
  }
  renderSerpent(e, boxes, alpha, time) {
    const rig = RIGS.pale_sovereign, light = e.lightCache, tr = e.trail;
    if (!tr || tr.length < 20) return;
    const scaleMat = rig.mats.scale, wingMat = rig.mats.wing;
    const m = new THREE.Matrix4(), q = new THREE.Matrix4(), s = new THREE.Matrix4(), eul = new THREE.Euler();
    for (let i = 1; i <= 14; i++) {
      const [x, y, z, yaw] = tr[Math.min(tr.length - 1, i * 5)], sc = 2.9 - i * 0.14;
      eul.set(0, yaw, 0, 'YXZ'); m.makeRotationFromEuler(eul); m.setPosition(x, y + Math.sin(time * 2 - i * 0.7) * 0.4, z);
      s.makeScale(sc, sc * 0.9, 3.0); m.multiply(s);
      boxes.push(m, [sc, sc * 0.9, 3.0], scaleMat.a, scaleMat.b, scaleMat.pat, scaleMat.flags, light, i / 17, null, e.hurtT > 0 ? e.hurtT / 8 : 0, e.dead ? Math.min(1, e.deathT / 70) : 0, 0);
      if (i % 2 === 0 && i < 12) for (const side of [-1, 1]) {
        eul.set(0, yaw, side * (0.5 + Math.sin(time * 2.4 - i) * 0.35), 'YXZ'); q.makeRotationFromEuler(eul); q.setPosition(x + Math.cos(yaw) * side * 1.0, y + 0.4, z - Math.sin(yaw) * side * 1.0);
        s.makeScale(3.6 - i * 0.2, 0.1, 2.8); q.multiply(s); q.multiply(new THREE.Matrix4().makeTranslation(side * 0.5, 0, 0));
        boxes.push(q, [3.6 - i * 0.2, 0.1, 2.8], wingMat.a, wingMat.b, wingMat.pat, wingMat.flags, light, i / 19, null, 0, e.dead ? Math.min(1, e.deathT / 70) : 0, 0);
      }
    }
  }
  // ---- victory ---------------------------------------------------------------------------------------
  finish(e, info) {
    const g = this.g, type = e.type;
    g.state.bosses[type] = { defeated: true, day: g.state.day };
    g.state.bossDark = 0;
    g.toast(BOSS_INFO[type].title + ' is defeated!', 'good');
    g.sound('boss_defeat', e, { boss: type });
    g.player.gainXp(120);
    g.fx.sparkle(e.x, e.y + e.h * 0.5, e.z, [1, 0.9, 0.5], 60);
    for (let i = 0; i < 10; i++) g.fx.rune(e.x, e.y + 1, e.z, [1, 0.85, 0.5], 12, 4);
    if (type === 'bramble_matriarch') this.heal(e, 24, PH.V('thorns'), [PH.V('moss_block'), PH.V('grass_block')]);
    if (type === 'cinder_king') { for (const c of this.cooling) c.t = 0; }
    if (type === 'coral_tyrant') this.currents.length = 0;
    if (type === 'geode_colossus') g.state.bossDark = 0;
    if (type !== 'hollow_herald') for (const o of g.entities.list) if (o !== e && (o.type === 'thornling' || o.type === 'ash_hound') && !o.dead && o.def.faction !== 'cinder_wild') o.die(g.player, 'boss');
    g.emit('boss_defeated', { type });
    if (type === 'pale_sovereign' && !g.world.film) this.beginEnding(e);
  }
  heal(e, R, from, toList) {
    const g = this.g, w = g.world, cx = Math.floor(e.arena.x), cz = Math.floor(e.arena.z), y0 = Math.floor(e.arena.y);
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) for (let y = y0 - 1; y <= y0 + 4; y++) if (w.get(cx + dx, y, cz + dz) === from) { w.set(cx + dx, y, cz + dz, PH.hashF(5, cx + dx, y, cz + dz) < 0.2 ? PH.V('sunpetal') : 0); }
    for (const u of this.undo) if (u.now === from) u.t = 0;
  }
  // The Sovereign falls: the world is swept through every Lens, then the credits roll
  beginEnding(e) {
    const g = this.g;
    this.ending = { t: 0, step: 0, ids: LENSES.filter(l => l.ready || true).map(l => l.id), origin: { x: e.x, y: e.y, z: e.z }, start: g.lens.id, sweepEvery: 2.0 };
    g.state.flags.ending = true;
  }
  tickEnding() {
    const g = this.g, en = this.ending; en.t += 1 / 20;
    const due = Math.floor(en.t / en.sweepEvery);
    if (due > en.step && en.step < en.ids.length) {
      const id = en.ids[en.step++];
      g.switchLens(id, { style: 'sweep', silent: true, origin: new THREE.Vector3(en.origin.x, en.origin.y, en.origin.z) });
    }
    if (en.step >= en.ids.length && en.t > en.ids.length * en.sweepEvery + 2.5) { const back = en.start; this.ending = null; g.switchLens(back, { style: 'sweep', silent: true }); g.credits.start(); }
  }
  onDeath(e, info) { /* handled by species.onDeath → finish */ }
  save() { return {}; }
  load(d) { }
}
const SEA_LEVEL = PH.C.SEA;

// ---- gates, sockets, spires, relics -----------------------------------------------------------------
// find a vertical frame of gate blocks around a clicked block: returns the interior rectangle
function findFrame(w, t, accept) {
  for (const axis of [0, 1]) for (let w0 = 2; w0 <= 6; w0++) for (let h0 = 3; h0 <= 8; h0++) {
    for (let ox = -(w0 + 1); ox <= 0; ox++) for (let oy = -(h0 + 1); oy <= 0; oy++) {
      const bx = t.x + (axis === 0 ? ox : 0), bz = t.z + (axis === 1 ? ox : 0), by = t.y + oy;
      let ok = true;
      for (let i = 0; i <= w0 + 1 && ok; i++) for (let j = 0; j <= h0 + 1 && ok; j++) {
        const edge = i === 0 || j === 0 || i === w0 + 1 || j === h0 + 1;
        const x = bx + (axis === 0 ? i : 0), z = bz + (axis === 1 ? i : 0), y = by + j, id = w.id(x, y, z);
        if (edge) { if (!accept(id) && !(i === 0 && j === 0) && !(i === w0 + 1 && j === 0) && !(i === 0 && j === h0 + 1) && !(i === w0 + 1 && j === h0 + 1)) ok = false; }
        else if (id && id !== PH.ID.cinder_portal && id !== PH.ID.pale_portal && !PH.BLOCKS[id].repl) ok = false;
      }
      if (ok) return { axis, x0: bx + (axis === 0 ? 1 : 0), z0: bz + (axis === 1 ? 1 : 0), y0: by + 1, w: w0, h: h0 };
    }
  }
  return null;
}
Object.assign(G, {
  // the Cinder gate: a ring of basalt bricks with the Resonant Core as its keystone, lit by a spark
  tryOpenGate(t) {
    const w = this.world, ID = PH.ID;
    if (w.dim === 2) return false;
    const accept = (id) => id === ID.basalt_bricks || id === ID.gate_frame || id === ID.keystone;
    const f = findFrame(w, t, accept);
    if (!f) { this.toast('The ring is not whole: a closed frame of basalt bricks, at least 2 by 3 inside.', 'warn'); return false; }
    // a keystone must crown the ring
    let key = false;
    for (let i = 0; i <= f.w + 1; i++) for (const j of [0, f.h + 1]) { const x = f.x0 - (f.axis === 0 ? 1 : 0) + (f.axis === 0 ? i : 0), z = f.z0 - (f.axis === 1 ? 1 : 0) + (f.axis === 1 ? i : 0); if (w.id(x, f.y0 - 1 + j, z) === ID.keystone) key = true; }
    for (let j = 0; j <= f.h + 1; j++) for (const i of [0, f.w + 1]) { const x = f.x0 - (f.axis === 0 ? 1 : 0) + (f.axis === 0 ? i : 0), z = f.z0 - (f.axis === 1 ? 1 : 0) + (f.axis === 1 ? i : 0); if (w.id(x, f.y0 - 1 + j, z) === ID.keystone) key = true; }
    if (!key) { this.toast('The ring needs a Resonant Core set into it as a keystone.', 'warn'); return false; }
    for (let i = 0; i < f.w; i++) for (let j = 0; j < f.h; j++) { const x = f.x0 + (f.axis === 0 ? i : 0), z = f.z0 + (f.axis === 1 ? i : 0); w.set(x, f.y0 + j, z, ID.cinder_portal | (f.axis << 10)); }
    this.sound('portal_open', t); this.fx.sparkle(f.x0 + 0.5, f.y0 + 1, f.z0 + 0.5, [1, 0.5, 0.15], 40); this.toast('The gate ignites: the Cinder Deep waits beyond.', 'good');
    this.emit('gate_open', { dim: 1 });
    return true;
  },
  useSocket(p, t, held) {
    const w = this.world, v = w.get(t.x, t.y, t.z), s = (v >> 10) & 3;
    const relics = { heartwood: 1, tidepearl: 2, crown_ember: 3 };
    if (s) { const name = ['', 'heartwood', 'tidepearl', 'crown_ember'][s]; if (!p.sneaking) { this.toast('The socket holds ' + ITEMS[name].label + '.'); return true; } w.set(t.x, t.y, t.z, v & 1023); p.give(mkStack(name)); this.sound('click', t); return true; }
    if (!held || !relics[held.name]) { this.toast('A socket for a relic: Heartwood, Tidepearl or Crown Ember.', 'warn'); return true; }
    const kind = relics[held.name];
    for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) for (let dy = -2; dy <= 2; dy++) { const o = w.get(t.x + dx, t.y + dy, t.z + dz); if ((o & 1023) === PH.ID.relic_socket && ((o >> 10) & 3) === kind) { this.toast('That relic already rests in a socket.', 'warn'); return true; } }
    w.set(t.x, t.y, t.z, PH.ID.relic_socket | (kind << 10));
    if (!p.creative) { p.inv.remove(held.name, 1); }
    this.sound('socket_set', t, { relic: kind }); this.fx.rune(t.x + 0.5, t.y + 1, t.z + 0.5, [0.7, 0.6, 1], 18, 0.8);
    // all three set: the Pale Gate opens
    let found = new Set();
    for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) for (let dy = -2; dy <= 2; dy++) { const o = w.get(t.x + dx, t.y + dy, t.z + dz); if ((o & 1023) === PH.ID.relic_socket && ((o >> 10) & 3)) found.add((o >> 10) & 3); }
    if (found.size === 3) {
      let tile = null; for (const c of w.chunks.values()) { if (!c.tiles) continue; for (const q of c.tiles.values()) if (q.type === 'pale_gate' && Math.hypot(q.x - t.x, q.z - t.z) < 14) tile = q; }
      const f = tile && tile.data ? tile.data.frame : null;
      if (f) { for (let x = f[0]; x <= f[3]; x++) for (let y = f[1]; y <= f[4]; y++) for (let z = f[2]; z <= f[5]; z++) w.set(x, y, z, PH.ID.pale_portal); tile.data.open = true; }
      this.sound('portal_open', t); this.toast('The three relics sing: the Pale Gate opens!', 'good'); this.fx.sparkle(t.x + 0.5, t.y + 3, t.z - 5, [0.7, 0.7, 1], 60); this.emit('gate_open', { dim: 2 });
    } else this.toast('The relic settles into the socket (' + found.size + ' of 3).', 'good');
    return true;
  },
  lightSpire(p, t) {
    const w = this.world, v = w.get(t.x, t.y, t.z), key = t.x + ',' + t.z;
    if (w.dim !== 2) return false;
    if ((v >> 10) & 1) { this.toast('This lantern already burns.'); return true; }
    const h = p.held();
    if (!h || !(h.name === 'torch' || h.name === 'lantern' || h.name === 'sparker' || /torch|lantern|ember|spark|glow/.test(h.name))) { this.toast('Light it with a torch, a lantern or a sparker.', 'warn'); return true; }
    w.set(t.x, t.y, t.z, PH.ID.spire_core | (1 << 10));
    this.state.spires[key] = true;
    this.sound('spire_light', t); this.fx.sparkle(t.x + 0.5, t.y + 1, t.z + 0.5, [1, 0.95, 0.6], 50);
    const n = this.bosses ? this.bosses.spiresLit() : 0;
    this.toast('Lantern Spire lit (' + n + ' of 6).', 'good'); this.emit('spire_lit', { n });
    return true;
  },
  usePortal(which) {
    const w = this.world, p = this.player;
    if (this.travelling) return;
    if (w.dim === 0) {
      if (which === 1) { const x = Math.floor(p.x / 8), z = Math.floor(p.z / 8); this.travel(1, { x: x + 0.5, y: 60, z: z + 0.5, arrive: () => this.arriveCinder(x, z) }); }
      else this.travel(2, { x: 0.5, y: (this.world.gen && 70) || 70, z: 28.5, arrive: () => this.arrivePale() });
    } else this.travel(0, { x: w.dim === 1 ? Math.floor(p.x * 8) + 0.5 : this.palePortalOrigin ? this.palePortalOrigin.x + 0.5 : 0.5, y: 80, z: w.dim === 1 ? Math.floor(p.z * 8) + 0.5 : this.palePortalOrigin ? this.palePortalOrigin.z + 0.5 : 0.5, arrive: () => this.arriveOverworld(w.dim) });
    this.portalCool = 100;
  },
  // find or make a standing place and a return ring in the Cinder Deep
  arriveCinder(x, z) {
    const w = this.world, p = this.player, ID = PH.ID;
    let y = -1;
    for (let yy = 60; yy > 33; yy--) if (!PH.T_SOLID[w.id(x, yy, z)] && !PH.T_SOLID[w.id(x, yy + 1, z)] && !PH.T_SOLID[w.id(x, yy + 2, z)] && PH.T_SOLID[w.id(x, yy - 1, z)] && w.id(x, yy - 1, z) !== ID.lava) { y = yy; break; }
    if (y < 0) { y = 48; for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) { w.set(x + dx, y - 1, z + dz, ID.basalt_bricks); for (let k = 0; k < 6; k++) w.set(x + dx, y + k, z + dz, 0); } }
    for (let dx = -2; dx <= 3; dx++) for (let dz = -1; dz <= 1; dz++) { w.set(x + dx, y - 1, z + dz, ID.basalt_bricks); for (let k = 0; k < 5; k++) w.set(x + dx, y + k, z + dz, 0); }
    // return ring: 2 x 3 interior in the x direction, crowned with a keystone
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 4; j++) { const edge = i === 0 || j === 0 || i === 3 || j === 4; if (edge) w.set(x + i, y + j, z, j === 4 && i === 1 ? ID.keystone : ID.basalt_bricks); else w.set(x + i, y + j, z, ID.cinder_portal); }
    p.teleport(x + 1.5, y, z + 1.5); this.portalCool = 100;
  },
  arrivePale() {
    const w = this.world, p = this.player, ID = PH.ID, gen = w.gen, s = gen.paleShape(0, 28), y = s ? s[0] + 1 : 70, x = 0, z = 28;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 5; j++) { const edge = i === 0 || j === 0 || i === 4 || j === 5; w.set(x - 2 + i, y + j, z + 3, edge ? ID.pale_bricks : ID.pale_portal); }
    this.palePortalOrigin = this.palePortalOrigin || null;
    p.teleport(x + 0.5, y, z - 1.5); this.portalCool = 100;
  },
  arriveOverworld(from) {
    const p = this.player, w = this.world;
    const gen = w.gen; let y = gen.heightAt(Math.floor(p.x), Math.floor(p.z)) + 1;
    p.teleport(p.x, Math.max(y, 64), p.z);
    const ID = PH.ID, x = Math.floor(p.x), z = Math.floor(p.z);
    // a cinder return ring beside the arrival point when none exists
    if (from === 1) { let have = false; for (let dx = -6; dx <= 6 && !have; dx++) for (let dz = -6; dz <= 6 && !have; dz++) for (let dy = -2; dy <= 4; dy++) if (w.id(x + dx, y + dy, z + dz) === ID.cinder_portal) have = true; if (!have) { for (let i = 0; i <= 3; i++) for (let j = 0; j <= 4; j++) { const edge = i === 0 || j === 0 || i === 3 || j === 4; w.set(x + 2 + i, y + j, z + 3, edge ? (j === 4 && i === 1 ? ID.keystone : ID.basalt_bricks) : ID.cinder_portal); for (let k = 0; k < 2; k++) w.set(x + 2 + i, y - 1, z + 3, ID.basalt_bricks); } } }
  },
  guardBlock(x, y, z) {
    for (const e of this.entities.list) { if (!e.def.boss || e.dead || e.removed || !e.arena) continue; const a = e.arena, d = Math.hypot(x + 0.5 - a.x, z + 0.5 - a.z); if (d < a.r + 3 && (y <= a.y - 1 || d > a.r - 3) && e.type !== 'hollow_herald' && e.type !== 'pale_sovereign') return true; }
    return false;
  },
  // the Herald's Horn rallies every ally nearby and steels the player
  useHorn(p) {
    if (this.hornCool > this.state.ticks) { this.toast('The horn is still ringing.'); return; }
    this.hornCool = this.state.ticks + 20 * 45;
    this.sound('herald_horn', p); this.fx.rune(p.x, p.y + 1, p.z, [0.8, 0.65, 1], 40, 3);
    let n = 0;
    for (const e of this.entities.list) { if (e.dead) continue; if (e.tamed && e.def.pet && e.distTo(p) < 60) { const q = BRAIN.randomPoint(e, p.x, p.z, 3); if (q) { e.x = e.px = q.x; e.y = e.py = q.y; e.z = e.pz = q.z; e.stop(); n++; } } if (e.type === 'hearthguard' && e.distTo(p) < 70 && !e.angry) { e.home = { x: p.x, y: p.y, z: p.z }; e.homeRange = 14; e.rallyT = 20 * 40; n++; } }
    p.addEffect && p.addEffect('strength', 40);
    this.toast(n ? 'The horn calls ' + n + ' to your side.' : 'The horn sounds: you feel steeled.', 'good');
  },
  drawAvatar(boxes, alpha, time) {
    const p = this.player, rig = RIGS.hearthfolk;
    const a = this.avatar || (this.avatar = { walk: 0, speed: 0, px: p.x, pz: p.z });
    const mv = Math.hypot(p.x - a.px, p.z - a.pz) * 60; a.px = p.x; a.pz = p.z;
    a.speed += (mv - a.speed) * 0.2; a.walk += Math.min(a.speed, 7) / 60 * 3.4;
    const fake = { id: 5, anim: { walk: a.walk, speed: a.speed, attack: p.swing > 0 ? p.swing : 0, graze: 0, work: 0, wave: 0, aim: 0 }, headPitch: -p.pitch * 0.6, headYaw: 0, sleeping: false, sitting: !!p.riding, onGround: p.onGround, age: 0 };
    const pose = {}; rig.anim(fake, pose, time);
    for (const k of Object.values(HAT_FOR)) pose[k] = { hide: true }; for (const k of Object.values(TOOL_FOR)) if (k) pose[k] = { hide: true };
    const m = new THREE.Matrix4(); m.makeRotationY(p.yaw + Math.PI); m.setPosition(p.x, p.y, p.z);
    const light = this.world ? this.entities.list.length >= 0 ? [0.9, 0.5, 0.4, 0.3] : [1, 0, 0, 0] : [1, 0, 0, 0];
    const sk = C3('#e0a878'), cm = (hex) => ({ a: C3(hex), b: C3(PH.shade(hex, -0.3)), pat: PAT.cloth, flags: 0 });
    drawRig(boxes, rig, m, pose, light, { recolor: { coat: cm('#3a6a9a'), apron: cm('#d8d0b8'), wrap: cm('#d89a2a'), hair: { a: C3('#5a3418'), b: C3('#3a2010'), pat: PAT.fur, flags: 0 } }, scale: 1 });
  },
});

// ---- the credits ---------------------------------------------------------------------------------
G.credits = {
  active: false, t: 0, cv: null,
  start() {
    const g = G; this.active = true; this.t = 0;
    g.playing = true; if (g.ui && g.ui.close) g.ui.close();
    const cv = this.cv = document.createElement('canvas'); cv.id = 'credits-cv'; cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40';
    document.body.appendChild(cv);
    this.stats = this.collect();
    if (g.audio) g.audio.event('credits_start', null);
    FONTS.load && FONTS.load();
  },
  collect() {
    const g = G, p = g.player, s = g.state, st = p.stats || {};
    const lens = g.lensesUsed ? g.lensesUsed.size : 1;
    const beaten = BOSS_ORDER.filter(t => s.bosses[t] && s.bosses[t].defeated).length;
    const mins = Math.floor(s.ticks / 1200);
    return [['Days survived', s.day + 1], ['Time played', Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min'], ['Creatures defeated', st.kills || 0], ['Blocks mined', st.mined || 0], ['Blocks placed', st.placed || 0], ['Distance walked', Math.round(st.walked || 0) + ' blocks'], ['Guardians defeated', beaten + ' of 6'], ['Looks worn', lens + ' of 12'], ['Times fallen', st.deaths || 0]];
  },
  skip() { this.finish(); },
  finish() { this.active = false; if (this.cv) { this.cv.remove(); this.cv = null; } G.toast('You may keep exploring. The world is yours.', 'good'); if (G.audio) G.audio.event('credits_end', null); },
  draw() {
    const g = G, e = this; e.t += g.frameDt;
    // slow orbit around the Reach with the lens turning over
    const cam = g.camera, a = e.t * 0.08, R = 60;
    cam.position.set(Math.cos(a) * R, 88 + Math.sin(e.t * 0.2) * 6, Math.sin(a) * R); cam.lookAt(0, 70, 0); cam.fov = 60; cam.updateProjectionMatrix();
    if (!g.transition && Math.floor(e.t / 9) !== e.lensStep && g.credits.active) { e.lensStep = Math.floor(e.t / 9); const ids = LENSES.map(l => l.id); g.switchLens(ids[e.lensStep % ids.length], { style: 'sweep', silent: true }); }
    const c = GFX.r.domElement;
    g.world.update(0, 0, 8, 5);
    g.resize(); g.drawScene(c.width, c.height, g.clock, { alpha: 1, noPlayer: true });
    const cv = e.cv; if (!cv) return;
    const W = cv.width = cv.clientWidth * (window.devicePixelRatio || 1), H = cv.height = cv.clientHeight * (window.devicePixelRatio || 1), x = cv.getContext('2d');
    x.clearRect(0, 0, W, H);
    const grad = x.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, 'rgba(6,4,14,0.55)'); grad.addColorStop(0.5, 'rgba(6,4,14,0.25)'); grad.addColorStop(1, 'rgba(6,4,14,0.6)'); x.fillStyle = grad; x.fillRect(0, 0, W, H);
    const u = H / 1080, lines = [['PRISMHOLD', 150, '#ffe9a8'], ['', 40], ['You walked from a single tree to the last light.', 46, '#eadfff'], ['', 70]];
    lines.push(['THE RUN', 54, '#bfa8ff'], ['', 24]); for (const [k, v] of e.stats) lines.push([k + '   ' + v, 44, '#f4f0ff']);
    lines.push(['', 90], ['GUARDIANS', 54, '#bfa8ff'], ['', 24]); for (const t of BOSS_ORDER) lines.push([BOSS_INFO[t].title + (G.state.bosses[t] && G.state.bosses[t].defeated ? '' : ' (unfaced)'), 40, BOSS_INFO[t].color]);
    lines.push(['', 90], ['MADE ENTIRELY OF CODE', 54, '#bfa8ff'], ['', 24], ['Every block, creature, sound and word was generated at runtime.', 38, '#f4f0ff'], ['Twelve ways of seeing one world.', 38, '#f4f0ff'], ['', 90], ['THANK YOU FOR PLAYING', 90, '#ffe9a8'], ['', 200]);
    let y = H - e.t * 62 * u, total = 0;
    for (const [txt, sz, col] of lines) { const s = sz * u; if (txt && y > -s && y < H + s) { FONTS.draw ? FONTS.draw(x, txt, W / 2, y, s, { align: 'center', color: col, font: sz > 100 ? 'brush' : 'pixel', shadow: true }) : (x.fillStyle = col, x.font = s + 'px serif', x.textAlign = 'center', x.fillText(txt, W / 2, y)); } y += s * 1.35; total += s * 1.35; }
    if (y < -40) e.finish();
    x.font = 22 * u + 'px sans-serif'; x.fillStyle = 'rgba(255,255,255,0.55)'; x.textAlign = 'right'; x.fillText('Space to skip', W - 30 * u, H - 28 * u);
  },
};
