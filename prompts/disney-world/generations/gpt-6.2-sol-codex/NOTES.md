# Walt Disney World floating island

The 12-second diorama centers Cinderella Castle and Main Street, U.S.A., between Spaceship Earth and the Tree of Life. It compresses the parks into a single landscape of terraced Florida rock, connected lagoons, waterfalls, and six floating ride and garden islets. The castle orbit sweeps just under 50 degrees before easing back, with a small periodic zoom.

All geometry and color are generated in the HTML. Seeded instancing builds the masonry, slate roofs, gardens, rock strata, and foliage. Spaceship Earth uses inset triangular facets. The water, wakes, sky, and waterfall streaks use shaders. Warm directional lighting, soft shadow filtering, a depth-based ambient occlusion pass, and subtle bloom feed an ACES composite.

The monorails, steam train, mine train, Skyliner, parade floats, drop elevator, boats, rides, guests, birds, balloons, mist, and fireworks all take their pose from the same 12-second clock. Add ?render=1 when loading the HTML to expose window.renderAt(seconds). The standalone HTML was also opened from disk to check normal playback.

## Reproduce the capture

From the delivery folder, run the following in PowerShell. The capture script uses local Chrome or Edge, Playwright Core, and FFmpeg on PATH.

~~~powershell
npm.cmd install --prefix .render --no-save --no-audit --no-fund playwright-core@1.65.1
node .render/render.cjs audit
node .render/render.cjs render
~~~

The render command opens a loopback server on a random 4xxxx port, selects ANGLE D3D11, and rejects a software WebGL renderer. It reads one RGBA frame at 2160 × 2160 for each time n / 30, from n = 0 through n = 359. The frames go directly to FFmpeg with these encoding options.

~~~powershell
ffmpeg -hide_banner -loglevel warning -stats_period 10 -nostats -y -f rawvideo -pixel_format rgba -video_size 2160x2160 -framerate 30 -i pipe:0 -vf "vflip,scale=1080:1080:flags=lanczos,format=yuv420p" -an -c:v libx264 -profile:v high -preset medium -crf 17 -movflags +faststart -colorspace bt709 -color_primaries bt709 -color_trc bt709 disney-world.mp4
~~~

## Verification

- Chrome reported an NVIDIA GeForce RTX 4070 Ti through ANGLE D3D11.
- The 2160 × 2160 PNGs at 0 and 12 seconds both had SHA-256 1089ac45ea8511a82113d49c472a90e7e2c51746c4f891996760c506227c2599. A second sample at 3.733 seconds also matched when revisited out of order.

- The final MP4 was inspected at frames 0, 90, 180, 270, and 359, including a side-by-side check of frames 359 and 0. The four numbered stills contain the decoded video frames at 0, 3, 6, and 9 seconds.
- FFprobe counted 360 frames in a single 1080 × 1080 H.264 High video stream at 30 fps, with yuv420p pixels and a duration of 12.000 seconds. File size is 13,623,976 bytes. The MP4 metadata atom precedes its media data.
- Total build, capture, and review time was 30 min 21 s. The frame capture and encode took 6 min 15 s.
