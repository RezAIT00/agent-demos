Create a single self-contained HTML file using three.js that renders "Ouroboros": a 30-second infinite zoom that loops perfectly. The camera dives inward forever. A glass marble cupped in a child's palm holds a spiral galaxy. The galaxy holds a solar system, the solar system holds a blue world, the world holds a coastline, the coastline holds a city, and the city holds one lit window. Behind it, in a child's bedroom, a child is holding up that same marble, and the last frame flows into the first with no seam. Posted as a loop, people should watch it again and again, trying to find where it starts.

## The idea

- Seven worlds, each nested inside the one before it. The film is one continuous dive through all of them that returns to exactly where it began.
- Every world is a fully built 3D scene with depth, parallax, motion and life. None of them is a flat picture, a zoomed texture or a 2D painting. When the camera passes through a world, its layers slide past each other the way a real place does.
- The worlds rhyme, so the loop feels inevitable rather than arbitrary:
  - The marble's coloured swirl has the same shape and colours as the galaxy's spiral arms.
  - The galaxy's star field reappears as glow-in-the-dark star stickers on the child's ceiling, in the same arrangement.
  - The solar system reappears as a slowly turning planet mobile above the child's bed, with the same planets and rings.
  - The blue world reappears as a globe on the child's shelf, with the same continents.
  - The city's skyline is the view outside the child's window, because the child lives in it.
  - It is dusk throughout. The city lies on the planet's line between day and night, so its lights are coming on as we arrive, and the room glows with a warm lamp.
- The planet is an Earth-like world of its own, not Earth. Generate its continents procedurally and use the same ones everywhere they appear.
- Nothing in the film carries a real brand, logo or copyrighted character, and the film contains no text at all.

## The first second

- Frame 0 is mid-dive, already moving fast, and is a striking image on its own, because X uses it as the thumbnail. The marble fills about a third of the frame, glowing in the lamp light, cupped in a child's palm.
- By about 1.5 s the camera is through the glass and the swirl inside is resolving into a galaxy. There is no slow start, no fade and no title.

## The seven worlds

Each world gets about 4.3 seconds. Times are targets, ±0.4 s. The marble world is split across the seam: it ends the loop and begins it.

1. **The marble (27.5–30.0 s and 0.0–1.5 s).**
   - A cat's-eye glass marble in a child's cupped palm, shot like macro photography:
     - real refraction and dispersion
     - caustics thrown onto the skin
     - tiny bubbles and imperfections in the glass
     - the coloured ribbon swirling inside
     - the lamp reflected on its surface
   - Show only part of the palm, never a whole hand. Give the skin fine texture, creases and subsurface scattering, with very shallow depth of field.
2. **The galaxy (1.5–6.0 s).**
   - The swirl resolves into a barred spiral galaxy, seen at an angle:
     - at least 500,000 star particles plus the unresolved glow of billions more
     - dark dust lanes
     - pink star-forming nebulae and blue young clusters along the arms
     - a golden core, and globular clusters in the halo
   - The camera dives toward an outer arm, through a glowing nebula, toward one yellow star.
3. **The solar system (6.0–10.3 s).**
   - The star has a granulated surface and arcing prominences.
   - On their orbits:
     - a scorched inner planet
     - the blue world with its moon
     - a banded gas giant with storms
     - a ringed giant whose rings are made of countless particles
     - an asteroid belt
     - a comet whose tail points away from the star
   - The camera dives toward the blue world.
4. **The planet (10.3–14.6 s).**
   - The blue world from orbit:
     - oceans with sun glint
     - swirling cloud systems and one hurricane
     - a thin atmospheric limb
     - aurora near a pole
     - the dusk line, with city lights coming on along the night side
   - The camera descends at the dusk line through layered cloud decks.
5. **The coastline (14.6–18.9 s).**
   - Out of the clouds over a dramatic coastline at dusk:
     - cliffs and a river mouth
     - forests and lines of surf
     - fishing boats with wakes
     - roads with moving headlights
     - a lighthouse beam sweeping
   - The lights of the city glow on the bay ahead.
6. **The city (18.9–23.2 s).**
   - A harbour city at dusk:
     - towers and an old quarter of tiled roofs
     - streets with traffic, trams and people walking
     - a ferry crossing the harbour
     - windows lighting up one by one
   - The camera dives toward one apartment block, and one warm window on an upper floor.
