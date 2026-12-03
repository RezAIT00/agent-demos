// Derives every sound cue from the film's own timing code and writes audio/cues.json.
// It builds a temporary probe copy of the film from the unmodified src/ modules (the delivered HTML is not touched),
// exposes the scene data in memory only, and runs probe.js inside it.   node audio/extract_cues.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openPage, ROOT } from '../tools/common.mjs';

const src = path.join(ROOT, 'src');
const hooks = {
  'g_act1.js': ["shadow, workers, soldiers };", "shadow, workers, soldiers, probe: { RAID, heroes, crickets, spiders, hf } };"],
  'h_act2.js': ["return { name: 'bridge', scene, update, pose, env: envF, glows, shadow };", "return { name: 'bridge', scene, update, pose, env: envF, glows, shadow, probe: { slots, traffic } };"],
  'j_nest.js': ["return { name: 'nest', scene, update, pose, env: envF, glows, shadow };", "return { name: 'nest', scene, update, pose, env: envF, glows, shadow, probe: { shell: slots, chains, flies, lampFlies, interior } };"],
};
const digest = crypto.createHash('sha256');
const modules = fs.readdirSync(src).filter(f => f.endsWith('.js')).sort().map(f => {
  let code = fs.readFileSync(path.join(src, f), 'utf8');
  digest.update(f).update(code);
  if (hooks[f]) {
    const [from, to] = hooks[f];
    if (!code.includes(from)) throw new Error('probe hook not found in ' + f);
    code = code.replace(from, to);
  }
  return code;
});
modules.push(fs.readFileSync(path.join(ROOT, 'audio', 'probe.js'), 'utf8'));
const probeName = 'work/cue-probe.html';
fs.writeFileSync(path.join(ROOT, probeName), fs.readFileSync(path.join(src, 'shell.html'), 'utf8').replace('/*__APP__*/', () => modules.join('\n')));

const { page, errors, close } = await openPage({ query: '?render=1', quiet: true, file: probeName });
try {
  const t0 = Date.now();
  const cues = await page.evaluate(() => window.__extractCues());
  cues.sourceSha256 = digest.digest('hex');
  fs.writeFileSync(path.join(ROOT, 'audio', 'cues.json'), JSON.stringify(cues));
  const count = k => (Array.isArray(cues[k]) ? cues[k].length : 0);
  console.log(`extracted in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(['crickets', 'spiderSteps', 'scurries', 'heroSteps', 'latches', 'releases', 'bridgeSteps', 'chainLinks', 'flashes', 'queenBreaths', 'jawSnaps', 'lunges'].map(k => `${k}=${count(k)}`).join('  '));
  console.log('marks', JSON.stringify({ spanFrame: cues.spanFrame, firstCrossingFrame: cues.firstCrossingFrame, dissolveFrames: cues.dissolveFrames, window: cues.window, ...cues.marks }));
  if (errors.length) console.log(errors.length + ' console messages; first: ' + errors[0].slice(0, 800));
} finally {
  await close();
  fs.rmSync(path.join(ROOT, probeName), { force: true });
}
