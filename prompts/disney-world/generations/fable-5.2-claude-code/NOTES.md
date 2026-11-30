# Walt Disney World: voxel sky island

A single self-contained three.js page (`disney-world.html`) that builds and animates a voxel diorama of Walt Disney World on a floating island, plus a 12 s seamless loop rendered from it (`disney-world.mp4`).

## What is in the scene

**Island.** Irregular oval (superellipse with a wavy coastline), about 340 x 290 voxels across and up to about 200 voxels deep. The cliffs show layered Florida strata: cream limestone, orange sandy clay, tan sand and dark peat seams, with ledges, mossy outcrops, hanging roots, grey Spanish moss, vines, palm fronds and pink bougainvillea over the rim. The underside tapers into a field of stalactite spikes.

**Water.** The turquoise Seven Seas Lagoon sits in front of the castle with a palm-covered island in the middle, joined by a channel to Bay Lake. Both pour off the front of the island as wide waterfalls. Four smaller falls drop off the rim (river creek, World Showcase creek, savanna creek, lagoon spillway). Every fall has foam streaks and mist at the bottom.

**Landmarks.**
- Cinderella Castle at the centre: cream and white walls, more than 20 slender turrets with deep-blue conical roofs and gold finials, one tall central spire, gold trim, clock, arched gateway, moat and bridge.
- Main Street, U.S.A.: eight Victorian storefronts (mansard, gable and flat roofs, corner turrets, striped awnings, bay windows), gas lamps, Town Square, and a red-brick station with a clock tower.
- Spaceship Earth: a geodesic sphere whose surface is coloured from a real subdivided icosahedron, on six legs, beside the World Showcase lagoon with a red pagoda and torii, a stepped pyramid, a Moorish arch and minaret, a half-timbered village, plus a blue round temple, a campanile and a small lattice tower.
- Tree of Life: a fluted baobab trunk with six animal reliefs carved into the bark (elephant, giraffe, bird, lion, turtle, snake), roots, boughs and a wide leaf dome, in a savanna with giraffes, elephants, zebras and acacias.
- Space Mountain (ribbed white cone ringed by spires), Big Thunder Mountain (banded red-orange spires with a mine-train track through tunnels and over trestles), the Hollywood Tower Hotel (weathered tan-and-rose tower with a scorched lightning scar and an open drop shaft), the Contemporary Resort (A-frame with the monorail passing through its atrium).

**Moving things (all animated, all periodic over 12 s).** Six monorail trains, three red steam trains on the railroad, a parade of floats (five designs) with a marching band coming out of the castle gate and down Main Street, two mine trains, the drop-tower elevator, 28 Skyliner cabins, two ferries, a sternwheel riverboat with a turning wheel and stack smoke, five motorboats with wakes, bobbing sailboats, 690 guests (about 40% holding balloons, some pushing strollers), egrets and pelicans in flocks, savanna animals, Astro Orbiter rockets, three red, white and blue hot-air balloons, drifting clouds, 14 fireworks shells above the castle, and six bobbing islets: carousel with bobbing horses, spinning teacups, balloon-vendor cart, flamingo pond with its own waterfall, lighthouse with a rotating beam, and a lifeguard tower on a palm beach.

## Key techniques

- **Voxel engine.** One dense `Uint32Array` grid (372 x 336 x 322 cells). Painting helpers (box, cylinder, cone, ellipsoid, line) fill it, then a face-culling mesher emits about 800,000 quads with baked per-vertex ambient occlusion (the classic three-neighbour test, with the quad diagonal flipped to avoid anisotropy) and a small per-voxel brightness jitter. Positions are `Int16`, colours `Uint8` sRGB converted to linear in the vertex shader.
- **Three materials.** Lit voxels, emissive voxels (windows, lamps, with a per-voxel twinkle phase) and water. Water is real voxels with a shader that works per voxel cell: ripple bands and sun sparkles on top faces, scrolling foam streaks on the vertical faces of the waterfalls.
- **Layout.** A 2D zone map (water, sand, paths, plazas, pads, savanna, desert, rail) plus chamfer distance transforms for rim distance, shore distance and "wildness". These drive terrain height, the sand ring around lakes, where trees may grow and which species.
- **Paths.** Monorail, railroad, mine train, parade and Skyliner are Catmull-Rom curves. The same curves are rasterised into the grid (beam, pylons, rails, ties, trestles, tunnels) and used to pose the vehicles.
- **Small models.** Trains, boats, floats, animals, balloons and islets are built with the same voxel tools in tiny grids and meshed once. Crowds, birds, wakes, foam, smoke and fireworks are instanced boxes.
- **Lighting and post.** Low warm sun from the front-right with an 8192 px PCF shadow map, a blue-to-warm hemisphere light, a cool fill light, three weak warm point lights on the castle and Main Street, and coloured flashes from the fireworks. Post chain: 4x MSAA half-float target, GTAO, Unreal bloom, a light vignette, ACES tone mapping. The sky is a shader dome graded from peach and pink at the bottom of the frame to deep blue at the top.
- **Seamless loop.** Every motion is a closed-form function of `t` with a period that divides 12 s. Trains and floats advance by a whole number of repeating slots, so the frame at 12 s is the frame at 0 s.
- **Camera.** A sinusoidal swing of 25 degrees either side of the castle axis (50 degrees in total) with a light push-in that eases back out. A one-way 50 degree orbit cannot loop seamlessly, so the swing returns to its start.

