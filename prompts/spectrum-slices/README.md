# Spectrum Slices

[`prompt.md`](prompt.md) asks a coding agent for **Spectrum Slices**: a 40-second vertical film in which a sunbeam strikes a giant glass prism above a sea of clouds and fans out into the spectrum, and each band of colour is a land.

**The story.**
- **Frame 0:** morning, high above white clouds. A white sunbeam strikes a glass prism about 100 m tall, and seven coloured lands spread from it to the horizon.
- **The lands:**
  - **red:** a sandstone desert of canyons and arches, with hot-air balloons
  - **orange:** a maple forest in full autumn, with a village
  - **yellow:** a thin strip of sunflowers and wheat, with a windmill
  - **green:** a jungle with waterfalls, parrots and an overgrown temple
  - **blue:** a tropical sea with islands, whales and sailboats
  - **indigo:** a city in permanent twilight
  - **violet:** lavender, wisteria and jacaranda below purple mountains
- **The flight:** the camera dives along the fan, crossing from land to land.
- **The ending:** it rises back to the prism and flies through the glass, where the white beam splits into colours around the lens. It comes out where it began, so the film loops.

**The law.**
- **A real prism:** an equilateral prism of dense flint glass such as Schott SF11, near minimum deviation. Each wavelength's index comes from the glass's published Sellmeier coefficients, and each ray is traced through both faces with Snell's law. The sun's 0.53° disc softens every band edge.
- **Honest bands:** each land is exactly as wide as its band's real angular spread. Glass disperses short wavelengths more, so violet and blue are the widest lands and yellow, only 20 nm wide, is the narrowest.
- **Each land is lit by its own band,** plus a faint skylight fill.
- **The music is the light, transposed:** each band's centre frequency, divided by 2⁴⁰ (40 octaves down), gives the key of the music over that land, so the music rises key by key from red to violet.

**The hook.** The film is made for X:
- **Frame 0 is the thumbnail**, so it has to be one of the best images in the film.
- **Pace:** something happens by 1 s, and the idea is clear by 5 s.
- **Colour:** every second must be vivid and many-coloured, proved by a hue count on every 6th frame.
- **No text** appears on screen or anywhere in the world.

**The live page.** After the film, anyone can orbit and zoom from the whole fan down to street level in any land. Dragging the prism turns it, and the fan sweeps across the lands by the real optics. `G` changes the glass, and the fan narrows or widens honestly.

Each generation delivers:
- **`spectrum-slices.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`spectrum-slices.mp4`**: 1080×1350 (4:5) at 60 fps, exactly 2,400 frames, with the soundtrack at about −14 LUFS.
- **`optics/`**: the dispersion table, a plot of deviation against wavelength, and the light-to-note table.
- **`hook/`**: the colour and brightness measurements, and the opening frames at phone size.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 10–14 stills, and `NOTES.md`.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="200" alt="Sonnet 5.6 (next) new checkpoint, frame 0: a tall glass prism above a sea of clouds, a white sunbeam entering it from the right, and seven coloured lands stretching away to the horizon"> | Claude Code (T3 Code) | xhigh | 3 h 6 min | [video](generations/sonnet-5.6-next-new-checkpoint/spectrum-slices_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/spectrum-slices.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the time from the task message to the agent's final reply, not counting time spent waiting for the shared GPU.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame0_thumbnail.png" width="240" alt="Frame 0: the glass prism over the clouds, the sunbeam and the seven lands"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/03_red_canyon_balloons.png" width="240" alt="Hot-air balloons over the red sandstone canyon"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_orange_autumn_village.png" width="240" alt="The orange land: a village of timber houses with smoking chimneys among autumn maples"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/05_yellow_sunflower_strip.png" width="240" alt="The thin yellow strip of sunflowers and wheat with a windmill"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_green_jungle_waterfall.png" width="240" alt="A tall waterfall in the green jungle"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_blue_whale_breaching.png" width="240" alt="A humpback whale breaching beside the camera over a turquoise sea"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/08_indigo_twilight_city.png" width="240" alt="The indigo twilight city with lit towers and a viaduct"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_violet_lavender.png" width="240" alt="Violet lavender rows below a hilltop monastery"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_white_beam_splits_in_the_glass.png" width="240" alt="Inside the prism: the white beam splitting into colours around the lens"> |

All 14 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 3 h 6 min, not counting time spent waiting for the shared GPU.
- The session used 123,378,726 tokens (983,947 output), about $30.38 at Sonnet 5.5 list prices.
- The agent launched one small web-fetch helper (25,997 tokens, on Haiku) to read SCHOTT's Sellmeier coefficients, and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 22 JavaScript files (8,499 lines), plus the page's HTML and CSS. [`tools/build.mjs`](generations/sonnet-5.6-next-new-checkpoint/tools/build.mjs) joins them into the 422 KB `spectrum-slices.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 19 scripts (1,129 lines) that compute and plot the optics, capture and mux the film, and measure the hook, the sound and the live page.
- [`optics/`](generations/sonnet-5.6-next-new-checkpoint/optics/): the dispersion table with its sources, the deviation plot and the light-to-note table.

