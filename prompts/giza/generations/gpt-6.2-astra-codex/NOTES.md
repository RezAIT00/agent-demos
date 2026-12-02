# Khufu under construction

The 14-second orbit follows three hauling gangs up the timber-sleepered ramp. The pyramid has 29 full courses, individually jointed white casing stones, rough upper courses and a partial course on its working platform. Two timber scaffold decks carry the casing dressers. The gilded pyramidion waits beside the ramp. The quarry, queens’ pyramids, mastabas, workers’ settlement and flooded harbor share one layered, floating piece of the plateau.

## Scene and motion

The HTML generates its own meshes, textures and materials. A seeded generator sets stone sizes, joints, surface colors and placements. Instancing groups the rounded blocks, workers, plants and animals. The camera, articulated limbs, sledges, birds, river ripples, smoke, chips and spray are functions of the supplied time. Morning light combines directional shadows, hemisphere fill, contact shading, ACES tone mapping and a screen-space highlight bloom.

Open `giza.html` to play it. Ordinary playback loads Three.js 0.170.0 from the pinned jsDelivr import map. Calling `window.renderAt(seconds)` stops playback and renders the requested pose. The capture script checks that rendering 4.125 seconds, then 10 seconds, then 4.125 seconds again reproduces the first image exactly.

## Reproduce the render

From PowerShell, with Node.js, Microsoft Edge and FFmpeg on the machine, run the following commands. The capture script uses a local copy of the exact same Three.js package for the import-map requests. Set `GIZA_BROWSER` to select another Chromium executable.

```powershell
Set-Location '<this folder>'
npm.cmd install --no-save --no-package-lock playwright-core@1.65.2 three@0.170.0
node capture.cjs
```

Playwright drives Edge 158.0.4370.45 through ANGLE Direct3D 11 on an NVIDIA GeForce RTX 3090. It requests 420 poses at times `n / 30`, reads each 2560 × 1440 canvas and pipes high-quality JPEG frames to FFmpeg 8.1. The encoder command is below.

```text
ffmpeg -hide_banner -loglevel error -y -f image2pipe -framerate 30 -vcodec mjpeg -i pipe:0 -vf scale=1280:720:flags=lanczos:in_range=full:out_range=tv:out_color_matrix=bt709 -c:v libx264 -profile:v high -preset slow -crf 16 -pix_fmt yuv420p -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -an giza.mp4
```

## Verification and timing

FFprobe counted 420 decoded frames at 1280 × 720 and 30/1 fps. The single H.264 High video stream uses limited-range yuv420p. Duration is 14.000 seconds and file size is 11,807,700 bytes. The MP4 places the moov atom before mdat for fast start.

The final visual review used decoded frames 0, 90, 180, 270, 360 and 419. The stills folder retains frames 0, 180, 270 and 419 as PNGs. Final capture and encode took 22.994 seconds. Total build, iteration and verification time was about nine minutes.

