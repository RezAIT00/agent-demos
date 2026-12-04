# Eight Lines to Everything

A 60.000 s, 1920×1080, 60 fps, 3,600-frame film that loops, made by a WebGPU renderer, a physics bake and a score
synthesiser written for it. No libraries, no image, audio, video, font or model files, no network.

This is the third cut. The second reworked the breaking wave and the supernova (see "The second cut"). The viewer
kept the supernova and rejected the wave: it only half closed, ended in a hard edge and looked painted. The third
cut rebuilds 5.00–11.18 s as a fully closed barrel (see "The third cut"). Nothing else changed.

## Files
| file | what it is |
|---|---|
| `index.html` | the whole film as one page: live preview when opened, `window.renderAt(t)` and `window.DURATION` for capture |
| `sonnet_creates.mp4` | master: H.264 High, yuv420p, crf 16, AAC 320k setting at 48 kHz, faststart, 3,600 frames, 303.9 MB |
| `sonnet_creates_x.mp4` | the same cut for X, two-pass, 57.5 MB |
| `soundtrack.wav` | 48 kHz 24-bit stereo, 60.000 s |
| `contact_sheet.png` | 2 frames per second of the whole cut |
| `thumbnail.png` | frame 1815 (t = 30.25 s), the planet, its rings and the shock front |
| `TREATMENT.md` | the plan, beat by beat |
| `src/`, `tools/` | sources, and the tools that build, render, audit and encode |
| `work/final/` | the lossless render the MP4s were encoded from (2.7 GB, safe to delete) |
| `work/v1/` | the first cut: sources, MP4s, soundtrack, sheets and the replaced render blocks |
| `work/before_*.png`, `work/after_*.png` | 4 fps strips of the two passages reworked in the second cut, first against second |
| `work/v2/` | the second cut: sources, MP4s, soundtrack, sheets and the replaced render blocks |
| `work/before_barrel_6fps.png`, `work/after_barrel_6fps.png` | 5.75–9.75 s at 6 fps, second cut and this one |
| `work/after_barrel_8fps_6-9s.png`, `work/after_barrel_still_7.5s.png` | this cut: 6–9 s at 8 fps, and the frame at 7.5 s |
| `work/skymask/`, `work/barrel_skymask.png` | the closure measurement: numbers per frame and mask images |

Rebuild: `node tools/build.mjs`, `node tools/audio.mjs`, `node tools/render.mjs final 32` (skips segments that
already exist), then `node tools/encode.mjs final master`, `... final x`, `... final sheet`. On this PC every heavy
step is run through `node tools/heavy.mjs <owner> -- <command>`, which lets only one of them run at a time.

## Time
* First cut: 2026-12-03 15:21:49 to 21:47 CST (6 h 25 min), including two blue screens of this PC (18:10 and 19:27)
  while two film jobs rendered at once, and about an hour and a half stopped after the second.
* Second cut: about 21:50 to 23:45 CST, with three helpers. One heavy job at a time on the machine; no crash.
* Third cut: about 02:20 to 03:50 CST on 2026-12-04, no helpers. One heavy job at a time; no crash. Frames 300–899
  at 0.25–0.27 s per frame; master encode 142 s, X version 101 s.
* Rendering in the revision: frames 300–899 at 0.25–0.28 s per frame, frames 1500–2099 at 0.29–0.38 s per frame
  (32 sub-frames). Encoding: master 139 s, X version 101 s.
* GPU memory added by the film: 1.28 GB at peak (budget 6 GB), unchanged in the third cut.

## The third cut: a closed barrel
Only frames 300–671 (5.00–11.18 s) differ from the second cut; every other frame is identical. The soundtrack is the
same file.

**Geometry.** One cross-section (trough, face, crest, thick lip, and the lip landing 8.5 m below sea level ahead of
the face) is swept along the crest; the throw runs from nothing to landed over 32 m and peels along it. The lip is
structurally in the water everywhere behind the throw, so the tube is closed by its shape and not by framing. The
curtain carries its own falling swells and its landing line wanders. Far back the tube has fallen in on itself into
a mound of whitewater that runs down into the swell, and after the camera is out that collapse rushes toward the
mouth. This is the swept mesh the viewer's note suggested, drawn as a rasterised mesh, not raymarched.

