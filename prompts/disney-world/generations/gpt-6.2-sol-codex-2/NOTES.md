# Walt Disney World voxel diorama

## Scene

The floating island is a stylized composite of the Orlando resort. Cinderella Castle and the Victorian storefronts face Seven Seas Lagoon. Spaceship Earth has separately modeled triangular panels, and the Tree of Life has layered voxel foliage, exposed roots, and animal reliefs. Space Mountain, Big Thunder Mountain, the Hollywood Tower Hotel, and the Contemporary Resort have their own modeled silhouettes. Six smaller islands carry the rides, cart, pond, lighthouse, and lifeguard tower.

All geometry, material patterns, lights, and animation are generated in the HTML. The terrain uses a stepped limestone, sandy clay, sand, and peat cross-section. Instanced geometry handles the voxel terrain, vegetation, and guests. Direct shadows, procedural ground-contact ambient occlusion, ACES tone mapping, and additive light halos provide the sunset lighting. Shader-driven water and mist animate a lagoon, two main waterfalls, four smaller falls, and the teacup islet’s falls.

The camera travels a 49° arc and eases back to its opening pose. Trains, boats, gondolas, parade floats, guests, rides, birds, balloons, and fireworks all derive their poses from the same 12-second time parameter. Open the HTML normally for playback, or append **?render=1** to pose a frame with **window.renderAt(t)**. Three.js 0.180.0 is the single runtime dependency and loads from jsDelivr.

## Render

The commands below run in the delivery folder. The capture script uses Microsoft Edge through Playwright Core, with a random port in the 40000–49999 range. It checks the renderer string before requesting all 360 frames. Edge reported ANGLE on an NVIDIA GeForce RTX 3090 with Direct3D 11.

~~~powershell
npm.cmd install --no-audit --no-fund --prefix .tools playwright-core@1.65.2
node render.mjs video 2160
~~~

The capture script pipes 2160 × 2160 RGBA buffers to this FFmpeg command. Lanczos downsampling resolves the supersampled render to 1080 × 1080.

~~~powershell
ffmpeg -hide_banner -loglevel warning -nostdin -y -f rawvideo -pixel_format rgba -video_size 2160x2160 -framerate 30 -i pipe:0 -vf vflip,scale=1080:1080:flags=lanczos:out_color_matrix=bt709 -c:v libx264 -preset medium -crf 17 -profile:v high -pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart -an -frames:v 360 disney-world.mp4
~~~

## Verification

Opening the HTML directly as a local file in Edge advanced the animation without a web server.

The capture script compared full-resolution pixel hashes at 0 s, 3.237 s, 12 s, and 0 s again. The frames at 0 s and 12 s matched byte for byte, including the frame repeated after a seek. The 3.237 s frame had a different hash.



I inspected decoded frames from 0, 3, 6, 9, and 11.967 seconds, plus the transition from frame 359 back to frame 0. Mean absolute luma change across the seam was 4.34 levels out of 255, compared with 4.23 and 4.18 levels on the immediately adjacent transitions. Four decoded stills are in the stills folder.

FFprobe verified a single video track, H.264 High, yuv420p, 1080 × 1080, 30 fps, 360 frames, and a 12.000-second duration. The file is 13,173,104 bytes. The MP4 metadata precedes the media payload, which confirms fast start.

GPU capture and encoding took 5 min 29 s.
Total build, render, and verification time was 23 min 16 s.
