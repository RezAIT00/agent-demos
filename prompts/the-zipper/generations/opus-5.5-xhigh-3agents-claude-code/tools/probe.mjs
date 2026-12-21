// Run a piece of JavaScript inside the page and print what it returns: node tools/probe.mjs file.js
import fs from 'node:fs'; import { open } from './browser.mjs'; const B = await open({ query: 'render=1&w=270&ss=1&subs=2', role: 'lead', w: 270, h: 338 });
try { await B.page.evaluate(() => window.ready); const r = await B.page.evaluate(fs.readFileSync(process.argv[2], 'utf8')); for (const l of Array.isArray(r) ? r : [r]) console.log(JSON.stringify(l)); } catch (e) { console.log('FAIL', e.message); } finally { await B.close(); }
