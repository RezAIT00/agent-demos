# 200 Milliseconds

[`prompt.md`](prompt.md) asks a coding agent for **200 Milliseconds**: a 60-second film that follows one tap of a ❤️ from a thumb on a balcony in Bilbao to the screen of the person who posted, in an apartment in New York.

**The journey.** It is one unbroken camera move across about fifteen orders of magnitude:
- into the touchscreen and through the phone's chip
- out on a 5G radio wave to a rooftop mast
- down an undersea fibre across the Atlantic seabed, on the real cable route from near Bilbao to Virginia Beach
- through a data centre in northern Virginia and into a flash memory cell
- by fibre to New York, and back out to a single OLED pixel turning red

**The clock never lies.** A millisecond counter in the corner is a pure function of the film's time map, and it must be exact at every hop. The agent has to build the latency budget from real figures, with a source for each one, and whatever total that gives, between 150 and 250 ms, is the number on screen. The request itself must be real: the like is sealed as an actual encrypted packet, and those bytes are what travel.

**The live page.** After the film, anyone can scrub along the route, jump between the stages, orbit each one and click any hop to see its latency and source.

Each generation delivers:
- **`two-hundred-ms.html`**: the live page and the film in one file. It exposes `window.renderAt(t)` and `window.renderAudio()` for deterministic capture, and three.js is its only outside request.
- **`two-hundred-ms.mp4`**: 1920×1080 at 60 fps, exactly 3,600 frames, with the soundtrack at about −14 LUFS.
- **`budget.json`**: every hop with its latency, distance, source and film time.
- **`packet/`**: the plaintext request, the key and IV used, and the ciphertext.
- **`audio_report/`**: the proof that the sound is pleasant.
- **Also:** 12–16 stills, and `NOTES.md` with the budget and its sources.

Before sending the prompt, `{{FOLDER}}` is replaced with the path of an empty output folder.

## Generations

| Generation | Still | Harness | Effort | Generation time | Files |
|---|---|---|---|---|---|
| [Sonnet 5.6 (next) new checkpoint](generations/sonnet-5.6-next-new-checkpoint/) | <img src="generations/sonnet-5.6-next-new-checkpoint/thumbnail.png" width="260" alt="Sonnet 5.6 (next) new checkpoint, the thumb above the phone's glass at frame 0"> | Claude Code (T3 Code) | xhigh | 6 h 38 min | [video](generations/sonnet-5.6-next-new-checkpoint/two-hundred-ms_share.mp4) · [html](generations/sonnet-5.6-next-new-checkpoint/two-hundred-ms.html) · [notes](generations/sonnet-5.6-next-new-checkpoint/NOTES.md) · [contact sheet](generations/sonnet-5.6-next-new-checkpoint/contact_sheet.jpg) |

**Generation time** is the wall-clock time from the prompt to the agent's final reply, minus the time the build sat waiting in the shared GPU queue with none of its own jobs running.

### Sonnet 5.6 (next) new checkpoint

| | | |
|---|---|---|
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/01_frame0_t00.00.png" width="260" alt="Frame 0: the thumb above the phone's glass on the balcony in Bilbao"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/04_chip_die_t10.20.png" width="260" alt="Inside the phone's chip die"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/06_mast_array_t17.50.png" width="260" alt="The radio wavefronts reaching the rooftop mast's antenna array"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/07_fibre_core_t21.80.png" width="260" alt="Inside the fibre core, the light pulses carrying the packet"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/10_seabed_whale_t30.45.png" width="260" alt="The cable on the Atlantic seabed with a whale overhead"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/11_data_centre_campus_t37.35.png" width="260" alt="The data-centre campus in northern Virginia"> |
| <img src="generations/sonnet-5.6-next-new-checkpoint/stills/12_nand_cell_t42.90.png" width="260" alt="Inside a 3D NAND memory cell as the like count is written"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/15_red_pixel_t52.55.png" width="260" alt="A single OLED pixel on the author's phone turning red"> | <img src="generations/sonnet-5.6-next-new-checkpoint/stills/16_orbit_t59.50.png" width="260" alt="The pull-back to orbit, with the route as one thread of light across the Atlantic"> |

All 16 stills are in [`stills/`](generations/sonnet-5.6-next-new-checkpoint/stills/).

