Create a single self-contained HTML file using three.js that renders "Seven Wonders Slices". It shows the Seven Wonders of the Ancient World as one vast disc floating above the clouds, cut like a cake into seven wedges. Each wedge holds one wonder in its own real landscape, at true scale, on a late-summer evening in 240 BC. You can fly around the disc and zoom in, and it ships with a 40-second vertical film.

**The story.**
- **Why 240 BC.** It is the only stretch of history when all seven could be seen at once. The Colossus of Rhodes stood only from about 280 BC until an earthquake threw it down in about 226 BC. The Lighthouse of Alexandria was barely half a century old.
- **The moment.** It is the year of the 135th Olympic Games, and the Nile is in flood.
- **The disc.** The wedges float a little apart and breathe slowly, so their cut faces show what lies beneath each wonder.
- **The flight.** One continuous drone flight circles from wonder to wonder, then pulls back to the whole disc in the sunset.

Make it as mind-blowing as is physically possible: photoreal and packed with an enormous amount of detail, like aerial footage of a real place no camera ever saw. Detail is the whole point of this build: read "Detail, everywhere" below before you start, and spend most of your time on it. And make it honest, following "The law".

## No text

- **Nowhere on screen.** No captions, titles, labels, numbers or watermarks, in the film or on the live page.
- **Live-page controls** are icons only: a play triangle, a thin loading ring and unlabelled controls.
- **Nothing in the world reads as writing.** No hieroglyphs, cuneiform, Greek inscriptions or stamped bricks. Decoration is figures and patterns only.
- **Check every still at full size.**

## The hook

This film will be posted on X, where people decide in a second whether to stop scrolling.

**Frame 0 is the thumbnail.** It must be one of the three best images in the film.
- The Lighthouse of Alexandria fills the upper two-thirds. Its fire is blazing, and its beam sweeps across the gap between wedges.
- The beam lights the Alexandria cut face, where the harbour hangs in section like an aquarium wall: fish, a sunken ship and the Lighthouse's foundation blocks.
- Sails, gulls and the breathing gap are already moving.
- Never open on a fade from black, a title, empty sky or darkness.

**The first five seconds.**
- **By 1.0 s:** the beam swings across the camera and ships slide out of the harbour. The beam is a soft shaft through haze, never a full-frame flash.
- **By 5.0 s:** the camera has risen over the rim, and the whole breathing disc lies below.
- **From then on:** something new every 3 seconds at most, and a finale that tops the opening.

**Colour.** Vivid and many-hued: white marble, gold, bronze, blue glazed brick, green floodplain, turquoise harbours, a peach-and-violet sky. Sample every 6th frame in HSV and count the 30° hue bins holding at least 3% of pixels with saturation ≥ 0.35 and value ≥ 0.25: at least 4 bins and mean value ≥ 0.30 in the first 5 s, at least 3 bins and ≥ 0.25 after. Save `hook/colour.json` and fix every failing second.

**Phone test.** Save frame 0 and the 2.0 s frame at 432×540 as `hook/phone_0s.png` and `hook/phone_2s.png`; redesign the opening if they are not instantly striking at that size. Keep the hero in the upper two-thirds and nothing important in the bottom 12%. No full-frame flash, nothing large flashing more than three times a second.

## The law

1. **True scale, in metres.**
   - The disc is about 4,200 m across, and each wedge about 500 m thick.
   - People are 1.6–1.75 m tall, and a trireme is about 37 m long.
   - The wonders keep their real sizes: the Great Pyramid about 146.6 m high on a 230.3 m base at about 51.8°, the Lighthouse over 100 m (cite your estimate), the Mausoleum about 45 m, the Colossus about 33 m, the seated Zeus about 12 m. Landscapes too big for a wedge are compressed like a relief model.
   - Measure the finished heights from your geometry, and record them beside the targets in `wonders/scale.md`.
2. **As historians reconstruct them.**
   - Build each wonder from the ancient descriptions (Herodotus, Strabo, Diodorus, Pliny the Elder, Pausanias and the text attributed to Philo of Byzantium) and from modern reconstructions. Cite them in `wonders/sources.md`.
   - Where scholars disagree, choose the best-supported view and say so in NOTES.md: at least the Colossus's site and pose, the Lighthouse's crowning statue and the bronze mirror only much later writers describe, and whether the Hanging Gardens existed at Babylon (some argue Nineveh).
   - **Never build the Colossus straddling the harbour mouth.** That is a later myth.
