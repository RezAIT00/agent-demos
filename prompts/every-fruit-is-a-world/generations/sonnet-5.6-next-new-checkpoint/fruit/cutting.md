# The cut: how the halves, the juice and the drop move

Everything in the kitchen runs on one clock, 32 times slower than life (`SLOWMO = 32`). Gravity is 9,810 mm/s² on the physical clock, which is 9.58 mm/s² on the film clock.

## The knife
A 200 mm chef's blade, 47 mm tall, 2.2 mm at the spine, with a bevel, a bolster, walnut scales and three brass rivets. Its path is keyframed; the downward speed of the edge while it is inside each fruit is listed below (from the film's knife track, physical clock; `node tools/knife.mjs`). The kiwi, seen close up, is cut gently; the later fruit at about 1 m/s. Between cuts the knife travels while the camera looks elsewhere, faster than a hand would carry it.

| fruit | edge inside it (film s) | mean speed | peak speed |
|---|---|---|---|
| kiwi | up to 2.45 | 0.34 m/s | 0.39 m/s |
| red dragonfruit | 8.32 – 11.20 | 0.88 m/s | 1.02 m/s |
| watermelon | 12.54 – 15.89 | 0.95 m/s | 1.00 m/s |
| blood orange | 18.60 – 20.98 | 0.80 m/s | 1.03 m/s |
| pomegranate | 23.00 – 26.20 | 0.85 m/s | 1.03 m/s |

## The halves
* While the blade is inside the fruit it wedges the halves apart: the opening angle rises as a power of time chosen so that it reaches the release angle already turning at the release speed (no kink).
* After release each half is a rigid body rolling on its own curved skin. The contact point, the height of the centre of mass and the moment of inertia about the contact are tabulated from the half's profile, and
  `theta'' = -g (dy_com / dtheta) / I(theta) - c(theta) theta'`
  is integrated with 50 µs steps on the physical clock (`rollSim`, `src/js/25_fruit.js`). `c` is a small rolling loss that grows near the rest angle so the half settles face up instead of rocking for seconds.
* The cut face and its world exist before they are revealed: they are pressed flat inside the closed fruit and stand up as the faces part.

## Juice
* **Ligaments** are tubes between points that were touching before the cut (face to face, or face to blade). Their radius follows volume conservation as they stretch, and beads grow on them at the Rayleigh–Plateau wavelength, about 9.01 radii (https://en.wikipedia.org/wiki/Plateau%E2%80%93Rayleigh_instability), until the thread breaks into those beads, which then fall.
* Surface tension of juice about 47–48 mN/m (https://pmc.ncbi.nlm.nih.gov/articles/PMC9504463/), density 1,050 kg/m³.
* **Spray** droplets are ballistic under the same gravity.
* **Honest simplification:** an inviscid thread of this size would break in a few milliseconds, a fraction of a film second. I let the threads live longer (as a pulpy, sugary juice does, but by more than I can justify from data) so they catch the sun on screen.

## The last drop
A 1.9 mm radius drop gathers on the edge over the kiwi's crater lake, falls 34 mm and strikes at 37.5 s, on the downbeat of the last bar. It oscillates in its second mode while falling (frequency from σ and ρ above), and on impact makes a crown, a Worthington jet that pinches off a droplet, and capillary-gravity rings across the lake.
