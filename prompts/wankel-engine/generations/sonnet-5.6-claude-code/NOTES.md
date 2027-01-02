# Wankel cutaway

`index.html` is the whole thing: one file, drawn in code on a canvas, no libraries, images or network.
`ignition.png` is a 3200×2000 still at loop time 6.15 s (both plugs fired, flame spreading).

## Brief (verbatim)
> Make a beautiful, mechanically convincing cutaway animation of a single-rotor Wankel engine. Someone who has never seen one should be able to follow one pocket of gas through intake, compression, ignition, expansion and exhaust without reading a word. Show all three chambers at once. Keep the camera still.
> Slow the action enough to see when each port opens and closes. The gases should keep moving inside a closed chamber. Pay particular attention to the seal at each tip, the eccentric shaft, and the moment exhaust first escapes. Make a seamless 12-second loop with no text over the engine. Space pauses and resumes. While paused, the arrow keys step through the motion.
> Build it from scratch in an empty folder. Work alone, with no follow-up questions. Draw everything in code. Do not use an existing engine demo, downloaded artwork or footage. Deliver a single self-contained index.html that opens offline in a browser, one still at ignition, and NOTES.md describing your implementation, checks and known shortcuts.

## Controls
- Space: pause / play
- Paused, ← →: step 0.05 s (Shift: 0.5 s)
- Paused, ↑ ↓: jump to the followed pocket's next / previous event
  (exhaust closes, intake closes, spark, exhaust opens, intake opens)
- `index.html?t=8.2` opens paused at that moment

## How to read the picture
- The pocket with the white outline is the one to follow; the white diamond is its rotor face.
- Gas colour: blue fresh, violet squeezed, white-yellow burning, orange expanding, brown-grey spent.
- Port lips and pipe walls light up while that port is connected to the followed pocket.
- Round magnifier: the exhaust port's first edge, where a tip seal uncovers the port.
- Right-hand dial: the 12 s cycle. Coloured quarters are the four strokes, inner arcs are when
  intake and exhaust are open, the centre disc is the followed pocket's size.

## Implementation
- **Motion.** Shaft turns 3 times and the rotor once per 12 s loop, at constant speed. Rotor centre
  circles at radius e; rotor turns at a third of shaft speed. R/e = 7.
- **Housing and seals.** Tip centres trace the two-lobed epitrochoid. The bore is that curve pushed
  outward by the seal's crown radius, so a rounded seal touches it at every angle and the contact
  point (white dot) walks across the crown.
- **Rotor.** Flank shape is the inner envelope of the bore seen from the rotor, computed at load, minus
  running clearance; corners trimmed for the seals; one combustion pocket per face sized for 9:1.
- **Gears.** Fixed 24-tooth gear inside a 36-tooth ring gear on the rotor (2:3), phased to mesh.
- **Ports** (peripheral), in eccentric-shaft degrees: exhaust opens 81° before bottom dead centre and
  closes 60° after top; intake opens 60° before top and closes 90° after bottom. Overlap 120°.
- **Spark.** Leading plug 15° before top dead centre, trailing plug at top dead centre.
- **Gas.** 270 seeded particles per chamber. Each is positioned by its share of the chamber's area, so
  the charge squeezes through the waist as the volume moves; swirl is added on top. Every position is
  a function of time only, which is why the loop and stepping are exact.

## Checks run (headless Brave, on the final file)
| Check | Result |
|---|---|
| Compression ratio (2D area) | 9.00 |
| Rotor outline points outside the bore, 90 shaft angles | 0 (smallest gap 0.064 units) |
| Seal centre to bore distance | 0.2800 at every sampled angle (crown radius 0.28) |
| Largest seal lean | 25.34° (theory asin(3e/R) = 25.38°) |
| Gear tooth outlines crossing, 240 poses | 0 |
| Port events | a tip sits exactly on the port edge at each listed time |
| Loop | t = 0 and t = 12 identical; step across the seam in line with other steps |
| 720 consecutive frames | no jumps (largest frame change 4.48, median 2.87) |
| Keys (real key events) | Space, ← →, Shift, ↑ ↓ behave as listed |
| Offline | only `index.html` requested; no console errors |
| Playback | 16.7 ms median and 90th percentile (60 fps), average 57 fps on a heavily loaded Mac |

Also looked at: full frames of every stroke, close-up strips of exhaust escape and ignition, the gear
mesh, and a 1280×720 window.

## Known shortcuts
- The gas is illustrative, not fluid simulation: even density, invented swirl, flame as a growing
  circle from each plug, hand-picked colours. The force arrow's size is a rough pressure estimate.
- All gas leaves each cycle; no leftover exhaust or blow-by is modelled.
- Peripheral ports were chosen because they are visible in a flat section. Mazda road engines use side
  intake ports (the RX-8 also side exhaust). Timing was picked to read clearly, not copied from an engine.
- The cutaway flattens several depths into one picture: side seals, gears, bearing and shaft lobe
  would not all lie in one real section plane.
- Gear teeth are simple trapezoids, not involute. They never overlap, but tooth contact is not modelled.
- Seal blades and springs do not move in their slots (the geometry is exact, so they need not).
- No counterweights, flywheel, oil system or coolant flow.
- The magnifier follows only the exhaust port's first edge.
- Not tested in Safari or Firefox, or watched in a visible browser window: motion was judged from
  frame sequences and measurements.

## Open
Delivered; no feedback from the owner yet.
