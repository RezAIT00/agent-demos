Benchmark build task. Carry out the task below yourself, exactly as written and at the full quality bar: don't shorten it, skip deliverables or settle for a quick version. This run is your public showcase. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

# Prismhold: Realms

You are continuing an existing game, not starting from zero.

**Prismhold** is an original voxel survival-sandbox game in a single self-contained three.js HTML file. Another agent built it from the brief summarised below. Its signature feature is **Lenses**: twelve completely different visual styles that the player switches between for the whole world at once:
1. Photoreal
2. Classic Pixel
3. Neon Grid
4. Anime Cel
5. Claymation
6. Watercolor
7. Woodblock
8. Blueprint
9. Papercraft
10. Late-90s Console
11. Four-Shade Handheld
12. ASCII Terminal

**The owner's new direction:** stop switching the style of the whole world. Instead, **the world itself is made of different styles, the way it is made of different biomes.** Each region of the world is permanently rendered in its own Lens. Walk from the plains into the cherry-blossom hills and you walk out of a Classic Pixel world into a Woodblock print. Look across a valley and you see a Watercolor meadow on one side and a Papercraft jungle on the other, at the same time, in the same frame. These regions are called **Realms**.

## Your starting point

`{{FOLDER}}` already contains a copy of the finished game's source. That copy is yours to change:
- `src/`: the hand-written modules, concatenated by `build.js` into one HTML file.
- `tools/`: render, bench, still and lens-matrix scripts, with their `node_modules`.
- `tests/`: the Playwright suite.
- `prior/`: the previous build's `FEATURES-v1.md`, `NOTES-v1.md` and `lens_matrix-v1.png`.

Read `prior/NOTES-v1.md` and `prior/FEATURES-v1.md` first, then the code, before you change anything.

**Useful pieces already in the code:**
- **The renderer:** each Lens renders a full frame through its own pipeline.
- **`COMPOSER` in `src/main/06_lens_core.js`** already merges two Lenses per pixel using depth and reconstructed world position. That is how the Prism Sweep, Block Flip and the Prism Lantern bubble work. Realms are a generalisation of the Prism Lantern bubble: a per-pixel choice of Lens, driven by where each pixel is in the world.

**The original build is kept.** It is in `{{ORIGINAL_BUILD}}` (the folders `2026-12-01-sonnet-5.5` and `KEEP-lens-switching-original`). You may read it for reference, but never modify, move or delete anything there.

**Rename the deliverables.** Change `build.js` and the tools so the deliverables are named `prismhold-realms.html`, `prismhold-realms.wav` and `prismhold-realms.mp4`, so they can never be confused with the original's files.

## Realms: what to build

### The realm map
- **Realms are large regions,** typically about 400–1,000 blocks across, each permanently assigned one Lens.
- **Realm borders follow biome borders,** so the style changes where the land changes. That is what the owner means by "like biomes". A realm may contain several related biomes.
- **Seeded and deterministic:** the same seed always gives the same realm map, computed in the world-generation code, so workers and the main thread agree.
- **Pair Lenses with landscapes that suit them,** and justify the pairing in `NOTES.md`. For example: Classic Pixel for the home plains around spawn, Woodblock for cherry-blossom hills and stormy coasts, Watercolor for flower meadows and rivers, Papercraft for jungle, Claymation for badlands and desert, Photoreal for old forests and alpine peaks, Blueprint for the mesa canyons. Improve on these if you have better ideas.
- **Every realm needs a place.** Every one of the twelve Lenses must exist as a realm within about 2,000 blocks of spawn for any seed, so a player can find them all. Two neighbouring realms never share a Lens.
- **Underground and other dimensions:**
  - Decide how caves work and justify it. For example, the deep caves below a certain depth could be one realm (Neon Grid is a strong fit), or caves could inherit the realm above them.
  - The Cinder Deep and the Pale Reach get realms too.
  - **The Pale Reach is the showpiece:** each of the six Lantern Spires stands in a different realm. The Pale Sovereign changes style each time it flies through one.
- **Names:** every realm has a generated name, such as "The Paper Canopy" or "Inkwater Coast".

### Rendering several Lenses in one frame
- **Every pixel shows the Lens of the realm its world position belongs to.** That includes the terrain, blocks, water, plants, particles and distant terrain.
- **One approach that fits the existing code:**
  - a realm-ID texture covering the area around the camera
  - a full-frame render for each Lens currently on screen
  - a per-pixel composite driven by world position reconstructed from depth, generalising the Prism Lantern path
  You may find a better one.