**What the generation built:**
- **The optics.**
  - An equilateral SF11 prism with its axis vertical, set at minimum deviation for 500 nm. Because the sun is 12° high, the rays are skew to the prism, so it uses Bravais' effective index for Snell's law.
  - The bands come out red 1.08°, orange 0.55°, yellow 0.43°, green 2.31°, blue 2.35°, indigo 1.94° and violet 6.28°, 14.9° for the whole fan. Violet is the widest land and yellow the narrowest, as the prompt asks.
  - The sun's 0.533° disc and the beam's width are baked into one lookup, and the lands, the clouds and the air all take their light from it, so the colours blend across each edge.
  - [`optics/dispersion.md`](generations/sonnet-5.6-next-new-checkpoint/optics/dispersion.md) has the full table.
- **The lands:**
  - balloons over the red canyon
  - a village with smoking chimneys among orange maples
  - sunflowers and wheat with a windmill and a combine cutting a path
  - a jungle waterfall with mist, parrots, canoes and a vine-covered temple
  - islands, sailboats, a lighthouse and a breaching humpback
  - a twilight city of lit towers with trains on a viaduct
  - lavender rows, a wisteria tunnel and a monastery below snowy purple mountains
- **The renderer.**
  - Each film frame averages 16 jittered samples at 1620×2025 for antialiasing, depth of field and motion blur.
  - The clouds are ray-marched and the glass prism is ray-traced with real dispersion.
  - It finishes with bloom, a lens flare, AgX tone mapping, vignette, slight chromatic aberration and grain.
- **The music follows the light.**
  - Light 40 octaves down gives A♭ for red, then A, B♭, C, D, E♭ and F for violet. The music climbs one key per land at 90 bpm, with cello, guitar and accordion, marimba, wooden flutes, harp, electric piano and a wordless choir.
  - Inside the prism every instrument plays one chord, and it resolves to A♭ as the camera comes out, so the loop closes in the opening key.
  - It measures −14.0 LUFS with a true peak of −1.7 dBTP, no clipping and no clicks. The longest steady tone above 2 kHz lasts 0.46 s, inside the prompt's 0.5 s limit.
- **The hook.**
  - Every one of the 400 sampled frames passes the colour check: at least 5 hue bins in the first 5 s and 4 after, as required.
  - The darkest sampled frame still has a mean brightness of 0.65 in the first 5 s and 0.47 after, well above the required 0.35 and 0.30.
- **The loop.** The last frame is about two frames of camera motion before frame 0.
- **Determinism.** Frames rendered twice hash the same, and `renderAudio()` matches the soundtrack that went into the film, checked by hash.
- **The live page** was ready in 4.5 s and ran at about 55 fps at 1080×1350 on this RTX 3090, as measured by the agent. Its `G` key cycles five real glasses, from N-BK7 (a 1.9° fan) to SF57 (22.7°).

**Where it falls short.** The first three points are from watching the contact sheet and the stills; the rest come from the agent's own notes and measurements:
- **It reads as a saturated animated film, not aerial photography.**
  - The balloons are chequered like toys.
  - The houses and the windmill look like a game's.
  - The city is a field of glowing blocks.
  - The lavender rows look like painted stripes.
  - The agent says the same: only the glass and the clouds come close to photographic.
- **The fan is honest but narrow.** SF11 spreads the whole spectrum over only 14.9°, so from frame 0 the lands read as long strips running to the horizon rather than a vast fan.
- **Heavy motion blur:** the dive at about 2 s and the turn back to the prism at about 34–35 s smear into streaks.
- **The passage through the prism is not one camera move.**
  - Inside the glass the film shows abstract rainbow streaks, reached through a short dissolve with a rotating spectral halo, although the prompt asks for no cuts or dissolves.
  - The camera also leaves through the top of the prism, not out through a far face.
- **The colour hook passes with no margin:** 93 of the 400 samples sit exactly at the minimum number of hue bins.
- **Art direction over physics:**
  - Inside the glass the split is drawn about 20× wider than real.
  - Seen from within the fan, the glass is painted with a sliding spectrum.
  - Exposure and saturation are graded by hand over the film.
  - `NOTES.md` lists every such choice.
- **Flicker:** around 3 s, 6% of the frame (3 of 48 cells) flickers more than three times a second from fast motion. The full frame never does.
- **Framing:**
  - At frame 0 the prism's base reaches about 40 px into the bottom 12% that X covers with its controls.
  - The prism alone fills only about a third of the width.
- **Audio bitrate:** the AAC track averages 315 kb/s against the prompt's 320.
- Nobody has listened to the soundtrack; it is checked by measurement only.

`spectrum-slices_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 90.4 MB, two-pass H.264 at about 17.7 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.974 and PSNR 41.0 dB on average (37.2 dB on the worst frame).
- The master `spectrum-slices.mp4` (166.0 MB) and the agent's 15 MB soundtrack WAV are not here.
