# The ladder

Five mechs, each **20× taller** than the one before, each piloted by the previous one.
Everything in the scene is built in the units of its own tier (floating origin), so a
bolt on the 10 m mech and a continent under the 1,600 km mech are both modelled at
sensible numbers. One "unit" is the tier's own metre-scale: capsule *k* is built with an
interior radius of 10 units and `SCALE = [–, 1, 20, 400, 8 000, 160 000]` metres per unit.

| tier | mech | height | × previous | its own cockpit (its head; it holds the previous tier) | livery |
|---|---|---|---|---|---|
| 0 | the pilot | **10 m** | – | none: *it* is the pilot | signal orange `#F67012`, teal `#00969C`, yellow trim |
| 1 | the hall-sitter | **200 m** | 20 | **20 m** across (capsule 1, radius 10 m) | cobalt blue `#164ECD`, yellow `#FAC00E`, white trim |
| 2 | the cathedral | **4 km** | 20 | **400 m** across (capsule 2) | jade green `#0C9E6C`, white, amber trim |
| 3 | the range | **80 km** | 20 | **8 km** across (capsule 3) | crimson `#BA102C`, gold `#FFBC36`, cream trim |
| 4 | the giant | **1 600 km** | 20 | **160 km** across (capsule 4) | pearl white `#EAE6E2`, violet `#763ED6`, gold multilayer insulation |

The mech in tier *k* sits in the cockpit that forms the head of tier *k+1*. The 1 600 km
giant's own cockpit holds the little 10 m mech: the loop (the one impossible thing; it is
shown, never explained). All five canopies face the same way, so from the smallest cradle
you look out through every nested canopy to daylight.

## Mass estimates

Mass is estimated as a hollow, welded steel-and-ceramic machine: effective density
≈ 1 500 kg/m³ over a solid fraction of ≈ 0.06 of the bounding height cubed, so
`M₀ ≈ 6×10⁴ kg` for the 10 m mech, then ×20³ = 8 000 per tier for geometric similarity,
times the stockiness factor squared (the broader the limbs, the more metal):

| tier | stockiness `st` | mass |
|---|---|---|
| 0 | 1.00 | ≈ 6.0 × 10⁴ kg (60 t) |
| 1 | 1.09 | ≈ 5.7 × 10⁸ kg (570 000 t) |
| 2 | 1.20 | ≈ 5.5 × 10¹² kg |
| 3 | 1.32 | ≈ 5.4 × 10¹⁶ kg |
| 4 | 1.50 | ≈ 5.5 × 10²⁰ kg: about 0.6 of the dwarf planet Ceres (9.4 × 10²⁰ kg), 0.01 % of Earth's 5.97 × 10²⁴ kg |

## Leg and joint proportions (square–cube)

Strength grows with cross-section (L²), weight with volume (L³), so a similar-looking
animal 20× bigger would carry 20× more stress per unit of bone; Galileo's argument in
*Two New Sciences*. To keep the stress constant, limb thickness would have to grow as
`L^{3/2}` relative to length, i.e. ×4.5 per 20× tier. The mechs therefore get stockier:

* the build parameter `st` widens every limb, foot, joint hub and torso by
  `[1.00, 1.09, 1.20, 1.32, 1.50]`;
* thigh thickness / length = `2 × 0.70 × st / 2.3` = **0.61, 0.66, 0.73, 0.80, 0.91**;
* shin thickness / length = `2 × 0.62 × st / 2.2` = **0.56, 0.61, 0.68, 0.74, 0.85**;
* feet are broader and flatter with each tier, and the stride (distance between
  supports) is shorter; elephant beside gazelle.

**This is an honest compromise, not a solution.** Real stress similarity would need
×4.5 per tier, so the 1 600 km mech's legs would be wider than they are long. And no real
material could build the big ones, whatever their shape:

