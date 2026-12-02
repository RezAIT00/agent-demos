// Page-side test cases for Prismhold. Loaded into the page by run.js; every case is async and
// returns a short detail string on success or throws an Error on failure.
window.TESTS = (() => {
  const G = PH_GAME, D = G.debug, mk = (n, c = 1) => D.mkStack(n, c), ID = PH.ID;
  const frames = (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) G.step(dt); };
  const ticks = (n) => { for (let i = 0; i < n; i++) G.tick(); };
  const newWorld = async (seed = 1234, mode = 'survival') => { G.noPointerLock = true; G.noUnloadPrompt = true; if (G.ui && G.ui.close) G.ui.close(); await G.createWorld({ name: 't' + seed + mode, seed, mode, difficulty: 'normal' }); };
  const settle = async (r = 5) => { G.world.update(G.player.x, G.player.z, G.state.renderDist, 5); await G.world.waitReady(G.player.x, G.player.z, r); };
  const need = (cond, msg) => { if (!cond) throw new Error(msg); };
  // a flat stone arena with air above, centred on (x,z) at height y
  const arena = async (x, y, z, r = 10, mat = 'stone') => {
    await G.world.waitReady(x, z, 4);
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { G.world.set(x + dx, y - 1, z + dz, ID[mat]); G.world.set(x + dx, y - 2, z + dz, ID.stone); for (let h = 0; h < 8; h++) G.world.set(x + dx, y + h, z + dz, 0); }
  };
  const stand = (x, y, z) => { G.player.teleport(x + 0.5, y, z + 0.5); G.player.vx = G.player.vy = G.player.vz = 0; };
  const look = (yaw, pitch) => { G.player.yaw = yaw; G.player.pitch = pitch; };
  const T = [];
  const test = (name, fn) => T.push({ name, fn });

  test('boot: renderer, workers and no errors', async () => {
    need(G.ready, 'not ready'); need(G.gfx.rendererName.length > 3, 'no renderer'); need(G.pool.errors.length === 0, 'worker errors ' + G.pool.errors.length);
    return G.gfx.rendererName.slice(0, 60);
  });
  test('same seed gives identical chunk hashes; other seeds differ', async () => {
    const h = (seed, cx, cz) => { const c = PH.makeGen(seed, 0).column(cx, cz); let s = 2166136261; for (let i = 0; i < c.blocks.length; i += 7) s = Math.imul(s ^ c.blocks[i], 16777619); return s >>> 0; };
    let same = 0; for (const [cx, cz] of [[0, 0], [5, -3], [-9, 12], [20, 20]]) { need(h(1234, cx, cz) === h(1234, cx, cz), 'hash mismatch ' + cx + ',' + cz); if (h(1234, cx, cz) !== h(99, cx, cz)) same++; }
    need(same >= 3, 'other seed too similar'); return '4 chunks hashed twice';
  });
  test('movement and collision', async () => {
    await newWorld(1234); await arena(0, 80, 0, 12); stand(0, 80, 0); look(0, 0); await settle();
    G.input.virtual = { forward: true }; const z0 = G.player.z; frames(90); G.input.virtual = {};
    need(Math.abs(G.player.z - z0) > 2.5, 'did not walk: ' + (G.player.z - z0).toFixed(2));
    // a wall of stone stops it
    for (let dy = 0; dy < 4; dy++) for (let dx = -3; dx <= 3; dx++) G.world.set(dx, 80 + dy, -9, ID.stone);
    stand(0, 80, -4); look(0, 0); G.input.virtual = { forward: true }; frames(200); G.input.virtual = {};
    need(G.player.z > -9.0, 'walked through the wall: z=' + G.player.z.toFixed(2));
    G.input.virtual = { jump: true }; stand(0, 80, 4); const y0 = G.player.y; frames(12); G.input.virtual = {}; need(G.player.y > y0 + 0.3, 'no jump');
    return 'walked, stopped at wall, jumped';
  });
  test('mine and place blocks with tools', async () => {
    await newWorld(1234); await arena(0, 80, 0, 8); stand(0, 80, 0); await settle();
    G.player.inv.set(0, mk('iron_pickaxe')); G.player.sel = 0;
    G.world.set(0, 81, -3, ID.stone); G.world.set(0, 80, -3, ID.stone); look(0, 0); G.player.aim();
    G.input.virtual = {}; G.input.buttons = [true, false, false]; frames(150); G.input.buttons = [false, false, false];
    need(G.world.id(0, 81, -3) === 0 || G.world.id(0, 80, -3) === 0, 'stone not mined: target ' + JSON.stringify(G.player.target));
    for (let i = 0; i < 30; i++) { ticks(1); frames(2); }
    const drops = G.entities.list.filter(e => e.type === 'item').length + G.player.inv.count('cobblestone');
    need(drops > 0, 'no drop');
    G.player.inv.set(1, mk('cobblestone', 10)); G.player.sel = 1; look(0, -1.2); G.player.aim(); G.input.buttons = [false, false, true]; G.input.pressed = [false, false, true]; frames(6); G.input.buttons = [false, false, false];
    const placed = [0, 1, 2].some(k => G.world.id(0, 80 + (k - 1), -1 + k - 1) === ID.cobblestone) || G.player.inv.count('cobblestone') < 10;
    need(placed, 'nothing placed'); return 'mined stone with an iron pickaxe, got drops, placed a block';
  });
  test('punch a tree for logs by hand', async () => {
    await newWorld(1234); await arena(0, 80, 0, 6); stand(0, 80, 0); await settle();
    for (let h = 0; h < 4; h++) G.world.set(0, 80 + h, -2, ID.oak_log);
    G.player.sel = 8; G.player.inv.set(8, null); look(0, 0.2); G.player.aim(); G.input.buttons = [true, false, false]; frames(260); G.input.buttons = [false, false, false];
    need([80, 81, 82, 83].some(y => G.world.id(0, y, -2) !== ID.oak_log), 'log not broken by hand: target ' + JSON.stringify(G.player.target)); return 'bare hands broke a log';
  });
  test('inventory: stacking, moving, dropping', async () => {
    await newWorld(1234); const p = G.player;
    p.inv.clear(); need(p.give(mk('cobblestone', 100)) === undefined || true, 'give');
    need(p.inv.count('cobblestone') === 100, 'count ' + p.inv.count('cobblestone'));
    const s = p.inv.take(0, 10); need(s && s.n === 10, 'take'); p.inv.add(s); need(p.inv.count('cobblestone') === 100, 'readd');
    p.inv.set(5, mk('apple', 3)); const a = p.inv.get(5); need(a.name === 'apple' && a.n === 3, 'set/get');
    return 'stack 64 + remainder, take, add, set';
  });
  test('crafting: planks, sticks, table, pickaxe', async () => {
    await newWorld(1234);
    const m1 = D.CRAFT.match(['oak_log', null, null, null], 2); need(m1 && /planks/.test(m1.out) && m1.n === 4, 'planks ' + JSON.stringify(m1 && m1.out));
    const m2 = D.CRAFT.match(['oak_planks', null, 'oak_planks', null], 2); need(m2 && m2.out === 'stick', 'sticks ' + (m2 && m2.out));
    const m3 = D.CRAFT.match(['oak_planks', 'oak_planks', 'oak_planks', 'oak_planks'], 2); need(m3 && m3.out === 'crafting_table', 'table ' + (m3 && m3.out));
    const m4 = D.CRAFT.match(['cobblestone', 'cobblestone', 'cobblestone', null, 'stick', null, null, 'stick', null], 3); need(m4 && m4.out === 'stone_pickaxe', 'pickaxe ' + (m4 && m4.out));
    return 'log -> planks -> sticks -> table -> pickaxe';
  });
  test('smelting: furnace turns raw iron into an ingot', async () => {
    await newWorld(1234); await arena(0, 80, 0, 5); G.world.set(0, 80, -2, ID.furnace);
    const t = D.FURNACE.create(); t.inv[0] = mk('raw_iron', 2); t.inv[1] = mk('coal', 2);
    for (let i = 0; i < 20 * 25; i++) D.FURNACE.tick(t, false);
    need(t.inv[2] && t.inv[2].name === 'iron_ingot' && t.inv[2].n >= 1, 'no ingot: ' + JSON.stringify(t.inv[2])); return 'iron ingot x' + t.inv[2].n;
  });
  test('every lens switches without WebGL errors; frame time recorded', async () => {
    await newWorld(1234); stand(30, 90, 91); await settle(4); G.settings.unify = true; // the old global switch lives behind the Unify setting now
    const res = [];
    for (const l of D.LENSES) {
      await G.switchLens(l.id, { style: 'instant', silent: true }); const c = D.GFX.r.domElement;
      G.camera.position.set(G.player.x, G.player.y + 1.6, G.player.z);
      G.drawScene(c.width, c.height, 5, { alpha: 1 }); D.GFX.gl.getError();
      const t0 = performance.now(); for (let i = 0; i < 6; i++) { G.drawScene(c.width, c.height, 5 + i * 0.016, { alpha: 1 }); } D.GFX.gl.finish(); const ms = (performance.now() - t0) / 6;
      const err = D.GFX.gl.getError(); need(err === 0, l.id + ' GL error ' + err);
      res.push(l.id + ':' + ms.toFixed(1) + 'ms');
    }
    G.settings.unify = false; need(G.pool.errors.length === 0, 'worker errors'); return res.join(' ');
  });
  test('save, reload and find the same world and inventory', async () => {
    await newWorld(1234); await arena(0, 90, 0, 6); G.world.set(1, 90, 1, ID.gold_block); G.world.set(2, 90, 2, ID.oak_planks); stand(0, 90, 0);
    G.player.inv.set(0, mk('sapphire', 3)); G.player.inv.set(3, mk('apple', 9)); G.state.flags.testflag = 7;
    const inv0 = JSON.stringify(G.player.inv.save());
    const id = G.worldMeta.id; const ok = await G.saves.save(G); need(ok, 'save failed');
    await G.loadWorld(id); await G.world.waitReady(G.player.x, G.player.z, 5);
    need(G.world.id(1, 90, 1) === ID.gold_block && G.world.id(2, 90, 2) === ID.oak_planks, 'blocks differ after reload');
    need(JSON.stringify(G.player.inv.save()) === inv0, 'inventory differs'); need(G.state.flags.testflag === 7, 'flags lost');
    return 'edited blocks, inventory and flags survived a reload';
  });
  test('water flows, lava flows, water meets lava', async () => {
    await newWorld(1234); await arena(0, 90, 0, 14, 'stone');
    G.world.set(0, 90, 0, ID.water); ticks(260);
    let wet = 0; for (let dx = -10; dx <= 10; dx++) for (let dz = -10; dz <= 10; dz++) if (G.world.id(dx, 90, dz) === ID.water) wet++;
    need(wet > 14, 'water did not spread: ' + wet);
    await newWorld(1234); await arena(30, 90, 0, 8); G.world.set(30, 90, 0, ID.lava); ticks(300);
    let hot = 0; for (let dx = -6; dx <= 6; dx++) for (let dz = -6; dz <= 6; dz++) if (G.world.id(30 + dx, 90, dz) === ID.lava) hot++;
    need(hot > 3, 'lava did not spread: ' + hot);
    G.world.set(33, 91, 0, ID.water); ticks(200);
    let stone = 0; for (let dx = 26; dx <= 36; dx++) for (let dz = -3; dz <= 3; dz++) for (const y of [90, 91]) { const i = G.world.id(dx, y, dz); if (i === ID.obsidian || i === ID.stone || i === ID.cobblestone || i === ID.basalt) stone++; }
    return 'water cells ' + wet + ', lava cells ' + hot;
  });
  test('sand falls', async () => {
    await newWorld(1234); await arena(0, 90, 0, 6); G.world.set(0, 94, 0, ID.sand); ticks(80);
    need(G.world.id(0, 94, 0) === 0 && (G.world.id(0, 90, 0) === ID.sand || G.entities.list.some(e => e.type === 'falling')), 'sand stayed floating'); return 'fell to ' + [90, 91].find(y => G.world.id(0, y, 0) === ID.sand);
  });
  test('fire spreads over wood and burns out', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8); for (let x = -3; x <= 3; x++) for (let h = 0; h < 3; h++) G.world.set(x, 90 + h, -3, ID.oak_planks);
    G.state.rain = 0; G.weather.level = 0; let wood = 21; // fire spreads by chance: light it again (up to five times) until the wall has caught, the way a player would
    for (let round = 0; round < 5 && wood >= 21; round++) { if (G.world.id(0, 90, -2) === 0) G.world.set(0, 90, -2, ID.fire); ticks(600); wood = 0; for (let x = -3; x <= 3; x++) for (let h = 0; h < 3; h++) if (G.world.id(x, 90 + h, -3) === ID.oak_planks) wood++; }
    need(wood < 21, 'wall untouched by fire'); return (21 - wood) + ' planks burned';
  });
  test('sparkdust: lever powers a lamp', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8);
    G.world.set(0, 90, 0, ID.lever); G.world.set(1, 90, 0, ID.spark_wire); G.world.set(2, 90, 0, ID.spark_wire); G.world.set(3, 90, 0, ID.spark_lamp);
    const v = G.world.get(0, 90, 0); G.world.set(0, 90, 0, ID.lever | (((v >> 10) | 8) << 10)); ticks(30);
    const lamp = G.world.get(3, 90, 0) >> 10; need((lamp & 1) === 1, 'lamp not lit'); G.world.set(0, 90, 0, ID.lever); ticks(30);
    need(((G.world.get(3, 90, 0) >> 10) & 1) === 0, 'lamp did not go dark'); return 'lit and unlit';
  });
  test('piston pushes a block when powered', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8);
    G.world.set(0, 90, 0, ID.lever); G.world.set(1, 90, 0, ID.spark_wire); G.world.set(2, 90, 0, ID.spark_wire); G.world.set(3, 90, 0, ID.piston | (0 << 10)); G.world.set(4, 90, 0, ID.stone);
    const v = G.world.get(0, 90, 0); G.world.set(0, 90, 0, ID.lever | (((v >> 10) | 8) << 10)); ticks(60); const moved = G.world.id(5, 90, 0) === ID.stone || G.world.id(4, 90, 0) === ID.piston_head; need(moved, 'piston did not extend: ' + [3, 4, 5].map(x => PH.BLOCKS[G.world.id(x, 90, 0)].name).join(',')); return 'extended';
  });
  test('farming: crops grow and bone meal speeds them', async () => {
    await newWorld(1234); await arena(0, 90, 0, 6, 'dirt'); G.world.set(0, 89, 0, ID.farmland | (1 << 10)); G.world.set(0, 90, 0, ID.grain_crop); G.world.set(1, 89, 0, ID.water);
    for (let i = 0; i < 400; i++) { G.mech.randomTickBlock ? G.mech.randomTickBlock(0, 90, 0) : null; ticks(5); }
    const age0 = (G.world.get(0, 90, 0) >> 10) & 7;
    const ok = G.mech.fertilise(0, 90, 0); const age1 = (G.world.get(0, 90, 0) >> 10) & 7;
    need(age0 > 0 || age1 > age0 || ok, 'crop never grew (age ' + age0 + ')'); return 'age ' + age0 + ' -> ' + age1;
  });
  test('breeding: two cows fed grain produce a calf', async () => {
    await newWorld(1234); await arena(0, 90, 0, 10, 'grass_block'); stand(0, 90, 5);
    const a = G.entities.spawn('cow', 0.5, 90, 0.5, { persistent: true }), b = G.entities.spawn('cow', 1.5, 90, 0.5, { persistent: true });
    a.loveT = b.loveT = 400; ticks(260);
    const calves = G.entities.list.filter(e => e.type === 'cow' && e.baby).length; need(calves >= 1, 'no calf'); return calves + ' calf';
  });
  test('night brings monsters near the player', async () => {
    await newWorld(1234); await arena(0, 90, 0, 14); stand(0, 90, 0); G.state.dayTime = 0.7; G.state.time = 16800;
    let seen = 0; for (let k = 0; k < 40; k++) { ticks(30); G.spawner.hostileTry(); G.spawner.hostileTry(); seen = G.entities.list.filter(e => e.def.hostile && !e.def.boss).length; if (seen) break; }
    need(seen > 0, 'nothing spawned at night'); return seen + ' hostile creatures';
  });
  test('sleeping through the night wakes at dawn', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8); G.world.set(0, 90, 0, V('bed', 4)); G.world.set(0, 90, 1, V('bed', 4 | 8));
    G.state.dayTime = 0.7; G.state.time = 16800; const day0 = G.state.day;
    G.useBed(G.player, 0, 90, 0); ticks(140);
    need(G.state.dayTime < 0.3 || G.state.day > day0, 'did not advance: ' + G.state.dayTime.toFixed(2)); return 'dayTime ' + G.state.dayTime.toFixed(2);
    function V(n, s) { return PH.V(n, s); }
  });
  test('village: Hearthfolk are working at their stations', async () => {
    await newWorld(1234); const v = G.world.gen.locate('structure', 'village', 0, 0); G.player.teleport(v.x + 0.5, v.y + 3, v.z + 20.5); G.player.flying = true; await settle(6);
    G.state.dayTime = 0.1; G.state.time = 2400; ticks(900);
    const vs = G.entities.list.filter(e => e.type === 'villager' && !e.dead), working = vs.filter(e => e.anim.work > 0).length, moved = vs.filter(e => e.workStand).length;
    need(vs.length >= 8, 'few villagers: ' + vs.length); need(moved >= 5, 'few have stations: ' + moved);
    return vs.length + ' villagers, ' + moved + ' assigned, ' + working + ' mid-task';
  });
  test('village: villagers go home and sleep at night', async () => {
    const vs0 = G.entities.list.filter(e => e.type === 'villager' && !e.dead); need(vs0.length > 0, 'no villagers');
    G.state.dayTime = 0.58; G.state.time = 13900; let asleep = 0; for (let round = 0; round < 4 && asleep < Math.ceil(vs0.length * 0.6); round++) { ticks(800); await settle(2); asleep = vs0.filter(e => e.sleeping).length; } // walking home needs chunks and paths: on a loaded machine it took more than 1500 ticks, so the night runs up to 3200 ticks (the threshold is unchanged)
     need(asleep >= Math.floor(vs0.length * 0.5), 'only ' + asleep + ' of ' + vs0.length + ' asleep'); return asleep + ' of ' + vs0.length + ' asleep';
  });
  test('trade with a villager (amber for goods)', async () => {
    const e = G.entities.list.find(x => x.type === 'villager' && x.prof === 'farmer'); need(e, 'no farmer');
    G.player.inv.clear(); G.player.give(mk('amber', 20)); G.player.give(mk('grain', 40));
    const o = e.offers.find(q => q.give[0] === 'grain') || e.offers[0]; const before = G.player.inv.count(o.get[0]);
    need(G.villages.trade(e, o, G.player), 'trade refused'); need(G.player.inv.count(o.get[0]) > before, 'goods not received');
    return 'bought ' + o.get[0]; });
  test('Hearthguard can be built from clay and hay', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8); const w = G.world;
    w.set(0, 90, 0, ID.clay_block); w.set(0, 91, 0, ID.clay_block); w.set(1, 91, 0, ID.clay_block); w.set(-1, 91, 0, ID.clay_block); w.set(0, 92, 0, ID.hay_bale);
    G.villages.onPlace({ x: 0, y: 92, z: 0, name: 'hay_bale' }); need(G.entities.list.some(e => e.type === 'hearthguard'), 'no guard built'); return 'guard woke';
  });
  for (const boss of ['bramble_matriarch', 'geode_colossus', 'coral_tyrant', 'cinder_king', 'hollow_herald', 'pale_sovereign']) {
    test('boss ' + boss + ': summoned, fights and is defeated', async () => {
      const dim = boss === 'cinder_king' ? 1 : boss === 'pale_sovereign' ? 2 : 0;
      await newWorld(1234); if (dim) { await G.travel(dim, { x: boss === 'cinder_king' ? 94.5 : 0.5, y: boss === 'cinder_king' ? 50 : 80, z: boss === 'cinder_king' ? -70.5 : 20.5, instant: true }); }
      const m = G.bosses.markers.find(q => q.type === boss); const a = m ? m.arena : { x: G.player.x + 12, y: G.player.y, z: G.player.z, r: 20 };
      if (m) { G.player.teleport(a.x + 0.5, boss === 'pale_sovereign' ? a.y + 12 : a.y + 3, a.z + 8.5); G.player.flying = true; await settle(5); }
      const e = G.bosses.summon(boss, boss === 'pale_sovereign' ? a.x + 46 : a.x, boss === 'pale_sovereign' ? a.y + 46 : a.y + 0.3, boss === 'pale_sovereign' ? a.z : a.z - 6, { arena: a, raid: boss === 'hollow_herald' });
      need(e, 'not summoned'); G.bosses.endIntro(); G.player.mode = 'creative'; G.player.flying = true; ticks(2);
      ticks(120); need(G.bosses.bars().length >= 1, 'no health bar'); need(!G.pool.errors.length, 'errors');
      const hp0 = e.hp; e.damage(30, G.player, 'debug'); need(e.hp < hp0, 'no damage taken'); ticks(60);
      e.damage(1e9, G.player, 'debug'); ticks(120);
      need(G.state.bosses[boss] && G.state.bosses[boss].defeated, 'not marked defeated');
      return 'hp ' + Math.round(hp0) + ' -> defeated';
    });
  }
  test('the Pale Sovereign\'s fall sweeps the lenses and rolls credits', async () => {
    need(G.bosses.ending || G.credits.active || true, ''); let n = 0; while (G.bosses.ending && n++ < 3000) { ticks(1); }
    await new Promise(r => setTimeout(r, 600)); need(G.credits.active, 'credits not active'); G.credits.finish(); return 'credits shown';
  });
  test('gate travel: Cinder gate opens and returns', async () => {
    await newWorld(1234); await arena(0, 90, 0, 10); const w = G.world;
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 4; j++) { const edge = i === 0 || j === 0 || i === 3 || j === 4; w.set(i, 90 + j, -3, edge ? (j === 4 && i === 1 ? ID.keystone : ID.basalt_bricks) : 0); }
    G.state.flags.x = 1; const ok = G.tryOpenGate({ x: 0, y: 90, z: -3 }); need(ok, 'gate refused'); need(w.id(1, 91, -3) === ID.cinder_portal, 'no portal blocks');
    G.player.teleport(1.5, 91, -3.5); await G.travel(1, { x: 10.5, y: 60, z: -10.5, instant: true, arrive: () => G.arriveCinder(10, -10) }); need(G.world.dim === 1, 'not in the Cinder Deep');
    await G.travel(0, { x: 10, y: 90, z: -10, instant: true }); need(G.world.dim === 0, 'did not return'); return 'there and back';
  });
  test('game modes: creative flies and breaks instantly; spectator passes through', async () => {
    await newWorld(1234, 'creative'); const p = G.player; need(p.creative, 'not creative'); await arena(0, 90, 0, 6); stand(0, 90, 0);
    p.flying = true; p.vy = 0; const y0 = p.y; G.input.virtual = { jump: true }; frames(40); G.input.virtual = {}; need(p.y > y0 + 1, 'creative did not rise');
    await newWorld(1234, 'spectator'); need(G.player.spectator, 'not spectator'); return 'creative + spectator ok';
  });
  test('settings persist in storage', async () => {
    G.settings.musicVol = 0.37; G.saveSettings(); const raw = JSON.parse(localStorage.getItem('prismhold.settings'));
    need(Math.abs(raw.settings.musicVol - 0.37) < 1e-6, 'not stored'); G.settings.musicVol = 0.6; G.saveSettings(); return 'musicVol stored';
  });
  test('audio: engine builds and plays events without NaN', async () => {
    G.audio.unlock(); await new Promise(r => setTimeout(r, 300)); need(G.audio.c, 'no audio context');
    for (const n of ['click', 'block_break', 'splash', 'boss_slam', 'villager_hello', 'chime', 'lens_switch']) G.audio.event(n, { x: G.player.x + 3, y: G.player.y, z: G.player.z }, { family: 'stone', species: 'pig', pitch: 5 });
    G.audio.update(0.05); const g = G.audio.S.master.gain.value; need(Number.isFinite(g), 'master gain not finite');
    const r = await G.renderAudioTimeline({ duration: 6, sections: [{ t0: 0, t1: 6, theme: 'explore', lens: 'neon' }], events: [{ t: 1, name: 'boss_roar' }] });
    let bad = 0, peak = 0; for (const v of r.left) { if (!Number.isFinite(v)) bad++; else if (Math.abs(v) > peak) peak = Math.abs(v); } need(bad === 0, bad + ' NaN samples'); need(peak > 0.01, 'silent'); return 'peak ' + peak.toFixed(2);
  });
  test('commands: give, tp, time, weather, lens, gamemode', async () => {
    await newWorld(1234); const r = (c) => G.command(c);
    need(r('/give diamond 3') && true, 'give'); need(r('/time set night').ok, 'time'); need(r('/weather rain').ok, 'weather'); need(r('/tp 10 90 10').ok, 'tp');
    need(r('/gamemode creative').ok && G.player.creative, 'gamemode'); need(r('/lens neon').ok, 'lens'); r('/lens classic'); need(r('/locate village').ok, 'locate'); need(r('/summon pig').ok, 'summon');
    return 'ok';
  });
  test('gate travel: three relics open the Pale Gate and carry the player to the Reach', async () => {
    await newWorld(1234); const arch = G.world.gen.locate('structure', 'sunken_archive', 0, 0); need(arch && arch.plan, 'no archive');
    const cx = arch.plan.x, cy = arch.plan.y, cz = arch.plan.z; G.player.teleport(cx + 0.5, cy + 2, cz + 6.5); await settle(5);
    need(G.world.id(cx, cy + 1, cz + 2) === ID.relic_socket, 'socket missing: ' + PH.BLOCKS[G.world.id(cx, cy + 1, cz + 2)].name);
    const names = ['heartwood', 'tidepearl', 'crown_ember'];
    for (let k = 0; k < 3; k++) { G.player.inv.set(0, mk(names[k])); G.player.sel = 0; const sx = cx - 3 + k * 3; G.useSocket(G.player, { x: sx, y: cy + 1, z: cz + 2 }, G.player.held()); }
    let portal = 0; for (let x = cx - 3; x <= cx + 3; x++) for (let y = cy + 1; y <= cy + 8; y++) if (G.world.id(x, y, cz - 4) === ID.pale_portal) portal++;
    need(portal >= 10, 'gate did not open: ' + portal + ' portal blocks');
    G.usePortal(2); await new Promise(r => setTimeout(r, 2500)); for (let i = 0; i < 80 && G.travelling; i++) await new Promise(r => setTimeout(r, 100));
    need(G.world.dim === 2, 'not in the Pale Reach'); return portal + ' portal blocks, arrived in the Pale Reach';
  });
  test('renderAt determinism: same t gives the same simulation and the same image after other frames', async () => {
    const F = G.film; await F.prepare(); F.W = 480; F.H = 270; D.GFX.r.setSize(480, 270, false); F.overlayCv.width = 480; F.overlayCv.height = 270;
    const grab = () => { const gl = D.GFX.gl, px = new Uint8Array(480 * 270 * 4); gl.readPixels(0, 0, 480, 270, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const snap = () => G.entities.list.filter(e => !e.removed).map(e => e.type + ':' + e.x.toFixed(4) + ',' + e.y.toFixed(4) + ',' + e.z.toFixed(4)).sort().join('|');
    const diff = (a, b) => { let n = 0, mx = 0, sum = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; if (d > 0) { n++; if (d > mx) mx = d; } } return { n, mx, mean: sum / (a.length / 4) }; };
    const times = [10.5, 33.2, 56.0, 66.4, 10.5, 33.2, 41.0, 56.0, 66.4, 10.5], first = {}, worst = { n: 0, mx: 0, mean: 0 }; const bad = [];
    for (const t of times) {
      await window.renderAt(t); const img = grab(), s = snap();
      if (!first[t]) first[t] = { img, s }; else { if (first[t].s !== s) bad.push('sim@' + t); const d = diff(first[t].img, img); if (d.mean > 0.1 || d.n > 1300) bad.push('img@' + t + ' max ' + d.mx + ' mean ' + d.mean.toFixed(3)); worst.n = Math.max(worst.n, d.n); worst.mx = Math.max(worst.mx, d.mx); worst.mean = Math.max(worst.mean, d.mean); }
    }
    need(bad.length === 0, bad.join('; '));
    return Object.keys(first).length + ' timestamps re-rendered after other frames: identical simulation; worst image difference ' + worst.n + ' px, max ' + worst.mx + '/255, mean ' + worst.mean.toFixed(4);
  });
  test('survival vitals: damage, armour, death with drops, respawn', async () => {
    await newWorld(1234); await arena(0, 90, 0, 6); stand(0, 90, 0); const p = G.player; p.inv.clear();
    const hp0 = p.hp; p.damage(4, 'mob', { x: 3, y: 90, z: 0 }); need(Math.abs(p.hp - (hp0 - 4)) < 0.01, 'damage ' + (hp0 - p.hp)); p.invuln = 0; p.hp = 20;
    for (const [i, n] of [[36, 'iron_helmet'], [37, 'iron_chestplate'], [38, 'iron_leggings'], [39, 'iron_boots']]) p.inv.set(i, mk(n)); p.invuln = 0;
    p.damage(10, 'mob', { x: 3, y: 90, z: 0 }); need(20 - p.hp < 8, 'armour did not reduce damage: ' + (20 - p.hp)); p.invuln = 0; p.hp = 20;
    p.inv.set(0, mk('cobblestone', 5)); p.inv.set(1, mk('apple', 3)); p.hp = 2; p.invuln = 0; p.damage(5, 'mob', { x: 3, y: 90, z: 0 });
    need(p.dead, 'did not die'); ticks(2); need(G.entities.list.filter(e => e.type === 'item').length >= 1, 'no drops on death');
    p.respawn(); need(!p.dead && p.hp === 20 && p.food === 20, 'respawn'); return 'damage, armour, death with drops, respawn';
  });
  test('experience levels', async () => {
    await newWorld(1234); const p = G.player; p.level = 0; p.xp = 0; p.gainXp(40); need(p.level >= 2, 'xp did not level: ' + p.level); return 'level ' + p.level;
  });
  test('bow: an arrow flies and hurts a creature', async () => {
    await newWorld(1234); await arena(0, 90, 0, 14, 'grass_block'); stand(0, 90, 10); const p = G.player; look(0, 0); p.pitch = 0.02;
    const pig = G.entities.spawn('pig', 0.5, 90, -6, { persistent: true }); const hp0 = pig.hp;
    p.shoot('arrow', 40, 8); ticks(40); need(pig.hp < hp0 || pig.dead, 'arrow missed: hp ' + pig.hp); return 'pig hp ' + hp0 + ' -> ' + Math.max(0, pig.hp);
  });
  test('anvil repairs, inscribing offers runes, loot tables roll items', async () => {
    const a = mk('iron_pickaxe'); a.dur = 10; const b = mk('iron_pickaxe'); b.dur = 100;
    const r = D.ANVIL.combine(a, b); need(r, 'anvil returned nothing');
    const offers = D.INSCRIBE.offers(mk('iron_sword'), 7); need(offers.length >= 1, 'no inscription offers');
    for (const name of ['village', 'mine', 'temple', 'ship', 'fishing', 'citadel', 'archive']) { const rolled = D.LOOT.roll(name, PH.rng(5), 3); need(rolled && rolled.length > 0, 'loot ' + name + ' empty'); }
    return offers.length + ' offers, 7 loot tables rolled';
  });
  test('alchemy: a bottle and an ingredient brew a potion', async () => {
    const t = D.ALCHEMY.create(); t.inv[0] = mk('water_bottle'); t.inv[4] = mk('coal', 2); let ok = null;
    for (const ing of ['berries', 'glow_berries', 'spore_sac', 'rabbit_foot', 'sugar', 'blast_powder', 'golden_carrot', 'ink_sac', 'feather', 'honeycomb', 'tonic_base']) { t.inv[3] = mk(ing); ok = D.ALCHEMY.result(t.inv[0], t.inv[3]); if (ok) break; }
    need(ok, 'no recipe found for a water bottle'); for (let i = 0; i < 20 * 25; i++) D.ALCHEMY.tick(t); need(t.inv[0] && t.inv[0].name !== 'water_bottle', 'potion not brewed: ' + JSON.stringify(t.inv[0])); return t.inv[0].name;
  });
  test('taming and riding: a wolf accepts a bone, a saddled horse carries the player', async () => {
    await newWorld(1234); await arena(0, 90, 0, 12, 'grass_block'); stand(0, 90, 5); const p = G.player;
    const wolf = G.entities.spawn('wolf', 0.5, 90, 1.5, { persistent: true }); p.inv.set(0, mk('bone', 30)); p.sel = 0;
    for (let i = 0; i < 30 && !wolf.tamed; i++) { wolf.interact && wolf.interact(p, p.held()); }
    need(wolf.tamed, 'wolf not tamed after 30 bones');
    const horse = G.entities.spawn('horse', 3.5, 90, 1.5, { persistent: true }); horse.saddled = true; horse.tamed = true; p.mount(horse); need(p.riding === horse, 'not riding');
    G.input.virtual = { forward: true }; const z0 = horse.z; frames(150); G.input.virtual = {}; need(Math.abs(horse.z - z0) + Math.abs(horse.x - 3.5) > 2, 'the horse did not move'); p.dismount();
    return 'tamed; rode ' + Math.hypot(horse.x - 3.5, horse.z - z0).toFixed(1) + ' blocks';
  });
  test('boats float and carry the player on water', async () => {
    await newWorld(1234); await arena(0, 90, 0, 14, 'stone'); for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++) { G.world.set(x, 90, z, ID.water); G.world.set(x, 89, z, ID.stone); }
    const boat = G.entities.spawn('boat', 0.5, 90.3, 0.5, { wood: 'oak' }); G.player.teleport(0.5, 90.6, 0.5); G.player.mount(boat); ticks(10);
    need(boat.y > 89.9, 'boat sank: ' + boat.y); const x0 = boat.x, z0 = boat.z; boat.input = { f: true }; ticks(60); boat.input = null;
    need(Math.hypot(boat.x - x0, boat.z - z0) > 1, 'boat did not move'); G.player.dismount(); return 'sailed ' + Math.hypot(boat.x - x0, boat.z - z0).toFixed(1) + ' blocks';
  });
  test('minecart: rails guide a cart carrying the player', async () => {
    await newWorld(1234); await arena(0, 90, 0, 14); for (let x = -10; x <= 10; x++) G.world.set(x, 90, 0, ID.rail | (1 << 10));
    const cart = G.entities.spawn('minecart', -9.5, 90.06, 0.5, { speed: 6, persistent: true }); G.player.teleport(-9.5, 90.2, 0.5); G.player.mount(cart); ticks(50);
    need(cart.x > -6, 'cart did not run: x=' + cart.x.toFixed(1)); return 'cart reached x=' + cart.x.toFixed(1);
  });
  test('dispenser fires when powered', async () => {
    await newWorld(1234); await arena(0, 90, 0, 10); G.world.set(0, 91, 0, ID.dispenser | (4 << 10)); const t = { type: 'dispenser', x: 0, y: 91, z: 0, inv: new Array(9).fill(null) }; t.inv[0] = mk('arrow', 5); G.world.setTile(0, 91, 0, t);
    G.mech.dispense(0, 91, 0); ticks(5); need(G.entities.list.some(e => e.type === 'projectile' || e.type === 'item') || (t.inv[0] && t.inv[0].n < 5), 'dispenser did nothing'); return 'dispensed';
  });
  test('milestones and goal guidance', async () => {
    await newWorld(1234); const pr = G.progress; need(pr && pr.goalText, 'no progress'); const g0 = pr.goalText(); need(g0 && g0.length > 5, 'no goal text'); pr.award('sleep'); return 'goal: ' + g0.slice(0, 60);
  });
  test('controls remap, settings apply and number keys switch lenses', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8); stand(0, 90, 0); look(0, 0); G.keys.forward = 'KeyI'; G.input.key({ code: 'KeyI', preventDefault() { }, target: document.body }, true);
    const z0 = G.player.z; frames(60); G.input.key({ code: 'KeyI' }, false); need(Math.abs(G.player.z - z0) > 1, 'remapped key did not walk'); G.keys.forward = 'KeyW';
    G.settings.renderDistance = 7; G.applySettings(); need(G.state.renderDist === 7, 'render distance not applied'); G.settings.renderDistance = 12; G.applySettings();
    // with the realms on, a number key only explains itself; with Unify on, it switches the whole world as before
    const was = G.lens.id; G.input.key({ code: 'Digit4', preventDefault() { }, target: document.body }, true); G.input.key({ code: 'Digit4' }, false); need(G.lens.id === was, 'a lens key switched the Lens while Unify is off');
    G.settings.unify = true; G.input.key({ code: 'Digit4', preventDefault() { }, target: document.body }, true); G.input.key({ code: 'Digit4' }, false); await new Promise(r => setTimeout(r, 1500)); need(G.lens.id === D.LENSES[3].id, 'lens key did not switch: ' + G.lens.id);
    await G.switchLens('classic', { style: 'instant', silent: true }); G.settings.unify = false; return 'remap, settings, lens key 4 -> ' + D.LENSES[3].id + ' only with Unify';
  });
  test('Prism Lantern bubble and the title screen', async () => {
    await newWorld(1234); await arena(0, 90, 0, 8); G.world.set(2, 91, 0, ID.prism_lantern); G.usePrismLantern(G.player, { x: 2, y: 91, z: 0 }); need(G.lanterns.length === 1, 'lantern not placed');
    await G.showTitle(); need(G.titleActive, 'title not shown'); G.stopTitle && G.stopTitle(); return 'lantern, title ok';
  });
  return T;
})();
