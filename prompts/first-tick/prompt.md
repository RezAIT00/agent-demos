You are building a finished 60-second cinematic short film, start to finish, yourself. Do the work directly; do not start subagents.

# THE FIRST TICK: a mechanical watch builds itself

Build a single self-contained three.js HTML page that renders a 60-second film (1920x1080, 30 fps, 1800 frames, deterministic: expose `window.renderAt(t)`) with a fully synthesized soundtrack. Everything is generated in code.

**The whole point of this film is intricacy.** It lives or dies on detail that survives a paused frame and a 100% crop. When you have to choose between more spectacle and more correct, finer detail on the watch, choose the detail. The mechanism must be real: it should read as correct to a watchmaker.

## Look and feel

- Luxury macro photography, like a high-end manufacture film shot with a 100 mm macro lens. One hero object. Full 16:9 frame, no letterbox, no text, no logos.
- The first view reads as a vast metal landscape. The last view reveals it was a wristwatch.
- Dark, quiet studio. Large soft sources and a few hard strip lights from a procedurally built environment (PMREM), so polished edges flash as the camera moves. Raking light that reveals surface texture. Contact shadows and ambient occlusion in every recess.
- Shallow but intentional depth of field with deliberate focus pulls. ACES filmic tone mapping, restrained bloom on specular glints only, very fine grain, light vignette.
- Palette: rhodium-grey German silver, warm brass and gold, cornflower heat-blued steel, deep ruby red.

## Finishes (each one visibly distinct, with its own shading)

- Cotes de Geneve stripes on the bridges.
- Perlage (overlapping circular graining) on the main plate.
- Anglage: bevelled edges polished bright on every plate and bridge, with crisp inward corners.
- Circular graining on wheels, sunray brushing on the ratchet and crown wheels.
- Black (mirror) polish on steel: flat parts that go from black to white as the angle changes.
- Heat-blued screws with slotted heads and polished chamfers.
- Ruby jewels in screwed gold chatons, each with a visible oil sink and a droplet of oil.
- Hand-engraved scrollwork on the balance bridge (real relief, cut into the metal).
- Believable micro-imperfection: faint tool marks and a few dust motes in the air. Nothing perfectly flat or plasticky.

## The mechanism (must be mechanically correct)

A hand-wound movement with a one-minute tourbillon.

- Beat rate 21,600 vibrations per hour: balance frequency 3 Hz, 6 beats per second, one beat every 5 frames at 30 fps.
- Going train: barrel (96 teeth) drives the centre pinion (12). Centre wheel (80), one turn per hour, drives the third pinion (10). Third wheel (75) drives the tourbillon cage pinion (10). The cage therefore turns exactly once per 60 s.
- Tourbillon: a FIXED fourth wheel (72 teeth). The escape pinion (6 leaves) rolls around it as the cage turns, so the escape wheel (15 teeth) makes one turn in 5 s relative to the cage and advances 12 degrees per beat. The cage carries the escape wheel, pallet fork, balance and hairspring, and a small seconds pointer.
- Swiss lever escapement: club-tooth escape wheel, pallet fork with two ruby pallet stones, fork horns and guard pin, roller table with a ruby impulse pin, two banking limits. The fork moves only while the balance is inside its lift angle (about 52 degrees total) and rests against a banking otherwise. Each beat is unlock, impulse, drop, lock, in that order.
- Balance with timing screws. Amplitude up to 270 degrees. Hairspring: a many-turn flat spiral with a raised overcoil, outer end fixed at the stud, inner end turning with the collet, coils breathing evenly and never touching.
- Motion works: cannon pinion (12) to minute wheel (36), minute pinion (10) to hour wheel (40), giving exactly 12:1. Both meshes share the same two axes, so choose each module to give the same centre distance.
- Winding: stem, winding and clutch pinions, crown wheel, ratchet wheel, click and click spring, and a mainspring that visibly coils into the barrel.
- Gears have properly shaped teeth (cycloidal or involute), crossings (spokes), correct centre distances of module * (z1 + z2) / 2, correct directions, and phases set so teeth mesh and never pass through each other.
- Run every part at its true speed relative to the watch's own clock. The balance, fork and escape wheel are lively; the cage turns slowly; the centre wheel barely creeps. Do not speed wheels up to look busy.
- At least 250 distinct parts, each with a job and a seat. Nothing floats and nothing is decoration only. Keep a parts manifest (name, material, finish, position, assembly time) as data in the code.

## Time

Define one monotonic function tau(t), the watch's own clock, and derive every moving angle from it. It stands still before 40.0 s, runs at real speed after, and slows for the slow-motion section. Balance angle is amplitude * sin(2*pi*3*tau). In every real-time stretch, beats land exactly on frames 1200 + 5k.

## Beat sheet (every timestamp is a hard target)

- 0.0 to 8.0, the plate: fade up over 1.0 s. A slow skim over the bare main plate: perlage, chamfered countersinks, threaded holes, like a landscape at dawn. Ruby jewels in their chatons press into their seats one by one, and a fine oiler places a droplet.
- 8.0 to 18.0, power: the mainspring coils into the barrel, the lid seats, then the ratchet wheel, click, crown wheel and stem. Screws turn down their threads (rotation matches depth by the thread pitch). The ratchet winds, the click dropping on each tooth.
- 18.0 to 28.0, the train: centre wheel, third wheel and fixed fourth wheel go in. Bridges descend, each pivot entering its jewel, and their screws tighten.
- 28.0 to 38.0, the heart: the tourbillon assembles. Cage, escape wheel, pallet fork, roller, balance, hairspring, engraved balance bridge. The closest, slowest camera work in the film.
- 38.0 to 40.0, silence: nothing moves. At about 39.4 s the balance is nudged and swings.
- 40.0, THE FIRST TICK, exactly on frame 1200.
- 40.0 to 46.0, alive: real time. Amplitude builds from about 90 to 270 degrees over 2 s while the beat rate does not change. The camera threads between the turning parts.
- 46.0 to 52.0, one beat: ramp smoothly into extreme slow motion (roughly 1/300) on the escapement, so that about 20 milliseconds of watch time fills the shot. One beat is completely readable: the impulse pin enters the fork, the tooth unlocks, pushes along the pallet face, drops, and the next tooth locks. Ramp back to real time.
- 52.0 to 60.0, the reveal: dial with applied indices and an aperture showing the tourbillon, hands set to 10:10, then sapphire crystal and case close over the running movement. The camera pulls back to show a complete wristwatch with its strap on a dark surface. Hold. The last 0.5 s fades to black.

