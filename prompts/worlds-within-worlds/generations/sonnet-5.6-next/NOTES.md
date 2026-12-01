# Nested Worlds

One unbroken 40-second camera move through five glass globes nested inside one another:
void → far future → present day → industrial 1890 → middle ages → stone age.

## Files

| File | What it is |
|---|---|
| `worlds.html` | The whole piece. Open it normally to play it live; `window.renderAt(t)` renders exactly one frame. |
| `worlds.mp4` | 1920×1080, 60 fps, 2400 frames, H.264 High, rendered from that same HTML file. |
| `stills/` | One PNG per world, two mid-crossing frames, plus the opening and closing frames. |
| `src/`, `build.mjs` | The hand-written source. `build.mjs` only concatenates it into `worlds.html` (no bundler, minifier or asset step). |
| `capture.mjs`, `work/harness.mjs` | The deterministic offline renderer. |

**Controls:** wheel or ← → (↑ ↓) scrub (Shift = 2 s steps), drag to look around, Space pauses, Home and End jump.
**Load time:** the page builds about 13 million triangles of scene and compiles its shaders before the first frame.
On this machine that took 27–60 s, with a status line on screen while it works.

## What is in each world

- **Void:** star and nebula sky, drifting dust and the outermost globe.
- **Far future (blue hour, aurora):**
  - floating crystalline towers in five designs, each on a pulsing antigravity pad
  - a miniature star inside four rotating containment rings, with claw pylons, field lines, ground conduits and a pulse ring
  - hard-light bridges with pedestrians, a ring habitat, and a space tether with climbers
  - layered hover-lanes with light trails, a morphing drone swarm (ringed planet → helix → manta → knot), a holographic sky whale, a planet and billboards
  - a spire being fabricated from converging particles while drones print it, and a teleport gate that flashes travellers out
  - people and robots, and the museum plaza with the next globe in a ring containment field with scanning beams
- **Present day (golden hour):**
  - twelve skyscraper towers in six designs, mid-rise blocks and houses with solar roofs
  - a stacked highway interchange with head- and tail-lights, a subway in an open cut, a suspension bridge and boats
  - an airport with a jet taking off, a stadium with a crowd, wind turbines, tower cranes and a building under construction
  - a park with a fountain-ringed glass monument and phone flashes
- **Industrial, c. 1890 (soot haze):**
  - factories, smoking chimneys and gasometers
  - a brick viaduct with a steam train, a canal with horse-towed barges and a paddle steamer
  - a clock tower with moving hands, gas lamps, cabs, omnibuses and early motorcars
  - a zeppelin, balloons, a great wheel and a carousel
  - an iron-and-glass exhibition hall holding the globe in a brass armillary, with galleries full of top hats and bustles
- **Medieval (bright morning):**
  - a moated hill castle and thatched timber-framed cottages
  - a cathedral under construction with treadwheel cranes and scaffolding, a windmill and a watermill
  - a market, a tiltyard, mounted columns, strip fields, ox ploughs and sheep
  - the astronomer's loggia with candles, astrolabes, scrolls and the crystal orb
- **Stone Age (huge moon):**
  - a campfire with real point-light shadows, dancers, drummers, flint knappers and hide tents
  - returning hunters, canoes, mammoths against the moonlit river and wolves on a bluff
  - a painted rock shelter, ending on a fresh hand-print

## Key techniques

### Nested scales: five coordinate spaces, never one
Every world is authored inside a radius-100 sphere **in its own space**. A world stores only where its child globe sits:
position `Q`, radius `r`, and approach azimuth/elevation. Moving between frames is a similarity transform:

    child  = RotY(-ψ) · (parent - Q) · (100 / r)
    parent = RotY( ψ) · child · (r / 100) + Q

The globe-to-world ratios are 0.1, 0.046, 0.052, 0.041 and 0.015. In a single space the Stone Age would be about
1.5 × 10⁻⁷ the outer scale, far beyond float32 vertex precision. Here geometry stays within a few hundred units of its
own origin, and so does the camera in the world it occupies. A small, distant child globe is the exception: its mapped camera
can be thousands of units out (about 8,000 for the medieval orb seen from the entry point, where it covers only about 20 pixels).
Each world also gets its own near/far planes.
`ψ` is the parent's approach azimuth, so every child is authored with the same "enter from +Z" convention.
Only yaw is applied, so "up" stays up.

