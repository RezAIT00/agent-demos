# Dawn at the Copper Weir

A 14-second, single-take flight from the lanterns of a river settlement into a basalt chamber and back above the valley. The inhabitants fish and walk along the banks while a herd of split-horn grazers feeds on the terrace. The birds cross the falls twice, first in silhouette and later at the height of the camera.

## Playback

Open `blockworld-hdr.html` in a WebGL 2 browser with hardware acceleration. The file plays on a loop. It needs a connection to jsDelivr for Three.js 0.180.0. The meshes, textures, motion, lighting and post effects are generated in the page. It has no UI or soundtrack.

Calling `window.renderAt(t)` stops automatic playback, evaluates the scene at the given time in seconds and draws one frame. The pose, creature animation, particle ages, waves, material flow, camera shutter and grain all use this time. A seeded generator fixes the map and material data. The optional `?capture=1920` query starts paused with a 1920 × 1080 canvas.

## Scene and light

- The terrain, buildings and canopies occupy a one-metre voxel grid. The renderer batches exposed faces, computes occlusion from adjacent cells and shades a curved bevel at each face boundary. Small cuboids form the moving characters and fine details such as rails, lantern frames and reeds. Grass blades and atmospheric effects use separate light geometry.
- A procedural texture array stores pigment, height, roughness, normal and cavity data. Voronoi fractures, quartz flecks, irregular bark furrows and layered leaf silhouettes are generated at startup.
- A 3D irradiance volume spreads light through open cells from windows, lamps, ore and lava. Filtered sun shadows, screen-space contacts, local highlights and a shadow-sampled fog integral provide depth. The atmosphere uses an analytic Rayleigh and Mie approximation.
- The river uses a mirrored view, a depth-aware displaced sample of the bed, wavelength-dependent absorption, Fresnel weighting and moving caustics. Wet stone uses rough screen-space reflection. The windows use a procedural illuminated layer sampled through perturbed refraction vectors. Lava has advected crust and a localized heat distortion.
- The main image is rendered at 3840 × 2160 into half-float buffers. The lens pass combines selective focus, a short camera shutter, six scales of bloom, subtle flare, a fitted ACES curve, grain and a 2 × 2 resolve. The MP4 is a tone-mapped BT.709 delivery.

## Reproduce the capture

Use PowerShell from this folder with Node.js, Microsoft Edge, FFmpeg and ffprobe available. The lockfile pins the local capture tools. The browser loads the exact same Three.js build from the local npm installation during capture. Normal playback uses the pinned import map.

```powershell
npm.cmd ci --no-fund --no-audit
$env:W = '1920'
node capture.mjs check
node capture.mjs film | Tee-Object -FilePath render.log
node review.mjs
```

The driver starts a temporary loopback server on a random port in the 41000–49899 range and runs Edge with ANGLE D3D11. For each index from 0 through 419 it calls `window.renderAt(index / 30)`, reads RGBA pixels and pipes them to the encoder. The encoder invocation is

```text
ffmpeg -y -loglevel error -f rawvideo -pix_fmt rgba -s 1920x1080 -r 30 -i pipe:0 -vf "vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -an -c:v libx264 -preset slow -crf 16 -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart blockworld-hdr.mp4
```

## Checks

- WebGL reported ANGLE on an NVIDIA GeForce RTX 5090 using Direct3D 11. The driver rejects software rendering.
- The determinism test renders times 0, 7.75 and 0. Both full-resolution opening PNGs produced identical SHA-256 values beginning with `8c44a16ab239`.
- `node capture.mjs audit` samples camera clearance against static and moving block bounds for all frame times and the endpoint. The nearest static surface was 0.76 m away. The nearest moving part was 1.33 m away. The near plane is 0.075 m.

- Opening the file directly in Edge loaded its pinned CDN modules and played at approximately 55 frames per second in a short headless test on the capture machine. Live performance depends on the GPU.
- FFprobe decoded one H.264 High stream, 1920 × 1080, 30/1 fps, yuv420p, 420 frames, 14.000 seconds, 73,157,403 bytes. The file contains no audio. Its moov atom precedes mdat. All 420 decoded frame hashes were distinct.
- I reviewed decoded frames 0, 72, 90, 109, 160, 180, 237, 270, 306, 345, 360 and 419. The four full-resolution PNGs in `stills` are frames 0, 109, 237 and 419.

## Timing

The final frame-by-frame capture and x264 encode took 210.910 seconds, including browser startup. The full build, visual iterations, capture and verification took approximately 18 minutes on 11 December 2026.

## SHA-256

- `blockworld-hdr.html` — `989be0c46dc15e6f8db5aabe644ee79ea2145fa86c7cd54ef348f910d83c0aac`
- `blockworld-hdr.mp4` — `4152d4b7f35fbcb365d6ae6484302fee0295cbeccf65a133084abe6d1f5be514`
