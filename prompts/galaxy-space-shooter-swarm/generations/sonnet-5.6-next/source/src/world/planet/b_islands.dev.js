// WP-B3 dev scene: sky islands over a lush planet at golden hour. node build.mjs b_islands && node tools/shot.mjs dev/b_islands --q "sunEl=8" --out shots/b_isl.png
// params: see b_common.js; type (jungle|crystal|terran), alt (m above ground), sunEl/sunAz, yaw/pitch, isl=0 disables the islands, qual=medium|high|ultra
import { boot } from '../../dev/boot.js';
import { setupPlanetScene } from './b_common.js';
boot(async (engine, p) => {
  engine.forceSkyIslands = true;
  const h = await setupPlanetScene(engine, Object.assign({ type: 'jungle', seed: '16', atmo: '1', ocean: '1', clouds: '0', star: '1', hdr: '1', want: '700', lat: '15', lon: '40', alt: '380', horizon: '1', pitch: '3', sunEl: '8', sunAz: '25', prof: '1', auto: '1' }, p));
  if (p.isl === '0') { h.planet.skyIslands.enabled = false; }
  if (p.qual) h.planet.setQuality(p.qual);
  window.__islands = h.planet.skyIslands;
  return h;
});
