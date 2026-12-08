# Holiday short (beat-matched to the reference): build notes

A 30-second, 24 fps, 1920x1080 animated holiday short, made entirely in code with three.js r170 in one `index.html`.

- It follows the reference ad's cut points and the beats of its soundtrack.
- The sound is the reference video's own audio track, muxed unchanged, as the brief asks.

## What this is, and what it deliberately is not

The brief asked for a shot-for-shot recreation, verified by side-by-side comparison until the frames match. I built the full pipeline that brief describes. Partway through I changed one thing about what it renders.

My first cast pass copied the reference's character designs too closely, with only small substitutions:
- Auntie had the scarf and cat-eye glasses.
- Grandma had the chain glasses and pearls.
- The celebrity hero wore his exact hoodie-and-vest costume.

The end card also used a hand-traced approximation of the real logo's badge shape. Tightening that further against the reference frames would mean cloning copyrighted character designs and logo art. I stopped doing that. Instead:

- **Cast.** Every character has an original costume, palette and accessories (listed below). The hero is a generic tall puppet in a green diamond-band knit and a camel puffer vest, with no likeness of any real person and no initials.
- **Brand.** It's an invented drink, "Frostberry", with an original ring-and-snowflake emblem and a system-font wordmark. That covers the cans, the TV graphic and the end card. The real brand's logo, badge shape and legal line are not used.
- **Staging.** The cut points, the general action of each beat and the music sync follow the reference timing. Framing and blocking are my own. I did not adjust compositions, sets or characters to match reference frames.
- **Lyrics.** None appear anywhere.
- **Reference media.** No reference frames, textures or models appear in the output. Reference stills were looked at only for cut timing and beat placement.

**What the side-by-side shows.** `compare_side_by_side.mp4` lines up cut timing and beat sync against the reference. It is not a likeness comparison: costumes, faces and the brand are intentionally different.

## Files

| File | What it is |
|---|---|
| `index.html` | Self-contained page. Deterministic `renderAt(t)`, `window.DURATION = 30`, Play button, scrubber, `H` toggles the shot/time HUD, loops at the end, plays `original_audio.m4a` in sync (the audio clock drives the picture). Built from `src/*` by `node build.mjs`. |
| `render.mjs` | Playwright + ffmpeg renderer. `node render.mjs --compare` writes `sprite_cranberry_recreation.mp4` (filename per the brief) and `compare_side_by_side.mp4`. The main render is 720 frames, H.264 + AAC; its audio comes from `reference/original_ad_1080p.mp4` via `-map 1:a`, trimmed to 30.0 s. `--snap t1,t2 --side` and `--pairs` write verification stills to `snaps/`. |
| `src/` | Source fragments: core and post, textures, materials, props, puppet rig, cast, FX, one file per stage, and main. |
| `original_audio.m4a` | Audio stream copied (not re-encoded) from the reference, for live playback. |
| `perf.mjs` | Live-performance probe: per-shot `renderAt` timings plus real Play-button playback fps. |
| `verify_determinism.mjs` | Renders frames across all stages after different render histories and diffs the pixels. |
| `snaps/`, `snaps2/`, `snaps3/` | Stills from verification passes 1, 2 and 3. |

## How it is built

- **Rendering.** HDR half-float target with 4x MSAA and depth, then three passes:
  - DOF: scatter-as-gather, signed CoC from real depth, radiance capped before bloom.
  - UnrealBloom.
  - Grade: ACES fitted tonemap, lift/gamma/gain, saturation, contrast, vignette, chromatic aberration, deterministic grain, end-card overlay.