* Steel (yield ≈ 400 MPa, density 7 850 kg/m³) can stand as a solid column at 1 g for at
  most `σ/(ρg)` ≈ **5 km**; the 4 km mech is already at 80 % of that with no safety margin
  and no hollow rooms, and the 80 km and 1 600 km mechs are 16× and 300× beyond it.
* Even a diamond column (compressive strength of order 10¹⁰–10¹¹ Pa, ρ = 3 500) tops out
  at some hundreds to a few thousand kilometres, with no room for cockpits, and diamond
  cannot be welded into sheet armour.
* Rock-like bodies larger than roughly 400 km across are pulled round by their own gravity
  (smaller moons stay potato-shaped): a 1 600 km humanoid built of any natural material
  would slump into a ball.

## Camera at each tier

Lens: **24 × 30 mm gate** (4:5), field of view `2·atan(15 mm / f)` vertically; focus
distance = distance to subject (on the iris at the start); circle of confusion 0.03 mm.
Depth of field is therefore computed from each machine's *true* size and distance: a
10 m mech filmed from 3 m is genuinely shallow (f/1.8), while the big machines are
filmed from a distance of many hundreds of metres to thousands of kilometres, deep inside
the hyperfocal distance (`H = f²/(N·c) + f` ≈ 3.3 m at 28 mm, f/8), so they are in
deep focus head to foot, exactly as a 4 km mech filmed from 6 km away should be.

| film time | tier on screen | camera distance | focal length | aperture | focus |
|---|---|---|---|---|---|
| 0.0–2.0 s | 10 m pilot's eye and head | 3.0 → 5.6 m | 55 → 33 mm | f/1.8 → f/3.5 | its iris (d + 0.16 m, easing to d) |
| 2.0–4.0 s | the pilot in its cradle, then the canopy | 5.6 → 13 m | 33 → 28 mm | f/3.5 → f/8 | the pilot |
| 4.0–11.0 s | 200 m mech and its hall | 13 → 262 m | 28–38–34 mm | f/8 | the mech |
| 11.0–17.0 s | 4 km mech, cathedral hall | 0.9 → 5.4 km | 40–24–28 mm | f/8 | the mech |
| 17.0–22.4 s | 80 km mech, cloud-roofed hall | 5.4 → 78 km | 34–29 mm | f/8 | the mech |
| 22.4–27.4 s | 1 600 km cockpit, storm weather | 78 → 560 km | 25–30 mm | f/8 | the 80 km mech |
| 27.4–31.4 s | the giant on its planet | 560 km → 3 750 km | 30–40 mm | f/8 | the giant |
| 31.4–37.6 s | dive back into the giant's head to the pilot's pod | 3 750 km → 8 m | 40 → 31 mm | f/8 → f/6.3 | the pod |
| 37.6–40.0 s | settle on the pilot's eye (= frame 0) | 8 → 3.0 m | 31 → 52 mm | f/6.3 → f/1.9 | its iris |

All distances are interpolated in log space with a monotone spline; the target follows a
"zoom spine" indexed by distance so framing stays smooth across seven orders of magnitude.
Yaw, pitch, focal length, aperture, lens shift and exposure are periodic splines so the
last frame meets the first.

Exposure: the cockpits are lit by a key sun (≈ 21° above the horizon) filtered through the
dichroic canopy, plus sky and floor bounce; the 1 600 km exterior is lit by the
unfiltered sun.

## Sources

* Galileo's square–cube argument: [Scientific American, "388 years ago Galileo worked out why human giants can't exist"](https://scientificamerican.com/article/388-years-ago-galileo-worked-out-why-human-giants-cant-exist-and-explained-a-law-of-nature); [Galileo's Discovery of Scaling Laws (arXiv physics/0110031)](https://arxiv.org/pdf/physics/0110031); [Square–cube law](https://en.wikipedia.org/wiki/Square%E2%80%93cube_law).
* Earth and Ceres figures: [NASA Earth fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html).
* Depth of field: hyperfocal distance `H = f²/(N·c) + f` (standard photographic optics).