- **Screen-space Lenses must work per region:** ASCII, Handheld, Late-90s Console, Watercolor and the outline-based Lenses. A Handheld realm is low-resolution four-shade pixels even when it covers only part of the screen. An ASCII realm is glyphs only where the ASCII realm is. Look closely at the edges where two screen-space Lenses meet, so neither one bleeds into or eats the other.
- **The sky, sun, clouds, weather, fog colour and lighting mood follow the camera's realm,** blending smoothly over a few seconds as the player crosses a border. Distant realms seen across a border keep their own surface style under that sky.
- **Entities take the Lens of the realm at their feet:** creatures, townsfolk, bosses, dropped items and the player's held item. A creature walking across a border visibly changes style as it crosses, with a short shimmer.
- **The UI skin follows the player's realm,** with a transition when the player crosses.
- **Performance at 1920×1080, High preset, render distance 12, on an RTX 3090:**
  - **Frame rates:** at least 45 fps with up to three realms on screen, which should be the usual case, and at least 30 fps in the worst case of four or more.
  - **Ways to get there:** cull each Lens's draw to the chunks of its realms plus a margin, skip Lenses with no pixels on screen, and render far-off realms more cheaply.
  - **Bench:** measure all of it with `/bench`, extended to fly a path that crosses borders.

### The borders (make them beautiful, not a straight seam)
- **Each block belongs fully to one realm.** Near a border, use a band about 8–16 blocks wide where membership is decided per block by seeded noise. The border is then a jagged mosaic of whole blocks in two styles, which looks like part of the world, not a screen-space wipe.
- **A subtle prismatic shimmer** runs along the exact border surface. It is more visible when you look along it, and in the air above it as you approach, reusing the Prism Sweep rim's look at low intensity.
- **No gaps, holes or double-drawn geometry along borders.** No depth fighting where two Lenses that displace vertices differently meet (Claymation lumps, console vertex snapping). Decide a rule and verify it with close-up renders.

### Sound
- **Music:** the shared themes swap to the arrangement of the realm the player is in, on the next bar after crossing.
- **Ambience:** crossfades with the realm.
- **Foley:** each sound takes the style of the realm where it happens. A block broken in a Papercraft realm sounds like paper, even when the listener stands in a Neon realm.

### Playing with realms
- **Arrival card:** entering a realm shows its name as a title card, drawn in that Lens's own UI style.
- **Realm Atlas:** a map screen (M) showing explored realms in their colours and with their names, and the player's position.
- **Milestones:** one for visiting all twelve realms, and the lore tablets reference the realms.
- **The old global Lens switch stays,** but only as a setting called "Unify the world in one Lens", off by default, for photos and accessibility. The Prism Lantern still works, and now lets a builder project one realm's Lens over another.
- Everything else in the game must keep working: survival, crafting, villages, bosses, dimensions, saving and the rest.

## The 90-second trailer (what `renderAt` plays)

The trailer is the real game engine running scripted shots, as before, showing a world made of realms:
- **0–8 s:** dawn in the Classic Pixel home realm, in a plains village. The title PRISMHOLD assembles from blocks.
- **8–22 s:** one unbroken drone flight across at least four realms in a row, for example Classic Pixel, then a Watercolor meadow, a Woodblock cherry coast and a Photoreal forest. The world changes style beneath the camera at each border, and the sky and music follow.
- **22–32 s:** a high aerial view with five or more realms visible at once as a patchwork across the landscape. The camera then descends into one of them.
- **32–44 s:** life at a border. A walk along a border with the mosaic of blocks underfoot, a creature crossing the line and changing style, and rain falling across two realms at once.
- **44–56 s:** underground. A minecart ride that crosses from one realm into another (for example into the Neon depths), then a Blueprint canyon.
- **56–68 s:** bosses at the borders. At least one boss fight takes place across a realm border, so the boss changes style mid-attack. For example, the Bramble Matriarch charges out of the Papercraft jungle into the Claymation badlands.
- **68–80 s:** the Pale Reach. Six Lantern Spires in six different Lenses, and the Pale Sovereign flying through them, changing style each time.
- **80–90 s:** a long pull-back at dusk revealing the realm patchwork to the horizon, then an end title made in code.

**Rules carried over from the original:**
- **Pacing:** cut on the beat, keep every shot readable for at least about 1.5 s, and move the cameras like real ones.
- **Determinism:** each shot starts from a fixed state and simulates at a fixed 20 ticks per second. `renderAt(t)` re-simulates from the shot start and waits for every chunk in view. The same `t` always gives the same image.

## Inspection during development (required)

- **Borders:** render close-ups of every Lens pair that actually borders in your realm map, from inside each side and along the line. Look for seams, holes, bleeding, depth fighting, flicker and wrong-Lens pixels.
- **Wide views:** render wide shots with four or more realms on screen and judge whether the patchwork reads as one beautiful world, not as twelve games pasted together.
- **Motion:** use frame strips to check border crossings for popping, flicker in the screen-space Lenses, and sky or music transitions that snap.
- **Regressions:** re-run the full previous test suite and fix anything the realms broke.

