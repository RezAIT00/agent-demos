
## Round 2 (cancelled) and wrap-up

### What changed since round 1

Round 2 (a continuation by the same model) was cancelled before it rendered a video. Its code was in a good state, and a full one-frame-per-second sweep at 1080 × 1350 showed it beat round 1 in every world, so the wrap-up kept all of it. Since round 1:

- **Places and viewpoints.** The six worlds were rebuilt and spread across place, scale and camera height: an eye-level golden-hour headland; a sunset lantern lane at street level; an aerial dive from about 19 m over a turquoise island lagoon down to the deck of a fishing boat; a descent through rainforest canopy to monks at a basalt waterfall; dunes seen from above with a camel caravan; and a night rooftop with thousands of sky lanterns over a canal city.
- **People.** Sculpted heads with lids, lashes, ears, stubble and hair strands; hands with three-joint fingers and nails; and clothing that differs in every world: a raincoat, silk robes and sashes, fishermen's smocks and head wraps, monks' robes, desert robes and turbans, and festival silks. Round 1's identical coats and hats are gone.
- **Materials and light.** Wet rock and displaced terrain, knitted and woven textile shading, wood grain, paper and bamboo lanterns, a sea with reflection, refraction, wakes and foam, two sun shadow maps, screen-space ambient occlusion, light scattered toward the sun and highlight diffusion.
- **The grid.** 480 independently seeded 3D small worlds (80 around each handoff, from 12 scene families, with the eight nearest all different), each with its own camera, sun, shadow and reflection. These replace round 1's six reused worlds.
- **The pixel law.** Round 1 measured light passing through an aperture. Round 2 replaced this with a real measurement: each parent thread's dye is solved from its child world, and an independent checker compares normal 1080 × 1350 PNGs.
- **Score.** A marimba line, a counter-line over the rooftop and filtered ambience for each world.

Round 2 left the build unfinished. The HTML was unlocked: its dye table was empty, so a film rendered from it would have shown wrong pixels. Its proof predated its last scene edits. The notes generator stopped partway, and no final video was rendered.

### What the wrap-up did

1. **Compared** a one-frame-per-second 1080 × 1350 sweep of the round-2 state with round 1's video and kept round 2.
2. **Pass 1: frame 0 and the first 5 s.**
   - In frame 0, the candy-striped lighthouse at the centre of the harbour now has weathered oxide bands and a verdigris copper cap.
   - Many of the grid's small worlds were washed in a single colour, because their sky, ambient light, haze and water were all taken from the pixel's pigment. Each small world's air now follows its own sun height (warm near the horizon, blue when high), and the pigment keeps a 42 % share. The tiles at 4–6 s now read as small places under their own skies rather than coloured filters. The 12 s grid rose from 3 to 5 qualifying hue bins.
3. **Pass 2: the one colour failure that change caused.** At 5.8 s, as the market opens, warmer neighbouring tiles diluted the market's teal and blue to 2 qualifying bins. More of the small worlds now get a higher sun and a blue sky, which restores 3 bins (pink 11 %, the third strongest).
4. **Rendered, then reviewed the encoded film**, which found four more problems:
   - **A one-frame brightness pop at 24.77 s** (luma step 0.10). As the camera locks on the lily, the renderer switches to a panel-only macro pass, and that pass has no sun shadows. In that world, the shadows now fade out over the 0.56 s before the switch, so the switch changes nothing visible. The fade is limited to world 3, so every frame outside 24.2–24.8 s renders bit-identically.
   - **Decoded frame 54 (0.9 s) had 3 hue bins**, but the first 5 s need 4. 4:2:0 chroma eats part of the kite's thin turquoise border just as the camera rises past the child's ochre coat. I tested four camera paths (the current one, two that keep the child in frame longer, and one that closes on the kite sooner) with a numpy model of BT.709 4:2:0 delivery, checked against the real decoded frames. The path that closes on the kite sooner had the narrowest trough and was chosen. Frame 0 and every pose from 2.65 s on are unchanged.
   - **The MP4 carried no BT.709 transfer or primaries tags.** Round 1 also lacked them. They are now written at mux time with a stream-copy `h264_metadata` filter.
   - **The AAC track averaged only 227 kb/s.** With the native encoder's twoloop coder and its mid/side, intensity-stereo and noise-substitution shortcuts disabled, it now averages about 307 kb/s. 320 kb/s is not reached because this quiet, low-passed score gives the encoder nothing more to spend bits on.
5. **Delivered.** I re-solved the thread dyes, locked them into the HTML, re-ran the independent PNG proof, the 0.1 s colour survey and the live test on the final HTML, re-rendered the affected chunks (0–399 and 1200–1599) from that file, and redid the ffprobe, colour, phone, luma, audio, loop and repeatability checks, the stills and crops, and the pixel documents. The other four chunks were rendered from the earlier locked HTML. The two changes since then do not touch their frames: the camera change ends at 2.65 s, and the shadow fade only acts in world 3 from 24.2 s. The six handoff PNGs, rendered from both versions, are byte-identical ([work/parents-compare.json](work/parents-compare.json), which also records both HTML hashes).

### Critique items

| Item | Status |
|---|---|
| People are mannequins in the same coats and hats | **Partly fixed** (round 2). Different articulated clothing and hair in every world, sculpted faces and hands. They still read as game characters: smooth skin and simplified faces. |
| Environments are low-poly and cartoon-like | **Mostly fixed** (round 2) in the six main worlds. The 80 small worlds per handoff still use simple geometry: cone trees and box houses. |
| Worlds too alike, same height | **Fixed** (round 2). Aerial lagoon, canopy descent, dunes from above, night rooftop. The lantern lane and the rooftop are still both lantern scenes. |
| Frame 0 must be the most photoreal | **Improved** (round 2 plus the lighthouse). It is among the strongest frames, but it is still recognisably CG. |
| The grid reuses six worlds | **Fixed** (round 2: 480 distinct seeded worlds). The wrap-up removed the single-colour wash. |
| **Must fix:** prove the pixel law for real | **Fixed.** See `pixel/law.md`: normal 1080 × 1350 PNG renders, the exact entry pixel against the child's full-frame linear mean, a plain statement of how the construction guarantees it, and a build that fails above 1/255. |

### What still falls short

- People are the biggest giveaway: clean, plastic-smooth skin, simplified faces and stiff poses. At phone size they pass; at full size they read as a good game, not film.
- The small grid worlds are simple: low-poly cones, boxes and pagodas. They are on screen for about a second around each handoff.
- The lantern lane and the night rooftop share a lantern motif. The brief's ideal of five completely different places is not fully met.
- **Live-page frame rate depends on GPU load.** The wrap-up ran the 40-second live test three times on the final scene. With one other job on the GPU it averaged 107.6 fps, and its slowest second had 55 frames. Alongside two capture jobs it averaged 81.0 fps, with a slowest second of 18. In the last run, alongside two more capture jobs, it averaged 50.5 fps with a slowest second of 16 (this run is recorded in `work/proof/live.json`). Round 2's runs dipped to 35 at the falls. The page holds 40 fps on a quiet GPU but not on this shared, busy one.
- The film reads as high-end real-time CG rather than photographic footage.