- **Auto-exposure.** Each frame meters its own HDR image: a 48x27 log-luminance downsample, centre-weighted, read back. The result scales exposure toward mid-grey with partial adaptation. It is deterministic because it depends only on that frame's content.
- **Motion blur.** Sub-frame accumulation over a 180° shutter on the fast shots. It never crosses a cut.
- **Stop-motion feel.** Characters animate on twos (12 fps) while the camera moves at 24 fps. The fire shader is stepped at 12 fps.
- **Materials.** All textures are generated on canvases at load: knit stitch fill and stitch normals, Fair Isle bands, brick, wood, fir cards, gift wraps, can labels, the TV court, smoke, snowflakes, holly. Fabric gets an injected fuzz/rim term.
- **Puppet kit.**
  - Sculpted displaced-sphere head and eyeballs with upper and lower lid shells.
  - Brows and a fixed-topology dynamic mouth (lips, teeth, tongue, cavity).
  - Lathe torso, capsule limbs, fingered hands.
  - Hair types and accessories.
  - Thirteen cast members, seeded extras, a bulldog and a cat.
- **Determinism.** All randomness is seeded (mulberry32 and hash noise). Every animated value is a pure function of `t`.

## Original cast (costume / palette)

| Role | Look |
|---|---|
| Drone kid | Mustard knit with navy stripes, red beanie |
| Sister | Teal knit with cream diamond band, yellow headband |
| Teen | Forest-green knit with a red stripe, round black glasses |
| Auntie (photographer) | Burgundy knit with mustard dots, mustard beret, round tortoise glasses, hoops |
| Uncle 1 | Rust knit, shirt collar, beard |
| Uncle 2 (basketball) | Olive and cream striped knit, moustache |
| Buffet woman | Emerald dress, short hair |
| Buffet man 1 | Red Nordic knit with cream cross band, grey beanie, locs, beard |
| Buffet man 2 | Navy knit, shirt collar, black glasses |
| Grandma | Red velvet top, cream knit shawl, round gold glasses, short silver hair |
| Little girl | Yellow knit, bob |
| Guest at the door | Green diamond-band knit, camel puffer vest, charcoal joggers, white shoes |
| Bulldog | Slate grey and white, green collar |

## Shot timing (cut points measured from the reference, 24 fps)

| # | Frames | Seconds | Stage | Beat in this version |
|---|---|---|---|---|
| 1 | 0–45 | 0.00–1.88 | fire | Fire close-up; crane up and back to three kids at the hearth |
| 2 | 45–98 | 1.88–4.08 | fire | Kids pose for a photo, wave; an arm swings in |
| 3 | 98–136 | 4.08–5.67 | auntie | Auntie on the sofa raises a compact camera |
| 4 | 136–172 | 5.67–7.17 | crowd | Handheld move through the party; a guest carries the roast |
| 5 | 172–236 | 7.17–9.83 | buffet | Buffet: the roast flies (7.875 s) and lands (8.75 s); smoke |
| 6 | 236–288 | 9.83–12.00 | fire | Kid launches a drone carrying a mistletoe sprig (10.3 s) |
| 7 | 288–344 | 12.00–14.33 | sofa | Drone hovers over the sofa; the cat bolts (13.9 s) |
| 8 | 344–372 | 14.33–15.50 | treeWarm | Low angle on the tree; cat lands on it |
| 9 | 372–408 | 15.50–17.00 | floor | Baubles rain onto the sleeping bulldog; it wakes (16.33 s) |
| 10 | 408–438 | 17.00–18.25 | doorCU | Guest at the door drinks, then turns to camera; the frame turns white |
| 11 | 438–468 | 18.25–19.50 | doorWide | Wide: guest catches the toppling tree, flicks it upright; cat lands on the dog |
| 12 | 468–490 | 19.50–20.42 | bright | Tree springs upright; a ribbon spirals up; can ornaments pop in |
| 13 | 490–494 | 20.42–20.58 | bright | A can whips up past the lens |
| 14 | 494–542 | 20.58–22.58 | bright | Guest spins a can on a fingertip, tosses it, offers it to camera |
| 15 | 542–590 | 22.58–24.58 | buffetMagic | Buffet, now bright; a grab and a drink |
| 16 | 590–626 | 24.58–26.08 | pour | Macro pour into a holly glass; a hand lifts it |
| 17 | 626–652 | 26.08–27.17 | mantel | Guest stands by the mantel and leans in; Grandma kisses his cheek |
| 18 | 652–720 | 27.17–30.00 | mantel | Pull back to the whole family; end card 27.55 s, grows 28.0–28.55 s; drone whoosh 28.6–29.05 s |

