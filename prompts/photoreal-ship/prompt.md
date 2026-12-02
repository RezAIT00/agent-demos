Benchmark build task. Carry out the task below yourself, exactly as written and at the full quality bar: don't shorten it, skip deliverables or settle for a quick version. This run is your public showcase. Record the wall-clock start time first (e.g. run `date`) so you can report the total build time at the end.

Build a single self-contained three.js HTML page: **Storm Petrel**. It is a photorealistic three-masted sailing ship on the open ocean, detailed down to the last rope, with a full interior you can go inside. Around it is an ocean so real it could pass for footage. The weather changes from calm to fog to a full gale and back, and time runs from day to night so we see the ship lit by its own lanterns, by lightning and by the moon. Deliver it with a 60-second cinematic film and a soundtrack synthesized in code.

**The one goal is photorealism.** Every frame should be something a viewer could mistake for a still from a big-budget film shot at sea. Not stylized, not a "nice 3D render", not a game from ten years ago. Where you have to choose between showing more and showing it more convincingly, choose convincing.

The ship, its name, figurehead and crew are original. Don't copy a real named ship or one from any film or game.

## The ship: the *Storm Petrel*

A full-rigged merchant ship of about the 1860s, a fast clipper, built to real proportions and in real units (metres):
- about 65 m on deck, about 11 m beam, about 6 m draught; the main truck about 45 m above the waterline
- a black hull with a single ochre band along the gunports' line, and copper sheathing below the waterline
- three masts (fore, main, mizzen), square-rigged on all three, with a spanker on the mizzen and jibs and staysails forward

### The hull

- **Lines:** a fair, lofted hull from real station sections (a sharp clipper bow with hollow entry, a long run, a rounded counter stern), not a box or a stretched capsule. Sheer that rises toward bow and stern.
- **Planking:** carvel planks you can count, with the plank seams, butt joints, treenail heads and caulking lines visible up close. Wales and rubbing strakes stand proud of the hull.
- **Copper sheathing:** overlapping copper plates with nail rows, a waterline boot-top, and a weathered patina of brown, green and bright rubbed copper where waves scour it.
- **Bow:** a carved figurehead of a storm petrel with wings swept back along the cutwater; trailboards with carved scrollwork; hawse holes with anchor chain; catheads with two stocked anchors lashed in place; a bowsprit and jib-boom with martingale, bobstays, footropes and netting.
- **Stern:** a rounded counter with a row of stern windows (leaded panes, some lit from within at night), carved quarter badges, the ship's name *STORM PETREL* in carved, gilded lettering built as geometry in code, a rudder hung on pintles and gudgeons with its iron straps.
- **Weathering:** salt crust and white tide lines, rust streaks bleeding from iron fittings, scuffed paint at the gunwales, weed and barnacles near the waterline, darkened wet wood whenever spray or rain hits it, and drips and runnels running off afterwards.

### The deck

- Holystoned deck planks, bleached and worn paler along the walking paths, with pitch-black seams.
- Everything a working ship has, at the right size and in the right place: a double steering wheel with its binnacle and compass, a capstan and a windlass, hatches with gratings and tarpaulins, skylights with brass rods and glass, a deckhouse with the galley stovepipe, two ship's boats upside down on chocks, water casks lashed down, pin rails and fife rails full of belaying pins, coiled and flemished rope on the deck, the ship's bell on the fo'c'sle with its rope, buckets and fire buckets, a harness cask, chicken coops, a grindstone.
- Brass and bronze that shine where hands polish them and go dull and green everywhere else.

### Masts, spars and rigging (the hardest part: get it right)