3. **240 BC, not "antiquity".**
   - Alexandria is under Ptolemy III, with masons at work on his new Serapeum (cite it).
   - Babylon is past its height under Seleucid rule, but still lived in.
   - The Games are under way at Olympia.
   - No stirrups, lateen sails, domes or later buildings.
4. **The cut faces are real ground,** built from each site's geology and archaeology as listed below. Record them with sources in `wonders/cutfaces.md`.
5. **One sun,** just above the western horizon, lights every wedge from the same side. The Lighthouse fire is the only flame bright enough to throw a beam through the haze.

## The disc

- **Seven equal wedges** of about 51.4° each. Gaps of 30–60 m between neighbours show both cut faces. The gaps breathe out to about 90 m and back on a 20-second cycle, exactly twice in the film. Each wonder stands toward its wedge's outer rim.
- **The undersides** taper into broken rock, hanging roots and dripping water. The Nile, the Euphrates, the Cayster and the Alpheios pour off the rim as waterfalls that break into mist.
- **The centre** is an opening about 150 m across, with a molten core glowing inside it. It lights the inner faces from below and sends up shimmer and embers.
- **Below** is a cloud sea, lit gold and peach on top.

## The seven wedges

Clockwise from Alexandria.

1. **Alexandria.**
   - Pharos island, joined to the city by the Heptastadion causeway, about 1.2 km long.
   - The Lighthouse in three tiers (square, octagonal, round), with a statue on top and a great fire.
   - Crowded twin harbours, colonnaded streets, and scaffolding on the Serapeum.
   - **Cut face:** the harbour's water column, with fish and an amphora-laden wreck. The Lighthouse's foundation of huge granite and limestone blocks is bedded into the rock.
2. **Giza.**
   - The Great Pyramid in smooth white Tura limestone with a crisp apex. Khafre's pyramid, and Menkaure's with its red granite lower courses. The queens' pyramids, the causeways and the Sphinx.
   - The flooded Nile valley, with villages standing on mounds like islands and boats sailing over drowned fields.
   - **Cut face:** the radial edge passes through the heart of the Great Pyramid. It shows, in their real places:
     - the Descending Passage and the Subterranean Chamber
     - the Ascending Passage, the Grand Gallery and the Queen's Chamber
     - the King's Chamber with its sarcophagus and the relieving chambers above it
     - the shafts
     - the void found by muon imaging in 2017, shown as an empty space of unknown purpose
   - **Below:** Eocene limestone full of coin-shaped nummulite fossils (Strabo took them for petrified lentils), and Nile silt over sand.
3. **Babylon.**
   - The Euphrates running through the walled city.
   - The Ishtar Gate in deep blue glazed brick with yellow-and-white aurochs and dragons, and the lion-lined Processional Way.
   - The Hanging Gardens: terraces of full-grown trees. Water is raised from the river by screws, as Strabo describes, and spills down from terrace to terrace.
   - **Cut face:** the mound's stacked mudbrick layers of earlier Babylons, and the river in section. The terraces open to show the layers Diodorus describes (reeds in bitumen, baked brick, sheets of lead, then deep soil), with the screw shafts rising through them.
4. **Ephesus.**
   - The Temple of Artemis in white marble on its marshy plain by the Cayster.
   - A forest of Ionic columns: Pliny counts 127, each about 18 m tall. Life-size figures are carved on the lowest drums of the front columns, and the mouldings are painted.
   - The city on the hills, and its harbour slowly silting up.
   - **Cut face:** marsh mud. Beneath the platform lie the trodden charcoal and fleeces that Pliny says were laid on the marshy ground. Beneath those lie the burnt remains of the older temple, lost to fire in 356 BC.
5. **Halicarnassus.**
   - The city rising around its harbour like the seats of a theatre, as Vitruvius described it.
   - The Mausoleum: a high podium wrapped in friezes, an Ionic colonnade, a stepped pyramid roof and a marble four-horse chariot on top, all of its sculpture painted.
   - **Cut face:** the burial chamber in the rock beneath, its stair sealed by one great block, as the excavators found it (cite them), set in the site's real bedrock.
