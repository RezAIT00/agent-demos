// renderAt(t) must be history independent: render each time, wander elsewhere,
// render it again, and compare the pixels. Also checks a fresh page agrees.
//   node determinism.js
const crypto = require('crypto');
const { open } = require('./lib');

const TIMES = [0, 0.4, 7.3, 18.2, 25.65, 31, 40.2, 44.5];
const grab = (page, t) => page.evaluate(t => {
  window.renderAt(t);
  return document.querySelector('canvas').toDataURL('image/png');
}, t);
const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

(async () => {
  const a = await open({ render: true, quiet: true });
  const first = [];
  for (const t of TIMES) first.push(hash(await grab(a.page, t)));
  let bad = 0;
  for (let i = TIMES.length - 1; i >= 0; i--) {
    await grab(a.page, 45 - TIMES[i] * 0.77);                 // somewhere unrelated
    const again = hash(await grab(a.page, TIMES[i]));
    if (again !== first[i]) bad++;
    console.log('t', TIMES[i], first[i], again, again === first[i] ? 'same' : 'DIFFERENT');
  }
  await a.close();
  const b = await open({ render: true, quiet: true });
  for (let i = 0; i < TIMES.length; i++) {
    const h = hash(await grab(b.page, TIMES[i]));
    if (h !== first[i]) { bad++; console.log('fresh page differs at', TIMES[i]); }
  }
  await b.close();
  console.log(bad ? `${bad} mismatches` : 'all identical, in any order and on a fresh page');
})().catch(e => { console.error(e); process.exit(1); });