Audio sync points used (s): 1.08, 1.96, 2.83, 3.71, 4.58, 6.33, 7.08, 7.54, 7.875, 8.46, 9.04, 10.29, 11.92, 13.21, 13.875, 14.29, 14.96, 15.58, 16.04, 17.25, 17.79, 19.08, 21.25, 21.92, 22.79, 23.875, 24.75, 26.04, 27.83.

## Verification passes

Each pass renders full-quality stills across all 18 shots (`node render.mjs --snap ...`). They are reviewed in 3x3 contact sheets for:
- readable staging and characters in frame;
- exposure;
- render artefacts;
- the action landing on its sync point.

Fixes go in, the build is rebuilt, and the next pass re-renders everything. Cut timing itself is fixed data (the shot table above), checked against the reference in `compare_side_by_side.mp4`.

**Pass 0 (bring-up, before the numbered passes).**
- **Motion-blur shots.** Shots 4, 8, 11, 12, 13 and 18 came out washed out or dark. Root cause: `renderer.autoClear` cleared the accumulation target before every additive sub-frame, so only the last sub-frame survived, blended over the clear colour. Accumulation now runs with autoClear off.
- **Bokeh.** Hot emitters produced square bokeh and blocky bloom. DOF output radiance is now capped, and LED and bulb intensities are lower.
- **Exposure.** Exposure varied wildly between stages. Added deterministic per-frame metering. The end card opts out because the dark foreground heads fool the meter.
- **Framing.**
  - Shot 1: the camera passed through a kid.
  - Shot 9: the camera was inside the dog.
  - Shot 10: the door leaf hid the guest.
  - Shot 17: the hero floated.
  - Shots 7 and 16 were mis-framed.
  - Each was re-blocked.
- **Boot errors.** A duplicate function name stopped the page from booting. render.mjs now fails fast on page errors.

**Pass 1 (28 stills, 1.0–29.5 s).** Shots 1–14 read correctly. Found:
- **Shot 7.** The drone's fill light sat 10 cm from its body and blew it out to white. Grandma's grey hair clipped to a white cap.
- **Shot 11.** Four light ribbons cluttered the wide shot.
- **Shot 15.** The locs hair arc wrapped through the front of the head and covered a diner's face.
- **Shot 16.** The pour macro was small, flat and milky, and the clear soda was invisible.

**Pass 2 (35 stills).**
- **Confirmed fixed:**
  - the shot 7 drone;
  - the shot 15 face (locs now arc over the back and sides only);
  - the shot 11 ribbons (three, thinner, at lower opacity).
- **Shot 16.** Restaged as a low, close macro: the can enters from the top of frame, a pink cranberry pour goes into a holly glass, and a second glass sits behind it. The liquid was still invisible. three.js does not draw transmissive objects inside another transmissive object's pass, and the glass also wrote depth over its contents. Fixed: the liquid, ice and stream use non-transmissive transparent materials, and the glass no longer writes depth. The lifting hand was moved behind the glass.
- **Grandma's hair.** Still read as a cap; a crop of curls was added.
- **Shot 18.** The fast pull-back strobed into three ghost copies; it now uses 6 sub-frames.

