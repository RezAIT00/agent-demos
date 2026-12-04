// Evaluate an expression inside the built page:  node tools/probe.mjs "<js expression>"
import { launch, ROOT } from './cdp.mjs';
import path from 'node:path';
const expr = process.argv[2];
const b = await launch({ echo: false });
try {
  await b.goto(path.join(ROOT, 'index.html'), '?capture=1');
  await b.evaluate('window.ready.then(()=>true)', 180000);
  console.log(await b.evaluate(expr, 300000));
} catch (e) {
  console.error(String(e.message || e).slice(0, 3000));
  console.error(b.logs.filter(l => /error|exception/i.test(l)).slice(0, 5).join('\n'));
} finally { await b.close(); }
