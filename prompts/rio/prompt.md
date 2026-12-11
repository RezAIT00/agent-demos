Create a single self-contained HTML file using three.js that renders an ultra-detailed voxel diorama of RIO DE JANEIRO on a floating island in the sky. Super high detail, cinematic quality, saturated tropical colors. The hero is Christ the Redeemer on the summit of Corcovado, arms open over the city, with Sugarloaf Mountain rising out of the bay across from it.

## Island and composition

- Build the island around Rio's granite domes: bare, rounded grey-pink monoliths streaked with dark rain stains, with dense Atlantic rainforest climbing their lower slopes. Corcovado is the tallest peak, toward the back; Sugarloaf stands at the mouth of Guanabara Bay on one side; the twin peaks of Dois Irmãos close the far end.
- The Atlantic wraps the front edge. Copacabana's long crescent beach takes rolling lines of surf that break, foam and run up the sand, and the ocean pours off the rim in a wide curtain of white water with spray and mist below. Lagoa Rodrigo de Freitas sits inland as a calm lagoon ringed with palms. A thinner waterfall drops out of the Tijuca forest off one side.
- Cut the cliffs in layered granite, banded gneiss and red laterite soil, with lianas and bromeliads hanging over the rim and a jagged underside tapering into rock spikes.
- 4–5 small floating islets drift around the island, each with a tiny prop: a beach kiosk stacked with green coconuts, a lifeguard tower, a wooden fishing boat on a scrap of sea, a toucan on a palm, a samba drum. One islet has its own mini waterfall.

## Landmarks

- **Christ the Redeemer (the hero).** The pale soapstone Art Deco statue with outstretched arms forming a clean cross, straight vertical robe folds and a slightly bowed head, on its tall pedestal-chapel at the very top of Corcovado, with the viewing terrace and tiny visitors around it. It must read instantly in silhouette from every point of the orbit.
- **Sugarloaf cable car.** The two-stage route from the Praia Vermelha station to Morro da Urca and on up to the Sugarloaf summit: thin cables, small stations, and glass bubble gondolas travelling along them and passing each other mid-span.
- **Copacabana.** The black-and-white wave-pattern mosaic promenade running the full length of the beach, the avenue of palms behind it, and a line of hotels led by the white facade of the Copacabana Palace.
- **Arcos da Lapa.** The white double-tiered aqueduct arches, with the little yellow Santa Teresa tram rattling across the top.
- **Selarón Steps.** A stairway of bright red, yellow, green and blue tiles climbing the hillside.
- **Maracanã.** The oval stadium with its ring roof, a green pitch and a tiny match in progress.
- **Hillside favela.** Steep stacked houses in bright mixed colors, blue water tanks on the roofs, tangled stairways and alleys, lights coming on.
- **Across the bay.** Niterói's flying-saucer Contemporary Art Museum on its cliff, and the long Rio–Niterói bridge fading into the haze.

## Life and motion

- Beach life: colorful umbrellas, beach volleyball and footvolley games, surfers riding the breaks, swimmers, vendors with coolers, kites over the sand.
- A samba parade: a winding line of feathered dancers in bright costumes and a giant float moving down the lit runway of the Sambadrome.
- Hang-gliders launching from the Pedra Bonita ramp near Dois Irmãos and spiralling down to the beach.
- Sailboats and a ferry crossing Guanabara Bay, yellow taxis and buses on the beachfront avenue, cyclists on the bike path, frigatebirds circling the peaks, marmosets and toucans in the trees.
- Everything is already moving on frame 1.

## Lighting and render

- Golden-hour sunset: a warm orange sun low over the ocean, the statue glowing warm against a sky running from deep blue to peach and pink, glittering sea, long shadows of the granite domes across the city, the first lights coming on in the hills.
- Soft shadows, ambient occlusion, ACES tone mapping, subtle bloom, high-quality antialiasing.

## Camera and animation

- 12-second loop at 30 fps, with motion from the very first frame.
- Open from the ocean: Copacabana's curve in the foreground, Sugarloaf to one side, Corcovado and the statue above everything.
- Smooth slow raised orbit (about 45° total, out and back) with a very light push-in. No close-ups; the whole island is always in the square frame and the statue is never cropped.
- Surf, gondolas, the tram, the parade, gliders, boats and traffic keep moving continuously across the loop seam; hide any route resets behind peaks, buildings or the edge of the island.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `rio.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the loop live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. t=12 must match t=0 so the loop is seamless.
2. `rio.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 12.0 s (360 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable, and does Christ the Redeemer read as a clean cross-shaped silhouette on top of Corcovado without being cropped? Does the surf actually break and run up the beach? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam).

Final reply: absolute paths to `rio.html` and `rio.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