Parts travel along their true assembly axis, decelerate and seat with a tiny settle. The assembly order must be physically possible: nothing passes through anything already installed.

## Sound design (synthesize all of it with OfflineAudioContext)

- No music. The watch is the score. A very quiet room tone.
- Every seating has its own sound by size and material: jewels give a tiny glassy tink, bridges a soft solid clunk, screws a fine rasp ending in a snug stop, all with short close reflections.
- Winding: one crisp click per ratchet tooth, synced to the click spring's actual drop.
- 38.0 to 40.0: near silence.
- Each tick is built from its three real events (unlock, impulse, drop). At real speed they fuse into one tick. In the slow-motion section they separate into three distinct, deep, resonant sounds, each landing on the frame where you see it happen.
- The reveal: crystal and case seat softly, then only the ticking. The last tick lands, then silence.
- Mix: peak at or below -1 dBFS, with real dynamic range.

## Checks you must run and report (numbers, not impressions)

1. Gear meshes: for every pair, verify ratio and centre distance, and test the 2D tooth outlines for overlap at 500 or more sampled times. Report the worst penetration for each pair.
2. Escapement: the same overlap test between escape-wheel teeth and pallet stones, and between impulse pin and fork, across a full oscillation.
3. Timing: cage turns 6 degrees per second of tau; escape wheel advances 12 degrees per beat; tick onsets measured from the WAV land on the expected frames.
4. Assembly: no part passes through an installed part on its way in; every screw sits in a hole and every pivot in a jewel.
5. Parts: count from the manifest.
6. Detail: render 4K crops of every finish listed above, look at each at 100%, and fix any that does not read.
7. Motion: the balance must never strobe. Use motion blur by accumulating sub-frames inside `renderAt` (deterministic, at least 16 samples).

## Delivery

Work ONLY inside `{{FOLDER}}` (create it if missing). Apart from tool installs and caches, touch nothing outside it. If you need a local HTTP server, use a random high port (4xxxx). Another film may be rendering on this machine and GPU at the same time, so never kill browsers, servers or processes you did not start.

1. `first-tick.html` is the single self-contained file. The only external dependency allowed is three.js (core plus `examples/jsm` addons) at exactly `three@0.170.0` from jsdelivr or unpkg via an import map. No downloaded models, textures, HDRIs, fonts or audio files.
   - Opened normally, it plays the film live in sync with its soundtrack and loops. One click-to-start overlay is allowed in live mode only.
   - `window.renderAt(t)` (0 <= t < 60) poses the whole scene for time t and renders exactly one frame with no dependence on wall-clock time. The same t gives the same image in any order. All randomness comes from a seeded PRNG.
   - `window.renderAudio()` returns a Promise of the full 60.000 s soundtrack as a 48 kHz stereo 16- or 24-bit WAV.
   - Set `window.__SCENE_READY__ = true` once precomputation is done.
2. `first-tick.mp4`: 1920x1080, 30 fps, exactly 60.0 s (1800 frames), H.264 High, yuv420p, CRF 16 or lower, `-movflags +faststart`, AAC 48 kHz stereo at 192 kbps or more. Render at 3840x2160 and downscale with lanczos.
   - Capture frame by frame through `renderAt` with `playwright-core` or `puppeteer-core` driving Microsoft Edge (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) or the Playwright Chromium under `%LOCALAPPDATA%\ms-playwright`, piping into ffmpeg (on PATH). Never screen-record.
   - WebGL must run on the real GPU (an RTX 4070 Ti; a Parsec virtual display adapter is also present, so check the renderer string is not it or SwiftShader).
   - Render in resumable chunks. Earlier builds here hit browser memory exhaustion late in a long capture, and one found that Edge exited at launch while the Playwright Chromium headless shell worked.
3. `capture.mjs` (deterministic, re-runnable) and its `package.json`.
4. `stills/`: 6 PNG frames from the finished video, one per beat, plus `stills/crops/` with the 4K finish crops.
5. `NOTES.md`: what you built, techniques, check results, exact render commands, timings, total build time, known weaknesses.

## Process and quality bar

Lock the mechanism's geometry and kinematics first and prove it with the checks. Then take ONE bridge with its screws and jewels to hero quality, review it at 100%, and use that standard for every other part. Then assembly, camera and sound. Render test frames at every beat and study them harshly, again and again, as a watchmaker and a cinematographer would. Before calling it done, extract frames from the final MP4 every 4 s and at every transition and review them, and check the audio's levels, waveform and sync. This is a showcase piece: do not ship a quick version, skip deliverables or simplify the mechanism.

Foreground shell calls are capped at 10 minutes. Run long captures so that you can wait for them, and do not hand back your final report while a render is still running.

Final reply: absolute paths to `first-tick.html` and `first-tick.mp4`, ffprobe stats, parts count, the results of the checks, a 3 to 5 line summary, total build time, and everything unfinished, unverified or different from this brief.
