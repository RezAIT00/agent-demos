// The whole film, in resumable chunks, each one its own turn in the GPU queue.
//   node tools/render_all.mjs            (run it outside the queue; it queues its own jobs)
// Segments already in capture/ are kept, so after an interruption just run it again.
// Delete capture/seg_*.mp4 to render from scratch.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { ROOT } from './browser.mjs';

const TOTAL = 2400, CHUNK = +(process.env.CHUNK || 400);
const dir = path.join(ROOT, 'capture');
const out = path.join(ROOT, 'spectrum-slices.mp4');
fs.mkdirSync(dir, { recursive: true });
const turnArgs = (args) => ['D:/demos/_gpu/turn.mjs', '--name', 'spectrum-slices', '--', ...args];
const turn = (args) => spawnSync(process.execPath, turnArgs(args), { cwd: ROOT, stdio: 'inherit' }).status;
const segName = (from) => `seg_${String(from).padStart(5, '0')}.mp4`;

if (!fs.existsSync(path.join(dir, 'audio.f32'))) {
  if (turn(['node', 'tools/capture.mjs', '--audio']) !== 0) process.exit(1);
}
const froms = [];
for (let from = 0; from < TOTAL; from += CHUNK) froms.push(from);
// All missing chunks join the queue at once; the queue still runs this build's jobs one at a
// time, in the order given. ORDER=800,1200,... chooses which go first.
const order = process.env.ORDER ? process.env.ORDER.split(',').map(Number) : froms;
const queue = (from) => new Promise((resolve) => {
  const log = fs.createWriteStream(path.join(dir, segName(from) + '.log'), { flags: 'a' });
  const child = spawn(process.execPath, turnArgs(['node', 'tools/capture.mjs', '--from', String(from), '--to', String(Math.min(TOTAL, from + CHUNK))]), { cwd: ROOT });
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  child.on('close', (code) => {
    console.log(new Date().toTimeString().slice(0, 8), segName(from), fs.existsSync(path.join(dir, segName(from))) ? 'done' : 'ended with code ' + code);
    log.end(); resolve();
  });
});
for (let attempt = 1; attempt <= 4; attempt++) {
  const missing = order.filter((f) => !fs.existsSync(path.join(dir, segName(f))));
  if (!missing.length) break;
  console.log(new Date().toTimeString().slice(0, 8), 'queueing', missing.join(' '), '(attempt ' + attempt + ')');
  const jobs = [];
  for (const f of missing) { jobs.push(queue(f)); await new Promise((r) => setTimeout(r, 1500)); }
  await Promise.all(jobs);
}
const segments = froms.map(segName);
if (segments.some((n) => !fs.existsSync(path.join(dir, n)))) { console.log('some segments are still missing'); process.exit(1); }
// join the segments without re-encoding, add the soundtrack and verify (tools/mux.mjs)
if (turn(['node', 'tools/mux.mjs']) !== 0) process.exit(1);
console.log('done', new Date().toTimeString().slice(0, 8));
