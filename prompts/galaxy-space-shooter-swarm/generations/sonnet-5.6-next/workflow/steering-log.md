# Steering log

What the orchestrator sent after the first work orders, in order. This is a summary, not a transcript: the 12 opening briefs are verbatim in [`agent-briefs.md`](agent-briefs.md). Times are approximate machine-clock times, 2026-11-28. The orchestrator's own message headers sometimes ran up to about 20 minutes ahead of the machine clock, so every deadline it gave was an absolute clock time that the agents checked with `Get-Date`.

## Phase 0: gate and scaffolding (09:04–09:30)

- Probed the machine: D: has 142 GB free, Node 25, ffmpeg 8.1, Edge, an RTX 3090 and an AMD iGPU. Headless Edge picked the AMD iGPU, so every browser tool was launched with `--use-adapter-luid` for the 3090 (no Windows settings changed).
- Wrote the scaffolding itself: `build.mjs` (esbuild to one HTML, workers inlined as Blob URLs), `tools/shot.mjs` (headless screenshots on the real GPU), the first engine kernel (camera-relative scene, three depth passes, half-float HDR target), `boot.js`, a smoke scene, `rng.js`, an atmosphere stub and `tools/status.mjs`.
- Wrote [`CONTRACT.md`](../source/CONTRACT.md): units, the universe-versus-local coordinate rule, depth passes, HDR conventions, system order, factories, install functions, descriptor shapes, interfaces between packages, file ownership and per-package acceptance criteria.
- **The gate.** Try 1 added extra words to the owner's question and got "I don't know"; the owner objected, so it was closed and discarded and the count restarted with the exact wording. 9 more slots were spawned in parallel, and failed or hedged slots were closed and replaced one try at a time. Results by slot: 1, 2, 7, 8, 10 and 12 passed on try 1; slots 4, 6, 9 and 11 on try 2; slot 5 on try 3; slot 3 on try 4. See [`gate-log.md`](gate-log.md).
- Opening work orders went out at about 09:18; the combat order failed to send once because of a mistyped thread id and was resent a few minutes later.

## Phase 1: first reviews, art direction, early follow-ups (09:57–10:12)

- WP-D2 (sky) and WP-G (combat) finished far ahead of schedule; so did the capture pipeline of WP-I.
- The orchestrator read screenshots with its own eyes and sent art direction:
  - **Ship:** reads as a conventional jet; push it to alien-tech sci-fi (no tail fins, prong nose, floating energy blades, glowing conduits).
  - **Terrain:** speckle and aliasing at low altitude, blobby continents; test with the real atmosphere.
  - **Trees:** toy-like; more variety, colour and glow.
  - **Hand-overs and bugs:** forwarded D2's requests to A, C and D1; an "ocean paints over land" bug that C could not reproduce.
- Early follow-up packages for finished agents:
  - **D2b:** bake the sky into a cubemap (3 ms to 0.2 ms), far bodies baked from the terrain function, a space-dust speed field, an orbital station.
  - **G2:** a scanner, mining and rotating objectives, so there is a reason to explore.
  - **D1b:** sun-elevation control for golden hour, a site finder, stations, curated showcase systems.
- The integrator reported at 10:06: everything wired, the playtest passing. Its findings went out as numbered fixes:
  - **F:** the cruise-to-atmosphere hand-off bounced the ship back up; the autopilot could not plunge from high altitude; reentry plasma never triggered; the chase camera was too tight and the shield dome always on.
  - **G:** zero kills in the scripted fight, plus a demo pilot for the film.
  - **B:** a terrain shader that failed to compile and ground-level cost (7.9M triangles).
  - **B2:** the same cost issue and toy trees.
  - **A:** acts as performance lead.

## Phase 2: follow-up packages (10:15–11:05)

