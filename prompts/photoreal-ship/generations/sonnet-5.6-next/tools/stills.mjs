// Renders the delivery stills at 1920x1080 through the film pipeline.
//   node tools/stills.mjs [name,name...]
import fs from 'node:fs';
import { openPage, waitReady, root, dataUrlToFile } from './harness.mjs';
import { build } from './build.mjs';
import { pathToFileURL } from 'node:url';
build();
const film = t => ({ t, film: true, samples: 10 });
const view = (o) => Object.assign({ samples: 10, noFocus: false }, o);
export const STILLS = {
  '01_full_sail_dawn': film(5.4),
  '02_trade_wind_midday': view({ t: 12.0, preset: 'trade', tod: 12.4, cam: { pos: [47, 9.5, 44], target: [3, 14.5, 0], fov: 46, frame: 'yaw' } }),
  '03_bow_wave_figurehead': film(9.05),
  '04_underwater_hull': view({ t: 12.0, preset: 'trade', tod: 12.5, ev: 0.8, cam: { pos: [11.5, -4.4, 10.8], target: [3.0, -1.1, 2.0], fov: 66, frame: 'yaw' } }),
  '05_deck_from_main_top': view({ t: 13.0, preset: 'trade', tod: 14.6, cam: { pos: [-2.2, 23.4, 3.4], target: [-13.5, 4.0, -1.0], fov: 62, frame: 'ship', rideRoll: 0.4 } }),
  '06_captains_cabin': view({ t: 20.9, preset: 'trade', tod: 16.2, cam: { pos: [-24.55, 3.62, -0.98], target: [-30.5, 2.9, 0.72], fov: 70, frame: 'ship', rideRoll: 0.35 }, ev: 0.15 }),
  '07_focsle': view({ t: 23.0, preset: 'trade', tod: 15.0, cam: { pos: [27.35, 3.34, -1.15], target: [22.6, 2.72, 0.75], fov: 72, frame: 'ship', rideRoll: 0.35 }, ev: 0.3 }),
  '08_cargo_hold': view({ t: 25.4, preset: 'trade', tod: 12.5, cam: { pos: [12.4, -0.5, -1.25], target: [2.0, -2.7, 0.65], fov: 68, frame: 'ship', rideRoll: 0.35 }, ev: 0.45 }),
  '09_fog_lighthouse_beam': film(30.95),
  '10_storm_lit_by_lightning': film(41.16),
  '11_storm_own_lights_only': film(43.85),
  '12_trough_breaking_crest': film(45.2),
  '13_moonlit_clearing_biolum': film(52.6),
  '14_rigging_against_sky': view({ t: 30.0, preset: 'trade', tod: 16.6, cam: { pos: [12.0, 7.2, -7.5], target: [-1.0, 22.0, 0.4], fov: 55, frame: 'ship' } }),
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const only = process.argv[2] ? process.argv[2].split(',') : null;
  const out = process.argv[3] || 'stills';
  fs.mkdirSync(`${root}/${out}`, { recursive: true });
  const { page, close } = await openPage({ width: 1920, height: 1080, query: '?bench' });
  await waitReady(page);
  for (const [name, o] of Object.entries(STILLS)) {
    if (only && !only.some(k => name.startsWith(k))) continue;
    const r = await page.evaluate(o => window.__still(o), Object.assign({ width: 1920, height: 1080 }, o));
    dataUrlToFile(r.url, `${root}/${out}/${name}.png`);
    console.log(name);
  }
  await close();
}
