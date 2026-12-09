# The Clockmaker

[`prompt.md`](prompt.md) asks a coding agent for **The Clockmaker**: a 40-second vertical film that pulls out from the escapement of a watch through a chain of ever-larger machines driven by its ticking: a clock tower, a clockwork city, a clockwork planet and a brass orrery of the solar system. In the end the orrery turns out to be the watch's own balance wheel, so the film loops forever.

**The story.**
- **Frame 0:** a macro of a fine watch movement. The balance wheel swings, the pallet fork snaps and the escape wheel ticks eight times a second, with ruby jewels, blued screws and gold wheels.
- **The tower:** the camera follows the gear train out of the watch. Its slowest wheel drives the movement of a glass-walled clock tower, its pendulum swinging high above a town.
- **The city:** the tower's slowest wheel drives a clockwork city of turning street rings, swinging bridges, filling canal locks and trams pulled by gears.
- **The planet:** the city sits on a clockwork planet with oceans of blue enamel and continents on gear rings, turning once a day on ruby bearings at its poles.
- **The orrery:** the planet is one of the gemstone worlds of a brass orrery, every planet orbiting the Sun at its real period.
- **The twist:** the camera pulls back and the orrery is rocking back and forth four times a second. It is the watch's balance wheel, and the last frame matches frame 0.

**The law.**
- **A real watch:** a Swiss lever escapement at 28,800 vibrations per hour. The balance swings at 4 Hz with about 280° of amplitude, and the 20-tooth escape wheel advances eight times a second.
- **One unbroken gear train:** each tier's slowest wheel meshes with a wheel of the next, bigger machine. Every gear has a real tooth profile and real tooth counts, and every wheel turns at exactly the speed its ratio demands, from 4 Hz down to the orrery's real orbital periods.
- **Real regulators:** the tower has a 4 m pendulum with a 2 s beat and a gravity escapement, and the city's master clock has a pendulum about 100 m long with a 20 s period.
- **Time that always reads:** bigger tiers turn more slowly, so time runs faster as the camera pulls out. It is real time for the watch and the tower, faster for the city and the planet, and fastest for the orrery. At the twist it returns to real time.
- **Real lenses:** macro depth of field for the watch, and depth of field from true size for the bigger machines, so they never look like models.
- **One continuous camera move:** no cuts, dissolves or fades. Each handover happens where a gear, a polished surface or glare fills the frame.

**The hook.** The film is made for X:
- **Frame 0 is the thumbnail**, so it has to be one of the best images in the film.
- **Pace:** something happens by 1 s, and the idea is clear by 5 s.
- **Colour:** every second must be vivid and many-coloured, proved by a hue count on every 6th frame.
- **No text** appears on screen anywhere, and the clock dials have batons, never numerals.

**The live page.** After the film, anyone can drag to orbit and use the wheel to zoom through the whole train, from the ruby pallets to the orrery and back. Clicking a wheel follows it and lights up what it drives, and `Up` and `Down` change the speed of time with the whole chain locked in ratio.

Each generation delivers:
- **`the-clockmaker.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`the-clockmaker.mp4`**: 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with the soundtrack at about −14 LUFS.
- **`horology/`**: every gear in the chain with its tooth count and speed, the watch's real specification, and the time-lapse factor at every second.
- **`hook/`**: the colour and brightness measurements, and the opening frames at phone size.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="200" alt="Sonnet 5.6 (next) new checkpoint, frame 0: the watch's gold balance wheel with a tiny solar system held between its spokes, over a teal movement with ruby and emerald jewels"> | Claude Code (T3 Code) | xhigh | 4 h 9 min | [video](generations/sonnet-5.6-next-new-checkpoint/the-clockmaker_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/the-clockmaker.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time from the task message to the agent's final reply, not counting time spent waiting for the shared GPU.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame0_balance_orrery_in_the_watch.png" width="240" alt="Frame 0: the balance wheel with a tiny solar system between its spokes"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_escapement_mid_tick_pallet_fork_ruby_pallets.png" width="240" alt="The escapement mid-tick: the pallet fork's red pallet stones in the escape wheel"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_tower_movement_pendulum_and_sky.png" width="240" alt="The clock tower's movement and pendulum, with the town and a blue sky beyond"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_tower_clock_dials_and_belfry.png" width="240" alt="The tower's teal dials with batons and its arched belfry"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_clockwork_city_and_tower.png" width="240" alt="The tower with its green copper spire over the colourful clockwork city"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_city_rings_bridges_and_locks.png" width="240" alt="The city's concentric rings of streets from above"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_planet_enamel_oceans_and_ruby_pole.png" width="240" alt="The clockwork planet: blue enamel oceans, gold continents and a ruby bearing at the pole"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_orrery_gem_planets.png" width="240" alt="The orrery: a citrine Sun and gemstone planets on brass arms"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/13_orrery_rocking_as_the_balance.png" width="240" alt="The orrery back inside the watch, rocking as its balance wheel"> |

All 14 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 4 h 9 min, not counting time spent waiting for the shared GPU.
- The session used 106,648,815 tokens (838,236 output), about $27.74 at Sonnet 5.5 list prices.
- The agent launched one small web-fetch helper (28,199 tokens, on Haiku) to read JPL's table of planetary periods, and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 21 JavaScript files (6,151 lines). [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) bundles them into the 296 KB `the-clockmaker.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 19 scripts (1,284 lines) that capture the film, search for gear ratios, write the horology tables, measure the hook, the loop and the sound, and test the live page.
- [`horology/`](generations/sonnet-5.6-next-new-checkpoint/horology/): the gear train, the watch's specification and the time factor for every second, with sources.
- [`work/`](generations/sonnet-5.6-next-new-checkpoint/work/): the agent's measurement files and logs (determinism, frame-to-frame differences, ffprobe and the live-page test).

