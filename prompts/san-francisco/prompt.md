Build a single self-contained three.js HTML page that renders a 14-second animation (1280x720, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a floating voxel diorama island - San Francisco, 1936, the Golden Gate Bridge under construction. Everything is already moving on frame 1.

Island:
- floating chunk with a layered rock underside (green-grey serpentine, rust-red chert bands, sandstone) tapering into jagged spikes; the Golden Gate strait cuts across the island between two headlands, with the bay behind and the Pacific at the front pouring off the rim as a broad waterfall with mist
- the Marin Headlands on the north side: steep, empty grassy hills in gold and green with a winding dirt road
- the city on the south side: steep hills with grid streets running straight up and over them, rows of pastel Victorian houses with bay windows, Coit Tower on Telegraph Hill, the Ferry Building and its clock tower on the waterfront, wooden piers and Fisherman's Wharf with crab boats
- Fort Point, the red-brick Civil War fort, tucked under the bridge's steel arch at the south end
- Alcatraz out in the bay with its cellhouse and lighthouse

The bridge (the hero):
- both towers finished in International Orange: tall Art Deco towers with stepped, vertically ribbed shafts, the portal struts above the roadway with recessed panels, X-bracing below the roadway, cable saddles on top
- the main cables in their final weeks of spinning: two plank catwalks follow the cable curve from anchorage over both towers to the other anchorage, with cross-bridges between them, and spinning wheels run back and forth along them laying glinting wire
- the deck growing out from both towers toward mid-span and toward shore as open steel stiffening trusses, never a solid slab, with a gap still open in the middle
- vertical suspender ropes hanging from the cables where the deck is being hung, and traveler derricks at each deck end lifting steel up from barges below
- the safety net strung beneath the work area under the deck
- massive concrete anchorages on both shores

Life (hundreds of tiny voxel people, ~3 voxels tall):
- ironworkers in leather hard hats on the towers, catwalks and deck; riveting gangs where a heater tosses glowing red-hot rivets with tongs and a catcher snags them in a can, with the arcs of the rivets glowing orange, and sparks where the riveters drive them home
- a tug and steel barges under the bridge, car ferries with smoking funnels crossing the bay, sailboats, fishing boats heading back to the wharf
- cable cars climbing the steepest hill, 1930s sedans and delivery trucks, pedestrians in fedoras and coats, a newsboy on a corner
- brown pelicans gliding low in lines over the water, gulls around the wharf
- the fog: thick, soft white Pacific fog rolling in from the ocean side, pouring through the Gate under the deck and spilling over the Marin ridge in slow waves, with the tops of the towers standing clear above it

Camera and look:
- wide view of the whole island from the ocean side, slow orbit (~25 degrees) with a gentle push-in toward the gap at mid-span
- late afternoon: a warm low sun from the west lighting the orange towers, the fog glowing gold along its top and blue-grey in its shadows, rounded voxels, soft shadows, ambient occlusion, ACES tone mapping, soft bloom on the rivets and the sun on the water

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `san-francisco.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the animation live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `san-francisco.mp4`: rendered from that same file. 1280x720, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does the hero read as the Golden Gate Bridge mid-construction, with orange Art Deco towers, catwalks following the cable curve and an unfinished open-truss deck with a gap at mid-span? Does the fog drift softly without hiding the bridge? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `san-francisco.html` and `san-francisco.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
