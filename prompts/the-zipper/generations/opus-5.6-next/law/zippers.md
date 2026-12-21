# The law of the zippers

Seven zippers, one program (`src/zip/`). Every one of them is a working zipper: two rows of teeth on two tapes, a slider with a wedge inside that forces them apart, and cloth that only comes free once the slider has passed.

## How a tooth works
- **Shape** ([how zippers work](https://en.wikipedia.org/wiki/Zipper), [Judson's and Sundback's patents](https://patents.google.com/patent/US1219881A/en)): each tooth has a nib on one face and a pocket on the other. The nib of one tooth sits in the pocket of the next tooth from the other tape. The tooth is one closed mesh with a bevelled edge (`src/zip/parts.js`), clamped around the bead of the tape.
- **Place:** teeth sit on both tapes at the same pitch, the second row shifted by half a pitch. On each tape a tooth follows the cloth as a rigid body: its position, its long axis and its normal are read from the solved tape.
- **Closed:** the tips reach past the centre line by `engagement`, so each tooth stands between two of the other side.
- **Opening:** inside the slider both tapes follow the two arms of a Y. The teeth leave each other sideways, one after the other. Nothing fades, shrinks or slides through.

## Dimensions
Every length is in metres of its own world. The sky, the desert, the city and so on are true sizes. One row can be compared with another by dividing by the pitch.

| | Sky | Reef | Dune | Street | Falls | Lake | Jacket |
|---|---|---|---|---|---|---|---|
| Teeth | brass | mother-of-pearl | bone | chrome with lamps | jade, gold, rubies | clear ice | brass |
| Sheet length | 3320 (1.9 km carry teeth) | 43 | 500 | 420 | 150 | 50 | .475 |
| Half width | 1500 | 7 | 56 | 34 | 40 | 8 | .088 |
| Number of teeth | 400 | 688 | 800 | 1166 | 230 | 276 | 262 |
| Tooth reach | 12 | .150 | 1.50 | .84 | 1.50 | .42 | .0052 |
| Tooth height | 8.5 | .115 | 1.15 | .62 | 1.25 | .34 | .0030 |
| Pitch on one tape | 9.6 | .125 | 1.25 | .72 | 1.30 | .36 | .0036 |
| Engagement | 5 | .064 | .64 | .36 | .62 | .18 | .0022 |
| Slider length | 112 | .86 | 9.5 | 5.2 | 9.5 | 2.6 | .019 |
| Half opening in the slider | 21 | .25 | 2.5 | 1.35 | 2.6 | .74 | .0042 |
| Pull | 118 | .62 | 8.5 | 4.6 | 7 | 2.4 | .030 |
| Thickness of the sheet | 5 | .05 | .42 | .34 | .38 | .15 | .0022 |
| Woven tape | 15 | .26 | 2.3 | 1.35 | 2.4, plaited palm | .46 | .0105 |
| Hem | 12 | .20 | 1.9 | 1.0 | 1.65 | .46 | .0062 |
| Stitch length | 4.4 | .05 | .55 | .34 | | | .0030 |

A real size 5 zipper, the usual one on jackets, has closed teeth about 5 mm wide ([sizes](https://en.wikipedia.org/wiki/Zipper)). The jacket's closed chain is 8.2 mm wide, between size 5 and size 10: a little coarse for a child, chosen so that single teeth can be seen.

## Speed of the slider
| | Sky | Reef | Dune | Street | Falls | Lake | Jacket |
|---|---|---|---|---|---|---|---|
| Top speed, m/s | 1348 | 9.0 | 107 | 63 | 39.7 | 9.2 | .70 |
| at film time, s | .26 | 10.36 | 15.44 | 23.05 | 24.71 | 33.45 | 36.06 |
| Typical speed, m/s | 542 | 5.4 | 74 | 46 | 32.9 | 9.0 | .44 |
| Teeth per second at top speed | 140 | 72 | 85 | 88 | 31 | 26 | 193 |

**Not real:** the sky slider drops about 1.7 km in 2.3 s and is for a moment nearly four times as fast as sound. A child pulls it, so it follows the mitten in the picture, not the laws of motion.

## Cloth
Every sheet is solved, not animated: a mass-spring cloth on the GPU (`src/zip/zip.js`), symplectic Euler, 60 steps per second times the sub-steps below. Springs to 12 neighbours carry stretch (`K`), shear (`Ksh`) and bending (`Kb`). Numbers are per step and relative to the mass of one particle. The result is stored 20 to 30 times per second and read back with Catmull-Rom curves in time and cubic B-splines in space, so any film time gives the same shape again. The sky starts from cloth that has already settled: before that change, closed teeth a kilometre below the picture overlapped by .05 pitch for .03 s.

| | Sky | Reef | Dune | Street | Falls | Lake | Jacket |
|---|---|---|---|---|---|---|---|
| Particles | 288 x 152 | 200 x 96 | 240 x 96 | 240 x 112 | 192 x 112 | 192 x 96 | 160 x 80 |
| Sub-steps | 16 | 16 | 16 | 16 | 16 | 16 | 40 |
| Gravity, m/s2 | 26 | 8.2 | 24 | none, see below | 9.8 | 9.8 | 9.8 |
| Stretch `K` | .12 | .12 | .12 | .16 | .12 | .13 | .13 |
| Shear `Ksh` | .035 | .05 | .05 | .05 | .05 | .05 | .045 |
| Bending `Kb` | .012 | .02 | .02 | .03 | .045 | .05 | .05 |
| Damping | .10 | .06 | .06 | .10 | .09 | .10 | .10 |
| Air or water drag | .012 | .045 | .03 | .012 | .035 | .045 | .03 |

The jacket also has `Kq` .045, the bending stiffness of its woven tape, over the five columns next to the teeth. Without it the weight of the fronts bent the tape through 90 degrees within three teeth, and teeth of the same tape touched.

**Directed, not physics:** gravity stands in for size (2.4 to 2.7 times the Earth's on the sky and the dune, otherwise cloth of that size would need half a minute to fall open); the freed edges of every sheet are drawn apart by a force of their own; and the street is rolled open along a given curve.

## No two teeth ever share space
`node tools/teeth.mjs --times 160` opens the film itself and tests it. It does not test a model of it.
1. It reads the pose of every tooth as it is really drawn, for 160 film times per zipper.
2. It builds a signed distance field from the real tooth mesh (72 x 40 x 52 cells, sign from the generalized winding number).
3. For every tooth near the slider, and every 37th elsewhere, it puts all vertices into the field of each neighbour within 2.2 pitches on both tapes. A negative distance is an overlap.

Smallest gap found, in tooth pitches (full list in [teeth_check.json](teeth_check.json)):

| | Sky | Reef | Dune | Street | Falls | Lake | Jacket |
|---|---|---|---|---|---|---|---|
| Between the two tapes | .048 | .047 | .102 | .082 | .049 | .067 | .013 |
| In metres | .46 | .0059 | .127 | .059 | .064 | .024 | .00005 |
| Pairs tested | 73,574 | 58,840 | 63,080 | 73,697 | 44,573 | 45,949 | 38,027 |
| Overlaps | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

The field is accurate to about .005 pitch (.008 on the dune), so even the smallest gap, in the jacket, is more than twice the error. Neighbours on the same tape come close only in the jacket (.11 pitch at the tightest bend).

The check earned its keep: it found closed teeth overlapping by .14 pitch on the dune, where the two halves were sheared along the winding crest, and by .26 pitch on the jacket's tape. Both were wrong in the film, and both are fixed.

## Stills of teeth parting
One per zipper: `teeth_sky.png`, `teeth_reef.png`, `teeth_dune.png`, `teeth_street.png`, `teeth_falls.png`, `teeth_lake.png`, `teeth_jacket.png` in this folder. They are rendered with the film's own shaders from a free camera beside the slider, without motion blur. The jacket's picture is from the first complete version (19 December); its teeth have not changed since, only the light.
