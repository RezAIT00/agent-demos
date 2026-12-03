You are building a finished 60-second cinematic short film, start to finish, yourself. Do the work directly; do not start subagents.

# TEN THOUSAND YEARS, ONE SPOT — a 60-second locked-off timelapse of civilization

Build a single self-contained three.js HTML page that renders a 60-second film (1920x1080, 30 fps, 1800 frames, deterministic: expose `window.renderAt(t)` so every frame can be captured) with a fully synthesized soundtrack. Everything is generated in code.

## Look and feel

- One locked-off camera, one place, ten thousand years. A single continuous shot with no cuts: every change is a seamless morph inside the frame.
- Art direction: "photoreal miniature", like a high-end matte painting come alive. Rich procedural detail, believable materials, gentle tilt-shift-like depth of field at the frame edges only (top and bottom bands), deep focus on the site.
- Light: permanent golden hour. The sun stays fixed, low (about 8 degrees elevation), behind and to the left of the site, giving warm rim light, long shadows reaching toward the camera and glowing haze over the river. The sun never moves; that constancy is the point.
- Timelapse texture: the frame must constantly shimmer with sped-up life, because that is what makes a timelapse read. Cloud shadows race across the land (projected scrolling noise), clouds stream fast across the sky, water sparkles, smoke streams, tiny people and vehicles streak, construction cranes pop up and vanish, window lights twinkle on and off (seeded), and seasons flicker briefly (foliage tints cycling green, gold, bare, snow-dusted and back in subtle 2–3 frame pulses every couple of seconds, only while there are trees).
- Post: ACES filmic tone mapping, soft bloom on the sun glints, window lights, neon and traffic, warm atmospheric haze with aerial perspective toward the far mountains, fine grain and a light vignette.

## The place (the constant anchors)

- The camera stands high on a near hillside, about 40 m above the river, with a 35mm lens, looking across a broad river bend toward a flat terrace and a gentle opposite hill where civilization will grow (the "site"). Instanced grass and a few rocks fill the foreground band for depth.
- The river curves from the mid-left foreground to the back right and is present in every era; its banks change (natural, then stone quays, then concrete, then broken, then natural again).
- A distant blue mountain range on the horizon never changes and anchors the frame.
- A large boulder sits at the water's edge on the near bank, lower center-left. It persists through every era as part of the riverbank, then the quay wall, the bridge abutment and so on. A deer drinks beside it at the start and at the end.
- Camera move: a very slow, linear push-in over the full 60 s (a dolly forward of about 12% of the framing, or an equivalent FOV narrowing), perfectly smooth, with no shake.

## The deer

A procedural deer modeled with care: body, a slender neck, a head with ears and a muzzle, four jointed legs with hooves, a short tail and a dappled coat shader. In the first frame it stands at the river's edge beside the boulder with its head lowered, drinking, one foreleg slightly forward, and its ear flicks once in the first 2 s. In the final 2 s an identical deer stands in the identical pose (same transform) beside the same boulder.

## Era beat sheet (morphs overlap about 1.5–2 s; every timestamp is a hard target)

Every structure is a pure function of t: each one gets a seeded spawn time, build duration and death time. Buildings construct from the ground up: a clipping or reveal plane rises floor by floor, scaffolding appears around the unfinished part, and cranes stand on top for tall buildings. They come down by sinking or crumbling with a dust puff, or by vines dissolving them. Nothing simply pops in or out.

