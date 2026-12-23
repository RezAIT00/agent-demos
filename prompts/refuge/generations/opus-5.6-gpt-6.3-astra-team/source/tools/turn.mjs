#!/usr/bin/env node
// Stand-in for the render queue the agents used: runs one job at a time.
//   node turn.mjs --name <label> -- <command> [args...]
//   node turn.mjs --status
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LOCK = path.join(os.tmpdir(), 'render-turn.lock');
const args = process.argv.slice(2);
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const holder = () => { try { return Number(fs.readFileSync(LOCK, 'utf8')) || 0; } catch { return 0; } };

if (args.includes('--status')) {
  const pid = holder();
  console.log(pid && alive(pid) ? `busy (process ${pid})` : 'free');
  process.exit(0);
}
const cmd = args.slice(args.indexOf('--') + 1);
if (!args.includes('--') || !cmd.length) {
  console.error('usage: node turn.mjs --name <label> -- <command> [args...]');
  process.exit(2);
}
for (;;) {
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  const pid = holder();
  if (pid && !alive(pid)) fs.rmSync(LOCK, { force: true });
  else await new Promise((r) => setTimeout(r, 1000));
}
const free = () => { if (holder() === process.pid) fs.rmSync(LOCK, { force: true }); };
process.on('exit', free);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
const child = spawn(cmd[0], cmd.slice(1), { stdio: 'inherit', shell: cmd.length === 1 });
child.on('error', (e) => { console.error(e.message); process.exit(127); });
child.on('close', (code) => process.exit(code ?? 1));
