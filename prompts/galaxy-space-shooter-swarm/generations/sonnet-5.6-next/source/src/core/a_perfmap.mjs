// WP-A: re-resolve profile entries to exact source lines by function name (the dev-bundle line offsets drift in big modules), print a compact table.
//   node src/core/a_perfmap.mjs _orchestration/perf_raw.json
import fs from 'node:fs';
const raw = JSON.parse(fs.readFileSync(process.argv[2] || '_orchestration/perf_raw.json', 'utf8'));
const cache = new Map();
const lines = (f) => { if (!cache.has(f)) { try { cache.set(f, fs.readFileSync(f, 'utf8').split('\n')); } catch (_) { cache.set(f, null); } } return cache.get(f); };
function find(file, name) {
  const L = lines(file); if (!L) return null;
  const n = name.replace(/^.*\./, '');
  const re = new RegExp('(\\bfunction\\s+' + n + '\\b|^\\s*(async\\s+|static\\s+|get\\s+|set\\s+)?' + n + '\\s*\\([^)]*\\)\\s*\\{|\\b' + n + '\\s*[:=]\\s*(async\\s*)?(function\\b|\\([^)]*\\)\\s*=>))');
  const hits = []; for (let i = 0; i < L.length; i++) if (re.test(L[i])) hits.push(i + 1);
  return hits;
}
const seen = new Map();
for (const sc of Object.keys(raw)) {
  for (const list of [raw[sc].allocTop, raw[sc].cpuTop]) for (const e of list) {
    const file = e.at.replace(/:\d+$/, '');
    if (!file.startsWith('src/')) continue;
    const k = e.fn + '@' + file; if (seen.has(k)) continue;
    seen.set(k, find(file, e.fn));
  }
}
for (const [k, hits] of seen) console.log(k.padEnd(52), hits && hits.length ? 'line ' + hits.slice(0, 3).join(',') : '(not found)');
