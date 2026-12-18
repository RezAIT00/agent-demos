import fs from 'node:fs';
import path from 'node:path';
import { openShowcasePage, parseArgs, ROOT } from './common.mjs';

const { positional, flags } = parseArgs(process.argv.slice(2));
const outArg = positional[0] || 'out/cues.json';
const outPath = path.resolve(ROOT, outArg);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const qp = new URLSearchParams();
if (flags.real) qp.set('realOnly', '1');
if (flags.stub) qp.set('stub', String(flags.stub));

let session = null;
try {
  session = await openShowcasePage({
    width: 1080,
    height: 1350,
    query: qp.toString()
  });

  const cues = await session.page.evaluate(() => {
    const raw = Array.isArray(window.cues) ? window.cues : [];
    return raw
      .map((c) => ({
        ...c,
        t: Number(c.t),
        type: String(c.type || 'event'),
        strength: Number.isFinite(Number(c.strength)) ? Number(c.strength) : 1.0
      }))
      .filter((c) => Number.isFinite(c.t) && c.t >= 0 && c.t <= 40)
      .sort((a, b) => a.t - b.t);
  });

  fs.writeFileSync(outPath, JSON.stringify(cues, null, 2) + '\n', 'utf8');
  console.log(
    JSON.stringify({
      ok: true,
      out: outPath,
      count: cues.length,
      sources: session.meta.sources,
      gpu: session.meta.gpu.renderer
    }, null, 2)
  );
} catch (err) {
  console.error('[export_cues] ERROR:', err.message || err);
  process.exitCode = 1;
} finally {
  if (session) await session.close();
}
