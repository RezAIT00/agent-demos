You are an expert in Three.js r160, voxel art and procedural generation. Build a museum-quality voxel diorama of DUBAI that runs as a single HTML file in Chrome.

ABSOLUTE CONSTRAINTS (break any one and the run fails)
1. One `voxel-dubai.html`. It opens by double-click: no build step, no server needed to view it.
2. Dependencies are locked to this import map, from unpkg, and nothing else (no other version, CDN or path):
   - es-module-shims 1.8.0, loaded async
   - `three` → `https://unpkg.com/three@0.160.0/build/three.module.js`
   - `three/addons/` → `https://unpkg.com/three@0.160.0/examples/jsm/`
3. No external assets: no images, models, HDRIs, fonts or audio. Everything is procedural: BoxGeometry + InstancedMesh for voxels, CanvasTexture for any texture, code-driven lighting.
4. All logic in one `<script type="module">`, CSS inline, whole file under 700 KB.
5. Expose `window.__VOXEL__ = { voxelCount, drawCalls, fps, burjHeightVoxels, timeOfDay }`, kept live every frame, for hidden tests.

ART DIRECTION
Theme: "Golden Hour to Neon Night over Dubai". Mood: Monument Valley meets a luxury travel poster, crisp ambient-occlusion shadows, warm desert light by day, glowing glass and neon by night.
Strict palette (use these hexes, plus darker/lighter shades of them for AO and variation only):
- Desert Gold #E9C46A, Dune Shadow #C8903F, Sandstone #D4A373, Cliff Rust #9C4A1A, Deep Rock #4A2C1A
- Gulf Turquoise #48CAE4, Lagoon Deep #0077B6, Foam #CAF0F8
- Glass Silver-Blue #A8C5DA, Steel #6C7A89, Gold Leaf #D4AF37, White Sail #F8F9FA
- Palm Green #2D6A4F, Palm Light #52B788
- Night Neon (night only): Magenta #FF4FA3, Cyan #3DF5FF, Warm Window #FFD166
Scale: 1 voxel = 2 m. Every surface is made of visible voxels: no smooth cylinders, spheres or flat slabs standing in for voxel work.

THE ISLAND
A floating island, irregular oval, about 96 x 72 voxels on top, with a wavy coastline.
Cliff sides in horizontal strata (Sandstone, Cliff Rust, Desert Gold, Deep Rock bands), tapering underneath into jagged voxel stalactites.
West third: rippled golden dunes (noise-driven heights, Dune Shadow on lee sides) with a camel caravan path.
Centre: Downtown on a raised plinth. East: a white beach and Gulf Turquoise shallows.
Dubai Creek cuts across the island and pours off both edges as voxel waterfalls with drifting mist particles.
Off the north-east edge, Palm Jumeirah floats as its own flat islet in the exact palm shape: trunk, 16 fronds, crescent breakwater, Lagoon Deep water between fronds.

LANDMARKS (instantly recognizable; the hero is the Burj Khalifa)
- Burj Khalifa: by far the tallest thing, at least 110 voxels tall. Y-shaped plan with stepped setbacks that spiral up (at least 9 visible setback steps), Glass Silver-Blue with Steel fins, ending in a thin spire. Target about 6,000 voxels for the tower alone.
- Burj Al Arab: White Sail curved-sail silhouette on its own islet, X-bracing on the front, helipad disc near the top, curved causeway to shore.
- Museum of the Future: a voxel torus with a hollow centre, Steel and Glass, on a green mound.
- Dubai Frame: Gold Leaf rectangular frame standing upright, see-through middle.
- Cayan Tower: each floor's square plan rotated a little so the tower twists 90° from bottom to top.
- Emirates Towers: two angular silver towers with triangular tops.
- Dubai Fountain: a lake at the foot of the Burj Khalifa with jets (Points or thin voxel columns) that rise and sway in patterns.
- Dubai Metro: an elevated voxel track looping the island with a rounded-nose train.
No generic filler blocks: every other building is a recognizable type (wind-tower houses in the old quarter by the Creek, a souk with striped awnings, a mosque with dome and minaret, beach villas).

