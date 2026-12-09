# The sky: air, weather and the planet

Three different skies appear in the film, and all three are lit by the same sun
(21° above the local horizon at the giant, a warm white disc of 0.53° angular diameter):

1. the **8 km cockpit** of the 80 km mech (capsule 3, 400 m per unit): cumulus, a cloud base,
   a hazy floor, an 8 km-high canopy ceiling;
2. the **160 km cockpit** of the 1 600 km giant (capsule 4, 8 km per unit): a whole weather
   system under a ceiling that is already in space;
3. the **planet** the giant stands on: a 6 371 km Earth-sized world with its own atmosphere,
   clouds, night side, city lights and aurora.

Every number below is either a published figure (linked) or my own arithmetic from published
figures (marked *own calc*). Things I bent for the picture are listed under *Exaggerations*.

## 1. The atmosphere by altitude

Pressure and temperature follow the 1976 U.S. Standard Atmosphere (101 325 Pa and 288.15 K at
sea level; lapse rate 6.5 K/km to the 11 km tropopause, then isothermal 216.65 K, then
warming through the stratosphere to a 270.65 K stratopause at 47–51 km, then cooling through
the mesosphere to the ≈ 187 K mesopause). I evaluated the 7-layer formulas (*own calc*, geometric
altitude, geopotential correction included):

| altitude | T (K) | pressure (Pa) | % of sea level | what is there |
|---|---|---|---|---|
| 0 km | 288.15 | 101 325 | 100 % | the floor of the weather |
| 1 km | 281.65 | 89 876 | 88.7 % | cumulus base in a humid morning |
| 2 km | 275.15 | 79 501 | 78.5 % | WMO "low" cloud ceiling |
| 5 km | 255.68 | 54 048 | 53.3 % | half the air is below this height |
| 8 km | 236.22 | 35 652 | 35.2 % | the Rayleigh scale height (8 km): pressure ≈ 1/e of the surface |
| 10 km | 223.25 | 26 500 | 26.2 % | airliners, cirrus, temperate cumulonimbus tops |
| 11 km | 216.77 | 22 700 | 22.4 % | tropopause: the lid on weather |
| 15 km | 216.65 | 12 112 | 12.0 % | tropical cumulonimbus anvils |
| 20 km | 216.65 | 5 529 | 5.5 % | 94.5 % of the atmosphere is below; the sky is already dark blue-violet |
| 30 km | 226.51 | 1 197 | 1.2 % | ozone layer's centre ≈ 25 km; balloon altitude records |
| 40 km | 250.35 | 287 | 0.28 % | |
| 50 km | 270.65 | 80 | 0.08 % | stratopause, the warm top |
| 60 km | 247.02 | 22 | 0.02 % | mesosphere |
| 80 km | 198.64 | 1.05 | 0.001 % | NASA's alternative edge of space (80 km / 50 miles) |
| 86 km | 186.95 | 0.37 | 4×10⁻⁶ | mesopause: the coldest air on Earth, ≈ −125 °C (summer polar) |
| 100 km | ≈ 195 | ≈ 0.03 | 3×10⁻⁷ | the Kármán line, the FAI edge of space |

*The 80 and 100 km rows are the 1976 table's values; my formula stops at 86 km.*
Where the table and my layer formula can differ by a fraction of a percent (the 10 km row is
26 436 Pa in the official geopotential table), the shape is the same.

**Edge of space.** The FAI places space at the 100 km Kármán line; NASA and the US armed
forces count 80 km. Nothing physical happens at either line. The film's atmosphere shader
ends at 100 km, as the standard definition does. At 100 km a spacecraft must fly orbital
speed to be held up by its lift alone, and air is 3×10⁻⁷ of the sea-level pressure.

**The mesosphere** (≈ 50–85 km) is the layer where meteors burn (from about 80–120 km),
where the air is too thin for aircraft or balloons and too thick for satellites; at its top,
the summer polar mesopause is the coldest place on Earth (≈ −125 °C), cold enough for
ice crystals to grow into **noctilucent clouds** at 82–85 km, which glow after sunset when
the ground below is dark. They are not drawn in the film (the camera never passes there),
but the air-density falloff that makes them rare is the same one that dims the sky.

**The aurora** is drawn on the night side only: green (oxygen, 557.7 nm) at 100–200 km, red
(oxygen, 630 nm) from about 200 km up to ≈ 300–600 km in the render, with a violet
lower fringe near 100 km. The curtains lie in bands at 19°–27° colatitude (about 63°–71° latitude), where the real auroral oval is.

## 2. Why the sky has the colour it has

Air molecules scatter light by Rayleigh scattering, with a cross-section ∝ λ⁻⁴. Blue light
(450 nm) is scattered (650/450)⁴ ≈ **4.3×** more than red (650 nm). The film's sky shader
uses the Earth-like coefficient set from Hillaire's 2020 sky model:

| channel | β_Rayleigh at sea level (m⁻¹) | vertical optical depth τ = β·H (H = 8 km) | zenith transmittance |
|---|---|---|---|
| red | 5.802×10⁻⁶ | 0.046 | 0.955 |
| green | 13.558×10⁻⁶ | 0.108 | 0.897 |
| blue | 33.1×10⁻⁶ | 0.265 | 0.767 |

