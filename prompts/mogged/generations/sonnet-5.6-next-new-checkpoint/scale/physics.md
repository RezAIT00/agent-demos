# Physics used, and where it is bent

## Spin gravity
A ring of radius r spinning at angular rate w gives g = w^2 r, so w = sqrt(g/r).

| Ring | r | rate for 1.00 g (9.81 m/s^2) | what the film shows |
|---|---|---|---|
| Hero ship | 99.4 m | w = 0.3141 rad/s = **3.00 rpm** (period 20.0 s) | exactly 2 revolutions in 40 s, so the ring is in the same place at frame 0 and frame 2400 |
| Dreadnought | 4,650 m | w = 0.04593 rad/s = **0.439 rpm** (period 137 s) | rings turn visibly slower, as they must |
| World-ship | 2,000,000 m (hull radius) | w = 0.002215 rad/s = 0.021 rpm (period 47 min) | not spun: its decks are lit by the ring-ships docked to it |

## Radiators (blackbody)
Radiator panels are drawn as carbon panels with sodium heat pipes, each emitting as a grey body: `T = 965 - 235 span^0.8` K from the root to the tip of a fin (965 K at the root, about 730 K at the tip), plus 0-34 K of panel-to-panel variation, +120 K along the heat pipes and -90 K in the seams between panels. A real blackbody at those temperatures is a dim red; the emission is drawn physically (Planck) and the exposure of the film is what lifts it to a visible glow.

Linear-sRGB colour of a blackbody (normalised to its brightest channel), from the CIE 1931 colour matching functions:

| T (K) | R | G | B |
|---|---|---|---|
| 700 | 1.00 | 0.000 | 0.00 |
| 800 | 1.00 | 0.011 | 0.00 |
| 900 | 1.00 | 0.029 | 0.00 |
| 1000 | 1.00 | 0.050 | 0.00 |
| 1200 | 1.00 | 0.095 | 0.00 |
| 1400 | 1.00 | 0.141 | 0.00 |

Dreadnought and world-ship radiators use the same law with the span scaled (46 m for the hero, 3,200 km for the world-ship's continents).

## Drives: propellant and emission colour
A thruster plume in vacuum glows with the line emission of its excited propellant. The colours are the strong lines of each element (NIST Atomic Spectra Database, strong-line tables) turned into light with the CIE 1931 colour matching functions (Wyman, Sloan and Shirley's analytic fit), then converted to linear sRGB and clipped to the sRGB gamut.

| Ship | Propellant | Lines (nm) | Linear sRGB drawn |
|---|---|---|---|
| Hero | hydrogen (Balmer) | 656.285, 486.136, 434.046, 410.17 | (1.00, 0.082, 0.878) magenta-pink |
| Dreadnought | argon (mostly Ar I, a little Ar II) | Ar I red-violet lines with Ar II blue | (0.42, 0.028, 1.00) violet |
| World-ship | sodium | 588.995, 589.592 (D lines) | (1.00, 0.258, 0.00) amber |
| Armada squadron | xenon | 441.48, 460.30, 462.43, 467.12, 473.42, 484.43, 529.22, 541.92 | (0.00, 0.306, 1.00) blue |
| Armada squadron | lithium | 670.79 | (1.00, 0.00, 0.045) deep red |
| Armada squadron | oxygen | [O I] 557.73 (green) with 630.03, 636.38 | (0.62, 1.00, 0.00) lime |
| Armada squadron | the six above | | each fleet has one colour |

Approximations to say plainly: a real Ar I plasma is red-violet and a real Ar II plasma is blue; the mix drawn is the Ar I colour with a small Ar II fraction. NIST arc intensities alone put xenon at a yellowish (0.89, 1.0, 0.42) because the table lists the strong infrared and green lines; real xenon ion thrusters glow blue because Xe II lines dominate, so the blue is built from the Xe II lines listed. Plume length is drawn to the drive power: the hero's ~1.5 km, the dreadnought's 52 km, the world-ship's 15,000 km ("longer than a planet" and about twice the width of Earth).

## Thrusters (reaction control)
- Attitude changes are made with paired puffs: one pair starts a roll, the opposite pair stops it, never a bank or a wing.
- Gas leaves the nozzle at 9-31 m/s (random per particle), in a cone of about 11 degrees half angle, travels in a straight line in vacuum with no drag, and the drawn size grows linearly with age (1.1 s life). A real cold-gas puff in sunlight would be far fainter: the brightness is exaggerated so a viewer can see it (disclosed).
- Thrust/coast: the main drive burns, then the ship coasts; the dreadnought flips end-for-end and burns the other way (time-compressed).
- No sound in space: the drives are heard only as soft low swells (a liberty taken for the music).

## Roundness
Bodies above a few hundred kilometres across are drawn round (self-gravity pulls rock to a sphere above ~400 km; the world-ship at 4,000 km is a sphere with its hull plating).

## Light
One star is the key light (a G-type star, 1,361 W/m^2 at the home distance), falling as the inverse square of the distance. Exposure is set once per scene like a camera would and is not tweaked per object. There is no haze or air perspective anywhere in vacuum; distance only reduces size.

## Honest exaggerations (listed in NOTES.md too)
Approach and docking are time-compressed; the dreadnought's flip and burn is shortened; the drives, point sources and plume brightness at cosmic scale are boosted (a 4,000 km ship cannot be seen from 1 ly, see scale/cosmos.md); the home nebula contracts and the cosmic backdrop glows as the camera leaves; the cosmic web in the universe sphere is magnified; during the dive the dreadnought and world-ship are placed close to the hero's line of sight so every tier shows.

## Sources
- NIST Atomic Spectra Database, strong-line tables: https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2.htm, argontable2, xenontable2, lithiumtable2, oxygentable2, sodiumtable2 (same folder)
- Wyman, Sloan, Shirley, "Simple Analytic Approximations to the CIE XYZ Color Matching Functions": https://research.nvidia.com/publication/2013-07_simple-analytic-approximations-cie-xyz-color-matching-functions
- Spin gravity, a = w^2 r: textbook mechanics (no source needed).
