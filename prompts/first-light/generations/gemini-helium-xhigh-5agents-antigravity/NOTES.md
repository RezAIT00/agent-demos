# FIRST LIGHT — Production & QA Notes

40-second procedural 3D showcase built offline by 5 parallel agents (Starship, Shipyard & Planet, Film & VFX, Sound & Score, Producer & QA). Zero downloaded models, textures, images, or audio.

## Deliverables
- **Final MP4:** `out/first_light.mp4`
- **Contact Sheet (8×5, 40 frames across 0.25–39.75 s):** `out/contact_sheet.jpg`
- **Final Synced Soundtrack:** `out/soundtrack.wav` (24-bit 48 kHz stereo PCM, 1,920,000 samples, 11,520,044 bytes)
- **Exported Cue Sheet:** `out/cues.json` (32 sorted cues from real `src/film/index.js`)
- **Verification Stills (extracted from encoded MP4):** `stills/01_weld_macro.png` .. `stills/07_sunrise_title.png`

## Verification Summary

### `ffprobe` (`out/first_light.mp4`)
- **Container:** MP4 (`isom`, `-movflags +faststart`), exact duration **`40.000000 s`**
- **File size:** **`178,461,073` bytes** (`170.19 MiB` / `178.46 MB`), overall bitrate **`35.69 Mbps`**
- **Video stream:** H.264 High (`avc1.64002a`, level 4.2), **`1080x1350`** (4:5), **`60/1` fps** progressive, **`yuv420p`**, `bt709` (`color_range: tv`), **`2400` frames** (`nb_frames: 2400`, `nb_read_frames: 2400`), `35.42 Mbps` (`libx264`, CRF 17, preset `slow`)
- **Audio stream:** AAC LC (`mp4a.40.2`), **`48000 Hz`**, **2 ch stereo**, **`258.3 kbps`**, exact **`40.000000 s`** (`1,920,000` samples)

### Audio Loudness (`ffmpeg -af ebur128=peak=true` on muxed MP4 AAC stream)
- **Integrated loudness:** **`-14.0 LUFS`**
- **True peak:** **`-1.4 dBFS` (dBTP)** (meets `<= -1.0 dBTP` target)
- **Loudness range (LRA):** **`8.5 LU`** (`-19.2` to `-10.7 LUFS`)
- **Source WAV (`out/soundtrack.wav`):** `-13.9 LUFS`, `-1.8 dBFS` true peak, `LRA 8.6 LU`, exact `40.000000 s`

### Flash Rate (`tools/check_flashes.mjs out/first_light.mp4`)
- **Frames analyzed:** `2400`
- **Peak full-screen flashes per second (WCAG-style opposing relative-luminance swings >= 0.10, darker < 0.80):** **`0`** (limit: `<= 3` / s) — **PASS**
- **Single-frame mean luminance jumps >= 0.10:** **`0`**
- **Total opposing transitions across entire 40 s film:** `7` (slow camera-angle/beat luminance shifts across seconds `1.62, 6.70, 17.60, 20.82, 23.00, 27.47, 30.73 s`)
- **Luminance range:** min mean `0.0292` (at `3.75 s`), avg `0.1212`, max mean `0.3192` (at `30.15 s`)
- **Note on motion metric:** `maxLargeDeltaFramesIn1s = 43` (at `24.28 s`), caused by smooth 60 fps camera sweeping bright cyan-lit hull panels across dark space background, not strobing.

## Render Pipeline & Hardware
- **GPU:** `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 (0x00002B85) Direct3D11 vs_5_0 ps_5_0, D3D11)` (hardware WebGL2 verified; SwiftShader blocked)
- **Browser:** Playwright Chromium 1193 (`headless=new`), Node `v24.19.0`, `three` `^0.180.0`, `playwright-core` `^1.56.1`, `ffmpeg` `9.0.1`
- **Determinism:** Every frame rendered as a pure function of `t = i / 60`. Zero console errors, zero page errors, `sources: { ship: 'real', yard: 'real', film: 'real' }`.
- **Disk hygiene:** Raw RGBA frames (`1080x1350x4`) streamed over loopback TCP (`POST /__frame` on random `4xxxx` port) directly into `ffmpeg` stdin with `vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p` — zero PNG frame dumps written to disk. Render speed: **7.06 fps** (`340.33 s` total for 2400 frames). Free space on `C:` remained `12.82 GB`.

