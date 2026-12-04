// One heavy job on this machine at a time (it crashes under load). Every render, still capture, bake, audio
// synthesis or encode, by any agent, goes through this wrapper:
//   node C:/Users/sukhl/demos/sonnet-creates-everything/tools/heavy.mjs <your-name> -- node tools/shot.mjs ...
// It creates work/heavy.lock exclusively (waits and retries while someone else holds it), runs the command in
// the current directory at below-normal priority, and deletes the lock when the command ends.
// If the lock stays busy for HEAVY_WAIT seconds (default 480) it exits with code 75: just run it again.
import { openSync, writeSync, closeSync, readFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

const LOCK = 'C:/Users/sukhl/demos/sonnet-creates-everything/work/heavy.lock';
const [owner, sep, cmd, ...args] = process.argv.slice(2);
if (sep !== '--' || !cmd) { console.error('usage: node tools/heavy.mjs <owner> -- <command> [args...]'); process.exit(2); }
const maxWait = Number(process.env.HEAVY_WAIT || 480) * 1000;
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const holder = () => { try { return JSON.parse(readFileSync(LOCK, 'utf8')); } catch { return null; } };

mkdirSync(path.dirname(LOCK), { recursive: true });
const t0 = Date.now();
let said = false;
for (;;) {
  try {
    const fd = openSync(LOCK, 'wx');
    writeSync(fd, JSON.stringify({ pid: process.pid, owner, cmd: [cmd, ...args].join(' ').slice(0, 300), since: new Date().toISOString() }));
    closeSync(fd);
    break;
  } catch (e) {
    if (e.code !== 'EEXIST' && e.code !== 'EPERM' && e.code !== 'EACCES') throw e;
    const h = holder();
    // a wrapper that died without cleaning up leaves a stale lock; re-read right before removing it
    if (h && !alive(h.pid)) { const again = holder(); if (again && again.pid === h.pid) { try { unlinkSync(LOCK); } catch {} } continue; }
    if (!said) { console.log(`heavy: waiting for ${h?.owner} since ${h?.since}: ${h?.cmd}`); said = true; }
    if (Date.now() - t0 > maxWait) { console.error('heavy: still busy, run the command again'); process.exit(75); }
    await new Promise(r => setTimeout(r, 1500 + Math.random() * 1500));
  }
}
if (said) console.log(`heavy: got the lock after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);
const release = () => { const h = holder(); if (h && h.pid === process.pid) { try { unlinkSync(LOCK); } catch {} } };
process.on('exit', release);
const child = spawn(cmd, args, { stdio: 'inherit', shell: false });
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { try { child.kill(); } catch {} release(); process.exit(1); });
child.on('error', e => { console.error('heavy: ' + e.message); release(); process.exit(1); });
child.on('close', code => { release(); process.exit(code ?? 1); });