LIFE AND PROPS
At least 300 animated tiny voxel figures (2-3 voxels tall): pedestrians, people in white kanduras and black abayas, tourists.
Traffic on boulevards (taxis, supercars, buses), abra boats crossing the Creek, 2 dhows with tan sails, a yacht and jet skis off the beach, a camel caravan (at least 5 camels) walking the dunes, 2 4x4s kicking up sand particles, gulls and a falcon circling, 3 hot-air balloons (red, gold, white) drifting.
Palm trees along every boulevard (layered voxel crowns), park lawns, 6 small floating islets around the main island, each with one prop: camel and palm, falcon on a perch, Bedouin tent with campfire, oasis pool, wind tower, small mosque.

VOXELS, AO AND LIGHT
Ambient occlusion on every voxel: darken bottom faces and occluded edges (baked per-instance vertex colours or a material trick). No flat-shaded look.
Lighting: one DirectionalLight sun (PCFSoft shadows, 2048 map), one HemisphereLight, at least 6 PointLights (fountain, Burj crown, souk, Frame, Palm, Burj Al Arab), ACESFilmic tone mapping, sRGB output.
Materials: MeshStandardMaterial. Rock and sand roughness 0.9 metalness 0; glass roughness 0.25 metalness 0.6; gold roughness 0.35 metalness 0.8.
Night: emissive windows (Warm Window) switch on floor by floor, neon accents (Magenta, Cyan) on the Burj base, the Frame and the Palm crescent, the fountain lit from below. UnrealBloomPass allowed, subtle, only on emissive parts.

TECHNICAL SPEC (hidden tests check these numbers)
- 40,000 to 90,000 visible voxels.
- InstancedMesh grouped by colour/material: no more than 24 draw calls for all voxels.
- Greedy merging or culling on flat terrain so it holds above 55 fps on a mid-range GPU.
- One requestAnimationFrame loop; pixelRatio = min(devicePixelRatio, 1.5); a resize handler is mandatory; renderer with antialias and powerPreference "high-performance".

INTERACTIVITY (live mode)
OrbitControls with damping, slow auto-rotate when idle.
Click the Burj Khalifa to fire a light show up its facade. Click the fountain to restart its show. Click a balloon to make it rise.
A 60-second day-night cycle: sun orbits, sky lerps through day, golden hour, neon night and dawn, lights come on at dusk.
Intro: a 2.5 s camera move from the Palm toward Downtown, with a title that fades out. A minimal bottom-left HUD: "VOXEL DUBAI | <voxelCount> voxels | <fps> fps | Click the Burj".

ANTI-PATTERNS
No voxel libraries, no React-Three-Fiber, no Drei, no frameworks. From addons only OrbitControls and EffectComposer/RenderPass/UnrealBloomPass/OutputPass. Don't invent three.js APIs.

PROCESS
Plan in four layers (voxel engine with AO, island and terrain, landmarks and city, lighting/life/animation) and build in that order.
Self-check before you finish: zero console errors; the Burj Khalifa is at least 110 voxels tall with visible setbacks and dominates the skyline; every landmark is recognizable; Palm Jumeirah has its palm shape; voxel count and draw calls are inside the limits and `window.__VOXEL__` reports them correctly; above 55 fps; AO, shadows and the day-night cycle work; no external fetch except the import map; file under 700 KB.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `voxel-dubai.html`: the single file described above. Opened normally it is the live interactive page. With `?render=1` it hides the HUD, title and cursor and exposes `window.renderAt(t)` (t in seconds) that poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image. In render mode the 16 s loop runs one full compressed day: day → golden hour → neon night → dawn → day, with a slow orbit of about 60° and a very light push-in, the whole island and the top of the Burj Khalifa always in frame. t=16 must match t=0 so the loop is seamless.
2. `voxel-dubai.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 16.0 s (480 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 4 PNG frames from the video (day, golden hour, night, dawn).
4. `NOTES.md`: what you built, key techniques, the `window.__VOXEL__` values you measured (voxelCount, drawCalls, fps), file size, the exact render command, how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build and critique them harshly. Is every landmark instantly recognizable as voxel art, and does the Burj Khalifa clearly dominate without being cropped? Does night actually glow? Any flat lighting, z-fighting, holes, aliasing, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end, plus the loop seam).

Final reply: absolute paths to `voxel-dubai.html` and `voxel-dubai.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), the measured voxelCount / drawCalls / fps, and a 3-5 line summary.
