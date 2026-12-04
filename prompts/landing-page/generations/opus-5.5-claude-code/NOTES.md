# Hesper Nº 1 — Heliolunar Astrolabe

A one-viewport landing page for an invented instrument atelier, *Hesper, Atelier d'instruments*. Its product, **Nº 1**, is a desk astrolabe that reads solar time by day and sidereal time by night (edition of 88).
The headline is the whole idea: **By day / the sun. By night / the stars.** The light/dark switch is the product's own story, not a settings toggle.

## Concept
- **Centrepiece:** a live astrolabe drawn in Canvas 2D (no libraries), and the astronomy is real:
  - The **tympan** is a true stereographic projection for 46°12′ N (Genève). It has almucantars every 5°, azimuth circles clipped to the horizon, the tropics and equator, and a dashed *crepusculum* (−18°) twilight line.
  - The **rete** carries 15 real stars placed by RA/Dec, with flame pointers and struts. The ecliptic ring's graduations follow the projection, so they are uneven.
  - The sun and moon markers sit at their computed ecliptic longitudes. The moon shows its real phase.
  - The **alidade** follows the cursor on a spring and reads out its azimuth live. A glint slides along the rule under the pointer.
- **Lighting:**
  - The cursor is the light source. The circularly-brushed bezel uses a conic "bow-tie" specular that rotates toward the pointer.
  - The rete, alidade and hub cast offset shadows away from the cursor, and the bezel wall casts a crescent shadow into the plate.
  - At night the pointer becomes a torch sheen, and the star tips glint with diffraction spikes.
- **Atmosphere:** by day there are soft window-light panes, a warm sun bloom and dust motes. By night there is an obsidian sky with about 620 twinkling stars, kept quiet behind the type, and a warm halo around the instrument.
- **Toggle:** a moon-phase complication taken from horology. The disc turns 180° on a spring with slight anticipation, so the sun sets behind the right hump while the moon rises from the left.
  - An engraved caption ring reads "…PRESS [T]", and a real keycap sits in the gap of the ring. It depresses when `T` is pressed.
  - When the theme flips, the rete also swings 180° (sun below the horizon at night).

## Typography and colour
- **Bodoni Moda** (opsz 96) for the display type, the Roman hour ring and star names. Its hairlines echo the engraved hairlines.
- **DM Mono** for labels, readouts and degree figures. **Geist** for body copy and buttons.
- **Day — warm editorial daylight:**
  - Background alabaster `#EEE8DD`, ink `#1C1813`, muted ink `#655C50`, sunlit vermilion accent `#B3461B`.
  - Champagne-brass metal, porcelain plate, warm brown shadows.
- **Night — atmospheric dark:**
  - Background obsidian `#0B0C0E`, ivory type `#EEE7D8`, champagne-gold accent `#DDBD82`.
  - Blackened-steel bezel, black lacquer plate, luminous ivory engravings with a soft glow, gold rete.
- The headline turns with the theme. The active pair of lines is in full ink with the accent on *the sun.* or *the stars.*; the other pair fades back.
- Hairline rules, registration marks, film grain, magnetic micro-interactions and a reticle cursor complete the system.
- Footer readouts are live: solar time or moon phase, plus local sidereal time for Genève. Capture mode fixes the clock to 2026-12-04 10:38 CET so runs are deterministic.

## The transition (the "terminator wave")
- **Trigger:** clicking the toggle or pressing `T`. The wave starts at the toggle's centre. It runs for 1.75 s on `cubic-bezier(.5,0,.14,1)`, and its final radius is the distance to the farthest corner.
- **DOM layer:**
  1. The live `.stage` is cloned into a **ghost** that keeps the *old* `data-theme`. Ids are stripped, the ghost is made `inert`, and animations are frozen.
  2. The live stage switches to the new theme immediately.
  3. Complementary `radial-gradient` masks (inside the circle / outside it), driven by `--wx --wy --wr`, reveal the new type inside and keep the old type outside.
  4. Theme-scoped rules use `.stage[data-theme]`, so the ghost resolves its own palette.
- **Canvas layer:** each frame draws the whole scene in the old palette, then clips to the same circle and redraws it in the new palette. The instrument therefore changes its lighting, materials and atmosphere *spatially* as the edge passes. It is not a crossfade.
- **FX layer:** a canvas above the type draws:
  - a twilight band: sunset amber going into night, rose-gold dawn going into day;
  - a luminous rim;
  - a rotating graduated bezel ring with degree figures (000–330) on the edge.
- **Why no View Transitions API:** it is not used. Everything runs on one JS clock, so the effect works in any Chromium/Edge without it and captures frame by frame. `prefers-reduced-motion` switches instantly.

## Capture and verification
- **Browser:** real headless **Microsoft Edge 158** through `playwright-core` 1.65, with `--use-angle=d3d11 --enable-gpu --ignore-gpu-blocklist`.
  - WebGL renderer: `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 … Direct3D11 vs_5_0 ps_5_0, D3D11)`.
  - `edge://gpu` reports **Canvas: Hardware accelerated**. This is not SwiftShader.
- **Deterministic stepping:** `?capture` turns off rAF. The page exposes `__hesper.step(ms)`, which advances the clock, every CSS animation and transition (`document.getAnimations()`, paused and seeked), the springs and the render. Pointer, click and `T` are real Playwright input.
- **Stills** (`capture/stills.mjs`): 1440×900 @2× → 2880×1800 PNG files: `light.png`, `dark.png`, and `transition.png` (wave at p = 0.34).
- **Video** (`capture/record.mjs`): 1280×720 @1.5× → 810 lossless PNG frames piped into ffmpeg.
  - ffprobe: `h264 High, 1920×1080, yuv420p, 60/1 fps, 810 frames, 13.50 s, ~8.2 Mb/s, 13.9 MB, video only`. x264 `crf=16.0`; `moov` comes before `mdat` (faststart).
  - Timeline: paper → engraving sweep (0.2–3 s) → cursor plays the light over the brass → click toggle → Day→Night (5.8 s) → torchlit night → `T` key → Night→Day (9.7 s) → rests on the CTA.
- **Performance:** page work per frame averaged 1.5 ms (max ≈ 10 ms) at 1920×1080, including frames that render both palettes during a wave.
- **Review loop:** stills and video frames were read and critiqued. Fixed as a result:
  - Bodoni descenders clipped by the line masks;
  - upside-down star names (now drawn upright);
  - the keycap colliding with the orbit text;
  - a muddy, too-wide twilight band;
  - the ghost inheriting the new ink colour (`.stage{color:var(--ink)}`);
  - day/night-only readouts disappearing mid-wave;
  - 720p footer overflow;
  - stars landing on body text;
  - a slow wave start;
  - the reticle invisible over the dark CTA.
- No local server was used; pages load over `file://`.

Re-run: `cd capture && npm i playwright-core@1 && node stills.mjs && node record.mjs`. Also `gpucheck.mjs`, `perf.mjs` and `mobile.mjs`.
