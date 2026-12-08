# Brief: recreate the 2017 "Sprite Cranberry" holiday ad, purely in code

You are recreating a 30-second animated TV commercial **shot for shot, as close to the original as you possibly can**, using **only code**. No downloaded or generated images, video, 3D models, textures or font files may go into the recreation. Every pixel has to come from code you write (geometry, shaders, procedurally generated canvas textures). **The one exception is sound: use the original ad's audio track, unchanged** (section 6).

Fidelity to the original is the whole point. Match the framing, camera moves, timing, colours, lighting and character staging of every shot. Don't make a loose "inspired by" piece and don't redesign it.

## 0. Reference material (already on disk, use it constantly)

Everything is in `{{FOLDER}}\reference\`:

- `original_ad_1080p.mp4`: the original ad (1920x1080, 24 fps, 30.0 s, with audio). Source: YouTube `cA0Mad-fTuo`, "Sprite Cranberry (4K)". Made by Aardman Nathan Love, 2017.
- `original_audio_16k_mono.wav`: its audio track.
- `frames_2fps\f_001.jpg ... f_060.jpg`: one frame every 0.5 s (f_001 = 0.0 s, f_002 = 0.5 s, ...).
- `keyframes\k_<seconds>.jpg`: 1280-wide stills at key moments.
- `contact_sheets\sheet_01..04.jpg`: 4x4 timestamped grids that cover the whole ad. `cut_points_detail.png` shows frames either side of tricky cuts.

**Look at these images yourself (Read tool) before you build each shot, and keep going back to them.** `ffmpeg`/`ffprobe` are on PATH, so pull any extra frames you need, e.g. `ffmpeg -ss 12.4 -i reference/original_ad_1080p.mp4 -frames:v 1 out.png`. Use the original's picture **only as reference and for side-by-side comparison**. Its video frames must never be loaded, sampled or traced by the recreation itself. Its **audio track is the only part of it that goes into your output** (section 6).

There is also a `recreation\` folder next to `reference\`. It is another agent's separate attempt at this same brief. **Don't open, read, copy or reuse anything from it.** Your work must be fully independent.

## 1. Deliverables

Put everything in `{{FOLDER}}\recreation_opus\`:

1. **`index.html`**: one self-contained page that plays the full 30.0 s ad at 1920x1080 (16:9, letterboxed to fit the window) with the original audio (section 6).
   - Use three.js (WebGL) for the 3D. Load it from a CDN at a pinned exact version (e.g. `three@0.170.0` from cdn.jsdelivr.net via an import map, plus its `examples/jsm` addons for EffectComposer, bloom, bokeh/DOF, etc.). No other external assets.
   - Drive everything from one master clock: `renderAt(t)` draws the exact frame for time `t` in seconds, deterministically. Seed any randomness, and don't let anything depend on wall-clock delta. Expose `window.renderAt` and `window.DURATION = 30`.
   - Include a Play button (needed for WebAudio), a scrubber, a shot/time readout you can toggle with `H`, and loop on end.
2. **`render.mjs`**: a Node script that renders the ad to **`recreation_opus/sprite_cranberry_recreation.mp4`** (1920x1080, 24 fps, 720 frames, H.264 + AAC):
   - Use Playwright or Puppeteer (install it locally in `recreation_opus/` with npm). Load the page, call `renderAt(frame/24)` for each frame, and capture the canvas.
   - Mux in the original audio track straight from `reference/original_ad_1080p.mp4` with ffmpeg (`-map 1:a`), trimmed to exactly 30.0 s. Don't synthesize any audio.
   - If headless WebGL is a problem, use headed Chromium or `--use-angle`; work it out and get it working.
3. **`recreation_opus/compare_side_by_side.mp4`**: original on the left, your render on the right (ffmpeg `hstack`, both scaled to 960x540, with a timestamp burnt in). This is for checking your own work and for the user.
4. **`recreation_opus/NOTES.md`**: a short list of what you built, the shot timing table you ended up with, and any known gaps.

## 2. Look and feel (applies to every shot)

- **Style:** Aardman-style "CG claymation". Stylised stop-motion puppets with oversized heads, slightly lumpy clay skin, chunky hands, big glossy eyes with heavy upper lids and sculpted brows. Clothing is **knit wool** with visible stitch texture and a soft fuzzy halo of fibres at the silhouette, which catches back-light. Build these textures procedurally: a canvas-generated knit/Fair Isle pattern plus a normal map, and a fuzz rim term in the shader or a fresnel shell mesh.
- **Lighting before the magic (0–16.9 s):** warm, dim, cosy. Fireplace orange (~2000–2500 K) and warm practical string lights. Deep red walls (≈ `#7a1616`–`#9b2420`), cream/ivory woodwork, evergreen garlands with red berries and pinecones. Strong orange rim light on anything near the fire.
- **Lighting after the hero arrives (16.9–30 s):** clearly **brighter, higher-key and cleaner**. White walls and ceiling get bright, reds and greens are more saturated, multi-coloured C9 string lights (red, green, blue, yellow, white) appear, and there's cold blue snowy night through the windows and front door. This shift is a key story beat, so make it obvious.
- **Camera language:** real-lens feel. Very shallow depth of field with big round bokeh balls from string lights (use the bokeh pass or your own DOF), filmic ACES tonemapping, bloom on flames, bulbs and LEDs, a mild vignette, subtle film grain, and slight motion blur on fast moves (accumulate sub-frames in render.mjs if you can). Shots are mostly low-to-eye-level and very close, like a toy-scale set.
- **Props seen throughout:** red brick firebox with three logs on a black iron grate and chunky stylised flames (write a flame shader: noise-displaced, yellow-white core to orange, with embers). A cream mantel with fluted pilasters and a carved rosette. Knit Christmas stockings (lime-green and burgundy, Fair Isle bands, pom-poms). A Christmas tree with warm C9 bulbs and striped red/gold/green baubles. Wrapped presents (red/green stripes, snowflake prints, green ribbons). A wall TV above the mantel showing an NBA-style basketball game. A red mini basketball hoop at the far right of the fireplace. Garlands with fern-like fronds.

