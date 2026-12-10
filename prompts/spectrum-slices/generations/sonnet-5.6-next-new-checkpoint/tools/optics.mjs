// Writes optics/dispersion.md, optics/notes.md and optics/data.json from the very source
// the page ships (src/optics.js), so the documents cannot drift from the film.
//   node tools/optics.mjs
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const src = ['src/core.js', 'src/optics.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
const O = new Function(src + `
  return { GLASSES, FILM_GLASS, BANDS, DEG, SUN_ELEV, SUN_DIAM, APEX, REF_NM, sellmeier, bravais, tracePrism, minDevIncidence, computeFan, FILM_FAN, EDGE_NM, EDGE_AZ };`)();
const { GLASSES, FILM_GLASS, BANDS, DEG, SUN_ELEV, REF_NM, sellmeier, bravais, tracePrism, minDevIncidence, computeFan, FILM_FAN, EDGE_NM, EDGE_AZ } = O;

const out = path.join(ROOT, 'optics');
fs.mkdirSync(out, { recursive: true });
const glass = GLASSES[FILM_GLASS];
const i1 = FILM_FAN.iFilm;
const deg = (r) => r / DEG;
const row = (nm) => {
  const n = sellmeier(glass, nm), t = tracePrism(n, i1);
  return { nm, n, np: t.np, r1: deg(t.r1), r2: deg(t.r2), exit: deg(t.i2), dev: deg(t.deviation), az: deg(FILM_FAN.azimuth(nm)) };
};
const GAP = 3;           // metres trimmed from each side of a land
const bands = BANDS.map((b, i) => {
  const a = row(b.hi), c = row((b.lo + b.hi) / 2), z = row(b.lo);
  const width = z.az - a.az;
  const land = (r) => width * DEG * r - 2 * Math.min(GAP, width * DEG * r * 0.06);
  return { key: b.key, lo: b.lo, hi: b.hi, red: a, mid: c, violet: z, width, azFrom: a.az, azTo: z.az, w1: land(1000), w5: land(5000) };
});
const f2 = (v) => v.toFixed(2), f3 = (v) => v.toFixed(3), f5 = (v) => v.toFixed(5);
const total = bands.reduce((s, b) => s + b.width, 0);

let md = `# Dispersion: where every colour goes

An equilateral (60°) prism of dense flint **SCHOTT SF11** (n_d = ${glass.nd}, V_d = ${glass.vd}), standing with its
axis vertical, struck by a sunbeam that is ${deg(SUN_ELEV).toFixed(0)}° above the horizon and ${deg(O.SUN_DIAM).toFixed(3)}° across.

## Sellmeier equation

    n²(λ) = 1 + B1 λ²/(λ² − C1) + B2 λ²/(λ² − C2) + B3 λ²/(λ² − C3)        λ in µm

| coefficient | B1 | B2 | B3 | C1 (µm²) | C2 (µm²) | C3 (µm²) |
|---|---|---|---|---|---|---|
| SF11 | ${glass.B.join(' | ')} | ${glass.C.join(' | ')} |

Source: SCHOTT optical glass catalogue as transcribed in the refractiveindex.info database,
<https://raw.githubusercontent.com/polyanskiy/refractiveindex.info-database/main/database/data/specs/schott/optical/SF11.yml>.

## Ray path

The sun is not horizontal, so the rays are skew to the prism. For a prism with vertical faces the vertical
direction cosine is conserved and the horizontal projection obeys Snell's law with Bravais' effective index

    n' = √(n² − sin²e) / cos e                         e = ${deg(SUN_ELEV).toFixed(0)}°

    first face     sin i₁ = n' sin r₁
    inside         r₂ = 60° − r₁
    second face    sin i₂ = n' sin r₂
    deviation      δ = i₁ + i₂ − 60°

The prism is set at minimum deviation for ${REF_NM} nm: i₁ = ${f3(deg(i1))}°. Azimuth 0° is the middle of the fan;
red leaves on the left, violet on the right (more strongly deviated).

## The seven bands

| band | λ (nm) | n (long → short λ edge) | exit angle i₂ from face normal | deviation δ | azimuth over the land | angular width | land width at 1 km | at 5 km |
|---|---|---|---|---|---|---|---|---|
${bands.map((b) => `| ${b.key} | ${b.lo}–${b.hi} | ${f5(b.red.n)} → ${f5(b.violet.n)} | ${f3(b.red.exit)}° → ${f3(b.violet.exit)}° | ${f3(b.red.dev)}° → ${f3(b.violet.dev)}° | ${f3(b.azFrom)}° → ${f3(b.azTo)}° | **${f3(b.width)}°** | ${b.w1.toFixed(1)} m | ${b.w5.toFixed(1)} m |`).join('\n')}

Whole visible fan: **${f3(total)}°**.

Each land is the wedge between its two edge azimuths, seen from above from the prism, so its width at a
distance r is (angular width in radians) × r, minus a small gap of at most ${GAP} m on each side where the slab
edges show their soil and rock. Yellow really is that narrow: 20 nm of spectrum in a region where SF11
disperses little.

## Soft edges

A band edge is not a line. The light at azimuth θ is the spectrum convolved with the sun's ${deg(O.SUN_DIAM).toFixed(3)}° disc
and with the finite width of the beam (24 m, which matters near the prism and vanishes far away). The page
bakes exactly this into a lookup texture (\`makeBandLUT\` in \`src/textures.js\`), and the lands, the cloud sea
and the air all take their key light from it, so colours blend across each boundary.

## Other glasses (key G in the live page)

| glass | n_d | V_d | azimuth of 700 nm | of 380 nm | spread |
|---|---|---|---|---|---|
${GLASSES.map((g, k) => {
  const fan = computeFan(k, 0);
  let last = 380;
  while (!Number.isFinite(fan.azimuth(last)) && last < 700) last++;
  const a = deg(fan.azimuth(700)), b = deg(fan.azimuth(last));
  return `| ${g.name} | ${g.nd} | ${g.vd} | ${f2(a)}° | ${last > 380 ? `${f2(b)}° (at ${last} nm; shorter waves are totally internally reflected)` : f2(b) + '°'} | ${f2(b - a)}° |`;
}).join('\n')}

Each other glass is set at its own minimum deviation for ${REF_NM} nm and the sunbeam is re-aimed so that
${REF_NM} nm falls on the same line over the lands. The lands keep their SF11 size; the light moves across them.

![deviation against wavelength](dispersion.png)

## Conventions chosen for the picture

- The plan-view angles above are exact. Vertically, each band is treated as reaching the whole depth of its land.
- Colour of a band at one azimuth uses equal weight per azimuth, so no land is starved of light.
- Some white is mixed into each key light, plus a faint skylight fill, so shadows and non-matching colours read.
- The cloud sea under the open fan takes the same band colours as its key light.
- Inside the glass the film draws the internal split far wider than it is (about 20×), and the refraction seen by
  the camera exaggerates dispersion 3×, so the split can be seen. Every angle outside the glass is true.
`;
fs.writeFileSync(path.join(out, 'dispersion.md'), md);

// ── light → music ──
const C = 299792458;
const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const notes = BANDS.map((b) => {
  const f = (C / (b.lo * 1e-9) + C / (b.hi * 1e-9)) / 2;
  const hz = f / 2 ** 40;
  const m = 69 + 12 * Math.log2(hz / 440), near = Math.round(m);
  const name = NOTE[((near % 12) + 12) % 12] + (Math.floor(near / 12) - 1);
  return { key: b.key, lo: b.lo, hi: b.hi, thz: f / 1e12, hz, name, et: 440 * 2 ** ((near - 69) / 12), cents: (m - near) * 100 };
});
const where = { red: '0.0 – 6.0 s', orange: '6.0 – 9.3 s', yellow: '9.3 – 12.0 s', green: '12.0 – 18.7 s', blue: '18.7 – 25.3 s', indigo: '25.3 – 29.3 s', violet: '29.3 – 33.3 s' };
const sound = { red: 'cello, warm low strings, soft frame drum', orange: 'acoustic guitar, accordion pad', yellow: 'marimba', green: 'wooden flute, birdsong, soft percussion', blue: 'harp, gentle waves', indigo: 'soft electric piano', violet: 'wordless choir' };
fs.writeFileSync(path.join(out, 'notes.md'), `# Notes: the colour of each key

Light is far too high to hear, but halving its frequency forty times brings it into the audible range:
f_sound = f_light / 2⁴⁰. For each band the centre frequency (the mean of its two edge frequencies) is
lowered this way and rounded to the nearest equal-tempered note (A4 = 440 Hz). That note is the root of the
key the music is in while the camera is over that land.

| band | λ (nm) | centre frequency | ÷ 2⁴⁰ | nearest note | that note | off by | heard | instruments |
|---|---|---|---|---|---|---|---|---|
${notes.map((n) => `| ${n.key} | ${n.lo}–${n.hi} | ${n.thz.toFixed(1)} THz | ${n.hz.toFixed(1)} Hz | **${n.name}** | ${n.et.toFixed(1)} Hz | ${n.cents >= 0 ? '+' : ''}${n.cents.toFixed(0)} cents | ${where[n.key]} | ${sound[n.key]} |`).join('\n')}

The piece therefore climbs: A♭ → A → B♭ → C → D → E♭ → F, one key per colour, at 90 bpm.
Each change goes through a shared or neighbouring chord. From 33.3 s it turns (D♭, E♭) while the camera rises,
inside the glass (37.0 s) every instrument plays one chord together, and as the lens leaves the far side
(38.7 s) it resolves home to A♭, the red key that opens the film, so the loop closes.
`);
fs.writeFileSync(path.join(out, 'data.json'), JSON.stringify({
  curve: Array.from({ length: 321 }, (_, k) => row(380 + k)).map((r) => [r.nm, r.dev, r.n, r.az]),
  edges: EDGE_NM.map((nm) => [nm, row(nm).dev]), bands, notes,
}, null, 1));
console.log(bands.map((b) => `${b.key} ${b.width.toFixed(3)}° ${b.w1.toFixed(1)}m@1km ${b.w5.toFixed(1)}m@5km`).join('\n'));
console.log(notes.map((n) => `${n.key} ${n.name} ${n.hz.toFixed(1)}`).join(', '));
