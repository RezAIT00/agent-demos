# The Steward

A white ceramic ring hovers above an inhabited sky island. The glacier on the rear ridge feeds a river that divides around the museum district, drops through two inlets, and dissolves into mist below the cliffs. Six tree arcologies overlook a mammoth reserve, a working construction yard, a fusion court and a beach. The elevator stands on the eastern headland. The launch rail sweeps up from the western rim.

## What to look for

- Watch the lights in the sky trace a heart, unwind into a spiral and close into a ring. Below them, capsules travel in opposite directions on the space elevator.
- Follow the two trains around the island. The glowing diamonds under their track hold it above the terrain. The separate white rail on the west coast launches capsules with bright tails.
- The small glass dome beside the river shelters a grey data center. Its rooftop cooling fans, parked cars, fence, and visitors are easiest to pick out in a full-resolution still.
- The eight satellite islets carry a pruning robot, a mammoth calf and keeper, a painter and palette drone, a quantum chandelier, a hammock house, a library tree, a koi pavilion, and a miniature rainbow waterfall.

## Scene and animation

The HTML generates its geometry, materials, environment lighting and sky in JavaScript and GLSL. Its import map pins three.js to **0.170.0** on jsDelivr. The coastline encloses 3,679 terrain columns. Instanced meshes group the repeating basalt columns, balconies, people, trains and plants by geometry and material. Articulated figures and vehicles retain individual transforms.

The orthographic camera travels through a 40-degree arc and returns with a slight change in scale. Motion is evaluated from the supplied time modulo 16 seconds. The rotating ring uses a repeating six-panel ceramic and gold motif. River glints, waterfalls, fabricator blocks and launched capsules use offset cycles. Live playback uses multisample antialiasing. The offline capture takes four spatial samples per output pixel through 2? supersampling and Lanczos filtering. Both paths use a shadow map, depth-based ambient occlusion, HDR bloom and ACES tone mapping.

Open `post-asi.html` in Chrome to play the loop. The first load needs access to the pinned library. Open it with `?render=1` to pose a still with `window.renderAt(seconds)`.

## Reproduce the capture

From this directory in PowerShell, with Chrome installed at its default path and FFmpeg on PATH, run the following command.

```powershell
node .work/capture.cjs render
```

The capture script uses the installed `playwright-core@1.55.0` and a local copy of the same pinned three.js distribution. To restore these capture dependencies, run `npm ci --prefix .work`. The script serves the HTML on a random local port between 40000 and 49999, checks the WebGL renderer, and calls `renderAt(n / 30)` at 3840 × 2160 for each of the 480 frames. It pipes lossless canvas PNGs into FFmpeg, which applies a Lanczos downscale to 1920 × 1080.

The capture script uses the following encoder invocation.

```powershell
ffmpeg -hide_banner -loglevel error -y -f image2pipe -framerate 30 -c:v png -threads 4 -i pipe:0 -vf "scale=1920:1080:flags=lanczos:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -profile:v high -level:v 4.2 -preset medium -crf 17 -threads 8 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -an -movflags +faststart .work/capture-in-progress.mp4
```

The script moves the finished encode to `post-asi.mp4` after comparing the 4K PNGs rendered at 0 and 16 seconds.


## Final render and verification

The final capture, encoding and full-resolution endpoint comparison took **134.19 seconds** on an NVIDIA GeForce RTX 4070 Ti using ANGLE and Direct3D 11. FFmpeg 7.1 produced one H.264 High video stream at 1920 ? 1080, 30 fps, yuv420p and CRF 17. FFprobe decoded **480 frames** over **16.000 seconds**. The file is **32,546,576 bytes** with the MP4 index ahead of the video data for fast start.

The 3840 ? 2160 PNGs rendered at 0 and 16 seconds have the same SHA-256 digest, `90e9608142303a40b342d14a1f27040a25b234e8a46b6f88f8501fbdaa289fe5`. Twelve sampled times reproduced byte-for-byte in a second, shuffled pass. Frame 479 represents 15.9667 seconds so playback advances by the normal 1/30-second step across the seam.

I reviewed decoded frames 0, 120, 240, 360 and 479, the adjacent frames on both sides of the wrap, and a full-scale crop of the river districts. The four PNGs in `stills/` were extracted from the final MP4 at 0, 4, 8 and 12 seconds.