### Camera continuity across a re-base
Each world has its own clamped C2 cubic spline in **log-polar coordinates about its child globe**
(ln distance, azimuth, elevation). A constant rate in ln distance is a constant perceived zoom at any scale.
At every pane both sides are given the same boundary condition: velocity pointing straight at the globe's centre, with
`speed / globe radius = 0.72–0.74 s⁻¹`. That value is invariant under the similarity transform, so position and velocity
match exactly after the re-base. View yaw and pitch have zero derivative there. Banking comes from the yaw rate, so it is
zero at each pane. `work/motion.mjs` samples all 2400 frames to check speed, turn rate and roll.

### The glass itself
- The inner world is rendered with the exactly mapped camera into its own HDR target.
- It is composited into the parent by an **analytic ray–sphere test per pixel**, depth-tested against the parent's geometry.
  This gives correct occlusion by rings, people and brass, with **no globe mesh for the near plane to clip** as the camera passes the surface.
- From outside there is lens bending, chromatic split, thick-glass see-through at the limb, Fresnel reflection of a cube map
  captured from the parent scene at start-up, painted softbox highlights and a rim glow. All of these fade to zero as the camera reaches the surface.
- Just after entry, the child's sky is a see-through shell that samples the parent world, rendered from the same physical pose.
  So the plaza, park, hall or observatory arches are still around you, then fade over about 1.9 s.
- The pane effect (bulge, ripple, wobble, chromatic split, sweeping glint) depends only on time to the crossing, so it is identical on both sides of the re-base.

`work/seam.mjs` renders 0.5 ms before and after each crossing and compares that pixel difference with a same-side control pair.
See "Verification" below.

### Rendering only what a frame needs
Each frame renders the current world and, if its globe is on screen, the next world, scissored to the globe's screen rectangle.
The previous world is rendered only while the see-through is non-zero. A third level is rendered only when its globe covers
more than a few pixels. Otherwise the world is not touched.

### Image pipeline
2× supersampling (3840×2160 internal), HDR half-float targets and PCF soft shadows. Each world is then processed in this order:
SSAO → height haze (integrated only inside that world's sphere) → its own exposure and colour grade → portal composite → additive effects.
The final pass runs depth of field → multi-level bloom → ACES → vignette → frame-seeded grain.
Grading each world **before** compositing keeps its own palette even when seen through another world's glass.

## How it stays pure code
- The only external dependency is `three@0.170.0` (core module only), loaded from jsdelivr through the import map.
  No addons, image files, models, HDRIs, web fonts, sprites, base64 or data-URI blobs, or imported data tables.
  The loading line and controls hint use the system UI font and are hidden during capture. Nothing is drawn as text in the frames.
- **Geometry:** a small `MeshBuilder` (boxes, lathes, tubes, extrusions, grids, tori, blobs) merges thousands of parts into vertex-coloured buffers.
  People, animals and vehicles are instanced, with limbs and wheels animated in the vertex shader (and in the shadow pass).
- **Textures:** brick, ashlar, roof tiles, thatch, timber, curtain-wall windows, cobbles, hide, rock, crystal, circuit paving and water
  are computed in the surface shader. Skies, aurora, clouds, moon and mountains are shaders. Image-based lighting is generated from those skies at start-up.
- **Cave paintings:** drawn at start-up with canvas 2D calls (strokes, gradients, blown-pigment dots, stencilled hands) into colour, relief and glow textures.
- **Layouts:** all coordinates in the source are hand-written composition choices. Scatter placement uses a seeded `mulberry32`.
- **Determinism:** `Math.random` is never called by this code, and no rendered value depends on wall-clock time (`performance.now` only times the boot).
  Every animation is a function of `t`, render targets are cleared before use, and the grain is seeded by frame number.
  The cave-painting canvases use `willReadFrequently`, which keeps them on the CPU rasteriser (see Verification).

## Render command

    npm install playwright-core@1.49.1      # drives the installed Microsoft Edge
    node build.mjs                          # src/*.js -> worlds.html
    node capture.mjs                        # stills/ + worlds.mp4   (node capture.mjs stills = stills only)

`capture.mjs` serves the page on a random local 4xxxx port and starts headless Edge with
`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist --force_high_performance_gpu`. Without the last flag this machine
chose the integrated GPU. It refuses to run on SwiftShader. For each of the 2400 frames it calls `renderAt(i/60)`, reads back the
1920×1080 RGBA canvas and POSTs it to Node, which pipes it into:

    ffmpeg -f rawvideo -pix_fmt rgba -s 1920x1080 -r 60 -i - \
      -vf vflip,scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p \
      -c:v libx264 -profile:v high -preset slow -crf 17 -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 \
      -color_trc bt709 -color_range tv -frames:v 2400 -an -movflags +faststart worlds.mp4

## Verification
All of the following was run against the final `worlds.html` (its SHA-1 matched the copy used for the final render).

**MP4 (`ffprobe`):** H.264 High (level 5.0), 1920×1080, yuv420p, bt709, 60/1 fps, 2400 frames counted by decoding,
40.000000 s, 207,239,949 bytes (197.6 MiB, about 41 Mbit/s), no audio stream, `moov` before `mdat` (faststart). CRF 17.

**Real GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 3090, Direct3D11)`.

**Glass crossings** (`work/seam.mjs`, mean absolute 8-bit pixel difference, 960×540, frames 1 ms apart):

| Pane | Across the re-base | Same side (control) |
|---|---|---|
| 3.7 s void → future | 6.50 | 6.51 |
| 10.7 s future → modern | 2.00 | 1.96 |
| 17.7 s modern → industrial | 1.87 | 1.88 |
| 24.7 s industrial → medieval | 2.16 | 2.14 |
| 31.7 s medieval → stone | 1.35 | 1.38 |

Crossing the re-base changes the picture by about the same amount as ordinary motion does.

**Pop scan of the MP4** (`work/verify.mjs`, all 2399 consecutive-frame differences): the largest jump above the local median is
about 1.1 levels out of 255, away from any pane. At every pane the difference is in line with its neighbours.

**Frames reviewed from the finished MP4:** every 2.5 s, the last frame, and 8 frames around each of the five panes.

**Determinism** (`work/determinism.mjs`): a new browser session rendered the 9 still times in reverse order, with unrelated frames in between.
**9/9 are pixel-identical** to the capture run. The first run of this test gave 7/9. The two Stone Age frames differed by at most 2/255 because
Edge's GPU canvas 2D did not rasterise the cave paintings identically between sessions. Moving those canvases to the CPU fixed it, and the MP4 was rendered again.

**Interactive** (`work/interactive.mjs`, opened from `file://`): autoplay, Space pause and resume, wheel in both directions, arrow keys and
drag-to-look all passed with no page errors. It ran at about 55 fps at 1280×720.

