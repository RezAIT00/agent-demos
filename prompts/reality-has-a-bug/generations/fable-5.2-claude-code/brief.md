# Reality Has a Bug: one typo breaks the universe, made entirely in code

Work through to the finished, checked film in this turn. Don't stop to ask questions; make your own calls and log them in NOTES.md. There is no time limit, and a great result matters far more than a fast one.

Output folder: `<output folder>` (create it, and write only inside it). Don't commit, push, post or send notifications.

## The film in one paragraph
Someone unseen is typing a world into existence, and it's breathtaking. Then one finger slips. `sky = blue` becomes **`sky = glue`**, and the sky turns to glue. It sags, drips and drags the clouds down with it until reality tears open. **Through the rip you can see the source code the universe runs on.** A giant cursor and a colossal keyboard race to fix it live while everything falls apart, and every panicked fix makes it worse. The repair needs one letter: B. And the B key has just snapped off and is falling through the collapsing world.

60 to 70 seconds, one unbroken shot, 1920×1080, 60 fps, with sound. A stranger should understand it on mute, laugh, and then refuse to believe it's code.

## Background
This is the sequel to an earlier code-only film in which typed lines of code transform the world. Look at it first (read only): `<this repo>\prompts\creates-everything\` (`prompt.md`, and under `generations\opus-5.5-claude-code\` the `contact_sheet.png`, the stills, frames from `opus55_creates_x.mp4` and `NOTES.md`). Its storm sea, wave barrel and cathedral are the standard to beat. What I see holding it back:
- The second half goes dark and sparse: window lights, then dots on black.
- The code is small, easy to miss, and floats on top of the picture like a subtitle.
- Every command works first time, so there's no tension, no story and no joke.

You may adapt its plumbing (frame capture, muxing, audits). The worlds, renderer, shots, lettering and score must be new.

## The cast
- **The world.** One gorgeous place we get to know and care about: a bright coastal city on a bay, with mountains, a great bridge, boats, birds, clouds and a huge blue sky. Rich, sunlit and alive, and worth saving.
- **The rip.** A real tear in reality with thickness, curling edges, fraying threads and light pouring through. It grows through the film. Behind it isn't a flat screen of text but a **place**: an endless canyon of glowing code, lines the size of streets hanging in layers into the distance, with real depth, light and haze. Its light falls on the city, and the city's light falls on it.
- **The cursor.** The hero. A giant, solid arrow pointer that lights whatever it passes. It has no face, and all its character comes from movement: it darts, hesitates, flinches, double-takes, panics and finally dives. People should be rooting for it. A text caret blinks wherever it's typing.
- **The keyboard.** A colossal mechanical keyboard with keycaps the size of city blocks, which heaves up out of the bay. Keys press themselves, and each one lands like a pile driver: shockwaves, water thrown up, windows shaking. **The thing repairing reality is also smashing it.** The layout is correct QWERTY, and the key that goes down is always the letter that appears, on the same frame.

## Shape (improve on it if you can)
**1. Creation, about 0–10 s.** Keystrokes slam the world into being, one short line at a time: sea, mountains, city, boats. Something enormous must happen within the first second. It ends on perfection, with just the sky left to do. Then the slip: `sky = glue`. Enter. A beat of silence. One slow, kilometre-long blue drip.

**2. Glue, about 10–20 s.** Take the word completely literally and make it beautiful and horrifying. The whole blue sky sags in thick glossy strands, clouds stretch like taffy, birds stick mid-flap, the sun gets pulled out of shape, and towers are hauled up by the roofs. The strain gets too much and the sky **rips**.

**3. The panic, about 20–42 s.** The cursor and the keyboard arrive, and the camera flies through the rip into the code. Each desperate fix is one any computer user would try, each backfires in a completely different way, and each disaster piles on top of the last. Choose the best three or four. Some sparks:
- **Undo.** The world rewinds gorgeously for two seconds, jams, and snaps back worse.
- **Commenting out the line:** `// sky`. Now there is no sky, just the grey-and-white checkerboard that means "nothing here", and things start falling up into it.
- **More slips.** `boats` becomes `goats`, and a harbour full of goats looks surprised. `mountains` becomes `fountains`. `stars` becomes `stairs`.
- **Hitting the film itself.** The video you're watching is defined in the same code. The cursor bumps `camera.roll` and the whole shot tips over. It clips `fps = 60` and the film stutters. It knocks `resolution` and everything turns to blocks until it scrambles to put it back.
- **Lines of code coming loose.** When a line falls out of the rip, the thing it defines stops existing. The line that says `bridge` drops into the bay, and the bridge is gone.

Then the engine itself starts to fail, one system at a time: textures, colour, shadows, gravity, solidity. A world this rich coming apart into grey shapes, wireframe and bare points should be as beautiful as it was whole.

**4. The B key, about 42–54 s.** The cursor finds the typo at last, deletes the `g`, and the keyboard slams B so hard that the keycap snaps off and goes tumbling down through the wreckage. The cursor dives after it, through falling towers, loose code and sheets of hanging glue, while the world is being deleted behind them. This is the centrepiece, the sequence people replay. At the last instant, with almost nothing left but a void and one blinking caret, it drives the key home.

