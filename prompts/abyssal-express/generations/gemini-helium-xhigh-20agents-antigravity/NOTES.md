# ABYSSAL EXPRESS — Producer & QA Notes

## Deliverables
- **Final video:** `out/abyssal_express.mp4` (`290.77 MB`, `304,896,499` bytes)
- **Contact sheet (final encoded MP4, 9×5):** `out/contact_sheet.jpg` (`2.90 MB`, `45` frames sampled at `0.5 s .. 44.5 s`)
- **Soundtrack master:** `out/soundtrack.wav` (`12.96 MB`, 48 kHz stereo `pcm_s24le`, `45.000000 s`)
- **Cue sheet:** `out/cues.json` (`49` sorted cues re-exported after `status/film.done`)
- **Hero verification stills (extracted from final MP4):** `stills/` (`8` full-res `1080×1350` PNGs)
  - `01_coral_galleon_3p5s.png`
  - `02_reef_arch_dreadnought_6p5s.png`
  - `03_whale_cabin_pov_13p35s.png`
  - `04_hadal_megacity_21p5s.png`
  - `05_jellyfish_leviathan_27p5s.png`
  - `06_leviathan_cabin_pov_29p4s.png`
  - `07_ocean_breach_launch_38p1s.png`
  - `08_sunset_harbor_title_42p5s.png`

## Final Technical Verification (`ffprobe` + `ebur128` + `check_flashes.mjs`)
- **Video stream (`#0`):** H.264 High (`avc1`, `libx264` CRF 17, preset `medium`), `1080×1350`, `yuv420p`, `color_range=tv`, `color_space=bt709`, `color_transfer=bt709`, `color_primaries=bt709`, `60/1` fps (`r_frame_rate=60/1`, `avg_frame_rate=60/1`), exact `2700` frames, `45.000000 s`, `53.94 Mbps`
- **Audio stream (`#1`):** AAC LC, `48000 Hz`, stereo (`2 ch`), `256.6 kbps`, `45.000000 s`, `2111` frames
- **Container:** MP4, `duration=45.000000 s`, `faststart: true` (`moov` at byte `32` before `mdat` at byte `66423`)
- **Loudness (measured on final muxed MP4 via `ebur128=peak=true`):**
  - Integrated: **`-14.1 LUFS`** (target `~-14.0 LUFS`)
  - Loudness Range (LRA): **`6.8 LU`**
  - True Peak: **`-3.3 dBFS`** (limit `<= -1.0 dBTP`)
- **WAV pre-mux loudness:** `-14.1 LUFS`, LRA `6.9 LU`, true peak `-4.1 dBFS`
- **WCAG Flash Safety (`tools/check_flashes.mjs out/abyssal_express.mp4`):**
  - **PASS** — max full-screen opposing relative-luminance flashes in any 1.0 s sliding window: **`2/s`** (limit `<= 3/s`)
  - Max integer-second bucket: **`1/s`** (`7` total across `45 s`)
  - Relative luminance range: `0.00963 .. 0.34327`
  - Black frames (`L < 0.004`): **`0`**
  - White blowout frames (`L > 0.90`): **`0`**
  - Localized 25%-quadrant diagnostic max: `4/s` (in upper-right quadrant at `35.417 s` during the helical ascent strut wipes)
- **GPU & Console Errors:** Rendered on `ANGLE (NVIDIA, NVIDIA GeForce RTX 5090 (0x00002B85) Direct3D11 vs_5_0 ps_5_0, D3D11)` with **16/16 real world modules + real film**, **`0` console errors** across all `2,700` frames (`6` benign WebGL/console warnings per segment).

## Integration Fixes Applied (Post-`.done`)
1. **Eliminated NaN/Inf black bloom rectangles** seen in the first contact sheet at `24.5 s`, `26.5 s`, `28.5 s`, `29.5 s`, and `33.5 s`:
   - Added a `SanitizeHdrShader` pass immediately before `UnrealBloomPass` in `src/film/post.js` (replaces non-finite/negative channels with `0.0`, caps spikes at `12.0`).
   - Replaced unsafe GLSL `pow(negative, 2.0)` / unguarded `pow(0.0, frac)` calls (which compile to NaN under D3D11/ANGLE) in `src/modules/train_ext/shaders.js`, `src/modules/train_int/glassShader.js`, `src/film/environment.js`, `src/film/vfx.js`, and `src/modules/skybridge/viaduct.js`.