(plus Mie scattering from aerosols, β = 3.996×10⁻⁶ m⁻¹ scattering / 4.44×10⁻⁶ m⁻¹ extinction,
scale height 1.2 km; and ozone absorption, 0.650 / 1.881 / 0.085 ×10⁻⁶ m⁻¹, a tent profile
centred on 25 km, 30 km wide at the base, that gives the deep blue of twilight.)
I did not re-verify these digits against the paper's own table; as a first-principles
cross-check, the Rayleigh formula gives β ≈ 1.1×10⁻⁵ m⁻¹ and a vertical optical depth ≈ 0.10 at
550 nm (own calc; the published Bodhaine et al. calculation gives 0.1004 at 555 nm), which is
what the green channel's 0.108 reproduces.

* **A 21° sun** crosses ≈ 2.7 air masses (1/sin 21° = 2.79 plane-parallel): direct transmittance
  becomes red 0.88, green 0.75, blue 0.48 (*own calc*). The sunlight on the cloud tops is therefore a
  warm white, and the shadowed sides pick up blue sky light: this is what turns the cockpit clouds
  cream on top and slate-blue underneath.
* **The sky darkens with height**, because the scattering column above you shrinks with
  pressure: at 20 km only 5.5 % of the atmosphere is still above you (table above), so the
  zenith is a dark blue-violet; above 100 km the sky is black and the horizon is a thin blue limb.
* **The limb from space** is a skin ≈ 100 km thick (the shader's atmosphere top) over a 6 371 km
  planet, i.e. 1.5 % of the radius. At the 3 750 km camera distance of the film's farthest shot
  it is a thin, bright, lavender-blue rim that thickens and goes orange where the sun's light has to
  cross the thick air near the terminator.
* The haze in the cockpits uses the same density law with a **8.5 km scale height**
  (kT/mg = 8.4 km at 288 K: *own calc*).

## 3. Clouds, their heights and the 8 km cockpit

Clouds are classed by the WMO in three levels (temperate zone: high 5–13 km, middle 2–7 km,
low surface–2 km; tropical high clouds reach 6–18 km). Cumulonimbus tops are ≈ 10 km at high
latitudes to ≈ 20 km in the tropics.

**Cloud base from the lifting condensation level.** A rising parcel of air cools at the dry
adiabatic rate and starts condensing when it reaches its dew point; cloud base is
≈ 125 m × (T − T_dew) above the ground (Romps 2017's refinement of the textbook rule).

* In the **80 km mech's cockpit (capsule 3)** I fixed the floor air at 27 °C and a dew point of
  1 °C: 125 × 26 = **3 250 m** above the floor. In the shader `cloud3` the base is
  3 230 m with ±170 m of ragged variation, the cloud tops grow to ≈ 3 750–5 450 m (±900 m of cauliflower heads), and the
  canopy ceiling is 8 km above the floor, so the cumulus hangs under the roof with clear air
  above it, at the height a fair-weather summer cumulus would have. (This is a dry, hot hall.)
* In the **giant's cockpit (capsule 4)** the cloud layers follow the standard WMO levels:
  - a broken sea of cumulus from **1 km to ≈ 3.2 km** (low),
  - a thin altocumulus sheet at **4.9–6.1 km** (middle),
  - five **thunderstorms**: cumulonimbus whose tops climb to `11 + 7.5 × width` km, that is
    **15.5–20 km**, with anvils spreading near the tropopause where the temperature stops falling and
    the cloud cannot rise further (real range: ≈ 10 km at high latitudes to ≈ 20 km in the tropics),
  - rain shafts falling from storm bases to the cradle, and lightning inside the storm heads.
  The cockpit is 160 km across and 160 km tall, so everything above 20 km is empty air: its
  density at the ceiling is e^(−160/8.5) ≈ 7×10⁻⁹ of sea level, which is vacuum for all purposes.

**Why it matters for the scale story.** An 80 km mech's head is 8 km across: *smaller* than
a thunderstorm. A 1 600 km mech's head is 160 km across: a cumulonimbus (15–20 km tall, ≈ 10–20 km
wide) fits in it ten times over, and the Kármán line (100 km) would be hovering below its
ceiling. This is the first place in the film where the cockpit is bigger than the weather.

## 4. The planet the giant stands on

| quantity | value | source |
|---|---|---|
| mean radius | 6 371 km | NASA Earth fact sheet |
| mass | 5.9722 × 10²⁴ kg | NASA Earth fact sheet |
| surface gravity | 9.80665 m/s² | NASA Earth fact sheet |
| circumference | 40 030 km (2πR, *own calc*) | |
| the giant's height as a fraction of the radius | 1 600 / 6 371 = **25 %** (*own calc*) | |
| the giant's mass (estimate, `ladder.md`) | 5.5 × 10²⁰ kg = 0.009 % of Earth | own calc |
| horizon distance from the giant's eye | √(2Rh + h²) = **≈ 4 800 km** at h = 1 600 km (*own calc*) | |
| angle of horizon dip at the giant's head | arccos(R/(R+h)) = **36.9°** (*own calc*) | |

* The surface texture is procedural (no photographs): oceans ≈ 70 %, land masses with deserts
  (the western blob), forests, ice caps, a cyan shelf, city lights on the night side.
* A **cloud deck** is drawn as a thin shell at 8 km height with relief shading; storm cells with
  lightning (violet-white flashes) wheel around the giant's feet.
* The giant's **shadow on the planet.** With the sun 21° above the horizon at the giant, a shadow ray
  from the height *y* reaches the ground only if (R + y)·cos 21° ≤ R, i.e. **y ≤ 453 km**
  (*own calc*). The giant's head (1 600 km up) shoots its shadow into space past the horizon, and
  only its legs and hips shadow the land. A point 400 km up the leg throws its shadow ≈ 1 600 km along
  the ground. The shadow edge is a soft penumbra because the sun is a disc of 0.53°.
* The 100 km atmosphere inside the giant's shadow is rendered unlit too.

## 5. Exaggerations and liberties (all for the picture)

* Capsule clouds are placed for composition. Their heights follow real rules, but their spacing
  and count are chosen: the banks sit behind the seated mech and never on the camera side.
* Five thunderstorms in view at once, with tops of 15–20 km, is a crowded tropical day (tops
  at the high end of the real range) chosen for composition, and the storms are scaled to the
  160 km floor, so each looks like a mountain beside the cradle.
* In the 160 km cockpit, nothing keeps the air in: a canopy holding one atmosphere across 160 km
  would face ≈ π(80 km)² × 101 kPa ≈ 2×10¹⁵ N of force. No material could hold it
  (see `ladder.md`).
* The planet's weather only appears as a thin cloud shell at 8 km, not as full volumetric
  clouds, because the camera is thousands of kilometres away.
* The aurora's brightness is boosted far above reality so it reads from 3 000 km away (real
  auroras are faint glows); it is placed at its true heights (95–600 km) and latitude bands.