## 3. Cast (build every one; reuse a rig/sculpt system with parameters)

Clay puppets built from code: lathe/capsule/sphere bodies, sculpted heads (displace a sphere with feature functions for nose, cheeks, brow ridge and lips), separate eyeball spheres with irises and animated eyelids, simple blend-shape or bone mouths so they can gape, grin and talk, and fingered hands. All skin is warm brown clay with subsurface-ish warmth (wrap lighting) and fine noise.

1. **Drone Kid (main boy):** small, big round head, short buzz cut, protruding ears, mischievous eyes. Charcoal knit turtleneck "ugly sweater" with a **Santa face** emblem (red hat, white beard, round face) and white Fair Isle bands. Grey trousers.
2. **Sister:** wavy bob hair, same charcoal Santa sweater, bored side-eye.
3. **Teen brother:** tall and lanky, high flat-top hair with a burnt-orange dyed top, same sweater, hand on hip.
4. **Auntie with the camera:** heavy-set, short hair, **lavender cat-eye glasses**, gold stud earring, chunky **green checked knit scarf**, fuzzy charcoal cardigan over a red/green ugly sweater. Holds a silver-and-black compact camera, and later a red lacquer folding fan.
5. **Sofa uncles:** a slim man in a **teal turtleneck** with round dark glasses, and a **bald man with a moustache in a purple quarter-zip** holding a basketball.
6. **Buffet trio:**
   - Woman in a two-tone **lavender/purple dress**, hair in a bun, big gold hoop earrings, gold bangles.
   - Man in the centre with a **dusty-blue knit beret**, **sparkly silver snowflake novelty glasses**, long locs, beard, and a white chunky sweater with a blue lower half.
   - Man on the right with a side-parted swoop haircut, **brown cardigan, white shirt, magenta tie**.