7. **The room (23.2–27.5 s).**
   - Through the window glass, beaded with rain, into a child's bedroom:
     - a warm lamp
     - bookshelves and toys
     - the planet mobile turning
     - the globe and the glow stars on the ceiling
     - the child's drawings pinned to the wall
   - The child sits cross-legged on the bed, seen from behind and over the shoulder: hair, shoulder, arm. The face is never seen in focus. They hold the marble up to the lamp.
   - The camera passes the child's shoulder toward the cupped hand and the marble, and arrives exactly at frame 0.

## Motion

- The whole film is one continuous exponential zoom.
  - Scale changes at a steady overall rate.
  - It eases a little to linger on each world's hero view and never stops.
  - It accelerates slightly through each entry.
- The subject being dived toward stays near the centre of the frame, drifting gently, so the zoom is easy to follow.
- Small arcs and gentle rolls add life. The motion should feel like falling through the universe, not like a 2D zoom on a picture.
- Every world is alive:
  - The galaxy turns subtly and nebula gas drifts.
  - Planets orbit, and the star's surface boils.
  - Clouds move and surf breaks.
  - Traffic flows and windows light up.
  - The mobile turns, the child breathes, and the marble's highlight shifts.

## Transitions

- Each world is entered through something physical that hides the switch:
  - refraction through the marble's glass into its swirl
  - the glow of a nebula
  - the planet's atmosphere and cloud decks
  - the coastal haze
  - the rain-beaded window glass
  - the child's fingers and the marble's glass
- No crossfades, dissolves, white-outs, black-outs, blur-outs or cuts.
- Give each world its own coordinate frame and scale so floating-point precision never breaks. Render the next world inside the region of the current one that it occupies, and hand the camera over once the next world fills the view.

## The seam

- The film is exactly 30.000 seconds. `renderAt(30)` must match `renderAt(0)`. The motion at the end must continue the motion at the start with the same velocity, direction, scale rate, light and grain.
- Everything animated must either repeat exactly every 30 seconds or be hidden at the seam, so that nothing jumps:
  - galaxy rotation
  - orbits
  - clouds
  - surf
  - traffic
  - the lighting of windows
  - the mobile
  - the child's breathing
  - flicker
  - film grain
- Prove it:
  - Produce `loop-check.mp4`: the film played three times end to end, encoded from the same frames and audio.
  - Compare the frames around the seam for any jump in position, speed, light, colour, grain or noise pattern.

## Sound

An original score, synthesised entirely in code, that makes the infinite feel physical. No samples, no narration.

- **Score:** an endlessly rising Shepard–Risset glissando woven into a slow, warm harmonic progression that resolves into itself every 30 seconds.
- **Each world has its own layer**, blended as we pass through:
  - **The marble:** a glassy ring, the child's quiet breath, the room's clock.
  - **The galaxy:** a vast, slow, choir-like pad.
  - **The solar system:** the star's deep hum and the rush of passing planets.
  - **The planet:** wind and the roar of entering the atmosphere.
  - **The coastline:** surf, gulls and a distant foghorn.
  - **The city:** traffic, a tram bell, far-off voices and an evening bell.
  - **The room:** rain on the window, a ticking clock and the soft clink of the mobile.
- **The audio loop:** exactly 30.000 seconds (1,440,000 samples at 48 kHz), with no click, gap or truncated tail at the seam. Reverb tails and delays must wrap around: render the loop twice and keep the second cycle.
- Master to -14 LUFS integrated (±1) with true peak at or below -1 dBTP.

## Look and realism

- Photographic in every world:
  - **The galaxy:** deep-sky astrophotography.
  - **The solar system and the planet:** spacecraft imagery.
  - **The coastline and the city:** aerial cinematography.
  - **The room:** a warm cinematic interior.
  - **The marble:** macro photography.
- No voxels, low-poly shapes, cartoon planets or clip-art stars.
- Use physically based materials with procedural colour, roughness and normal detail generated in code.
- Give the planet atmospheric scattering, cloud shadows and ocean specular.
- The city has real architecture and thousands of lit windows.
- Detail holds up at every distance the camera passes. Nothing is a blurry tile or an empty plane.
- Finish:
  - ACES tone mapping
  - restrained bloom
  - depth of field where a real camera would have it (macro and interior)
  - deterministic motion blur on fast moves
  - film grain that is itself seamless across the loop
  - clean antialiasing
- Use a logarithmic depth buffer or per-world near/far planes, so nothing flickers or jitters across the huge scale range.
- **Photosensitivity:** no full-frame white flashes, and nothing large strobing faster than three times a second.

