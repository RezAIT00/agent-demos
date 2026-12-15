# Every Pixel

[Watch the film](every-pixel.mp4) · [Open the live scene](every-pixel.html) · [Stills](stills/) · [Measurements](pixel/law.md)

A gust lifts a kite above a fishing village. The camera follows a thread through a lantern market, over the reef to a fishing boat, through a forest to a cascade, over a caravan setting out before the heat and onto a night terrace. One of the paper lanterns carries the original view of the coast. The film and the interactive viewer share the same generative scene code.

I used the first build’s HTML shell, geometry helpers, a musical sketch and its interaction model. I replaced all six locations, the light transport and water shaders, the camera paths, the people, the adjacent worlds and the measurement scheme. This project contains no recorded audio, photographs, fonts, external models or pre-rendered backgrounds. The live HTML imports [Three.js 0.180.0](https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js). Access to jsDelivr is needed on first open.

## The gate and the camera

The geometry uses metres. A cubic path moves the camera in three dimensions, then an exponential approach follows the surface normal. See [the projection and timing table](pixel/zoom.md). I aligned a real stitch at the centre of a pixel in each initial view, designed a world with its own colours and light and used its measured light to choose that thread’s optical value at authoring time. The parent’s material table is fixed in the HTML. The child keeps its original lighting, including while inside the parent. The camera approaches a complete 3D render of the child in the coordinates of the cloth or flower.

The comparison reads the original pixel at a recorded x, y in a normal lossless 1080 × 1350 entry frame and independently averages the following entry frame after decoding each RGB channel to linear light. The largest handoff error was **0.441929/255**. The ten seeded zoom measurements reached **0.444162/255**. All 480 adjacent cells were checked at a pitch of 118 pixels, with a maximum of 0.501517/255. See [the measurement table, sources of error and reproduction instructions](pixel/law.md) and [the actual reference frames](pixel/parents/). The check is for the authored choice of pixels. Quantisation and the 4:2:0 transport make a compressed single pixel a different reference.

The inlay holds 81 square views. The centre uses the next principal scene. The other 80 in each field come from colour and address seeds using twelve families of landscapes, with their own shadow, camera and reflected views. The export resolves the main gate at 2160 × 2700, distant fields at 256 pixels per cell and the nearest eight at 768 pixels per cell on approach. Mipmaps and a clamp within each cell filter the smaller views.

[The six locations and counts](pixel/worlds.md) list the physical contents. The first passage is at the child's height. Later movements descend to the planks of a working boat, follow a basket through wet basalt and rise with a paper lamp. People and their activities are in view for approximately 20–21 seconds if the approaches and departures are counted. The closest, unobstructed face and hand views occupy less time. [Full-pixel crops](stills/) show the gestures and contact points.

## Light and surface

The sun casts shadows into two depth maps. The fragment shader combines a microfacet highlight, diffuse sky from a generated environment map, bounced light, wrapped transmission for thin leaves and skin, and lights local to the scene. The camera samples visibility toward the sun through the air. Screen-space ambient occlusion uses reconstructed positions and a local normal. Planar scene reflection and refracted rays sample the geometry on and below the water. I modelled the surface motion, light absorption, broken crests and the wake separately. The forest combines moving leaves, wet rock, plunging sheets, spray and drifting mist. Material functions vary the wood grain, dust, mortar, folds, thread, paper, tiles and weathering across the geometry.

The focus calculation uses a 36 mm vertical gate and f/11, with the aperture reduced during the final approach. The offline shutter takes two samples at ±1.68 ms on the moving sections. The film uses a fitted ACES display curve, highlight diffusion, fine deterministic grain and linear filtering at 2× resolution on both axes. These are approximations to optical behaviour. The renders use rasterisation and additional light passes.

### References

