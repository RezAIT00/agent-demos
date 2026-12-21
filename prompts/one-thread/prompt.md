# Task: One Thread

Make a 30-second film, all in code, in which **everything on screen is one single, unbroken silk thread**. It is a peacock. Someone pulls the end, the peacock unravels, and the same thread races away and winds itself into a tiger, a coral reef, a sky full of balloons, a city, and back into the peacock. It never breaks, and there is never a second thread.

The caption will be: "everything in this video is one single thread". It has to be true, it has to be obvious, and it has to be the most colourful thing in anyone's feed today.

## Your folder

Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

**Do all of this work yourself. No subagents.** You, the agent given this task, must do every part of it yourself: research, code, art, sound, rendering and review. Do not spawn, launch or delegate to subagents, background agents, parallel workers or other models for any part of it. Use your own tools.

## The rule

- One continuous curve, millions of segments long, with one start and one end. Its colour changes along its length. Subjects, ground, water, sky and light trails are all made from it, wound, looped, knitted, embroidered and stretched in different ways.
- Nothing else is drawn except light, shadow, air and a softly coloured backdrop.
- Prove it: write a check that walks the thread at several moments of the film, including mid-transformation, and confirms there is no gap longer than a normal segment. Put the results and the thread's total length in `NOTES.md`.
- The viewer must feel it. In every transformation the camera follows the moving thread for a moment, close enough to see one strand race past, so nobody mistakes this for particles.

## It must look real

This is real silk under a real lens, not lines on a screen. Up close, the thread is twisted from finer strands, has a bright anisotropic sheen that slides as it turns, stray fuzz catching the backlight, and weight: it sags, springs, tightens and slips over itself. Wound shapes have real depth, with strand shadowing strand, warm colour bleeding between neighbours, and dark gaps between layers. Far away, it still reads as fibre and never turns into a plain smooth surface or shimmering noise.

Use the thread cleverly, the way a master textile artist would:
- **Direction draws the form.** Threads follow muscle, feather, wave and wall, as brush strokes do.
- **Different stitches make different materials:** satin stitch for feathers, loops for fur and coral, tight coils for eyes, open lace for foam and cloud, taut parallel lines for buildings and light.

## The film

| Time | What happens |
|---|---|
| 0–4 s | **Frame 0: a peacock with its tail fully fanned, filling the frame,** in blazing blue, emerald, violet and gold, already shivering its feathers, every eye of the tail a tight coil of thread. It turns its head and looks at us. The loose end of the thread lifts beside it, and is pulled. |
| 4–8 s | The tail unravels in a huge spiral, ring by ring, and the thread streams past the lens. It winds itself, nose first, into **a tiger running straight at the camera** through tall flowers, muscles forming as it runs. It leaps over us and comes undone in mid-air. |
| 8–13 s | The falling loops become water: **a coral reef** in pink, orange, lime and purple, a turning shoal of fish, a manta ray gliding over, and sunbeams of taut gold thread. |
| 13–18 s | The manta's wings lift out of the sea and keep rising, and it becomes **hundreds of striped hot-air balloons** over rolling fields in every colour, at sunrise. |
| 18–23 s | The balloons' lines pull tight and strum. They stretch into the streets and towers of **a bright city at dusk**, knitted as we fly through it, trams and windows and all. |
| 23–27 s | We burst out over the rooftops and pull back, fast. The whole city is one feather, and that feather is one of hundreds. |
| 27–30 s | The peacock again, tail opening, landing exactly on frame 0. The loop is seamless. |

The transformations are the best part. Each one is a real physical event of pulling, unspooling, whipping, winding and tightening. No crossfades, no dissolving into dots, no simple blend between two shapes. The end of one subject visibly becomes the start of the next.

The living things must live. The peacock, tiger, fish and manta have true anatomy, weight and natural movement. Study real reference for how they are built and how they move.

## Colour

Loud, rich and beautiful, like a silk market in full sun. Every scene has its own strong palette with several contrasting hues, and each cut of colour surprises after the last. Backdrops are coloured too, never black, grey or white. Check it in numbers: across the finished film, almost every frame should show at least five clearly different hues at strong saturation. Fix any frame that doesn't, without turning it into random noise.

## Camera

One continuous take. Intimate macro to enormous scale and back, with shallow depth of field, natural motion blur and smooth, confident moves. Something new and beautiful at least every 2 seconds. Frame 0 is the thumbnail and must be one of the three best frames of the film.

## Sound

Synthesise it in code: the thread as an instrument. Soft silk rush, plucks, bows and a deep hum as it tightens, building into a warm, rising piece of music with a clear pulse that hits on the transformations. Every sound has a visible cause. It must loop without a click and never sound harsh.

## Delivery

1. `one-thread.html`: one self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsDelivr or unpkg through an import map. No downloaded models, textures, HDRIs, fonts or audio.
   - Opened normally, it plays the film live and smoothly. The viewer can pause, orbit, and **grab the thread and pull it**, and the shape unravels from their hand and winds itself back when they let go. The interface is a few small icons, with no text.
   - With `?render=1` it exposes `window.renderAt(t)` (t in seconds), which renders exactly one finished frame, independent of wall-clock time and of earlier frames. `renderAt(30)` must match `renderAt(0)`.
2. `one-thread.mp4`: rendered from that same file. 1080×1350 (4:5), 60 fps, exactly 30.0 s (1,800 frames), H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`, AAC 48 kHz stereo sound at 192 kbps or more. No text or interface in the picture.
   - Capture frame by frame through `renderAt`, with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Edge or Chrome, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Fine thread shimmers easily, so average many jittered samples per frame for clean edges, soft shadows, focus and motion blur.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
3. `stills/`: 6 PNG frames from the film, including frame 0 and one transformation.
4. `NOTES.md`: what you built, the key techniques, the unbroken-thread proof, the exact render command, and how long it took.

**Shared machine.** Other builds are using this PC's GPU at the same time. Keep any single GPU submission well under one second (Windows resets the driver at two), stay under about 8 GB of video memory, and render the film in resumable chunks so a crash costs minutes. Use your own browser profile folder, and only ever close processes you started.

## Quality bar

Look at your renders (open the PNGs with your image-reading tool) again and again while you build, at full size and at phone size, and critique them harshly:
- Would frame 0 stop you scrolling?
- Is each animal and place instantly recognisable, beautiful and correct?
- Does it read as thread everywhere, at every distance, and as one thread during each change?
- Is it bursting with colour without becoming a mess?
- Any shimmer, noise, popping, holes, clipping, dead areas or weak transitions?

Fix what you find and render again. Expect to go round many times. Before you call it done, review frames from the finished MP4 (the start, every 2 seconds, the middle of every transformation, the end and the loop seam), and check the sound against the picture.

## Final reply

Give the absolute paths to `one-thread.html` and `one-thread.mp4`, the ffprobe stats (resolution, fps, frame count, duration, audio, file size), a 3 to 5 line summary, and an honest list of anything that still falls short.