7. **Grandma:** tan/gold headwrap, red-brown glasses on a beaded chain, a **big pearl necklace**, beige striped cardigan over a lilac top. Holds the **cat**.
8. **Little girl:** hair in a bun with a **pink headband and bow**, red top with white fur trim, looking at a phone.
9. **The Hero** (in the original, a LeBron James caricature puppet; build a tall, broad-shouldered athlete puppet with a close-cropped hairline and full beard): **red knit hoodie with white snowflake pattern**, **white quilted puffer vest** with brown running-stitch seams and a zip, drawstrings with wooden toggles, the letters **"LBJ"** in dark brown on the vest's right chest, **light heather-grey knit joggers**, and dark **maroon/plum high-top sneakers** with tan accents. Confident smirk.
10. **Bulldog:** English bulldog, tan-brown and white, jowly, drooling, red collar with a bow. It sleeps, wakes with a snarl, and later sits upright.
11. **Cat:** brown tabby with huge round googly eyes and a pink nose.
12. **The Drone:** white quadcopter, four arms with white two-blade props (draw them as translucent motion-blur discs when spinning), **glowing blue LEDs** and a front camera lens. It always carries a **sprig of mistletoe with a red/pink bow hanging on a thread** underneath, swinging with pendulum physics.
13. **Background relatives** for crowd shots: varied ages, grey-haired elders, beanies.

## 4. Shot list (times from the original; confirm every cut with ffmpeg and match them to the frame)

Approximate cuts are at 1.88, 4.08, 5.67, 7.17, 9.83, 12.00, 14.33, 15.50, 16.92, 18.33, 19.50, 20.42, 22.58, 24.42, 25.92 and 27.17. Get the exact ones with `ffmpeg -i reference/original_ad_1080p.mp4 -vf "select='gt(scene,0.3)',showinfo" -f null -`. Some detected "cuts" are really fast camera moves, so check by looking.

