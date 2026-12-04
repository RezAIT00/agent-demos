# TALUS 07

Talus is a 50-metre walking foundry with a segmented cyan visor, an orange starboard shoulder, a port survey drum and paired ceramic exhaust stacks. The lens follows one suspended foot up through the assembly, catches the machine coming through the doors, then tracks a turn across the basalt. The cockpit cut puts the viewer behind the live load displays. The last impact carries across the ridge after the machine has visibly stopped.

## Delivery

| Item | Measured result |
|---|---|
| Film | 1920 × 1080, 900 decoded frames, 60 fps constant, 15.000 s |
| Video | H.264 High, level 4.2, yuv420p, BT.709, CRF 17 |
| Audio | AAC-LC stereo, 48 kHz, 254,124 bit/s measured |
| Encoded loudness | −16.41 LUFS integrated, −1.58 dBTP |
| File size | 30,519,707 bytes |
| Standalone HTML | 663 lines |
| Total build, capture and verification time | Approximately 36 minutes |
| Capture hardware | NVIDIA GeForce RTX 5090 through ANGLE D3D11 |

The seven full-resolution PNGs in `stills/` were decoded from the delivered MP4.

## Picture and simulation

- The single HTML contains the vector and matrix math, mesh generators, WebGL2 renderer, shaders, fixed-step physics, camera choreography and interactive controls. Instancing draws 13,342 static objects across the dock and terrain. Moving batches hold the articulated machine, suspension gear, doors and ballistic debris.
- The legs solve a two-link knee triangle between each hip and hock. The ankle linkage and telescoping rams use those joint positions. Swing planning samples the ground along each proposed stride, fits the foot to the slope and adjusts individual toe angles. Alternating support moves the pelvis and counter-rotates the chest. A damped spring absorbs the load at touchdown.
- A 240 Hz simulation advances to the requested time. Seeded emission schedules, position-constrained Verlet hoses, ballistic rocks with restitution and ground-contact events support repeatable backward seeks. The gait drives the cockpit displays. The terrain scanner samples the actual moving field ahead of the head.
- Footprints displace the heightfield, raise the rim, alter the surface normal and darken radial fractures. A fast displacement pulse travels outward underneath the dust. Interactive walks bake older imprints into the terrain vertices. Camera shake propagates separately from audible pressure.
- The renderer builds a ray-integrated cloud panorama and mipmapped lighting environment, procedural paint and basalt textures, a wet-deck planar reflection, GGX lighting, filtered shadow maps, screen-space ambient occlusion, transparent smoke particles, headlamp shafts and localized exhaust refraction. The cockpit uses a canvas texture on the physical instrument panel.
- Each output frame accumulates three 3840 × 2160 samples over a 1/120-second shutter. Each sample is spatially filtered to 1920 × 1080. Bloom and the filmic curve follow linear accumulation. The capture driver calls `renderFrame(frame / 60)` and pipes a lossless PNG for each frame to FFmpeg.

## Interactive controls

Open `titan-mech.html` normally. W and S drive, A and D steer, Shift runs, and a click sets a terrain destination. Drag to look around. C enters or leaves the cockpit, F toggles IK and support diagnostics, R rebuilds the machine and H hides the control guide.

Open `titan-mech.html?render=1` for deterministic film rendering. The page makes no network requests.

## Reproduction

Run from the film directory in PowerShell. The locally installed capture dependency is `playwright-core`. The driver selects the installed Edge binary, uses a project-local profile and checks the unmasked GPU adapter before capturing.

```powershell
node audio/render-stems.mjs
node audio/score.mjs
node capture/render.mjs
node capture/finish.mjs
node capture/verify.mjs
node capture/container-check.mjs
node audio/audit.mjs
```

The render driver executes this picture encoder with its PNG stream on standard input.

```powershell
ffmpeg -hide_banner -loglevel warning -y -f image2pipe -framerate 60 -vcodec png -i pipe:0 -an -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -preset medium -threads 8 -profile:v high -level:v 4.2 -crf 17 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv -movflags +faststart "<this folder>\capture\picture.mp4"
```

The finishing script muxes the picture and 720,000-sample stereo master with this command.

```powershell
ffmpeg -hide_banner -loglevel error -y -i capture/picture.mp4 -i audio/final-mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -profile:a aac_low -b:a 256k -ar 48000 -ac 2 -t 15.000 -movflags +faststart titan-mech.mp4
```

## Sound and verification

The 84 timed layers use 20 Lumina renders. The cue sheet records every picture time, arrival time, catalog ID and source render command. The mix graph preserves individual trims, pitch rates, perspective filters, stereo positions and sample delays. The close footfall at 7.100 s arrives at 7.129 s. The last plant at 13.100 s reaches the wide camera at 13.511 s.

The review directory contains source-frame samples every 1.5 seconds and the final frame, the Lumina inspection storyboard, a marked waveform, audio measurements and the container report. Every decoded video timestamp advanced by 256 ticks on the 1/15360-second time base. The MP4 index precedes the media payload.

Five random-access render times produced matching image hashes on repeated visits. The interactive check exercised driving, steering, running, cockpit mouse look, the control guide, IK diagnostics, terrain picking, footprint archiving and assembly reset.

