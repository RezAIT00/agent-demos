# Murmuration of Books: build notes

## Files
- `book-murmuration.html`: the film, one self-contained page. Only external dependency is three.js `0.170.0` (core plus its bundled `BufferGeometryUtils`) from jsDelivr through an import map. Every texture, model and sound is generated in code.
- `book-murmuration.mp4`: 1920x1080, 30 fps, 1800 frames, 60.0 s, H.264 High + AAC.
- `capture.mjs`, `package.json`: deterministic capture.
- `src/`, `build.mjs`: the sources the HTML is concatenated from (edit these, then rebuild).
- `stills/`: six frames taken from the finished MP4.
- `work/`: scratch renders, logs, resumable video chunks. Safe to delete.

## What is on screen
| Time | Beat |
|---|---|
| 0-10 | Fade up, slow drift down the nave; only flames and dust move. |
| 10-20 | The oxblood book trembles, slides out, falls, opens, flies past the lens; a dozen join at 13 s; the shelves pour out from 15 s and leave gaps. |
| 20-35 | Murmuration: ribbons and tunnel strands that split around the pillars, lens inside the flock. |
| 35-48 | Vortex up into the rotunda, hard cut at 38.45 s to the roofs, dome bursts at 38.5 s, books gather into a roughly 300 m whale; the lens slides alongside, then beneath. |
| 48-60 | The whale turns and dives at the lens, breaks into pages at 53.5 s; one leaf is followed down through the broken dome and lands at 57.5 s: "you are here." |

## Techniques
- **Library:** about 208,000 instanced shelf books with a procedural spine atlas, carved bay modules, two balcony tiers, ribbed vaults, pillars, ladders, reading tables, about 830 candles.
- **Light:** candle light baked into a 3D field plus the 12 nearest flames evaluated analytically; moonlight masked analytically through the clerestory windows and the dome (including the hole after it breaks).
- **Flock:** 40,000 meshed books (two hinged covers with thickness, page block, fanning leaves, 3-6 Hz flap). Position, orientation, cover angles and glow are closed-form functions of `t`, computed on the GPU into 200x200 float textures for every motion-blur sub-sample. No simulation state, so any frame can be rendered in any order. Up to 240,000 point sprites sit behind them to suggest far more.
- **Whale:** every book has a target slot on an analytic blue-whale surface (rostrum, throat grooves, flippers, dorsal, notched fluke, eyes, mouth line, luminous lateral line). The body undulates, the fluke and flippers sweep, the jaw parts late in the dive. 7,000 loose pages trail as the wake.
- **Hero book:** its own detailed model (gold-tooled leather, raised spine bands, 22 individually curling leaves).
- **Dome:** glass split into individual shards with ballistic paths; iron ribs bend open.
- **Post:** 6-24 sub-samples per frame (shutter 1/60 s, shortened to 1/160-1/170 s where books must stay legible), jittered 2x supersampling, volumetric light shafts, depth of field, bloom, ACES, vignette, grain, dither.
- **Downscale:** the 2x image is reduced inside the page with a separable Lanczos-3 shader, so `renderAt` itself yields the finished 1920x1080 frame and ffmpeg receives 1080p.
- **Sound:** synthesized in an `OfflineAudioContext` with two generated convolution reverbs (stone hall, open air): room tone, crackle, creaks, wood slide and thump, wingbeats synced to the hero's flaps, granular flutter and wind, detuned-saw strings and brass, drums, glass break, formant-filtered whale calls, page storm, landing and final low note.

## Commands
Run from this folder (Node 23, ffmpeg on PATH, Edge installed).

```
npm install
node build.mjs                      # src/ -> book-murmuration.html
node capture.mjs                    # soundtrack, 1800 frames, mux -> book-murmuration.mp4
node capture.mjs --audio            # soundtrack only -> work/soundtrack.wav
node capture.mjs --shots 5,13.95    # full-quality stills -> work/shots/
node capture.mjs --shots 30 --ss 1 --samples 1   # fast draft still
node capture.mjs --determinism      # out-of-order repeat check
```

The full capture is resumable: it writes 120-frame chunks to `work/chunks/` and skips finished ones. Chunks are discarded if the HTML or the quality settings change. Capture refuses to run on a software renderer.

Opening `book-murmuration.html` directly plays it live after one click. It needs network access once for three.js.

