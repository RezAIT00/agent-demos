// ---------------------------------------------------------------------------------------------
// PROGRESSION: the Milestone tree, the next-goal guidance and run statistics.
// ---------------------------------------------------------------------------------------------
// [id, name, description, parent, column, row]
const MILESTONES = [
  ['wake', 'First Light', 'Wake in a new world.', null, 0, 4],
  ['wood', 'Knock on Wood', 'Break a tree and take its log.', 'wake', 1, 4],
  ['bench', 'A Place to Work', 'Craft a crafting table.', 'wood', 2, 4],
  ['pick', 'Point of Contact', 'Craft a wooden pickaxe.', 'bench', 3, 4],
  ['stone', 'Stone Age', 'Craft a stone tool.', 'pick', 4, 4],
  ['furnace', 'Hot Stuff', 'Craft a furnace.', 'stone', 5, 4],
  ['copper', 'Green Shoots of Metal', 'Smelt a copper ingot.', 'furnace', 6, 3],
  ['iron', 'Iron Will', 'Smelt an iron ingot.', 'furnace', 6, 4],
  ['ironpick', 'Deeper Still', 'Craft an iron pickaxe.', 'iron', 7, 4],
  ['farm', 'Sown', 'Plant a crop.', 'bench', 3, 6],
  ['harvest', 'Reaped', 'Bake bread.', 'farm', 4, 6],
  ['breed', 'Full Pens', 'Breed two animals.', 'farm', 4, 7],
  ['tame', 'Friend in Fur', 'Tame a companion.', 'breed', 5, 7],
  ['fish', 'Gone Fishing', 'Catch something on a line.', 'farm', 5, 6],
  ['sleep', 'Good Night', 'Sleep through a night.', 'wake', 1, 2],
  ['village', 'Hearth and Home', 'Find a village of the Hearthfolk.', 'wake', 1, 1],
  ['trade', 'Fair Dealing', 'Trade with a villager.', 'village', 2, 1],
  ['raid', 'Hold the Hearth', 'Defend a village from the Gloam Host.', 'trade', 3, 0],
  ['herald', 'Silence the Horn', 'Defeat the Hollow Herald.', 'raid', 4, 0],
  ['brew', 'Bubbling Over', 'Brew a potion.', 'furnace', 6, 6],
  ['inscribe', 'Carved in Light', 'Inscribe a rune.', 'ironpick', 8, 6],
  ['spark', 'Bright Idea', 'Light a Spark Lamp with Sparkdust.', 'ironpick', 8, 7],
  ['rails', 'Clickety Clack', 'Ride a minecart.', 'iron', 7, 7],
  ['matriarch', 'Thorn in Its Side', 'Defeat the Bramble Matriarch.', 'ironpick', 8, 2],
  ['tyrant', 'Below the Tide', 'Defeat the Coral Tyrant.', 'ironpick', 8, 3],
  ['colossus', 'Shattered Giant', 'Defeat the Geode Colossus.', 'ironpick', 8, 4],
  ['cinder', 'Into the Cinder Deep', 'Pass through the Cinder Gate.', 'colossus', 9, 4],
  ['ember', 'Forged in Ember', 'Make an embersteel ingot.', 'cinder', 10, 5],
  ['king', 'Uncrowned', 'Defeat the Cinder King.', 'cinder', 10, 4],
  ['compass', 'Where It Points', 'Craft the Archive Compass.', 'king', 11, 4],
  ['archive', 'The Sunken Archive', 'Find the buried library.', 'compass', 12, 4],
  ['pale', 'The Pale Gate', 'Cross into the Pale Reach.', 'archive', 13, 4],
  ['sovereign', 'Last Lantern', 'Defeat the Pale Sovereign.', 'pale', 14, 4],
  ['glide', 'On Moth Wings', 'Take flight with the Moth-wing Glider.', 'sovereign', 15, 3],
  ['prismite', 'Hardest Light', 'Obtain prismite.', 'sovereign', 15, 5],
  ['lantern', 'Prism Lantern', 'Set a Prism Lantern alight.', 'sovereign', 15, 4],
  ['lenses', 'Twelve Ways of Seeing', 'View the world through all twelve Lenses.', 'wake', 1, 7],
  ['wanderer', 'Wayfarer', 'Set foot in eight different biomes.', 'wake', 2, 8],
  ['crossing', 'Border Walker', 'Walk across the border between two Realms.', 'wake', 1, 9],
  ['realms12', 'Twelve Realms', 'Stand in a Realm of every Lens: all twelve ways the land can be drawn.', 'crossing', 2, 9],
  ['kindred', 'Changing Colours', 'Watch a creature change style as it crosses a Realm border.', 'crossing', 3, 8],
  ['neondeep', 'Below the Lines', 'Descend into the Neon Deep, the one Realm under every other.', 'iron', 7, 8],
];

