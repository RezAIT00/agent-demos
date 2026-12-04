# EIGHT LINES TO EVERYTHING — treatment

One 60.000 s camera move, 1920×1080, 60 fps, 3,600 frames, perfect loop. Own WebGPU renderer, 32 jittered
sub-frames per frame (180° shutter), one physically based atmosphere, one point field, no libraries, no assets.

## The idea
Each Enter rewrites one law. Nothing is ever replaced: the light front that condenses the world, the clouds, the
sea, the Moon, the planet, the star's debris and the galaxy's stars are carried from beat to beat.

## Beats

| t (s) | line (Enter) | transformation | camera | light | sound | built how | physics driven |
|---|---|---|---|---|---|---|---|
| 0–1 | `let there = light` | black, cursor types | locked | none | key clicks over silence | SDF stroke lettering | none yet |
| 1–2 | (Enter 1) | cursor ignites into a star; spherical front condenses a dawn world; letters fall away | thrown backward by the front, pitches over | first sunrise, front shell | braam, sub drop, front whoosh | front radius r(t); every density/height × g(distance behind front) | `light` getter records ignition time and point |
| 2–5 | `sea.wind = 40` | dive through sea of cloud, peaks, into storm, out under the base | dive, bank between granite peaks | alpenglow, then dark storm lit by lightning | wind, thunder, rain, C-minor ostinato | volumetric clouds (3D noise + weather), emissive branching bolts that light the volume | — |
| 5–11 | (Enter 5) wind arrives | glassy sea builds to 25 m swells, spindrift, rain curtains, 2 waterspouts; a 60 m plunging breaker throws its lip over the camera and closes, peels, collapses behind and spits the camera out | skims the swells, is sealed in at about 6.2 s, runs down the closed tube to its eye, bursts out at about 8.6 s and looks back as it climbs, in one move | storm light with a golden break at the horizon that backlights the emerald wall | taiko + strings, swell roar, lip impacts, tube resonance, spit, climb wind | 3-cascade 256² FFT, JONSWAP (150 km fetch, amplitude ×1.8); CPU evaluates the same modes for camera height; breaker mesh built in compute on the same sea: one cross-section swept along the crest with the lip landing below sea level, torn curtain, spray clouds and droplets; closure measured by `tools/skymask.mjs` | U10 = `sea.wind` sets the JONSWAP peak and energy (Hs 16.4 m with the stated 1.8× amplitude; 0.69 m before the Enter) |
| 11–15 | `moon.distance = 18000` | Moon falls from 384,400 km; sea heaves into kilometres-high bulge; water pours off drowned peaks | pulls out of the storm, then descends toward the lifting horizon | low sun, blue dusk, hard crater shadows | organ, formant choir, sub drone bending up | baked crater cube maps, ray-marched relief shadows; tide displaces the same ocean | tide h = (Mm/Me)(R/d)³R: 0.36 m today → 3.5 km; Roche limit 18,365 km |
| 15–19 | | Moon stretches, cracks on glowing seams, tears into rubble that shears into a ring | forward flight between the drowned peaks as the arc climbs the sky | incandescent seams, ring shadow | crack, grinding stone, glass bells | 200k fragments + dust; Voronoi blocks ray-cast, erode into fragments; Kepler shear; annulus uses the same density | breaks only because `moon.distance` < Roche; tide fades as debris quadrupole smears out |
| 19–24 | `camera.speed = 11200` | launch straight up: cloud deck, black sky, aurora at 100 km, ring plane | launches off a low altostratus deck, climbs, turns onto the ring plane and skims it through tumbling rock | blue → black, 557.7 nm green / 630 nm red | Shepard–Risset rise, air thinning | RK4 trajectory from the typed speed; same atmosphere for every altitude | v0 = `camera.speed` (v∞ = 557 m/s) |
| 24–27 | | turn back: whole planet, storms, terminator, ring shadow, glint, sunrise limb | turns to the planet and swings 30° around it, cyclones sliding past | sun low over the ring plane, so the ring bands the day side | near silence, shimmer | analytic planet with the same cloud/terrain/ocean fields | — |
| 27–29.5 | `sun.mass *= 30` | star swells and burns blue-white; at 29.0 its surface and corona fall inward to a blinding pinpoint | swings out behind the planet to hold planet, ring and star in one frame | blackbody blue-white; the light on planet and rings fades about a stop as the core falls in, never to black | dread cluster, then an inward suck into the detonation | blackbody colour, limb darkening, granulation; infall streaks and shells | M = 30 M☉ > 8 ⇒ core collapse; L = M^3.5, R = M^0.8 |
| 29.5–35 | | detonation flash; incandescent shock shell with Rayleigh–Taylor fingers, blue-white front to deep red behind; it lights planet and rings, then strips the planet to a cracked lava world with a comet tail; nebula blooms | holds, then is jolted and pushed back as the shock arrives at 31.0 | one full-frame flash, exposure recovering over about half a second | biggest hit of the film, long hall, shock rumble | volumetric shell with fingers and glowing ejecta, tail volume + particles, domain-warped nebula (Hα, [O III], [S II], dust) | shock reaches 1 AU at 31 s (stated compression) |
| 35–41 | `time.scale = 1e15` | pull back: nebula → speck in a spiral arm; galaxy wheels; second galaxy collides; tails | long pull-back and orbit | warm bulges, blue knots, dust lanes | major-key choir theme | restricted N-body (Toomre & Toomre), 2^20 test particles, GPU bake with checkpoints; faint tilted galaxies fill the sky behind | 1 film s = 1e15 s = 31.7 Myr |
| 41–45 | `view.width = 1e26` | five orders of magnitude to the cosmic web; filaments become the program written in galaxies | exponential pull-back | violet and amber web | bell per written line | nested Zel'dovich webs; letters from the film's own stroke font | final frame width = `view.width` metres (10.6 billion ly) |
| 45–47 | `collapse()` | everything spirals into one point | locked | one point | reversed-choir suck | same points, spiral map | `collapse()` records the collapse time |
| 47–47.93 | | one point on black | | | true digital zero | | |
| 47.95–60 | `I'm Sonnet.` / `What should we make next?` | the point is the cursor; types, blinks, erases, returns to dead centre | locked | cursor only | key clicks, backspaces | same strings drive picture and clicks | typed, not executed |