| # | Time (s) | Shot |
|---|---|---|
| 1 | 0.00–1.88 | **Fire open.** Extreme close-up straight into the brick firebox: three crossed logs on a dark iron grate, bright stylised flames, glowing embers below, bright stocking hems just visible at the top edge. The camera **trucks right and cranes up**: a fuzzy dark sweater sleeve slides into frame right (~0.5 s), then the kids stand in front of the fire, silhouetted with orange rim light (~1.0 s, chest-height framing; stockings glowing above). It settles on Drone Kid's worried face (~1.5 s) with the siblings cut off at the frame edges. |
| 2 | 1.88–4.08 | **Posed family photo.** Medium-wide at eye level. The three siblings stand in front of the mantel: sister left, Drone Kid centre (shorter), teen right. The tree is on the left with warm bulbs, presents and the red hoop on the right. The TV above the mantel shows a pink-red oval "Sprite Cranberry" graphic. Drone Kid does a reluctant little wave. Sister looks bored, teen rubs his head and puts a hand on his hip. Small idle shifts like awkward kids posing. At ~3.4 s a huge blurry **grey knit cardigan arm** swings into the right foreground (Auntie). |
| 3 | 4.08–5.67 | **Reverse: Auntie takes the photo.** Medium close-up, centred. Auntie holds the compact camera at chest height and **raises it to her eye** around 4.8–5.0 s, eyebrows up, mouth talking ("say cheese" energy). Behind her on a cream sofa, out of focus: teal-turtleneck uncle gesturing (left), bald purple-zip uncle with the basketball (right), another relative leaning in between. Heavy bokeh of string lights. |
| 4 | 5.67–7.17 | **Chaos whip.** Fast handheld whip-pan, very motion-blurred, at head height through a crowd of relatives (blurred heads and beanies in the foreground). A young man **hoists a platter with a whole roast turkey and garnish** over his head, startled. Red walls, a wreath with pinecones, string lights. It should feel like the drone's flight path. |
| 5 | 7.17–9.83 | **Buffet disaster.** Medium shot, eye level, symmetrical. The buffet trio stands behind the table: purple-dress woman (left, holding an empty plate), beret guy (centre, putting broccoli on his plate with tongs), cardigan guy (right, holding a plate). On the table: **three chafing dishes with blue sterno flames underneath**, a stack of white plates, a red dish of green beans, a white dish of cranberries, a stack of cornbread squares, mac and cheese, and a cutlery caddy. Behind them: red wall, a window with cream curtains, evergreen swag with **red bows**, warm string lights across the top. **~7.9 s:** the drone rips through. The **roast turkey flips across the table** trailing steam, a ladle flies, food bounces. The woman catches orange food on her plate, the beret guy ends up with a broccoli floret in his mouth, and the cardigan guy recoils with a gaping mouth, hand on chest and other arm up. **8.5–9.8 s:** a thick grey **steam/smoke cloud** rolls across. The turkey lands back on its platter smoking, and the beret guy grins holding a fork and knife upright. |
| 6 | 9.83–12.00 | **Drone launch.** In front of the roaring fireplace with glowing stockings, Drone Kid **kneels beside a torn-open present** (red/green diagonal-stripe wrap, red and green tissue paper, a cardboard flap), holding a **grey twin-stick remote**. The **drone lifts out of the box** and rises past the stockings, blue LEDs on and mistletoe swinging. The kid follows it with a sly side-eye, then a scheming grin (~11.5 s), as the drone banks left toward the fire. Blurred foreground: a round wooden side table on the left, a red snowflake gift with green ribbon on the right. |
| 7 | 12.00–14.33 | **Mistletoe ambush.** Tight sofa close-up. Grandma (left) holds the cat, Little Girl (centre, behind) looks down at her phone, and Auntie (right) fans herself with the red fan, chatting. **~13.0 s** the drone descends from the upper right and hovers between Grandma and Auntie, with the **mistletoe dangling between their faces** and blue light flaring on Auntie's glasses. Auntie notices it, then **~13.9 s** Grandma and Auntie both jerk back with huge eyes, and the girl's eyes go wide. |
| 8 | 14.33–15.50 | **Tree strike.** Low angle looking up the Christmas tree (striped baubles, warm C9 bulbs). The drone zips past top right and the **cat launches from the left** in a spread-eagle leap onto the tree, which shakes. Background: red wall, bokeh string lights, the TV showing basketball, mantel candles. |
| 9 | 15.50–16.92 | **Bulldog.** Floor-level macro with very shallow depth of field. The **bulldog sleeps** on warm wooden floorboards under the tree, chin flat and **drool puddle** below, beside striped presents and a candy-cane toy. **Ornaments rain down** and bounce around him. The cat clings upside-down to the tree above. **~16.2 s** he jolts awake and **snarls/barks**, jowls flapping, as the first **white snowflake sparkles** appear in the air (the magic arrives). |
| 10 | 16.92–18.33 | **Hero at the door.** Low-angle medium close-up in the front doorway: honey-wood door frame, **arched transom and leaded-glass sidelights**, open door with an **oval leaded window**, **snow falling outside** in cold blue night. The Hero **chugs a Sprite Cranberry can** (16.9–17.4 s), lowers it, holds it up beside his face with a cocky smile and says the line (~17.8–18.3 s, mouth synced). **White magic ribbon swirls with twinkling star sparkles** whip around him. |
| 11 | 18.33–19.50 | **Wide entrance.** Low-angle wide from inside the living room. The Hero stands in the open white front door, can raised in his right hand, and with his left hand **catches the toppling Christmas tree by its gold star** (the tree lies diagonally across the right of frame). The bulldog sits looking up at him, the **cat tumbles through the air** (~18.9 s), ornaments are scattered on the floorboards, snow blows in, red curtains on the windows right, magic swirls everywhere. Out-of-focus chair at foreground left, armchair at foreground right. |
| 12 | 19.50–20.42 | **Tree rights itself.** Low angle looking up at the tree as it springs upright, lights blazing. Red wall and the TV (basketball) on the right. |
| 13 | 20.42–20.60 | **The transformation** (very short; it can share a continuous move with 12/14). A white glittering spiral ribbon sweeps up around the tree and the **baubles become hanging soda cans** (green Sprite cans, crimson Cranberry cans, silver cans), with a silver glitter star on top. Bright white room, red velvet curtains, frosted snowy windows on the left. |
| 14 | 20.60–22.58 | **Can spin.** The Hero in medium shot in front of the transformed tree **spins a can on his index finger** like a basketball, grinning and swaying. **~21.8 s** he swings it toward the lens and the can fills the left foreground (~22.0 s), label sharp, offering it to you. |
| 15 | 22.58–24.42 | **Buffet, fixed.** Same framing as shot 5, now bright and tidy: a **perfect glossy roast turkey** front and centre, snow outside the window. The beret guy **leans in grinning and grabs a can** (~23.0 s), and all three end up holding cans. **~24.0 s** all three **drink**. |
| 16 | 24.42–25.92 | **Pour insert.** Macro. **Clear glass tumblers with a holly-and-berry print** and ice sit on the mantel ledge beside knitted green leaves and burgundy pom-poms. A can tilts in from the top and **pours** fizzy clear soda with bubbles and splash. A clay hand **grabs a glass and lifts it** toward the lens (~25.4 s), racking focus. Background bokeh: the red hoop and string lights. |
| 17 | 25.92–27.17 | **Hero lounging on the mantel.** Medium shot. The Hero **reclines along the top of the garland-covered mantel**, head propped on his hand, legs stretched right, holding a can. The big TV behind shows a live basketball game (red-jersey player shooting, crowd). Grandma (left) holds a can and **leans in to kiss his cheek** (~27.0 s) because the **drone with the mistletoe hovers top-left**. Multicoloured string lights on a white wall. |
| 18 | 27.17–30.00 | **End card.** A continuous **pull-back** from shot 17's framing (27.1–27.6 s) to a wide group shot: the whole family around the fireplace raising cans and glasses. Can-ornament tree at left, Grandma, the Hero on the mantel, Sister, the teen spinning a basketball, Drone Kid perched on the red hoop stand with his remote (upper right), Auntie, Little Girl and the uncles. In the foreground, the out-of-focus backs of three heads on a red sofa (one holding a can). **From ~27.6 s** the white **logo lockup** sits centred over the fireplace and eases up slightly in scale until ~28.6 s (see section 5). **~28.7 s** the drone whooshes across the foreground right-to-left, huge and blurred. Hold to 30.0 s. |

