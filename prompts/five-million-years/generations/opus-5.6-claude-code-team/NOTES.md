# Five Million Years: notes

## What it is
One unbroken 24 s aerial shot, 1080 x 1350, of a tropical volcano's whole life. The land runs in geological time (`timeline.age(t)`),
everything else in real time. Blender 5.2.1, Cycles (OPTIX, RTX 5090), driven entirely by Python; no .blend file is needed.
Three builders: Lead (camera, light, air, sea, clouds, joining), Land (landscape simulation, rock, lava, waterfalls, sound), Fire & Life (eruption, forest, birds, next island).

## The clock and the numbers
| film | age | highest point | land above water | sunk so far |
|---|---|---|---|---|
| 0 s | 0 | 105 m | 0.35 km2 | 0 |
| 4 s | 0.13 million years | 535 m | 3.4 km2 | 0 |
| 6.5 s | 0.55 | 929 m | 10.0 km2 | 0 |
| 9 s | 1.38 | 921 m | 8.6 km2 | 4 m |
| 12.5 s (the breath) | 1.96 | 808 m | 7.1 km2 | 23 m |
| 17 s | 3.24 | 469 m | 2.0 km2 | 336 m |
| 20 s | 4.91 | 13 m | 0.94 km2 | 782 m |
| 24 s | 5.00 | 4 m (reef islets) | 0.94 km2 | 798 m |

