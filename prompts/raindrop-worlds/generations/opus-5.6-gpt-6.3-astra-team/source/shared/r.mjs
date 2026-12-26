// The one command everybody uses: puts shared/run.py into the GPU queue under the right name, prints the useful lines, keeps the full log.
//   node "{{FOLDER}}/shared/r.mjs" <world> [run.py options]       (works the same in PowerShell and bash)
import { spawn } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const S = path.dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/'), R = path.dirname(S);
const Q = { window: 'rain-a', insideout: 'rain-a', seawall: 'rain-a', dewstring: 'rain-a', frozenrain: 'rain-b', kaleido: 'rain-b', eye: 'rain-b' };
let a = process.argv.slice(2); const w = a.shift();
if (!Q[w]) { console.error('usage: node shared/r.mjs <' + Object.keys(Q).join('|') + '> [--grey | --frames 1,2 | --range 1-9 --step 3 | --plates | --atlas a=200] [--res-pct 25] [--spp 16] [--crop x,y,w,h] [--build file.py] [--outdir dir] [--resume] [--final]'); process.exit(2); }
let q = Q[w]; const i = a.indexOf('--queue'); if (i >= 0) { q = a[i + 1]; a.splice(i, 2); }
else {  // two lanes only (never more than two of our renders at once): take the shorter one, your own lane wins a tie
  const n = { 'rain-a': 0, 'rain-b': 0 };
  try { for (const f of fs.readdirSync('{{GPU_QUEUE_DIR}}/queue')) if (f.endsWith('.json')) { const k = JSON.parse(fs.readFileSync('{{GPU_QUEUE_DIR}}/queue/' + f, 'utf8')).name; if (k in n) n[k]++; } } catch {}
  const other = q === 'rain-a' ? 'rain-b' : 'rain-a'; if (n[other] < n[q]) q = other;
}
const lg = `${R}/worlds/${w}/logs`; fs.mkdirSync(lg, { recursive: true });
const log = `${lg}/run_${new Date().toISOString().slice(5, 19).replace(/[-:T]/g, '')}.log`, out = fs.createWriteStream(log);
const cmd = ['{{GPU_QUEUE}}', '--name', q, '--', '{{BLENDER}}', '-b', '--factory-startup', '--threads', '8', '--python-exit-code', '1', '--python', `${S}/run.py`, '--', '--world', w, ...a];
console.log(`[r] ${w} in queue ${q}, log ${log}`);
const c = spawn('node', cmd, { windowsHide: true }); let buf = '';
const keep = /^(RENDER DEVICE|FRAME|SUMMARY|LOADED|RAMGATE|TIME CAP|NO |WARNING|PORTAL)|Error|Traceback|^\s+File |error:|\[gpu|turn|queue|exit/i;
const eat = (d) => { out.write(d); buf += d; const l = buf.split(/\r?\n/); buf = l.pop(); for (const x of l) if (keep.test(x)) console.log(x.slice(0, 260)); };
c.stdout.on('data', eat); c.stderr.on('data', eat);
c.on('close', (n) => { if (buf) console.log(buf); out.end(); console.log(`[r] exit ${n}`); process.exit(n ?? 1); });
