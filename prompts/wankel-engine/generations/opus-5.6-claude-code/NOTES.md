# Single-rotor Wankel cutaway

`index.html` is the whole piece: one file, no libraries, no network, no image assets. `ignition.png` is a 3840 x 2160 still at 6.75 s.

**Controls:** Space pauses and resumes. While paused, right/up steps forward and left/down steps back, 1/30 s (3 degrees of shaft) per press; hold to scrub. Opening `index.html?t=6.75` starts paused at that second.

## What you are looking at
- The front cover is off. Intake is lower left, plugs on top, exhaust lower right; the rotor turns clockwise. Real engines are often mounted a quarter turn from this.
- 12 s = one rotor turn = three shaft turns = one full life of a pocket. Shaft speed is constant (15 rpm).
- The green strip on one rotor flank marks the pocket to follow. Its tracers are also brighter. No gas is ever green.
- Colour is gas state: cyan fresh, indigo compressed, yellow burning, orange to red expanding, brown spent.

| Followed pocket | Loop time | Shaft angle |
|---|---|---|
| intake opens | 0.13 s | 51 before top centre |
| intake closes | 4.60 s | 81 after bottom centre |
| leading / trailing spark | 6.52 / 6.67 s | 16 / 3 before top centre |
| exhaust first escapes | 8.80 s | 81 before bottom centre |
| exhaust closes | 1.17 s, next loop | 42 after top centre |

## How it works
- Canvas 2D. Every frame is computed from loop time alone, so the loop closes exactly and stepping backwards is exact.
- **Geometry (mm):** generating radius 105, eccentricity 15. The bore is the epitrochoid pushed out by the 2 mm seal nose radius, so each round nose touches it at every angle and the contact point rolls across the nose.
- **Rotor:** its flank is the largest shape the bore never cuts, less 0.7 mm clearance and a combustion recess. Computed compression ratio is 10.5.
- **Gears:** 34 fixed and 51 rotor teeth, involute, which gives the 3:1 shaft-to-rotor ratio. The fixed gear has the housing's colour because it belongs to it. The gold shaft and its off-centre lobe are one part; the dark line shows where the throw points.
- **Ports:** there are no valves. A port opens or closes when a seal crosses its edge, and flow depends on the uncovered width.
- **Gas:** 460 parcels per pocket. Their coordinates preserve area, so gas crowds and squeezes past the waist as the pocket deforms. A divergence-free stirring field keeps closed pockets moving. Pressure and temperature come from a simple single-zone model; it sets the exhaust burst.

## Checks (headless Brave, offline)
- Seal nose to bore: error under 1e-12 mm, 3 tips at 120 positions around the cycle.
- Smallest rotor-to-bore clearance: 0.70 mm.
- Gear outlines: no tooth point inside the other gear at 212 shaft positions.
- Gas in the sealed pocket moves about 49 mm/s relative to the rotor (average).
- Loop seam: the change across the seam (1.16) is within the range of ordinary neighbouring frames (1.05 to 1.49).
- Space, arrows, arrows ignored while playing, and resume all behave. No console errors, one request (the file itself).
- Playback at 2560 x 1600: 60 fps median. It dropped frames in some runs while other work was loading the Mac.
- Not tested: Safari, Firefox, phones.

## Known shortcuts
- Gas is an illustration driven by simple equations, not fluid dynamics. The colours are not measured temperatures.
- The burn and port speeds are tuned for legibility at 15 rpm.
- Both ports are in the outer wall, as on some racing engines, because that is easiest to read. Many road engines put the intake in the side cover. With wall ports, neighbouring pockets are briefly joined while a seal crosses a port, and fresh and spent gas overlap; both are shown.
- The main bearing inside the fixed gear is left out and the gear's bore enlarged so the lobe stays visible.
- Seals and springs are slightly enlarged. Springs do not flex. Leakage, oil and coolant flow are not shown.
- The spark plugs, bolts and coolant passages are plausible, not copied from a specific engine.
- Gold, bronze and green are teaching colours.