## The live page

- Opened normally, the page shows one minimal line, "Click to start", then plays the loop forever with sound.
- The mouse wheel takes over the zoom.
  - Scroll to dive in or pull back through the worlds at your own pace, forever in either direction. Pulling back out of the marble reveals the child's room, then the city, and so on, until the galaxy turns out to be inside the marble again.
  - Three seconds after the last scroll, it eases back into autoplay.
- Space pauses.
- Performance: at least 45 fps at 1920×1080 on an RTX 4070 Ti. The page is ready within 20 seconds and shows a minimal loading indicator.

## Delivery

Work only inside `{{FOLDER}}` (create it if missing), apart from tool installs and caches. If you need a local HTTP server, use a random high port (4xxxx).

1. **`ouroboros.html`** is the single self-contained file.
   - Dependencies: the only external one allowed is three.js (core plus `examples/jsm` addons) at an exact pinned version from jsDelivr or unpkg, loaded via an import map. Generate every model, texture and sound in code: no downloaded models, images, HDRIs, fonts or audio.
   - Opened normally, the page is the live loop described above.
   - With `?render=1` it shows no UI and exposes three things:
     - `window.ready`, a promise that resolves when everything is built.
     - `window.renderAt(t)`, with time in seconds from 0 to 30. It poses the whole film and camera at time `t` and renders exactly one frame, independent of the wall clock or previously rendered frames. Rendering the same `t` twice must give the same image.
     - `window.renderAudio()`, a promise for the complete 30-second loop as 48 kHz stereo (Float32 channel arrays or a WAV in an ArrayBuffer). It is rendered offline and deterministically: seeded noise, no `Math.random`, no real-time recording.
2. **`ouroboros.mp4`** is rendered from that same file.
   - Format: 1920×1080, 60 fps, exactly 30.000 seconds (1800 frames).
   - Video encoding: H.264 High, yuv420p, CRF 16 or lower, with `-movflags +faststart`.
   - Audio: AAC-LC, 48 kHz stereo, 320 kb/s, taken from `renderAudio()` and exactly as long as the video. Loudness -14 LUFS integrated (±1), true peak at or below -1 dBTP. Measure with ffmpeg's `ebur128` filter.
   - Capture frames at `t = frame / 60` for frame indices 0 through 1799.
     - Drive the machine's Chrome or Edge with locally installed `playwright-core` or `puppeteer-core`.
     - Call `renderAt` for each frame and pipe the frames into ffmpeg.
     - Never screen-record in real time.
     - Make the capture resumable in chunks: other jobs share this GPU.
   - Verify the WebGL renderer uses the real GPU with `WEBGL_debug_renderer_info`. If Chrome falls back to SwiftShader on Windows, try `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist` or run headed.
   - Render at 1.5× resolution or higher and downscale for crisp edges.
   - Verify the output with `ffprobe`.
3. **`loop-check.mp4`** is the film three times end to end, as described under "The seam".
4. **`stills/`** contains 10–14 PNG frames extracted from the finished video. Include frame 0, every world, and the last frame before the seam.
5. **`NOTES.md`** records:
   - what you built
   - key techniques: nested worlds, precision, the camera hand-offs, the seam, materials and the sound
   - the live-page controls
   - the exact render commands
   - total build time

Inspect renders during the build and critique them harshly. Check each of these:
- Would a stranger scrolling X stop on the first second? Is frame 0 a strong image by itself?
- Is every world a real, deep 3D place with parallax and life, not a flat picture?
- Is every hand-off between worlds invisible, with no dissolve, pop or jump?
- Do the rhymes between worlds read: the swirl and the galaxy, the stickers, the mobile, the globe, the window?
- Can you find the seam at all in `loop-check.mp4`, by eye or by comparing frames and audio?
- Does any surface look empty, blurry, tiled or generic when the camera is close to it?

Fix z-fighting, popping, jitter at extreme scales, clipping, aliasing and motion discontinuities. Verify that rendering the same time twice gives the same image.

Review the encoded video frame by frame every second. Check the soundtrack's waveform and spectrogram: confirm there are no clicks at the seam, dropouts or clipping.

In your final reply, provide:
- the absolute paths to `ouroboros.html`, `ouroboros.mp4` and `loop-check.mp4`
- the `ffprobe` resolution, fps, frame count, duration and file size, plus the audio codec, sample rate and channels
- the measured integrated loudness and true peak
- how you verified the seam
- the live-page controls
- a 3–5 line summary
