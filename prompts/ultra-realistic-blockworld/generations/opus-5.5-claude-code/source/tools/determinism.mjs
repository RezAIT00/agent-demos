// renders frames twice (in different order) and compares hashes
import { launch } from './browser.mjs'; import crypto from 'crypto';
const { b, page } = await launch(1920, 1080);
await page.goto(`http://localhost:43817/blockworld.html?demo=1`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 300000 });
await page.evaluate(() => { const c = document.querySelector('#gl'); c.style.width = '1920px'; c.style.height = '1080px'; RENDER_.resize(1920, 1080); });
const grab = async (t) => { const s = await page.evaluate(async (t) => { const p = await window.DEMO.capture(t, { K: 2 }); let h = 0; let str = ''; for (let i = 0; i < p.length; i += 997) str += String.fromCharCode(p[i]); return str + '|' + p.reduce((a, v, i) => (a + v * ((i % 251) + 1)) % 1000000007, 0); }, t); return crypto.createHash('md5').update(s).digest('hex'); };
const ts = [3.2, 21.3, 8.1];
const first = {}; for (const t of ts) first[t] = await grab(t);
const second = {}; for (const t of [...ts].reverse()) second[t] = await grab(t);
for (const t of ts) console.log('t', t, first[t], second[t], first[t] === second[t] ? 'IDENTICAL' : 'DIFFERENT');
await b.close();
