# The mirrors, the folding and the object chamber

All of this is in `kaleidoscope.html` (sources `src/kaleido.js` and `src/sim.js`). Units are millimetres.

## Geometry

| part | value |
|---|---|
| mirrors | two first-surface mirrors meeting along the tube axis (x = y = 0), 125 mm long |
| angle | 30 degrees, so 360 / 30 = 12 sectors: the original wedge and 11 reflections (6-fold rotation plus 6 mirror lines) |
| reflectance | 0.9 per bounce, applied as 0.9^k |
| eyepiece | on the mirror junction at z = 0, looking down -z |
| object chamber | clear cylinder, radius 15 mm, 125.4 to 134.4 mm from the eyepiece (9 mm deep), centre 9 mm below the junction |
| end | frosted window at 134.4 mm, lit from behind by daylight |
| third side | blackened, outside the mirrors' width |

## How the reflections are traced

Nothing is repeated in screen space. For every pixel (and every sub-sample):

1. Take the camera ray and extend it to the mirror end plane, z = -125. Call the hit point P. This is the
   "unfolded" ray: in the unfolded world the mirrors do not exist and the ray is straight.
2. Measure the polar angle of P around the mirror junction, continuous from the camera's own angle,
   relative to the first mirror: `au`.
3. `m = floor(au / W)` with W = 30 degrees. The reflection count is `k = |m|`.
4. Fold the angle back into the wedge: `af = au - mW` if m is even, `(m+1)W - au` if m is odd.
5. Apply the same isometry (a rotation, or a reflection followed by a rotation) to the ray direction.
6. Trace the folded ray into the object chamber and multiply the result by 0.9^k.

Reflection across a plane through the junction keeps distance from the junction and z, so the folded ray
is exactly the path real light takes after k bounces, including the point where it crosses the chamber.
That is why pieces overlapping a mirror line join their own image with no seam, why parallax inside the
sectors is correct, and why outer sectors (more bounces) are darker.

`M` on the live page changes W to 45 or 60 degrees (8 and 6 sectors), or swaps in three mirrors as an
equilateral triangle (inradius 5.6 mm). The triangle fold reflects P across whichever edge it lies
outside of, again and again, until it is inside, counting each reflection.

### Passing the mirrors (8.7 to 9.55 s)

A camera cannot fly through a mirror, so on the way into the object chamber the mirrors' far ends slide back
along the tube until they are behind the camera. The fold stays exact for the shortened mirrors at every
instant: the reflections shrink outwards and are gone before the camera leaves the wedge. The mirrors are back
at full length when the camera returns up the tube.

### What is added on top of the exact fold

- a slightly soft, darker line where the two mirrors meet and at each reflected junction (bevel scatter);
- dust specks, placed on the physical mirror planes and found by intersecting the ray with those planes;
- a warm brass surround where the folded ray misses the chamber.

All three are switched off for the symmetry proof.

## Symmetry proof

`symmetry.png` has three panels: the view with the camera exactly on the junction, the absolute difference
between the view and its mirror image multiplied by 20, and the reflection count of every pixel.

The tube is turned so one mirror is vertical on screen, which makes "mirror image" an exact flip of pixel
columns with no resampling. Each pixel is divided by 0.9^k first (the honest darkening). `symmetry.json`
holds the numbers; `tools/symmetry.mjs` reproduces them. The same check is run for 45 and 60 degrees.

### Results (1024 x 1024, differences in 8-bit levels after dividing out 0.9^k)

| image | wedge, degrees | flip | mean difference | pixels within 2/255 | largest |
|---|---|---|---|---|---|
| `symmetry.png` | 30 | left / right | 0.0021 | 99.9996 % | 103 |
| | | top / bottom | 0.0034 | 99.9989 % | 103 |
| `symmetry_t6.png` | 30 | left / right | 0.0019 | 99.9998 % | 6 |
| | | top / bottom | 0.0033 | 99.9990 % | 6 |
| `symmetry_45deg.png` | 45 | left / right | 0.0031 | 99.9983 % | 18 |
| | | top / bottom | 0.0028 | 99.9987 % | 18 |
| `symmetry_60deg.png` | 60 | left / right | 0.0021 | 99.9992 % | 45 |

The few larger differences are single pixels on hard silhouette edges, where the two sides round a
sub-pixel sample differently. At 30 degrees the frame holds pixels with 0 to 6 reflections, so the outermost
sectors are at 0.9^6 = 53 % of the direct view.

## The tumbling simulation

25 pieces: 8 living places (flat cut windows, radius 3.7), 8 cut coloured shards, 9 glass beads.
A position-based rigid-body solver in plain JavaScript, 600 substeps per second, recorded at 120 Hz, from
sim time -12 s to +33 s. It is seeded (seed 69) and deterministic: film time t maps to sim time t, and the
last 8 seconds map to t - 40, so the film loops without a jump.

| parameter | value |
|---|---|
| fluid | 85 wt% glycerol in water at 20 C: 1.222 g/cm3, 0.109 Pa.s |
| gravity | 9810 mm/s2, rotated into the tube frame by the tube's roll |
| drag | Stokes terminal velocity with the Schiller-Naumann finite-Reynolds correction, per piece |
| piece densities | 1.15 to 2.5 g/cm3 (most glass-like resins near the fluid's density, so they drift and roll) |
| cell | turns on its own bearing, 0.15 to 3.1 rad/s; the liquid turns with it |
| contacts | compound spheres per piece, friction 0.25 between pieces, 0.35 on the cylinder wall, 0.05 on the windows |
| orientation | the place windows are bottom-heavy, so they right themselves, with a weak couple that keeps the window towards the eye |

The pieces are oiled-cell kaleidoscope behaviour on purpose: in a dry cell they would fall in a fraction of
a second and the places could never be looked at.
