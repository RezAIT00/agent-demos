// Exhaustive search for orrery gear trains (the way orrery makers pick tooth counts,
// by continued-fraction style approximation). Prints the best train for each target.
const MIN_P = 8, MAX_W = 157;

// target = product(driven / driver); stages = 1..3
function search(target, stages, minT = MIN_P, maxT = MAX_W) {
  let best = [];
  const consider = (err, pairs) => {
    const size = pairs.reduce((s, [a, b]) => s + a + b, 0);
    best.push({ err, pairs, size });
    best.sort((x, y) => Math.abs(x.err) - Math.abs(y.err) || x.size - y.size);
    if (best.length > 40) best.length = 40;
  };
  const worst = () => (best.length < 40 ? Infinity : Math.abs(best[39].err));
  if (stages === 2) {
    // list all single ratios, then match pairs
    for (let a = minT; a <= maxT; a++) for (let b = minT; b <= maxT; b++) {
      const r1 = a / b;
      const need = target / r1;
      for (let d = minT; d <= maxT; d++) {
        const c = Math.round(need * d);
        if (c < minT || c > maxT) continue;
        const v = r1 * (c / d);
        const err = (v - target) / target;
        if (Math.abs(err) <= worst()) consider(err, [[a, b], [c, d]]);
      }
    }
  } else if (stages === 3) {
    for (let a = 40; a <= maxT; a++) for (let b = minT; b <= 16; b++) {
      for (let c = 40; c <= maxT; c++) for (let d = minT; d <= 16; d++) {
        const r = (a / b) * (c / d);
        const need = target / r;
        for (let f = minT; f <= 24; f++) {
          const e = Math.round(need * f);
          if (e < minT || e > maxT) continue;
          const err = (r * (e / f) - target) / target;
          if (Math.abs(err) <= worst()) consider(err, [[a, b], [c, d], [e, f]]);
        }
      }
    }
  }
  return best;
}

const Y = 365.25636; // sidereal year in days
const periods = { // sidereal, days (JPL, Julian years x 365.25)
  mercury: 0.2408467 * 365.25, venus: 0.61519726 * 365.25, earth: 1.0000174 * 365.25,
  mars: 1.8808476 * 365.25, jupiter: 11.862615 * 365.25, saturn: 29.447498 * 365.25,
  uranus: 84.016846 * 365.25, neptune: 164.79132 * 365.25,
};
const show = (name, list, n = 4) => {
  console.log(name);
  for (const s of list.slice(0, n)) console.log('  ', s.pairs.map(([a, b]) => `${a}/${b}`).join(' x '), 'err', s.err.toExponential(2));
};
show('year-from-day (3 stage)', search(periods.earth, 3), 6);
for (const [n, p] of Object.entries(periods)) {
  if (n === 'earth') continue;
  show(n + ' from earth (2 stage) ratio ' + (p / periods.earth).toFixed(7), search(p / periods.earth, 2), 6);
}
show('moon from day (2 stage)', search(27.321661, 2), 6);