6. **Rhodes.**
   - The walled city, its ship sheds and its harbour.
   - The Colossus of Helios on a white marble pedestal beside the harbour entrance. Its crown is radiant and its bronze glows in the low sun.
   - It was made by Chares of Lindos and paid for with the siege engines Demetrius abandoned in 304 BC.
   - **Cut face:** the wedge's edge slices through the pedestal and one leg like a museum cutaway. It shows the bronze skin, the iron armature and the stone columns weighting the core, as the text attributed to Philo describes.
7. **Olympia.**
   - The sanctuary under its wooded hill.
   - The Doric Temple of Zeus, roof cut away, so the seated gold-and-ivory Zeus reads from above. He holds a winged Victory and an eagle-topped sceptre, on a throne of gold, ebony and ivory.
   - In front of him, a black stone floor with a raised marble rim that holds olive oil, as Pausanias records. It mirrors him.
   - The Games: packed earth banks as a footrace finishes, chariots rounding the hippodrome turn, and smoke from the great altar of ash.
   - **Cut face:** river gravels and silts, and under the altar a dark layer of ash full of votive bronzes and tripods.

**Life everywhere, from frame 0.**
- Ships under sail and oar, Nile boats, ox carts and donkey trains.
- Markets, processions and builders.
- Birds, and dolphins off Pharos.
- Water and smoke drifting in one shared wind.

Hide every route reset behind buildings or terrain.

## Detail, everywhere

An earlier build of this prompt failed on detail. Its houses were plain boxes, the Hanging Gardens a brick block topped with green blobs, the temple columns bare cylinders, the Pyramid's cut face a flat plane with brown stripes, the harbour floor a scatter of green cubes, and the Colossus and Zeus crude figures. It looked like a quick game prototype. Do the opposite: put a ton of detail into every metre of every wedge.

- **No placeholders, anywhere.** No plain boxes for houses, bare cylinders for columns, cones or blobs for trees, flat planes for walls or ground, cubes for rocks, or mannequins for people. If something would look like a primitive from 30 m, it is not finished.
- **The wonders are hero models,** each modelled down to about 10 cm:
  - every course of masonry and its joints, with chipped edges and weathering
  - columns with real bases, fluting, entasis and capitals (Ionic volutes, Doric echinus and abacus), carrying full entablatures: architrave, frieze, triglyphs and metopes, cornice
  - stairs, doorways, windows and roof tiles with real depth
  - sculpture with true anatomy and drapery: the Colossus, Zeus and his throne, the Mausoleum's friezes and chariot team, the Artemision's carved drums, the Ishtar Gate's raised-relief aurochs and dragons brick by brick
  - Model them properly in code: lathes, extrusions, sweeps, displacement, and signed-distance sculpting meshed to tens of thousands of triangles or more per figure. Never stack primitives.
- **The cities are real cities.** Each holds thousands of buildings, and every one is a variation: footprint, height, courtyard, roof form and tiles, eaves, doors, windows, awnings, rooftop clutter, plaster colour and wear. Lay them out on each city's real plan: Alexandria's grid, Rhodes' grid, Babylon's walls and canals, Halicarnassus' terraces. Streets have paving, market stalls, carts, wells, washing lines and shade trees.
- **The land is real land:** eroded terrain with gullies and rock outcrops, fields with crop rows and irrigation ditches, palm groves with individual fronds, olive groves, cypresses, vineyards, reeds and papyrus, and tracks worn by feet and wheels.
- **Life in the thousands:** at least 10,000 animated people across the disc in varied period clothing, plus oxen, donkeys, camels, horses, dogs, goats, birds and fish. Ships have planked hulls, oars, rigging and sails that fill with the wind.
- **Water:** wakes, foam lines, surf on the rocks, reflections of the wonders, and clear shallows over visible seabeds.
- **The cut faces are the richest parts of all.** Show true stratigraphy with dozens of layers, each with its own grain, colour and inclusions: roots, burrows, potsherds, fossils, bones, and water seeping and dripping.
  - The Pyramid's section cuts through every individual block course. Its passages and chambers are real 3D voids at their true dimensions, with the granite plugs, the Grand Gallery's corbelled ceiling and the King's Chamber's granite beams.
  - Alexandria's harbour wall teems with schools of fish, seagrass, sponges and rocks, and the wreck has ribs, planks and spilled amphorae.
