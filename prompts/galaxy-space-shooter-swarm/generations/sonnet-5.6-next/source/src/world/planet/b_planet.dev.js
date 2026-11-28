// WP-B dev scene: one procedural planet. See b_common.js for URL params.
//   node build.mjs b_planet && node tools/shot.mjs dev/b_planet --q "type=terran&seed=7&alt=1e6&lat=20&lon=30&sunEl=50&sunAz=150&atmo=1&ocean=1" --out shots/b_x.png
import { boot } from '../../dev/boot.js';
import { setupPlanetScene } from './b_common.js';
boot(setupPlanetScene);