**Water.** Textures and ripples are mapped in metres along the flow and along the crest, so nothing is stretched where
the sheet turns over (the second cut's brush strokes came from that stretch). Reflection follows Fresnel, with the
inside of the tube reflecting the tube and its eye; the thin lip and curtain pass light and are torn open in places;
lace foam follows the flow; FFT ripples ride the surface. The shutter is shortened to 44 % of its length inside the
tube so the face does not smear into stripes.

**Action.** The camera is sealed in from about 6.22 s, runs down the tube toward the eye, and bursts out at about
8.5–8.7 s through a blast of spit. From 9.0 s it looks back at the curl from outside and climbs into the cloud.

**Proof of closure** (`node tools/skymask.mjs 405 495 work/skymask`). For each frame the water alone is drawn with the
film's own camera and geometry, with the holes torn in the lip filled, and rays that leave the scene are counted.
Over all 91 frames from 6.75 to 8.25 s:

| measure | result |
|---|---|
| sky outside the one eye | at most 1 pixel of 2,073,600 (2 frames); 0.000 % |
| sky outside the ellipse fitted to the opening, grown 8 % | 0 pixels |
| how elliptical the opening is (overlap with the fitted ellipse) | 0.866 to 0.894 |
| size of the eye's sky | 2.3 % to 7.7 % of the frame |
| sky seen through the torn lip and curtain, as the film draws them | at most 0.91 % of the frame |
| six 90° views from the camera: up, left, right, down | 0.000 % sky |
| the way in, behind | 0.000 % sky: the fallen tube fills it |

The same measure through the entry: sky beside the camera is gone from 6.25 s, and from 6.20 s nothing but the eye
shows ahead. Spray is not drawn in the measurement.

**Faults found and fixed in this cut:** the spit first whited out the frame; the far end of the tube was a flat
cut-off seen from outside; a cliff turned from warm to dark within six frames at 9.25 s (its ridge shadow is now
cross-faded between the two sun directions, as the cloud shadows already were); thin spray clouds made grain; the
tube first closed at 5.93 s, ahead of the lip's sound, so the wave now stands up more slowly.

## The second cut
**Who did what.** The lead (collapse, camera, integration, rendering, encoding, checks) and three helpers, each a
separate session of the same model that first answered the routing probe with `15`: one for the wave, one for the
explosion's picture, one for the sound. Each edited only its own files.

**What changed in the picture.** Frames 300–672 (5.00–11.20 s) and 1524–1979 (25.40–32.98 s). Every other frame was
byte-identical to the first cut, compared block by block. The change starts at 25.4 s, not 27, because the camera
has to swing earlier for the star to be in the frame when the Enter comes.

**Breaking wave (5–11 s).** A four-swell breaker with an open barrel, a golden break behind it, spray and a camera
ride. Replaced in the third cut.

**Collapse and supernova (27–33 s)**
* The star is on screen from the Enter: it flares, swells and burns blue-white.
* 29.00–29.50: its surface and corona fall inward, it shrinks to a blinding pinpoint, and its light on planet and
  rings fades by about a stop. The frame never goes black.
* 29.50: one full-frame flash carried by exposure, bloom and veiling glare, recovering over about half a second;
  the planet's day side and the rings blaze under it.
* A sharp incandescent shell with Rayleigh–Taylor fingers, blue-white front to deep red behind, covers more of the
  screen than the star ever did by 29.55 and reaches the planet at 31.0, where the camera is jolted back.

**Sound.** New wave sound at 5–11 s (swells, crest roar, lip impacts, tube resonance, spit, climb wind). The hush
before the detonation is gone: an inward suck runs 29.0–29.455, then the hit lands on 29.500.

**Faults found in the second cut's material and fixed before it was delivered**
| time (s) | fault | cause | fix |
|---|---|---|---|
| 9.18 | the sea stack and a waterspout flashed warm for one frame | the sun swinging back swept cloud shadows kilometres per frame | the two shadow maps at rest are blended instead |
| 9.25–9.75 | the sea stack was a flat black cut-out | overcast shadow with almost no fill | sky light from its own side, only during the climb-out |
| 29.3–29.5 | the lens spikes of the pinpoint were hard lines across the frame | one glare carried both the core and the spikes | the core has its own short-spiked glare |

## Shot list
| time (s) | what happens |
|---|---|
| 0.00–1.00 | black; the cursor types `let there = light`, kept centred |
| 1.00 | Enter: the letters fall away, the cursor ignites into a star, a sphere of light races out and through the camera |
| 1.2–2.5 | the world condenses behind the front: dawn sea of cloud, granite peaks, glinting ocean, low pale Moon |
| 2.5–4.3 | dive into the storm; branching lightning lights the cloud from inside |
| 4.3–5.0 | out under the base, over a calm black-and-gold sea |
| 5.00 | Enter: the wind arrives; swells, spindrift, rain curtains, two waterspouts, a golden break in the storm |
| 5.4–6.2 | a 60 m wave stands up ahead and throws its lip over the camera |
| 6.2–8.5 | inside the closed barrel, running toward the eye |
| 8.5–9.0 | out through the eye in a burst of spit |
| 9.0–9.9 | looking back at the curl closing, beside a sea stack; climbing |
| 9.9–11.0 | up through the cloud deck into clear air among the peaks |
| 11.00 | Enter: the Moon falls; the sea heaves up toward it |
| 15.00 | Roche limit: the Moon stretches, cracks on glowing seams, tears apart |
| 15.6–19.0 | rubble shears into an arc, then a ring system across the sky |
| 19.00 | Enter: launch through a cloud deck into black sky; the stars come out |
| 20.0–21.9 | aurora curtains |
| 21.9–24.6 | rock and ice stream in out of the distance, tumble past in near misses, and fall away behind |
| 24.0–27.0 | look back at the whole planet, then swing behind it until the star comes into the frame |
| 27.00 | Enter: the star takes on 30 times its mass, flares, swells and burns blue-white |
| 29.00–29.50 | core collapse in sight: the surface and corona fall in to a blinding pinpoint |
| 29.50 | supernova: flash, then the shock shell racing out; planet and rings lit by it |
| 31.0 | the shell reaches the planet; the camera is jolted back |
| 31.0–33.0 | atmosphere and ocean stripped into a comet tail over a cracked lava world; rings scattered |
| 33.0–35.0 | out through the nebula until it is one compact remnant |
| 35.00 | Enter: time runs; the nebula becomes a speck in a spiral arm |
| 36.3–41.0 | the galaxy wheels, a second one sweeps in, they collide; tails and starbursts |
| 41.00 | Enter: the galaxies become one point among thousands, then millions |
| 43.0–44.6 | galaxies are pulled into the program, line by line; `collapse()` assembles too |
| 45.00 | Enter: everything spirals into one point |
| 47.00–47.93 | one point on black in digital silence |
| 47.95–60.00 | the point is the cursor; it types two lines, blinks, erases them (56.4–58.4), returns to centre (58.5–59.0) |

## The code that was typed, and when
| typed (s) | Enter (s) | line |
|---|---|---|
| 0.10–0.85 | 1.00 | `let there = light` |
| 3.40–3.85 | 5.00 | `sea.wind = 40` |
| 8.60–9.70, edited 9.95–10.75 | 11.00 | `moon.distance = 384400` → select `384400` → `moon.distance = 18000` |
| 16.90–17.80 | 19.00 | `camera.speed = 11200` |
| 25.10–25.75 | 27.00 | `sun.mass *= 30` |
| 33.20–34.00 | 35.00 | `time.scale = 1e15` |
| 39.30–40.10 | 41.00 | `view.width = 1e26` |
| 43.70–44.15 | 45.00 | `collapse()` |
| 49.00–51.90 | not executed | `I'm Sonnet.` / `What should we make next?` |

The lines live in `PROGRAM` (`src/01_program.js`). At each Enter they run with
`new Function('world', 'with (world) { … }')` on a fresh world; `light` is a getter that records the ignition. The
picture reads values only through `useValue(t, name)`, and `assertProgram(t)` re-executes the program after every
frame and throws if it did not run or if a used value differs.

## What each typed value drove, and the numbers it produced
| value | drives | numbers |
|---|---|---|
| `light` | moment and place of ignition | t = 1.00 s, at the cursor |
| `sea.wind = 40` | JONSWAP spectrum of the FFT sea | peak 0.555 rad/s (11.3 s waves); significant wave height 16.4 m with the stated 1.8× amplitude (0.69 m at the default 3 m/s) |
| `moon.distance = 18000` | final distance, breakup, tide | fluid Roche limit computed 18,365 km (densities 5514 and 3344 kg/m³); 18,000 is inside it, so it breaks; equilibrium tide 3,475 m against 0.357 m today (9,739×) |
| `camera.speed = 11200` | RK4 climb | flight-path angle 59.4° (solved so the climb crosses the ring at the ring's radius); altitude 2.3 km at 19.0 s, 97 km at 20.9, 800 km at 22.05, 13,500 km at 27.0 |
| `sun.mass *= 30` | star size, colour, fate | 30 M☉; L ≈ 147,885 L☉; R ≈ 15.2 R☉; T ≈ 29,000 K; above 8 M☉, so the core collapses |
| `time.scale = 1e15` | galaxy rotation and collision | 31.7 Myr per film second; pericentre 9.5 kpc at 92 Myr, about 38.3 s on screen |
| `view.width = 1e26` | final frame width | 1e26 m ≈ 10.6 billion light years; the frame is exactly that wide from 43.1 s |
| `collapse()` | the spiral into one point | t = 45.00 s |

Editing a line changes the film's inputs: in a test, `sun.mass *= 5` executed to 5 M☉ with no core collapse, and a
forged picture value made `assertProgram` throw (`picture used sunMass=31 at t=30, program produced 30`).

## How it is built
**Renderer.** WGSL and JavaScript on WebGPU. Each output frame is 32 sub-frames across a 180° shutter, with jittered
pixel position and time (motion blur, anti-aliasing, stochastic transparency, converged volumetrics), accumulated in
linear light, then bloom, veiling glare, an exposure curve and a tone map. One atmosphere (Rayleigh, Mie, ozone;
256×64 transmittance and 32×32 multiple-scattering tables) serves every altitude.

**Light front.** A sphere of radius r(t) from the ignition point; heights and densities are multiplied by a smooth
function of the distance behind it.

**Clouds.** Raymarched 3D noise under a cube-mapped weather field, powder and multiple-scattering approximations,
cloud shadows on the sea; lightning is emissive branching geometry that also lights the cloud as point sources. The
same fields are seen from inside, below, above and from orbit.

**Sea.** Three 256² FFT cascades (1900, 233, 29 m) evaluated analytically at time t, Jacobian foam, spray,
spindrift, rain; a CPU copy of the strongest modes keeps the camera above the water. Waterspouts are translucent
twisting sheets with spray at the foot. The sea reflects a 256×128 map of the sky and clouds, filtered by angle.

**Breaker.** A mesh of 760 cross-sections built by compute on the same sea each sub-frame: a profile table over the
lip's progress (steep wave to closed barrel), the FFT displacement and swells laid on it, its own normals, light
path and sheet thickness for translucency, surface-mapped lace foam and ripples, spray puffs and splatted
droplets. `tools/skymask.mjs` measures its closure.

**Terrain.** Baked granite height field with strata, joints and gullies.

**Moon and breakup.** Crater cube maps (several size classes, maria, rays), ray-marched relief shadows. 28 Voronoi
blocks split along glowing seams and erode into 200,000 instanced rocks and 600,000 dust grains whose positions are
Keplerian shear (inner orbits run ahead). Far away the ring is an annulus with ring shadow built from the same density.

**Climb and orbit.** Two-body RK4 trajectory from the typed speed; flight time per film second follows a stated clock.
Aurora are curtains of emission along field lines, green (557.7 nm) low, red (630 nm) high. The planet uses the same
ocean, cloud and terrain fields.

**Star and supernova.** Blackbody colour, limb darkening and granulation; infall streaks and collapsing shells; a
volumetric shock shell with Rayleigh–Taylor fingers and glowing ejecta that also lights the planet and rings; a
blinded-lens veil and auto-exposure for the flash; the stripped atmosphere as a wind-driven tail; the nebula is
raymarched emission and absorption from domain-warped noise (Hα red, [O III] teal, [S II] gold, dust).

**Galaxies.** Restricted N-body in the manner of Toomre and Toomre: two softened cores (14 and 9 ×10¹⁰ M☉) on a
near-parabolic orbit, 2²⁰ = 1,048,576 test particles integrated on the GPU at page load (540 steps of 0.8 Myr, with
checkpoints every 30 steps so any frame can be reproduced). Dust, gas and unresolved light come from a 192×96×192
grid scattered from the particles. The tails are the physics, not drawn.

**Cosmic web and the program.** Zel'dovich displacement of a seeded Gaussian field, 2²⁰ points at five nested sizes,
each four times the last. 150,000 galaxies are pulled onto the strokes of the film's own letterforms, depth-tested,
while the web behind the words is dimmed.

**Lettering.** My own stroke alphabet, baked to an SDF atlas at load.

**Score.** 120 BPM, synthesised in JavaScript from oscillators, noise and filters, with three feedback-delay-network
reverbs (`src/30_audio.js`): key clicks from the same strings the picture types; braam, sub drop and front whoosh;
thunder timed to each bolt, rain, wind, C-minor ostinato; taiko and strings, the wave; organ and formant choir with a
rising sub drone; crack, grinding stone and bells; a Shepard–Risset glissando and thinning air; dread cluster, the
inward suck and the supernova hit; an E-flat major theme; a bell for each written line; a reversed choir into the
point; silence; keys. The music stops at 46.965 s, 35 ms before the written beat, so that AAC cannot smear it into the
silent window. Mastered with a BS.1770 loudness measurement and a 4× oversampled true-peak limiter at −1.9 dBTP.

## Time compression and art direction (stated)
* Moon debris: orbital shear compressed up to 20,000× (ramp 15.6–17.0 s; 214,000 s of orbit by 27 s).
* Climb: about 1× at lift-off, 7× through clouds and aurora, up to about 2,300× to the ring, 80× looking back.
* Supernova: 1 AU of shock in 1.5 s, with a fast Sedov-like start. The front does not cross the screen at a
  physical rate.
* The flash and the exposure's response to it are art-directed.
* The breaker is art-directed geometry on the FFT sea, not a fluid simulation: its section, throw, peel, collapse and
  spit are keyed. Its speed along the crest is set to the camera's ride.
* The shutter is shortened to 44 % of normal between about 6.2 and 9.2 s, easing in and out from 5.6 to 9.9 s.
* Moon's fall: an art-directed curve from 384,400 km to the Roche limit at 15.00 s, then to 18,000 km.
* The tide's height is computed; its shape is squeezed into a dome about 10 km wide so one viewpoint can read it.
* Low cloud is cleared around the camera while the Moon falls.
* The sun is placed by hand (dawn, storm, raking light, low over the ring plane), not integrated. From 5.0 to 9.75 s
  it is moved into a golden break behind the breaking wave to backlight it.
* Exposure is a hand-set curve over time, lifted for the wave (5.0–6.3 s) and the climb-out (9.15–10.85 s); the
  web's brightness also has a curve that evens out its nested levels.
* Climbing out of the wave, sky light is added to the nearest sea stack so that the overcast does not blacken it.
* Storm waves are 1.8× the height a 150 km fetch would give at 40 m/s, to reach the brief's 25 m.
* The near rocks of the ring crossing get an added closing and leaving speed outside 22.4–24.0 s, so that they come
  out of the distance and vanish into it.
* Rubble grows from nothing over 15.9–16.4 s; the Moon's reflection fades over 15.0–17.2 s; stars and the band of the
  galaxy come out over 19.0–21.2 s; the aurora is dimmed away by 26.98 s; the last dust and the stripped-gas tail
  thin out over 31.8–32.6 s.

## Pops fixed in the first cut
| time (s) | what popped | cause | fix |
|---|---|---|---|
| 15.90 | a speckled rim appeared round the Moon | rubble switched on at full size | pieces grow from zero |
| 17.25 | the Moon's golden reflection on the sea vanished | Moon pass switched off while still reflected | reflection fades with the breakup |
| 19.00 | stars and galaxy haze appeared over the whole sky | switched on at the Enter | they come out as the sky darkens |
| 20.78 | a straight black wedge cut the aurora | above 88 km the aurora march stopped at that shell | march both sides of it |
| 21.82 | a cluster of rocks appeared from nothing | time gate and a ±1.7 s cull | rocks arrive from the distance |
| 23.9–24.9 | rocks vanished singly, then all at once | the same | they fall away and are culled below one pixel |
| 27.00 | a faint trace of aurora vanished | pass switched off at 30 % strength | dimmed to zero first |
| 32.4–32.6 | the last dust and the planet's tail vanished | distance gate | they thin out first |

## Checks (on the delivered files)
| check | result |
|---|---|
| Streams (ffprobe) | both 1920×1080, 60/1 fps, 3,600 frames counted by decoding, 60.000 s, H.264 High, yuv420p, BT.709, AAC-LC 48 kHz stereo; `moov` before `mdat` |
| Bit rates | master video 40.2 Mb/s, audio 281 kb/s; X video 7.38 Mb/s, audio 281 kb/s |
| Full decode | both MP4s decode with no errors |
| Lossless render | all 12 blocks decode, 300 frames each; decoded pixels reproduce the render-time measurements exactly |
| Unchanged frames | against the second cut only 300–671 differ; 0–299 and 900–3599 were not re-rendered, 672–899 were and are identical |
| Fidelity to the lossless render | master SSIM 0.980 (lowest 0.946 at 42.30 s), PSNR 43.1 dB; X SSIM 0.944 (lowest 0.665 at 8.55 s, 680 frames under 0.90), PSNR 36.3 dB |
| Page reproduces film | 18 frames re-rendered from the delivered `index.html` are byte-identical to the film's source frames |
| Determinism | 10 times rendered alone and after their neighbours: identical bytes; `renderAt(0)` = `renderAt(60)` |
| Program check | runs after every rendered frame; never threw during the render |
| Closure of the barrel | see "The third cut" |
| Loop, picture | frame 3599 to frame 0 differs only by the cursor blink; the master joined to itself changes 0.226 code values across the join, the same as the blink just before it |
| Loop, sound | digital zero from 59.60 to 60.09 s across the join; WAV last-to-first sample step 0 |
| Loudness | WAV −14.03 LUFS, −1.90 dBTP; master and X −14.1 LUFS, −1.6 dBTP |
| The detonation is the loudest moment | master: momentary −5.6 LUFS (next loudest elsewhere −9.3), short-term from 29.5 s −8.8 LUFS (next −10.9) |
| Silence 47.00–47.93 s | 0 non-zero samples in the WAV and in both decoded MP4s |
| The detonation is the brightest moment | mean linear luminance 0.752, mean luma code 205 at 29.55 s; next brightest 0.476 / 163 at 3.45 s |
| Screen coverage | star at its largest 7.6 %; shock 9.7 % at 29.55, 18 % at 29.60, 39 % at 29.75, 45 % at 30.0, 59 % at 30.5, all of the frame at 31.0 (second cut, unchanged) |
| Full-frame flashes | at most 1 in any second |
| Stricter flash counts | a quarter of the frame changing together: 4 in one second (22.2–23.2 s, rocks sweeping past, unchanged). In 60 px tiles, 74.5 % exceed 3 per second there |
| One-frame events in 5–11 s | the two typed Enters, lightning at 5.53 and 7.50 s, the lip sweeping overhead at 6.12–6.15 s, the climb into cloud at 10.0–10.4 s |
| Pass switches | each on/off edge rendered with and without its pass. The one visible difference is the blast-to-nebula hand-over at 33.0 s, which is seamless in consecutive frames |
| No network | `index.html` contains no URL, fetch, XHR, WebSocket or import |

## Honest weak spots
* Nobody working on this could watch video or hear audio. Motion was judged from strips of frames and measurements;
  sound only from loudness, peak, level-by-section and silence measurements. How the score actually sounds is
  unverified.
* Wave: from 6.4 to 8.3 s the view changes little apart from the eye growing, and the collapse that chases the camera
  is behind it, so it is seen only after the exit, from outside.
* Wave: the curtain is backlit and torn in places but little sky really shows through it (under 1 % of the frame).
  Its broad dark and light patches can read as marbled glass more than falling water.
* Wave: the spit (8.35–8.8 s) is a spray of fine streaks and grain, not a solid plume, and it is where the X version
  loses the most. From outside (9.0–9.7 s) the curl looks smoother and more solid than real water, and the throwing
  edge is a fairly clean diagonal.
* Wave: the turn to look back (8.7–9.1 s) is a fast whip. The lip passes within 4 m of the camera at 6.13 s. A bolt
  seen in the eye at 7.5 s is clipped to a short white scratch. The sea stack is soft and plain.
* Water this close still reads as rendered, not filmed.
* Supernova: 29.52–29.60 is a plain white disc. From 30.0 to 30.75 the face of the shell changes little as it grows
  and can read as a huge textured ball. The fingers are drawn on one slice of the limb, not in true 3D. The lit
  planet looks mottled, a little moon-like. From 31.5 the comet tail and lava world are as in the first cut.
* Sound: the wave's sound is the second cut's, not re-timed to this picture beyond keeping its main cues in step. The
  limiter sits near its ceiling at 5–9 s, which may blur the lip impacts; the spit at 8.6 is louder than they are; the pull-back just before 31 may read as a gap; the tail of the hit masks the nebula's music at 31.5.
* "One shared point field" is only partly met. Stars, galaxies, web and written letters are one particle pipeline; the
  Moon's rubble and dust, the ring, the nebula and the final point are separate representations that hand over without
  a cut.
* From about 11 to 18 s the framing barely moves. The Moon and the ring carry that stretch, not the camera.
* The water pouring off the drowned peaks is only a thin white fringe and is easy to miss on a phone.
* Lightning bolts can read as drawn white lines in some frames.
* Very fast rocks (about 22.3–24.4 s) show faint stipple in their streaks (32 discrete sub-frames).
* The ring crossing flickers locally as bright rocks cross dark sky. Full-frame flashes stay at 1 per second, but no
  formal photosensitivity analyser was run, and the supernova flash is intense.
* Around 33.5–35 s the remnant, seen from outside, is a compact ball: smaller on screen than the nebula before it.
* 35.0–36.2 s and 41.2–42.0 s are much darker than their neighbours; on a bright phone screen they may feel quiet.
* The spiral into one point (45–47 s) is plainer than the shots before it.
* Terrain is the weakest surface up close.
* The 60 MB X version turns fine star streaks into speckle between 36 and 44 s and softens the finest spray, and X
  will compress it again.

## Facts that are checkable and may make a viewer doubt it is code
* 4,498 lines of JavaScript and 5,070 of WGSL (14 + 20 files, 61 shader entry points), plus 1,393 lines of tools. No
  libraries.
* The whole film, picture and score, is one 514,138-byte HTML file with nothing to download.
* Every frame is 32 renders: 115,200 sub-frames for the 60 seconds.
* 1,048,576 galaxy test particles are integrated on the GPU when the page loads (540 steps of 0.8 million years).
* The cosmic web is five nested levels of 1,048,576 points; 150,000 galaxies spell the program.
* The Moon breaks into 28 blocks, 200,000 rocks and 600,000 dust grains.
* The sea is three 256×256 Fourier transforms, recomputed for every sub-frame in which the sea is on screen.
* `moon.distance = 18000`: the code computed a Roche limit of 18,365 km, so the Moon had to break, and a tide of
  3,475 m, 9,739 times today's.
* `sea.wind = 40`: 16.4 m significant wave height. `sun.mass *= 30`: 147,885 Suns of light at 29,000 K, so it had to
  collapse. `time.scale = 1e15`: 31.7 million years per second of film. `view.width = 1e26`: 10.6 billion light years.
* The page re-renders the film's own frames byte for byte (18 sampled, same GPU).
