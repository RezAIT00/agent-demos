Build a single self-contained three.js HTML page that renders a 14-second animation (1280x720, 30fps, deterministic: expose window.renderAt(t) so every frame can be captured).

Scene: a floating voxel diorama island - Agra, 1653, the year the Taj Mahal was finished, with the whole Mughal city alive around it. Everything is already moving on frame 1.

Island:
- floating chunk with a layered rock underside (red sandstone and earth strata), the Yamuna river curving across the front with stone ghats and steps down to the water, and a bridge of moored boats
- the Taj complex on the riverbank: a raised terrace, the charbagh garden split into quarters by long water channels with a raised marble pool in the centre and rows of fountains, cypress trees and flower beds, the red sandstone great gate with its white-framed arch and row of small domed kiosks on top, the red sandstone mosque and its matching twin on either side of the tomb
- upriver along the bend: the curving red sandstone walls of Agra Fort with battlements, round bastions, a gateway and white marble palace pavilions on top
- around it: a dense city of flat-roofed havelis in ochre, pink and sandstone tones with carved balconies and rooftop terraces, narrow lanes, a bazaar with colourful cloth awnings, the Jama Masjid with striped domes, neem and banyan trees, smoke from rooftop cooking fires

The Taj Mahal (the hero):
- gleaming white marble mausoleum on a square marble plinth, chamfered corners, a tall pointed-arch recess on each face with smaller stacked arches beside it, inlay bands and calligraphy borders suggested in voxel detail
- the great bulbous onion dome on a tall drum, with a lotus crown and gold finial, four smaller domed kiosks around it and slender pinnacles on the corners
- four tapering minarets at the plinth corners with balcony rings and small domed caps
- true symmetry and proportions, the whole building mirrored in the long reflecting pool

Life (hundreds of tiny voxel people, ~3 voxels tall):
- a royal procession of painted elephants with gold howdahs, banners and mounted guards heading for the great gate; camel caravans and bullock carts on the roads
- crowds in the bazaar, courtiers and visitors walking the garden paths, gardeners, water carriers, masons polishing the last marble and craftsmen on bamboo scaffolding at the great gate
- a busy river: washermen beating cloth at the ghats, ferries and a royal barge with a canopy rowing along, fishermen poling small boats, ripples and wakes
- dozens of kites flying above the rooftops, flocks of parrots and pigeons circling the dome, fountains splashing, flags rippling on the fort

Camera and look:
- wide view of the whole island, slow orbit (~25 degrees) with a gentle push-in toward the Taj Mahal
- warm early-morning sun low over the river, the marble glowing soft pink-gold, long soft shadows, ambient occlusion, light mist over the Yamuna, rounded voxels, ACES tone mapping, soft bloom on sunlit marble and glints on the water

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `taj.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the animation live. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `taj.mp4`: rendered from that same file. 1280x720, 30 fps, exactly 14.0 s (420 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 3-4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Does the hero read instantly as the Taj Mahal: onion dome on its drum, four domed kiosks, four minarets, arched recesses, perfect symmetry, white marble against red sandstone? Does the city around it read as Agra, dense and alive? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Final reply: absolute paths to `taj.html` and `taj.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), and a 3-5 line summary.