Record what you found and fixed in `NOTES.md`.

## Pure code only (unchanged)

Every block, texture, creature, animation, effect, sound and piece of UI is generated by code at runtime, and three.js is the only external dependency. Not allowed:
- image, audio, video, model, HDRI or font files
- samples or recorded impulse responses
- base64 or data-URI blobs, or pre-baked data tables (small hand-written definition tables are fine)
- anything made by another tool or AI model and pasted in
- noise, physics, pathfinding, UI or audio libraries
- three.js addons that need an asset file
- `Math.random` in generation, simulation or the trailer

The game stays original. It must contain no names, creatures, textures, logos, UI art, sounds or music from any other game, and no imitation of any real console's hardware design or screen palette.

---

## Delivery

Work ONLY inside `{{FOLDER}}`. Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Other renders may be running on this machine's GPU at the same time, so expect it to be shared.

1. `prismhold-realms.html`, the single self-contained file.
   - **Dependencies:** three.js only, pinned on jsdelivr or unpkg via an import map.
   - **Opened normally:** the full game.
   - **`window.renderAt(t)`** renders the 90 s trailer frame for time `t` deterministically, and may return a Promise.
   - **`window.renderAudio()`** returns the trailer's soundtrack as 48 kHz stereo float PCM, identical on every call.
2. `prismhold-realms.wav`: 48 kHz, stereo, 24-bit, exactly 90.0 s.
3. `prismhold-realms.mp4`:
   - **Picture:** 1920x1080, 60 fps, exactly 90.0 s (5400 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`.
   - **Sound:** AAC 320 kbps, 48 kHz stereo, starting at frame 0. Mix to about -16 LUFS integrated, with true peak at or below -1 dBTP, measured on the final AAC.
   - **Capture:** frame by frame through `renderAt` on the real GPU (not SwiftShader), with the frames piped into ffmpeg. Never screen-record in real time.
4. `realm_atlas.png`: a top-down map of at least 4,096 × 4,096 blocks around spawn for the default seed. Each realm is coloured and named, with biome shading, the borders drawn, spawn marked, and a legend of the twelve Lenses.
5. `border_matrix.png`: one close-up tile for each pair of Lenses that border each other in that map, each showing the block mosaic and the shimmer, labelled.
6. `stills/`: at least 24 PNGs at 1920×1080, covering:
   - every realm from inside
   - at least six different borders
   - a five-realm patchwork aerial
   - a creature mid-crossing
   - each boss
   - the Pale Reach spires
   - the Realm Atlas screen
   - a realm arrival card
7. `tests/`: the previous suite, all still passing, plus new tests:
   - **Realm map:** the same seed gives the same realm map and hash, every Lens is within 2,000 blocks of spawn, and no two neighbours share a Lens.
   - **Rendering:** the correct Lens per pixel at a known border view, checked by sampling.
   - **Crossing:** entities change Lens when they cross a border.
   - **Sound:** the music arrangement and the UI skin change on crossing.
   - **Screens and settings:** the Realm Atlas, and the "Unify" setting.
   - **Performance:** fps with three or more realms on screen.
   - **The trailer:** `renderAt` determinism.
8. `FEATURES.md`: the previous ledger, with the realm features added. Each feature is marked as working, partial or missing, with how it was tested.
9. `NOTES.md`:
   - **What changed and why:** the realm map design and its Lens pairings, the multi-Lens renderer, and the border rules
   - **The inspection log**
   - **Results:** test results, and `/bench` numbers for single-realm and multi-realm views
   - **Logistics:** the exact render commands, honest limitations and the total build time
   - **The owner's request:** state that this version was made at the owner's request to turn the global Lens switch into biome-like Realms, and that the original build was kept

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly:
- **Wonder:** does crossing a border feel like a moment of wonder?
- **Coherence:** does a wide view with many realms look like one coherent, beautiful world?
- **Craft:**
  - Is every border clean, with no seams, flicker or wrong-Lens pixels?
  - Do the screen-space Lenses hold up when they cover only part of the frame?
  - Is the game still smooth and still fully playable?

You cannot listen to audio, so check the sound by measurement: spectrograms of each section, loudness and true peak, clicks and silence. Also measure how closely the music's arrangement changes land on the bar after each crossing in the trailer.

Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (the start, every ~3 s and the end), and run all tests one last time on the final build.

Final reply:
- absolute paths to `prismhold-realms.html`, `.wav`, `.mp4`, `realm_atlas.png` and `border_matrix.png`
- ffprobe stats for both streams, plus the measured loudness and true peak
- the test pass count, and the `/bench` fps (single realm, three realms, worst case)
- the feature ledger totals
- a 3-5 line summary
- the total build time