Match the **acting**: every shot has small, constant, character-specific motion (blinks, eye darts, breathing, weight shifts). Nothing should look frozen. Make the motion stop-motion-ish: snappy poses with a little hold. You can step character animation on twos (12 fps) while keeping the camera and FX at 24 fps, like the original.

## 5. Branding elements (build them in code: SVG paths, canvas or shader)

- **The can:** crimson-to-burgundy gradient body with a silver rim and pull-tab. White bold italic "Sprite" wordmark. A small **yellow/green citrus "splash" swoosh** above the wordmark (the original's can logo has the yellow-green lemon-lime drop/leaf shape). The word "cranberry" in white lowercase underneath, and small spec text. Generate the label as a canvas texture wrapped on a cylinder. Make a green Sprite variant and a silver variant for the tree ornaments.
- **End-card lockup:** a white **spiky/jagged "splash" badge outline** (a wide shape with sharp leaf/flame points on the left and right and points at top and bottom, drawn as a thick white stroke), a heavy **bold italic, slightly rounded "Sprite"** wordmark in white inside it with ® at top-right, and **"cranberry"** in white lowercase rounded type below-right that breaks the bottom of the outline. Add a soft dark drop shadow so it reads over the busy scene. Trace the shape and proportions from `reference/keyframes/k_29.0.jpg` by eye and rebuild it as SVG path data in code. Legal line in small light grey at bottom centre: `©2017 The Coca-Cola Company.  All Rights Reserved.`
- **TV graphic (shot 2):** a pink-magenta oval badge with the white Sprite wordmark and "Cranberry", over a basketball-court picture.

## 6. Sound: use the original audio track

Use the original ad's soundtrack exactly as it is. Don't synthesize any music or sound effects.

- Extract it once without re-encoding: `ffmpeg -i reference/original_ad_1080p.mp4 -vn -c:a copy recreation_opus/original_audio.m4a` (AAC, 44.1 kHz stereo). It is the only non-code asset allowed in the output.
- In `index.html`, play that file in sync with the master clock (decode it to an AudioBuffer with WebAudio, or use an `<audio>` element). Play, pause, scrub and loop must keep sound and picture locked together with no drift.
- In `render.mjs`, mux it straight from the reference video (section 1).
- **Sync the picture to it.** The song is a jazzy holiday swing parody: *"It's the thirst… thirstiest time of the year. I have just one query: wanna Sprite Cranberry? The answer is clear. It's the thirst… thirstiest time of the year."*
  - The vocals run from about 7.6 s to 27.4 s. The music ends at ~29.3 s and the last 0.7 s is silent.
  - The Hero's "wanna Sprite Cranberry?" lands at ~17.8–18.3 s, and his mouth must lip-sync to it.
  - Find the exact hit points by analysing `reference/original_audio_16k_mono.wav` (envelope, onsets) and listening for them in the original video. Then line up every on-screen action with its sound in the track: the camera shutter (~5.0 s), the buffet crash (~7.9 s), the cat leap (~14.6 s), the bulldog bark (~16.2 s), the can crack and gulp (~17.0 s), the magic whooshes, the pour (shot 16) and the kiss (~27.0 s).

## 7. Process (do this; don't skip the verification loop)

1. **Study first.** Go through all 4 contact sheets, then the keyframes for each shot. Write a precise per-shot spec (camera position, lens focal length, focus distance, what's in frame where, as screen-space fractions) into `NOTES.md` before building.
2. **Build the shared world:** one living-room set (fireplace wall, tree corner, front door, buffet wall, sofa) laid out so the cameras can reuse it like a real stage. Then the character kit, then the props.
3. **Build shot by shot**, each with its own camera rig, lens, focus and animation keys, all on the master timeline.
4. **Verify against the original after every couple of shots:** render your frames at the same timestamps as `reference/frames_2fps` and put them side by side with the original (ffmpeg `hstack`, or tile pairs into one image), then **look at the pairs** and fix framing, scale, colour, lighting, timing and motion. Do **at least three full passes** over all 18 shots. The goal is that someone flicking between the two can recognise every shot instantly.
5. Make sure `index.html` runs smoothly in a browser (keep geometry instancing and shadow maps reasonable; aim for ≥30 fps live). The MP4 render can be as slow as it needs to be.
6. Render the final MP4 and the side-by-side, check that both play and that their durations are exactly 30.0 s, then write `NOTES.md`.

## 8. Rules

- Only code for the picture. No external images, video, models, fonts or HDRIs, and don't use the reference video's frames anywhere in the output. The original audio track (section 6) is the one allowed media file. The only allowed code dependency is three.js (and its addons) from a CDN at a pinned version. System fonts or hand-built vector paths only.
- Keep it deterministic and frame-exact so `render.mjs` produces the same output every run.
- Work autonomously to the end. If something is hard (fur, knit, the flame, bokeh), find a convincing code solution rather than dropping it.
- When you finish, reply with: the paths of `index.html`, the MP4 and the side-by-side video; total build time; how many verification passes you did; and an honest list of the shots that still differ most from the original.
