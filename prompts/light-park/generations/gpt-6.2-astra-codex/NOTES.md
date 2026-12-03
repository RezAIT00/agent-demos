# Noctiluca

A fourteen-second voxel light festival on a floating island. The opening holds enough moonlight to see walkers, fireflies and the lake before a ring of light spreads from the tower. A lantern whale hangs over the treetop walk, a narrow-gauge train circles the garden, and six firework shells burst over the water during the final three seconds.

## Scene construction

- A seeded generator places 26,226 geometry instances, including 2,550 stemmed glass orbs. The tunnel carries 2,173 bulbs on 27 arches. The whale uses individually shaped silk panels, brass ribs, throat pleats and articulated-looking fins.
- Seventy-four point light sources illuminate nearby surfaces with distance attenuation and a diffuse response to surface normals. The water combines a mirrored camera render, animated ripple distortion and specular highlights sampled from the same sources.
- The moon casts filtered shadows. Screen-space ambient occlusion adds depth around the miniature figures, trees and structures. HDR bloom and ACES tone mapping shape the highlights. The moon, stars, smoke, lanterns and terrain are all procedural.
- All poses, light chases, smoke puffs, spray and firework trajectories are functions of the requested time. Opening the HTML starts live playback. Calling `window.renderAt(t)` takes control of the canvas and renders the time supplied in seconds. Use `?capture` to start with the live clock stopped.

## Reproduce the render

Run these commands in PowerShell with Node.js, Microsoft Edge and FFmpeg available.

```powershell
Set-Location '<this folder>'
npm install --prefix .tools --no-audit --no-fund playwright-core@1.55.0
node .\render.cjs video
```

The capture script serves the HTML on a random port between 40000 and 49999. It loads three.js 0.170.0 from the pinned jsDelivr import map. Set `PARK_BROWSER` to select another Chromium executable.

Microsoft Edge 158.0.4370.45 reported an AMD Radeon hardware renderer through ANGLE D3D11. Playwright rendered the 420 timestamps from 0/30 to 419/30 at 2560 × 1440 and piped each lossless PNG directly to FFmpeg 8.1. Lanczos resampling produced the final 1280 × 720 frames. The encoder used libx264 High profile, CRF 17, yuv420p, BT.709 and faststart.

## Verification

Direct playback from a file URL advanced on the local GPU. The command `node .\render.cjs check` rendered 3.75 s, then 12.75 s, then 3.75 s again. Both images at 3.75 s had SHA-256 `2d28a94dc5a552ad742ad15addd8aba99b4be1eef6f2028f1dcae957346a724b` on this machine.

FFprobe decoded 420 frames and identified one H.264 High video stream at 1280 × 720, 30/1 fps, yuv420p and 14.000000 seconds. The MP4 is 14,031,605 bytes. Its `moov` box precedes `mdat`, and the x264 bitstream records CRF 17.

I reviewed decoded frames at 0, 2, 4, 6, 8, 10 and 12 seconds and the last frame. The four PNGs in `stills` come directly from video frames 0, 26, 96 and 385.

Total build, render and verification time was approximately 15½ minutes on 3 December 2026. The final capture and encode took 86.1 seconds.

