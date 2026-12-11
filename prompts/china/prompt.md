Create a single self-contained HTML file using three.js that renders a cinematic voxel diorama of China on a floating island. Bring landscapes and landmarks from across China together in one miniature world. The Great Wall is the hero. Its winding silhouette should identify the scene at a glance, with enough detail to reward a second look.

## Island and composition

- Build one irregular sky island with stepped stone strata, broken ledges, exposed roots and a jagged underside. Keep the tallest watchtower, river falls and rock underside comfortably within the square frame.
- Let the Great Wall trace a high ridge from the foreground into the distance. Place the Forbidden City on a broad terrace below it, a Li River valley along the front, and Shanghai along a curved waterfront at the back right. Offset the skyline from the nearest watchtowers so the two silhouettes read clearly throughout the camera move.
- Shape the Li River valley around clustered, steep limestone peaks with thin mist low between them. The emerald river winds past bamboo banks, a grey stone arch bridge and stepped rice terraces before dropping off the island in broad waterfalls with spray at the base.

## Landmarks

- **Great Wall of China.** Build a continuous, walkable wall with paired crenellated parapets, individual grey stone courses, stair flights that follow the contours, and four watchtowers of different sizes along the ridge. Show the nearest tower's brick arches, battlements and deep window openings. Give the wall room to bend into a clear S-curve visible from the main camera.
- **Forbidden City.** Use the axial sequence of a red Meridian Gate with projecting wings, layered courtyards, white stone balustrades and the Hall of Supreme Harmony on a raised white platform. Give the hall broad golden glazed roofs, upturned eaves, red columns and shaded bays that remain legible at island scale.
- **Shanghai waterfront.** Give the Oriental Pearl Tower its pink spheres and thin mast, Shanghai Tower its twisting glass silhouette, and the Shanghai World Financial Center its unmistakable trapezoidal opening. Leave small gaps between the three towers. Line the quay below with warm lights and moving ferries.

## Life and motion

- Put small groups of walkers on the wall stairs and through the palace courtyards. Add a lively lantern market near the palace gate with red lanterns under the eaves, colorful awnings and tiny figures moving between stalls.
- Send a white high-speed train around the lower terrace. Let it cross a stone viaduct and disappear through a tunnel. Put bamboo rafts on the Li River, with repeating routes that disappear behind karst peaks or beneath the bridge.
- Tuck a bamboo grove beside the terraces with two animated giant pandas, one feeding and one ambling. Animate bamboo, river ripples, waterfall spray, lanterns, birds crossing the valley and a little mist slipping around the peaks. All districts should show motion from the first frame.

## Camera and lighting

- Set the scene at dusk, with warm light catching the roof tiles and ridge, cool shadows in the ravines, and the first lantern and skyline lights reflecting in the water. Use soft shadows, ambient occlusion, ACES tone mapping and restrained bloom. Keep the masonry, rock ledges and rooftops readable in silhouette and shadow.
- Make a seamless 12-second loop. On a smooth raised orbit, sweep across a roughly 45-degree total range and back. Add a slight push-in and return to the opening distance. Keep the whole island visible. Match the camera pose and motion across the seam, and give trains, people, boats, effects and lighting repeating motion that continues across the seam.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. `china.html` is the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsDelivr or unpkg via an import map. Generate all models, textures, lighting and lettering in code. Opened normally, the page plays the loop live. With `?render=1`, expose `window.renderAt(t)` with time in seconds. It must pose the whole scene and render exactly one frame independent of the wall clock or previously rendered frames. `renderAt(12)` must produce the same image as `renderAt(0)`.
2. `china.mp4` is rendered from that same file at 1080×1080, 30 fps, and exactly 12.0 seconds (360 frames). Encode H.264 High, yuv420p, CRF 18 or lower, and `-movflags +faststart`. The video is silent and contains no added titles, overlays, or UI.
   - Capture frames at `t = frame / 30` for frame indices 0 through 359. Drive the machine's Chrome or Edge with locally installed `playwright-core` or `puppeteer-core`, call `renderAt` for each frame, and pipe the frames into ffmpeg.
   - Verify the WebGL renderer uses the real GPU with `WEBGL_debug_renderer_info`. If Chrome falls back to SwiftShader on Windows, try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` or run headed.
   - Capture at a higher resolution and downscale for crisp edges. Verify the output with `ffprobe`.
3. `stills/` contains 3–4 PNG frames extracted from the finished video.
4. `NOTES.md` records what you built, key techniques, the exact render command, and total build time.

Inspect renders during the build. Check that the wall reads as one continuous structure, each district stays distinct through the sweep, and foliage, moving props and water sit convincingly in the terrain. Fix visible z-fighting, clipping, aliasing and discontinuities. Verify that seeking to a time twice gives the same image and that the endpoint matches the opening frame. Watch the encoded loop across its seam and review frames from the start, every three seconds and the end.

In your final reply, provide the absolute paths to `china.html` and `china.mp4`, the `ffprobe` resolution, fps, frame count, duration and file size, and a 3–5 line summary.
