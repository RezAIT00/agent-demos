# Lunarium No. 4 — design notes

## Concept
A fictional Geneva atelier presents **Lunarium No. 4**, a hand-wound kinetic day/night
instrument: an armillary dial whose central orb is a sun by day and a moon by night.
The product *is* the light/dark toggle — the landing page's hero feature (the mode
switch) is literalized as the instrument's own day→night gesture, so the UI trick and
the fictional product tell one story. Copy stays in museum-plate register
("A private sun for your desk.", spec strip: Ø 96 MM · 214 PARTS · HAND-WOUND ·
SAPPHIRE CRYSTAL · 0.001° REPEATABILITY · EDITION OF 100). One viewport, no scroll traps.

## Typography & color
- **Fraunces** (variable, opsz 130–150) for the display headline and wordmark — warm
  editorial serif with true italics for the accent word *sun*; **IBM Plex Mono** for
  eyebrows, specs and the `T` key hint. Pinned via Google Fonts with Georgia /
  Courier New fallbacks so `file://` still degrades cleanly.
- **Light palette:** warm alabaster `#F3EEE4` paper, ink `#211C16`, burnt-sienna accent
  `#B45309`, warm shadow; multiply-blend film grain at 5%.
- **Dark palette:** obsidian `#0D0C0A`, ivory `#ECE6DA`, specular brass `#E3B25C` with
  controlled glow (corona gradients, star field); overlay grain at 7%.
- The Canvas 2D centerpiece lerps every stroke/gradient color between the two palettes
  in RGB space (`mix()`), so the *artwork itself* relights: sun rays + corona by day,
  crescent moon (offscreen-canvas cut, craters via `source-atop`) + twinkling stars by
  night, brass beads with trails on three precessing armillary rings.

## Light ↔ Dark transition mechanics
- Toggle (click or keyboard **T**) fires a choreographed **golden wavefront**: a fixed
  full-viewport div paints a radial-gradient ring band whose radius `--r` is driven per
  frame (rAF, ease-in-out-cubic, ~1.05 s) from the toggle button's center to past the
  farthest corner. A bright specular edge (`--edge`) rides the leading face.
- At 42% of the wave the theme flips (`data-theme`), so CSS color transitions (650 ms)
  and the canvas orb's 0→1 morph (sun↔moon crossfade with an eclipse midpoint) ride
  *behind* the expanding wavefront; the orb also emits a ripple ring (`pulse()`).
- No View Transitions API dependency — pure CSS-variable + rAF, so it behaves
  identically in headless capture and can be frozen deterministically
  (`window.__lunarium.wave(p)`) for the still.
- Micro-interactions: magnetic CTA buttons, custom concentric dot+ring cursor with
  link/press states, cursor parallax on the dial, flick-to-spin on the rings,
  staggered blur-rise entrance choreography, stepped film grain.

## Capture verification
- Stills: `tools/capture.js` — headless Edge (`channel: 'msedge'`) on real GPU
  (`ANGLE … NVIDIA GeForce RTX 5090 … Direct3D11`, confirmed in-page via WebGL
  renderer string), viewport 1440×900 @ DSF 2 → 2880×1800 PNGs:
  `stills/light.png`, `stills/dark.png`, `stills/transition.png` (wave frozen at
  p = 0.5, orb mid-eclipse).
- Video: `tools/record.js` — same GPU path, 1920×1080 viewport recorded via
  Playwright video, scripted 13.9 s choreography (dial orbit → orb hover →
  light→dark wave → flick-spin → dark→light wave → magnetic CTA hover), encoded with
  ffmpeg: H.264 High, yuv420p, CRF 16, 30 fps, `+faststart` (moov atom verified at
  byte 36), no audio. Frames sampled mid-wave to confirm the wavefront and eclipse
  morph are captured; cursor verified concentric at native resolution.
- Self-critique loop: three still revisions (wave origin/maxR bug, band width, needle
  clipping + bezel collar) and two video passes (length trim 19.4 s → 13.9 s).

## Build
`node build.js` inlines `src/styles.css`, `src/artwork.js`, `src/app.js`,
`src/body.html` into a self-contained `index.html` (works from `file://`).
Local serving (random 4xxxx port) only for capture tooling; nothing left running.