## Time compression (stated factors)
* Moon debris shear: ramps from 0 to 20,000× over 15.6–17.0 s (214,000 s of orbit by 27 s), shown in the frame
  co-rotating with the Moon's mean motion.
* Ascent: flight seconds per film second follow a stated clock: about 1× at lift-off, 7× through the cloud deck and
  the aurora, up to about 2,300× on the way to the ring, 80× while looking back. Where the camera is at each flight
  time is not written anywhere: it comes out of integrating the typed speed.
* Supernova: the shock covers 1 AU between 29.5 and 31.0 s (about 10,000× at 10,000 km/s).
* Galaxies: exactly `time.scale` (31.7 Myr per film second), eased in over 0.7 s.

## The loop
The cursor is a pure function of t mod 60; the blink period divides 60 s; audio is silent for the first 0.1 s and after the
last backspace; `renderAt(60)` is `renderAt(0)` by construction.

## Honest stretches (recorded again in NOTES.md)
* The tidal bulge's height is the computed equilibrium tide; its horizontal shape is compressed from a planet-wide
  swell to a dome about ten kilometres across so that one viewpoint can read it.
* Low cloud is cleared in a disc around the camera while the Moon falls, so that the Moon and the water are not hidden.
* The sun is placed, not integrated: it moves between art-directed directions (golden dawn, storm, low raking light
  for the Moon, and low over the ring plane for the orbital shot).
* The surface scenes, the ascent and the deep-space scenes each use one camera model; hand-overs are blended in
  position and orientation with no cut.
* The storm sea is raised to the brief's 25 m waves: about 1.8× the height a 150 km fetch would give at 40 m/s.
* The camera turns a little into the oncoming waves during the first pass so that their faces are visible.
* A golden break in the storm is placed behind the breaking wave to backlight it, and the exposure is lifted during
  the wave and the climb-out.
* Climbing out, sky light from its own side is added to the nearest sea stack so that the overcast does not turn it
  into a flat black shape.
* The reflection map of the sky is filtered by about 1.5° in angle (it stands for ripples too small to resolve).