- **Surfaces** have texture at three scales (shape, pattern and grain), all generated in code. Apart from the sky and calm sea, no flat, featureless patch covers more than about 2% of any frame.
- **Detail at every distance.** Wide shots read as dense, crowded and real, never as coloured patches. Close up, fly the camera to 30 m from each wonder, each city and each cut face: if anything looks plain, smooth, repeated or toy-like, add detail until it doesn't.
- **Afford it** with instancing, GPU-generated geometry, LOD and texture atlases. The finished scene should hold millions of instances and tens of millions of triangles. Record the instance and triangle counts per wedge in `wonders/detail.md`.
- **Spend the time.** Most of this build is detail. Once the first complete film renders, make at least three more full detail passes over all seven wedges, comparing close-up stills before and after each pass.

## The look

- **Real aerial footage at golden hour:** long soft shadows, a deep-blue-to-peach sky over a glowing cloud sea.
- **Physically based materials, generated in code:** limestone casing, marble, painted sculpture, patinated bronze, glazed brick and mudbrick, and water with Fresnel reflection, refraction and foam.
- **Grade:** aerial perspective, contact shadows, ambient occlusion, AgX or ACES, bloom only on the fire, beam and core, fine grain, rendered at 1.5× or higher and downscaled.
- **Never voxel, toy-like or tilt-shifted:** it must read as kilometres, with detail at every distance down to people and ripples at 10–30 m (LOD without popping, instancing, culling, logarithmic depth).

## The film, second by second

One continuous camera move with no cuts, 1080×1350 at 60 fps, exactly 40.000 s. Times are targets, ±0.5 s.

1. **0.0–5.0 s:** frame 0. The beam sweeps past as the camera rises along the Alexandria cut face, past the wreck and over the rim, to the whole breathing disc.
2. **5.0–11.0 s, Giza:** low over the flooded Nile, up the glowing white face of the Great Pyramid, then down the cut through its heart: the Grand Gallery, the King's Chamber and the void.
3. **11.0–16.0 s, Babylon:** through the blue Ishtar Gate and up the Hanging Gardens as the screws turn and water spills down.
4. **16.0–20.0 s, Ephesus:** into the forest of columns, past the carved drums, then a glimpse of the charcoal-and-fleece foundations.
5. **20.0–24.0 s, Halicarnassus:** up the stepped roof to the marble chariot, with the theatre-shaped city below.
6. **24.0–29.0 s, Rhodes:** past the Colossus's sunlit face as a ship slides by, then along the cutaway leg.
7. **29.0–35.0 s, Olympia:** over the stadium as the runners finish, then down through the roof to Zeus, trembling in the oil.
8. **35.0–40.0 s:** rise over the whole disc as the gaps open wide, then swing round to Alexandria. The last frame matches frame 0.

**The camera path:**
- A smooth spline, so velocity and acceleration never jump.
- A level horizon, banking no more than 15°.
- No clipping, and always a clear subject.

## Sound

All synthesized in code and deterministic: seeded noise only, with no samples, speech or text-to-speech.
- **The theme.** An original theme on ancient-sounding instruments built in code: lyre, kithara, a soft aulos, frame drums and harp.
- **Each wedge colours it as the camera passes:**
  - Egypt: a sistrum shimmer.
  - Babylon: low harp and drum.
  - Rhodes: brass-like swells for the Colossus.
  - Olympia: the crowd's roar rising into the music.
- **Underneath,** quiet and low-passed: the sea, the wind and the Lighthouse fire.
- **The loop.** The music ends on the downbeat of its own first bar, so it loops seamlessly.

