// The two staged play scenes for tools/hud_shots.mjs. Plain functions of (W, B) so they run in the page and in the Node preview (tools/c_look.mjs). OWNER: agent C.
export function day(W, B) {
  for (const z of [90, 91]) if (W.heightAt(2, z) === 67) { W.setBlock(2, 66, z, 0); W.setBlock(2, 65, z, B.turf); } // a lone turf bump that reads as a dark cube
  const yaw = 2.42, x = 2, z = 70, eye = W.heightAt(x, z), pos = [x + .5, eye + 1.62, z + .5]; const at = (r, f) => { const p = [pos[0] + Math.cos(yaw) * r + Math.sin(yaw) * f, 0, pos[2] + Math.sin(yaw) * r - Math.cos(yaw) * f]; p[1] = W.heightAt(p[0], p[2]); return p; };
  const herd = [{ kind: 'fellhart', pos: at(-2.9, 9.4), yaw: -1.9, st: 'graze' }, { kind: 'fellhart', pos: at(0.5, 11.2), yaw: .95, st: 'idle' }];
  return { cam: { pos, yaw, pitch: 0, fov: 50 }, feet: [x + .5, eye, z + .5], herd, marks: herd.map(h => ({ pos: h.pos, w: 1.7, h: 1.55 })) };
}
export function camp(W, B) {
  const g = 66, turns = {}, put = (x, y, z, id, q) => { W.setBlock(x, y, z, id); if (q !== undefined) turns[x + ',' + y + ',' + z] = q; }; const box = (x0, x1, y0, y1, z0, z1, id) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, id); };
  box(46, 62, g, g + 5, 41, 60, 0); // clear the clearing (rocks and flowers)
  for (let x = 46; x <= 62; x++) for (let z = 41; z <= 60; z++) if (W.getBlock(x, g - 1, z) === B.dirt) put(x, g - 1, z, B.turf);
  box(48, 50, g - 1, g - 1, 49, 55, B.oak_planks); // floor
  box(47, 47, g, g + 2, 49, 56, B.stone_brick); box(48, 50, g, g + 2, 56, 56, B.stone_brick); // the corner: back wall and side wall
  put(47, g, 50, B.door_z_closed_lo); put(47, g + 1, 50, B.door_z_closed_hi); put(47, g + 1, 53, 0); // door and a small open window to the west
  box(46, 51, g + 3, g + 3, 48, 57, B.thatch); box(47, 50, g + 4, g + 4, 48, 57, B.thatch); box(48, 49, g + 5, g + 5, 48, 57, B.thatch); // pitched thatch roof in three steps
  box(50, 50, g, g + 2, 49, 49, B.oak_log); // roof post
  put(48, g, 52, B.workbench, 1); put(48, g, 53, B.chest, 1); put(48, g, 55, B.oak_log); put(48, g + 1, 55, B.oak_log); put(49, g, 55, B.oak_log); // bench, chest, firewood
  put(48, g + 2, 54, B.torch); put(48, g + 2, 51, B.torch); put(49, g + 2, 52, B.lantern); put(50, g + 2, 54, B.lantern); put(51, g + 1, 49, B.torch); // light under the roof and on the post
  put(49, g, 47, B.furnace_lit, 1); for (const z of [46, 47, 48]) put(48, g, z, B.cobble); put(48, g + 1, 47, B.cobble); put(49, g, 46, B.cobble); put(49, g + 1, 46, B.torch); // kiln against a low hearth wall
  put(54, g, 42, B.oak_log); put(54, g + 1, 42, B.lantern); put(53, g, 41, B.oak_log); put(54, g, 54, B.lantern); put(53, g, 45, B.torch); // lights out in the grass
  for (const [x, z] of [[51, 50], [52, 50], [51, 51], [52, 51], [53, 50], [54, 50], [54, 49], [55, 49], [50, 46], [51, 46], [50, 47], [51, 47], [52, 47], [51, 48], [52, 49], [53, 49], [51, 49], [52, 48], [50, 45], [50, 48], [49, 48]]) put(x, g - 1, z, B.gravel); // worn ground
  return { cam: { pos: [61.5, g + 1.62, 49.0], yaw: 4.66, pitch: 0, fov: 62 }, feet: [61.5, g, 49.0], turns, herd: [] };
}