- 0.0–8.0, the primeval forest: dense untouched forest of thousands of instanced conifers and broadleaf trees with wind sway, a meadow by the river, mist lying on the water, a flock of birds crossing at about 3 s, the deer drinking. Fade up from black over the first 0.8 s.
- 8.0–16.0, the wooden village: trees topple in timelapse and vanish, and clearings spread outward from the river. Thatched round huts and timber longhouses build up, along with a log palisade, field strips (plowed brown, green, gold, cycling with the seasons), many chimney smoke wisps (seeded particles streaming in the wind), dugout boats on the river, and tiny people as fast-moving dots along dirt paths.
- 16.0–24.0, medieval: stone walls with round towers ring the site; huts become dense half-timbered houses with red clay-tile roofs; a stone arch bridge spans the river (anchored on the boulder bank); a market square with colorful stall awnings flickers through market days; heraldic banners flutter on the towers. THE HERO OF THIS ERA: a gothic cathedral grows in the center (foundations, then walls, buttresses, the roof, then the tall stone spire rising inside timber scaffolding), finishing at about 22 s.
- 24.0–32.0, industrial: the town walls are demolished. Red-brick factories with sawtooth roofs and tall chimneys belch dark smoke that thickens the haze and dims the light slightly. An iron truss railway bridge crosses the river with steam trains streaking over it (long-exposure smears with steam trails). Gas street lamps twinkle at dusk pulses, and horse carts give way to early automobiles (moving dots that get faster). The cathedral stays, now dwarfed by the chimneys.
- 32.0–40.0, modern: the smoke clears. Glass-and-steel skyscrapers explode upward (fast floor-by-floor reveals, tower cranes riding the tops then vanishing); their curtain walls reflect the golden sky and each other (an environment map plus screen-space or planar tricks). Neon signs flicker on along the streets, traffic becomes long-exposure light trails (white headlight ribbons one way, red tail-light ribbons the other), and a suspension bridge replaces the stone bridge. The cathedral is preserved, nestled between towers.
- 40.0–48.0, the future: organic megastructures (curved arcology towers wrapped in vertical gardens), sky bridges linking towers, and flying vehicles as streaking light ribbons in curved aerial lanes. The money shot of the era: a SPACE ELEVATOR tether rises from the center of the site straight up through the clouds and out of the top of the frame, a thin glowing cable with a climber pod racing up it. Cool cyan and white accents against the golden light.
- 48.0–55.0, abandonment and ruin: the lights go out flicker by flicker. The space-elevator tether goes dark, snaps high up and its upper section fades into the haze. Towers crack and some slowly tilt and collapse into dust plumes. Green vines and moss crawl up every structure (a dissolve shader with a climbing noise mask), the river floods the broken quays, the bridge breaks at mid-span, and young trees sprout across the site, growing from nothing.
- 55.0–60.0, forest again: dense primeval forest is fully restored and the ruins are swallowed, with exactly one trace left: a single moss-covered carved stone block (the cathedral's capstone) half-buried at the river's edge next to the boulder. The deer is there, drinking, in exactly the pose of the first frame. Mist on the water and birds as at the start. Hold. The final 0.5 s fades to black.

## Sound design (synthesize all of it with OfflineAudioContext)

- THE SPINE: a single piano note (a felt-piano C3 built by additive synthesis with inharmonic partials, hammer noise and a sympathetic sustain-pedal resonance tail), struck at 0.0 s. Re-strike the same note softly at each era boundary (8, 16, 24, 32, 40, 48, 55 s) so it seems to sustain for the whole film. Never a second pitch.
- Under it, era ambience that rises and falls, with each era crossfading over 1.5 s:
  - forest: river flow (filtered noise) and birdsong (FM chirp sweeps);
  - village: axes chopping (pitched thuds), murmuring voices (band-passed noise with a formant wobble), a few cowbell clinks;
  - medieval: church bells (inharmonic bell partials) peaking when the spire completes at 22 s, plus market bustle;
  - industrial: rhythmic machines, steam whistles, train chuffs, a factory drone;
  - modern: traffic hum with Doppler swooshes, distant horns, a deep city rumble;
  - future: a smooth electronic hum, whooshing aerial traffic, a rising tone as the elevator climber ascends;
  - ruin: the lights powering down (descending tones), deep collapse rumbles, then wind and near silence;
  - forest again: birdsong and the river return at 56 s.
- The overall loudness of civilization peaks around 40–44 s and collapses to near silence around 53–55 s before the birds return.
- Mix: peak at or below -1 dBFS, with real dynamic range.

## Quality checks (judge every one on rendered frames)

- Pause on any frame: can you name the era instantly? Is each era dense and specific rather than a few sparse boxes?
- Are the transitions seamless morphs with nothing popping? Is the timelapse shimmer (clouds, lights, traffic, smoke, seasons) present at all times?
- Is the light the same golden sun throughout, with shadows staying put?
- Do the cathedral (16–48 s) and the space elevator (40–50 s) read as hero moments?
- Are the deer's first and final poses identical? Is the capstone in the final frame?
- Check for z-fighting between overlapping era geometry, shimmering on thin geometry, and banding in the haze.

---

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Other agents are building different films on this machine and GPU at the same time. That is expected, so never kill browsers, servers or processes you did not start.

1. `ten-thousand-years.html` is the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) at an exact pinned version (use `three@0.170.0`) from jsdelivr or unpkg via an import map. No downloaded models, image textures, HDRIs, fonts or audio files: everything, picture and sound, is generated in code.
   - Opened normally, it plays the 60-second film live, in sync with its soundtrack, and loops. A single click-to-start overlay is allowed for the browser autoplay policy, in live mode only, never in captured frames.
   - `window.renderAt(t)` (t in seconds, 0 <= t < 60) poses the entire scene for time t and renders exactly one frame, with no dependence on wall-clock time. The same t gives the identical image no matter what order frames are requested in. All randomness comes from a seeded PRNG. Any simulation (particles, growth, traffic) must be an analytic function of t, or a fixed-timestep simulation that is precomputed or checkpointed at load and replayed deterministically.
   - `window.renderAudio()` returns a Promise of the full 60.000 s soundtrack as a 48 kHz stereo 16- or 24-bit WAV (ArrayBuffer or base64), synthesized with OfflineAudioContext purely from code (oscillators, seeded noise buffers, filters, waveshapers, convolution reverb with generated impulse responses). The sound beats must line up with the picture beats to the frame.
   - Set `window.__SCENE_READY__ = true` once all precomputation is done.
