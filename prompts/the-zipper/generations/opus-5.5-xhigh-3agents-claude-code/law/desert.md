# World 2: desert at sunset

## Place
Erg Chebbi, Merzouga, Morocco: a small sand sea (18 x 9 km) of reversing barchanoid ridges and star dunes. Its largest star dune, Lala Lallia, is about 100 m tall and 700 m wide ([Scientific Reports 2024, PMC10909956](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10909956/)).
The dune in the film is an invented one of that type: one long, sinuous crest about 24 m above the interdune floor at the crossing, higher ranges behind it.

## Dune shape
- Gentle windward side, steep slip face on the lee, sharp curving crest. Dry sand cannot stand steeper than its [angle of repose](https://en.wikipedia.org/wiki/Angle_of_repose), about 34 degrees; slip faces are modelled near that limit. Beyond the end of the zipper (z < -668 m) the crest swings out in an S, 17 m to each side, has one rounded shoulder and stays 8 to 15 m lower than its own curve would be.
- Two height maps baked on the GPU: a near one around the crest and a far one for the ranges.
- Wind ripples are baked separately and fade with distance. Their spacing (centimetres to about a decimetre) is set by eye from photographs, not taken from a measurement.

## Objects
| Object | Built as | Reference |
|---|---|---|
| Balloon | 2600 m3 class, envelope 17.4 m wide, 24 gores, basket 1.2 x 1.5 m, three crew | Real balloons of the neighbouring 77,000 cu ft (2180 m3) class: [57 ft (17.4 m) diameter, 18 gores](https://www.fireflyballoons.net/build/BLLNFF7.html). Parts as in the [FAA Balloon Flying Handbook](https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/FAA-H-8083-11.pdf) |
| Camels | [Dromedaries](https://en.wikipedia.org/wiki/Dromedary), hump top 2.15 m, pacing gait (both legs of one side together), five strings of 11, 13, 15, 9 and 12; riders in wide robes with a wound headcloth, every third animal carries loads | anatomy from photographs |
| Rope | 17 cm thick towing rope on a shallow sag | the thickness is a film choice, so that it reads |

## Zipper
| | |
|---|---|
| Material | sun-bleached bone: matt ivory (roughness .68), brown stains along the grain, dark drying cracks, sand lying on the upward faces, worn pale edges, rows of chisel marks, one corner broken off about every third or fourth tooth |
| Tooth | reach 1.5 m, height 1.15 m, pitch 1.25 m, engagement .64 m. Three blocks with flat faces and chamfers of 4 to 7 cm. Smallest gap between two teeth: .10 pitches (12.7 cm), `tools/teeth.mjs`, 120 film times |
| Slider | 9.5 m long, wedge 2.5 m, pull 8.5 m |
| Sheet | 500 m long, 2 x 56 m wide, .42 m thick, tape 2.3 m, hem 1.9 m |
| Cloth | 240 x 96 particles, gravity -24 m/s2, drag .03 per 1/60 s, and up to 46 m/s2 drawing each freed half sideways (strongest at the teeth, zero 34 m out) |
| Slider speed | keyed curve in `w2_desert.js`, peak about 100 m/s between 13 and 15.2 s |

**Not real:** gravity on the sheet is 2.4 times the Earth's and the hems are drawn apart by a force of their own, so that a cloth of this size falls open within the shot. The balloon is towed far faster than any wind carries one.

## Light
- Sun about 8.6 degrees above the horizon (direction -.66, .150, -.74), illuminance (15.5, 8.3, 3.7) in the film's pre-exposed units. The colour is chosen for a low sun, not computed from an atmosphere model.
- Sky: violet-rose gradient with baked cirrus.
- Through the opening: neon light of the city, (5.2, 1.15, 6.4).

**Shaded slip face.** At sunset it gets no sun. It is lit by the deep blue-violet sky opposite the sun, and near its foot by a little warm light thrown back from the sunlit flank beside it. Added by hand as two directions, (.10, .20, -.97) and (.94, .10, .32), because the engine's sky light has no direction fine enough to show the avalanche tongues.

## Spill
Sea water falls from the opening 150 m up at 9.81 m/s2 and breaks into ropes, drops and mist. Single drops approach a terminal speed of 14 m/s and more, above that of natural rain (about 9 m/s at most), because these are large clumps of water. The mist is lit by the violet evening sky, and by the sun where the sun reaches it.

## Blown sand
Between 11.5 and 14.9 s of the film a gust lifts sand off the crest near z = -425. The plume leaves the brink at 17 m/s, rises to about 13 m and thins out over 90 m downwind. It is a volume, lit by the sun with a strong forward glow and by the violet sky in the shade of the dune. **Not real:** sand grains mostly stay within a metre or two of the ground. A plume this high would be dust.