- [W3C colour conversions](https://www.w3.org/TR/css-color-4/#color-conversion-code) give the piecewise sRGB decoding and encoding used before and after an area average.
- [Physically Based Rendering, fourth edition](https://www.pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models) describes perspective projection and focus-plane sampling.
- [Cook–Torrance reflectance and Fresnel](https://learnopengl.com/PBR/Theory) gives the reflectance model and typical dielectric values. The water approximation uses 0.0204 normal-incidence reflectance.
- [Three.js r180 tone mapping](https://github.com/mrdoob/three.js/blob/r180/src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js) provided a comparison for the display transform. This implementation uses the compact [Narkowicz ACES fit](https://knarkowicz.wordpress.com/2016/01/06/aces-filmic-tone-mapping-curve/).

## Film and hook

[ffprobe output](work/ffprobe.json) reports 1080 × 1350, 60/1 fps, 2400 frames, 40.000000 s, 173,150,067 bytes. H.264 High, CRF 15, yuv420p, BT.709, fast start. Stereo AAC-LC, 48000 Hz with a 320 kb/s target and 306.6 kb/s reported. Both streams have the same 40-second duration.

The [400 decoded samples](hook/colour.json) use floating-point HSV in 30-degree bins over the eligible pixels, with saturation ≥ 0.35 and value ≥ 0.25. Each qualifying bin needs 3 percent of that population. Brightness is the mean value over **all** pixels. The first 50 samples had a minimum of 4 bins and 0.46442 brightness. Across all 400 the minima were 3 and 0.29781. There were 0 failures. [Hue and brightness](hook/colour.png) · [Phone at 0 s](hook/phone_0s.png) · [Phone at 2 s](hook/phone_2s.png)

I checked [Rec. 709 luma at all 2,400 frames](hook/luma.png). Its range was 0.1513 to 0.6726, with a maximum step of 0.02887. [Adjacent frame measurements](work/adjacent.csv) record the mean absolute change and the area of larger changes after area downsampling. This is a visual and signal check, not a clinical certification.

The decoded last frame differs from the opening by 0.000000 on an 8-bit absolute RGB scale. The native 2399/60 s and 40 s renders differ from the opening by 0.000000 and 0.000000. I also checked a 14.125 s render, sought to 36.4 s and returned to 14.125 s. The mean change was 0.000000. The final intra picture is copied from the opening after an exact raw equality check. This avoids codec prediction differences at the seam.

## Sound

The soundtrack is synthesised offline by `renderAudio()` in the same HTML: one theme in six phrases (C, G, D, A minor, D minor, F), plucked and held partials with soft attacks, a marimba line, a counter-line over the rooftop, quiet low-passed ambience per world (surf, wind, birds, market murmur, falling water, night air) and a rising arpeggio shimmer at each opening. Partial generation stops at 1850 Hz, two high-pass stages keep the sub-bass out, and delay lines, notes and ambience wrap around one 1,920,000-sample circle so the end flows into bar one.

ffmpeg `ebur128=peak=true` on the delivered AAC track: **-13.9 LUFS integrated, -4.2 dBTP true peak.** Short-term loudness runs from -16.0 to -12.5 LUFS with a largest step of 0.20 LU. Energy fractions: 0.01 % below 60 Hz, 0.001 % in 2–5 kHz, 0.0000 % above 12 kHz. 0 clipped samples, DC offset 3.07e-07 / 7.82e-06, left–right correlation 0.970. [Spectrogram](audio_report/spectrogram.png) · [short-term loudness](audio_report/short_term.png) · [ebur128](audio_report/ebur128.txt) · [astats](audio_report/astats.txt) · [meters](audio_report/meters.json)

## Live page

Opened normally the page shows one soft play triangle and no words. Click it to play the film in real time with sound in a 4:5 frame. When the film ends, or on **E**, explore mode starts: **drag** to orbit, **wheel** to zoom from the widest view toward the geometry under the cursor, **click** any pixel to dive into a world generated from that pixel's colour and a seed, **Backspace** to zoom back out, **T** to replay the film and **Space** to pause. A thin ring is the only loading indicator.

The live test ran headless Edge at 1080 × 1350 on the **NVIDIA GeForce RTX 4070 Ti** (ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti (0x00002782) Direct3D11 vs_5_0 ps_5_0, D3D11)), shared with nine other builds through the GPU queue. The page was ready in 10.14 s. Over the whole 40-second playback it averaged **50.5 fps**; the slowest one-second interval (second 24) had 16 frames and the fastest 152. The slowest interval is below the 40 fps target. Round 2's earlier live runs, under heavier shared load, dipped to 35 fps at the falls, so the margin depends on what else the GPU is doing. The scripted orbit, wheel zoom, click-to-dive, Backspace, T, Space and E checks all returned the expected modes ([live.json](work/proof/live.json)).

A muted real-time playback of the encoded MP4 in Edge (software decode, no WebGL) took 40.10 s for the 40.000 s file and reported 0 dropped of 2404 frames.

## Critique-and-improve passes

### Round 1 (GPT-6.3 Astra, 1 h 25 min 54 s)

The first blockout tested cameras and geometry boundaries over the full timeline at 432 × 540. Material IDs needed rounding in the shader. Unrounded interpolation had produced a speckled mix of water and cloth. The starting camera aimed too high. The next continuous preview supplied an image every second.

1. The opening, the 2 s climb and the 9 s market approach were weakest. Three giveaways were a sea below the camera view, a flat patch of picture tiles on fabric and an unintended backward dolly. I raised the harbour, changed the child's framing, sewed radial fabric panels around the emerging squares and rebuilt the axial approach. I rendered the full first pass at 1080 × 1350.
2. The lighthouse at 0 s, lantern bearer at 7 s and pier at 14 s were weakest. Three giveaways were the terrain seam, cylindrical sleeves and raised empty hands. I closed the mountain frequency at the azimuth seam, moved the lighthouse and added tailored sleeves, fish, lamps and pottery. Warmer angled key light and stronger contact shadows brought out surface relief.
3. The pier at 14 s, rainforest at 20 s and bazaar at 28 s needed more separation. A rock covered the falls, the same fabric outline repeated and vendors sold the same fruit in every place. I opened the falls, added vines and blue butterflies, shaped the parasol, striped sail and rug, and added catch crates, coils of rope, ceramic vessels, rugs and floating flower lights.
4. The first market handoff at 6 s, sail opening at 19.6 s and return at 40 s showed changes of detail. The main problems were a missing recursive centre, loss of contact shading at the boundary and harsh sampling on the miniature views. I added the small nested draw, carried the resolved child lighting into the cloth and tested two thin-lens samples at 1.5×. The film now settles for the final fraction of each approach.
5. The tenth-second sweep singled out the 1.6 s climb, 4.7 s grid and 24.3 s flower. Thin green embroidery, the selection of neighbouring views and a nearly monochrome gold spiral left too little hue separation. I enlarged the stitch work, changed the choice of live fields of view and added violet petal markings. A second render test found stale neighbouring texels in a distant aperture. The early phase now excludes the atlas until its first fresh draw. The final capture includes an irradiance lookup generated from the procedural sky.

6. During the encoded review, a walker near the cascade and another on the canal were briefly beyond the end of the deck. The third issue was an endpoint difference caused by interframe encoding. I curved the two walks back along the piers, rerendered the affected chunks and closed the loop with independent access units. The first mux averaged 261 kb/s on the filtered soundtrack. Switching the AAC coding algorithm brought it closer to the 320 kb/s target.

### Round 2 (continuation, cancelled before its final render)

The earlier 86-minute build had a convincing zoom and a clean seam. Its design fell short on human anatomy and natural environments. The continuation replaces the locations, cameras, characters, lighting, materials, grid and photometric experiment. It preserves the 40-second structure, the compositional theme and the interface. I first blocked out the coast and the other five locations separately, then ran the full timeline at 432 × 540 every half-second. Each pass below refers to a new inspection of all 40 integer seconds, in both the full 1080 × 1350 frame and a 432 × 540 phone reduction. I checked for legible marks as well as scene issues.

#### A — Cutting through the water

The three weakest stretches were the approach to the fishing vessel at 13–16 s, the falls at 20–23 s and the widening squares around 5, 12, 19, 26, 33 and 39 s. The clearest CG cues were vessels touching each other and rows of identical fish, flat strips of falling water starting partway down a wall, and the abrupt end of the little terrain meshes.

I laid out the fleet by hand, sank the sandbank into a reef, grew fronds with dissected edges, put cork floats, net knots, planked hatch boards, wickerwork and varied finned fish on the deck. The cascade starts on a continuous lip and follows a parabolic plunge into foam. Smaller wet stones reveal more of the pool. The grid now has extended land and water, gables, balconies, little skiffs, separately detailed towers and broken rock, and its mip filter stays in each frustum. Further work included a second, long-range shadow map, volumetric light sampling, a thicker child’s coat, a less uniform caravan, the temple offerings and a folding fan on the rooftop. The first full-resolution measurement confirmed that supersampling at exactly 2× was important when measuring the actual parent pixel.

#### B — Looking at people, at the edge of the cloth and over the falls

This time the weakest frames were the opening, the offerings and the roof at 34–37 s. A trouser leg emerged through the coat, the shoulders and hands read as stiff fittings and the motifs looked printed at macro distance. The duplicate parasol made the two settings feel related. The sail’s line crossed three of the 24 extra surveyed neighbours, even though its centre measured correctly. At 27 s the indigo textiles spread across multiple adjacent bins.

I re-cut the garments over narrower legs and eased the shoulder profile. I added the child’s hood, shoulder wraps, bias folds, knots and tails to the sashes, and modelled eye sockets and a softer nose profile. A water lily now opens between the rocks, with several rings of folded petals, stamens and a seed head. I used individual loops of thread, two crossing yarn directions and uneven dye at macro scale. I separated the gear, changed the rigging lead and used matching nested and normal render sizes. The little cameras gained individual sun-space shadow views and reflected geometry. I moved the camels clear of the rugs and concentrated the dye choices around indigo. I changed how fill light reaches the faces on the roof and reduced the haze in the harbour.

#### C — Movement, collision and the sun

The three weakest shots were the gust at 0–2 s, the fishing deck at 15–17 s and the approach to the flower at 23–25 s. Three giveaways were a rigging line ending at an arbitrary spot, intersecting belts and shoulders, and a sheet of water with implausibly straight edges. Two of the colour problems only became obvious with the additional ten samples per second. The kite was losing blue against the sky and the route through the forest went into the yellow robe at 23.9 s, then came out too close to the same orange as the flower's head.

I twisted the outside of the kite, balanced it against wider blue sky, made the streamers travel in the wind, moved the lighthouse onto the breakwater steps, and replaced the steps through the tiled roofs with closed gables. I shaped smoother tresses and lengthened the child’s ponytail. I made the rig pass through a block, both moving hands and the starboard cleat. The figures have smoother face profiles, partly covered eyes with blinks, finer hair, a new sleeve cut and patterned silk. The sashes wrap shorter tops. The monk stands on his own rock clear of the lens. The flower has overlapping folded petals around a green and ochre seed head and a denser fringe of stamens. I added hanging plants, broken ledges, smaller clusters of leaves, more detailed butterflies, varied falling streams and moving spray, then fixed an error that wrapped spray vertices separately. The carpet now uses a stepped kilim pattern, and I broke the repetitive sand ripple and added handles to the pots. The paper shells at night have new wrinkles and individually modelled rims.


#### D — The worlds surrounding the next world

The most fragile parts were the late approach to each grid, the pool at 21–23 s and the figure with the fan at 35–36 s. The strongest giveaways were the repeated little lighthouses and simple trees, the exposed patch of scalp in the hair and the uniformly shiny stones under the monks' feet. The sand looked ruled and I could see through the bow of the boat. At 1 s there were too few colours. Five of the 480 additional neighbours missed by up to 0.073 code value beyond the one-step allowance.

I gave the eight closest neighbours different layouts, used 12 landscape and building types and added a second, high-resolution view of these eight worlds. There are now arched bridges, snowy summits, a temple, a bell tower, jetties, different densities of forest, cambered jibs and flapping gulls. I calibrated the thread pigments per channel against the measured resolved image at a complete grid view. For the people I reshaped the hair cap, softened eye sockets, worked on the lids and smile, cut sleeves closer to the arm and re-shaped the coat. The basket now contains flowers with individual petals, and the lotus has smaller seed heads. I varied the height of the stones, added a shallow bed of pebbles and fern fronds, and broke the foam at the waterline. I closed the bow and moved the running line to a lower cleat clear of the sailor. I introduced a bank of clouds sampled through its depth with self-shadowing, wetter stone under the lamps, more things for sale, varied patterns for the rugs and hung them from loops. I refined the lights in the paper shells, the railing and the colour separation in the kite.


#### E — Hands, skin, shadows and wind

The camera exposed the poorest details at 0 s, at the left edge of the market around 8 s and between the monks around 22 s. The three worst cues were a split in the ochre hem, identical rigid grips against the lamps and a blue seam where the pool met empty space. The moving cloud mass cut the number of colours at 2 s to three. A second set of subsecond tests covered the critical approaches to these frames.

The two seams and bottom trim now use actual points on the child’s moving coat, with new fabric and the other arm visible. I reshaped the shoulders under the cloth, cut the arms slimmer, bent the fingers about three joints, added nails and changed how each person holds their hands. There are new head wraps, a softer shaven scalp, a different stance for the child and less of an orange glow in the skin. I opened space between the boats, pulled the cleat line round its post, added the bed under the pool, planted more ledges and gave the butterflies wing markings. I opened the cloud deck and gave the rocks and roofs more variation, applied a different sand surface and made the animal feet follow local dune slopes. I replaced the coarse lens glare with diffusion of light from bright sources at four optical scales and kept this outside the recessed window of the inlay. A small live-grid caching error at the change of detail was fixed.


#### F — Fixing the footfall and visual repetition

The weakest passages were 8–10 s, 20–22 s and 27–30 s. A heel came through the skirt, the side of the waterfall was lined with sharp, overextended rock ledges, and the caravan marched in identical poses across ruler-straight stripes in the sand. The second lantern holder receded just as the first left the picture, leaving two qualifying hues at 9 s. I also caught the spool and red ribbons just touching in the first frame.

I brought the coat sleeve and spool left, separated the lines and gave the kite a longer continuous stitch. I recut the walking robes, shortened that stride, adjusted the staging and introduced a blue silk dress. I lowered the heads into the collars and softened the line of the chin, and sculpted the inner and outer ear. I broke up the wet ledges, varied the shadows, tilted heads and necks in the caravan, grew individual tufts along the fur and corrected the shadow bias at the glancing angle on the dunes. I also varied the courses, sails and masts in the surrounding grids, and added depth to the night windows, more varied and translucent paper shells and an opening of the hands under the returning light.


#### G — Silhouettes, collars and a light that flies

I found three shots that broke the illusion. On the market walk at 7–10 s and then on the rooftop at 35–37 s a small patch of skin showed through the collar. At 13–16 s the shadow under the boat was as dark and sharp as a second hull. At 33–37 s the leading light looked like a box hanging in the air. The two lantern carriers in the market echoed each other and the 12.8 s aerial had only two qualifying hues. The new full 0.1-second survey caught that last issue.

I moved the neck under the lapels, made an actual turned cuff and re-sculpted the forehead, jaw, cheek and lips. The second woman now works a fan. I extended the guide’s staff into the sand. I built a different lantern with curved paper, fine bamboo ribs, metalwork, suspended tassels and an uneven glow. The camera follows it as it rises from the woman’s hands. I made individual crews for both fleets, moved the lagoon flight slightly lower, used ochre and madder sails, deepened the modelled side of the island, scattered light into the shadow and modelled wakes along the hulls. There are new ledges, panes, sills and bars on the beacon. A change to ambient occlusion uses distances, angles and a normal reconstructed in view space.


#### H — Faces, fabric and the waterline

At 13–15 s dark strips showed up under the wakes. At 19 s the nearby boats threw strips of shadow across the bay. At 22 s the monk's crown was too domed and his fingers did too little. The lantern grip at 7–8 s and the forehead in profile at 35 s were also unconvincing. The deep shade on the rear rock wall made every crack read as a contour.

I removed wake geometry from the shadow and refraction passes, made the curl narrower and left foam only on the moving crests. I remade small-world shadow and reflection maps at higher resolution, displaced the reflected rays, gave conifers branches and fitted sills, glazing bars and shutters on nearby houses. I changed the brow, nose, jaw and scalp, joined the normals across the face, refined the fingers, curved the sleeves, adjusted the way each person leans and added individual wooden beads around wrists. New hanging plants cover the waterfall ledge, mist hangs above the pool, sand blows from the more irregular ridges, and the dyes of the awnings vary. There are new light sources along the market. The kite flexes between its ribs and shows dye variation around worn seams. Ambient occlusion now uses actual projection parameters and fades into the distance.

I also ran two complete live tests. Even with a mean above 60 fps, the slowest interval was 21 fps. In the live viewer I reduced the tessellation of small leaves and reused very recent reflections and small nested views. The second run was faster, with a slow interval at 35 fps. I then reduced the leaf cost further and staggered live shadow updates. The offline renderer always recomputes every view at the time requested.


#### Additional revisions after the eight passes

I reviewed the next whole-second set at phone size and examined selected full-size frames, especially at the beginning, at the lantern in the market, over the water, at the temple, and in the last three seconds of the roof shot. I then concentrated a further 41 views on movement between those frames. I excluded a test with a faulty water shader, fixed its variable scope, and made capture reject WebGL errors.

The weak points were the child’s hair and trousers, a narrow interval as the lantern bearer left, and the long bright strokes beside the fishing boat. The full tenth-second survey showed only two qualifying hues at 8.4 s. I changed how the fan bearer and lantern maker pass each other, and used a different blue silk. I re-covered the crown of the head, grew finer strands over the temples, adjusted the shape of the nose, added the tab and buttons on the raincoat and windings on the spool, broke the foam up further and adjusted the amount of mist.

The next inspection singled out the pale distant hills, the silhouette of the shaven head and the skyline behind the lantern. I restored distance variation in the mountain light, added individual stubble, refitted the trousers, changed the staff and belt fit, put the lanterns onto brass feet on the rail, gave more light to the timbers below the roofs and used more than one indigo in the desert. I also developed the sound, adding a counter-line over the rooftop, small resonators and different filters for the six places. Spectral inspection prompted another low-pass stage on the water and air.


#### L — Second look at the profile, suspended lights and coast

The complete tenth-second check of the preceding version returned 400 passes. Its independent PNG measurements were within 0.446 code values at handoff and 0.483 in the interior. Looking more closely at the people, I could still see a chin that came too far forward, a stiff line under the monk’s ear and a dark region across the woman’s eyes. The holders of the paper lamps weren’t always in contact with the roof of the stall. The paper lights set off at the same speed. In the opening scene the line of white sails drew attention to the similarities of their rigs. Wind motion could separate the seed heads and poppies from the stems.

I adjusted the jaw, lip and cheek shapes, studied the fold beneath the eye and the lashes, reshaped the muscles on the side of the neck and made the monk look down at his basket. I put a draped layer around his shoulders. I added the timber mounts, fixed the ends of the cords, changed the hand of the lantern maker and set the rising lights adrift on eight air currents. There are different shutters, retractable shades, more rigging, pennants and dyed sails, a darker waterline on the rocks, more backlight on the child’s hair, and seed heads and poppies that follow the moving grass. A full live test had averaged 108.6 fps but fallen to 35 fps at the falls. I reduced the number of distant leaves, spray droplets and shading operations in the live viewer.

## Reproduction

Everything runs from this folder. `src/*.js` are the scene modules; `python assemble.py --lock` builds `every-pixel.html` from `work/base.txt` and the modules and embeds the solved thread table from `work/design.json`. Every WebGL browser command and every video encode goes through the machine-wide queue.

```powershell
$env:WIDTH="1080"; $env:SS="2"
node C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs --name every-pixel -- node shoot.cjs fit fit     # solve thread dyes -> work/design.json
python assemble.py --lock
node C:/Users/sukhl/agent-skills/skills/gpu-turns/turn.mjs --name every-pixel -- node shoot.cjs preflight proof 0 2400   # law PNGs, 0.1 s colour survey, live test
python verify.py            # independent PNG check -> pixel/parents, pixel/measurements.json
.\capture.ps1              # six resumable 400-frame chunks, each its own queued turn
.inish.ps1               # concat (+ opening IDR as frame 2399), mux AAC, ffprobe, quality.py, sound.py
python records.py; python notes.py
```

Each chunk pipes `renderAt(frame/60)` RGBA buffers into `ffmpeg -f rawvideo -pixel_format rgba -video_size 1080x1350 -framerate 60 -i pipe:0 -vf vflip,scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd,format=yuv420p -c:v libx264 -threads 8 -preset fast -profile:v high -crf 15 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart`. The page renders at 2160 × 2700 (2×) with two shutter samples and downsamples to 1080 × 1350 before readback. The mux is `ffmpeg -f concat -i work/concat.txt -i work/music.wav -c:v copy -bsf:v h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1 -c:a aac -aac_coder twoloop -aac_ms 0 -aac_is 0 -aac_pns 0 -profile:a aac_low -ar 48000 -ac 2 -b:a 320k -t 40 -movflags +faststart every-pixel.mp4`. The bitstream filter only writes the BT.709 colour description into the stream header. The native AAC encoder cannot fill 320 kb/s with this quiet, low-passed score; disabling its mid/side, intensity-stereo and noise-substitution shortcuts brings it to about 307 kb/s.

## Build time

Round 1 took 1 h 25 min 54 s. Round 2 ran from 10:05:32 to about 12:01 CST and was cancelled before rendering. The wrap-up ran from 12:05:46 CST to 13:38 CST. Total, counting the three spans: **4 h 54 min 23 s**, including GPU queue waits.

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
