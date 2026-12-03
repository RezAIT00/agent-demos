import { launch } from './browser.mjs';
import fs from 'fs';
const [file, q, prefix] = process.argv.slice(2);
const { b, page } = await launch(1600, 900, ['--enable-features=CanvasOopRasterization']);
await page.goto(`http://localhost:43817/blockworld.html?${q}`);
await page.waitForFunction(() => window.__ready, null, { timeout: 180000 });
const code = fs.readFileSync(file, 'utf8');
const list = await page.evaluate(`(async () => { const out = []; const snap = async (name) => { await new Promise(r => requestAnimationFrame(r)); out.push(name); }; ${code} })()`);
await b.close();
