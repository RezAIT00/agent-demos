// GPU time per frame at full quality:  node tools/perf.mjs t [t ...]
import { launch, ROOT } from './cdp.mjs';
import path from 'node:path';
const times = process.argv.slice(2).map(Number);
const b = await launch({ echo: false });
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 180000);
  for (const t of times) {
    const ms = await b.evaluate(`(async()=>{ await window.captureYUV(${t}, 32); const s=performance.now(); await window.captureYUV(${t}+1/60, 32); return performance.now()-s; })()`, 300000);
    console.log(`t=${t}  ${(ms / 1000).toFixed(2)} s/frame`);
  }
  console.log(b.logs.filter(l => /error|exception/i.test(l)).slice(0, 5).join('\n'));
} catch (e) {
  console.error(String(e.message || e).slice(0, 3000));
  console.error(b.logs.filter(l => /error|exception/i.test(l)).slice(0, 5).join('\n'));
} finally { await b.close(); }