**Time and cost.**
- The generation time is 6 h 38 min.
- The wall-clock time was 16 h 23 min, of which 9 h 45 min was spent waiting for turns in a GPU queue. The queue was shared by up to eight builds on one RTX 3090, and the build ran 126 GPU jobs totalling 3 h 12 min.
- The session used 245,685,882 tokens (1,811,329 output), about $64.36 at Sonnet 5.5 list prices.
- The agent worked alone and received no follow-up messages.
- See [`generation.json`](generations/sonnet-5.6-next-new-checkpoint/generation.json) for the timeline, the task message and how the time was measured.

**What the agent wrote:**
- [`src/`](generations/sonnet-5.6-next-new-checkpoint/src/): 29 JavaScript files (4,016 lines), 29 GLSL shaders (9,120 lines) and the page shell. [`build.mjs`](generations/sonnet-5.6-next-new-checkpoint/build.mjs) joins them into the 634 KB `two-hundred-ms.html`.
- [`tools/`](generations/sonnet-5.6-next-new-checkpoint/tools/): 14 scripts (1,193 lines) that build the budget and packet, render, check determinism and flashes, test the live page and measure the audio.
- [`budget.json`](generations/sonnet-5.6-next-new-checkpoint/budget.json) and [`packet/`](generations/sonnet-5.6-next-new-checkpoint/packet/): the 21 hops with their sources, and the encrypted request with a script that verifies it.

**What the generation built:**
- **The trip.** 21 hops totalling **181.363 ms** over 7,594.5 km.
  - The longest is 6,600 km of glass under the Atlantic, 32.3 ms at 4.897 µs per km.
  - Each figure has a source in `NOTES.md`, and the ones that are engineering estimates are marked as such.
  - The counter is a monotone curve through one knot per hop, checked against the budget when the page loads.
- **The request is real.** `POST /v1/posts/7c21e9a04b/like` is sealed as a TLS 1.3 record with AES-128-GCM, implemented in the page and checked against Node.
  - Those 200 ciphertext bytes are what travel: as charge in the chip, as the amplitudes of the radio wavefronts, and as 16-QAM symbols in the fibre.
  - In the NAND cell, the like count is the real binary of 41,999 becoming 42,000.
- **The scales.** Each stage is its own ray-traced scene in its own units, from nanometres to kilometres:
  - fingerprint ridges 0.47 mm apart, and diamond subpixels at 457 ppi
  - gate-all-around nanosheets and 13 metal layers in the die
  - 3.5 GHz radio crests 8.57 cm apart reaching an 8×8 antenna panel
  - a 9 µm fibre core with one guided mode, and the cable's steel, copper and polyethylene layers
  - the seabed with a repeater, pillow lava, brittle stars and a whale
  - 232 word lines of 3D NAND, and a Manhattan block lit by the low winter sun
  - Every change of scale is a dive through a layer of real material, with no cross-dissolves.
- **Sound.** An original score in D major at 96 bpm, with piano, mallets, bells, pads, rain, a whale and a two-note chime, all synthesised in code. It resolves on the downbeat at 52.5 s as the pixel turns red, and measures −14.0 LUFS with a true peak of −1.7 dBTP and no narrow tones above 2 kHz.
- **The live page** is ready in 11–15 s and plays at 51–55 fps on this RTX 3090, as measured by the agent.

**Where it falls short.** These are the agent's own notes:
- **The apartment** is the least photographic stretch: the hands and the figure read as smooth models, so they are kept small, partial or out of focus.
- **The high city views** of Virginia and Manhattan repeat their buildings and can read as detailed models.
- **The flash check** passes, but sits exactly at its limit of three flashes in one second around 48.8 s.
- **The figures** describe one plausible, typical trip, not a measurement of one real tap. Several are estimates, and radio scheduling, fan-out and the phone's listening cycle vary by tens of milliseconds in practice.
- **What is imagined:** the deep seabed is black, so the lens carries an imagined lamp, and about 3,000 km of ocean floor is compressed into about 115 m. The fibre's infrared light is shown in false colour.
- Nobody has listened to the soundtrack; it is checked by measurement only.

`two-hundred-ms_share.mp4` is the agent's film re-encoded to fit GitHub's 100 MB limit.
- It is 93.4 MB, two-pass H.264 at about 12.1 Mbit/s, with the sound copied unchanged. Against the master it measures SSIM 0.977 and PSNR 43.6 dB on average (36.2 dB on the worst frame).
- The master `two-hundred-ms.mp4` (244.9 MB) is not here.
