// Several jobs in one GPU turn:  node tools/suite.mjs capture:--join livetest symmetry determinism
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from './browser.mjs';
for (const spec of process.argv.slice(2)) { // "name" or "name:--flag"
  const [name, ...args] = spec.split(':');
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', name + '.mjs'), ...args], { stdio: 'inherit', cwd: ROOT, timeout: 360000 });
  console.log(`== ${name}: exit ${r.status} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