## Determinism

`?render=1` exposes `window.renderAt(t)`, which poses everything for time `t` and renders one frame with no wall-clock input. Two things were needed to make repeated renders bit-identical:

- Mist and the lighthouse beam are drawn as opaque stippled (screen-door) geometry instead of alpha-blended particles. With alpha blending, one or two pixels changed by 1/255 depending on which time had been rendered before. The 2x supersample turns the stipple into soft transparency.
- In render mode the page draws 16 throw-away frames before it reports ready. Without this, one of the first frames after start-up sometimes differed in about a hundred scattered pixels.

Checks run on the final file:
- `node tools/verify.mjs`: `renderAt(0)`, `renderAt(12)` and a repeated `renderAt(0)` hash identically, as do `renderAt(5.3)`, `renderAt(17.3)` and a repeated `renderAt(5.3)`. Live mode loads with no console errors.
- 84 renders across six fresh browser sessions, in mixed time order, were all identical for the same `t`.
- The final capture ran with `--verify`, which renders every frame twice and compares them: 0 mismatches over 360 frames.
- In the encoded MP4 the step from the last frame back to the first measures the same as an ordinary frame-to-frame step (mean absolute difference 12.7 against 12.2 to 13.5).

## Exact render command

```
node tools/render.mjs --size 1080 --ss 2 --fps 30 --seconds 12 --crf 16 --verify --out disney-world.mp4
```

`tools/render.mjs` launches the installed Chrome through `playwright-core` (headless, `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`), opens `disney-world.html?render=1&size=2160`, aborts if `WEBGL_debug_renderer_info` reports a software renderer, then for each of the 360 frames calls `renderAt(i / 30)`, reads the canvas as a lossless PNG and pipes it into:

```
ffmpeg -f image2pipe -framerate 30 -c:v png -i - \
  -vf scale=1080:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p \
  -c:v libx264 -profile:v high -preset slow -crf 16 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -r 30 -frames:v 360 -movflags +faststart -an disney-world.mp4
```

Frames are rendered at 2160 x 2160 (2x supersample on top of 4x MSAA) and downscaled with Lanczos. The GPU reported was `ANGLE (NVIDIA GeForce RTX 4070 Ti, Direct3D11)`.

## ffprobe result

- H.264 High, yuv420p, 1080 x 1080, 30 fps
- 360 frames, 12.000 s, video stream only (no audio)
- 26,765,823 bytes (about 17.8 Mbit/s), `moov` before `mdat` (faststart)

## Timings

- Page start-up: about 1.4 s to generate and mesh the world, about 2.5 s from navigation to the first frame.
- Final capture and encode: 172.5 s with `--verify` (each frame rendered twice); 88 s without it.
- Whole job: about 1 h 40 min wall-clock from the first file to the final MP4, including a pause from an accidental stop.

## Files

- `disney-world.html`: the deliverable. Its only external dependency is three.js 0.170.0 (core and `examples/jsm` add-ons) from jsDelivr through an import map, so it needs a network connection the first time it is opened. No models, textures, HDRIs or fonts.
- `disney-world.mp4`: the rendered loop.
- `stills/`: four frames taken from the MP4 (0 s, 3 s, 6 s, 9 s).
- `src/`: the page in parts; `node tools/build.mjs` concatenates them into `disney-world.html`.
- `tools/render.mjs` (capture), `tools/verify.mjs` (determinism and loop checks), `tools/shot.mjs` (single frames; accepts `cam=px,py,pz,tx,ty,tz,fov` for close-up inspection).

## Known limits

- At full-island framing a voxel is about 2.5 px, so the smallest details (guests, the bark carvings, Space Mountain's ribs) read as texture rather than as individual shapes.
- The Skyliner runs behind the castle, so its middle section is hidden when the camera is centred.
- From the centre of the swing the Contemporary shows its end face; its terraced sides are clearest at the two ends of the swing.