## Integration QA Fixes Applied by Producer (after `ship.done`, `yard.done`, `film.done`)
1. **`src/film/post.js` (bloom & title readability):**
   - Raised `UnrealBloomPass` threshold from `1.35` to `1.85`, reduced base strength from `0.26`/`0.24` to `0.18`/`0.17` (radius `0.34` -> `0.30`), and tightened ignition bloom bump (`0.12` -> `0.09`) so sunlit steel trusses and the aft bulkhead retain crisp geometry instead of blowing out milky white.
   - Repositioned the WebGL `FIRST LIGHT` title overlay from `centerY = 0.785` to `0.875` (`pivot.y = 0.125`), darkened its feathered radial backing (`0.34` -> `0.54` center alpha), and stepped font weight from `300` to `400` so the title sits cleanly inside the dark planet shadow with zero overlap against the glowing radiator wing at `35–40 s`.
2. **`src/film/lighting.js` (specular & fill balance):**
   - Lowered planetary bounce directional fill (`1.15` -> `0.72`) and golden key light (`4.7..5.4` -> `4.2..4.9`) to tame glare on the lower keel truss in the `5–9 s` reveal.
   - Scaled down traveling power-ripple point lights (`32000/22000` -> `15000/10500`) and ignition engine point lights (`5200/6400` -> `3100/3600`, warm `2200/3800` -> `1400/2100`) to preserve hull nameplate and aft bulkhead rib detail at `24–32 s`.
3. **`tools/render_video.mjs` & `tools/export_cues.mjs`:**
   - Added explicit `scale=out_color_matrix=bt709:out_range=tv` for BT.709-accurate RGB-to-YUV420p encoding and `gl.bindFramebuffer(gl.FRAMEBUFFER, null)` before `gl.readPixels`.
   - Preserved all optional cue metadata fields in `tools/export_cues.mjs`.
   - Added `/favicon.ico` `204 No Content` handling so browser logs stay at 0 console errors.

## Three Weakest Moments (Honest Review)
1. **Lower keel truss glare during the reveal (`5.1–8.4 s`, `stills/02_yard_reveal.png`):** Tightening bloom and bounce fill restored visible steel structure, yet a bright hot white specular hotspot still clings to the lower-left sunlit gantry girders facing the key light.
2. **Aft bulkhead & bridge top clipping during power-up / ignition (`24.8 s`, `30.6 s`, `stills/04_power_ripple.png`, `stills/05_launch_ignition.png`):** The stepped bridge roof during the cyan power wave and the flat center engine bulkhead immediately between the 7 roaring fusion bells still hit near-white highlight clipping (and the clamp cryo vent puffs around `28.8 s` sit mostly occluded behind the broad aft hull from the tight stern camera).
3. **Simple block cargo containers on the mid-lower service deck during pass-by (`33.5–34.8 s`, `stills/06_gantry_passby.png`):** At close oblique framing, the row of small grey/green/orange/white rectangular cargo pods reads noticeably simpler than the hyper-detailed ship hull rivets and main gantry trusses right beside them.

## Team Build Record
- `status/yard.done` — Shipyard & Planet (11:05:09 AM)
- `status/ship.done` — Starship (11:06:13 AM)
- `status/film.done` — Film & VFX (11:07:11 AM)
- `out/cues.json` — Exported from real modules (11:07:33 AM)
- `status/audio.done` — Sound & Score (11:10:09 AM)
- `out/first_light.mp4` — Rendered & verified by Producer & QA (11:16 AM)
