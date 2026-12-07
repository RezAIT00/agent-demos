// Drive the normal page like a visitor and watch it wake, sleep, play the film and measure frame rates.
// node live.mjs [--gain 6] [--seconds 60] [--w 1920] [--h 1080] [--reduced]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open, root } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const gain = +opt('--gain', 6), seconds = +opt('--seconds', 50), width = +opt('--w', 1920), height = +opt('--h', 1080);
const reduced = args.includes('--reduced');
const dir = join(root, 'tmp', 'live');
mkdirSync(dir, { recursive: true });

const b = await open({ dsf: 1, width, height, query: gain === 1 ? '' : '?gain=' + gain, reducedMotion: reduced ? 'reduce' : 'no-preference' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
try {
  const { page } = b;
  await sleep(1500);
  writeFileSync(join(dir, 'plain.png'), await b.shot());
  // frame rate of the plain page
  const fps = () => page.evaluate(() => new Promise(done => {
    let n = 0, worst = 0, prev = performance.now();
    const t0 = prev;
    const f = now => { n++; worst = Math.max(worst, now - prev); prev = now; if (now - t0 < 2000) requestAnimationFrame(f); else done({ fps: +(n / ((now - t0) / 1000)).toFixed(1), worstMs: +worst.toFixed(1) }); };
    requestAnimationFrame(f);
  }));
  console.log('plain page', JSON.stringify(await fps()));

  const t0 = Date.now();
  let last = '', n = 0;
  const seen = new Map();
  while ((Date.now() - t0) / 1000 < seconds) {
    const t = (Date.now() - t0) / 1000;
    await page.mouse.move(width / 2 + Math.sin(t * 1.4) * width * 0.3 + Math.sin(t * 3.3) * 60, height / 2 + Math.cos(t * 2.1) * height * 0.24);
    await sleep(30);
    if (++n % 15 === 0) {
      const s = await page.evaluate(() => ({ ...window.__live }));
      const key = s.phase + ':' + s.level;
      if (key !== last) { console.log(t.toFixed(1), 's', JSON.stringify(s)); last = key; seen.set(key, t); }
      if (seen.has(key) && t - seen.get(key) > 3.2) {
        seen.delete(key);
        const name = key.replace(':', '-');
        writeFileSync(join(dir, name + '.png'), await b.shot());
        console.log('  shot', name, 'filmT', (s.filmT || 0).toFixed(1), key.startsWith('page') ? '' : JSON.stringify(await fps()));
      }
    }
  }
  // stop: it should go home and sleep
  console.log('visitor stops');
  const t1 = Date.now();
  let prevPhase = '';
  while ((Date.now() - t1) / 1000 < 30) {
    await sleep(500);
    const s = await page.evaluate(() => ({ ...window.__live }));
    if (s.phase !== prevPhase) { console.log('  +' + ((Date.now() - t1) / 1000).toFixed(1), 's', s.phase, (s.filmT || 0).toFixed(1)); prevPhase = s.phase; }
    if (s.phase === 'return') { writeFileSync(join(dir, 'return.png'), await b.shot()); }
    if (s.phase === 'page') break;
  }
  await sleep(300);
  writeFileSync(join(dir, 'asleep.png'), await b.shot());
  // F plays the film; Esc ends it
  await page.mouse.click(8, height / 2);
  await page.keyboard.press('f');
  await page.waitForFunction(() => window.__live.phase === 'film', null, { timeout: 60000 });
  await sleep(6000);
  console.log('film', JSON.stringify(await page.evaluate(() => ({ phase: window.__live.phase, t: window.__live.filmT }))), JSON.stringify(await fps()));
  writeFileSync(join(dir, 'film.png'), await b.shot());
  await page.keyboard.press('Escape');
  await sleep(500);
  console.log('after Esc', await page.evaluate(() => window.__live.phase));
  writeFileSync(join(dir, 'after-esc.png'), await b.shot());
  console.log('errors:', b.errors.length ? b.errors : 'none');
} finally { await b.close(); }
