# Agra, 1653

A procedural Three.js diorama of the Taj Mahal, its charbagh and sandstone companion buildings, Agra Fort, the Jama Masjid, and the city along the Yamuna. The camera orbits 25 degrees and pushes in over 14 seconds. More than 400 people populate the gardens, ghats, bridge, bazaar, boats, and procession. Kites, birds, fountains, wakes, flags, rooftop smoke, and river mist are animated from the opening frame.

The architecture uses extruded arch openings, faceted onion-dome profiles, and instanced beveled blocks. The rock strata and riverbed share a voxel grid. An orthographic mirror pass with an oblique clipping plane renders the Taj's reflection in the garden pool. The pool rim and the great gate crop the reflection as the camera moves. Directional shadows, seeded ground-truth ambient occlusion, ACES filmic tone mapping, and bloom shape the morning light.

## Playback and capture

Open [taj.html](taj.html) in a current browser. The only external requests are for Three.js and its addons, pinned to 0.170.0 on jsDelivr. The page generates its own geometry, colors, background, and effects. The live animation loops. Calling `window.renderAt(t)` stops autoplay and renders the scene at a fixed time in seconds. The capture runner enables `?capture=1` to select a 2560×1440 framebuffer.

Run the following in this directory with Node, FFmpeg, and Microsoft Edge installed.

~~~powershell
npm.cmd install --no-save --package-lock=false playwright-core@1.65.2
node render.mjs
~~~

[render.mjs](render.mjs) starts a local server on a random 4xxxx port. Playwright drives the system Edge with ANGLE D3D11 and checks the hardware renderer. It seeks to each frame at `n / 30` before sending a lossless framebuffer PNG to the encoder. FFmpeg downsamples with Lanczos.

~~~text
ffmpeg -hide_banner -loglevel warning -y -framerate 30 -f image2pipe -c:v png -i pipe:0 -vf scale=1280:720:flags=lanczos -frames:v 420 -an -c:v libx264 -profile:v high -pix_fmt yuv420p -preset fast -crf 17 -movflags +faststart taj.mp4
~~~

## Verification and timing

The capture used the NVIDIA GeForce RTX 5090 through Direct3D 11. The first PNG had identical bytes after seeking away and back, and across browser launches. The live page opened successfully from the local HTML file. Review frames were decoded from the final video at 0, 3, 6, 9, 12, and 13.967 seconds. Four of them are in [stills](stills/).


FFprobe verified 1280×720, 30 fps, 420 decoded frames, and a 14.000-second duration. The 12,171,561-byte MP4 has one H.264 High video stream in yuv420p and stores its metadata before the media data. The final capture and encode took about 48 seconds. Total build and review time was 14 min 56 s.
