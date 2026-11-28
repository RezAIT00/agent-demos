// WP-B showcase: Planet + WP-C atmosphere/ocean/clouds + WP-D2 star & sky + HDR. Sweep space -> 3 m at sunrise/noon.
//   node build.mjs b_full && node tools/shot.mjs dev/b_full --q "alt=3e6&sunEl=40" --q "alt=1500&sunEl=4" ...   (defaults: terran seed=5, atmo/ocean/clouds/star/hdr on, land-snapped via want)
import { boot } from '../../dev/boot.js';
import { setupPlanetScene } from './b_common.js';
boot((engine, p) => setupPlanetScene(engine, Object.assign({ type: 'terran', seed: '5', atmo: '1', ocean: '1', clouds: '1', cov: '0.3', star: '1', hdr: '1', want: '900', lat: '15', lon: '40', sunEl: '45', sunAz: '140' }, p)));
