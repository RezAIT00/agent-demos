# Agra, 1653: a floating voxel diorama

A 14 s, 1280×720, 30 fps animation of Mughal Agra in the year the Taj Mahal was finished. It's one self-contained three.js page (`taj.html`), and `taj.mp4` was captured from that same page frame by frame.

## What's in the scene
- **The island**: a noisy superellipse chunk floating above a pastel sea of morning cloud. The underside is an inverted rock cone (down to −170 units) with wavy strata (red sandstone, buff, ochre, grey, dark earth) and hanging spurs.
- **The Yamuna**: it bends in a horseshoe around the city. It enters upriver at the back left past Agra Fort, runs behind the Taj terrace, swings round the east side and across the front, then pours off the island edge as a waterfall with spray. Along the banks are stepped stone ghats, washing stones, moored boats, a bridge of moored boats, sand banks and stone embankments under the fort and the Taj terrace.
- **The Taj complex**, on a finer half-unit voxel grid:
  - red sandstone riverfront terrace with corner towers
  - square marble plinth with a blind arcade and a stair cut into it
  - the mausoleum, built with 4-fold symmetry from shape functions sampled at cell centres:
    - chamfered corners, pointed-arch iwans with door and jali, two stacked niches on each bay
    - calligraphy bands and pietra-dura specks
    - onion dome on a tall drum, with a lotus crown and a gold finial and crescent
    - four chhatris and guldasta pinnacles
  - four tapering minarets with three balcony rings and domed caps
  - the red sandstone mosque and its mirrored jawab, each with white marble domes
  - the charbagh: cross channels, a raised marble pool, 21 fountains, cypress rows, fruit trees, flower borders and walkways
  - the great gate, with its white-framed arch, calligraphy frame, octagonal corner towers, two rows of 11 small domed kiosks, and bamboo scaffolding on one bay
  - the forecourt with its side gates
- **Agra Fort**: a curving land wall with batter and merlons, a dry moat, round bastions with flags, a twin-tower gateway with kiosks and a causeway, and the river wall. Inside are the Diwan-i-Am colonnade, the white marble Khas Mahal with gilded bangla pavilions, the Anguri Bagh, the Musamman Burj with a gilded dome, the Moti Masjid and the Jahangiri Mahal.
- **The city**: about 350 havelis on a jittered lot grid, shrunk to fit around the roads.
  - ochre, pink, sandstone and whitewash walls, with trim bands, windows and doors
  - jharokha balconies facing the roads
  - parapets, rooftop rooms and kiosks, washing lines and cooking fires on the roofs
  - courtyard havelis with trees
  - a bazaar avenue with striped cloth awnings and heaps of goods
  - the Jama Masjid, with zig-zag striped domes, cloisters and an east gate
  - neem and banyan trees (the banyans have aerial roots), and laundry spread out on the far banks
- **Life** (all poses are a function of t, so everything is already moving on frame 1):
  - **People**: about 1,250 voxel people, about 3 voxels tall, each with swinging legs and arms and a turban or veil. They work in 10 poses: walking, idle, beating cloth, hammering, crouching, kite flying, sitting, polishing, carrying a pot and rowing. They fill the lanes, the bazaar, the garden paths, the terrace and plinth, the ghats, the rooftops and the fort walls. Among them are masons polishing marble, craftsmen on the scaffolding, gardeners and water carriers.
  - **The procession**: 5 painted elephants with gold howdahs (the lead one under a domed canopy), with mahouts and riders. Around them are mounted guards on horses, spearmen, drummers and banner bearers, all heading through the forecourt to the great gate.
  - **On the roads**: a camel caravan crossing the boat bridge, and bullock carts with turning wheels.
  - **On the river**: a royal barge with a peacock prow, a canopy and 14 rowers with sweeping oars, plus ferries, cargo boats and fishermen poling small boats. Every moving boat leaves a Kelvin wake in the water shader, and ripple rings spread around the washermen and the fountains.
  - **In the air**: flocks of parrots and pigeons circling the dome, black kites soaring higher up, and 50 paper kites on sagging strings flown from the rooftops and the ghats.
  - **Effects**: rooftop smoke, fountain jets, flags rippling on the fort, drifting mist over the Yamuna, and the waterfall with its spray.

