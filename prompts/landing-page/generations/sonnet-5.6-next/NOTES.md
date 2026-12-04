# Sidera: The Equinox Armillary

A fictional instrument atelier with one product: a brass armillary sphere that holds the sun by day and the moon by night. The headline follows it: **Hold the sun.** / **Hold the moon.**

Open `index.html` directly. No build step and no libraries: vanilla JS and a hand-written WebGL2 renderer.

## Design

- **One viewport.** Header, copy on the left, instrument on the right, and an instrument panel along the bottom with the theme switch at its centre. Hairlines instead of cards.
- **Type.** Libre Caslon Display for the headline and wordmark (an engraver's serif, in keeping with the lettering on the rings), Geist for interface text, Geist Mono for readouts. Pinned families from Google Fonts with system fallbacks.
- **Day.** Warm stone paper, deep ink `#161a23`, one vermilion accent `#c4401a`, turned brass, a travertine plinth, soft cast shadows, and a sundial chart engraved in the table.
- **Night.** Obsidian `#07090e`, ivory `#efe9db`, one lume-green accent `#bff3e0`. The brass turns to dark steel, the engraving glows, the sun becomes a cratered moon with a phase, and the table becomes a star chart.
- **Centrepiece.** Rings engraved with months, zodiac names, degrees and Roman hours (drawn to a texture array at load), shadow mapping, bloom, procedural sun and moon. The entrance starts looking down on a flat dial that unfolds into the sphere.

## Interaction

- Pointer: moves the camera and light and drives the readouts (dial time by day, moon phase by night).
- Drag the instrument to spin the rings with inertia.
- Magnetic button, link and switch.
- Switch or `T`: change theme. A second press during the wave is queued.
- "Inspect the engraving": camera flies in to the numerals. "Step back" or `Esc` returns.

## The transition

A 2.15 s wave starts at the switch knob. One circle drives three layers in step:

1. **Interface:** a copy of the UI in the new theme is revealed with `clip-path: circle()`, while the old one is clipped to the exact inverse.
2. **Instrument and background:** the shader picks day or night per pixel from the same circle, so the sphere is half brass and half lume mid-wave. The edge carries a dusk gradient and a slight lens bend.
3. **Limb:** a 2D canvas draws a turning astrolabe scale along the front. Its numerals fade out where they would collide with page type.

Words change in both layers together just after the edge passes, so the circle never mixes two words. The knob turns from sun to moon, the rings wind forward, the light dips, and the lume charges bright and settles.

This is a custom transition, not the View Transitions API: that would freeze the canvas into snapshots, and the instrument has to keep moving.

## Capture and verification

Headless Edge 158 through `playwright-core`, on `ANGLE (NVIDIA GeForce RTX 5090, D3D11)`, not SwiftShader.

| Output | Details |
|---|---|
| `stills/light.png`, `dark.png`, `transition.png` | 2880 x 1800 (1440 x 900 at 2x); transition is 0.85 s into the wave |
| `showcase.mp4` | 1920 x 1080, 60 fps, 840 frames, 14.000 s, H.264 High 4.2, yuv420p BT.709, CRF 17, faststart, no audio, 31.1 MB |

- The video is stepped frame by frame (`?capture`) with real Playwright mouse events. The visible cursor and click ring are added by the capture script, not by the page.
- Reviewed from contact sheets and extracted frames. A frame-difference scan of the final file found no isolated jumps.
- `capture/livetest.mjs` passed 14 of 14 checks on the page in normal (live) mode: theme switching, queued press, inspect and Escape, phone-width resize, saved theme, reduced motion, no-WebGL fallback, and no console errors.
- **Frame rate:** headless Edge caps animation at about 53 to 56 fps even for an empty page, so 60 fps on a real display was not measured directly. The page ran at the same rate as the empty page, and submitting a frame took about 0.15 ms of CPU. Weaker GPUs were not tested; the page lowers its render resolution if frames run slow.
- The first theme change in a fresh browser profile can drop a frame or two. Frame-rate readings also varied while other jobs were using the GPU.

## Limits

- Sidera is invented. The navigation, "Enquiries" and "Reserve yours" are placeholders.
- Dial time and lunar day follow the pointer; the moon is not showing tonight's real phase. Sun altitude and azimuth are computed from that dial time for 51.48° N, and declination from today's date.
- The light on the model is art-directed and does not exactly match the sun readouts.
- Tested in Edge only. Without WebGL2 (or float render targets) a simple line drawing replaces the instrument.

## Re-running

```
cd capture
npm.cmd install
node stills.mjs      # three stills
node video.mjs       # frames and showcase.mp4 (needs ffmpeg; about 7 minutes)
node livetest.mjs    # behaviour checks
```

URL flags: `?theme=dark`, `?still` (skip the entrance), `?capture` (manual stepping through `window.__sidera`).
