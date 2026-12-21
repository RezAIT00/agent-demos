// How long the live page takes to get ready: a first visit (no shader in any cache) and a second one. node tools/cold.mjs [--warm]
import { open } from './browser.mjs'; const warm = process.argv.includes('--warm');
for (const run of warm ? ['warm'] : ['first visit', 'second visit']) { if (run === 'first visit') { process.env.SALT = String(1000 + Math.floor(Date.now() / 1000) % 9000); process.env.PROBE = '1'; }
  const B = await open({ query: '', role: 'lead', w: 1080, h: 1350, log: false }); try { const ok = await B.page.evaluate(() => window.ready.then(() => true, e => 'ERR ' + e)); console.log(run, ok, 'page clock', await B.page.evaluate(() => Math.round(performance.now())), await B.page.evaluate(() => JSON.stringify(__log)), 'programs', await B.page.evaluate(() => Z.E.r.info.programs.length));
    if (run === 'first visit') console.log(await B.page.evaluate(() => Object.entries(__pt).sort((a, b) => b[1][1] - a[1][1]).slice(0, 26).map(([k, v]) => `${k} waited ${Math.round(v[0])} until ${Math.round(v[1])}`).join('\n')));
  } catch (e) { console.log('FAIL', e.message); } finally { await B.close(); } }