## Key techniques
- **Voxel meshing**: two grids, a main grid at 1 unit (440×225×364) and the Taj complex at 0.5 units (344×156×442). Each is face-culled into one indexed mesh of about 1M faces in total. Every vertex gets baked ambient occlusion (from the 3 neighbour samples, with the quad flipped where that looks better) and a small colour jitter per voxel. The data is packed small: Int16 positions, Int8 normals and Uint8 colour/AO/material.
- **Rounded voxels** without any extra geometry: a patched `MeshStandardMaterial` tilts the normal near each voxel edge (worked out from the fractional position in grid space) and darkens the seams slightly. The effect fades out with `fwidth` so it doesn't alias at a distance. Roughness, metalness and glow come from vertex attributes, so marble is glossy, gold is metallic and fire glows.
- **Animated pieces**: everything that moves is drawn from one 60k-instance box `InstancedMesh`, filled every frame by hand-built matrices. The animals and boats are small voxel models meshed with the same AO mesher, and their legs and oars are animated boxes.
- **Water**: planar reflections from a custom reflector (a mirrored camera with an oblique clip plane), one for the river and one for the garden pool. That pool is where the Taj is mirrored. The water shader adds analytic ripples, Fresnel, distortion, sun glints and sparkle, boat wakes and ripple rings.
- **Light**: a low east-south-east sun (warm, 8192² PCF-soft shadow map, long shadows), hemisphere fill, and image-based ambient light taken from the procedural sky through PMREM.
- **Post-processing**: half-float MSAA render target → UnrealBloom → ACES tone mapping and sRGB output → a light vignette and warm grade.
- **Camera**: wide view of the whole island, then a 25° orbit (−14° to +11°) while pushing in from 700 to 380 units and easing the target onto the Taj. The motion is already under way on frame 1.
- **Determinism**: all randomness comes from seeded PRNGs at build time. `window.renderAt(t)` poses everything purely from `t`, refreshes the shadow map and both reflections, then renders one frame. Rendering the same `t` in two separate browser sessions gave byte-identical PNGs.
- **Source**: the HTML is assembled from `src/*.js` by `render/build.mjs`. The only external dependency is three.js 0.170.0 (core plus `examples/jsm` addons) from jsdelivr, loaded through an import map. There are no textures, models, HDRIs or fonts.

## Exact render command
```
cd <this folder>\render
node build.mjs                      # concatenates src/ -> ../taj.html
node render.mjs video ../taj.mp4    # deterministic capture
```
`render.mjs` serves the folder on a random 4xxxx port and launches the local Edge (`msedge.exe`) through `playwright-core` 1.65.2. The browser flags are `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`. The page is set up as a 1280×720 viewport at `deviceScaleFactor: 2`, so it renders at 2560×1440 (2× supersampled).

At startup the script reads `WEBGL_debug_renderer_info` and aborts if it reports SwiftShader. On this run it reported `ANGLE (NVIDIA GeForce RTX 5090 Direct3D11)`.

For each of the 420 frames it calls `renderAt(i/30)`, takes a PNG screenshot and pipes it into ffmpeg:
```
ffmpeg -f image2pipe -framerate 30 -c:v png -i - -vf scale=1280:720:flags=lanczos,format=yuv420p \
       -c:v libx264 -profile:v high -preset slow -crf 16 -pix_fmt yuv420p -r 30 -frames:v 420 \
       -movflags +faststart -an taj.mp4
```
Stills: `node render.mjs stills <dir> t1 t2 …`. Debug camera: set env `Q="cam=x,y,z,tx,ty,tz,fov"`.

## Output (ffprobe)
- h264 High, yuv420p, 1280×720, 30/1 fps, 420 frames, 14.000 s, 24.6 MB, no audio
- `stills/frame_000.png`, `frame_150.png`, `frame_300.png` and `frame_419.png` were extracted from the MP4 (t = 0, 5, 10 and 13.97 s).

## Timing
- Total build time is about 1 h 20 min (13:48 to 15:08 local time), including about 15 rounds of render, inspect and fix.
- Scene build plus the first frame takes about 2.5 s in the browser.
- The final 420-frame 2× supersampled capture took 238 s (about 0.56 s per frame, including PNG encode and transfer).
