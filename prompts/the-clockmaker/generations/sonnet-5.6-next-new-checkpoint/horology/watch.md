# The watch: a Swiss lever movement at 28,800 vibrations per hour

The film begins and ends inside this movement (watch A in the tower, watch B inside the orrery). Everything below is what is drawn,
what the real counterpart is, and where the number comes from. Sizes are in millimetres of the real object (the scene is modelled at true scale).

## 1. Specification

| quantity | value in the film | real-world reference |
|---|---|---|
| Escapement | **Swiss lever** (detached lever): ruby pallets in a steel fork, ruby impulse jewel on the roller, guard pin, horns | The detached lever escapement is the escapement of almost every modern mechanical watch. How it works: [Firgelli, lever escapement](https://www.firgelliauto.com/en-nl/blogs/mechanisms/lever-escapement), [Horopedia, distribution organ](https://horopedia.org/distribution-organ/) |
| Beat rate | **28,800 vibrations per hour = 4 Hz = 8 beats per second** (a beat is one half swing) | The standard "high-beat" rate of contemporary Swiss movements; 21,600 and 28,800 vph are the common rates (see the lever escapement articles above, and [Watches by SJX on escapement geometry](https://watchesbysjx.com/2024/08/geometric-efficiency-escapements.html)) |
| Balance wheel | rim diameter **10.0 mm** (rim radius 5.00 mm), 18 timing screws on a 10.1 mm circle (3 heavy, 15 light), three gold spokes | Typical wristwatch balances are roughly 8 to 10.5 mm across |
| Amplitude | **280 degrees** each side of rest (the code uses 280 degrees) | A fully wound lever watch typically swings 270 to 310 degrees |
| Hairspring | **Breguet overcoil**, 12.6 turns, inner radius 0.78 mm, outer radius 3.05 mm, wire 0.042 x 0.124 mm, blued steel | Breguet's terminal curve raised above the plane of the spring gives concentric "breathing" development; the film draws the exact breathing law `r(s) = r0 (1 + (N/(N - theta) - 1) sin(pi s)^0.6)` on the live angle |
| Lift angle | **52 degrees** of balance rotation per impulse | Swiss lever lift (impulse) angles are in the 40 to 53 degree range ([US 8,529,122](https://patents.google.com/patent/US8529122) discusses lever geometry) |
| Fork | swings +/- 5 degrees between the banking pins, carrying an entry and an exit ruby pallet | Pallet fork travel is of the order of 10 degrees in total |
| Escape wheel | **20 teeth**, tip radius 2.23 mm, five curved arms, gold | Series Swiss levers usually have **15** teeth (one tooth per full vibration at 4 Hz gives 3.75 s per turn). The brief fixes 20, which gives 5 s per turn and a 12:1 step up to the 60 s fourth wheel, the same arrangement with a different count. |
| Train | escape pinion (8 leaves) / **fourth wheel 96** (60 s) / third pinion 10 / **third wheel 75** (450 s) / centre pinion 10 / **centre wheel 80** (1 h) / barrel pinion 12 / **barrel 90 teeth** (7.5 h) | Seconds on the fourth wheel, hour on the centre wheel, barrel about 7 to 8 hours per turn: the standard architecture. The exact table is `train.md`. |
| Barrel | 90-tooth barrel (13.5 mm pitch diameter) with 11.5 turns of visible mainspring through the open lid | A mainspring barrel turns once in about 7 to 8 hours and stores 40 to 70 hours of power |
| Jewels | ruby for the escapement (pallets, impulse jewel), the centre and escape bearings, the lower balance jewel and the staircase jewel rings; **synthetic emerald (beryl-green) and amethyst-violet stones** in the fourth-wheel and third-wheel bearings and in two of the three balance-cock bearings (a deliberate artistic departure: real watch jewels are ruby corundum, which comes in any colour as synthetic sapphire), with chatons and oil sinks (gold chatons held by blued screws, oil meniscus drawn as a dull amber drop in each sink) | Synthetic ruby (corundum), 0.2 mm bores, oil sinks 1.0 to 1.34 mm; corundum is sold in every colour, which is the excuse for the green and violet stones |
| Plate and bridges | main plate 31.6 mm diameter with perlage (overlapping pearls); bridges with Cotes de Geneve (Geneva stripes) and polished bevels (anglage). **Finished in a teal lacquer-like plating** instead of the classic rhodium (artistic choice: it gives the film a jewel-box colour palette; the surface treatment is still the haute horlogerie decoration, only the plating colour is invented) | The classic decoration of haute horlogerie, rhodium-coloured in real watches |
| Screws | heat-blued steel, polished heads with slotted flat tops | Blueing by heating steel to about 290 degrees C: [Engineering Toolbox, tempering colours](https://Engineeringtoolbox.Com/tempering-colors-steel-d_1530.html), [Cambridge, thin oxide film colours](https://www.phase-trans.msm.cam.ac.uk/2008/Oxide/Oxide.html), [Wikipedia, heat colouring of metals](https://en.wikipedia.org/wiki/Heat_coloring_of_metals) |

## 2. How the beat is built in the code

`src/kinematics.js` is the whole escapement as a function of time `tau` (watch seconds):

- balance angle `amp * cos(2 pi 4 tau + phase)`, amplitude 280 degrees, phase 12 degrees (chosen so that frame 2399 and frame 0 hold the balance exactly one frame apart: the film loops);
- the fork follows the balance through the impulse zone and **snaps** between the banking pins; the escape wheel advances one half pitch (9 degrees) each beat, with a small recoil on locking (the lock and the drop of a real lever);
- the lever is driven only while the balance is inside the lift zone (+/- 26 degrees of the 52 degree lift); outside it the fork rests against the banking pin.

The watch advances at the true rate while the film is in watch A or in the tower; the orrery in watch B takes over the balance at the twist (`rockAmplitude`) and returns it to the same 280 degree swing.

## 3. Colours and finishes (why it looks like metal)

Metals use measured normal-incidence reflectance (F0) values for gold, steel, rhodium and copper from [physicallybased.info](https://physicallybased.info/), with the Fresnel term fitted to colour by the multi-lobe CIE fit of Wyman, Sloan and Shirley (2013). Heat blue on screws and hairspring is the thin-film interference of a growing oxide layer, evaluated per pixel from the film thickness at each temperature (`filmLUT` in `src/optics.js` builds the colour table).

## 4. What the real thing would look like

A 31.6 mm movement with a 10 mm balance is the size of a large ladies' or a small men's calibre, and the 4 Hz beat is real: you can hear it as a 8-per-second ticking, which is what the soundtrack's tick track does for the whole forty seconds.
