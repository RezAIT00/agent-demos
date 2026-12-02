// Builds everything that lives in the world.
async function buildScene(app) {
  app.ship = new Ship(app.world);
  app.ship.build();
  await yieldUI();
  bootMsg('furnishing the cabins'); await yieldUI();
  app.interior = new Interior(app.ship);
  app.interior.build();
  {
    const b = app.interior.bilge;
    const G = new Geo();
    G.grid(12, 8, (i, j) => ({ p: V3((i / 12 - 0.5) * b.w, 0, (j / 8 - 0.5) * b.d), u: i * 0.3, v: j * 0.25 }), { mat: MAT.BILGE, room: ROOM.HOLD });
    app.interior.liquids.push({ mesh: app.ship.addMoving(G.build(), app.ship.mats, { room: ROOM.HOLD, rooms: [ROOM.HOLD], interior: true, cast: false }), center: V3(b.x, b.y, b.z), cls: 5, phase: 0 });
  }
  if (typeof Scenery === 'function') { app.scenery = new Scenery(app); app.scenery.build(); }
  if (typeof FX === 'function') { app.fx = new FX(app); app.fx.build(); }
}