**Hole hunt** (`work/backfaces.mjs`, a magenta twin drawn on the back of single-sided surfaces): this found inside-out dome huts, elevated-road
sides and soffits, and subway-cut walls, a ring habitat with no inner face, and open globe cradles and barrels. All were fixed. The test samples chosen camera times; it is not proof about every surface.

**Purity:** the only URL in `worlds.html` is the three.js module. It contains no `data:` URIs and no `Math.random(` calls.

**Instanced actors** (`work/census.mjs`):

| World | People | Vehicles | Animals |
|---|---|---|---|
| Far future | 564 | 279 | 0 |
| Present day | 691 | 257 | 14 |
| Industrial | 614 | 74 | 86 |
| Medieval | 592 | 55 | 211 |
| Stone Age | 381 | 14 | 35 |

## Honest limitations
- **Vehicle counts:** people number in the hundreds in all five worlds, but only the future and modern day have hundreds of vehicles.
  The industrial world has 74, the medieval world 55 carts, and the Stone Age 14 sledges plus 9 dugouts (not in the table).
- **Last pane:** from about 31.7 to 33 s the observatory's daylight sky shows through around the night world. This is the requested see-through
  of the outer world, but for about a second the Stone Age looks like dusk rather than a starry night.
- **Close-ups:** people and animals are low-poly instanced figures, and up close (cave, plazas, tiltyard) they look simple. The cave's walls and floor
  are plainer than its painted panel.
- **Brief or small in the 40 s cut:** canal barges, wolves, flint knappers and the returning hunters. Scrub and drag in the live page to find them.
- **Fastest pan:** about 90°/s near 15.9 s, as the camera swings from downtown to the park.
- **Approximations:** refraction, see-through, depth of field and ambient occlusion are screen-space effects, not ray-traced.
- **Tested here only:** Edge on an RTX 3090 (Chrome is not installed). Frame rate was not measured at full 1920 width or on weaker GPUs,
  and pixel-identical output was not tested on other GPUs or drivers.

## Time taken
Wall clock from the start (2026-11-30 19:31:45 −06:00) to these notes: **2 h 26 min**.
That includes the full-length MP4 renders (about 11 min each), re-rendered as review turned up fixes.