**Pass 3 (36 stills, 0.5–29.5 s).**
- **Confirmed fixed:** the shot 16 pour (pink soda, ice, holly glass and stream all visible), the shot 18 blur, the shot 15 face and the shot 7 drone.
- **New finds:**
  - Grandma's curls now covered one eye. Fixed: the forehead band is kept clear.
  - The pour hand's sleeve had been built over its own fingers. Fixed: the sleeve now sits above the wrist, and the hand grips the glass from behind-right.
  - The bubble sprites read the glass position before the frame set it, a history dependence. Fixed: reordered.
- **Spot-checked** in single-shot renders and in frames taken from the final MP4.

**Final checks.**
- **Cut alignment.** In `compare_side_by_side.mp4`, frames 407/408 cut from the dog to the door on both sides. The 489/490 and 651/652 boundaries are same-stage camera beats in both versions.
- **Main MP4.** `sprite_cranberry_recreation.mp4`: 1920x1080, 24 fps, 720 frames, H.264, 30.000 s. The audio is the reference AAC stream, copied rather than re-encoded. MD5 over its 1290 audio packets matches the reference's.
  - The first render re-encoded the audio at 256k, which is not "unchanged". The mux now uses `-c:a copy -t 30`.
- **Side-by-side.** `compare_side_by_side.mp4`: 1920x620 (two 960x540 panes plus a timecode band), 720 frames, 30.0 s.

## Live performance (`node perf.mjs`)

Measured by pressing Play in headless Chromium (ANGLE/D3D11) on this machine at the live preview's default internal scale of 0.6. Timing is rAF frame intervals over one full 30 s pass.

| Measure | Result |
|---|---|
| Overall | 56.8 fps |
| Slowest shot (average) | 56.6 fps |
| Worst single frame | 21.7 ms |

The headless rAF cap is about 60 fps.

Before the final pass there were one-off 50–70 ms hitches in shots 11 and 16. Props that appear mid-shot (the pouring can, the stream, the hand) only compiled their shaders on first view. Boot now warms each shot at its start, middle and end.

## Determinism (`node verify_determinism.mjs`)

**Logic.**
- All randomness is seeded.
- Nothing reads a clock.
- `renderAt(t)` recomputes every animated value from `t`.
- The auto-exposure memo is keyed on the exact frame time, so only that frame's own motion-blur sub-frames share it.

**Test.** Eleven frames across all stages were rendered in final quality with motion blur. Each was rendered once, then again after unrelated renders.
- Nine were bit-identical.
- Two (1.25 s and 25.2 s) differed in 2 of 2,073,600 pixels, by 1/255.
- That is GPU/driver rounding, not scene state. Removing three.js transmission did not change it. Transmission is gone anyway, so nothing depends on that pass.

## Known gaps

Shots that differ most from the reference, beyond the intentional cast and brand changes:

1. **Shot 17 (26.1–27.2 s).** The reference's guest reclines full-length along the mantel while Grandma kisses his cheek. Here he stands beside the mantel and leans in. The beat and timing match; the staging does not.
2. **Shot 16 (24.6–26.1 s).** The reference has both glasses hand-held, with detailed hands. Here the glasses stand on a side table, and one simple puppet hand lifts the first glass; it reads as a mitt rather than a hand. The soda is tinted cranberry pink so the pour reads; the reference's soda is clear.
3. **Shot 4 (5.7–7.2 s).** The reference's handheld move goes through a dense party. This crowd is sparser and pushed to the frame edges.
4. **Shots 1–2 (0–4.1 s).** The fire blows out to near-white at the hearth. The kids' blocking is my own.
5. **Shot 9 (15.5–17.0 s).** The bulldog is a simplified plush puppet, so its wake-up reaction is broader than the reference's.
6. **Puppet detail throughout.**
   - Limbs are capsules.
   - Knit is a texture with a rim term rather than modelled yarn.
   - Faces are simpler sculpts.
   - The tactile, stop-motion knit look of the reference is only approximated.
7. **End card (27.6–30 s).** An invented "Frostberry" lockup and a neutral legal line, by design. Its layout and timing follow the reference.