- **Masts and spars:** each mast in its sections (lower mast, topmast, topgallant and royal) with tops, crosstrees, caps and trestle-trees; yards with their slings, parrels, footropes and stirrups; the spanker gaff and boom.
- **Standing rigging:** shrouds with ratlines all the way up, deadeyes and lanyards at the chainplates, futtock shrouds, backstays and forestays. Tarred black, tight and straight.
- **Running rigging:** braces, halyards, sheets, tacks, clewlines, buntlines and leechlines, in pale hemp, each running through real blocks to a belaying pin. **Every line starts and ends somewhere real.** Hundreds of lines in total; generate them from a rigging description in code, with a slight catenary sag on slack lines.
- **Sails:** courses, topsails, topgallants, royals, jibs, staysails and the spanker. Real sailcloth: visible seams between the cloths, tabling at the edges, bolt ropes, reef bands with reef points, corner patches and clews, translucency when the sun is behind them, darker and heavier when wet.
- **The sails must respond to the wind:** filled and drawing in a breeze, curved by the wind's real direction relative to the yards, luffing and shivering at the edges in gusts, flogging if they are let fly. Simulate or model the cloth so it moves; static billowed shapes are not enough.
- **Sail plan follows the weather, like a real crew would:** everything set in light airs; royals and topgallants taken in as the wind rises; topsails reefed in the gale; storm canvas only at the height of the storm. Furled sails are tied to their yards in neat bundles with gaskets.
- Rigging and fine lines must stay crisp and stable without shimmer or stair-stepping at 1080p. Use supersampling, thin-line anti-aliasing or whatever it takes.

### The interior (reachable by flying the camera in through the companionways, hatches, skylights and stern windows)

- **The captain's great cabin**, under the poop at the stern:
  - the stern windows with the wake and the weather outside, rain and spray streaming down the glass in the storm
  - panelled walls, a curved deckhead with beams and knees, a swinging oil lamp in gimbals, and a brass barometer and clock on the bulkhead
  - a chart table with a sea chart drawn in code (coastlines, soundings, a pencilled course line and fixes), parallel rules, dividers, a sextant in its open box and a chronometer
  - a bunk, a sea chest, bookshelves with fiddle rails, a decanter and glasses whose liquid tilts with the ship
- **The saloon and officers' cabins** off it, with a table and swinging tray.
- **The galley** in the deckhouse: an iron stove with pots, a steaming kettle, hanging pans that sway, a cook at work.
- **The crew's fo'c'sle**: hammocks slung in rows, all swaying together with the roll; sea chests, oilskins dripping on pegs, a lantern, off-watch sailors asleep.
- **The cargo hold**: casks, crates and bales lashed and chocked, dunnage, the pump wells, bilge water sloshing with the motion, a lantern hung from a beam, and daylight falling through glass deck prisms into the dark as coloured shafts with dust in them.
- **Everything aboard moves with the ship:** hanging lamps, hammocks, pans, liquids, loose rope ends. Nothing aboard is rigid against the ship's motion if it would swing in reality.
- **Interior light:** daylight through skylights, deck prisms and windows during the day; warm lantern light at night, with shadows swinging as the lamps swing; lightning flashes through the windows in the storm.

### The crew

- A crew of about 16 to 24: a helmsman at the wheel making small steering corrections; officers on the quarterdeck, one with a telescope; sailors hauling on braces together; a lookout on the fo'c'sle; in the storm, men aloft on the footropes reefing a topsail; the cook in the galley; off-watch men in hammocks.
- Real human proportions, clothes with folds, and oilskins that shine when wet. Hands on lines, spokes and rails; feet planted on a moving deck.
- **Characters must never break the realism.** Keep them at a believable distance, backlit, in silhouette, or half-hidden by rain and spray whenever close-up quality would fall short. A convincing figure at 20 m beats a doll at 2 m.

## The ocean (this is the centrepiece)