class Progress {
  constructor(game) {
    this.game = game; this.done = {}; this.byId = {};
    this.list = MILESTONES.map(([id, name, desc, parent, cx, cy]) => (this.byId[id] = { id, name, desc, parent, cx, cy }));
    const on = (ev, fn) => game.on(ev, fn);
    const got = (name) => this.onItem(name);
    on('pickup', (d) => got(d.item)); on('craft', (d) => got(d.item)); on('smelt_take', (d) => got(d.item));
    on('mine', (d) => { if (/_log$/.test(d.name)) this.award('wood'); });
    on('place', (d) => { if (/_crop$|_stem$|berry_bush/.test(d.name)) this.award('farm'); if (d.name === 'prism_lantern') this.award('lantern'); });
    on('breed', () => this.award('breed')); on('tame', () => this.award('tame')); on('fish', () => this.award('fish'));
    on('wake', () => this.award('sleep')); on('trade', () => this.award('trade')); on('raid_won', () => this.award('raid'));
    on('brew', () => this.award('brew')); on('inscribe', () => this.award('inscribe')); on('lamp_lit', () => this.award('spark'));
    on('ride', (d) => { if (d.type === 'minecart') this.award('rails'); }); on('village_found', () => this.award('village'));
    on('boss_defeated', (d) => this.award({ bramble_matriarch: 'matriarch', coral_tyrant: 'tyrant', geode_colossus: 'colossus', cinder_king: 'king', hollow_herald: 'herald', pale_sovereign: 'sovereign' }[d.type]));
    on('travel', (d) => { if (d.dim === 1) this.award('cinder'); if (d.dim === 2) this.award('pale'); });
    on('archive_found', () => this.award('archive')); on('glide', () => this.award('glide'));
  }
  reset(saved) { this.done = Object.assign({}, saved || {}); this.award('wake', true); }
  onItem(name) {
    if (/_log$/.test(name)) this.award('wood');
    if (name === 'crafting_table') this.award('bench');
    if (name === 'wood_pickaxe') this.award('pick');
    if (/^stone_(sword|pickaxe|axe|shovel|hoe)$/.test(name)) this.award('stone');
    if (name === 'furnace') this.award('furnace');
    if (name === 'copper_ingot') this.award('copper');
    if (name === 'iron_ingot') this.award('iron');
    if (name === 'iron_pickaxe') this.award('ironpick');
    if (name === 'bread') this.award('harvest');
    if (name === 'embersteel_ingot') this.award('ember');
    if (name === 'archive_compass') this.award('compass');
    if (name === 'prismite_shard' || name === 'raw_prismite') this.award('prismite');
  }
  award(id, quiet) {
    const m = this.byId[id];
    if (!m || this.done[id]) return;
    this.done[id] = this.game.state ? this.game.state.day + 1 : 1;
    if (!quiet) { this.game.toast('Milestone: ' + m.name, 'milestone'); this.game.sound('milestone', null); if (this.game.player) this.game.player.gainXp(4); }
    this.game.emit('milestone', { id });
  }
  tick() {
    const g = this.game, p = g.player;
    if (!p || g.state.ticks % 40 !== 0) return;
    if (Object.keys(p.stats.biomes).length >= 8) this.award('wanderer');
    if (LENSES.filter(l => p.stats.lenses[l.id]).length >= 12) this.award('lenses');
    for (const s of p.inv.slots) if (s) this.onItem(s.name);
    if (g.villages && g.world.dim === 0) { const v = g.villages.nearest(p.x, p.z, 48); if (v) { if (!v.found) { v.found = true; g.toast('You have found ' + v.name, 'good'); g.emit('village_found', { village: v }); } this.award('village'); } }
  }
  // always one clear next step toward the credits
  goalText() {
    const g = this.game, d = this.done, p = g.player, b = (g.state && g.state.bosses) || {};
    if (!p || p.creative || p.spectator) return '';
    if (!d.wood) return 'Punch a tree: hold the left button on its trunk.';
    if (!d.bench) return 'Press E, turn logs into planks, then four planks into a crafting table.';
    if (!d.pick) return 'Place the table and use it. Planks and sticks make a wooden pickaxe.';
    if (!d.stone) return 'Dig into stone for cobblestone and craft a stone pickaxe.';
    if (!d.furnace) return 'Eight cobblestone make a furnace. Keep some food and torches too.';
    if (!d.iron) return 'Find copper and iron ore underground, and smelt them with coal.';
    if (!d.ironpick) return 'Craft an iron pickaxe. The Hearthfolk in villages trade for amber and know the old stories.';
    const need = [];
    if (!b.bramble_matriarch) need.push('the Bramble Matriarch (deep Gloamwood)');
    if (!b.coral_tyrant) need.push('the Coral Tyrant (drowned temple, warm ocean)');
    if (!b.geode_colossus) need.push('the Geode Colossus (a vast geode far underground)');
    if (need.length && !b.cinder_king) return 'Defeat ' + need.join(', ') + '. Type /locate boss <name> or ask a cartographer.';
    if (!d.cinder) return 'Build the Cinder Gate: a 4 × 5 upright ring of basalt bricks with the Resonant Core set as the top keystone. Light it with a sparker.';
    if (!b.cinder_king) return (d.ember ? '' : 'Mine ember ore (iron pickaxe), smelt it and forge embersteel. ') + 'Then challenge the Cinder King in the Cinder Citadel.';
    if (!d.compass) return 'Craft the Archive Compass from the Heartwood, Tidepearl and Crown Ember, a compass and a block of amber.';
    if (!d.archive) return 'Use the Archive Compass and follow its needle to the Sunken Archive.';
    if (!d.pale) return 'In the Archive’s deepest hall, set the three relics in their sockets to open the Pale Gate.';
    if (!b.pale_sovereign) return 'Light the six Lantern Spires to pin the Pale Sovereign in light, then strike.';
    if (!d.lantern) return 'Glide to the outer islands, gather prismite, and craft the Prism Lantern from the Prism Heart.';
    return 'The world is yours. Build something worth seeing twelve ways.';
  }
  summary() { const n = Object.keys(this.done).length; return n + ' of ' + this.list.length + ' reached'; }
  svg() {
    const CW = 118, CH = 66;
    const W = 16 * CW + 60, H = 10 * CH + 40;
    const pos = (m) => [30 + m.cx * CW, 24 + m.cy * CH];
    let out = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '">';
    for (const m of this.list) if (m.parent) { const a = pos(this.byId[m.parent]), b = pos(m); out += '<path class="edge' + (this.done[m.id] ? ' done' : '') + '" d="M' + (a[0] + 22) + ' ' + a[1] + ' C ' + (a[0] + 70) + ' ' + a[1] + ' ' + (b[0] - 60) + ' ' + b[1] + ' ' + (b[0] - 22) + ' ' + b[1] + '" fill="none"/>'; }
    for (const m of this.list) {
      const [x, y] = pos(m), done = !!this.done[m.id], open = !m.parent || this.done[m.parent];
      out += '<g class="node' + (done ? ' done' : open ? ' open' : '') + '" data-m="' + m.id + '"><path d="M' + x + ' ' + (y - 22) + ' L' + (x + 21) + ' ' + (y - 9) + ' L' + (x + 21) + ' ' + (y + 11) + ' L' + x + ' ' + (y + 23) + ' L' + (x - 21) + ' ' + (y + 11) + ' L' + (x - 21) + ' ' + (y - 9) + ' Z"/><text x="' + x + '" y="' + (y + 5) + '" text-anchor="middle" class="mark">' + (done ? '✓' : open ? '◆' : '·') + '</text><text x="' + x + '" y="' + (y + 37) + '" text-anchor="middle" class="label">' + m.name + '</text></g>';
    }
    return out + '</svg>';
  }
}