## Timings (RTX 4070 Ti, shared with other renders)
- Scene boot 4.5-5.8 s; soundtrack synthesis 13-15 s.
- Full-quality frame (2x supersample, 3840x2160 internal, 6-24 sub-samples): 0.47-0.77 s.
- Full capture of all 1800 frames: 18.0 min (12:14-12:32). That is well under the 45 min limit, so 2x was used.
- Two camera fixes after reviewing that cut, each re-rendering 360 frames: the opening turn (3.4 min) and a flight path that went through a pillar at 28.8 s (4.5 min).
- Total build time, first line of code to finished files: about 1 h 45 min (started 11:14 on 2026-12-03).

## Checks run
- GPU: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Ti (0x00002782) Direct3D11 vs_5_0 ps_5_0, D3D11)`.
- ffprobe: 1920x1080, 30 fps, 1800 decoded frames, 60.000 s, H.264 High (level 5.0) yuv420p bt709 at CRF 17; AAC-LC 48 kHz stereo about 262 kbps, 60.000 s; `moov` before `mdat`; 250,308,878 bytes. Full decode reports no errors.
- MP4 audio: sample peak -2.1 dBFS, true peak -1.8 dBFS, -21.0 LUFS integrated, 16.6 LU range, no clipped samples, no stretch of 0.4 s or more below -60 dBFS.
- WAV from `renderAudio()`: 60.000 s, 48 kHz 24-bit stereo, sample peak -2.4 dBFS, true peak -1.0 dBFS.
- Sync (onsets in the WAV): book thump 12.20 s, glass crash 38.50 s, dissolve whoosh 53.50 s, landing 57.50 s.
- Frames from the MP4 reviewed every 5 s or closer, plus every beat transition and denser strips around the quick moves.
- All 1800 frames scanned for sudden frame-to-frame jumps: the only one is the intended cut at 38.45 s.
- Camera and hero book clearance from the nave pillars computed numerically after the fix: at least 1.30 m and 1.23 m from a pillar axis (shaft radius about 0.56 m).
- Determinism: 10 out-of-order repeats, 7 bit-identical, the rest differing by at most 1/255 in a handful of channel values.
- Live mode in headless Edge, over http and from `file://`: ready in 18-20 s, plays with a running AudioContext, loops, no page errors (about 88 fps without vsync).

## Differences from the brief
- Built in `<this folder>` instead of the folder the brief named, which this session cannot write.
- Lanczos downscaling happens in the page rather than in ffmpeg (see above).
- The breakout is shown from outside: one hard cut at 38.45 s from inside the rotunda to the rooftops.
- The MP4's audio is 0.5 dB below the `renderAudio()` WAV, to keep the AAC true peak clear of -1 dBFS.
- The delivered MP4 was assembled from the resumable chunk cache. After the two camera fixes only chunks 1-3 and 7-9 (of 15) were re-rendered; stills at 12, 13, 14.9, 23.9, 33.5 and 36.5 s were compared before and after and were identical (bit for bit, or above 100 dB PSNR). Delete `work/chunks/` and run `node capture.mjs` to render everything from scratch.

## Known weaknesses
- The gaps left in the shelves are real but read faintly in the dim side bays.
- The hero book already stands slightly proud of its shelf before it starts to tremble.
- The camera passes close to pillars around 8-9 s and 29 s, so one briefly takes up a large part of the frame.
- At the densest moments of the murmuration and the vortex (and around 39-41 s) distant books merge into a mass of small rectangles; some read as flat cards.
- The rooftops and towers outside are simple geometry and look much plainer than the interior, most visibly during the descent.
- The whale reads as a whale first; at full-body distance its books read as scale texture, not as individual volumes. The eye is a stylized gold ring.
- The interior of the open mouth at 52.5-53.4 s is mostly dark.
- The hero book's landing (about 12.2-12.5 s) shows a stiff block of leaves for a few frames.
- The page has to fall a long way in about three seconds, and the floor is very dark around 56.9-57.4 s until the candle comes into frame.
- Live mode takes about 18 s to start (soundtrack synthesis) and runs one sample per frame, so it has no motion blur and coarser light shafts than the MP4. It was tested in headless Edge only.
- The soundtrack was checked by measurement (levels, waveform, spectrogram, onset times), not by listening.
- The handwriting uses the Windows font Segoe Script (falls back to Ink Free or any cursive face elsewhere).
