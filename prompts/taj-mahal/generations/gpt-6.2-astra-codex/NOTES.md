# Agra, 1653

A 14-second orbit begins above the Yamuna and closes on the Taj’s garden axis. The diorama contains 64 havelis and 311 people. A four-elephant procession approaches the Great Gate while a striped-canopy barge passes the ghats. The fort, Jama Masjid and paired sandstone prayer halls frame the marble tomb. The monuments and river bend are brought together at miniature scale to keep the city visible throughout the shot.

## Scene and animation

The HTML generates all geometry, colour patterns, foliage, water and smoke. Its import map pins three.js to `0.170.0` on jsDelivr. The first opening needs internet access to load that module. Opening the file directly in Edge starts live playback.

The mausoleum has a chamfered plinth and body, deep extruded pointed arches, lattice screens, floral inlay, a voxel-shell onion dome with a lotus crown, four chhatris and four ringed minarets. A second camera reflects the monument into the garden pools. The renderer combines variance shadow maps, contact shadows, screen-space ambient occlusion, restrained bloom and an ACES filmic curve.

Seeded construction places 28,053 geometry instances. The camera, figures, animal gaits, oars, boats, kites, birds, fountains, smoke and flags all sample absolute time. Calling `window.renderAt(seconds)` pauses live playback and presents the requested frame. The capture URL uses `?capture` to start paused.

## Reproduce the MP4

Run these commands in PowerShell. The local capture driver uses Edge or Chrome, a randomly selected loopback port in the 40000–49999 range, and FFmpeg from PATH.

```powershell
Set-Location '<this folder>'
npm.cmd install --no-save --package-lock=false playwright-core@1.65.2
node capture.cjs
```

The driver calls `window.renderAt(i / 30)` for frames 0 through 419. It reads each 2560×1440 WebGL canvas as a PNG and streams the images to the following encoder command. The main render target also uses four-sample MSAA.

```powershell
ffmpeg -hide_banner -loglevel warning -y -f image2pipe -framerate 30 -vcodec png -i pipe:0 -an -vf "scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -profile:v high -preset slow -crf 17 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart "<this folder>\taj.mp4"
```

## Verification and timing

- Edge 158.0.4370.33 reported NVIDIA GeForce RTX 5090 through ANGLE Direct3D 11. FFmpeg 9.0.1 performed the Lanczos downscale and H.264 encode.
- FFprobe counted 420 decoded frames at 1280×720, 30 fps and 14.000 seconds. The sole stream is H.264 High, 8-bit `yuv420p`. The file is 9,468,449 bytes. An MP4 box check found `moov` before `mdat`.
- Live playback advanced when the HTML was opened directly from disk. At capture resolution, visiting 4.25 seconds, then 10.8 seconds, then 4.25 seconds again produced byte-identical first and last PNGs.
- Visual review used decoded frames 0, 90, 180, 270, 360 and 419. The four PNGs in `stills` come from frames 0, 90, 270 and 419.
- Final capture and encoding took 57.255 seconds, or 58.051 seconds including startup. Construction, visual revisions, export and review took approximately 18 minutes 45 seconds.

