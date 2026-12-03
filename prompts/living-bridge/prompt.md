Create a single self-contained HTML file using three.js that renders army ants building structures out of their own bodies: a living bridge across a gap in their trail, and at dusk a living nest of hundreds of thousands of ants.

THE BIOLOGY (keep to this)
Army ants (Eciton burchellii) raid across the rainforest floor in a fan-shaped swarm, driving out insects and other prey.
When the trail meets a gap, workers hook their legs together with their claws to form a bridge. The bridge grows wider when traffic is heavy, and slides toward the shortest path, with ants joining and leaving it constantly.
At night the colony builds a bivouac: a hanging nest made entirely of interlinked ants, with tunnels and chambers inside that hold the queen and the brood. Soldiers with long sickle-shaped jaws guard the edges.

THE ANTS
Anatomically convincing workers in several sizes plus soldiers: segmented bodies (head, thorax, narrow waist, abdomen), elbowed antennae, six legs with claws, and a glossy reddish-brown cuticle with fine hairs. Animate thousands of them with real leg gaits (alternating tripods) on the GPU, not sliding sprites.

THE FILM (24 s, 30 fps, motion from the first frame)
0–5 s: low macro in the jungle leaf litter. The raid front pours toward the camera like a living tide, with crickets and spiders fleeing.
5–12 s: the column meets a gap between two leaves. Ants link up, and the bridge forms, widens and shifts, while the traffic streams across it. The camera crosses on the bridge itself.
12–18 s: dusk. Thousands of ants climb a fallen log and cluster into a hanging curtain that thickens into a bivouac.
18–24 s: a cutaway reveals the inside of the living nest: walls and tunnels made of ants, the huge queen, white larvae, and soldiers at the openings. The camera pulls back to the whole bivouac glowing in fireflies' light.

LOOK
Humid rainforest: wet leaves, moss, dappled light shafts, macro depth of field, subsurface glow in the leaves, then blue dusk with fireflies. Filmic tone mapping.

SOUND
Give the film a complete sound design: ambience, sound effects synced to the on-screen events, and a music score where it helps. Derive cue times from the same timing code the film uses, so every hit lands on the exact frame it belongs to.
- The forest: rainforest ambience, with insects, distant birds and drips.
- The raid: a growing rustle of thousands of tiny footsteps (granular), with crickets and spiders scattering.
- The bridge: a dense, close-up tick and patter of legs and claws.
- Dusk: frogs and cicadas, and a quiet hum inside the bivouac.
- The score: subtle, organic and percussive.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing); apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx).

1. `army-ants.html`: the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) from an exact pinned version on jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs or fonts: everything is generated in code. Opened normally it plays the film live. With `?render=1` it exposes `window.renderAt(t)` (t in seconds), which poses everything for time t and renders exactly one frame. It must not depend on wall-clock time or on the order frames are rendered in, so re-rendering a frame gives the identical image. Anything simulated (physics, particles, flocks, fluids) is stepped with a fixed timestep from t=0 and cached or replayed.
2. `army-ants.mp4`: rendered from that same file. 1080x1080, 30 fps, exactly 24.0 s (720 frames), H.264 High, yuv420p, CRF 18 or lower, `-movflags +faststart`, no audio, no text or UI in frame.
   - Capture deterministically frame by frame through `renderAt` with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Chrome or Edge, and pipe the frames into ffmpeg. Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), e.g. `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` on Windows, or run headed.
   - Render supersampled (e.g. 2x) and downscale for crisp edges. Verify with ffprobe.
3. `stills/`: 4 PNG frames from the video.
4. `NOTES.md`: what you built, key techniques, the exact render command, how long it took, and a Sound section with the cue sheet (time → sound) and the exact audio commands.
5. `audio/` and `army-ants-sound.mp4`: the soundtrack, muxed onto the film.
   - Generate everything yourself, free and locally: procedural synthesis in code (a Node or Python script, or an OfflineAudioContext), and/or local audio-generation tools if you have them. Don't use paid services, voices or cloned voices, downloaded samples or copyrighted music.
   - Make the audio render reproducible (seeded) and keep its source in an `audio/` folder. Export a 48 kHz stereo WAV, `audio/army-ants.wav`, exactly as long as the video.
   - Mix for X: integrated loudness about −16 LUFS, true peak at or below −1 dBTP, no clipping, and short fades at the start and end.
   - Add the audio without re-encoding the picture: `ffmpeg -i army-ants.mp4 -i audio/army-ants.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart army-ants-sound.mp4`. Keep the silent `army-ants.mp4` as well.

Quality bar: look at your renders (open the PNGs with your image-reading tool) again and again while you build, and critique them harshly. Is the bridge physically built from linked ants that adjust over time, rather than a static mesh? Do the ants walk with real gaits? Is the bivouac readable as made of ants, from outside and inside? Any flat lighting, z-fighting, holes, aliasing, flicker, floating objects or dead, static areas? Fix and re-render. Before calling it done, extract and review frames from the finished MP4 (start, every ~3 s, end).

Check the sound too. You can't listen, so measure: loudness and peak (ffmpeg ebur128), matching duration, and an AAC stream present (ffprobe). Render a spectrogram and a waveform image (ffmpeg showspectrumpic and showwavespic), look at them, and compare them with your cue sheet. Every big event should line up with its frame, with no unintended gaps, clicks or clipping.

Final reply: absolute paths to `army-ants.html`, `army-ants.mp4` and `army-ants-sound.mp4`, the ffprobe stats (resolution, fps, frame count, duration, file size, and the audio stream), the loudness and true-peak numbers, a short cue-sheet summary, a 3-5 line summary, and the total build time. Say plainly that a human should listen before posting.