**Keep it pleasant.** People hear this loud on phones, and nobody can listen during the build.
- **Musical:** consonant, warm harmony.
- **Soft edges:** attacks and releases of a few milliseconds at least. Low-pass bright oscillators, and use no raw square or sawtooth waves.
- **Nothing shrill:** no steady tone above 2 kHz for more than half a second, and no harsh 2–5 kHz resonance.
- **Low end:** sub-bass below 60 Hz only for big moments.
- **Master:** −14 LUFS integrated (±1), true peak at or below −1 dBTP, no clipping.

Save ffmpeg's `ebur128=peak=true` summary as `audio_report/loudness.txt` and a spectrogram as `audio_report/spectrogram.png`. Fix any steady high tones or clicks it shows.

## The live page

- **Start:** one soft play icon. A click plays the film with sound in a centred 4:5 frame.
- **Explore mode** starts when the film ends, or on `E`:
  - Drag to orbit, and right-drag to pan.
  - The wheel zooms toward the cursor, from the whole disc down to 3 m, never passing through anything.
  - `1`–`7` fly to each wonder, `0` returns to the disc, and `C` dives toward the core.
  - `B` toggles the breathing.
  - `T` replays the film, and Space pauses.
- **Performance:** at least 40 fps at 1080×1350 on this PC's GPU (name it in NOTES.md), and ready within 20 s.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. **`seven-wonders-slices.html`:** one self-contained file.
   - The only external dependency is three.js (core plus `examples/jsm`), at an exact pinned version from jsDelivr or unpkg, loaded via an import map.
   - Everything else is generated in code: no downloaded models, images, HDRIs, fonts or audio.
   - With `?render=1` it shows no UI and exposes:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, for t from 0 to 40 s, which poses everything and renders exactly one frame. It must not depend on the wall clock or on earlier frames, so the same t always gives the same image.
     - `window.renderAudio()`, a promise for the full 48 kHz stereo soundtrack, rendered offline and deterministically.
2. **`seven-wonders-slices.mp4`:** rendered from that file.
   - **Format:** 1080×1350, 60 fps, exactly 40.000 s (2400 frames).
   - **Video:** H.264 High, yuv420p, BT.709, CRF 16 or lower, `-movflags +faststart`.
   - **Audio:** AAC-LC, 48 kHz stereo, 320 kb/s, from `renderAudio()`.
   - **Capture:**
     - Capture frames at `t = frame / 60`, driving the machine's Chrome or Edge with a locally installed `playwright-core` or `puppeteer-core`, and pipe them into ffmpeg.
     - Never screen-record. Make the capture resumable in chunks.
     - Check that `WEBGL_debug_renderer_info` is not SwiftShader. If it is, try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed.
     - Render at 1.5× or higher and downscale.
   - Verify the result with `ffprobe`.
3. **`wonders/`:** `sources.md`, `scale.md`, `cutfaces.md` and `detail.md`. **`hook/`:** `colour.json`, `phone_0s.png`, `phone_2s.png`. **`audio_report/`:** `loudness.txt`, `spectrogram.png`.
4. **`stills/`:** 8–10 frames from the film: frame 0, the whole disc, every wonder, the Pyramid section, the Colossus cutaway, Zeus, and the last frame beside frame 0. **`stills/closeups/`:** one close-up of every wonder and every cut face from about 30 m, rendered from the live page.
5. **`NOTES.md`:** what you built, the debated points and your choices, the hook measurements, the controls, the render commands and the total build time.

**Critique your renders harshly** throughout: Would a stranger stop on frame 0? Is every frame packed with detail, or does anything look like a box, a blob, a bare cylinder or a flat plane? Can every wonder be named from the whole-disc shot? Does the Colossus stand beside the harbour, and are the heights true? Do the cut faces look like real ground, with the Pyramid's chambers in their real places? Any text? Does it look like real aerial footage, with something new every 3 seconds? Fix z-fighting, popping, clipping, aliasing and motion jumps, confirm the same t renders the same image, review the encoded video every second, and watch it at full speed.

**In your final reply, give:**
- both absolute paths
- the `ffprobe` resolution, fps, frame count, duration, file size and audio stream
- loudness and true peak
- the fewest hue bins and lowest brightness, for the first 5 s and overall
- the as-built heights
- the instance and triangle counts for the whole scene
- the mean pixel difference between the last frame and frame 0
- the controls
- a 3–5 line summary