- **A real wave spectrum:** an FFT ocean in the style of Tessendorf, computed on the GPU in code (WebGL2 render-to-texture), from a wind-driven spectrum such as JONSWAP with directional spreading and swell. Use several cascades at different scales (for example about 500 m, 80 m and 10 m) so there are long swells, wind waves and fine ripples together with no visible tiling, all the way to the horizon.
- **Real physics:** deep-water dispersion (ω² = gk), choppy horizontal displacement so crests are sharp and troughs are broad, and wave heights that match the Beaufort scale for the current wind (for example a significant wave height of about 0.5 m in a light breeze and about 7 m in a severe gale).
- **Foam:** whitecaps where the surface folds (from the displacement Jacobian), streaky foam that persists, stretches and fades over time, and in the gale long white streaks of spindrift blown down the wind.
- **Shading:**
  - Fresnel reflection of the real sky and clouds, with reflection of the ship itself
  - refraction and depth-based absorption and scattering, so the water reads deep blue-green-black, not flat blue
  - subsurface glow in thin wave crests when the low sun shines through them
  - sun and moon glitter with the right size and spread for the surface roughness
  - micro-ripples and capillary detail up close, and a smooth, sky-reflecting surface at grazing angles in the distance
  - no visible repeating patterns, no seams between cascades, no stair-stepping near the horizon
- **The ship and the water interact:**
  - **Buoyancy:** the ship rides the same wave field. Sample the waves at many points along the hull and drive heave, pitch and roll from them physically, with realistic periods for a ship this size (a roll of about 10 to 14 s) and heel from wind pressure on the sails (about 5° to 15° to leeward under sail). It must never slide over the waves, sink into them or bob like a cork.
  - **Hull and water:** no water inside the hull, ever. The waterline wraps the hull cleanly, with a wet band above it.
  - **Bow wave and wake:** a bow wave and spray that grow with speed, spray bursting when the bow plunges into a sea, a Kelvin wake pattern trailing astern, and a foam trail that drifts and fades.
  - **In the storm:** green water over the bow that floods the deck and pours out through the scuppers and freeing ports, spray blowing over the whole ship, and water streaming from the rigging and the sails.
- **Above and below:** the camera can dip below the surface. Underwater: light shafts from the surface, absorption that turns the distance blue-green, the copper hull and rudder from below, the wake's bubbles, and the surface seen from beneath with total internal reflection. Handle the camera crossing the surface cleanly, including a half-in, half-out waterline view if you attempt it.

## Sky, weather and time of day

