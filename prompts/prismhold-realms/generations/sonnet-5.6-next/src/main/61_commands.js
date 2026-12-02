// ---------------------------------------------------------------------------------------------
// DEBUG CONSOLE: /give /tp /time /weather /lens /summon /locate /gamemode /seed /setblock
// /fill /heal /kill /milestones /bench and /help.
// ---------------------------------------------------------------------------------------------
const BOSS_ALIASES = { matriarch: 'bramble_matriarch', bramble: 'bramble_matriarch', bramble_matriarch: 'bramble_matriarch', colossus: 'geode_colossus', geode: 'geode_colossus', geode_colossus: 'geode_colossus', tyrant: 'coral_tyrant', coral: 'coral_tyrant', coral_tyrant: 'coral_tyrant', king: 'cinder_king', cinder_king: 'cinder_king', herald: 'hollow_herald', hollow_herald: 'hollow_herald', sovereign: 'pale_sovereign', pale_sovereign: 'pale_sovereign' };
const COMMANDS = {
  help: ['', () => Object.keys(COMMANDS).map(k => '/' + k + ' ' + COMMANDS[k][0]).join('\n')],
  give: ['<item> [count]', (g, a) => {
    const name = a[0]; if (!ITEMS[name]) throw new Error('No such item: ' + name);
    let n = a[1] ? Math.max(1, Math.min(2304, parseInt(a[1], 10) || 1)) : 1;
    const label = ITEMS[name].label, total = n;
    while (n > 0) { const k = Math.min(n, ITEMS[name].stack); g.player.give(mkStack(name, k)); n -= k; }
    return 'Gave ' + total + ' × ' + label;
  }],
  tp: ['<x> <y> <z>', (g, a) => { const p = g.player; const [x, y, z] = [0, 1, 2].map(i => coord(a[i], [p.x, p.y, p.z][i])); p.dismount(); p.teleport(x, y, z); return 'Teleported to ' + x.toFixed(1) + ' ' + y.toFixed(1) + ' ' + z.toFixed(1); }],
  time: ['set <day|noon|sunset|night|midnight|sunrise|ticks> · add <ticks>', (g, a) => {
    const st = g.state, base = st.time - (((st.time % 24000) + 24000) % 24000);
    if (a[0] === 'add') { st.time += parseInt(a[1], 10) || 0; return 'Time is now ' + st.time; }
    const names = { day: 1400, sunrise: 200, noon: 6000, sunset: 11800, dusk: 12800, night: 14500, midnight: 18000 };
    const v = a[0] === 'set' ? a[1] : a[0];
    const t = names[v] !== undefined ? names[v] : parseInt(v, 10);
    if (Number.isNaN(t)) throw new Error('Unknown time: ' + v);
    st.time = base + t; st.dayTime = (t % 24000) / 24000; return 'Time set to ' + v;
  }],
  weather: ['<clear|rain|thunder> [seconds]', (g, a) => { if (!['clear', 'rain', 'thunder'].includes(a[0])) throw new Error('clear, rain or thunder'); g.weather.set(a[0], a[1] ? +a[1] : 600); if (a[0] === 'clear') { g.weather.level = 0; g.weather.storm = 0; } else { g.weather.level = 1; g.weather.storm = a[0] === 'thunder' ? 1 : 0; } return 'Weather: ' + a[0]; }],
  lens: ['<name>', (g, a) => { const q = a.join(' ').toLowerCase(); const l = LENSES.find(l => l.id === q || l.name.toLowerCase() === q) || LENSES.find(l => l.id.startsWith(q) || l.name.toLowerCase().includes(q)) || LENSES[parseInt(q, 10) - 1]; if (!l || !q) throw new Error('Lenses: ' + LENSES.map(l => l.id).join(', ')); g.switchLens(l.id); return 'Lens: ' + l.name; }],
  summon: ['<creature|boss> [x y z] [count]', (g, a) => {
    let type = a[0]; if (BOSS_ALIASES[type]) type = BOSS_ALIASES[type];
    const p = g.player, d = p.lookDir();
    const x = a.length > 3 ? coord(a[1], p.x) : p.x + d[0] * 6, y = a.length > 3 ? coord(a[2], p.y) : p.y + 0.2, z = a.length > 3 ? coord(a[3], p.z) : p.z + d[2] * 6;
    if (g.bosses && g.bosses.isBoss(type)) { g.bosses.summon(type, x, y, z, { intro: true }); return 'Summoned ' + SPECIES[type].name; }
    if (type === 'villager') { g.villages.spawnVillager(x, y, z, a[a.length > 3 ? 4 : 1] || 'farmer'); return 'A villager arrives'; }
    if (type === 'lightning') { g.weather.strike(Math.floor(x), Math.floor(y), Math.floor(z)); return 'Boom'; }
    if (type === 'raid') { g.villages.startRaid(); return 'The Gloam Host gathers…'; }
    if (!SPECIES[type] || !SPECIES[type].rig && type !== 'boat' && type !== 'minecart') throw new Error('Creatures: ' + Object.keys(SPECIES).filter(k => SPECIES[k].rig).join(', '));
    const n = Math.min(20, parseInt(a[a.length > 3 ? 4 : 1], 10) || 1);
    for (let i = 0; i < n; i++) g.entities.spawn(type, x + (i % 5) * 0.8, y, z + Math.floor(i / 5) * 0.8, { persistent: true });
    return 'Summoned ' + n + ' × ' + SPECIES[type].name;
  }],
  locate: ['<village|structure <name>|biome <name>|boss <name>>', (g, a) => {
    const p = g.player, gen = g.world.gen;
    const kind = a[0], name = a[1];
    let r = null, label = name || kind;
    if (kind === 'village') { r = gen.locate && gen.locate('structure', 'village', p.x, p.z); label = 'village'; }
    else if (kind === 'biome') { const b = PH.BIOMES.find(b => b.name === name); if (!b) throw new Error('Biomes: ' + PH.BIOMES.filter(b => b.dim === g.world.dim && !b.underground).map(b => b.name).join(', ')); r = b.underground ? findCaveBiome(gen, b.id, p.x, p.z) : gen.findBiome(b.id, p.x, p.z); }
    else if (kind === 'structure') { if (!gen.locate) throw new Error('Nothing to locate'); r = gen.locate('structure', name, p.x, p.z); if (!r) throw new Error('Structures: ' + (gen.structureNames ? gen.structureNames().join(', ') : '')); }
    else if (kind === 'boss') { const t = BOSS_ALIASES[name]; if (!t) throw new Error('Bosses: matriarch, colossus, tyrant, king, herald, sovereign'); if (t === 'hollow_herald') return 'The Hollow Herald only comes with a raid on a village.'; const lair = { bramble_matriarch: [0, 'matriarch_lair'], geode_colossus: [0, 'colossus_lair'], coral_tyrant: [0, 'tyrant_lair'], cinder_king: [1, 'cinder_citadel'], pale_sovereign: [2, 'sovereign_isle'] }[t]; const gg = lair[0] === g.world.dim ? gen : PH.makeGen(g.state.seed, lair[0]); r = gg.locate('structure', lair[1], lair[0] === g.world.dim ? p.x : 0, lair[0] === g.world.dim ? p.z : 0); label = SPECIES[t].name + (lair[0] !== g.world.dim ? ' (in the ' + ['Overworld', 'Cinder Deep', 'Pale Reach'][lair[0]] + ')' : ''); }
    else throw new Error('/locate village | structure <name> | biome <name> | boss <name>');
    if (!r) return 'Nothing like that nearby.';
    g.lastLocate = r;
    return label + ' at ' + Math.round(r.x) + ' ' + Math.round(r.y) + ' ' + Math.round(r.z) + ' (' + Math.round(Math.hypot(r.x - p.x, r.z - p.z)) + ' blocks)';
  }],
  gamemode: ['<survival|creative|spectator|hardcore>', (g, a) => { const m = { s: 'survival', c: 'creative', sp: 'spectator' }[a[0]] || a[0]; if (!['survival', 'creative', 'spectator', 'hardcore'].includes(m)) throw new Error('survival, creative, spectator or hardcore'); g.setMode(m); return 'Mode: ' + m; }],
  seed: ['', (g) => 'Seed: ' + g.state.seed],
  setblock: ['<x> <y> <z> <block> [state]', (g, a) => { const p = g.player; const x = Math.floor(coord(a[0], p.x)), y = Math.floor(coord(a[1], p.y)), z = Math.floor(coord(a[2], p.z)); const id = PH.ID[a[3]]; if (id === undefined) throw new Error('No such block: ' + a[3]); if (!g.world.isLoaded(x, z)) throw new Error('That place is not loaded'); g.world.set(x, y, z, id | ((parseInt(a[4], 10) || 0) << 10)); return 'Placed ' + a[3]; }],
  fill: ['<x1> <y1> <z1> <x2> <y2> <z2> <block>', (g, a) => { const p = g.player, base = [p.x, p.y, p.z]; const c = a.slice(0, 6).map((v, i) => Math.floor(coord(v, base[i % 3]))); const id = PH.ID[a[6]]; if (id === undefined) throw new Error('No such block: ' + a[6]); const n = (Math.abs(c[3] - c[0]) + 1) * (Math.abs(c[4] - c[1]) + 1) * (Math.abs(c[5] - c[2]) + 1); if (n > 40000) throw new Error('Too many blocks (' + n + ' > 40000)'); let done = 0; for (let y = Math.min(c[1], c[4]); y <= Math.max(c[1], c[4]); y++) for (let z = Math.min(c[2], c[5]); z <= Math.max(c[2], c[5]); z++) for (let x = Math.min(c[0], c[3]); x <= Math.max(c[0], c[3]); x++) if (g.world.set(x, y, z, id)) done++; return 'Filled ' + done + ' blocks'; }],
  heal: ['', (g) => { const p = g.player; p.hp = p.maxHp; p.food = 20; p.sat = 20; p.air = 300; p.fire = 0; p.effects.clear(); return 'Healed'; }],
  kill: ['[self|hostile|all|<type>|boss]', (g, a) => { const what = a[0] || 'self'; if (what === 'self') { g.player.damage(1000, 'debug'); if (!g.player.dead) { g.player.hp = 0; g.player.die('debug'); } return 'Oof'; } let n = 0; for (const e of g.entities.list) { if (e.removed || e.dead) continue; if (what === 'all' || (what === 'hostile' && e.def.hostile) || (what === 'boss' && e.def.boss) || e.type === what || e.type === BOSS_ALIASES[what]) { if (e.def.boss) e.damage(1e9, g.player, 'debug'); else e.die(g.player, 'debug'); n++; } } return 'Removed ' + n; }],
  damage: ['<amount> (hurts the active boss)', (g, a) => { const bosses = g.entities.list.filter(e => e.def.boss && !e.dead); for (const b of bosses) b.damage(+a[0] || 50, g.player, 'debug'); return bosses.length ? bosses.map(b => b.def.name + ' ' + Math.max(0, Math.round(b.hp)) + '/' + b.maxHp).join(', ') : 'No boss here'; }],
  milestones: ['', (g) => { g.ui.open('milestones'); return g.progress.summary(); }],
  xp: ['<levels>', (g, a) => { g.player.level += parseInt(a[0], 10) || 1; return 'Level ' + g.player.level; }],
  bench: ['[seconds] [lenses]', (g, a) => { if (a[1] === 'lenses') { g.bench(+a[0] || 4).then((r) => { g.ui.chat(g.benchText(r), 'result'); }); return 'Benchmark started: a fixed flight through every Lens (one Lens at a time)…'; } g.benchRealms(+a[0] || 24).then((r) => { g.ui.chat(g.benchText(r), 'result'); }); return 'Benchmark started: a flight across realm borders, then a flight inside one realm…'; }],
  difficulty: ['<peaceful|easy|normal|hard>', (g, a) => { if (!['peaceful', 'easy', 'normal', 'hard'].includes(a[0])) throw new Error('peaceful, easy, normal or hard'); g.state.difficulty = a[0]; if (a[0] === 'peaceful') for (const e of g.entities.list) if (e.def.hostile && !e.def.boss) e.removed = true; return 'Difficulty: ' + a[0]; }],
};
const coord = (s, base) => { if (s === undefined) throw new Error('Missing coordinate'); if (s[0] === '~') return base + (parseFloat(s.slice(1)) || 0); const v = parseFloat(s); if (Number.isNaN(v)) throw new Error('Bad coordinate: ' + s); return v; };
function findCaveBiome(gen, id, ox, oz) {
  for (let rad = 0; rad < 3000; rad += 32) { const n = Math.max(1, Math.floor(6.283 * rad / 32)); for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = Math.round(ox + Math.cos(a) * rad), z = Math.round(oz + Math.sin(a) * rad); for (const y of [-50, -30, -10, 10, 30]) if (gen.caveBiome(x, y, z) === id) return { x, y, z }; } }
  return null;
}
Object.assign(G, {
  command(text) {
    if (text[0] !== '/') { this.ui.chat('You: ' + text); return null; }
    const parts = text.slice(1).trim().split(/\s+/), cmd = COMMANDS[parts[0]];
    let out, ok = true;
    if (!cmd) { out = 'Unknown command. Try /help'; ok = false; }
    else { try { out = cmd[1](this, parts.slice(1)); } catch (e) { out = e.message; ok = false; } }
    if (out && this.ui) for (const line of String(out).split('\n')) this.ui.chat(line, ok ? 'result' : 'error');
    return { ok, out };
  },
  complete(text) {
    const parts = text.split(' ');
    const last = parts[parts.length - 1].replace(/^\//, '');
    const pool = parts.length === 1 ? Object.keys(COMMANDS).map(c => '/' + c) : parts[0] === '/give' || parts[0] === '/setblock' && parts.length === 5 ? ITEM_ORDER : parts[0] === '/summon' ? Object.keys(SPECIES) : parts[0] === '/lens' ? LENSES.map(l => l.id) : parts[0] === '/locate' ? ['village', 'structure', 'biome', 'boss'] : [];
    const hit = pool.find(c => c.startsWith(parts.length === 1 ? '/' + last : last));
    if (hit) parts[parts.length - 1] = hit;
    return parts.join(' ');
  },
});
