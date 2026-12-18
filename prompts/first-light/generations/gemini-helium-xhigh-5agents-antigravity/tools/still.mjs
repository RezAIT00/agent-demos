import fs from 'node:fs';
import path from 'node:path';
import { openShowcasePage, parseArgs, ROOT } from './common.mjs';

const { positional, flags } = parseArgs(process.argv.slice(2));
if (positional.length < 2) {
  console.error('Usage: node tools/still.mjs <seconds> <out.png> [--real] [--stub=ship,yard,film]');
  process.exit(1);
}

const seconds = Number(positional[0]);
if (!Number.isFinite(seconds) || seconds < 0 || seconds > 40) {
  console.error(`Invalid seconds value: ${positional[0]} (expected 0..40)`);
  process.exit(1);
}

const outPath = path.resolve(ROOT, positional[1]);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const qp = new URLSearchParams();
if (flags.real) qp.set('realOnly', '1');
if (flags.stub) qp.set('stub', String(flags.stub));

let session = null;
try {
  const t0 = Date.now();
  session = await openShowcasePage({
    width: 1080,
    height: 1350,
    query: qp.toString()
  });

  await session.page.evaluate(async (t) => {
    await window.renderFrame(t);
    const gl = window.__renderer?.getContext?.();
    if (gl) gl.finish();
  }, seconds);

  await session.page.screenshot({ path: outPath, type: 'png' });

  const elapsed = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(
    JSON.stringify({
      ok: true,
      out: outPath,
      t: seconds,
      elapsedSec: Number(elapsed),
      gpu: session.meta.gpu.renderer,
      sources: session.meta.sources,
      browser: session.executablePath,
      consoleErrors: session.consoleErrors,
      pageErrors: session.pageErrors
    }, null, 2)
  );

  if (session.pageErrors.length > 0) {
    process.exitCode = 1;
  }
} catch (err) {
  console.error('[still] ERROR:', err.message || err);
  process.exitCode = 1;
} finally {
  if (session) await session.close();
}