**5. `sky = blue`, about 54–66 s.** True silence. Then blue floods out of that single word and everything comes back in one enormous breath, the rip stitching itself shut. Hold on the perfect bay, exactly as it was. Then one goat drifts past, standing on the water where a boat should be. The cursor looks at the goat. It looks at the code. It types `// ship it`.

## The law: the code is real
- Keep the world's program as actual source text and execute it for real. The picture reads only the values that execution produces. `sky = glue` breaks the sky because the running program says so.
- Every edit on screen is applied to that live program on that frame. The checks must fail if what's shown and what's running ever differ.
- The canyon of code behind the rip is this film's own real source, not filler text.
- `camera.roll`, `fps`, `resolution` and any other film setting the cursor hits really do drive the film.

## Make it look impossible
- **Your own renderer,** WebGPU or WebGL2, with no libraries. This is an offline render on an RTX 5090, so spend it: many sub-frames per output frame for motion blur and anti-aliasing, volumetric light and clouds, real reflections, translucent glue with light passing through it, real fracture and debris. Budget about 1 second per final frame, so a full render takes about an hour.
- **One unbroken camera move** with no cuts, fades, whiteouts or hidden joins. It's a stunt pilot with a destination: close to the water, between towers, under falling letters, through the rip and back.
- **Stay bright and full.** Colour and detail should carry right through the film. When it does go empty, that emptiness is the point, and it's short.
- **Physical, not digital.** Code, cursor and keys are solid objects with weight, shadows and reflections. No flat overlays, no green falling characters, no generic RGB-split glitch effects.
- **Readable on a phone.** The line that matters is huge, high-contrast, inside the world and on screen long enough to read. Keep hero lines under about 20 characters. Someone who has never coded must be able to follow every beat.
- **Contrast.** Stillness before each disaster. Let the jokes have their half-second.
- Any paused frame should look like a frame from a big-budget film.

## Sound
An original score and full sound design, synthesized in code. It starts as something warm and majestic, and as the bugs pile up **the music breaks too**: the glue drags its pitch and tempo down, undo plays it backwards, the stutter chops it up, and missing systems take instruments with them. One simple theme holds it together and returns whole at the end. Give the keyboard an unforgettable sound, from a crisp click up close to thunder across the bay. The silence before the blue comes back must be truly silent. You can't hear it, so check it properly: spectrograms, per-stem levels, hit-to-frame alignment, low-end balance, and harshness in the 2–5 kHz range.

## Rules
- Everything is code you write: picture, geometry, textures, lettering, music and sound. No image, video, audio, font or 3D-model files as inputs, no generative models, no text-to-speech, no network requests. No real brands, products, logos or existing characters, and don't name any AI model on screen.
- One self-contained `index.html` exposing `window.DURATION` and `window.renderAt(t)`. Every frame is a deterministic, pure function of t, and a frame rendered alone matches the same frame rendered in sequence. Bake simulations at load with fixed seeds.
- Capture frame-exact with headless Edge or Chrome and pipe to ffmpeg. Let the OS assign the debugging port and use your own browser profile folder. **Another session is rendering a film on this PC at the same time:** never attach to its browser, never kill a process you didn't start, and keep VRAM use under about 12 GB.
- Delete big temporary frames when you're done. The disk is 94% full, with about 120 GB free.
- Flashes: at most 3 per second.

## Process
1. `TREATMENT.md`: every beat with its timing, the exact code on screen, what each edit does and how it's built, the camera path, the music plan, and why this beats the first film.
2. Prove the hardest parts first, at final quality: the glue sky and the rip opening onto the code canyon. Then the cursor, the keyboard and one full keystroke. Don't build the rest until these are extraordinary.
3. Build the film, then do at least 3 critique passes. View full-size stills, not only contact sheets, and strips of consecutive frames to judge motion. Each pass, name the 5 weakest moments and rebuild them. Ask: would a stranger follow this on mute? Is the cursor a character yet? Is it funny? Is it mind-boggling, or just competent?
4. Final checks on the delivered files: full clean decode, matching audio and video durations, about −14 LUFS, true peak ≤ −1 dBTP, true digital silence where intended, no unintended brightness pops, flash count, determinism, and the code law.
5. **Only once the film is finished and checked,** add a live mode to `index.html`: the same bay, with the program open to edit, so a visitor can type `glue`, `goats`, `fountains` or their own numbers and watch reality obey. Unknown words should crack the sky. Keep it small and solid, and don't let it change the film.

## Deliver
- `reality_bug.mp4`: H.264 crf 16, yuv420p, +faststart, AAC 320k
- `reality_bug_x.mp4`: the same film for X, under 90 MB
- `index.html`, `src/`, `tools/`, `soundtrack.wav`
- `thumbnail.png`, `contact_sheet.png`, and `stills/` with the 12 best frames
- `TREATMENT.md` and `NOTES.md`: how it works, the checks with their numbers, what each critique pass changed, wall-clock build time, and an honest list of weak spots

Finish with a short reply: file paths, duration, sizes, loudness, the 3 best moments with timestamps, and the 3 weakest.