* The giant's gold multilayer-insulation foil and violet rib livery are paint choices.

## Sources

* U.S. Standard Atmosphere 1976: [Wikipedia summary](https://en.wikipedia.org/wiki/U.S._Standard_Atmosphere); [tables and layer formulas](https://aty.sdsu.edu/explain/thermal/std_atm.html); NOAA-S/T 76-1562.
* Kármán line: [Wikipedia](https://en.wikipedia.org/wiki/K%C3%A1rm%C3%A1n_line); [Space.com: where does space begin?](https://www.space.com/karman-line-where-does-space-begin)
* Cloud levels: [WMO Cloud Atlas, "Levels"](https://cloudatlas.wmo.int/en/some-useful-concepts-levels.html); cumulonimbus tops [USGS, "Clouds as seen from satellites"](https://water.usgs.gov/edu/gallery/clouds-satellite.html) and [Wikipedia: Cumulonimbus](https://en.wikipedia.org/wiki/Cumulonimbus).
* Cloud base: [Wikipedia: Lifting condensation level](https://en.wikipedia.org/wiki/Lifting_condensation_level); [Romps 2017, "Exact expression for the lifting condensation level"](https://escholarship.org/content/qt0d72911v/qt0d72911v.pdf).
* Noctilucent clouds and the mesopause: [Australian Antarctic Division, noctilucent clouds](https://www.antarctica.gov.au/about-antarctica/fact-files/atmosphere/noctilucent-clouds); [NERC MST radar facility](https://mst.nerc.ac.uk/nlcs_what-are-they.html); [Physics Today, "The improbable clouds at the edge of the atmosphere"](https://physicstoday.aip.org/features/the-improbable-clouds-at-the-edge-of-the-atmosphere).
* Aurora: [NOAA SWPC aurora tutorial](https://update-swpc.woc.noaa.gov/content/aurora-tutorial); [NASA Earth Observatory, "Auroras dancing in the night"](https://science.nasa.gov/earth/earth-observatory/auroras-dancing-in-the-night/); [WebExhibits, causes of colour: aurora](https://webexhibits.org/causesofcolor/4D.html) (green ≈ 100–300 km, red mostly above ≈ 200–300 km).
* Sky model: [Hillaire 2020, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique"](https://diglib.eg.org/handle/10.1111/cgf14050) (Earth-like Rayleigh, Mie and ozone coefficients, as used in the shader); [Bruneton & Neyret, evaluation of atmosphere models](https://arxiv.org/pdf/1612.04336); [Preetham et al. 1999](https://courses.cs.duke.edu/fall01/cps124/resources/p91-preetham.pdf) (λ⁻⁴).
* Rayleigh optical depth: Bodhaine, Wood, Dutton & Slusser 1999, ["On Rayleigh optical depth calculations"](https://reef.atmos.colostate.edu/~odell/at721/resources/rayleighOpticalDepth.pdf), J. Atmos. Oceanic Technol. 16(11); its implementation in [colour-science](https://colour.readthedocs.io/en/v0.3.8/colour.phenomenons.rayleigh.html).
* Planet figures: [NASA Earth fact sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html).
