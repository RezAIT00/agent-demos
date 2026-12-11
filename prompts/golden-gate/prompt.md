Build a single self-contained three.js HTML page that renders a 14-second animation (1280x720, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a floating voxel diorama island - San Francisco, autumn 1936, the Golden Gate Bridge under construction. Everything is already moving on frame 1.

Island:
- a floating chunk of the Golden Gate: the strait of deep blue-green water running across the middle with whitecaps and tidal current, the San Francisco shore on one side and the Marin Headlands on the other, layered rock underside (grey-green serpentine, rust sandstone and dark basalt bands) tapering into jagged rock spikes, and the bay pouring off both ends of the strait as waterfalls with mist
- the south side: the red-brick Fort Point squatting at the water's edge under the steel approach arch, the massive concrete anchorage block, and 1930s San Francisco climbing its hills behind: rows of pastel wooden houses with bay windows, a few taller downtown blocks, a hilltop tower, cable cars on a steep street and docks along the waterfront
- the north side: the golden, grass-covered Marin Headlands with dark green scrub in the gullies, a winding dirt road, the north anchorage and a construction camp of wooden sheds, cement silos and stacks of steel

The bridge (the hero):
- both Art Deco towers finished, painted orange-red, with their stepped, tapering tops and recessed vertical panels, standing on their concrete piers
- the two main cables complete, sweeping in a perfect catenary from anchorage over both towers to anchorage, with vertical suspender ropes hanging from them in pairs
- the deck steel being erected outward from both towers toward mid-span and toward the shores, so there are clear open gaps in the deck where the suspender ropes still hang down with nothing attached
- at every open end of the deck, a derrick traveler (a small steel crane on rails) lifting the next truss section up from a barge, the section swinging slowly on its cables
- the safety net slung under the whole length of the working deck, sagging between its supports, and catwalks under the cables
- tiny workers in coveralls and leather helmets walking the beams, riveting gangs with glowing orange rivets being tossed from a forge to a catcher, sparks and puffs of smoke

Life (hundreds of tiny voxel people, ~3 voxels tall):
- riveting gangs, ironworkers on the catwalks, painters on swing stages, men on the barges guiding steel up, a crowd of onlookers in 1930s hats and coats at the Fort Point seawall
- car ferries crossing the strait toward Marin with smoking funnels, a big cargo steamer passing under the bridge, a tugboat, fishing boats, small sailboats leaning in the wind
- pelicans gliding in a line low over the water, gulls around the towers, sea lions on a rock, a train of trucks with steel on the Marin road

The money shot:
- a thick fog bank pouring in from the ocean through the strait beneath the deck, rolling and curling around the tower piers like a slow white river, glowing gold and peach in the low sun, with the tops of both towers and the cables standing clear above it

Camera and look:
- wide view of the whole island, slow orbit (~25 degrees) with a gentle push-in toward the south tower and the open gap in the deck
- late afternoon: warm low sun from the ocean side backlighting the fog, long shadows, the orange-red towers glowing against a deep blue sky, light haze, rounded voxels, soft shadows, ambient occlusion, ACES tone mapping, soft bloom on the sunlit fog and the hot rivets

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it, even to fetch a web page. Use your own tools.

1. `golden-gate.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the animation live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `golden-gate.mp4`: rendered from that same file. 1280x720, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does the hero read instantly as the Golden Gate Bridge mid-construction, with both towers up, the cables hung, and clear open gaps in the deck where the travelers are working? Does the fog actually pour through the strait under the deck and glow, rather than sitting as a flat white slab? Are the ships, travelers, rivet gangs and fog visibly moving? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `golden-gate.html` and `golden-gate.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
