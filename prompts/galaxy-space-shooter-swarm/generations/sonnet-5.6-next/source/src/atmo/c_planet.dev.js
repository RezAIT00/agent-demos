// WP-C integration scene: B's REAL planet (terrain chunks) + my atmosphere / ocean / clouds (read-only import of B's dev setup).
//   node build.mjs c_planet && node tools/shot.mjs dev/c_planet --q "type=terran&seed=7&alt=6e5&lat=20&lon=30&sunEl=40&sunAz=150&atmo=1&ocean=1&clouds=1&hdr=1" --out shots/c_p.png
// params: see src/world/planet/b_common.js (type seed alt lat lon pitch yaw sunEl sunAz exp atmo=1|preset ocean=1 clouds=1 cov hdr=1 ...)
import { boot } from '../dev/boot.js';
import { setupPlanetScene } from '../world/planet/b_common.js';
boot(setupPlanetScene);
