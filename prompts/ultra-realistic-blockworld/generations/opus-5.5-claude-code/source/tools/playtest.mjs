// automated play-test: walk, mine, craft via UI, place, night combat
import { launch } from './browser.mjs';
const S = process.argv[2];
const { b, page } = await launch(1600, 900);
const log = (...a) => console.log('[test]', ...a);
await page.goto(`http://localhost:43817/blockworld.html?autostart=survival`);
await page.waitForFunction(() => window.__ready && G.started, null, { timeout: 180000 });
await page.evaluate(() => { window.__nolock = true; });
await page.waitForTimeout(1500);
const st = () => page.evaluate(() => { const p = G.player; return { pos: p.pos.toArray().map(v => +v.toFixed(2)), ground: p.onGround, hp: p.hp, food: p.food, inv: p.inv.slots.filter(Boolean).map(s => itemLabel(s.id) + ' x' + s.n), mode: G.ui.mode }; });
log('start', JSON.stringify(await st()));
await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.press('Space'); await page.waitForTimeout(800); await page.keyboard.up('KeyW');
log('after walk', JSON.stringify(await st()));
const tree = await page.evaluate(() => {
  const p = G.player.pos;
  for (let r = 1; r < 40; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
    for (let dy = -6; dy < 8; dy++) { const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + dy, z = Math.floor(p.z) + dz; const id = W.getBlock(x, y, z); const below = W.getBlock(x, y - 1, z); if (id > 0 && BLOCKS[id].name.endsWith('_log') && below > 0 && SOLID[below] && !BLOCKS[below].name.endsWith('_log')) return [x, y, z]; }
  }
  return null;
});
log('tree at', tree);
if (tree) {
  await page.evaluate(([x, y, z]) => {
    const p = G.player; let px = x + 0.5, pz = z + 2.5;
    for (const [ox, oz] of [[0, 2.5], [2.5, 0], [0, -2.5], [-2.5, 0]]) { if (!W.isSolid(Math.floor(x + 0.5 + ox), y, Math.floor(z + 0.5 + oz)) && !W.isSolid(Math.floor(x + 0.5 + ox), y + 1, Math.floor(z + 0.5 + oz))) { px = x + 0.5 + ox; pz = z + 0.5 + oz; break; } }
    p.pos.set(px, y, pz); p.vel.set(0, 0, 0);
    const d = V3(x + 0.5 - px, 0.4, z + 0.5 - pz); p.yaw = p.sYaw = Math.atan2(-d.x, -d.z); p.pitch = p.sPitch = -0.15;
  }, tree);
  await page.waitForTimeout(400);
  await page.mouse.move(800, 450); await page.mouse.down();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: S + '/pt_mining.png' });
  await page.waitForTimeout(3500); await page.mouse.up();
  await page.waitForTimeout(1500);
  log('after mining log', JSON.stringify(await st()));
}
await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
log('ui mode', await page.evaluate(() => G.ui.mode));
const logSlot = await page.evaluate(() => G.player.inv.slots.findIndex(s => s && ITEMS[s.id].name.endsWith('_log')));
log('log slot', logSlot);
if (logSlot >= 0) {
  const invIndex = (i) => i < 9 ? 5 + 27 + i : 5 + (i - 9);
  let s2 = await page.$$('#inv .slot'); await s2[invIndex(logSlot)].click(); await page.waitForTimeout(100);
  s2 = await page.$$('#inv .slot'); await s2[0].click(); await page.waitForTimeout(100);
  s2 = await page.$$('#inv .slot'); await s2[4].click({ modifiers: ['Shift'] }); await page.waitForTimeout(200);
  await page.screenshot({ path: S + '/pt_inv.png' });
  log('after crafting planks', JSON.stringify(await st()));
}
await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
const rec = await page.evaluate(() => {
  const P = B.oak_planks;
  const rs = [matchRecipe([P, P, P, P], 2), matchRecipe([P, 0, P, 0], 2), matchRecipe([P, P, P, 0, I.stick, 0, 0, I.stick, 0], 3), matchRecipe([B.cobble, B.cobble, B.cobble, B.cobble, 0, B.cobble, B.cobble, B.cobble, B.cobble], 3), matchRecipe([0, I.coal, 0, 0, I.stick, 0, 0, 0, 0], 3)];
  return rs.map(r => r && itemLabel(r.out));
});
log('recipes', JSON.stringify(rec));
await page.evaluate(() => { const p = G.player; p.inv.slots[0] = { id: B.oak_planks, n: 10 }; p.sel = 0; p.pitch = p.sPitch = -0.9; G.ui.refreshHotbar(); });
await page.waitForTimeout(300);
await page.mouse.down({ button: 'right' }); await page.waitForTimeout(150); await page.mouse.up({ button: 'right' });
await page.waitForTimeout(500);
log('after place', JSON.stringify(await st()));
await page.evaluate(() => { ENV.time = 0.85; ENV.frozen = false; const p = G.player.pos; G.ents.spawn('hollow', V3(p.x + 4, p.y + 1, p.z)); G.ents.spawn('skitter', V3(p.x - 3, p.y + 1, p.z + 2)); G.ents.spawn('deer', V3(p.x + 2, p.y + 1, p.z - 5)); });
await page.waitForTimeout(3000);
await page.screenshot({ path: S + '/pt_night.png' });
log('night', JSON.stringify(await st()), await page.evaluate(() => JSON.stringify(G.ents.list.map(e => [e.type, e.state, +e.pos.distanceTo(G.player.pos).toFixed(1), e.hp]))));
for (let i = 0; i < 12; i++) {
  await page.evaluate(() => { const p = G.player; const e = G.ents.list.filter(e => e.def.hostile && e.hp > 0).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0]; if (!e) return; const c = RENDER_.camera.position; const d = V3(e.pos.x - c.x, e.pos.y + e.def.h * 0.5 - c.y, e.pos.z - c.z); p.yaw = p.sYaw = Math.atan2(-d.x, -d.z); p.pitch = p.sPitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); });
  await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(400);
}
log('after fight', JSON.stringify(await st()), await page.evaluate(() => JSON.stringify(G.ents.list.map(e => [e.type, e.hp]))));
await page.screenshot({ path: S + '/pt_fight.png' });
await b.close();
