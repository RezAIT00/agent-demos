// stills/*.png at 1920x1080 from the real game on the real GPU:
//   realm interiors (all twelve Lenses), borders, the five-realm aerial, a creature mid-crossing, every boss, the Pale Reach spires,
//   the Realm Atlas screen and the arrival card.   node tools/stills.js [filter]
const { open, grab } = require('./harness');
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '..'), outDir = path.join(ROOT, 'stills'); fs.mkdirSync(outDir, { recursive: true });
const only = process.argv[2] || '';
const plan = JSON.parse(fs.readFileSync(path.join(ROOT, 'work', 'stills_plan.json'), 'utf8'));
const sites = JSON.parse(fs.readFileSync(path.join(ROOT, 'work', 'border_sites_1234.json'), 'utf8')).sites;
const save = (name, dataUrl) => fs.writeFileSync(path.join(outDir, name + '.png'), Buffer.from(dataUrl.split(',')[1], 'base64'));
const want = (name) => !only || name.includes(only);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

(async () => {
  const { browser, page, logs } = await open({ width: 1920, height: 1080 });
  page.setDefaultTimeout(1800000);
  await page.evaluate(async () => { await PH_GAME.prepareAllLenses(); });
  const view = async (o) => { const r = await page.evaluate(async (o) => PH_GAME.view(o), o); return r; };
  // the height of the tallest tree, roof or hill ahead of the camera, so that no still is taken from inside a canopy
  const topAhead = (x, z, dx, dz, reach) => page.evaluate(({ x, z, dx, dz, reach }) => { const w = PH_GAME.world; let m = -999; for (let d = -3; d <= reach; d += 3) for (let s = -4; s <= 4; s += 4) m = Math.max(m, w.topY(Math.floor(x + dx * d - dz * s), Math.floor(z + dz * d + dx * s), false)); return m; }, { x, z, dx, dz, reach });
  const shot = async (name) => { const data = await page.evaluate(() => document.getElementById('view').toDataURL('image/png')); save(name, data); console.log('  wrote', name); };
  let n = 0; const num = () => String(++n).padStart(2, '0');
  const NAMES = ['photoreal', 'classic', 'neon', 'anime', 'clay', 'watercolor', 'woodblock', 'blueprint', 'paper', 'console', 'handheld', 'ascii'];

  // ---- 1. every realm from the inside ------------------------------------------------------------------------------------------
  for (const it of plan.interiors) {
    const name = num() + '_realm_' + it.id + '_' + slug(it.realm); if (!want(name)) continue;
    const turn = { console: 2.3 }[it.id] || 0, dx = Math.cos(it.ang + turn), dz = Math.sin(it.ang + turn);
    await view({ seed: 1234, x: it.x, z: it.z, above: 9, yaw: Math.atan2(-dx, -dz), pitch: -0.17, w: 1920, h: 1080, rd: 12, dayTime: 0.31, fov: 70 });
    const top = await topAhead(it.x, it.z, dx, dz, 30), y = Math.max(top + 4, it.y + 8);
    await view({ seed: 1234, x: it.x, z: it.z, y, yaw: Math.atan2(-dx, -dz), pitch: -Math.max(0.1, Math.min(0.32, (y - it.y) * 0.014)), w: 1920, h: 1080, rd: 12, dayTime: 0.31, fov: 70 });
    await shot(name);
  }
  // ---- 2. borders: a walker's eye view along the line, close to the block mosaic ---------------------------------------------------
  const used = new Set(), chosen = [];
  const wantPairs = [[1, 6], [8, 7], [5, 0], [4, 6], [2, 10], [9, 3], [3, 7], [11, 8], [8, 6], [10, 4]];
  for (const [a, b] of wantPairs) { const s = sites.find(q => !q.wet && ((q.a === a && q.b === b) || (q.a === b && q.b === a))); if (s) chosen.push(s); }
  for (const s of sites) { if (chosen.length >= 10) break; const k = Math.min(s.a, s.b) * 12 + Math.max(s.a, s.b); if (!used.has(k) && !chosen.includes(s) && !s.wet) { used.add(k); chosen.push(s); } }
  let bn = 0;
  for (const s of chosen.slice(0, 9)) {
    const name = num() + '_border_' + NAMES[s.a] + '_' + NAMES[s.b]; if (!want(name)) continue; bn++;
    const tx = -s.nz, tz = s.nx, side = bn % 2 ? 1 : -1;
    const cx = s.x - s.nx * 4 * side - tx * 34, cz = s.z - s.nz * 4 * side - tz * 34;
    await view({ seed: 1234, x: cx, z: cz, above: 6, yaw: Math.atan2(-tx, -tz), pitch: -0.15, w: 1920, h: 1080, rd: 12, dayTime: 0.32, fov: 72 });
    const top = await topAhead(cx, cz, tx, tz, 40), y = top + 3.2;
    await view({ seed: 1234, x: cx, z: cz, y, yaw: Math.atan2(-tx, -tz), pitch: -Math.max(0.12, Math.min(0.45, (y - s.y) / 46)), w: 1920, h: 1080, rd: 12, dayTime: 0.32, fov: 72 });
    await shot(name);
  }
  // ---- 3. film-engine stills: the aerial, the creature, every boss, the spires --------------------------------------------------
  const filmShots = [
    ['aerial_five_realms', 'patchwork_aerial', 5.2], ['creature_mid_crossing', 'border_creature', 2.0], ['boss_bramble_matriarch', 'boss_matriarch', 3.4],
    ['boss_geode_colossus', 'boss_colossus', 3.0], ['pale_reach_spires', 'pale_spires', 2.6], ['boss_pale_sovereign', 'pale_sovereign', 3.9],
    ['drone_over_border', 'drone_flight', 9.4], ['border_walk', 'border_walk', 3.0], ['minecart_descent', 'mine_descent', 3.4], ['blueprint_canyon', 'blueprint_canyon', 2.4], ['dawn_village', 'dawn_village', 6.4],
  ];
  await page.evaluate(async () => { const F = PH_GAME.film; await F.prepare(); F.W = 1920; F.H = 1080; F.overlayCv.width = 1920; F.overlayCv.height = 1080; PH_GAME.gfx.r.setSize(1920, 1080, false); });
  for (const [label, id, tl] of filmShots) {
    const name = num() + '_' + label; if (!want(name)) continue;
    const data = await page.evaluate(async ({ id, tl }) => { const F = PH_GAME.film, sc = F.scenes.find(s => s.id === id); await F.renderScene(sc, tl); return PH_GAME.gfx.r.domElement.toDataURL('image/png'); }, { id, tl });
    save(name, data); console.log('  wrote', name);
  }
  // the three guardians that are not in the trailer: the Coral Tyrant, the Cinder King and the Hollow Herald
  const extra = async (label, def) => {
    const name = num() + '_' + label; if (!want(name)) return;
    const data = await page.evaluate(async (def) => {
      const F = PH_GAME.film, G = PH_GAME, D = PH_GAME.debug;
      const follow = (S, off, h, fov) => { const b = S.boss, a = G.tickAlpha || 0; const x = b.px + (b.x - b.px) * a, y = b.py + (b.y - b.py) * a, z = b.pz + (b.z - b.pz) * a; return { p: [x + off[0], y + off[1], z + off[2]], l: [x, y + b.h * h, z], fov }; };
      const sc = {
        id: 'st_' + def.label, i: def.i, t0: 0, t1: 6, dim: def.dim || 0, rd: 9, scriptedPlayer: true, warm: def.warm || 40, env: () => ({ day: def.day || 0.3 }),
        pre: () => { const m = G.bosses.markers.find(q => q.type === def.boss); return [[m.arena.x, m.arena.z]]; },
        setup: async (S) => {
          const m = G.bosses.markers.find(q => q.type === def.boss); S.a = m.arena; await G.world.waitReady(S.a.x, S.a.z, 6);
          S.boss = G.bosses.summon(def.boss, S.a.x + (def.bx || 0), S.a.y + (def.by === undefined ? 0.3 : def.by), S.a.z + (def.bz === undefined ? -6 : def.bz), { arena: S.a }); G.bosses.endIntro();
          if (def.move) { S.boss.bs.move = D[def.move] || (new Function('return ' + def.move))(); S.boss.bs.t = 0; }
        },
        tick: (S, k, tl) => { const p = G.player, a = S.a, t = tl + 2.0, r = def.pr || 8, ang = def.pang0 + t * 0.9; p.x = a.x + Math.cos(ang) * r; p.z = a.z + Math.sin(ang) * r; p.y = a.y + (def.py || 0); p.px = p.x; p.py = p.y; p.pz = p.z; p.yaw = -ang; },
        extra: (S, B, tl, a) => { G.drawAvatar(B.boxes, a, tl); },
        cam: (tl, S) => follow(S, def.off, def.h || 0.55, def.fov || 62),
      };
      await F.renderScene(sc, def.tl); return PH_GAME.gfx.r.domElement.toDataURL('image/png');
    }, def);
    save(name, data); console.log('  wrote', name);
  };
  await extra('boss_coral_tyrant', { label: 'tyrant', i: 91, boss: 'coral_tyrant', bz: -9, by: 2, py: 5, pr: 6, pang0: 1.2, off: [10, 3.2, 13], fov: 64, tl: 2.4 });
  await extra('boss_cinder_king', { label: 'king', i: 92, boss: 'cinder_king', dim: 1, bz: -4, by: 3, pr: 8, pang0: 0.2, off: [11, 3.6, 11], fov: 64, tl: 2.4 });
  await page.evaluate(async () => {
    const F = PH_GAME.film, G = PH_GAME;
    const sc = {
      id: 'st_herald', i: 93, t0: 0, t1: 6, dim: 0, rd: 9, scriptedPlayer: true, warm: 30, env: () => ({ day: 0.62, rain: 0.3, wet: 0.5 }), pre: [[-52, 215]],
      cam: (tl, S) => { const b = S.boss, a = G.tickAlpha || 0; const x = b.px + (b.x - b.px) * a, z = b.pz + (b.z - b.pz) * a; return { p: [x + 9, b.y + 4.5, z + 12], l: [x, b.y + 2.2, z], fov: 62 }; },
      setup: async (S) => {
        const plan = G.world.gen.locate('structure', 'village', 0, 0).plan;
        for (const r of plan.ents) if (['village', 'villager', 'hearthguard'].includes(r.type)) G.spawnGenerated(JSON.parse(JSON.stringify(r)));
        S.boss = G.bosses.summon('hollow_herald', -52, 73, 222, { raid: true }); G.bosses.endIntro();
        for (let i = 0; i < 6; i++) G.entities.spawn(i % 3 === 2 ? 'gloam_archer' : 'gloam_raider', -56 + i * 2, 73, 226 + (i % 2) * 2, { persistent: true, raid: true, goal: { x: -52, y: 73, z: 200 } });
      },
      tick: (S, k) => { if (k === 0) { S.boss.bs.move = PH_GAME.debug.heraldCharge; S.boss.bs.t = 0; } },
    };
    window.__herald = sc;
  });
  if (want('boss_hollow_herald')) {
    const name = num() + '_boss_hollow_herald';
    const data = await page.evaluate(async () => { await PH_GAME.film.renderScene(window.__herald, 2.0); return PH_GAME.gfx.r.domElement.toDataURL('image/png'); });
    save(name, data); console.log('  wrote', name);
  } else num();
  const errs = logs.filter(l => /\[error\]|pageerror/i.test(l) && !/X4000/.test(l)); if (errs.length) console.log('console errors:', errs.slice(0, 4).join('\n'));
  await browser.close();

  // ---- 4. the screens: the Realm Atlas and the arrival card, as a player sees them -------------------------------------------------
  if (!only || 'realm_atlas_screen arrival_card'.includes(only) || only.includes('atlas') || only.includes('arrival')) {
    const b2 = await open({ width: 1920, height: 1080 }); const pg = b2.page; pg.setDefaultTimeout(600000);
    await pg.evaluate(async () => {
      const G = PH_GAME; await G.prepareAllLenses(); G.manual = false; G.fixedSize = false; G.noPointerLock = true; G.noUnloadPrompt = true;
      await G.createWorld({ name: 'stills', seed: 1234, mode: 'creative', difficulty: 'peaceful' });
      const p = G.player; for (let i = 0; i < 330; i++) { const x = -1500 + (i % 22) * 150, z = -900 + Math.floor(i / 22) * 150; p.teleport(x, 90, z); G.updateRealms(0.8); G.markAtlas(p.x, p.z); }
      p.teleport(30.5, 90, 91.5); G.updateRealms(2);
    });
    await pg.waitForTimeout(1500);
    await pg.evaluate(() => { const G = PH_GAME; G.input.key({ code: 'KeyM', preventDefault() { }, target: document.body }, true); G.input.key({ code: 'KeyM' }, false); });
    await pg.waitForTimeout(1500);
    const nm = num() + '_realm_atlas_screen'; await pg.screenshot({ path: path.join(outDir, nm + '.png') }); console.log('  wrote', nm);
    await pg.evaluate(() => PH_GAME.ui.close());
    // the arrival card: walk over a border (Papercraft | Woodblock) and photograph the card while it is up
    await pg.evaluate(async () => {
      const G = PH_GAME, p = G.player, w = G.world; const BW = { x: 585.6, z: 38.2, nx: 0.6488, nz: 0.761 };
      G.audio.unlock(); p.flying = true; p.teleport(BW.x - BW.nx * 40, 104, BW.z - BW.nz * 40); await w.waitReady(p.x, p.z, 6); for (let i = 0; i < 60; i++) G.updateRealms(0.05);
      p.yaw = Math.atan2(-BW.nx, -BW.nz); p.pitch = -0.3; G.hudHidden = false;
    });
    await pg.waitForTimeout(8000);
    await pg.evaluate(async () => { const G = PH_GAME, p = G.player, w = G.world; const BW = { x: 585.6, z: 38.2, nx: 0.6488, nz: 0.761 }; p.flying = true; p.teleport(BW.x + BW.nx * 22, 104, BW.z + BW.nz * 22); await w.waitReady(p.x, p.z, 6); for (let i = 0; i < 40; i++) G.updateRealms(0.05); p.yaw = Math.atan2(BW.nx, BW.nz); p.pitch = -0.32; });
    await pg.waitForTimeout(1600);
    const nm2 = num() + '_arrival_card'; await pg.screenshot({ path: path.join(outDir, nm2 + '.png') }); console.log('  wrote', nm2);
    await b2.browser.close();
  }
})();