- **Atmosphere:** a physically based sky (Rayleigh and Mie scattering, with an ozone term) that gives correct colour at every sun height, including the deep blue hour and a real sunset gradient, plus aerial perspective so distant ocean and clouds fade into haze.
- **Clouds:** raymarched volumetric clouds with real lighting (silver linings, dark bases, light scattering through thin edges, cloud shadows moving across the sea), changing type with the weather: scattered cumulus in fair weather, a fog bank, a heavy grey overcast with low scud, towering storm cells, and breaking clouds as it clears.
- **Night:** a moon with correct phase lighting, a moonlight path on the water, stars and the Milky Way generated in code, and a believable night exposure: dark, but with the moonlit sea, sails and lanterns still readable.
- **Weather states, blended smoothly into each other**, each driven by a few physical parameters (wind speed and direction, cloud cover, visibility, rain rate) so the waves, foam, spray, clouds, sail plan, rain and sound all follow the same numbers:
  1. **Calm dawn:** light airs, a long low swell, a glassy surface, mist on the water and a low warm sun.
  2. **Fair trade wind:** a fresh breeze (Beaufort 5), whitecaps, scattered cumulus and the ship under full sail.
  3. **Sea fog:** visibility down to a few hundred metres, volumetric fog that the ship's lanterns and a distant lighthouse beam light up, with condensation dripping from the rigging.
  4. **Gale and thunderstorm at night:** Beaufort 9 rising to 10, breaking seas, horizontal rain, spindrift, lightning (branching bolts, cloud flashes, the whole sea and ship lit for an instant, and thunder delayed by the bolt's distance at 343 m/s).
  5. **Clearing:** the storm passes, the cloud breaks, the moon comes out, the sea is still big but no longer breaking, and the wake glows with bioluminescence.
- **Rain:** streaks with motion blur that catch the light, splashes and ripples on the sea, splashes on the deck, standing water and running water on the deck, the whole ship wet and reflective, and drops running down the cabin windows.
- **Lens and camera realism:** when the camera is in spray or rain, occasional water droplets on the lens that refract the scene and then run off; motion blur; depth of field where it is motivated; auto-exposure that adapts between night, lightning flashes and the bright interior lamps.

## Light on the ship (show it off)

- **Ship's lights at night:** a red port and green starboard running light with their correct arcs, a white masthead light, the stern lanterns, the binnacle glow on the helmsman's face, deck lanterns swinging on their hooks, and the warm glow from the stern windows, skylights and deck prisms spilling onto the sails, the deck and the waves.
- Light must behave physically: inverse-square falloff, soft shadows, volumetric halos in fog and rain, glints on wet wood and brass, and reflections broken up across the wave surface.
- **Other light sources:** lightning that lights everything at once and casts hard shadows; a lighthouse on a distant headland whose beam sweeps through the fog and the rain and across the ship; the moon; and the low sun, which backlights the sails, rigging and spray.

## The world around the ship

- The open ocean to every horizon. A rocky headland with a lighthouse appears in the fog section and the storm, far off.
- Life: an albatross gliding low over the swells using the wind (dynamic soaring), a few gulls near the headland, and dolphins riding the bow wave in the fair-weather section, if you can make them convincing. Leave them out if you can't.

## Rendering for photorealism

Use whatever it takes inside WebGL2 and three.js. For example:
- A linear HDR pipeline with physically based materials and image-based lighting from the live sky (re-render the environment as the sky changes).
- Soft shadows from the sun and moon (cascaded shadow maps or better), and local soft shadows from lanterns.
- Ambient occlusion (GTAO or SSAO), and contact shadows where ropes meet blocks and the hull meets the water.
- Screen-space reflections for the hull on the water and the wet deck.
- Volumetric lighting and fog (for example froxels or raymarching), and volumetric clouds.
- Temporal or supersampled anti-aliasing, motion blur, bloom, lens flare that is subtle, filmic tone mapping (ACES or AgX), colour grading per weather, film grain and dithering against banding.
- **The film may use heavier settings than the live page:** more samples, sub-frame accumulation for motion blur and soft shadows, higher-resolution reflections and clouds. Keep it deterministic.
- **Determinism:** `renderAt(t)` must give the identical image for the same `t` regardless of which frames were rendered before it. Anything with history (foam, wake, cloth, splashes, rain, the ship's motion) must be closed-form in time or re-simulated from a fixed earlier state with a fixed timestep.

**Pitfalls that ruin realism. Check for every one:** plastic or flat-blue water, visible tiling, waves passing through the hull, water inside the hull, a ship that floats above the waves or slides over them, ropes that don't connect, sails that ignore the wind, uniform CG-clean surfaces, perfectly straight unweathered edges, flat lighting, crushed black or grey nights, overblown bloom, aliasing on rigging, banding in the sky and fog, flickering foam, and toy-like characters up close.

## Inspection during development (required)

Visually inspect your work constantly to catch errors:
- render close-ups of every part of the ship (bow, stern, deck, each mast's top, each interior space) and look at them
- **water and hull:** render cross-sections and views from inside the cabins and the hold in heavy seas to prove no water appears inside the hull
- **rigging:** run an automated check that every rope ends at a block, pin, deadeye, cleat or spar, and render the rig from several angles to look for floating or crossing lines
- **back faces and holes:** render back faces in magenta and look for any
- **interpenetration:** hands through ropes and spokes, bodies through rails, sails through the rigging or each other, and the hull through the waves
- **motion:** check frame strips for popping, jitter, foam flicker, cloth explosions and broken loops
- **realism:** put your stills side by side and judge them honestly against what real ocean and real ships look like, from your own knowledge of real photography and footage. Name what gives each one away as CG, and fix it.

Record what you found and fixed in `NOTES.md`.

## Interactivity

- **Cameras:** orbit around the ship; a free-fly camera that can go anywhere, including inside the ship and under the water; and a walk mode on deck and below decks, with the camera riding the ship's motion.
- **Weather:** presets for the five states, a wind-speed slider (Beaufort 0 to 11), and controls for cloud cover, fog and rain.
- **Time of day:** a slider and presets for dawn, noon, sunset and night, plus the moon phase.
- **Cycle mode:** weather and time of day change automatically and continuously.
- **Lights:** toggles for the ship's lanterns, the cabin lights and the lighthouse.
- **Points of interest:** the figurehead, the bow wave, the helm, the main top, the captain's cabin, the galley, the fo'c'sle, the hold, the waterline, and underwater beneath the keel. Click one to fly there smoothly.
- A quality setting (performance, high, ultra), an fps readout, and a tidy UI built in code with CSS and SVG and no image files, plus a photo mode that hides it.
- On the high setting, the live page should run at 30 fps or better at 1920×1080 on an RTX 3090.

## Sound (all synthesized in code; spatial, following the camera)

Use Web Audio with HRTF panning, and no samples, audio files or libraries. It should include:
- the sea: the wash along the hull, the bow cutting through swells, waves slapping the counter, breaking crests, and the deep boom when the bow slams into a sea, timed to the visible impacts
- the wind: a breeze, and the gale howling and whistling in the rigging with pitch and intensity that follow the wind speed
- the ship: timbers creaking with the roll, blocks clacking, ropes groaning under load, the sails thundering when they shiver or flog, and the wheel's chains
- the weather: rain on the deck, the canvas and the sea, and thunder that follows each lightning flash after its real distance delay
- the ship's bell struck for the watches, with each strike timed to the visible clapper; a fog bell in the fog
- life: gulls near the headland, and the dolphins' breathing
- inside: the same world muffled by the hull, the lamp's chain creaking, the bilge sloshing, the stove crackling
- a restrained, cinematic synthesized score that rises with the storm and settles when it clears, mixed under the sound of the sea, with reverb matched to each space

## The 60-second film (what `renderAt` plays)

The film compresses a day and night at sea into one minute, with the weather and time of day changing continuously.
- 0-8 s: calm dawn. The camera skims just above a glassy swell into the low sun, then rises to reveal the ship under full sail in the mist.
- 8-18 s: fair trade wind at midday. Track along the hull from the figurehead and the bow wave, with dolphins if you have them, dip briefly below the surface beside the copper hull and come back up, then climb the rigging to the main top and look down at the crew on deck.
- 18-27 s: below decks. Down the companionway into the captain's cabin with sun through the stern windows and the swinging lamp, through the fo'c'sle with its swaying hammocks, and into the hold with light falling through the deck prisms.
- 27-35 s: up into a fog bank. The ship ghosts through the fog, the bell sounds, the lanterns glow in halos, and the lighthouse beam sweeps across the sails.
- 35-50 s: dusk falls and the gale builds into a night thunderstorm. Reefed topsails, breaking seas, green water over the bow, horizontal rain, lightning lighting the whole ship, the running lights and stern windows glowing. At least one shot low in a trough looking up as the ship rides over a huge crest.
- 50-60 s: the storm clears. The moon breaks through, a moonlight path runs across the still-heavy sea, the wake glows with bioluminescence and warm light spills from the stern windows. End on a wide shot of the ship under the moon with the first light of dawn on the horizon.
- The camera stays smooth and cinematic, and moves like a real camera: a helicopter, a drone, a camera boat or a handheld operator on deck. Cut only where it is motivated, with at most five cuts.

## Pure code only

Every piece of geometry, every texture, every character, every animation, every effect, every sound and the UI are generated by code at runtime. The only external dependency allowed is three.js. Not allowed:
- image, audio, video, model, HDRI or font files
- samples or recorded impulse responses
- base64 or data-URI blobs, or pre-baked data tables
- anything made by another tool or AI model and pasted in
- physics or audio libraries
- three.js addons that need an asset file (for example the stock `Water` example's normal-map image). Don't settle for three's stock `Water` or `Sky` examples at all: write your own ocean and atmosphere.

The UI may use installed system fonts through CSS. Note in `NOTES.md` how you kept it pure code.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Other renders may be running on this machine's GPU at the same time, so expect it to be shared.

1. `ship.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map.
   - Opened normally, it is fully interactive, with sound starting after the first click.
   - `window.renderAt(t)` (t in seconds) poses everything for time t of the 60 s film and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
   - `window.renderAudio()` (async) returns the film's soundtrack as 48 kHz stereo float PCM, produced by the same synthesis code the live page uses, and identical on every call.
2. `ship.wav`: the film's soundtrack, 48 kHz, stereo, 24-bit, exactly 60.0 s.
3. `ship.mp4`: rendered from that same file.
   - Picture: 1920x1080, 60 fps, exactly 60.0 s (3600 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`. No UI in frame.
   - Sound: the soundtrack as AAC 320 kbps, 48 kHz stereo, starting at frame 0. Mix to about -16 LUFS integrated, with true peak at or below -1 dBTP measured on the final AAC.
   - Capture video deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg (ffmpeg is on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu` on Windows, or run headed.
   - Render supersampled (e.g. 1.5-2x) and downscale for crisp edges and stable rigging.
4. `stills/`: 12-14 PNGs at 1920×1080:
   - the ship under full sail at dawn, and at midday in the trade wind
   - the bow wave and figurehead close up
   - the waterline, half above and half below, or an underwater view of the hull
   - the deck from the main top
   - the captain's cabin, the fo'c'sle and the hold
   - the ship in the fog with the lighthouse beam
   - the ship in the night storm lit by lightning, and in the storm lit only by its own lights
   - a low view from a trough up at a breaking crest with the ship on it
   - the moonlit clearing with the bioluminescent wake
   - one close-up of the rigging and sails against the sky
5. `tests/`: an automated Playwright script that drives the live page and proves each interactive feature works: orbit, free-fly, walk mode, every weather preset, the wind slider, the time-of-day presets and the moon phase, cycle mode, the light toggles, every point of interest, the quality settings and photo mode. Include its output and screenshots.
6. `NOTES.md`:
   - what you built, part by part: the ship, the rig (with the count of lines and blocks), the interior, the crew, the ocean, the sky and weather, the lighting and the sound
   - the key techniques, with the main parameters (the wave spectrum and cascades, buoyancy, cloth, clouds, atmosphere, lighting)
   - the inspection log: what you found and fixed, and your honest realism critique of the final stills
   - how you kept it pure code
   - the test results and the measured fps on each quality setting
   - the exact render commands, honest limitations, and how long it took

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly, as a VFX supervisor would at a final review.
- Would anyone mistake this frame for real footage? If not, what gives it away?
- Does the water have depth, the right colour and the right scale for a 65 m ship?
- Does the ship sit in the water and move with it as a real ship would?
- Is every rope where it belongs, and do the sails answer the wind?
- Does each weather state look and feel distinct and real, and are the transitions smooth?
- Is the night readable and beautiful, with the ship's own lights doing the work?
- Any floating props, interpenetration, water inside the hull, flat lighting, tiling, flicker, banding, aliasing or dead, static areas?

You cannot listen to audio, so check the sound by measurement instead:
- render spectrograms of every section as images and look at them
- measure loudness and true peak
- check for clipping, clicks, DC offset and unintended silence
- measure how closely the bell strikes, bow slams and thunder (after its distance delay) line up with the picture, and report the worst offset in milliseconds

Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s and end), and run the tests one last time on the final build.

Final reply:
- absolute paths to `ship.html`, `ship.wav` and `ship.mp4`
- ffprobe stats for both streams: resolution, fps, frame count, duration, audio codec, sample rate, channels and file size
- the measured loudness and true peak
- the test pass count and the measured fps
- a 3-5 line summary
- the total build time
