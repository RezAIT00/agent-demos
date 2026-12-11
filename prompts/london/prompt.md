Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of LONDON on a floating island in the sky. Super high detail, cinematic quality. The hero is Tower Bridge: once per loop its bascules lift to let a tall ship through, so the whole scene builds toward one big mechanical moment.

## Island and composition

- Shape an irregular, elongated island around the Thames. The river enters at the back left past Westminster, swings through its bends past the South Bank and the City, runs under Tower Bridge in the foreground and pours off the front rim as a broad waterfall with mist below. Add 2–3 thinner falls off the sides.
- Cut the cliffs in strata true to London's geology: white chalk with dark flint bands, blue-grey London clay and sandy gravel, with ivy and hanging roots over the rim and a jagged underside tapering into rock spikes. Break the cliff open at one point to show a round Underground tube tunnel with a lit train running through it, and the brick mouths of Victorian sewers.
- Let the City's tight lanes and towers sit north of the river opposite the South Bank, with the parks and palaces opening out toward Westminster. Fill the gaps with terraced brick houses, chimney pots and London plane trees, and leave space around every landmark so its silhouette reads.

## Landmarks

- **Tower Bridge (the hero).** Two tall Gothic towers in pale stone with pointed corner turrets and arched windows, the two high-level walkways spanning between them, the pale-blue-and-white suspension chains swooping down to the shore towers, and the two bascules hinged at the towers. Once per loop the traffic lights stop the buses, the bascules swing up to near-vertical, a three-masted tall ship under white sail glides through, and the bascules lower and traffic moves again. The roadway must hinge cleanly with no clipping. HMS Belfast, the grey cruiser, is moored just upstream.
- **Palace of Westminster and Elizabeth Tower.** The long Gothic river facade with its rows of narrow pinnacles, the square Victoria Tower at the far end, and Elizabeth Tower (Big Ben) with four lit gilded clock faces, a dark gold-and-green spire and moving clock hands. The green Westminster Bridge alongside.
- **London Eye.** The slender white rim braced by spoke cables, 32 glass capsules, leaning on its A-frame leg on the South Bank, turning slowly with every capsule staying level.
- **St Paul's Cathedral.** The great grey dome on its colonnaded drum, the lantern with golden ball and cross, the twin west towers, rising above the City rooftops.
- **The skyline.** The Shard as a tapering cluster of glass shards with an open, jagged crown on the South Bank; the Gherkin with its spiral of dark diagonal glazing in the City. Keep the other towers lower so these two read clearly.
- **Tower of London.** The White Tower with its four corner turrets inside concentric curtain walls, a grass moat, Yeoman Warders at the gate and black ravens hopping on the lawn.
- **Buckingham Palace.** The pale palace facade with the flag flying on the roof, the gilded Victoria Memorial in front, and The Mall's tree-lined avenue leading into St James's Park and its lake.

## Life and motion

- Red double-decker buses, black cabs and cyclists along the Embankment and over the bridges; red phone boxes and pillar boxes on the corners; people with umbrellas, some just folding them.
- The Changing of the Guard: a column of guards in red tunics and black bearskins marching in step in front of the palace, with a band whose brass glints.
- Thames Clipper catamarans and a tourist boat throwing wakes, gulls over the river, pigeons in the squares, a pelican on the St James's Park lake, joggers in the parks, autumn leaves drifting off the plane trees.
- Everything is already moving on frame 1.

## Lighting and render

- Late afternoon just after a rain shower: a slate-grey cloud deck lifting, low golden sun breaking out underneath it, wet roads and rooftops with real reflections, puddles, a faint rainbow behind the City, and the first warm lights in windows. Moody, not murky: every landmark stays readable.
- Soft shadows, ambient occlusion, ACES tone mapping, subtle bloom on the clock faces and street lamps, high-quality antialiasing.

## Camera and animation

- 12-second loop at 30 fps, with motion from the very first frame.
- Open from downstream: Tower Bridge in the foreground, the river leading the eye up past the City and St Paul's to Westminster at the back.
- Smooth slow raised orbit (about 45° total, out and back) with a gentle push-in toward Tower Bridge while it lifts. No close-ups; the whole island is always in the square frame.
- The bascules are down at the start and end of the loop. Traffic, boats, the ship's route, guards, birds and water keep moving continuously across the loop seam; hide any route resets behind HMS Belfast, buildings or a river bend.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `london.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. t=12 must match t=0 so the loop is seamless.
2. `london.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 12.0 s (360 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable? Do the Tower Bridge bascules hinge up cleanly with the tall ship plainly sailing between them? Do the wet streets actually reflect? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam).

Final reply: absolute paths to `london.html` and `london.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
