Build a single self-contained three.js HTML page: an insanely detailed, cozy snow globe standing on a windowsill on a snowy winter night, with physics that feel real when it is turned upside down and shaken. It is both an interactive toy (when opened normally) and a deterministic 20-second cinematic (`window.renderAt(t)`) that you render to MP4.

The globe (the hero):
- a thick, flawless glass sphere filled with liquid: physically based glass (transmission, IOR ~1.5 shell around ~1.33 water, real thickness), sharp Fresnel reflections of the room, specular glints from the candle, fireplace and window, refraction that slightly magnifies the scene inside
- a small air bubble trapped under the glass that always rolls to the highest point, whichever way the globe is turned
- an ornate base: turned dark walnut with carved rings and a beaded edge, a brass collar where glass meets wood, a small engraved brass plaque, and a brass music-box winding key on the back that slowly turns

Inside: a tiny winter village on a snowy hill, every piece modeled in code and densely detailed (nothing generic, no plain primitives standing in for objects):
- a timber-framed cottage with a stone chimney, frosted windows glowing warm amber, a wreath on the door, icicles along the eaves, snow heaped on the roof
- a little chapel with a bell tower and clock face; pine trees of several sizes with layered, snow-laden boughs; a decorated village Christmas tree with tiny glowing bulbs, a star on top and presents underneath
- a frozen pond with two ice skaters gliding in figure-eights; a wooden footbridge over a frozen stream; a lamppost with a glowing lantern; a snowman with a knitted scarf, coal buttons and a carrot nose
- a tiny red steam train circling the village on its track with a glowing headlamp; a child pulling a sled; a fox curled up under a tree; a reindeer; string lights zig-zagging between rooftops; footprints and sled tracks in the snow
- everything gently alive at all times: skaters skating, the train running, lights twinkling, window glow flickering, the lantern swinging when the globe moves

Outside: the cozy room around it (soft and out of focus, but real geometry):
- a deep wooden windowsill with a knitted wool blanket draped beside the globe, a steaming mug of hot cocoa with marshmallows, a candle in a brass holder with a flickering flame, a small stack of worn leather books, a pine sprig and a few pine cones
- behind it, a multi-pane window with frost crystals creeping in from the corners and real snow falling outside under moonlight: a deep blue night with distant village lights. Warm fireplace light flickers in from off-screen, and strings of fairy lights blur into soft bokeh.
- cinematic depth of field: the globe stays crisp and the room goes soft, with warm-vs-cool contrast (amber inside, blue moonlight outside)

Physics (this is what makes it special, so make it feel real):
- the snow is many thousands of particles (aim for 20k+ flakes plus a sprinkle of glitter) suspended in liquid: gravity minus buoyancy, strong drag (slow terminal velocity), each flake tumbling and fluttering as it sinks (its own orientation and side-slip), with varied sizes
- the liquid moves in the globe's frame: when the globe accelerates, rotates or is shaken, the fluid lags and sloshes (inertial forces) and stirs up a swirling vortex / curl-noise velocity field that dies down realistically over several seconds
- gravity always points down in the world: turn the globe upside down and the snow tumbles "up" through the village and piles against the inside of the dome; turn it back and the snow rains down through the village
- particles collide with the inside of the glass and with the scene (ground, roofs, trees). Flakes come to rest in soft drifts on roofs, branches and the ground, and the next shake kicks them back up.
- glitter catches the light and sparkles as it turns; the air bubble rolls to the highest point
- deterministic: fixed-timestep sub-stepping with a seeded PRNG (no `Math.random`, no wall-clock time in the simulation). `renderAt(t)` steps the simulation forward from its last state to t, and re-simulates from 0 if t goes backwards, so the same t always gives the identical image.

Interactive mode (opened normally):
- plays live; drag the globe to tilt and turn it (it can go fully upside down) and fling it back and forth to shake it; keys F = flip upside down / back, S = shake, R = reset

The 20-second cinematic (what `renderAt` plays):
- 0-4 s: calm establishing shot with a slow push-in; snow drifting lazily, the train circling, lights twinkling, the candle flickering
- 4-6.5 s: the globe lifts off the sill and turns smoothly, fully upside down; the settled snow peels off the roofs and falls toward the dome
- 6.5-10 s: vigorous shaking while upside down, plus a few sideways jolts; the liquid sloshes and the snow explodes into a dense blizzard
- 10-12 s: it turns back upright and is set down with a soft little settle while momentum keeps the fluid swirling
- 12-20 s: the blizzard slowly calms; the camera drifts in toward the glowing cottage window as flakes tumble down and settle into the drifts, ending on a quiet, beautiful frame
- the camera stays steady and cinematic: no jitter except the intended motion of the globe itself

Look: ACES tone mapping, soft shadows, warm bloom on the lights and the candle, subtle film grain and vignette, careful color grading. It must look like a premium product shot, not a tech demo.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `snowglobe.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code (procedural canvas or shader textures are fine). Opened normally it runs live and interactive. `window.renderAt(t)` (t in seconds) poses everything for time t and renders exactly one frame, with no dependence on wall-clock time, so re-rendering a frame gives the identical image.
2. `snowglobe.mp4`: rendered from that same file. Vertical 1080x1920 (9:16), 60 fps, exactly 20.0 s (1200 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame. Frame the shot so the whole globe stays in view during the lift, flip and shake, with the cozy room around it.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg (ffmpeg is on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 1.5-2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 4-5 PNG frames from the video (calm, upside down, mid-shake blizzard, settling, final frame).
4. `NOTES.md`: what you built, key techniques (especially the physics), the exact render command, and how long it took.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly. Does the globe read as real glass full of liquid? Does the snow behave as if it is in water (slow, tumbling, swirling) rather than like falling sand or frozen dots? When upside down, does the snow visibly pile against the dome? Is the village rich and charming up close? Any flat lighting, z-fighting, holes, aliasing, floating objects, particles leaking through the glass, or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~2.5 s, end).

Final reply: absolute paths to `snowglobe.html` and `snowglobe.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size), a 3-5 line summary, and the total build time.
