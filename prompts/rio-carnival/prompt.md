Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of RIO DE JANEIRO ON CARNIVAL NIGHT on a floating island in the sky. Super high detail, cinematic quality, a vivid, many-coloured night.

ISLAND
Irregular floating island (not a perfect circle or oval) with a wavy coastline of bays and headlands.
Thick cliff sides with layered rock strata (granite grey, pink-grey gneiss, rust and brown bands), tropical vines and pink bougainvillea dripping off the rim.
Jagged underside tapering into stalactite-like rock spikes.
Steep, rainforest-covered granite peaks rise straight out of the city.
Guanabara Bay fills one side in deep blue water with moonlight glittering on it, and the sea pours off the rim as a waterfall lit from below, with glowing mist. Add 2-3 smaller waterfalls off the rim.
4 small floating islets around it, each with a tiny prop: a coconut stall, a capoeira circle around a fire, a little lighthouse with a turning beam, a samba dancer under a spotlight.

LANDMARKS (instantly recognizable; no generic boxes or filler blocks)
Christ the Redeemer: the white statue with outstretched arms on top of the tall, steep Corcovado peak, floodlit so it glows white against the night sky.
Sugarloaf Mountain: the rounded granite dome at the mouth of the bay, with the smaller Morro da Urca beside it and the cable car line strung between them, its glass gondolas gliding along the cables.
Copacabana: the long crescent beach, the promenade's black-and-white wave-pattern pavement running its whole length, lit kiosks, palms and apartment towers with lit windows.
Lapa Arches: the white double-tiered aqueduct arches, with the little yellow tram crossing on top.
The Sambadrome (the centrepiece): the long straight parade avenue lined on both sides by packed grandstands, ending in the big white arch at its far end, flooded with coloured stage lights.
Hillside neighbourhoods: dense, colourful houses climbing the slopes, twinkling with thousands of warm lights.

THE PARADE AND LIFE
Samba schools parading down the Sambadrome avenue, each in its own colours: dancers in huge feathered costumes and headdresses in magenta, gold, emerald, turquoise and orange, flag bearers twirling, a drum section of hundreds marching in tight rows with drumsticks moving.
Giant original floats rolling slowly down the avenue, each topped with dancers and covered in lights: a giant golden sun with turning rays, a huge toucan whose beak opens and closes, a blooming tropical flower that opens its petals, a sea serpent made of glittering scales.
Confetti swirling over the avenue, crowds in the grandstands jumping, searchlights sweeping the sky.
Street parties in the neighbourhoods and along the beach: crowds in costumes dancing behind small music trucks.
Cars with headlights along the beach avenue, lit boats on the bay, a helicopter circling the statue.
A few fireworks bursting over Copacabana, reflected in the sea; small voxel clouds lit from below by the city.

LIGHTING & RENDER
Night: a deep indigo sky with stars and a bright moon, cool moonlight on the peaks and the bay, warm and coloured light wherever the city reaches. Every light must light its surroundings (coloured pools on the avenue, the crowds, the sand and the water), not just glow. Light haze so the searchlights show volume, controlled bloom (no blown-out white blobs), reflections on the bay, ACES tone mapping, ambient occlusion, high-quality antialiasing.

CAMERA & ANIMATION
12-second loop at 30 fps, with motion from the very first frame.
Smooth slow orbit around the island (about 50°) with a very light zoom-in toward the Sambadrome. No close-ups, the whole island always in frame, including the statue on top of Corcovado.
Everything animated: the parade advancing, dancers, drummers, floats moving their parts, confetti, gondolas, tram, cars, boats, searchlights, fireworks, waterfalls, islets gently bobbing.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. `rio-carnival.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. t=12 must match t=0 so the loop is seamless.
2. `rio-carnival.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 12.0 s (360 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable, above all Christ the Redeemer on Corcovado and Sugarloaf? Does the Sambadrome parade read as a carnival parade, with feathered costumes, floats and drummers visibly moving? Is the night vivid and many-coloured, with the lights actually lighting the scene, rather than murky darkness with glowing dots? Any blown-out bloom, flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam).

Final reply: absolute paths to `rio-carnival.html` and `rio-carnival.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
