# Agra, 1653 — deterministic voxel film

## What is in the scene

The page constructs a floating, stratified sandstone-and-earth island entirely from procedural geometry. The Yamuna is cut through the front of the island and crossed by a bridge of moored boats. The riverfront has stepped ghats, washermen, ripples, ferries, fishermen and an animated royal barge.

The symmetrically planned Taj complex contains the marble plinth and chamfered mausoleum, pointed-arch recesses, stacked side arches, inlay and calligraphy-like voxel bands, the onion dome on its drum, lotus crown and gold finial, four chhatris, roof pinnacles, four tapering minarets, the red sandstone mosque and its twin, the charbagh, marble-edged water channels, raised lotus pool, fountains, cypresses and flower beds. The long pool uses a real planar reflection. Agra Fort, its bastions and battlements, the striped-domed Jama Masjid, dense havelis, bazaar awnings and trees surround the monument.

Hundreds of articulated voxel citizens populate the roads and gardens. Elephants, camels, carts, boats, oars, birds, parrots, kites, flags, cooking smoke, fountain droplets and river mist are all functions of the supplied time value.

## Techniques

- Three.js `0.170.0`, pinned through a jsDelivr import map; no models, photographs, HDRIs, fonts or downloaded textures.
- Rounded unit voxels are hardware-instanced. Static architecture is grouped into a small number of material batches; dynamic life uses preallocated `InstancedMesh` buffers.
- Seeded initialization and analytic motion make `window.renderAt(t)` independent of wall-clock time.
- A 25-degree eased orbit and gentle push-in are evaluated from `t/14`.
- ACES filmic tone mapping, warm low sunlight, a 4096 shadow map, ground-truth ambient occlusion, soft bloom, exponential mist and a procedural sky gradient provide the early-morning look.
- Capture uses a 2560×1440 drawing buffer and Lanczos downsampling to 1280×720.

## Exact render command

From this directory, with Node.js, ffmpeg and ffprobe on `PATH`:

```bat
npm install
npm run render
```

Equivalently, after `npm install`:

```bat
node capture.cjs
```

`CHROME_PATH` or `EDGE_PATH` can override browser detection; `FFMPEG_PATH` and `FFPROBE_PATH` can override tool detection. The script refuses SwiftShader/software WebGL, captures exactly 420 PNG frames through `renderAt(i/30)`, pipes them directly to ffmpeg, verifies the finished file with ffprobe, extracts four PNG stills from that MP4, and writes `render-report.json`.

The ffmpeg encoding stage is equivalent to:

```bat
ffmpeg -f image2pipe -framerate 30 -i - -an -vf scale=1280:720:flags=lanczos -c:v libx264 -preset slow -crf 17 -profile:v high -pix_fmt yuv420p -r 30 -fps_mode cfr -frames:v 420 -movflags +faststart taj.mp4
```

The measured GPU, render duration, byte size and ffprobe verification are appended below by the capture script.