- **WP-E:** in-situ polish against the real sunrise (livery, clear-coat, plume layers, folding stabilisers), then cinematic enemies with a 260 m cruiser and death-throe hooks.
- **WP-A:** found that the "50 fps" real-time figure was the headless harness floor and the game's GPU time was 2–3.5 ms; applied allocation patches; added a `film` look and a night-exposure cap for auroras.
- **WP-B:** terrain finished (17.2 ms down to 8.5 ms at ground level), then floating sky islands.
- **WP-B2:** landing dust, landmarks and smooth near-ring meshes.
- **WP-C:** shallow-water tint, shoreline foam, cloud shadows, then auroras and night-side city lights.
- **WP-F:** cinematic flight tools (terrain-following `followLine`, a camera library, a cinematic landing), then an automatic dogfight cinematographer, then predictive ground avoidance and revival on teleport.
- **WP-G:** a soak test over 652 simulated seconds and an economy simulation (tier 2 at about 5.6 min, tier 5 at about 55).
- **WP-H:** settings and controls pages, tutorial tips, and offline film audio (34 synthesised recipes, 33 mapped engine events).
- **WP-D1:** curated film locations written to `film_picks.md` with exact coordinates and sun angles.
- **WP-D2:** station art pass and a fix for a one-frame farbody pop.
- The orchestrator took a source snapshot at 09:59, 10:59 and 11:03 as rollback points.

## Phase 3: the film (10:18–11:14)

- WP-I got an early go at 10:18 against the integrated game instead of waiting. Preview v1 had weak spots: a static low-flight stretch, a black frame in the warp, too much HUD and too little action in the dogfight.
- Orchestrator notes on each preview came from ffmpeg contact sheets, one frame every 2 s tiled into a single image. Direction given:
  - a four-to-five-cut low-flight montage at golden hour,
  - an intentional white-hot warp flash,
  - action cams for the dogfight,
  - a tagline on the end card.
- Audio decision: keep WP-I's score and use WP-H's stems for effects and engine, and render an alternate-music file.
- By preview v6 the structure was settled.

## Phase 4: the visual pass (11:03–11:28)

- The owner asked whether the trees and landscape would be improved. The freeze moved from 11:15 to 11:32 and a rollback snapshot was taken.
- **WP-B2** smoothed crown shading, added noise-dissolved edges, bark, variety and denser undergrowth.
- **WP-B** added km-scale colour drift, dirt, rock outcrops, wet shores and snow, and removed two detail octaves after they caused chunk-border seam lines.
- The orchestrator flagged straight dark lines in a before/after image; B showed it had fixed them already and the image was a stale composite.
- **WP-C** fixed a single-frame brightness dip during descent: the cloud deck was losing its depth test whenever the terrain LOD swapped.
- Last bug fixes: a hit flash that never decayed, an autopilot roll bug and a scan prompt that ignored the cinematic mode.

## Phase 5: freeze, release, render (11:32–11:44)

- The integrator published the strict build (24 of 24 test phases green) and proved the film build bundles identical sources.
- WP-I rendered 3,600 frames in 9.5 minutes plus 0.5 minutes of audio and mux, with no other GPU job running.
- The orchestrator verified the file independently: stream properties, loudness, a 36-frame contact sheet, and a per-frame brightness scan of all 3,600 frames with no black frames.

## Phase 6: the owner's feedback on the film's sound (later that day)

The owner watched the film and wrote:

> Any way to turn the sound down in the video as far as the background noise of the shipping? It's very loud. Specifically in just the showcase video.

The orchestrator read this as the ship's engine noise, in the film only (not in the game).

- **Measure first.** The saved stems showed the engine bed (a low drone with harmonics, under a constant broadband hiss) at −18.7 LUFS for the whole minute: as loud as the music and about half of the mix's sound power (about three quarters in the alternate-music cut). Per band, the hiss above 4 kHz and the drone body carried most of the loudness. A spectrogram image suggested a single whine near 1 kHz, but the FFT peaks and band loudness showed none, so the numbers were trusted.
- **Fix the audio only.** `tools/capture.mjs` got `--enginegain`, `--enginehf` and `--lufs`. Its existing `--remux` mode rebuilt the audio from the finished segments and stems with the bed 12 dB lower and a further 5 dB lower above 3.5 kHz. The loudness target was set to −16.5 LUFS so that the music and effects keep their old level (a plain −14 LUFS target would have made them louder).
- **Check.** The video stream has the same MD5 as before and the A/V timing is unchanged. Loudness went from −14.1 to −16.4 LUFS (alternate-music cut −14.2 to −16.7) with a true peak of −1.4 dBFS. Per second, music and effect moments moved by 0 to −0.5 dB, while stretches dominated by the engine are 5–8 dB lower. The reentry roar (about 34–37 s) is part of the same bed and is quieter too. This was measured, not listened to.
- **Publish.** The repo's `ascendant.mp4` was replaced by a copy with the same video stream and the new audio stream (stream copy, no re-encode).
