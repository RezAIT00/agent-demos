// Swarm progress snapshot (orchestrator tool): per-area file count / lines / last-touched, newest screenshots, reports, dev pages.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const now = Date.now();
const age = (ms) => { const m = Math.round((now - ms) / 60000); return m < 1 ? '<1m' : m + 'm'; };
function walk(d, out = []) { if (!fs.existsSync(d)) return out; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else out.push(p); } return out; }
const areas = [['core (A)', 'src/core'], ['render/post (A)', 'src/render'], ['planet (B)', 'src/world/planet'], ['surface (B2)', 'src/world/surface'], ['atmo (C)', 'src/atmo'],
  ['sky (D2)', 'src/sky'], ['ship (E)', 'src/ship'], ['player (F)', 'src/player'], ['combat (G)', 'src/combat'], ['game (H)', 'src/game'], ['ui (H)', 'src/ui'], ['audio (H)', 'src/audio'], ['showcase (I)', 'src/showcase'], ['dev scenes', 'src/dev']];
console.log('area'.padEnd(18) + 'files  lines  last-touched');
for (const [name, rel] of areas) {
  const files = walk(path.join(ROOT, rel)).filter((f) => /\.(js|mjs|glsl|json)$/.test(f));
  let lines = 0, last = 0;
  for (const f of files) { const s = fs.statSync(f); last = Math.max(last, s.mtimeMs); lines += fs.readFileSync(f, 'utf8').split('\n').length; }
  console.log(name.padEnd(18) + String(files.length).padEnd(7) + String(lines).padEnd(7) + (files.length ? age(last) : '-'));
}
const world = fs.readdirSync(path.join(ROOT, 'src/world')).filter((f) => f.endsWith('.js'));
console.log('world root (D1)'.padEnd(18) + world.join(', '));
const main = path.join(ROOT, 'src/main.js');
console.log('main.js (INT):', fs.existsSync(main) ? `${fs.readFileSync(main, 'utf8').split('\n').length} lines, ${age(fs.statSync(main).mtimeMs)} ago` : 'missing');
const dev = walk(path.join(ROOT, 'src')).filter((f) => f.endsWith('.dev.js')).map((f) => path.basename(f, '.dev.js'));
console.log('dev scenes:', dev.join(', ') || '(none)');
const shots = walk(path.join(ROOT, 'shots')).filter((f) => f.endsWith('.png')).map((f) => ({ f, t: fs.statSync(f).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, 14);
console.log('newest shots:'); for (const s of shots) console.log('  ' + age(s.t).padEnd(5) + path.relative(ROOT, s.f));
const reports = fs.existsSync(path.join(ROOT, '_orchestration')) ? fs.readdirSync(path.join(ROOT, '_orchestration')).filter((f) => f.startsWith('report_')) : [];
console.log('reports:', reports.join(', ') || '(none)');
console.log('now:', new Date().toTimeString().slice(0, 8));
