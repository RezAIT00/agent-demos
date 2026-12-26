// FINAL RENDER, resumable. Started by the MANAGER only. One process per lane, both can run at the same time:
//   node "{{FOLDER}}/director/final_render.mjs" --lane rain-a
//   node "{{FOLDER}}/director/final_render.mjs" --lane rain-b
// Phase 1: every world's 45 plates (they depend on nothing). Phase 2: every world's frames (they need the next world's plates).
// Each queue turn stops itself after 25 minutes and the next one resumes. Kill and restart at any time: finished frames are kept.
// Frames are handed out in blocks of 60, so both lanes stay busy until the very end.
// final/early.json {"dewstring":[[691,890]]}: frames that do not show the next world, they may start before its final plates exist.
// final/ready.txt, one world per line: "kaleido all" = frozen and verified, "eye plates" = only its 45 plates may be rendered (polish still running). Nothing else is touched.
// The two processes can keep running: they wait and pick up every world as soon as its line appears.
// dewstring (14 GB RAM) never runs beside itself, seawall or insideout: the lane takes other work or waits, also while a builder's test of such a world is running.
// Options: --block 30 (frames per queue turn)  --worlds eye,window (only these)  --phase plates|frames  --dry (print what is missing)  --extra "--res-pct 25 --spp 4" (trial runs only)
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const R = '{{FOLDER}}', arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const lane = arg('--lane', 'rain-a'), dry = process.argv.includes('--dry'), phase = arg('--phase', 'both');
const ORDER = ['window', 'insideout', 'seawall', 'dewstring', 'frozenrain', 'kaleido', 'eye'], RANGE = { window: [1, 135], insideout: [136, 420], seawall: [421, 690], dewstring: [691, 960], frozenrain: [961, 1260], kaleido: [1261, 1470], eye: [1471, 1800] };
const PL = (w) => w === 'window' ? [1756, 1800] : [RANGE[w][0] - 45, RANGE[w][0] - 1], next = (w) => ORDER[(ORDER.indexOf(w) + 1) % 7];
const pad = (f) => String(f).padStart(4, '0'), ok = (p) => { try { return fs.statSync(p).size > 1000; } catch { return false; } };
const extra = arg('--extra', '').split(' ').filter(Boolean), BLOCK = +arg('--block', '60');
const span = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const FP = `${R}/final/plates`, FF = `${R}/final/frames`;
const missP = (w) => span(PL(w)).filter((f) => !(ok(`${FP}/${w}/p_${pad(f)}.png`) && ok(`${FP}/${w}/p_${pad(f)}.exr`))), missF = (w) => span(RANGE[w]).filter((f) => !ok(`${FF}/f_${pad(f)}.png`));
const LIGHT = 'kaleido,eye,window,frozenrain,dewstring,insideout,seawall', HEAVYFIRST = 'seawall,insideout,dewstring,frozenrain,window,eye,kaleido';      // rain-b takes the light worlds first, rain-a the heavy ones, so two heavy ones rarely meet
const worlds = arg('--worlds', lane === 'rain-b' ? LIGHT : HEAVYFIRST).split(',');
const L = `${R}/director/work/claims`; fs.mkdirSync(L, { recursive: true });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const claim = (k) => { const p = `${L}/${k}.lock`; try { const pid = +fs.readFileSync(p, 'utf8'); if (alive(pid) && pid !== process.pid) return false; } catch {} fs.writeFileSync(p, String(process.pid)); return +fs.readFileSync(p, 'utf8') === process.pid; };
const HEAVY = /dewstring|seawall|insideout/, DEW = /dewstring/;
const testHeavy = () => { try { return fs.readdirSync('{{GPU_QUEUE_DIR}}/queue').filter((f) => f.endsWith('.json')).some((f) => { try { const j = JSON.parse(fs.readFileSync(`{{GPU_QUEUE_DIR}}/queue/${f}`, 'utf8')); return j.state === 'running' && /raindrop_worlds/.test(j.cmd) && HEAVY.test(j.cmd); } catch { return false; } }); } catch { return false; } };      // a builder's test of a heavy world is on the card right now
const early = () => { try { return JSON.parse(fs.readFileSync(`${R}/final/early.json`, 'utf8')); } catch { return {}; } };
const state = (w) => { try { const l = fs.readFileSync(`${R}/final/ready.txt`, 'utf8').split(/\r?\n/).map((x) => x.trim().split(/\s+/)).find(([k]) => k === w); return l && fs.existsSync(`${R}/final/${w}.blend`) ? l[1] : ''; } catch { return ''; } };
const free = (k) => { try { fs.unlinkSync(`${L}/${k}.lock`); } catch {} };
const say = (...x) => { const l = [new Date().toTimeString().slice(0, 8), lane, ...x].join(' '); console.log(l); fs.appendFileSync(`${R}/director/work/final_${lane}.log`, l + '\n'); };
if (dry) { for (const w of ORDER) console.log(w.padEnd(12), 'plates missing', String(missP(w).length).padStart(2), ' frames missing', String(missF(w).length).padStart(3), '', fs.existsSync(`${R}/final/${w}.blend`) ? 'blend ok ' : 'NO BLEND ', state(w) === 'all' ? 'READY' : state(w) === 'plates' ? 'plates only' : 'not released', state(w) === 'all' && missP(next(w)).length ? 'early frames ' + JSON.stringify(early()[w] || []) : ''); process.exit(0); }
const run = (w, ex, env = {}) => new Promise((r) => { const c = spawn('node', [`${R}/shared/r.mjs`, w, '--queue', lane, '--blend', `${R}/final/${w}.blend`, '--final', '--resume', '--max-min', '25', ...ex, ...extra], { windowsHide: true, env: { ...process.env, ...env } }); const e = (d) => fs.appendFileSync(`${R}/director/work/final_${lane}.log`, d); c.stdout.on('data', e); c.stderr.on('data', e); c.on('close', r); });
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000)); let bad = {};
for (;;) {
  const jobs = [];
  if (phase !== 'frames') for (const w of worlds) if (state(w) && missP(w).length) jobs.push([`plates_${w}`, w, ['--plates', '--outdir', `${FP}/${w}`], () => missP(w).length, {}]);
  if (phase !== 'plates') for (const w of worlds) if (state(w) === 'all' && missF(w).length) {
    const ready = !missP(next(w)).length, spans = ready ? [RANGE[w]] : (early()[w] || []);      // without the next world's plates only the early frames
    for (const [lo, hi] of spans) for (let a = lo; a <= hi; a += BLOCK) {
      const b = Math.min(a + BLOCK - 1, hi), n = () => missF(w).filter((f) => f >= a && f <= b).length; if (n()) jobs.push([`frames_${w}_${a}`, w, ['--range', `${a}-${b}`, '--outdir', FF], n, ready ? {} : { RW_EARLY: '1' }]);
    }
  }
  const left = worlds.reduce((n, w) => n + (phase !== 'frames' ? missP(w).length : 0) + (phase !== 'plates' ? missF(w).length : 0), 0);
  if (!left) { say('ALL DONE'); break; }
  const busy = fs.readdirSync(L).filter((n) => { try { const p = +fs.readFileSync(`${L}/${n}`, 'utf8'); return p !== process.pid && alive(p); } catch { return false; } });
  const dewBusy = busy.some((n) => DEW.test(n)), heavyBusy = busy.some((n) => HEAVY.test(n)), list = jobs.filter(([, w]) => !(dewBusy && HEAVY.test(w)) && !(heavyBusy && DEW.test(w)) && !(DEW.test(w) && testHeavy()));
  const j = list.find(([k]) => (bad[k] || 0) < 4 && claim(k));
  if (!j) { if (jobs.length && jobs.every(([k]) => (bad[k] || 0) >= 4)) { say('GIVING UP, 4 turns without progress on', Object.keys(bad).join()); process.exit(1); } await wait(20); continue; }
  const [k, w, ex, n, env] = j, before = n(); say('start', k, 'missing', before, '| film total missing', left);
  const code = await run(w, ex, env), after = n(); say('end', k, 'exit', code, 'missing', after); bad[k] = after < before ? 0 : (bad[k] || 0) + 1; free(k); if (after === before) await wait(30);
}
