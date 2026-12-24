# 07 PROPS, VEHICLES AND EFFECTS

You make the objects people remember and the magic that ties the film together. You own `assets/07/`, `lib/fx_lib.py` and every `shots/SH###/fx.py`.

## Props and vehicles

- **`PRP_snowflake`**: the first thing anyone sees. A six-armed stellar dendrite with real thickness, bevelled ridges, fine side branches, a clear hexagonal
  plate in the centre and tiny trapped bubbles. Refractive with thin-film colour, developed with 02. For f49-96 the central plate shows the
  village small and inverted: screen-space refraction cannot do that, so render the village view once and map it into the plate with
  parallax. Provide a hero version that fills the frame, plus six light variants for drifting neighbours. It should be beautiful enough to be the poster.
- **`PRP_star`**: the Midnight Star, 1.6 m, centre (0, 0, 25.5). Faceted, hand-blown glass over a brass frame, with a living core. `glow`, `flicker` and
  `crack` controls. Three clear states: radiant; dead (grey glass, hairline cracks, frost); reborn (brighter, warmer, with light in the cracks,
  gold like a mended bowl).
- **`PRP_handlantern`**: brass and glass, with a hinged door and a small flame that is almost a character: it leans, shrinks when afraid, stretches with
  curiosity. `flame` and `door` controls. It hangs from a paw, or from the tail in SH080.
- **`PRP_lamp`**: street lamp, 3.0 m, crooked iron with a snow cap and `on` control. Lighting: a spark, a small overshoot in brightness, a settle.
- **`PRP_pole`**: Marmalade's lamplighter's pole, 1.9 m, with a brass hook and a tiny wick.
- **`PRP_train`**: a chubby steam locomotive in red and brass, tender, four carriages with lit windows and passengers, wheels and rods that really turn with
  distance, running on `core.world.rail_point`. The camera passes it at 4 m in SH010.
- **`PRP_sleigh`**: carved, curled runners, room for two, harness to fit Juniper.
- **`PRP_snowglobe`**: glass sphere of radius 0.155 m on a carved base with a brass plate reading "Whiskerwick". The village sits inside at 1:1000 (see contract, section 5).
- **Instruments and small things**: tuba, violin and bow, baton, gingerbread tray and stars, 20 presents, mugs, a banner, skates. Sizes agreed with 04, and fitted to
  the `ATT_` points.

## Effects

- **Snowfall** in every outdoor shot: at least three depths, from large soft flakes near the lens to fine distant ones, drifting with slow gusts, not falling
  like rain. Continuous over the shot, warmed up before its first frame, never popping, never inside buildings, never repeating visibly. During
  f1201-1824 it falls slower and straighter: the world is holding its breath. After f1825 it swirls upward for a moment, then turns golden.
- **Everyday life**: chimney smoke, train steam (it wipes the lens in SH010), breath in cold air timed to the acting, snow kicked up by feet,
  skates and landings.
- **SH020**: the sneeze (f561), a comic blast of snow, then the hat's load dropping over his face (f577).
- **SH060**: the star's death (f1201). Sparks, a crack of light, a last ember falling, and darkness following it down.
- **SH090**: the flame leaves the lantern on f1761, floats across, and enters the star on f1777. An empty beat. A single slow pulse at f1801, a
  stronger one at f1817.
- **SH100, the showpiece**: from f1825 the star ignites; a ring of golden light bursts out; a comet of stardust spirals down the tree with every bulb waking as it
  passes; it hits the ground around f1889 and races outward over the snow through square, street, lake and forest until about f1985; the
  aurora erupts above. Build it in layers: core flash, ring, comet, tens of thousands of glittering particles, ground wave, light on
  every surface it touches. Coordinate all `wave` controls so that light, particles and bulbs share **one** front. The flash may bloom, but never
  washes the picture out for more than 3 frames.
- **SH110**: a tail of stardust behind Marmalade, and a snow burst on landing (f2161).
- **SH130**: fireworks at f2545, f2593 and f2641 in the shapes of a paw print, a snowflake and a star, with their light falling on roofs and faces.
- **SH150**: swirling globe snow and the glare that hides the switch on f3073.
- **SH160**: stardust writes "Merry Christmas" from f3217 to about f3264 in warm, hand-lettered script, like a sparkler with a spray of falling
  grains. Use a font with a licence that allows it, or draw the curves yourself. Spelling and legibility come first.

Effects are deterministic: seeded, and baked where they are simulated, so any frame can be rendered alone and always looks the same.

## Phases

- **A**: proxies of everything at the right size with working controls; simple snowfall; train running on its curve; SH100's wave blocked in with plain spheres.
- **B**: snowflake, star, lantern, train (all for SH010 and SH020), then the rest. Final effects for SH010 and SH020.
- **C**: SH100 first, since it needs the most iterations, then the others in the orchestrator's order. Register a sound cue for every effect.

## Done means

- The snowflake at frame 1 and SH100 at f1825, f1865 and f1940 are images people would use as wallpaper.
- Any effect frame rendered twice is identical.
- Effects cost less than 2.5 s per frame on average, measured. Particles serve the subject and never hide a face.