2. **Resolved camera obstructions & framing defects** in `src/film/camera.js`:
   - `coral_hook` (`0.00–5.00 s`): shifted from starboard (which clipped the Spanish Galleon hull at `1.5 s` and stern lantern at `2.5 s`) to the clear port side framing both the bullet train and galleon.
   - `megacity_run` (`18.80–21.50 s`): routed through the clear central corridor between `>= 18 m` geodesic domes/subs and beneath `>= 24.4 m` gantry signs (fixed `19.5 s` dome lattice interior clip and `20.5 s` `TRITON` box block).
   - `leviathan_wide` (`25.00–28.50 s`): tucked slightly inside the coil envelope to clear the teal dorsal fin blocking the left half at `27.5 s`.
   - `spiral_ascent` (`32.50–37.20 s`): removed the abrupt cross-over near the ribs at `34.5 s`.
   - `ocean_breach` (`37.20–39.80 s`): shifted to a 3/4-front elevated angle tracking the emerging nose center-frame.
   - `harbor_title` (`39.80–45.00 s`): pulled out to `~160–225 m` so harp pylons sit mostly below the `ABYSSAL EXPRESS` title in open sunset sky.
3. **Zero-disk-PNG renderer stability fix** in `tools/render_video.mjs`:
   - Switched request reading to a single pre-allocated `Buffer.allocUnsafe(expectedBytes)` + `-video_track_timescale 15360` + full BT.709 VUI tags (`setparams` + `-x264-params`).
   - Observed Node v24 retaining ~5.83 MB/frame of HTTP upload buffers until exit (~7.84 GB hang at frame 1320 in a single run); solved cleanly by rendering **5 × 9.0 s segments** (`540` frames each, peaking at ~3.2 GB RSS and resetting to 116 MB between processes), then losslessly concatenating (`-c:v copy`) + muxing AAC audio into `out/abyssal_express.mp4` and immediately removing segment temp files.

## 3 Weakest Moments (Honest QA Critique)
1. **Helical ascent strut wipes (`34.70 s`, `35.45 s`, `36.13 s`):** The exterior camera briefly grazes past dark helical steel exoskeleton struts every ~0.7 s, causing 3 single-frame luminance drops (lowest `L = 0.0096`, `dL = +0.16..+0.19` recovery spikes) and driving the localized upper-right quadrant flash metric to `4/s` (full-screen passes at `2/s`).
2. **Harbor lighthouse & pylon tip crossing during title fade-in (`41.5–42.2 s`):** At `41.5 s` the tip of `harp_pylon_2` briefly overlaps the lower-right of the title text, and around `41.8–42.2 s` the red-and-white harbor lighthouse sweeps across the right/center foreground before opening onto the clean poster composition at `42.5–45.0 s`.
3. **Exact breach frame occlusion (`37.50 s`):** At the exact impact frame `37.50 s`, the white ocean foam crown temporarily conceals most of the lower train hull until it blasts cleanly into view at `37.85–38.20 s`. (Minor bonus notes: dark canopy mullions cut across the two cabin POV shots `13.35 s` and `29.4 s`, though they reinforce the interior framing.)

## QA Tools Built
- `tools/render_video.mjs` — deterministic raw RGBA `gl.readPixels` HTTP-POST -> `ffmpeg` stdin renderer (zero disk PNGs, SwiftShader blocked, full BT.709 VUI tags, AAC LC 48 kHz stereo 256k, `+faststart`, atomic temp-file rename, live FPS/ETA/RSS logging).
- `tools/contact_sheet.mjs` — 9×5 labelled JPEG contact sheet directly from WebGL OR `--video <mp4>` (zero temp frame stacks).
- `tools/check_flashes.mjs` — WCAG 2.1 sRGB-linearized relative-luminance opposing-flash detector (sliding 1 s window, integer buckets, 25%-area quadrants, single-frame spikes, black/blowout frame detection).