2. `ten-thousand-years.mp4` is rendered from that same file: 1920x1080, 30 fps, exactly 60.0 s (1800 frames), H.264 High profile, yuv420p, CRF 18 or lower, `-movflags +faststart`, with the AAC 48 kHz stereo soundtrack (192 kbps or more) from `renderAudio()` muxed in, the audio exactly 60.0 s long. No UI, captions or titles in frame.
   - Capture deterministically, frame by frame, through `renderAt`, with a locally installed `playwright-core` or `puppeteer-core` driving the machine's Microsoft Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) or the Playwright Chromium already under `%LOCALAPPDATA%\ms-playwright`, and pipe the frames into ffmpeg (on PATH). Never screen-record in real time.
   - Make sure WebGL runs on the real GPU (`WEBGL_debug_renderer_info` must not report SwiftShader), for example with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`, or run headed.
   - Render supersampled at 2x (3840x2160) and downscale with a high-quality filter (lanczos) when the full capture stays under about 45 minutes; otherwise use 1.5x. Verify the result with ffprobe (resolution, fps, 1800 frames, 60.0 s duration, audio stream present).
3. `capture.mjs` is the capture script you used (deterministic and re-runnable), plus the `package.json` for it.
4. `stills/` holds 8 PNG frames from the finished video, one from each era.
5. `NOTES.md` records what you built, the key techniques, the exact render commands, render timings, total build time, and known weaknesses.

Process and quality bar: block out every era first with the timing locked, then raise the quality pass by pass. Render test frames at the era midpoints and transitions and look at them with your image-reading tool again and again, critiquing them harshly like a film director and VFX supervisor. Does each era read instantly, with no explanation? Is anything flat, empty, static, plasticky, aliased, z-fighting, clipping, popping or floating? Is the lighting cinematic? Fix and re-render. Before calling it done, extract frames from the final MP4 every 4 s plus at every era transition and review them. Check the audio's levels and waveform (peaks at or below -1 dBFS, no clipping, no dead silence where sound is expected, sync with the picture). This is a showcase piece: do not ship a quick version, skip deliverables, shorten the film or simplify the eras.

Final reply: the absolute paths to `ten-thousand-years.html` and `ten-thousand-years.mp4`, the ffprobe stats (resolution, fps, frame count, duration, video and audio codecs, file size), a 3-5 line summary, and the total build time.