**What the generation built:**
- **The gear train.**
  - The watch train runs escape wheel (5 s a turn), fourth (60 s), third (450 s), centre (1 h) and barrel, then through the tower (1 h and 3 h arbors), the city's master wheel (6 h) and the planet's day wheel (24 h) to the orrery.
  - From the 4 Hz balance to one Earth orbit the ratio is exactly 1,641,024,000 / 13. That makes the year 365.2564 days, 1.5 parts in 10 million from the real sidereal year.
  - The other planets are geared off the Earth arbor with trains found by exhaustive search. The worst planet is Saturn, 0.8 parts per million off its real period, and the Moon is 0.9.
- **The time factor.** Real time for the first 11 s and the last 5.8 s. In between it eases up to 3,456× so the planet turns once in 25 s, then to 10.5 million× so the Earth circles the Sun in 3 s. `horology/time.md` gives it for every second.
- **The machines.**
  - The watch has gold wheels, red pallet stones, heat-blued screws drawn with real thin-film colour, and a balance wheel that holds a tiny solar system between its spokes from frame 0.
  - The tower has a 3.97 m pendulum and a gravity escapement, teal dials with batons and a belfry with bells and pigeons.
  - The city has concentric rings turning in opposite directions, bridges, locks, trams and a 99 m master pendulum.
  - The planet has blue enamel oceans, gold continents and ruby poles.
  - The orrery has a citrine Sun and gemstone planets, from a pearl Venus to a smoky-quartz Saturn with gold rings.
- **The renderer.** Each film frame averages 64 to 96 jittered samples for lens blur, motion blur and antialiasing at 1.5× size, with SSAO, bloom, AgX tone mapping, vignette, chromatic aberration and grain.
- **The twist works.** In the last seconds the orrery visibly swings back and forth at 4 Hz inside the watch. Its arms and planets smear mid-swing and sharpen at each turn, as a real balance does.
- **The loop.** Frame 2399 is one frame before frame 0. The last frame differs from frame 0 by 3.8/255 on average, against about 11/255 between any two ordinary neighbouring frames, so the join looks smoother than the film itself.
- **The hook.**
  - Every sampled frame passes the colour check, with at least 5 hue bins in the first 5 s (4 required) and 3 after.
  - Only 8 of the 400 samples sit exactly at the minimum, at about 5.5 s, 9 s and 25.5 s.
  - The darkest sampled frame still has a mean brightness of 0.50 in the first 5 s and 0.31 after (the requirements are 0.30 and 0.13).
  - There are no flashes: the largest change in brightness between two frames is 0.009.
- **Sound.**
  - An original score in C major at 120 bpm, synthesised in code, so the escapement's eight ticks a second fall on sixteenth notes.
  - It follows the brief tier by tier: music box and pizzicato for the watch, strings and a warm bell on the pendulum's beat for the tower, interlocking marimba and woodwinds for the city, and a full orchestra with choir and a slow, broad tune for the planet and the orrery. The ticks run under all of it.
  - Twenty two-second bars move through C, Am, F and G to a close on Dm7 and G7, and the last bars fall back to the music box to lead into the start.
  - The soundtrack is rendered as a circle, so its tails fold back onto its start with no click.
  - It measures −14.0 LUFS with a true peak of −1.8 dBTP.
- **The live page** was ready in 17.3 s and ran at 55–59 fps with adaptive resolution on this RTX 3090 while other builds shared the GPU, as measured by the agent.

**Where it falls short.** The first four points are from watching the contact sheet and the frames; the rest are the agent's own notes:
- **It reads as stylised CG, not macro photography.** The colours are candy-bright, the teal main plate has a quilted diamond pattern that looks like padded fabric, and the watch is closer to a toy than to haute horlogerie.
- **The city looks like a game city.** From about 10 s it reads as a miniature of colourful model houses, and by 14–17 s, fully pulled back, it becomes a dense confetti of tiny roofs that is busy at phone size.
- **The planet is odd up close.** Its continents look like crumpled foil, and a magenta target-like guilloché disc sits on its face.
- **The film's last third repeats itself.** From about 28 s it shows the orrery from similar angles, and from about 35 s it holds the frame-0 composition while the balance rocks. The 4 Hz rocking is the payoff, but little else changes.
- **Colour help for the hook:** the first full render failed the hue count, so the agent made the watch plate and bridges teal instead of rhodium, made four bearing jewels emerald and amethyst instead of ruby, and graded in vibrance and cool-violet shadows. `horology/watch.md` says so.
- **A colour glitch:** at about 6 s the brushed gold briefly reads steel-blue and pink where the key light changes. The agent left it because it lasts about a second.
- **Audio bitrate:** ffmpeg's AAC encoder settled at about 277 kb/s on this clean synthesis, so the agent mixed in a −70 dBFS noise floor to reach the brief's 320 kb/s.
- **Determinism is not perfect:** back-to-back renders are bit-identical, but after an idle gap 3 of 9 re-rendered frames differed from the capture in a few isolated pixels (at most 52 of 1.46 million, by up to 19/255). The agent's own check reports `ok: false`, and it puts the difference down to GPU float rounding.
- **The live page's 17.3 s load** is inside the 20 s limit but not by much. The agent estimates about 15 s from a fresh browser profile and about 4 s with a warm shader cache.
- Nobody has listened to the soundtrack; it is checked by measurement only.

`the-clockmaker_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 88.2 MB, two-pass H.264 at about 17.3 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.987 and PSNR 43.7 dB on average (38.4 dB on the worst frame).
- The master `the-clockmaker.mp4` (125.9 MB) is not here.
