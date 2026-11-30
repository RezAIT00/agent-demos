# Walt Disney World: voxel sky island

## Files

| Path | What it is |
|---|---|
| `disney-world.html` | The whole diorama in one file (about 300 KB). Its only external dependency is three.js 0.170.0 from jsDelivr, through an import map. |
| `disney-world.mp4` | 1080×1080, 30 fps, 12.0 s, 360 frames, H.264 High, yuv420p (BT.709), CRF 16, faststart, no audio. |
| `stills/` | Four PNG frames taken from the MP4, at 0, 3, 6 and 9 s. |
| `src/` | The 27 source files (about 5,900 lines) that the HTML is built from. |
| `tools/` | Build, render, check and screenshot scripts. |

Opened normally, the HTML plays the loop live (it needs internet access to load three.js). With `?render=1` it exposes
`window.renderAt(t)`, which poses the whole scene for time `t` and draws one frame. `size`, `ss` and `samples` are
optional URL settings.

## What's in the scene

- **Island:** wavy coastline, layered rock strata, mossy outcrops, roots, Spanish moss, fronds, bougainvillea and a
  spiked underside. It has two wide waterfalls and four small ones, with mist.
- **Landmarks:** Cinderella Castle with its moat and bridge; Main Street and the brick station; Spaceship Earth and a
  World Showcase lagoon; the Tree of Life with bark carvings and a savanna; Space Mountain; Big Thunder; the Hollywood
  Tower Hotel; the Contemporary with the monorail through its atrium.
- **Motion:** four monorail trains, the steam train, mine train, drop elevator and lightning, parade, 649 guests,
  riverboat, ferries, speedboats with wakes, two Skyliner lines, egrets and pelicans, a rocket spinner, animated
  savanna animals, three hot-air balloons, clouds and 14 fireworks bursts per loop.
- **Six floating islets:** carousel, teacups, balloon cart, flamingo pond (with its own waterfall), lighthouse and
  lifeguard beach.

There are no characters, mascots, logos or lettering. The balloons are plain round ones, the carvings and wildlife are
ordinary animals, and the station clock has hands but no numbers.

## Key techniques

- **Custom voxel engine:** chunked grids with hidden-face culling, per-vertex ambient occlusion, a coarse large-scale
  occlusion pass and lamp light baked into the vertices. Voxel size is 1.0 for the terrain and the Tree of Life
  canopy, mostly 0.5–0.75 for other scenery and landmarks (0.6 for the castle), and finer for vehicles and guests.
  There are about 1.43 million visible voxel faces.
- **Not everything is cubes:**
  - Spaceship Earth is real geometry: 1,280 geodesic faces, each raised into a three-sided pyramid. Square voxel faces
    could not show the triangular facets.
  - Tracks, the monorail beam, cables and trestles are thin angled boxes.
  - Water, waterfalls, sky, smoke, mist and fireworks are shaders and sprites.
- **Frame pipeline:** HDR, a 4096 px shadow map, screen-space ambient occlusion, a mirrored reflection pass for the
  water, bloom, ACES tone mapping, a light colour grade and dithering.
- **Antialiasing and soft shadows:** in render mode each frame is drawn at 2160 px as 16 sub-frames, each with a
  slightly shifted camera and sun. They are averaged, then filtered down to 1080 px.
- **Seamless loop:** every motion completes whole cycles in 12 s. Where a repeated object moves only part of its route,
  it lands where an identical one started. This covers the monorail's two alternating liveries, the gondolas' six-colour
  sequence and the repeated bird flocks.
- **Camera:** it swings ±25° (a 50° arc) and back, `25° · sin(2πt/12)`, at a 31° downward angle with a 4.5% zoom. A
  one-way orbit could not loop seamlessly.

## Render command

```powershell
cd <this folder>
npm install --prefix tools          # only if tools\node_modules is missing
node tools\build.mjs                # src\*.js -> disney-world.html
node tools\render.mjs --ss 2 --samples 16
```

`render.mjs` uses `playwright-core` to drive the installed Chrome with
`--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, and it stops if it detects a software renderer. This render
reported an NVIDIA GeForce RTX 4070 Ti (ANGLE, Direct3D11). It steps `renderAt(i/30)` through all 360 frames and pipes
the PNGs into ffmpeg:

```
-c:v libx264 -profile:v high -level 4.2 -preset slow -crf 16 -pix_fmt yuv420p
-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -an -movflags +faststart
```

Other checks: `node tools\verify.mjs` (repeatability, loop seam, live playback) and `node tools\frame_check.mjs`
(framing).

## Checks run

| Check | Result |
|---|---|
| Same frame re-rendered after other frames | Identical PNG |
| `renderAt(12)` against `renderAt(0)` | Identical PNG |
| Mean pixel change across the seam, frame 359 to 0 (0–255 scale) | 9.87; the neighbouring steps are 9.86–9.89 |
| Frame-to-frame change across the finished MP4 | No sudden jumps |
| Framing, sampled every 0.25 s | Island, islets and hot-air balloons stay within pixels 27–1064 of 1080. Background clouds can crop. |
| Live page in headless Chrome | Animates with no console errors or warnings, about 170 fps at 1280×800 on this PC |
| Frames from the final MP4, reviewed by eye | 0, 3, 6 and 9 s, the last frame and the seam |

During the build I also held the camera still and mapped which pixels change over the loop. About 35% did: water, falls,
rides, vehicles, wildlife, islets and sky. Buildings and cliffs are meant to stay still.

## Time taken

About 50 minutes from the first command to the finished files, including the repeated render-and-review passes. The
final 360-frame render took 49 s. The page builds the world in a few seconds when it opens.

## Limitations

- The park layout is compressed to fit one island and is not geographically accurate.
- When the camera faces straight on (0 and 6 s), Main Street shows mostly rooftops and the station hides part of the
  street. The storefronts and parade read better around 3 and 9 s.
- Around 3 s, the castle's left turrets cover part of the Tree of Life's trunk.
- At 1080p, guests, parade floats, elephants and the bark carvings are small. Their detail is much clearer in a close-up
  than in the video.
- Live playback draws one sample per frame, so its edges and shadows are rougher than in the MP4.