How that compares with real islands:
- **Age.** Mo'orea's main volcano is 2.2 to 1.9 million years old and still a jagged peak in a lagoon; Bora Bora's top lava is about 3.8 million years old and nearly drowned
  ([K-Ar dating, IRD](https://horizon.documentation.ird.fr/exl-doc/pleins_textes/pleins_textes_6/b_fdi_39-40/43443.pdf)). The film shows those two stages at 2.0 and about 4 million years.
- **Sinking.** The film's island goes down 775 m in 3 million years, 0.26 mm a year. Measured: 0.05 mm a year in the north-west of the Society Islands to 0.15 +- 0.15 at Tahiti,
  and 0.15 to 0.25 at Tahiti over the last 6000 years ([review of subsidence](https://pdf.arxiv.org/pdf/2201.00196), [Tahiti landslide study](https://www.nature.com/articles/s41467-017-02695-7)). So it sinks at the fast end of what is real.
- **Reef.** Keep-up reefs in the Pacific grow around 6 mm a year, at most about 20 ([Montaggioni 2005](https://ftp.soest.hawaii.edu/coastal/Climate%20Articles/Montaggioni_EarthSciRev_2005.pdf)): more than twenty times faster than the sinking, which is why the ring stays at the surface.
- **Rivers.** Erosion follows stream power with a slope exponent of 1, which is what was measured on Kaua'i ([Ferrier et al. 2013](https://www.nature.com/articles/nature11982.pdf)). That result is debated in newer work.
- The order of events is Darwin's: volcano, fringing reef, barrier reef, atoll.

## How the land is simulated (`land/sim.py`, `land/kern.py`)
- A height field of 2 m cells over the island inside a 4 m map of 8.2 km. Key maps every 0.05 to 0.25 s of film, joined by a smooth curve in time.
- Eruptions: lava spreads as a cellular automaton with a yield strength that soars as it cools (after MAGFLOW, Vicari et al. 2007). The streams in the picture are its output;
  four of them were then led on down the real slope into the sea (`shore_lava.py`).
- Rivers: every cell drains to its lowest neighbour, hollows fill first, erosion is solved implicitly (Braun and Willett 2013) with exponent m = 0.45 on drained area.
  The rock is layered: massive flows and soft clinker 4 to 40 m thick, dykes and plugs that stand out.
- Slopes fail above a critical angle, soil creeps, surf cuts a notch and cliffs, river mouths build deltas and beaches.
- Coral grows upward only in shallow, clear water, strongest where the swell arrives. It leaves passes opposite the big river mouths.
- Forest, grass and soil follow height, slope, water and age of the rock. Waterfalls stand where simulated rivers cross simulated cliffs.

## How the fire and the life are made (`life/`)
- Ash and steam: a smoke solver on the graphics card (NVIDIA Warp, pressure solved by FFT) with buoyancy, the weight of ash, wind and ballistic clots that trail ash: the black cock's-tail jets of a sea eruption. Saved as OpenVDB.
  The light of fire, sky and lightning inside the smoke is worked out beforehand and stored with it.
- Fountain and bombs: closed ballistic paths, so any frame can be rendered on its own.
- Forest: 686,363 plants with fixed places, 47 kinds, up to 222,000 on screen. Each frame only decides how grown a plant is and how high its ground stands.
- Birds: 11 near ones at the breath, 162 in far flocks.
- The next island stands 30 km off with an ash column 5 km high.

## Light and air
- Sun: up to the breath one real day at 20 N, declination -23 (Hawaii, near the winter solstice), from `timeline._hour`. Pre-dawn at 0 s, sunrise about 4 s,
  noon about 16 s, sunset at 23.4 s. Colour from air mass (Kasten-Young) with Rayleigh, sea aerosol and ozone.
  **A liberty:** from 15 s on the sun is turned about 100 degrees further round the horizon than at 20 N, so that it sets in the picture. Its height still follows the real curve.
- Sky: Blender's multiple-scattering sky. The camera's iris is baked into the brightness of sky, sun and `glow(t)`.
- Haze: every surface is mixed toward the sky's own horizon colour with extinction 0.026 / 0.035 / 0.055 per km (R/G/B), scale height 1000 m (visibility about 110 km).
- Clouds: trade cumulus with a 720 m base, the cloud snagged on the peak, and one shower with rain shafts. Density volumes ray-marched on the CPU
  (`lead/cloudmarch.py`): self-shadowing toward the sun, multiple scattering in 5 octaves (after Wrenninge). Free of noise, so nothing for a denoiser to smear.
  They are placed in the Blender scene as pictures on sheets at the right distance. The summit cloud and the shower cloud also shade the land.
  The summit cloud hangs on the height of the peak smoothed over 0.2 s (`lead/peak_table.py`): the highest point of the map jumps 3 to 5 m from frame to frame, and the cloud used to bob with it.

## Sea
- Wind waves: Pierson-Moskowitz type spectrum for a trade wind, directional spreading, real dispersion w^2 = g k, FFT tiles of 1733, 439 and 113 m.
  Slopes too fine for a pixel go into roughness, so distant water keeps the right glitter.
- Swell: 2 m, 12 s (225 m long in deep water). Refraction from the eikonal equation on Land's depth map; crests shorten and bend round the island,
  through the passes and over the reef; energy only where swell can arrive; it breaks where depth falls to about the height of the wave.
- **A trick worth knowing:** the refraction pattern is solved on 11 key coastlines and dissolved from one to the next. Solved on every frame, the moving
  coast swept the crests along at up to 30 times their real speed between 6 and 9 s.
- Colour: shallow-water model (after Lee et al.): two-way attenuation 0.40 / 0.108 / 0.074 per metre (R/G/B) over sand, coral, rock from Land's maps.
- Whitecaps where the simulated wind waves are steepest and the gusts strongest.
- The sea sheet itself is flat; waves are in the shading. From 330 m up and higher that cannot be seen, except that no wave hides another.
- Light on the water: Beckmann facets, because sea slopes are normally distributed (Cox and Munk 1954); reflectance after Schlick with 2 % at right angles.
- After the shower the valleys send brown water out to sea (7.5 to 13 s): source and strength come from Land's own flow map (`lead/plume.py`).

## Things that are not strictly true, on purpose
- The sun is turned round the horizon after 15 s so that it sets in the picture (see above).
- Between 8.9 and 11.35 s the reef under water comes up in patches (`sea.grow_reef`); in the maps it climbs 25 m in 0.3 s of film, which looked like a jump.
  The white floor of the lagoon does the same from 10.0 to 11.35 s; in the maps it arrives within 0.2 s.
- From 14.4 to 20.6 s the beach of the sinking island is laid along the waterline of each moment (`land/shore.py`), with rocky headlands in fixed directions.
  The maps have one beach every 0.1 s, and in between the island sinks faster than they can blend: the white line blinked. The colour of the sea bed is averaged
  over about 0.7 s in the same stretch (`sea.drowning`), so that shoals fade instead of vanishing.
- Lava streams reach the sea on the camera's side at the moment they can be seen.
- Five million years is on the short side for a complete drowning at the measured rates.

## Assets and licences
| What | Source | Licence |
|---|---|---|
| Fine rock relief: aerial_rocks_02, aerial_rocks_04, rocky_terrain_03 (height maps only) | [Poly Haven](https://polyhaven.com) | CC0 |
| Everything else in the picture | made by the scripts in this folder | own work |
| Sound: 12 field recordings | see `sound/CREDITS.md` for each one | public domain, CC0, one CC BY 3.0 |

**Credit line needed in the post:** Surf recording: "Oceanwavescrushing" by Luftrum, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/), via Wikimedia Commons, cut, filtered and mixed.

No AI-generated models, pictures, video or sound. The photographs in `refs/` were only looked at, none is in the film.

## Rendering it again
```
python lead/render_final.py --stage all      # 1440 frames into renders/final, picks up where it stopped (48 samples before 7 s, 64 after, threshold 0.03)
"<Blender>/5.2/python/bin/python.exe" lead/make_video.py renders/final film.mp4 --fps 60 --crf 14 --audio sound/soundtrack.wav
ffmpeg -i film.mp4 -c copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1:video_full_range_flag=0 -movflags +faststart five-million-years.mp4
```
The last line changes no picture; it only writes the colour labels (BT.709) that some players and sites look for.
Checks for motion: `lead/second.py` (rows of pixels against time), `lead/pops.py` (sudden changes), `lead/ground.py` (the island held still).
From nothing: `land/sim.py` (maps), `life/erupt/run_main.py` and `life/erupt/bolts.py` (smoke), `life/warm.py` (forest table), `sound/mix.py` (sound), then the lines above.
Frames are scene-linear EXR; the grade (`lead/grade.py`) is Blender's AgX High Contrast curve plus 2 % of lens glare.

## Render times
Full size, final quality, whole scene, seconds per frame including all updates (21 December 2026; other programs' Blender jobs were on the card part of the time):

| film time | 0 to 2.4 s | 3.7 s | 5.5 s | 8.3 s | 9 s | 10.2 s | 12.5 s | 17 s | 20 s | 22.6 s | 23.5 s | 24 s |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| s per frame | 11 to 13.5 | 12.0 | 5 to 6 | 4.4 to 5.9 | 6 to 7 | 9.2 | 12.9 | 6.2 | 6.3 | 6.4 | 7.1 to 8.7 | 5.7 |

Estimate for the whole film on a mostly free card: 60 fps (1440 frames) 3.7 hours, 30 fps (720 frames) 1.9 hours; about twice that when another heavy render shares the card.

**The final render as it really went:** 1440 frames, from about 21:40 on 21 December to 01:37 on 22 December 2026, about 4 hours. That includes the checks on the way,
three repairs and about 330 replaced or test frames. Other projects' jobs shared the card all the time (0 to 98 % busy before each start).

| film time | 0 to 1 s | 1 to 3 | 3 to 5 | 5 to 7 | 7 to 9 | 10 to 12 | 13 to 15 | 15 to 17 | 17 to 19 | 19 to 21 | 21 to 24 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| s per frame, first half (even frames) | 10.4 | 10.0 | 6.8 | 6.9 | 6.6 | 10.2 | 9.5 | 7.6 | 6.3 | 6.1 | 6.9 |
| second half (odd frames), with waiting | | 13.0 | 8.3 | 23.8 | 9.8 | 13.3 | 16.9 | 15.3 | 12.0 | 11.9 | 7.4 |

The odd frames took turns in the queue with the repairs, so their times are longer than the work itself. The unbroken seconds took 10.4 (0 to 1 s), 6.1 (5.5 to 6.5), 7.6 (9 to 10), 9.0 (12 to 13) and 6.7 s (22.5 to 23.5) a frame.

## Honest shortcomings
- The clouds are not lit by the lava.
- The sea sheet is flat: waves are light and shade only, no wave hides another.
- The steam at the shore is thin, slightly grainy and a little too neat; the real thing is bigger and wilder.
- Waterfalls are thin threads at full-frame size.
- The islets are bare until 16.9 s, when they first come out of the water.
- Cloud shadows race over the lagoon from 17 to 21 s, because the sun crosses the sky so fast.
- The lower slopes are dark and smooth from 4 to 6 s.
- Nobody has listened to the soundtrack; it was checked by loudness, peaks and spectrograms.

## The delivered file
`five-million-years.mp4`: 1080 x 1350, 60 fps, 1440 frames, 24.0 s, H.264 High, yuv420p, CRF 14, 22.8 Mb/s, 69 MB, faststart; AAC 256 kb/s stereo, -16.0 LUFS, true peak -2.0 dB.
`contact-sheet.jpg` is made from the MP4, `stills/` from the rendered frames.
