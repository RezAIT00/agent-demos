// Every number the page puts on screen, read back from what is actually drawn (word
// textures, plaque character pages, caption items, tooltips) and compared with pass.json.
// Run through the GPU queue: node tools/check_numbers.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, startServer, openBrowser } from './common.mjs';

const pass = JSON.parse(fs.readFileSync(path.join(ROOT, 'pass.json'), 'utf8'));
const { server, base } = await startServer();
const { context, page } = await openBrowser({ profile: 'shot' });
let shown;
try {
  // the local server has answered empty once on a busy machine: try again before failing
  for (let attempt = 1; ; attempt++) {
    try { await page.goto(`${base}/inside-one-token.html?render=1`, { waitUntil: 'load', timeout: 120000 }); break; }
    catch (e) { if (attempt === 3) throw e; await new Promise((r) => setTimeout(r, 1500)); }
  }
  await page.evaluate(() => window.ready);
  shown = await page.evaluate(() => {
    const { city, film } = window.app;
    const lens = city.lensWords.map((w) => ({ layer: w.layer, lines: w.words.map((x) => x.text) }));
    const spires = city.spireLabels.map((w) => ({ k: w.k, id: w.id, lines: w.words.map((x) => x.text) }));
    const lift = city.lift.words[0].text;
    const captions = new Set();
    for (let t = 0; t < 60; t += 0.1) for (const it of film.captions.items(t, film.chosen)) captions.add(it.text);
    // decode every neuron plaque from the character texture the shader samples
    const buf = city.pages.image.data, W = city.pages.image.width;
    const COLS = 44, ROWS = 7, PER = 32;
    const plaques = [];
    for (let id = 0; id < 8192; id++) {
      const x0 = (id % PER) * COLS, y0 = Math.floor(id / PER) * ROWS;
      const line = (r) => Array.from({ length: COLS }, (_, c) => city.glyphs[buf[((y0 + r) * W + x0 + c) * 2]]).join('').trim();
      plaques.push([line(0), line(2)]);
    }
    const forest = city.neuronItems.map((it) => [it.l, it.i, it.a]);
    const beams = city.beams.list.map((b) => [b.l, b.h, b.q, b.k, b.w]);
    return { lens, spires, lift, captions: [...captions], plaques, forest, beams };
  });
} finally { await context.close(); server.close(); }

let checked = 0;
const bad = [];
const same = (a, b, what) => { checked++; if (a !== b) bad.push(`${what}: screen ${JSON.stringify(a)} vs pass ${JSON.stringify(b)}`); };
const pct = (p) => (p >= 0.00995 ? (100 * p).toFixed(1) : (100 * p).toFixed(2)) + '%';
// the page marks a word-fragment token (no leading space) with a middle dot
const clean = (s) => s.replace(/^·/, '').trim();

for (const w of shown.lens) {
  const truth = pass.logit_lens.find((x) => x.after_layer === w.layer + 1).top10;
  same(clean(w.lines[0]), clean(truth[0].text), `lens L${w.layer + 1} word`);
  same(w.lines[1], pct(truth[0].probability), `lens L${w.layer + 1} share`);
  for (let k = 1; k < 5; k++) {
    const [tok, num] = w.lines[k + 1].split(/\s{2,}/);
    same(clean(tok), clean(truth[k].text) || tok, `lens L${w.layer + 1} #${k + 1} word`);
    same(num, pct(truth[k].probability), `lens L${w.layer + 1} #${k + 1} share`);
  }
}
for (const w of shown.spires) {
  const truth = pass.final_top50[w.k];
  same(w.id, truth.id, `spire ${w.k} id`);
  if (clean(truth.text)) same(clean(w.lines[0]), clean(truth.text), `spire ${w.k} word`);
  same(w.lines[1], pct(truth.probability), `spire ${w.k} share`);
}
same(clean(shown.lift), clean(pass.chosen.text), 'the chosen word');
const million = (pass.model.parameters / 1e6).toFixed(1);
const footer = shown.captions.find((c) => c.includes('parameter'));
same(footer.match(/([\d.]+)-million/)[1], million, 'parameter count in the last line');
const end = shown.captions.find((c) => c.endsWith('after.'));
same(pass.sentence.endsWith('happily ever') && !!end, true, 'closing line');
const typing = shown.captions.find((c) => c.endsWith('happily ever'));
same(pass.sentence.endsWith(typing.replace(/^…\s*|^\.\.\./, '')), true, 'typed line is the tail of the real sentence');

const f = pass.focus_position;
const mlp = (l, i) => pass.mlp_post_gelu[l][f][i] ?? pass.mlp_post_gelu[l][i];
for (let id = 0; id < 8192; id++) {
  const l = Math.floor(id / 1024), i = id % 1024;
  const [head] = shown.plaques[id];
  const m = head.match(/L(\d) · NEURON (\d+)\s+a = ([+-][\d.]+)/);
  checked++;
  if (!m) { bad.push(`plaque ${id}: unreadable ${JSON.stringify(head)}`); continue; }
  if (+m[1] !== l + 1 || +m[2] !== i || Math.abs(+m[3] - mlp(l, i)) > 0.00051 + 2e-5) bad.push(`plaque L${l + 1} n${i}: screen ${m[3]} vs pass ${mlp(l, i)}`);
}
for (const [l, i, a] of shown.forest) { checked++; if (Math.abs(a - mlp(l, i)) > 2e-5) bad.push(`tower L${l + 1} n${i}: ${a} vs ${mlp(l, i)}`); }
for (const [l, h, q, k, w] of shown.beams) { checked++; if (Math.abs(w - pass.attention[l][h][q][k]) > 2e-5) bad.push(`beam L${l + 1}H${h + 1} ${q}->${k}: ${w} vs ${pass.attention[l][h][q][k]}`); }

const report = { checked, mismatches: bad.length, first: bad.slice(0, 20),
  lens: shown.lens.map((w) => w.lines.join(' | ')), crown: shown.spires.map((w) => w.lines.join(' ')), captions: shown.captions };
fs.writeFileSync(path.join(ROOT, 'model', 'screen_numbers_check.json'), JSON.stringify(report, null, 1));
console.log(`checked ${checked} on-screen values against pass.json: ${bad.length} mismatches`);
for (const b of bad.slice(0, 12)) console.log('  ', b);
process.exitCode = bad.length ? 1 : 0;
