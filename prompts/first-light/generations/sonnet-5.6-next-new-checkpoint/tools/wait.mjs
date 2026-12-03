// node tools/wait.mjs [minutes=9]  - blocks until both status/*.done exist, or TEAM.md
// changes, or a status file appears, or the time is up. Prints what changed.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib.mjs';

const limit = Number(process.argv[2] || 9) * 60000;
const team = path.join(ROOT, 'TEAM.md');
const status = path.join(ROOT, 'status');
const seenFile = path.join(ROOT, 'out', '.team_seen');
let seen = fs.existsSync(seenFile) ? Number(fs.readFileSync(seenFile, 'utf8')) : 0;
const done0 = new Set(fs.readdirSync(status));
const t0 = Date.now();
const finish = (why) => {
  const text = fs.existsSync(team) ? fs.readFileSync(team, 'utf8') : '';
  console.log(`[${why}] status: ${fs.readdirSync(status).join(', ') || '(none)'}`);
  if (text.length > seen) console.log('--- new in TEAM.md ---\n' + text.slice(seen));
  fs.mkdirSync(path.dirname(seenFile), { recursive: true });
  fs.writeFileSync(seenFile, String(text.length));
  process.exit(0);
};
const check = () => {
  const now = fs.readdirSync(status);
  if (now.includes('world.done') && now.includes('film.done')) finish('both done');
  if (now.some((f) => !done0.has(f))) finish('status changed');
  const size = fs.existsSync(team) ? fs.readFileSync(team, 'utf8').length : 0;
  // let a burst of notes settle before returning
  if (size > seen && Date.now() - fs.statSync(team).mtimeMs > 20000) finish('new team notes');
  if (Date.now() - t0 > limit) finish('timeout');
};
check();
setInterval(check, 5000);
